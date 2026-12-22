import * as THREE from "three";
import { placementMatrix } from "../kinematics/assemble";
import { inside, sample, type Shape } from "../kinematics/collide";
import type { ConnKind } from "../kinematics/connectors";
import { FASTENERS } from "../parts/more";
import { SPECS } from "../parts/specs";
import type { PartRef, Placement, V3 } from "../projects/types";
import { allSolids, boxOf, v3, type PlanPart } from "./plan";

/**
 * Putting a part in the model: which connector of the model the pointer means,
 * and how the part in hand fits it. Everything follows from the same connectors
 * the simulator uses, so a part that snaps here is joined there.
 */
const V = THREE.Vector3;
export interface WConn { kind: ConnKind; part: number; P: THREE.Vector3; A: THREE.Vector3; len: number }

const specOf = (p: PartRef) => SPECS[p.part]?.(p.args ?? {});
const MALE = new Set<ConnKind>(["pin", "axle"]), FEMALE = new Set<ConnKind>(["hole", "axleHole"]);
export const joinsWith = (a: ConnKind, b: ConnKind) => (a === "pin" && b === "hole") || (a === "hole" && b === "pin") || (a === "axle" && FEMALE.has(b)) || (b === "axle" && FEMALE.has(a));

export function connsOf(p: PartRef, m: THREE.Matrix4, part = -1): WConn[] {
  const R = new THREE.Matrix3().setFromMatrix4(m);
  return (specOf(p)?.connectors ?? []).filter(c => MALE.has(c.kind) || FEMALE.has(c.kind))
    .map(c => ({ kind: c.kind, part, len: c.len ?? 1, P: new V(...c.pos).applyMatrix4(m), A: new V(...c.axis).applyMatrix3(R).normalize() }));
}
export const worldConns = (parts: PlanPart[]) => parts.flatMap((p, i) => connsOf(p, placementMatrix(p as Placement), i));

/** Two connectors on one line that overlap along it, by how much. */
export function overlapOf(a: WConn, b: WConn): number {
  if (Math.abs(a.A.dot(b.A)) < 0.985) return 0;
  const d = b.P.clone().sub(a.P), t = d.dot(a.A);
  if (d.addScaledVector(a.A, -t).length() > 0.09) return 0;
  return Math.min(a.len, b.len, (a.len + b.len) / 2 - Math.abs(t));
}

/** How deep a hole is, in holes. A beam is a hair thinner than one, but the parts still sit on the grid. */
const depth = (c: WConn) => (Math.abs(c.len - Math.round(c.len)) < 0.1 ? Math.max(1, Math.round(c.len)) : c.len);

/** The places along a pin or axle where a hole can sit, one hole apart. */
function slots(m: { P: THREE.Vector3; A: THREE.Vector3; len: number }): THREE.Vector3[] {
  const n = Math.max(1, Math.round(m.len));
  return Array.from({ length: n }, (_, k) => m.P.clone().addScaledVector(m.A, k - (n - 1) / 2));
}

/** A free place in the model that the part in hand could go to. */
export interface Spot { conn: WConn; at: THREE.Vector3; /** which way out of the hole */ out?: THREE.Vector3 }

/** Every free place for this part. Holes with something in them, and taken stretches of a pin or axle, are left out. */
export function spotsFor(held: PartRef, parts: PlanPart[], conns = worldConns(parts)): Spot[] {
  const kinds = [...new Set((specOf(held)?.connectors ?? []).map(c => c.kind))];
  const males = conns.filter(c => MALE.has(c.kind)), females = conns.filter(c => FEMALE.has(c.kind));
  const centre = new Map<number, THREE.Vector3>();
  const middle = (i: number) => centre.get(i) ?? centre.set(i, boxOf(parts[i], placementMatrix(parts[i] as Placement)).getCenter(new V())).get(i)!;
  const out: Spot[] = [];
  for (const c of conns) {
    if (!kinds.some(k => joinsWith(k, c.kind))) continue;
    if (FEMALE.has(c.kind)) {
      if (males.some(m => m.part !== c.part && overlapOf(m, c) >= 0.2)) continue;
      // a hole in the skin of a hub or motor opens outward only; a beam's hole opens both ways
      const off = c.P.clone().sub(middle(c.part)).dot(c.A);
      for (const s of Math.abs(off) > 0.6 ? [Math.sign(off)] : [1, -1]) {
        const dir = c.A.clone().multiplyScalar(s);
        out.push({ conn: c, at: c.P.clone().addScaledVector(dir, c.len / 2), out: dir });
      }
    } else for (const at of slots(c)) {
      const here: WConn = { ...c, P: at, len: 1 };
      if (!females.some(f => f.part !== c.part && overlapOf(f, here) > 0.3)) out.push({ conn: c, at });
    }
  }
  return out;
}

/** The spot nearest to a point on the model, within reach. `view` is the way the camera looks. */
export function nearestSpot(spots: Spot[], hit: THREE.Vector3, view: THREE.Vector3, reach = 0.95): Spot | null {
  let best: Spot | null = null, bd = reach;
  for (const s of spots) {
    const d = s.at.distanceTo(hit) + (s.out && s.out.dot(view) > 0.05 ? 0.6 : 0); // a hole's far side only when nothing else is near
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

// --- fitting the part -------------------------------------------------------------------
export interface Fit { pos: V3; rot: V3; q: THREE.Quaternion; /** which connector of the part is used */ conn: number; /** how many of its connectors meet something */ joins: number; /** a part it would run into */ clash: number | null }
/** What the person has chosen by hand; left out: the best fit decides. */
export interface Choice { q?: THREE.Quaternion; conn?: number; back?: boolean; shift?: number }

/** The 24 ways to turn a part in quarter turns. */
const TURNS: THREE.Quaternion[] = (() => {
  const out: THREE.Quaternion[] = [], X = new V(1, 0, 0), Y = new V(0, 1, 0), Z = new V(0, 0, 1), H = Math.PI / 2;
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++) {
    const q = new THREE.Quaternion().setFromAxisAngle(X, a * H).multiply(new THREE.Quaternion().setFromAxisAngle(Y, b * H)).multiply(new THREE.Quaternion().setFromAxisAngle(Z, c * H));
    if (!out.some(p => Math.abs(p.dot(q)) > 0.999)) out.push(q);
  }
  return out;
})();

interface Solid { m: THREE.Matrix4; inv: THREE.Matrix4; shapes: Shape[]; pts: THREE.Vector3[]; c: THREE.Vector3; r: number }
const INSIDE = new Set([...FASTENERS, "cable", "belt", "ld", "ball"]);
const TEETH = new Set(["gear", "rack", "qrack", "pulley"]);
const pointCache = new Map<string, THREE.Vector3[]>();
/** Something solid: what other parts can't be inside of. Pins and axles are, but they live in holes. */
export function solid(p: PartRef, m: THREE.Matrix4): Solid | null {
  if (INSIDE.has(p.part)) return null;
  const shapes = allSolids(p);
  if (!shapes.length) return null;
  const { color: _color, port: _port, phase: _phase, ...shape } = p.args ?? {}, key = p.part + JSON.stringify(Object.entries(shape).sort());
  const pts = pointCache.get(key) ?? pointCache.set(key, shapes.flatMap(s => sample(s, 0.4))).get(key)!;
  const b = boxOf(p, m);
  return { m, inv: m.clone().invert(), shapes, pts, c: b.getCenter(new V()), r: b.getSize(new V()).length() / 2 };
}
export function overlap(a: Solid, b: Solid): boolean {
  if (a.c.distanceTo(b.c) > a.r + b.r) return false;
  const q = new V();
  for (const [p, o] of [[a, b], [b, a]] as const) {
    const m = o.inv.clone().multiply(p.m);
    for (const x of p.pts) { q.copy(x).applyMatrix4(m); if (o.shapes.some(s => inside(s, q))) return true; }
  }
  return false;
}
export const mayTouch = (a: PartRef, b: PartRef) => TEETH.has(a.part) && TEETH.has(b.part);

const compose = (pos: THREE.Vector3, q: THREE.Quaternion) => new THREE.Matrix4().compose(pos, q, new V(1, 1, 1));
const angle = (a: THREE.Quaternion, b: THREE.Quaternion) => 2 * Math.acos(Math.min(1, Math.abs(a.dot(b))));
const euler = (q: THREE.Quaternion): V3 => { const e = new THREE.Euler().setFromQuaternion(q); const r = (x: number) => Math.round(x * 1e6) / 1e6 + 0; return [r(e.x), r(e.y), r(e.z)]; };
export const quatOf = (rot?: V3) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0])));

/**
 * How the part in hand sits at a spot. Every hole of it and every quarter turn is
 * tried; the fit that joins the most connectors without running into anything wins,
 * then the one closest to how the part was last held (`like`).
 */
export function fitAt(held: PartRef, spot: Spot, parts: PlanPart[], conns: WConn[], like: THREE.Quaternion, choice: Choice = {}): Fit | null {
  const own = (specOf(held)?.connectors ?? []).map((c, i) => ({ ...c, i })).filter(c => MALE.has(c.kind) || FEMALE.has(c.kind));
  const A = spot.conn.A, reach = boxOf(held, new THREE.Matrix4()).getSize(new V()).length() + 2;
  const near = conns.filter(c => c.P.distanceTo(spot.at) < reach);
  // quarter turns of the table, and of the part it goes on when that one stands at an angle
  const base = quatOf(parts[spot.conn.part].rot);
  const tilted = Math.min(...TURNS.map(t => angle(t, base))) > 0.02;
  const turns = choice.q ? [choice.q] : tilted ? [...TURNS, ...TURNS.map(t => base.clone().multiply(t))] : TURNS;

  const all: (Fit & { score: number; m: THREE.Matrix4 })[] = [];
  const tryIn = (conn: number | undefined, list: THREE.Quaternion[]) => {
    for (const q of list) for (const c of own) {
      if ((conn !== undefined && c.i !== conn) || !joinsWith(c.kind, spot.conn.kind)) continue;
      const ax = new V(...c.axis).applyQuaternion(q);
      if (Math.abs(ax.dot(A)) < 0.985) continue;
      const len = c.len ?? 1;
      const at = spot.at.clone();
      let side = 0;
      if (spot.out) {
        // a pin or axle goes one hole deep and sticks out toward you
        const out = spot.out.clone().multiplyScalar(choice.back ? -1 : 1);
        const n = Math.max(1, Math.round(len));
        at.copy(spot.conn.P).addScaledVector(out, choice.back ? 0 : (depth(spot.conn) - 1) / 2).addScaledVector(out, (n - 1) / 2);
        side = Math.sign(Math.round(at.clone().sub(new V(...c.pos).applyQuaternion(q)).sub(spot.conn.P).dot(out) * 10)) * 0.5;
      }
      if (choice.shift) at.addScaledVector(spot.out ?? A, choice.shift);
      const pos = at.sub(new V(...c.pos).applyQuaternion(q));
      const m = compose(pos, q);
      const mine = own.map(o => ({ kind: o.kind, part: -1, len: o.len ?? 1, P: new V(...o.pos).applyMatrix4(m), A: new V(...o.axis).applyQuaternion(q).normalize() }));
      const joins = mine.filter(o => near.some(w => joinsWith(o.kind, w.kind) && overlapOf(o, w) >= 0.2)).length;
      all.push({ pos: v3(pos), rot: euler(q), q, conn: c.i, joins, clash: null, m, score: Math.min(joins, 6) * 10 + side - angle(q, like) * 1.2 - c.i * 0.02 });
    }
  };
  tryIn(choice.conn, turns);
  if (!all.length && choice.q) tryIn(undefined, [choice.q]);
  if (!all.length) tryIn(undefined, TURNS.concat(tilted ? TURNS.map(t => base.clone().multiply(t)) : []));
  if (!all.length) return null;
  all.sort((a, b) => b.score - a.score);
  const solids = parts.map((p, i) => ({ i, p, s: solid(p, placementMatrix(p as Placement)) }));
  const runsInto = (m: THREE.Matrix4) => {
    const me = solid(held, m);
    return me ? solids.find(o => o.s && !mayTouch(held, o.p) && overlap(me, o.s))?.i ?? null : null;
  };
  let best = all[0], first = true;
  for (const f of all.slice(0, 40)) {
    f.clash = runsInto(f.m);
    if (first || f.clash === null) best = f;
    first = false;
    if (f.clash === null) break;
  }
  const { pos, rot, q, conn, joins, clash } = best;
  return { pos, rot, q, conn, joins, clash };
}

/** The part lying on the table at a point, on the hole grid. */
export function onTable(held: PartRef, point: THREE.Vector3, q: THREE.Quaternion): Fit {
  const low = boxOf(held, compose(new V(), q)).min.y;
  const pos = new V(Math.round(point.x), Math.ceil(-low * 2 - 0.2) / 2, Math.round(point.z));
  return { pos: v3(pos), rot: euler(q), q, conn: 0, joins: 0, clash: null };
}

/** Next connector of the part to hold it by (its next hole). */
export function nextConn(held: PartRef, spot: Spot, conn: number): number {
  const own = (specOf(held)?.connectors ?? []).map((c, i) => ({ c, i })).filter(x => joinsWith(x.c.kind, spot.conn.kind)).map(x => x.i);
  return own[(own.indexOf(conn) + 1) % own.length] ?? conn;
}
export const turned = (q: THREE.Quaternion, axis: THREE.Vector3, deg: number) => new THREE.Quaternion().setFromAxisAngle(axis.clone().normalize(), (deg * Math.PI) / 180).multiply(q).normalize();
export const rotOf = euler;
