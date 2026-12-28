import * as THREE from "three";
import { placementMatrix } from "../kinematics/assemble";
import { shapesOf, type Shape } from "../kinematics/collide";
import { partLdraw } from "../parts/catalog";
import { FASTENERS } from "../parts/more";
import { PLASTIC } from "../parts/materials";
import type { Placement } from "../projects/types";

/**
 * What the sensors see, worked out from the shapes of the parts and the scenery, so a program reads
 * the same on screen and in a test without one.
 *
 *  distance  a ray from each eye to the first solid thing
 *  colour    the colour of the first thing in front, and the light it throws back over a spot 8 mm wide
 *  force     how far the button, or any part of a bumper on it, is pushed into something
 */
const V = THREE.Vector3;
const v = (x: number, y: number, z: number) => new V(x, y, z);

/** The hub's colour numbers. */
const COLOURS: [number, string][] = [[0, PLASTIC.black], [1, PLASTIC.magenta], [3, PLASTIC.blue], [4, PLASTIC.azure], [6, "#00852b"], [7, PLASTIC.yellow], [8, "#f57d20"], [9, PLASTIC.red], [10, "#ffffff"]];
const FLOOR = "#f0efe9";
const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const hubColour = (hex: string) => { const c = rgb(hex); return COLOURS.map(([n, h]) => [n, rgb(h).reduce((s, x, i) => s + (x - c[i]) ** 2, 0)]).sort((a, b) => a[1] - b[1])[0][0]; };
/** The sensor's red light coming back, 0–100: most from white and red, least from black and blue. */
const light = (hex: string) => { const [r, g, b] = rgb(hex); return Math.max(4, Math.min(99, ((0.6 * r + 0.25 * g + 0.15 * b) / 255) * 100)); };

interface Thing { i: number; key: string; m: THREE.Matrix4; prop: boolean; shapes: Shape[]; colour: string; /** Of a cube with a colour on each side: +x, -x, +y, -y, +z, -z. */ sides?: string[] }
export interface Seen { d: number; colour: string; i: number }

/** Boxes of the scenery, in its own frame. */
function propShapes(p: Placement): Shape[] {
  const a = p.args ?? {}, box = (y0: number, x: number, y: number, z: number, dx = 0): Shape => ({ kind: "box", c: v(dx, y0 + y / 2, 0), h: v(x / 2, y / 2, z / 2) });
  if (p.part === "crate") return [box(0, 3, 8, 14)];
  if (p.part === "pallet") return [box(2.2, 6, 0.4, 14.5)];
  if (p.part === "block" && a.shape === "disc") return [{ kind: "cyl", c: v(0, 0, 0), r: +a.x / 2, h: +a.z / 2 }];
  if (p.part === "block") return [{ kind: "box", c: v(0, 0, 0), h: v(+a.x / 2, +a.y / 2, +a.z / 2) }];
  return p.part === "tape" || p.part === "pen" || p.part === "toast" ? [] : shapesOf(p);
}
function colourOf(p: Placement) {
  if (typeof p.args?.color === "string") return p.args.color;
  if (p.part === "crate" || p.part === "box") return PLASTIC.cardboard;
  if (p.part === "pallet" || p.part === "block") return PLASTIC.wood;
  if (p.part === "ball" || p.part === "dart") return PLASTIC.white;
  return partLdraw(p).ids.length ? PLASTIC.lightGrey : PLASTIC.white;
}

/** On which side of a box a point lies: 0 and 1 are +x and -x, 2 and 3 +y and -y, 4 and 5 +z and -z. */
function sideAt(s: Shape, q: THREE.Vector3) {
  if (s.kind !== "box") return 0;
  const p = q.clone().sub(s.c), all = [p.x / s.h.x, -p.x / s.h.x, p.y / s.h.y, -p.y / s.h.y, p.z / s.h.z, -p.z / s.h.z];
  return all.indexOf(Math.max(...all));
}

/** Where a ray enters a shape, or Infinity. */
export function rayShape(s: Shape, o: THREE.Vector3, d: THREE.Vector3): number {
  if (s.kind === "box") {
    let near = 0, far = Infinity;
    for (const k of ["x", "y", "z"] as const) {
      const lo = s.c[k] - s.h[k] - o[k], hi = s.c[k] + s.h[k] - o[k];
      if (Math.abs(d[k]) < 1e-9) { if (lo > 0 || hi < 0) return Infinity; continue; }
      near = Math.max(near, Math.min(lo / d[k], hi / d[k])); far = Math.min(far, Math.max(lo / d[k], hi / d[k]));
    }
    return near <= far ? near : Infinity;
  }
  const p = o.clone().sub(s.c);
  if (s.kind === "sphere") { const b = p.dot(d), q = b * b - p.lengthSq() + s.r * s.r; return q < 0 ? Infinity : -b - Math.sqrt(q) >= 0 ? -b - Math.sqrt(q) : p.length() < s.r ? 0 : Infinity; }
  // a cylinder along z: its side, then its two ends
  const A = d.x * d.x + d.y * d.y, B = p.x * d.x + p.y * d.y, C = p.x * p.x + p.y * p.y - s.r * s.r;
  if (C < 0 && Math.abs(p.z) < s.h) return 0;
  let best = Infinity;
  if (A > 1e-12 && B * B - A * C >= 0) { const t = (-B - Math.sqrt(B * B - A * C)) / A; if (t >= 0 && Math.abs(p.z + d.z * t) <= s.h) best = t; }
  if (Math.abs(d.z) > 1e-9) for (const e of [-s.h, s.h]) { const t = (e - p.z) / d.z; if (t >= 0 && t < best && (p.x + d.x * t) ** 2 + (p.y + d.y * t) ** 2 <= s.r * s.r) best = t; }
  return best;
}

/**
 * How far a point that moved along `d` has gone into a shape, and the way out again, at right angles to a side. Null outside.
 * The far side is no way out, so a thin wall holds too, nor are the top and the bottom. Out sideways, past the shape, only
 * when that is less than half as far.
 */
function wayOut(s: Shape, q: THREE.Vector3, d: THREE.Vector3, up: THREE.Vector3): { deep: number; n: THREE.Vector3 } | null {
  const p = q.clone().sub(s.c);
  if (s.kind === "sphere") { const r = p.length(); return r < s.r && r > 1e-6 ? { deep: s.r - r, n: p.divideScalar(r) } : null; }
  if (s.kind === "cyl" || Math.abs(p.x) >= s.h.x || Math.abs(p.y) >= s.h.y || Math.abs(p.z) >= s.h.z) return null; // a bumper doesn't feel a round card
  let best: { deep: number; n: THREE.Vector3 } | null = null, least = Infinity;
  for (const k of ["x", "y", "z"] as const) for (const side of [-1, 1]) {
    if (Math.abs(up[k]) > 0.72 || side * d[k] > 0.3) continue;
    const deep = s.h[k] - side * p[k], far = side * d[k] < -0.3 ? deep : 2 * deep;
    if (far < least) { least = far; best = { deep, n: v(0, 0, 0) }; best.n[k] = side; }
  }
  return best;
}

export class Senses {
  private things: Thing[] = [];
  private tapes: { p: Placement; i: number; inv: THREE.Matrix4; colour: string }[] = [];
  /** Straight tapes above the floor, on a block of scenery. They stay where they are when it moves. */
  private raised: { inv: THREE.Matrix4; colour: string; x: number; z: number }[] = [];
  /** `pose` moves a part from where it was built to where it is now. `card`: the colour of a card held just now, null when that card is not there, undefined for anything else. A tile on the floor is like a card. */
  constructor(placements: Placement[], include: (i: number) => boolean, private pose: (i: number, sub: string, prop: boolean) => THREE.Matrix4, private card: (i: number) => string | null | undefined = () => undefined) {
    placements.forEach((p, i) => {
      if (!include(i) && !p.prop) return;
      const m = placementMatrix(p);
      if (p.part === "tape") { this.tapes.push({ p, i, inv: m.clone().invert(), colour: String(p.args?.color ?? PLASTIC.black) }); if (p.pos[1] > 0.1 && !p.args?.r) this.raised.push({ inv: m.clone().invert(), colour: String(p.args?.color ?? PLASTIC.black), x: +(p.args?.x ?? 2), z: +(p.args?.z ?? 2) }); return; }
      if (p.part === "cable" || p.part === "belt") return;
      const subs = p.part === "motorL" || p.part === "motorM" ? ["housing", "rotor"] : p.part === "turntable" ? ["base", "top"] : ["main"];
      for (const sub of subs) { const shapes = p.prop ? propShapes(p) : shapesOf(p, sub === "main" ? undefined : sub); if (shapes.length) this.things.push({ i, key: sub, m, prop: !!p.prop, shapes, colour: colourOf(p), sides: p.args?.sides ? String(p.args.sides).split(",") : undefined }); }
    });
  }

  /** The first solid thing along a ray, leaving out some parts (the sensor itself). */
  look(from: THREE.Vector3, dir: THREE.Vector3, far: number, skip: Set<number>, sceneryOnly = false): Seen | null {
    let best: Seen | null = null, onScenery = false;
    for (const t of this.things) {
      if (skip.has(t.i) || (sceneryOnly && !t.prop)) continue;
      const card = t.prop ? this.card(t.i) : undefined;
      if (card === null) continue;
      const inv = this.pose(t.i, t.key, t.prop).clone().multiply(t.m).invert(), o = from.clone().applyMatrix4(inv), d = dir.clone().transformDirection(inv);
      for (const s of t.shapes) { const k = rayShape(s, o, d); if (k < (best?.d ?? far)) { best = { d: k, colour: card ?? (t.sides ? t.sides[sideAt(s, o.clone().addScaledVector(d, k))] : t.colour), i: t.i }; onScenery = t.prop && !card; } }
    }
    if (best && onScenery && this.raised.length) { const on = this.tapeOn(from.clone().addScaledVector(dir, best.d)); if (on) best = { ...best, colour: on }; }
    if (dir.y < -1e-6) { const k = from.y / -dir.y; if (k >= 0 && k < (best?.d ?? far)) { const q = from.clone().addScaledVector(dir, k); best = { d: k, colour: this.floorAt(q.x, q.z), i: -1 }; } }
    return best;
  }

  /** The colour of the tape that lies on a block of scenery at a point, on top of a box or on a slope: the one laid last wins. */
  private tapeOn(at: THREE.Vector3) {
    for (let k = this.raised.length - 1; k >= 0; k--) {
      const { inv, colour, x, z } = this.raised[k], q = at.clone().applyMatrix4(inv);
      if (Math.abs(q.y) < 0.12 && Math.abs(q.x) <= x / 2 && Math.abs(q.z) <= z / 2) return colour;
    }
    return undefined;
  }

  /** The colour of the floor at a point: the tape laid last wins. */
  floorAt(x: number, z: number) {
    for (let k = this.tapes.length - 1; k >= 0; k--) {
      const { p, i, inv, colour } = this.tapes[k], a = p.args ?? {}, laid = this.card(i), q = v(x, 0, z).applyMatrix4(inv);
      if (laid === null) continue;
      if (a.r) {
        const w = +(a.w ?? 2), t = ((Math.atan2(-q.z, q.x) * 180) / Math.PI + 720) % 360, from = +(a.from ?? 0), to = +(a.to ?? 360);
        if (Math.abs(Math.hypot(q.x, q.z) - +a.r) <= w / 2 && ((t - from + 720) % 360) <= to - from) return laid ?? colour;
      } else if (Math.abs(q.x) <= +(a.x ?? 2) / 2 && Math.abs(q.z) <= +(a.z ?? 2) / 2) return laid ?? colour;
    }
    return FLOOR;
  }

  /** Colour number (−1: nothing near enough) and light thrown back (0–100). */
  colour(from: THREE.Vector3, dir: THREE.Vector3, skip: Set<number>) {
    const FAR = 5, mid = this.look(from, dir, FAR, skip);
    const side = Math.abs(dir.y) < 0.9 ? v(0, 1, 0) : v(1, 0, 0), a = dir.clone().cross(side).normalize(), b = dir.clone().cross(a).normalize();
    let sum = 0, n = 0;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      if (i * i + j * j > 5) continue;
      const s = this.look(from.clone().addScaledVector(a, i * 0.25).addScaledVector(b, j * 0.25), dir, FAR, skip);
      n++; if (s) sum += light(s.colour) * Math.min(1, 1.35 - 0.2 * s.d);
    }
    return { colour: mid ? hubColour(mid.colour) : -1, light: Math.round(Math.max(0, sum / n)), rgb: mid ? rgb(mid.colour) : [0, 0, 0] };
  }

  /** How deep a rod from `from` along `dir`, `len` long, is pushed into something. */
  push(from: THREE.Vector3, dir: THREE.Vector3, len: number, skip: Set<number>) { const s = this.look(from, dir, len, skip); return s ? len - s.d : 0; }
  /**
   * How far the scenery pushes the points of a bumper back along `dir`. A surface pushes at right angles to itself, so one
   * that is met at an angle pushes the button less, and one that only slides past the side not at all.
   */
  bump(points: THREE.Vector3[], dir: THREE.Vector3) {
    let most = 0;
    for (const t of this.things) {
      if (!t.prop || this.card(t.i) === null) continue;
      const inv = this.pose(t.i, t.key, true).clone().multiply(t.m).invert(), d = dir.clone().transformDirection(inv), up = v(0, 1, 0).transformDirection(inv);
      for (const p of points) { const q = p.clone().applyMatrix4(inv); for (const s of t.shapes) { const w = wayOut(s, q, d, up); if (w) most = Math.max(most, -w.deep * w.n.dot(d)); } }
    }
    return most;
  }
}
export const isFastener = (part: string) => FASTENERS.has(part);
