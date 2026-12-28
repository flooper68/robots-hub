import * as THREE from "three";
import { FASTENERS, MORE } from "../parts/more";
import { HUB_SIZE, MOTOR, SENSOR } from "../parts/specs";
import type { Placement } from "../projects/types";
import { placementMatrix, type Mechanism } from "./assemble";

/**
 * Do any two parts pass through each other? A simple solid shape for each part
 * (boxes, cylinders, spheres, in the part's own frame), sampled into surface points;
 * a point of one part inside another part's shape is a collision.
 *
 * Parts that are pinned together overlap where the pin goes through them, so points
 * close to a hinge or slide line between the two bodies don't count. Parts of the same
 * rigid body never count.
 */
export type Shape =
  | { kind: "box"; c: THREE.Vector3; h: THREE.Vector3 }
  | { kind: "cyl"; c: THREE.Vector3; r: number; h: number; /** A ring: nothing is inside this radius. */ hollow?: number } // along local z
  | { kind: "sphere"; c: THREE.Vector3; r: number };

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const box = (c: THREE.Vector3, h: THREE.Vector3): Shape => ({ kind: "box", c, h });
const cyl = (c: THREE.Vector3, r: number, h: number): Shape => ({ kind: "cyl", c, r, h });
const H = 0.45; // half a beam's thickness, a hair under

function bar(n: number, from = 0): Shape[] {
  const len = n - 1;
  return [box(v(from + len / 2, 0, 0), v(len / 2, H, H)), cyl(v(from, 0, 0), H, H), cyl(v(from + len, 0, 0), H, H)];
}

/** How thick the cardboard of a `box` is. */
export const CARD = 0.3;
/** The floor and the four walls of an open box, `x` by `y` by `z` outside, round its middle. */
export function boxSides(a: Record<string, string | number>): { kind: "box"; c: THREE.Vector3; h: THREE.Vector3 }[] {
  const x = +a.x / 2, y = +a.y / 2, z = +a.z / 2, t = CARD / 2, side = (c: THREE.Vector3, h: THREE.Vector3) => ({ kind: "box" as const, c, h });
  return [side(v(0, t - y, 0), v(x, t, z)), ...[-1, 1].map(s => side(v(s * (x - t), t, 0), v(t, y - t, z))), ...[-1, 1].map(s => side(v(0, t, s * (z - t)), v(x - CARD, y - t, t)))];
}

/** A rolled paper dart is 12 mm thick, in holes. */
export const DART_R = 0.75;
/** Its outline from tail to nose, `l` holes long: how far along from its middle, and how thick there. The edge of the tail is pressed in a little, and the front is a cone with a blunt point. */
export const dartRings = (l: number): [x: number, r: number][] => [[-l / 2, 0.5], [-l / 2 + 0.6, DART_R], [l / 2 - 1.3, DART_R], [l / 2, 0.16]];
/** Solid shapes of a part, in its own frame; `sub` picks a motor's housing or rotor. */
export function shapesOf(p: Placement, sub?: string): Shape[] {
  const a = p.args ?? {};
  switch (p.part) {
    case "beam": return bar(+a.n);
    case "beam2": return bar(2);
    case "link": return [box(v(2.5, 0, 0), v(2.5, 0.32, 0.2)), cyl(v(0, 0, 0), 0.32, 0.2), cyl(v(5, 0, 0), 0.32, 0.2)];
    case "lbeam": {
      const A = +a.a, B = +a.b;
      return [...bar(A), box(v(0, (B - 1) / 2, 0), v(H, (B - 1) / 2, H)), cyl(v(0, B - 1, 0), H, H)];
    }
    // just inside the pitch circle, so meshing gears don't count
    case "gear": return [cyl(v(0, 0, 0), +a.teeth / 16 - 0.08, 0.4)];
    case "axle": return [cyl(v(0, 0, 0), 0.22, +a.length / 2 - 0.05)];
    case "pin": case "smoothPin": case "axlePin": case "smoothAxlePin": return [cyl(v(0, 0, 0), 0.22, 0.95)];
    case "longPin": case "smoothLongPin": case "axlePin3": return [cyl(v(0, 0, 0), 0.22, 1.45)];
    case "bush": return [cyl(v(0, 0, 0), 0.4, 0.45)];
    case "halfBush": return [cyl(v(0, 0, 0), 0.4, 0.22)];
    // the bar behind the teeth
    case "rack": return [box(v(0.1, 0, 0), v(0.35, +a.n / 2 - 0.05, 0.45))];
    case "distance": return [box(v((SENSOR.front + SENSOR.back) / 2, 0, 0), v((SENSOR.front - SENSOR.back) / 2 - 0.05, SENSOR.h / 2 - 0.05, SENSOR.w / 2 - 0.05))];
    case "turntable": {
      // open in the middle: a ring of teeth, and on each side of it two bars with the pin holes
      const big = +a.teeth === 60, inner = big ? 1.45 : 0.5, bars = (s: number): Shape[] => [-1, 1].map(k => box(v(0, k * (big ? 2 : 1), s), v(big ? 1.45 : 1.3, H, H)));
      const ring = (r: number, z: number, h: number): Shape[] => Array.from({ length: 16 }, (_, k) => { const t = (k * Math.PI) / 8; return cyl(v((Math.cos(t) * (r + inner)) / 2, (Math.sin(t) * (r + inner)) / 2, z), (r - inner) / 2, h); });
      const base = [...bars(-1), ...ring(big ? 3.3 : 1.35, -0.42, 0.06)], top = [...bars(1), ...ring(big ? 3.67 : 1.67, 0.05, 0.4)];
      return sub === "base" ? base : sub === "top" ? top : [...base, ...top];
    }
    case "pulley": return [cyl(v(0, 0, 0), 1.45, 0.22)];
    case "wheel": {
      const r = +a.d / 16, h = +a.w / 16;
      // the middle of a big wheel is 1 hole thick, and its tyre is wider: what is no wider than the space in the tyre goes in as far as the middle
      return +a.d < 40 ? [cyl(v(0, 0, 0), r, h)] : [{ kind: "cyl", c: v(0, 0, 0), r, h, hollow: +a.d >= 80 ? 4.74 : 2.71 }, cyl(v(0, 0, 0), r - 0.5, 0.5)];
    }
    case "box": return boxSides(a);
    case "ball": return [{ kind: "sphere", c: v(0, 0, 0), r: 19 / 16 }];
    case "hframe": return [box(v(0, 2, 0), v(1.45, H, H)), box(v(0, -2, 0), v(1.45, H, H)), box(v(0, 0, 0), v(H, 1.5, H))];
    case "qrack": {
      // the arc as short straight pieces, from the teeth (r 8.7) to the outer edge (r 10.45)
      const out: Shape[] = [];
      for (let k = 0; k < 9; k++) {
        const a = Math.PI / 2 + ((k + 0.5) / 9) * (Math.PI / 2), r = 9.55;
        out.push({ kind: "box", c: v(Math.cos(a) * r, Math.sin(a) * r, 0), h: v(0.8, 0.82, 0.45) });
      }
      return out;
    }
    case "motorL": case "motorM": {
      if (sub === "rotor") return [cyl(v(0, 0, 0.5), MOTOR.rotorR, 0.45)];
      const w = MOTOR[p.part === "motorL" ? "L" : "M"].width;
      return [box(v((MOTOR.front - (MOTOR.length - MOTOR.front)) / 2, 0, -MOTOR.height / 2), v(MOTOR.length / 2 - 0.05, w / 2 - 0.05, MOTOR.height / 2 - 0.05))];
    }
    case "hub": return [box(v(0, 0, 0), v(HUB_SIZE.L / 2 - 0.05, HUB_SIZE.H / 2 - 0.05, HUB_SIZE.W / 2 - 0.05))];
    case "bent": return MORE.bent.boxes(a).map(([x, y]) => cyl(v(x, y, 0), H, H));
    default: return Object.hasOwn(MORE, p.part) ? MORE[p.part].boxes(a).map(([x, y, z, hx, hy, hz]) => box(v(x, y, z), v(hx, hy, hz))) : [];
  }
}

/** Points on a shape's surface, about `step` apart. */
export function sample(s: Shape, step = 0.3): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  const n = (len: number) => Math.max(1, Math.ceil(len / step));
  if (s.kind === "box") {
    const { c, h } = s;
    const ax = [h.x, h.y, h.z];
    for (let f = 0; f < 3; f++) for (const sg of [-1, 1]) {
      const u = (f + 1) % 3, w = (f + 2) % 3, nu = n(2 * ax[u]), nw = n(2 * ax[w]);
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nw; j++) {
        const p = [0, 0, 0];
        p[f] = sg * ax[f]; p[u] = -ax[u] + (2 * ax[u] * i) / nu; p[w] = -ax[w] + (2 * ax[w] * j) / nw;
        out.push(v(c.x + p[0], c.y + p[1], c.z + p[2]));
      }
    }
  } else if (s.kind === "cyl") {
    const ring = Math.max(8, n(2 * Math.PI * s.r)), along = n(2 * s.h);
    for (let k = 0; k <= along; k++) for (let i = 0; i < ring; i++) {
      const t = (i / ring) * Math.PI * 2;
      out.push(v(s.c.x + Math.cos(t) * s.r, s.c.y + Math.sin(t) * s.r, s.c.z - s.h + (2 * s.h * k) / along));
    }
    // the end faces
    for (const z of [-s.h, s.h]) for (let rr = step; rr < s.r; rr += step) if (rr > (s.hollow ?? 0)) for (let i = 0; i < ring; i++) {
      const t = (i / ring) * Math.PI * 2;
      out.push(v(s.c.x + Math.cos(t) * rr, s.c.y + Math.sin(t) * rr, s.c.z + z));
    }
  } else {
    const k = Math.max(6, n(Math.PI * s.r));
    for (let i = 0; i <= k; i++) for (let j = 0; j < 2 * k; j++) {
      const th = (i / k) * Math.PI, ph = (j / k) * Math.PI;
      out.push(v(s.c.x + s.r * Math.sin(th) * Math.cos(ph), s.c.y + s.r * Math.cos(th), s.c.z + s.r * Math.sin(th) * Math.sin(ph)));
    }
  }
  return out;
}

const MARGIN = 0.06;
/** This far from a cylinder's axis: is there something, at least `by` deep? */
export const within = (s: { r: number; hollow?: number }, d: number, by: number) => d < s.r - by && (!s.hollow || d > s.hollow + by);
export function inside(s: Shape, p: THREE.Vector3) {
  if (s.kind === "box") return Math.abs(p.x - s.c.x) < s.h.x - MARGIN && Math.abs(p.y - s.c.y) < s.h.y - MARGIN && Math.abs(p.z - s.c.z) < s.h.z - MARGIN;
  if (s.kind === "cyl") return Math.abs(p.z - s.c.z) < s.h - MARGIN && within(s, Math.hypot(p.x - s.c.x, p.y - s.c.y), MARGIN);
  return p.distanceTo(s.c) < s.r - MARGIN;
}

interface Part { i: number; body: number; fastener: boolean; teeth: boolean; local: THREE.Matrix4; shapes: Shape[]; pts: THREE.Vector3[]; radius: number; centre: THREE.Vector3 }
export interface Hit { a: number; b: number; at: THREE.Vector3 }

export class Collider {
  private parts: Part[] = [];
  /** Hinge / slide lines between pairs of bodies: "a:b" → lines (point, direction), at rest. */
  private lines = new Map<string, { p: THREE.Vector3; d: THREE.Vector3 }[]>();

  /** Pins that sit in or against the other part as built: that isn't a collision later either. */
  private touching = new Set<string>();

  /** `meant`: pairs of placements that are there to knock on each other. */
  constructor(mech: Mechanism, placements: Placement[], include: (i: number) => boolean, private meant: [number, number][] = []) {
    for (const [key, body] of mech.bodyOf) {
      const [si, sub] = key.split(":"), i = +si;
      const p = placements[i];
      if (!include(i) || p.prop) continue;
      const shapes = shapesOf(p, sub === "main" ? undefined : sub);
      if (!shapes.length) continue;
      const pts = shapes.flatMap(s => sample(s));
      const centre = pts.reduce((m, q) => m.add(q), v(0, 0, 0)).divideScalar(pts.length);
      const radius = Math.max(...pts.map(q => q.distanceTo(centre)));
      this.parts.push({ i, body, fastener: FASTENERS.has(p.part), teeth: ["gear", "rack", "qrack", "turntable"].includes(p.part), local: placementMatrix(p), shapes, pts, radius, centre });
    }
    const addLine = (a: number, b: number, p: THREE.Vector3, d: THREE.Vector3) => {
      for (const k of [`${a}:${b}`, `${b}:${a}`]) { if (!this.lines.has(k)) this.lines.set(k, []); this.lines.get(k)!.push({ p, d }); }
    };
    for (const j of mech.joints) addLine(j.parent, j.child, j.p, j.dir);
    for (const l of mech.loops) addLine(l.a, l.b, l.p, l.dir);
    this.parts.forEach((A, x) => this.parts.forEach((B, y) => {
      if (y <= x || A.fastener === B.fastener || A.body === B.body || !this.lines.has(`${A.body}:${B.body}`)) return;
      for (const [P, Q] of [[A, B], [B, A]]) {
        const toQ = Q.local.clone().invert().multiply(P.local), r = new THREE.Vector3();
        if (P.pts.some(p => { r.copy(p).applyMatrix4(toQ); return Q.shapes.some(s => inside(s, r)); })) { this.touching.add(`${x}:${y}`); return; }
      }
    }));
  }

  /** Every pair of parts passing through each other, with the bodies posed by `pose` (rest → now). */
  check(pose: (body: number) => THREE.Matrix4, first = false): Hit[] {
    const hits: Hit[] = [];
    const world = this.parts.map(pt => pose(pt.body).clone().multiply(pt.local));
    const inv = world.map(m => m.clone().invert());
    const centres = this.parts.map((pt, k) => pt.centre.clone().applyMatrix4(world[k]));
    const q = new THREE.Vector3(), r = new THREE.Vector3(), M = new THREE.Matrix4();
    for (let x = 0; x < this.parts.length; x++) for (let y = x + 1; y < this.parts.length; y++) {
      const A = this.parts[x], B = this.parts[y];
      if (A.body === B.body || this.meant.some(([a, b]) => (a === A.i && b === B.i) || (a === B.i && b === A.i))) continue;
      if (centres[x].distanceTo(centres[y]) > A.radius + B.radius) continue;
      const lines = this.lines.get(`${A.body}:${B.body}`) ?? [];
      // meshing teeth interleave
      if (A.teeth && B.teeth) continue;
      // a pin or axle passes through the holes of the parts it joins; one that only stands in the way (a stop) counts
      if (lines.length && (A.fastener || B.fastener)) {
        const f = A.fastener ? x : y, atRest = v(0, 0, 0).applyMatrix4(this.parts[f].local);
        if (A.fastener && B.fastener) continue;
        if (lines.some(l => atRest.clone().sub(l.p).cross(l.d).length() < 0.62)) continue;
        if (this.touching.has(`${x}:${y}`)) continue;
      }
      // lines are at rest in A's body frame: bring the point back to A's rest pose
      const backA = pose(A.body).clone().invert();
      for (const [P, Q, kP, kQ] of [[A, B, x, y], [B, A, y, x]] as const) {
        const toQ = M.multiplyMatrices(inv[kQ], world[kP]), far = Q.radius * Q.radius;
        for (const p0 of P.pts) {
          r.copy(p0).applyMatrix4(toQ);
          if (r.distanceToSquared(Q.centre) > far || !Q.shapes.some(s => inside(s, r))) continue;
          q.copy(p0).applyMatrix4(world[kP]);
          // near the pin or axle that joins these two: that's the hole, not a collision
          const rest = q.clone().applyMatrix4(backA);
          if (lines.some(l => rest.clone().sub(l.p).cross(l.d).length() < 0.62)) continue;
          hits.push({ a: P.i, b: Q.i, at: q.clone() });
          if (first) return hits;
          break;
        }
      }
    }
    return hits;
  }
}
