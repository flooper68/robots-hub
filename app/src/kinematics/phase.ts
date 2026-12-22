import * as THREE from "three";
import { pitchRadius, RACK_TOOTH } from "../parts/gears";
import type { Placement } from "../projects/types";
import { placementMatrix } from "./assemble";

/**
 * Turns each gear on its own axle so its teeth sit in the gaps of whatever it
 * meshes with (a rack, or another gear), the way you'd fit them by hand.
 * Visual only: a gear's connectors don't change when it's turned about its axis.
 *
 * Tooth positions come from the models (scripts/tooth-phase.mjs): every gear has
 * a tooth tip at angle 0 of its own frame; the rack's tips are at y = 0.2 + 0.4 k (the short rack's at 0.4 k).
 * Sets `args.phase` (radians) on each gear placement.
 */
const tip0 = (n: number) => (n === 7 ? 0 : 0.2);
const Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const mod = (a: number, m: number) => ((a % m) + m) % m;

interface G { p: Placement; P: THREE.Vector3; A: THREE.Vector3; ex: THREE.Vector3; ey: THREE.Vector3; r: number; t: number }

export function phaseGears(placements: Placement[]) {
  const gears: G[] = placements.filter(p => p.part === "gear").map(p => {
    const M = placementMatrix(p), R = new THREE.Matrix3().setFromMatrix4(M);
    const T = +(p.args?.teeth ?? 12);
    return { p, P: new THREE.Vector3().applyMatrix4(M), A: Z.clone().applyMatrix3(R).normalize(), ex: X.clone().applyMatrix3(R).normalize(), ey: Y.clone().applyMatrix3(R).normalize(), r: pitchRadius(T), t: (2 * Math.PI) / T };
  });
  const racks = placements.filter(p => p.part === "rack").map(p => {
    const M = placementMatrix(p), R = new THREE.Matrix3().setFromMatrix4(M);
    return { M, tip: tip0(+(p.args?.n ?? 13)), inv: M.clone().invert(), D: Y.clone().applyMatrix3(R).normalize(), face: X.clone().applyMatrix3(R).negate().normalize() };
  });
  /** Angle of a world direction in a gear's own frame (before any phase). */
  const angleIn = (g: G, d: THREE.Vector3) => Math.atan2(d.dot(g.ey), d.dot(g.ex));
  const phase = new Map<G, number>();

  // gears on a rack first: the rack doesn't turn, so it sets the gear
  for (const g of gears) for (const rk of racks) {
    const local = g.P.clone().applyMatrix4(rk.inv);
    if (Math.abs(local.z) > 0.6 || Math.abs(Math.abs(local.x + 0.25) - g.r) > 0.15) continue; // not on this rack's pitch line
    const u = rk.face.clone(); // from the gear centre toward the rack
    if (u.dot(g.P.clone().sub(new THREE.Vector3().applyMatrix4(rk.M))) > 0) u.negate();
    const cy = local.y; // where along the rack the contact is
    const sRack = mod(rk.tip - cy, RACK_TOOTH); // nearest rack tip, measured along the rack from the contact
    const eps = Math.sign(g.A.clone().cross(u).dot(rk.D)) || 1;
    const rEff = RACK_TOOTH / g.t; // arc per radian that matches the rack's 3.2 mm teeth
    // a gear gap must face a rack tip
    phase.set(g, mod(angleIn(g, u) + eps * (sRack + RACK_TOOTH / 2) / rEff, g.t));
  }
  // then gear to gear, outward from the ones already set
  for (let pass = 0; pass < gears.length + 1; pass++) {
    let changed = false;
    for (const g of gears) for (const h of gears) {
      if (g === h || !phase.has(g) || phase.has(h)) continue;
      if (Math.abs(Math.abs(g.A.dot(h.A)) - 1) > 0.01 || Math.abs(h.P.clone().sub(g.P).dot(g.A)) > 0.6) continue;
      const d = h.P.distanceTo(g.P);
      if (Math.abs(d - g.r - h.r) > 0.12) continue;
      const u = h.P.clone().sub(g.P).normalize();
      const p = g.r * g.t; // arc pitch, the same for both
      const sG = mod(g.r * (phase.get(g)! - angleIn(g, u)), p); // g's nearest tip from the contact, along A_g × u
      const sigma = g.A.dot(h.A) > 0 ? -1 : 1; // h turning +1 moves the contact along ∓(A_g × u)
      phase.set(h, mod(angleIn(h, u.clone().negate()) + sigma * (sG + p / 2) / h.r, h.t));
      changed = true;
    }
    if (!changed) {
      const free = gears.find(g => !phase.has(g));
      if (!free) break;
      phase.set(free, 0); // nothing to fit it to yet: it sets the others
    }
  }
  phase.forEach((a, g) => { g.p.args = { ...g.p.args, phase: a }; });
}
