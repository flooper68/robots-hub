import * as THREE from "three";
import { placementMatrix } from "../kinematics/assemble";
import { shapesOf, type Shape } from "../kinematics/collide";
import type { Placement, V3 } from "./types";

/**
 * Cables. Each motor and sensor has its own, leaving the middle of its back end, and a plug that goes
 * sideways into one of the hub's six sockets. They are found here, round the parts, so no robot has to
 * draw its own.
 */
const V = THREE.Vector3;
/** Where a cable leaves its device, in the device's own frame. */
const EXIT: Record<string, V3> = { motorL: [-7.5, 0, -1.5], motorM: [-7.5, 0, -1.5], distance: [-3.15, 0, 0], colour: [-0.5, 0, 0], force: [-2.5, 0, 0] };
export const hasCable = (part: string) => part in EXIT;
/** The hub's sockets, from its middle: 1.4 up, at x = 2, 0 and −2 in its long sides. */
export const SOCKETS: Record<string, V3> = { A: [2, 1.4, -3.5], C: [0, 1.4, -3.5], E: [-2, 1.4, -3.5], B: [2, 1.4, 3.5], D: [0, 1.4, 3.5], F: [-2, 1.4, 3.5] };
/** The real cables are about 25 cm long. */
export const CABLE_LENGTH = 31;

/** How far a point is outside a shape (0 inside). */
function gap(s: Shape, p: THREE.Vector3) {
  if (s.kind === "sphere") return Math.max(0, p.distanceTo(s.c) - s.r);
  if (s.kind === "cyl") return Math.hypot(Math.max(0, Math.hypot(p.x - s.c.x, p.y - s.c.y) - s.r), Math.max(0, Math.abs(p.z - s.c.z) - s.h));
  return Math.hypot(Math.max(0, Math.abs(p.x - s.c.x) - s.h.x), Math.max(0, Math.abs(p.y - s.c.y) - s.h.y), Math.max(0, Math.abs(p.z - s.c.z) - s.h.z));
}

/** Points along a cable from a device to its socket, round everything else. `via`: places to pass; it may cut a corner near them, unless `exact`. */
export function routeCable(P: Placement[], device: number, port: string, via: V3[] = [], exact = false): V3[] {
  const hub = P.find(p => p.part === "hub");
  if (!hub) throw new Error("a cable needs a hub");
  const D = placementMatrix(P[device]), H = placementMatrix(hub), sock = SOCKETS[port], side = Math.sign(sock[2]);
  const plug = (out: number) => new V(sock[0], sock[1], sock[2] + side * out).applyMatrix4(H);
  const exit = new V(...EXIT[P[device].part]), start = exit.clone().applyMatrix4(D), away = new V(-1, 0, 0).transformDirection(D);
  const solid = P.flatMap(p => {
    if (p.prop || p.part === "cable" || p.part === "belt" || p.part === "tape") return [];
    const m = placementMatrix(p), inv = m.clone().invert();
    return shapesOf(p).map(s => ({ s, inv, box: null as THREE.Box3 | null, m }));
  });
  for (const x of solid) { const r = x.s.kind === "box" ? x.s.h : x.s.kind === "cyl" ? new V(x.s.r, x.s.r, x.s.h) : new V(x.s.r, x.s.r, x.s.r); x.box = new THREE.Box3(x.s.c.clone().sub(r), x.s.c.clone().add(r)).applyMatrix4(x.m).expandByScalar(1); }
  const room = new Map<string, number>(), q = new V();
  /** Space round a point, up to 1. */
  const free = (p: THREE.Vector3) => {
    const k = `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`, had = room.get(k); if (had !== undefined) return had;
    let g = Math.min(1, p.y);
    for (const x of solid) if (x.box!.containsPoint(p)) { g = Math.min(g, gap(x.s, q.copy(p).applyMatrix4(x.inv))); if (g <= 0) break; }
    room.set(k, g); return g;
  };
  // the first place with room straight out of the device
  const near = (d: number) => free(start.clone().addScaledVector(away, d));
  let out = 0.8; while (out < 3 && near(out) < 0.3) out += 0.2;
  // the room is behind some part, and the gap in front of that is wide enough for the cable to turn aside
  if (out > 0.8 && out < 3 && near(0.5) >= 0.4) out = 0.5;
  const from = out < 3 ? start.clone().addScaledVector(away, out) : start.clone().addScaledVector(away, 0.6);
  const stops = [from, ...via.map(v => new V(...v)), plug(2.3)], ways = stops.slice(1).map((to, k) => walk(stops[k], to, free));
  // exact: each stretch is pulled tight by itself, so the cable goes through every place
  const line = exact ? ways.flatMap((way, k) => pull([...way, stops[k + 1]], free).slice(k ? 1 : 0)) : pull([...ways.flat(), stops[stops.length - 1]], free);
  return [start, ...line, plug(1.6), plug(0.9)].map(p => [r2(p.x), r2(p.y), r2(p.z)] as V3);
}
const r2 = (x: number) => Math.round(x * 100) / 100;

/** The shortest way over a grid of single holes, keeping off the parts. */
function walk(a: THREE.Vector3, b: THREE.Vector3, free: (p: THREE.Vector3) => number): THREE.Vector3[] {
  const S = 1, n = (p: THREE.Vector3) => [Math.round((p.x - b.x) / S), Math.round((p.y - b.y) / S), Math.round((p.z - b.z) / S)] as const, key = (i: number, j: number, k: number) => ((i + 128) << 16) | ((j + 128) << 8) | (k + 128);
  const at = (i: number, j: number, k: number) => new V(b.x + i * S, b.y + j * S, b.z + k * S), s = n(a);
  const best = new Map<number, number>([[key(...s), 0]]), back = new Map<number, number>(), open: { f: number; c: number; n: readonly [number, number, number] }[] = [{ f: 0, c: 0, n: s }];
  for (let tries = 0; open.length && tries < 40000; tries++) {
    let lo = 0; // a binary heap: the smallest is first
    const top = open[0], last = open.pop()!; if (open.length) { open[0] = last; for (let i = 0; ;) { const l = 2 * i + 1, r = l + 1; lo = i; if (l < open.length && open[l].f < open[lo].f) lo = l; if (r < open.length && open[r].f < open[lo].f) lo = r; if (lo === i) break; [open[i], open[lo]] = [open[lo], open[i]]; i = lo; } }
    const [i, j, k] = top.n, me = key(i, j, k);
    if (top.c > (best.get(me) ?? Infinity)) continue;
    if (!i && !j && !k) { const out: THREE.Vector3[] = []; for (let c: number | undefined = me; c !== undefined; c = back.get(c)) out.push(at((c >> 16) - 128, ((c >> 8) & 255) - 128, (c & 255) - 128)); out.reverse()[0] = a.clone(); return out; }
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      if (!dx && !dy && !dz) continue;
      const I = i + dx, J = j + dy, K = k + dz; if (Math.max(Math.abs(I), Math.abs(J), Math.abs(K)) > 60) continue;
      const g = free(at(I, J, K)), mid = free(at(i + dx / 2, j + dy / 2, k + dz / 2)), tight = Math.min(g, mid);
      // through a part only when there is no other way
      const c = top.c + Math.hypot(dx, dy, dz) * (tight < 0.12 ? 40 : tight < 0.4 ? 2.5 : 1), id = key(I, J, K);
      if (c >= (best.get(id) ?? Infinity) - 1e-9) continue;
      best.set(id, c); back.set(id, me); open.push({ f: c + Math.hypot(I, J, K), c, n: [I, J, K] });
      for (let u = open.length - 1; u > 0;) { const p = (u - 1) >> 1; if (open[p].f <= open[u].f) break; [open[p], open[u]] = [open[u], open[p]]; u = p; }
    }
  }
  return [a.clone()];
}
/** Pull the slack out: leave out points as long as the straight way keeps clear. */
function pull(path: THREE.Vector3[], free: (p: THREE.Vector3) => number): THREE.Vector3[] {
  const clear = (a: THREE.Vector3, b: THREE.Vector3) => { const n = Math.ceil(a.distanceTo(b) / 0.4); for (let k = 1; k < n; k++) if (free(a.clone().lerp(b, k / n)) < 0.35) return false; return true; };
  const out = [path[0]];
  for (let i = 0; i < path.length - 1;) { let j = Math.min(path.length - 1, i + 9); while (j > i + 1 && !clear(path[i], path[j])) j--; out.push(path[j]); i = j; }
  // a long straight run gets a point in the middle, so the curve stays where it was checked
  return out.flatMap((p, i) => (i && p.distanceTo(out[i - 1]) > 3 ? [out[i - 1].clone().lerp(p, 0.5), p] : [p]));
}
export const cableLength = (pts: V3[]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]), 0);

/** How far along a cable, from 0 to 1, a point that lies on it comes: the nearest of its points. */
export const alongCable = (pts: V3[], at: V3) => {
  const far = pts.map(p => Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2])), k = far.indexOf(Math.min(...far));
  return cableLength(pts.slice(0, k + 1)) / cableLength(pts);
};

/**
 * The way from where something was to where `to` puts it, as one swing round an axis: 0 is the start, 1 the end.
 * Half a turn can go either way round, so `kept` remembers which way it went last time, up to three quarters of a turn.
 * Something that was put a long way off at once, by a slider, has no way that it went: then it is the shorter one.
 */
function swing(to: THREE.Matrix4, kept = new THREE.Quaternion()): (part: number, p: THREE.Vector3) => THREE.Vector3 {
  const shift = new V(), q = new THREE.Quaternion(); to.decompose(shift, q, new V());
  const back = () => q.set(-q.x, -q.y, -q.z, -q.w), same = q.dot(kept), jumped = Math.abs(same) < Math.SQRT1_2 - 1e-6;
  if (jumped ? q.w < 0 : same < 0) back();
  if (q.w < -Math.SQRT1_2) back();
  kept.copy(q);
  const sin = Math.hypot(q.x, q.y, q.z), angle = 2 * Math.atan2(sin, q.w);
  if (sin < 1e-3) return (part, p) => p.addScaledVector(shift, part);
  // it turns round the line through `middle` along `axis`, and slides along it by `rise`
  const axis = new V(q.x, q.y, q.z).divideScalar(sin), rise = shift.dot(axis), flat = shift.addScaledVector(axis, -rise);
  const middle = flat.clone().addScaledVector(axis.clone().cross(flat), 1 / Math.tan(angle / 2)).multiplyScalar(0.5);
  return (part, p) => p.sub(middle).applyAxisAngle(axis, angle * part).add(middle).addScaledVector(axis, rise * part);
}

/**
 * Where a cable is now: its first points go with the device, its last with the hub, and in between it gives.
 * The matrices take a point from where it was built to where it is. `gives` says from where to where along the
 * cable it does, both from 0 to 1: without it, all along. `kept` belongs to one cable: see `swing`.
 */
export function bendCable(rest: V3[], device: THREE.Matrix4, hub: THREE.Matrix4, gives?: [from: number, to: number], kept?: THREE.Quaternion): V3[] {
  const total = cableLength(rest) || 1, move = swing(hub.clone().invert().multiply(device), kept), put = (p: V3, e: number) => { const q = move(1 - e, new V(...p)).applyMatrix4(hub); return [q.x, Math.max(0.3, q.y), q.z] as V3; };
  const ease = (t: number) => t * t * (3 - 2 * t), out: V3[] = [];
  let run = 0;
  rest.forEach((p, i) => {
    const last = rest[i - 1], long = last ? Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) : 0;
    if (!gives) { run += long; out.push(put(p, ease(i < 2 ? 0 : i > rest.length - 4 ? 1 : run / total))); return; }
    // where it gives it can go a long way round, so it needs more points there
    const share = (s: number) => Math.max(0, Math.min(1, (s / total - gives[0]) / (gives[1] - gives[0]))), n = last ? Math.max(1, Math.ceil((share(run + long) - share(run)) * 16)) : 1;
    for (let k = 1; k <= n; k++) out.push(put(last ? [0, 1, 2].map(c => last[c] + ((p[c] - last[c]) * k) / n) as V3 : p, share(run + (long * k) / n)));
    run += long;
  });
  return out;
}
