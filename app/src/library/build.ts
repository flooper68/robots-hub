import * as THREE from "three";
import { PLASTIC } from "../parts/materials";
import type { Placement, Project, Step, V3 } from "../projects/types";
import { partName } from "../parts/catalog";
import { FASTENERS } from "../parts/more";
import { phaseGears } from "../kinematics/phase";
import { assemble, placementMatrix } from "../kinematics/assemble";
import { SPECS } from "../parts/specs";
import { orient } from "./orient";

/**
 * Small working models for the mechanism library, each built only from parts
 * in the two sets, on the hole grid (1 = 8 mm), and moved by the same physics
 * as the robots: how anything turns or slides follows from which holes the pins
 * and axles are in.
 *
 * Most share one frame: a black beam standing on edge (holes along z) at y = Y0,
 * with a large motor behind it on port A pinned through its top-face holes, the
 * way the forklift's lift motor is. The motor hangs down behind the beam and stands
 * on an open frame, held by two pins. Its rotor turns an axle through the beam, and
 * the mechanism is built in front of it in layers z = 1, 2, 3…
 */
export const Q = Math.PI / 2;
export const Y0 = 8.5;
const C = PLASTIC;

export interface Model {
  project: Project;
  /** Build step to simulate (all parts up to it). */
  step: number;
  camera: { pos: V3; target: V3 };
  /** Named parts, by placement index, for readouts and anatomy. */
  tags: Record<string, number>;
}

/** Axles the sets have. */
const AXLES = [2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 32];
export type XY = [number, number];
/** Where two circles meet (centre a radius ra, centre b radius rb); side ±1 picks which of the two points. */
export function meet(a: XY, ra: number, b: XY, rb: number, side: 1 | -1 = 1): XY {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
  if (d > ra + rb + 1e-9 || d < Math.abs(ra - rb) - 1e-9) throw new Error(`circles at ${a} (${ra}) and ${b} (${rb}) don't meet`);
  const t = (ra * ra - rb * rb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, ra * ra - t * t));
  return [a[0] + (dx * t - side * dy * h) / d, a[1] + (dy * t + side * dx * h) / d];
}
export const at = (p: XY, len: number, angle: number): XY => [p[0] + Math.cos(angle) * len, p[1] + Math.sin(angle) * len];
const dist = (a: XY, b: XY) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Euler angles for a rotation about z (parts lying in the frame's plane). */
export const turn = (a: number): V3 => {
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a));
  return [e.x, e.y, e.z];
};

export class Build {
  P: Placement[] = [];
  tags: Record<string, number> = {};
  private later: (() => void)[] = [];
  private marks: { from: number; title: string; goal: string }[] = [];
  /**
   * Everything added from here on is one build step, until the next `step`. What comes before the first one is
   * the step "Frame and motor". Say what to do and what to look for: somebody follows this with the parts in hand,
   * so every part of a step must be joined to something that is already there, or to the rest of its step.
   */
  step(title: string, goal: string) { this.marks.push({ from: this.P.length, title, goal }); return this; }
  add(part: string, pos: V3, opts: Partial<Placement> = {}, tag?: string) {
    this.P.push({ step: 1, part, pos, ...opts });
    if (tag) this.tags[tag] = this.P.length - 1;
    return this;
  }
  beam(n: number, pos: V3, rot: V3 = [0, 0, 0], color: string = C.black, tag?: string) { return this.add("beam", pos, { rot, args: { n, color } }, tag); }
  /** A pin along z (default), or along x / y. */
  pin(pos: V3, axis: "x" | "y" | "z" = "z") { return this.add("pin", pos, axis === "z" ? {} : { rot: axis === "x" ? [0, Q, 0] : [Q, 0, 0] }); }
  longPin(pos: V3) { return this.add("longPin", pos); }
  axle(length: number, pos: V3, axis: "x" | "y" | "z" = "z") { return this.add("axle", pos, { args: { length }, ...(axis === "z" ? {} : { rot: axis === "x" ? [0, Q, 0] : [Q, 0, 0] }) }); }
  bush(pos: V3) { return this.add("bush", pos); }
  gear(teeth: number, pos: V3, tag?: string) { return this.add("gear", pos, { args: { teeth } }, tag); }

  /**
   * Frame beam (n holes from x = 0) + large motor on port A with its rotor at hole x0, standing on an
   * open frame 15 × 11 lying on the table: its back edge is under the motor, the rest reaches forward
   * under the mechanism (z = −3.5…7.5, open inside, top at y = 1). Its middle is under x = `cx`, an odd
   * number of holes from x0. Pins from above fit at x = cx ± 1, 3, 5, 7 along its front (z = 7) and back
   * (z = −3), and at z = 2 ± 1, 3 along its sides (x = cx ± 7).
   */
  frame(x0: number, n = 15, cx = x0 + ((n - 1) / 2 > x0 + 2 ? ((n - 1) / 2 > x0 + 4 ? 5 : 3) : (n - 1) / 2 >= x0 ? 1 : (n - 1) / 2 < x0 - 4 ? -5 : (n - 1) / 2 < x0 - 2 ? -3 : -1)) {
    if (Math.abs(cx - x0) % 2 !== 1 || Math.abs(cx - x0) > 5) throw new Error(`frame: cx must be 1, 3 or 5 holes from ${x0}`);
    this.foot(cx);
    for (const x of [x0 - 2, x0 + 2]) this.pin([x, 1, -3], "y");
    this.beam(n, [0, Y0, 0], [0, 0, 0], C.black, "frame");
    return this.motor(x0);
  }
  /** The open frame on the table, 15 along x and 11 along z, its middle under x = cx, z = cz. */
  foot(cx: number, cz = 2) { return this.add("frame", [cx, 0.5, cz], { rot: [-Q, 0, 0], args: { l: 15, w: 11 } }, "foot"); }
  /** A full plate on the table with a hole everywhere, 19 × 11, its middle under x = cx, z = cz. */
  plate(cx: number, cz = 0) { return this.add("frame", [cx, 0.5, cz], { rot: [-Q, 0, 0], args: { l: 19, w: 11 } }, "plate"); }
  /** A large motor behind the frame row at y, rotor at hole x0, pinned through the frame holes 2 either side. */
  motor(x0: number, y = Y0, port = "A", tag = port === "A" ? "motor" : "motor" + port) {
    this.add("motorL", [x0, y, -1.5], { rot: [0, 0, Q], args: { port } }, tag);
    // the rotor stands one hole proud of the motor's face and touches the beam: a long pin bridges the gap
    for (const x of [x0 - 2, x0 + 2]) this.longPin([x, y, -1]);
    return this;
  }
  /**
   * More frame rows at Y0 + r (|r| ≤ 3), so pivots can be anywhere on a grid. Each is braced by an
   * L-beam 2×4 behind it (z = −1) at both ends: its short leg pinned to the row by two pins, its long
   * leg reaching the frame row, pinned there by one. Two such corners make the row rigid.
   * Rows −1 and 1 together are braced by T-beams instead. `posts` are the two x where the braces go: their
   * pins fill the backs of those holes, so nothing else can go right through there.
   */
  board(n: number, rows: number[], posts: number[] = [0, n - 1]) {
    if (rows.includes(-1) && rows.includes(1)) {
      if (rows.some(r => Math.abs(r) > 1)) throw new Error("board: rows on both sides can only be −1 and 1; brace others yourself");
      for (const r of [-1, 1]) this.beam(n, [0, Y0 + r, 0], [0, 0, 0], C.black);
      for (const x of posts) {
        const out = x === posts[0] ? 1 : -1; // the stem points into the board
        this.add("tbeam", [x, Y0, -1], out > 0 ? {} : { rot: [0, Math.PI, 0] });
        this.pin([x, Y0 - 1, -0.5]).pin([x, Y0, -0.5]).pin([x, Y0 + 1, -0.5]).pin([x + out, Y0, -0.5]);
      }
      return this;
    }
    const same = rows.filter(r => r !== 0), side = Math.sign(same[0]);
    if (same.length > 1) {
      // one L-beam a post for all of them: its short leg on the frame row (two pins), its long leg across the others
      if (same.some(r => Math.sign(r) !== side || Math.abs(r) > 3)) throw new Error("board: rows on one side, up to 3 away");
      for (const r of same) this.beam(n, [0, Y0 + r, 0], [0, 0, 0], C.black);
      for (const x of posts) {
        const out = x === posts[0] ? 1 : -1, rot: V3 = side > 0 ? (out > 0 ? [0, 0, 0] : [0, Math.PI, 0]) : (out > 0 ? [Math.PI, 0, 0] : [0, 0, Math.PI]);
        this.add("lbeam", [x, Y0, -1], { rot, args: { a: 2, b: 4, color: C.darkGrey } }).pin([x, Y0, -0.5]).pin([x + out, Y0, -0.5]);
        for (const r of same) this.pin([x, Y0 + r, -0.5]);
      }
      return this;
    }
    for (const r of rows) {
      if (r === 0) continue;
      if (Math.abs(r) > 3) throw new Error(`board row ${r} is out of an L-beam's reach`);
      this.beam(n, [0, Y0 + r, 0], [0, 0, 0], C.black);
      for (const x of posts) {
        const out = x === posts[0] ? 1 : -1; // short leg points into the board
        const rot: V3 = r > 0 ? (out > 0 ? [Math.PI, 0, 0] : [0, 0, Math.PI]) : (out > 0 ? [0, 0, 0] : [0, Math.PI, 0]);
        this.add("lbeam", [x, Y0 + r, -1], { rot, args: { a: 2, b: 4, color: C.darkGrey } });
        this.pin([x, Y0 + r, -0.5]).pin([x + out, Y0 + r, -0.5]).pin([x, Y0, -0.5]);
      }
    }
    return this;
  }
  /**
   * Keeps a bar that slides along x on its track. The bar lies in layer z at height y, against whatever is in
   * layer z − 1, which must have holes at (x, y ± 1): a `board` with rows either side does. At each x a Beam 3
   * crosses in front of the bar (layer z + 1), held by two long pins that go through a spacer above and below
   * the bar into the layer behind. The spacers are Beam 1s (the sets have 4: two keepers), or with
   * `rail` a beam of that many holes from the first x on, above and below: a proper channel.
   * Nothing on the bar may be in its way: what the bar carries in layer z + 1 stays between the keepers.
   */
  keepers(xs: number[], y: number, z = 1, rail?: number, color: string = C.darkGrey) {
    for (const s of [-1, 1]) if (rail) this.beam(rail, [xs[0], y + s, z], [0, 0, 0], color, s < 0 ? "railLow" : "railHigh");
    for (const x of xs) {
      if (!rail) for (const s of [-1, 1]) this.beam(1, [x, y + s, z], [0, 0, 0], color);
      this.beam(3, [x, y - 1, z + 1], [0, 0, Q], color);
      for (const s of [-1, 1]) this.longPin([x, y + s, z]);
    }
    return this;
  }
  /** The axle from the motor's rotor (at hole x0) through the frame, long enough to reach layer z. */
  driveAxle(x0: number, z: number, y = Y0) {
    // ends flush with layer z, so nothing in the layers in front can hit it; the rest goes into the motor
    const end = z + 0.5, len = Math.ceil(end + 2);
    return this.axle(len, [x0, y, end - len / 2]);
  }
  /**
   * What a free gear turns on, at frame hole (x, y), out to layer z. One layer out it is an axle-pin: it
   * clicks into the frame and turns there. Further out it is an axle with a bush behind the frame, so it
   * can't slide out forwards (what is on it in front stops it the other way).
   */
  freeAxle(x: number, y: number, z: number) {
    if (z === 1) return this.add("smoothAxlePin", [x, y, 0.5]);
    // flush with layer z in front; the rest sticks out behind the frame, for the bush
    const end = z + 0.5, len = AXLES.find(l => l >= end + 1.4) ?? Math.ceil(end + 1.5);
    return this.axle(len, [x, y, end - len / 2]).bush([x, y, -1]);
  }
  /**
   * A crank on the motor's axle at (x0, y): r = 1 is a Beam 2 (cross hole on the axle);
   * r ≥ 2 adds a beam of r + 1 holes on top, pinned to it so the two turn as one.
   * It points at `angle` (radians) at rest; returns the crank pin's position.
   */
  crank(x0: number, r: number, angle: number, z: number, tag: string, y = Y0, color: string = C.azure, armBelow = false): XY {
    this.add("beam2", [x0, y, z], { rot: turn(angle), args: { color: C.azure } }, tag);
    if (r >= 2) {
      // the long arm sits in front of the Beam 2 (z + 1), or behind it (z − 1)
      const za = armBelow ? z - 1 : z + 1;
      this.beam(r + 1, [x0, y, za], turn(angle), color, tag + "Arm");
      this.pin([x0 + Math.cos(angle), y + Math.sin(angle), (z + za) / 2]);
    }
    return [round(x0 + Math.cos(angle) * r), round(y + Math.sin(angle) * r)];
  }
  /** A bar of n holes from a to b (their distance must be n − 1 holes), or a thin link (5 apart). */
  bar(n: number | "link", a: XY, b: XY, z: number, color: string = C.black, tag?: string) {
    const span = n === "link" ? 5 : n - 1;
    if (Math.abs(dist(a, b) - span) > 1e-6) throw new Error(`bar ${n} from ${a} to ${b} is ${dist(a, b).toFixed(3)} holes, not ${span}`);
    const rot = turn(Math.atan2(b[1] - a[1], b[0] - a[0]));
    return n === "link" ? this.add("link", [a[0], a[1], z], { rot }, tag) : this.beam(n, [a[0], a[1], z], rot, color, tag);
  }
  /** Pin two layers together at p: next to each other (a pin) or with one between (a long pin). */
  join(p: XY, z0: number, z1: number) {
    const lo = Math.min(z0, z1), hi = Math.max(z0, z1);
    if (hi - lo === 1) return this.pin([p[0], p[1], lo + 0.5]);
    if (hi - lo === 2) return this.longPin([p[0], p[1], lo + 1]);
    throw new Error(`can't pin layers ${z0} and ${z1} at ${p}`);
  }
  /** A short beam on an axle: shows how far that axle has turned. */
  pointer(x: number, z: number, tag: string, y = Y0) { return this.add("beam2", [x, y, z], { rot: [0, 0, Q] }, tag); }

  /**
   * The small drive base: the hub, a medium motor pinned flat against each side
   * (A left, B right), big wheels on the rotors and two beam skids at the front.
   */
  driveBase(wheel: { d: number; w: number } = { d: 56, w: 14 }) {
    // bigger wheels lift the whole base, so they still stand on the floor
    const L = wheel.d / 16 - 3.5;
    this.add("hub", [0, 5 + L, 0], {}, "hub");
    for (const s of [-1, 1]) for (const x of [-4, 4]) this.pin([x, 3.5 + L, s * 3.5]);
    this.add("motorM", [-3, 3.5 + L, -6.5], { rot: orient([-1, 0, 0], [0, 1, 0]), args: { port: "A" } }, "motorA");
    this.add("motorM", [-3, 3.5 + L, 6.5], { rot: orient([-1, 0, 0], [0, -1, 0]), args: { port: "B" } }, "motorB");
    for (const s of [-1, 1]) {
      this.axle(3, [-3, 3.5 + L, s * 7.9]);
      this.add("wheel", [-3, 3.5 + L, s * (7.55 + (wheel.w / 8) / 2)], { args: wheel }, s < 0 ? "wheelA" : "wheelB");
    }
    // skids: a beam hanging from each front corner, pinned through the hub's end holes, long enough to reach the floor
    for (const s of [-1, 1]) {
      for (const y of [4.5, 3.5]) this.pin([5.5, y + L, s * 2], "x");
      this.beam(5 + Math.round(L), [6, 4.5 + L, s * 2], orient([0, -1, 0], [0, 0, 1]), C.azure, s < 0 ? "skidA" : "skidB");
    }
    return this;
  }

  /** What a pin lets turn, it should let turn easily: hinges get the pins without friction ridges, as far as the sets have them. */
  private hinges() {
    const P = this.P, mech = assemble(P, p => SPECS[p.part]?.(p.args ?? {}), () => true), left: Record<string, number> = { smoothPin: 12, smoothLongPin: 8 };
    for (const p of P) if (p.part in left) left[p.part]--;
    const holes = P.flatMap((p, i) => { if (p.prop) return []; const m = placementMatrix(p); return (SPECS[p.part]?.(p.args ?? {}).connectors ?? []).filter(c => c.kind === "hole").map(c => ({ b: mech.bodyOf.get(`${i}:${c.body ?? SPECS[p.part](p.args ?? {}).bodies?.[0] ?? "main"}`)!, len: c.len ?? 1, p: new THREE.Vector3(...c.pos).applyMatrix4(m), a: new THREE.Vector3(...c.axis).transformDirection(m) })); });
    P.forEach(p => {
      const smooth = p.part === "pin" ? "smoothPin" : p.part === "longPin" ? "smoothLongPin" : null;
      if (!smooth || !left[smooth]) return;
      const m = placementMatrix(p), at = new THREE.Vector3().applyMatrix4(m), a = new THREE.Vector3(0, 0, 1).transformDirection(m), half = p.part === "pin" ? 1 : 1.5;
      const bodies = new Set(holes.filter(h => { if (Math.abs(h.a.dot(a)) < 0.98) return false; const d = h.p.clone().sub(at), t = d.dot(a); return d.addScaledVector(a, -t).length() < 0.09 && half + h.len / 2 - Math.abs(t) > 0.2; }).map(h => h.b));
      if (bodies.size > 1) { p.part = smooth; left[smooth]--; }
    });
  }

  /** Number the build: each main part starts a step, and the pins and axles after it join that step. */
  done(id: string, name: string, camera: { pos: V3; target: V3 }, extra: Partial<Project> = {}): Model {
    const steps: Step[] = [{ title: "Parts", goal: "", do: [], tray: true }];
    if (this.marks.length) {
      const marks = [...(this.marks[0].from > 0 ? [{ from: 0, title: "Frame and motor", goal: "Pin the large motor behind the beam with two long pins, its rotor between them, and stand it on the frame with two black pins." }] : []), ...this.marks];
      marks.forEach((m, k) => {
        const mine = this.P.slice(m.from, marks[k + 1]?.from).filter(p => !p.prop), counts = new Map<string, number>();
        mine.forEach(p => { p.step = steps.length; });
        this.later.push(() => { mine.forEach(p => counts.set(partName(p), (counts.get(partName(p)) ?? 0) + 1)); steps[k + 1].do = [...counts].map(([n, q]) => `${q > 1 ? q + " × " : ""}${n}`); });
        steps.push({ title: m.title, goal: m.goal, do: [] });
      });
    }
    let cur: Placement[] = [];
    const close = () => {
      if (!cur.length) return;
      const main = cur.find(p => !FASTENERS.has(p.part)) ?? cur[0];
      const counts = new Map<string, number>();
      cur.forEach(p => counts.set(partName(p), (counts.get(partName(p)) ?? 0) + 1));
      steps.push({
        title: partName(main), goal: STEP_GOAL[main.part]?.(main) ?? `Add the ${partName(main).toLowerCase()}.`,
        do: [...counts].map(([n, q]) => `${q > 1 ? q + " × " : ""}${n}`),
      });
      cur = [];
    };
    if (!this.marks.length) for (const p of this.P) {
      if (p.prop) continue;
      if (!FASTENERS.has(p.part) && cur.some(q => !FASTENERS.has(q.part))) close();
      p.step = steps.length;
      cur.push(p);
    }
    close();
    // scenery is in the world from the start, but isn't built
    this.P.forEach(p => { if (p.prop) p.step = steps.length - 1; });
    this.hinges();
    this.later.forEach(f => f()); // the pins have their final names now
    phaseGears(this.P);
    return { project: { ...project(id, name, this.P, camera, steps), ...extra }, step: steps.length - 1, camera, tags: this.tags };
  }
}
const round = (v: number) => Math.round(v * 1e6) / 1e6;

const STEP_GOAL: Record<string, (p: Placement) => string> = {
  beam: () => "A beam: part of the frame, or one of the moving bars.",
  hub: () => "The hub: the body everything is pinned to.",
  motorL: () => "The large motor behind the frame, pinned through its top-face holes. Its rotor turns the axle through the frame.",
  motorM: () => "A medium motor, pinned through its bottom holes.",
  gear: p => `A ${p.args?.teeth}-tooth gear, locked on its axle by the cross hole.`,
  beam2: () => "A short beam with a cross hole: it turns with its axle.",
  rack: () => "The rack, its teeth facing the gear.",
  link: () => "A thin link, free to swing on the pins at both ends.",
  pulley: () => "A pulley on the axle, for the belt to run in.",
  belt: () => "Stretch the belt round both pulleys.",
  wheel: () => "A wheel on the axle.",
};

function project(id: string, name: string, placements: Placement[], camera: { pos: V3; target: V3 }, steps: Step[]): Project {
  return {
    id: "m-" + id, name, blurb: "", time: "", level: "", placements, camera, steps,
    controls: [{ port: "A", label: "Motor A", min: -720, max: 720, fromStep: 1 }],
    programs: [], components: [],
  };
}

/** Looking at the front of the frame, a little from the right and above. */
export const view = (x: number, y = Y0 - 1, dist = 26): { pos: V3; target: V3 } => ({ pos: [x + dist * 0.3, y + dist * 0.35, dist], target: [x, y, 0.5] });
