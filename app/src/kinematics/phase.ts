import * as THREE from "three";
import { pitchRadius, RACK_TOOTH } from "../parts/gears";
import type { Placement } from "../projects/types";
import { placementMatrix, type Mechanism } from "./assemble";

/**
 * Turns each gear on its own axle so its teeth sit in the gaps of whatever it
 * meshes with (a rack, or another gear), the way you'd fit them by hand.
 * Visual only: a gear's connectors don't change when it's turned about its axis.
 *
 * Tooth positions come from the models (scripts/tooth-phase.mjs): every gear has
 * a tooth tip at angle 0 of its own frame; the rack's tips are at y = 0.2 + 0.4 k (the short rack's at 0.4 k).
 * Sets `args.phase` (radians) on each gear placement, and on a turntable whose toothed half stands at an angle to the other half.
 */
const tip0 = (n: number) => (n === 7 ? 0 : 0.2);
const Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const mod = (a: number, m: number) => ((a % m) + m) % m;

/** A turntable's toothed half has a tip at angle 0 too. */
const toothed = (p: Placement) => p.part === "gear" || p.part === "turntable";
interface G { p: Placement; P: THREE.Vector3; A: THREE.Vector3; ex: THREE.Vector3; ey: THREE.Vector3; r: number; t: number }

/** Where two gears touch: the directions from each one's middle to the contact. Side by side, or at right angles. */
function contact(g: G, h: G): [THREE.Vector3, THREE.Vector3] | null {
  const d = h.P.clone().sub(g.P), c = Math.abs(g.A.dot(h.A));
  if (c > 0.99) {
    if (Math.abs(d.dot(g.A)) > 0.6 || Math.abs(d.length() - g.r - h.r) > 0.12) return null;
    const u = d.normalize(); return [u, u.clone().negate()];
  }
  if (c > 0.01) return null;
  const x = d.dot(h.A), y = d.dot(g.A);
  // on the grid they sit up to a quarter of a hole off, and still run well
  if (Math.abs(Math.abs(x) - g.r) > 0.35 || Math.abs(Math.abs(y) - h.r) > 0.35 || Math.abs(d.lengthSq() - x * x - y * y) > 0.05) return null;
  return [h.A.clone().multiplyScalar(Math.sign(x)), g.A.clone().multiplyScalar(-Math.sign(y))];
}
/** Angle of a world direction in a gear's own frame (before any phase). */
const angleIn = (g: G, d: THREE.Vector3) => Math.atan2(d.dot(g.ey), d.dot(g.ex));
/** How far h has to be turned to fit g, when g is turned by `a`. Null: they don't touch. */
function fit(g: G, a: number, h: G): number | null {
  const at = contact(g, h); if (!at) return null;
  const [u, v] = at, p = g.r * g.t; // arc pitch, the same for both
  const sG = mod(g.r * (a - angleIn(g, u)), p); // g's nearest tip from the contact, along A_g × u
  const same = Math.sign(g.A.clone().cross(u).dot(h.A.clone().cross(v)));
  return mod(angleIn(h, v) + (same * (sG + p / 2)) / h.r, h.t);
}
/** How far a gear has to be turned to fit a rack. */
function fitRack(g: G, rk: Rack): number | null {
  const local = g.P.clone().applyMatrix4(rk.inv);
  if (Math.abs(local.z) > 0.6 || Math.abs(Math.abs(local.x + 0.25) - g.r) > 0.15) return null; // not on this rack's pitch line
  const u = rk.face.clone(); // from the gear centre toward the rack
  if (u.dot(g.P.clone().sub(new THREE.Vector3().applyMatrix4(rk.M))) > 0) u.negate();
  const cy = local.y; // where along the rack the contact is
  const sRack = mod(rk.tip - cy, RACK_TOOTH); // nearest rack tip, measured along the rack from the contact
  const eps = Math.sign(g.A.clone().cross(u).dot(rk.D)) || 1;
  const rEff = RACK_TOOTH / g.t; // arc per radian that matches the rack's 3.2 mm teeth
  // a gear gap must face a rack tip
  return mod(angleIn(g, u) + eps * (sRack + RACK_TOOTH / 2) / rEff, g.t);
}
interface Rack { p: Placement; M: THREE.Matrix4; tip: number; inv: THREE.Matrix4; D: THREE.Vector3; face: THREE.Vector3 }
const gearOf = (p: Placement): G => {
  const M = placementMatrix(p), R = new THREE.Matrix3().setFromMatrix4(M), T = +(p.args?.teeth ?? 12);
  return { p, P: new THREE.Vector3().applyMatrix4(M), A: Z.clone().applyMatrix3(R).normalize(), ex: X.clone().applyMatrix3(R).normalize(), ey: Y.clone().applyMatrix3(R).normalize(), r: pitchRadius(T), t: (2 * Math.PI) / T };
};
const rackOf = (p: Placement): Rack => {
  const M = placementMatrix(p), R = new THREE.Matrix3().setFromMatrix4(M);
  return { p, M, tip: tip0(+(p.args?.n ?? 13)), inv: M.clone().invert(), D: Y.clone().applyMatrix3(R).normalize(), face: X.clone().applyMatrix3(R).negate().normalize() };
};

/**
 * The same for real parts. A gear's teeth and its cross hole are one piece, so it can't be turned on its axle:
 * the axle has to turn, with everything locked to it. Each group that is free to turn about its gear's axle is
 * turned by what it takes for the teeth to fit, a few degrees at most. A group that is held some other way (a
 * crank with a rod on it) stays where it is, and the others fit to it. So does a turntable, unless `upright`
 * names other parts, by index, that have to stay: a clock's long hand. Then the toothed half turns instead.
 */
export function fitGears(placements: Placement[], mech: Mechanism, upright: number[] = []) {
  const gears = placements.flatMap((p, i) => (toothed(p) && !p.prop ? [{ ...gearOf(p), b: mech.bodyOf.get(`${i}:${p.part === "gear" ? "main" : "top"}`) ?? -1 }] : []));
  if (!gears.length) return;
  const racks = placements.filter(p => p.part === "rack" && !p.prop).map(rackOf);
  const links = [...mech.joints.map(j => ({ a: j.parent, b: j.child, p: j.p, dir: j.dir })), ...mech.loops];
  const turns = (g: (typeof gears)[number]) => g.b >= 0 && g.b !== mech.root
    && gears.every(h => h.b !== g.b || (Math.abs(h.A.dot(g.A)) > 0.99 && h.P.clone().sub(g.P).cross(g.A).length() < 0.05))
    && links.every(l => (l.a !== g.b && l.b !== g.b) || (Math.abs(l.dir.dot(g.A)) > 0.99 && l.p.clone().sub(g.P).cross(g.A).length() < 0.05));
  /** By body: how far it is turned, about the axis of its first gear. */
  const turned = new Map<number, { a: number; A: THREE.Vector3; P: THREE.Vector3 }>(), of = (g: (typeof gears)[number]) => { const t = turned.get(g.b); return t && t.a * Math.sign(t.A.dot(g.A)); };
  const set = (g: (typeof gears)[number], a: number) => { const s = mod(a + g.t / 2, g.t) - g.t / 2; turned.set(g.b, { a: Math.abs(s) < 1e-6 ? 0 : s, A: g.A, P: g.P }); };
  const stay = new Set([...mech.members].filter(([, of]) => upright.some(i => of.includes(i))).map(([b]) => b));
  for (const g of gears) if (stay.has(g.b) || !turns(g) || (g.p.part === "turntable" && !stay.size)) set(g, 0);
  for (const g of gears) for (const rk of racks) if (!turned.has(g.b)) { const a = fitRack(g, rk); if (a !== null) set(g, a); }
  const motor = new Set(mech.joints.filter(j => j.type === "motor").map(j => j.child));
  for (;;) {
    let more = false;
    for (const g of gears) for (const h of gears) if (turned.has(g.b) && !turned.has(h.b)) { const a = fit(g, of(g)!, h); if (a !== null) { set(h, a); more = true; } }
    if (more) continue;
    const next = gears.find(g => !turned.has(g.b) && motor.has(g.b)) ?? gears.find(g => !turned.has(g.b));
    if (!next) break;
    set(next, 0);
  }
  for (const [b, { a, A, P }] of turned) {
    if (!a) continue;
    const q = new THREE.Quaternion().setFromAxisAngle(A, a);
    for (const i of new Set(mech.members.get(b) ?? [])) {
      const p = placements[i];
      if (p.part === "turntable") p.args = { ...p.args, phase: a * Math.sign(A.dot(gearOf(p).A)) }; // only its toothed half turns
      if (p.part.startsWith("motor") || p.part === "turntable") continue; // and only the motor's rotor
      const e = new THREE.Euler().setFromQuaternion(q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0]))))), at = new THREE.Vector3(...p.pos).sub(P).applyQuaternion(q).add(P);
      p.rot = [e.x, e.y, e.z]; p.pos = [at.x, at.y, at.z].map(x => Math.round(x * 1e6) / 1e6) as Placement["pos"];
    }
  }
}

/** For the picture alone: turns only the gears, wherever the rest is. */
export function phaseGears(placements: Placement[]) {
  const gears = placements.filter(toothed).map(gearOf), racks = placements.filter(p => p.part === "rack").map(rackOf), phase = new Map<G, number>();
  // turntables stay as they are, and gears on a rack come next: the rack doesn't turn, so it sets the gear
  for (const g of gears) if (g.p.part === "turntable") phase.set(g, +(g.p.args?.phase ?? 0));
  for (const g of gears) for (const rk of racks) { const a = fitRack(g, rk); if (a !== null) phase.set(g, a); }
  // then gear to gear, outward from the ones already set
  for (let pass = 0; pass < gears.length + 1; pass++) {
    let changed = false;
    for (const g of gears) for (const h of gears) {
      if (g === h || !phase.has(g) || phase.has(h)) continue;
      const a = fit(g, phase.get(g)!, h);
      if (a !== null) { phase.set(h, a); changed = true; }
    }
    if (!changed) {
      const free = gears.find(g => !phase.has(g));
      if (!free) break;
      phase.set(free, 0); // nothing to fit it to yet: it sets the others
    }
  }
  phase.forEach((a, g) => { if (g.p.part === "gear") g.p.args = { ...g.p.args, phase: Math.min(a, g.t - a) < 1e-4 ? 0 : a }; });
}
