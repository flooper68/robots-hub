import * as THREE from "three";
import { FASTENERS, MORE, TURNTABLE } from "../parts/more";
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
  | { kind: "cyl"; c: THREE.Vector3; r: number; h: number } // along local z
  | { kind: "sphere"; c: THREE.Vector3; r: number };

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const box = (c: THREE.Vector3, h: THREE.Vector3): Shape => ({ kind: "box", c, h });
const cyl = (c: THREE.Vector3, r: number, h: number): Shape => ({ kind: "cyl", c, r, h });
const H = 0.45; // half a beam's thickness, a hair under

function bar(n: number, from = 0): Shape[] {
  const len = n - 1;
  return [box(v(from + len / 2, 0, 0), v(len / 2, H, H)), cyl(v(from, 0, 0), H, H), cyl(v(from + len, 0, 0), H, H)];
}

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
      const t = TURNTABLE[+a.teeth], some = (k: "base" | "top") => t[k].map(([r, h, z]) => cyl(v(0, 0, z), r, h));
      return sub === "top" || sub === "base" ? some(sub) : [...some("base"), ...some("top")];
    }
    case "pulley": return [cyl(v(0, 0, 0), 0.9, 0.22)];
    case "wheel": return [cyl(v(0, 0, 0), +a.d / 16, +a.w / 16)];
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
    for (const z of [-s.h, s.h]) for (let rr = step; rr < s.r; rr += step) for (let i = 0; i < ring; i++) {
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
export function inside(s: Shape, p: THREE.Vector3) {
  if (s.kind === "box") return Math.abs(p.x - s.c.x) < s.h.x - MARGIN && Math.abs(p.y - s.c.y) < s.h.y - MARGIN && Math.abs(p.z - s.c.z) < s.h.z - MARGIN;
  if (s.kind === "cyl") return Math.abs(p.z - s.c.z) < s.h - MARGIN && Math.hypot(p.x - s.c.x, p.y - s.c.y) < s.r - MARGIN;
  return p.distanceTo(s.c) < s.r - MARGIN;
}

interface Part { i: number; body: number; fastener: boolean; teeth: boolean; local: THREE.Matrix4; shapes: Shape[]; pts: THREE.Vector3[]; radius: number; centre: THREE.Vector3 }
export interface Hit { a: number; b: number; at: THREE.Vector3 }

export class Collider {
  private parts: Part[] = [];
  /** Hinge / slide lines between pairs of bodies: "a:b" → lines (point, direction), at rest. */
  private lines = new Map<string, { p: THREE.Vector3; d: THREE.Vector3 }[]>();

  constructor(mech: Mechanism, placements: Placement[], include: (i: number) => boolean) {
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
  }

  /** Every pair of parts passing through each other, with the bodies posed by `pose` (rest → now). */
  check(pose: (body: number) => THREE.Matrix4, first = false): Hit[] {
    const hits: Hit[] = [];
    const world = this.parts.map(pt => pose(pt.body).clone().multiply(pt.local));
    const inv = world.map(m => m.clone().invert());
    const centres = this.parts.map((pt, k) => pt.centre.clone().applyMatrix4(world[k]));
    const q = new THREE.Vector3(), r = new THREE.Vector3();
    for (let x = 0; x < this.parts.length; x++) for (let y = x + 1; y < this.parts.length; y++) {
      const A = this.parts[x], B = this.parts[y];
      if (A.body === B.body) continue;
      if (centres[x].distanceTo(centres[y]) > A.radius + B.radius) continue;
      const lines = this.lines.get(`${A.body}:${B.body}`) ?? [];
      // meshing teeth interleave
      if (A.teeth && B.teeth) continue;
      // a pin or axle passes through the holes of the parts it joins, wherever those holes are
      if (lines.length && (A.fastener || B.fastener)) continue;
      // lines are at rest in A's body frame: bring the point back to A's rest pose
      const backA = pose(A.body).clone().invert();
      for (const [P, Q, kP, kQ] of [[A, B, x, y], [B, A, y, x]] as const) {
        for (const p0 of P.pts) {
          q.copy(p0).applyMatrix4(world[kP]);
          r.copy(q).applyMatrix4(inv[kQ]);
          if (!Q.shapes.some(s => inside(s, r))) continue;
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
