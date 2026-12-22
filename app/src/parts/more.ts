import type { PartSpec } from "../kinematics/assemble";
import type { Connector } from "../kinematics/connectors";
import type { V3 } from "../projects/types";
import type { PartCat } from "../library/parts";

/**
 * The rest of the sets' building parts: frames, bent beams, cross blocks, turntables, sensors.
 * One entry says everything about a part: its LDraw file and how that sits in our frame, its
 * connectors, its solid boxes, its weight and its description. Hole positions were read from the
 * LDraw files (scripts/part-holes.mjs). Frame of reference as everywhere: 1 = one hole = 8 mm,
 * flat parts lie in the xy plane with their holes along z.
 */
type Args = Record<string, string | number>;
type B = [cx: number, cy: number, cz: number, hx: number, hy: number, hz: number];
type Basis = [V3, V3, V3, V3?];

const X: V3 = [1, 0, 0], Y: V3 = [0, 1, 0], Z: V3 = [0, 0, 1];
const nX: V3 = [-1, 0, 0], nZ: V3 = [0, 0, -1];
const H = 0.45;

const hole = (pos: V3, axis: V3 = Z, len = 1, body?: string): Connector => ({ kind: "hole", pos, axis, len, body });
const cross = (pos: V3, axis: V3 = Z, len = 1): Connector => ({ kind: "axleHole", pos, axis, len });
/** A pin that is part of a block. It may stay empty. */
const stub = (pos: V3, axis: V3): Connector => ({ kind: "pin", pos, axis, len: 1, optional: true });
const both = (a: number[]) => a.flatMap(v => (v ? [-v, v] : [0]));

export interface MorePart {
  /** LDraw file for these arguments, and its colour when nothing else is given. */
  id: (a: Args) => string;
  color?: string;
  /** Where LDraw's x, up and toward-viewer axes point in our frame, and an offset (parts/ldraw.tsx). */
  basis: (a: Args) => Basis;
  spec: (a: Args) => PartSpec;
  boxes: (a: Args) => B[];
  name: (a: Args) => string;
  /** The arguments it comes in; empty for a part with one size. */
  sizes: { label: string; args: Args }[];
  grams: (a: Args) => number;
  cat: PartCat; desc: string; tip: string; connects: string; size?: (a: Args) => string;
  tray?: V3; order: number;
}

const FLAT: Basis = [Y, Z, X]; // LDraw: length along z, holes along y, width x
const BENT: Basis = [Y, nZ, nX]; // LDraw: arm along −z, turning towards +x
const AS_IS: Basis = [X, Y, Z];

/** Open frames l × w: round holes along z at the odd places of the rim, side holes at the even ones. */
const FRAMES: Record<string, { id: string; color: string; g: number }> = {
  "7x5": { id: "64179", color: "#1d1d20", g: 5.5 }, "11x7": { id: "39794", color: "#901f76", g: 9 },
  "15x11": { id: "39790", color: "#58bfdf", g: 15 }, "19x11": { id: "39369", color: "#fac80a", g: 38 },
};
const range = (n: number, odd: boolean) => { const o: number[] = []; for (let k = -n; k <= n; k++) if (Math.abs(k) % 2 === (odd ? 1 : 0)) o.push(k); return o; };
function frameHoles(l: number, w: number): Connector[] {
  const hx = (l - 1) / 2, hy = (w - 1) / 2, c: Connector[] = [];
  if (l === 7) {
    for (const x of [-3, -1, 1, 3]) for (const y of [-2, 2]) c.push(hole([x, y, 0]));
    for (const x of [-3, 3]) for (const y of [-1, 0, 1]) c.push(hole([x, y, 0], X));
    for (const y of [-2, 2]) for (const x of [-2, 0, 2]) c.push(hole([x, y, 0], Y));
    return c;
  }
  for (const x of range(hx, true)) for (const y of [-hy, hy]) c.push(hole([x, y, 0]));
  for (const y of range(hy - 1, true)) for (const x of [-hx, hx]) c.push(hole([x, y, 0]));
  if (l === 19) for (let x = -8; x <= 8; x++) for (let y = -4; y <= 4; y++) c.push(hole([x, y, 0]));
  for (const x of range(hx - 1, false)) for (const y of [-hy, hy]) c.push(hole([x, y, 0], Y));
  for (const y of range(hy - 1, false)) for (const x of [-hx, hx]) c.push(hole([x, y, 0], X));
  return c;
}

/** Bent beams: where the holes are, and which of them are cross holes. */
const BENTS: Record<string, { id: string; color: string; g: number; pts: [number, number, 0 | 1][] }> = {
  "4-4": { id: "32348", color: "#1d1d20", g: 1.9, pts: [[0, 0, 1], [1, 0, 0], [2, 0, 0], [3, 0, 0], [3.6, 0.8, 0], [4.2, 1.6, 0], [4.8, 2.4, 1]] },
  "7-3": { id: "32271", color: "#fac80a", g: 2.4, pts: [[0, 0, 1], [1, 0, 0], [2, 0, 0], [3, 0, 0], [4, 0, 0], [5, 0, 0], [6, 0, 0], [6.6, 0.8, 0], [7.2, 1.6, 1]] },
  "6-4": { id: "6629", color: "#f4f4f4", g: 2.4, pts: [[0, 0, 1], [1, 0, 0], [2, 0, 0], [3, 0, 0], [4, 0, 0], [5, 0, 0], [5.6, 0.8, 0], [6.2, 1.6, 0], [6.8, 2.4, 1]] },
  "double": { id: "32009", color: "#1d1d20", g: 3, pts: [[8, 0, 1], [7, 0, 0], [6, 0, 0], [5, 0, 0], [4, 0, 0], [3, 0, 0], [2, 0, 0], [0, 2, 0], [0, 3, 0], [0, 4, 1]] },
};
const ANGLES: Record<string, { id: string; color: string; dir?: number }> = {
  "0": { id: "32013", color: "#a0a5a9" }, "180": { id: "32034", color: "#1d1d20", dir: 180 }, "157.5": { id: "32016", color: "#58bfdf", dir: 157.5 },
  "135": { id: "32192", color: "#f4f4f4", dir: 135 }, "112.5": { id: "32015", color: "#1d1d20", dir: 112.5 }, "90": { id: "32014", color: "#fac80a", dir: 90 },
};
const one = (a: Args) => [{ label: "", args: a }];

export const MORE: Record<string, MorePart> = {
  frame: {
    id: a => FRAMES[`${a.l}x${a.w}`].id, basis: () => FLAT, order: 11, cat: "Frames",
    name: a => (+a.l === 19 ? "Base plate 11×19" : `Frame ${a.w}×${a.l}`), size: a => `${a.w} × ${a.l} holes`,
    sizes: [["7×5", 7, 5], ["11×7", 11, 7], ["15×11", 15, 11], ["19×11 base plate", 19, 11]].map(([label, l, w]) => ({ label: String(label), args: { l, w } })),
    spec: a => ({ connectors: frameHoles(+a.l, +a.w) }),
    boxes: a => {
      const hx = +a.l / 2, hy = +a.w / 2;
      if (+a.l === 19) return [[0, 0, 0, hx - 0.05, hy - 0.05, H]];
      return [[0, hy - 0.5, 0, hx - 0.05, H, H], [0, 0.5 - hy, 0, hx - 0.05, H, H], [hx - 0.5, 0, 0, H, hy - 1, H], [0.5 - hx, 0, 0, H, hy - 1, H]];
    },
    grams: a => FRAMES[`${a.l}x${a.w}`].g, tray: [-Math.PI / 2, 0, 0],
    connects: "Pins from above at the odd holes of its rim, from the side at the even ones",
    desc: "A stiff rectangle in one piece. A square made of four beams folds; this one can't.",
    tip: "Lay one flat as the foot of a tall model, or stand one up as a wall with room for gears inside.",
  },
  tbeam: {
    id: () => "60484", basis: () => [Y, Z, X, [2, 0, 0]], order: 12, cat: "Beams", name: () => "T-beam 3×3", size: () => "3 × 3 holes",
    sizes: one({}), spec: () => ({ connectors: [[0, 0], [0, -1], [0, 1], [1, 0], [2, 0]].map(([x, y]) => hole([x, y, 0])) }),
    boxes: () => [[0, 0, 0, H, 1.45, H], [1.4, 0, 0, 1.05, H, H]], grams: () => 1.4, tray: [-Math.PI / 2, 0, 0],
    connects: "Pins and axles through its 5 holes", desc: "Three holes across, two more down the middle.", tip: "Holds a crossing of two beams square: three pins on two lines.",
  },
  bent: {
    id: a => BENTS[a.kind].id, basis: a => (a.kind === "double" ? [Y, Z, X] : BENT), order: 12, cat: "Beams",
    name: a => (a.kind === "double" ? "Double-bent beam 11.5" : `Bent beam ${a.kind}`), size: a => (a.kind === "double" ? "7 + 4 holes, bent twice by 45°" : `${a.kind} holes, bent 53°`),
    sizes: Object.keys(BENTS).map(kind => ({ label: kind, args: { kind } })),
    spec: a => ({ connectors: BENTS[a.kind].pts.map(([x, y, c]) => (c ? cross([x, y, 0]) : hole([x, y, 0]))) }),
    boxes: a => {
      // one block per hole and one between each two, so the bend follows
      const p = BENTS[a.kind].pts, out: B[] = [];
      p.forEach(([x, y], i) => {
        out.push([x, y, 0, 0.36, 0.36, H]);
        const q = p[i + 1];
        if (q) { const n = Math.max(1, Math.round(Math.hypot(q[0] - x, q[1] - y) / 0.5) - 1); for (let k = 1; k <= n; k++) out.push([x + ((q[0] - x) * k) / (n + 1), y + ((q[1] - y) * k) / (n + 1), 0, 0.34, 0.34, H]); }
      });
      return out;
    },
    grams: a => BENTS[a.kind].g, tray: [-Math.PI / 2, 0, 0],
    connects: "Pins in the round holes, axles in the cross holes at its ends", desc: "A beam with a bend, and a cross hole at each end. A 3-4-5 triangle puts the holes past the bend on known places.",
    tip: "An axle in the end hole turns the whole beam: good for fingers, legs and claws.",
  },
  tri: {
    id: () => "99773", basis: () => FLAT, order: 13, cat: "Beams", name: () => "Triangle, thin", size: () => "5 × 3 holes, half as thick as a beam",
    sizes: one({}), spec: () => ({ connectors: [hole([0, 0, 0], Z, 0.5), hole([0, -1, 0], Z, 0.5), hole([0, 1, 0], Z, 0.5), hole([-1, 0, 0], Z, 0.5), hole([-2, 0, 0], Z, 0.5), cross([0, -2, 0], Z, 0.5), cross([0, 2, 0], Z, 0.5)] }),
    boxes: () => [[0, 0, 0, H, 2.4, 0.2], [-1, 0, 0, 0.6, 1.2, 0.2], [-2, 0, 0, H, H, 0.2]], grams: () => 0.8, tray: [-Math.PI / 2, 0, 0],
    connects: "Pins in the round holes, axles in the two cross holes", desc: "A flat triangle: three joints that keep their distance.", tip: "The coupler of a linkage that has to carry a third point.",
  },
  crossPins: {
    id: () => "48989", color: "#a0a5a9", basis: () => AS_IS, order: 26, cat: "Connectors", name: () => "Cross block with 4 pins",
    sizes: one({}), spec: () => ({ connectors: [hole([0, 0, 0]), hole([0, -1, 0], X), hole([0, 1, 0], X), ...both([1]).flatMap(y => both([1]).map(z => stub([0, y, z], Z)))] }),
    boxes: () => [[0, 0, 0, H, 1.4, H]], grams: () => 1.1, connects: "Its own pins into two beams; pins at right angles through its holes",
    desc: "Joins a beam on each side and gives two holes at right angles between them.", tip: "The quickest way to turn a corner out of a wall of beams.",
  },
  cornerPins: {
    id: () => "55615", color: "#a0a5a9", basis: () => AS_IS, order: 26, cat: "Connectors", name: () => "Corner with 4 pins",
    sizes: one({}), spec: () => ({ connectors: [hole([0, 0, 0], X), hole([0, 0, -2], X), hole([0, 2, 0], X), hole([0, 0, -1], Y), hole([0, 1, 0], Z), stub([0, -1, 0], Y), stub([0, -1, -2], Y), stub([0, 0, 1], Z), stub([0, 2, 1], Z)] }),
    boxes: () => [[0, 0, -1, H, H, 1.4], [0, 1.2, 0, H, 1.2, H]], grams: () => 1.6, connects: "Two pins down into a floor, two pins into a wall",
    desc: "Fixes two parts at a right angle with two pins in each: the joint can't swing.", tip: "Stands a beam up on a frame.",
  },
  crossBlock: {
    id: a => (+a.n === 2 ? "6536" : "32184"), basis: () => AS_IS, order: 27, cat: "Connectors", name: a => `Cross block 1×${a.n}`,
    sizes: [{ label: "1×2", args: { n: 2 } }, { label: "1×3", args: { n: 3 } }],
    spec: a => ({ connectors: +a.n === 2 ? [cross([0, 0, 0], X), hole([0, -1, 0])] : [cross([0, -1, 0], X), cross([0, 1, 0], X), hole([0, 0, 0])] }),
    boxes: a => (+a.n === 2 ? [[0, -0.5, 0, H, 0.95, H]] : [[0, 0, 0, H, 1.4, H]]), grams: a => (+a.n === 2 ? 0.5 : 0.7),
    connects: "An axle one way, a pin at right angles to it", desc: "Turns a direction: locked to an axle, with a round hole across.", tip: "Slide it on a turning axle to make a short crank, or on a fixed one to hold a beam.",
  },
  crossBlockP: {
    id: () => "42003", color: "#b40000", basis: () => AS_IS, order: 27, cat: "Connectors", name: () => "Cross block 1×3, two pin holes",
    sizes: one({}), spec: () => ({ connectors: [cross([0, 1, 0], X), hole([0, 0, 0]), hole([0, -1, 0])] }),
    boxes: () => [[0, 0, 0, H, 1.4, H]], grams: () => 0.7, connects: "An axle one way, two pins across", desc: "Two pins hold it to a beam without swinging, and an axle sits at right angles.", tip: "Ends of an axle that must not turn.",
  },
  angle: {
    id: a => ANGLES[a.deg].id, basis: () => AS_IS, order: 27, cat: "Connectors", name: a => (+a.deg === 0 ? "Axle connector with pin hole" : `Angle connector ${a.deg}°`),
    sizes: Object.keys(ANGLES).map(deg => ({ label: +deg ? `${deg}°` : "single", args: { deg: +deg } })),
    spec: a => {
      const d = ANGLES[a.deg].dir, out = [hole([0, 0, 0], X), cross([0, 0, 1], Z)];
      if (d !== undefined) { const r = (d * Math.PI) / 180; const u: V3 = [0, Math.sin(r), Math.cos(r)]; out.push(cross(u, u)); }
      return { connectors: out };
    },
    boxes: a => {
      const d = ANGLES[a.deg].dir, out: B[] = [[0, 0, 0, H, 0.4, 0.4], [0, 0, 0.9, 0.4, 0.4, 0.55]];
      if (d !== undefined) { const r = (d * Math.PI) / 180; for (const t of [0.6, 1, 1.25]) out.push([0, Math.sin(r) * t, Math.cos(r) * t, 0.36, 0.3, 0.3]); }
      return out;
    },
    grams: () => 0.7, connects: "An axle in each arm, a pin across the middle", desc: "Holds two axles end to end at a fixed angle, with a pin hole in the elbow.", tip: "Triangles and masts that aren't square.",
  },
  joiner: {
    id: () => "59443", color: "#f4f4f4", basis: () => AS_IS, order: 28, cat: "Connectors", name: () => "Axle joiner",
    sizes: one({}), spec: () => ({ fastener: true, connectors: [cross([0, 0, -0.5]), cross([0, 0, 0.5])] }),
    boxes: () => [[0, 0, 0, 0.36, 0.36, 0.95]], grams: () => 0.4, connects: "Two axles, end to end", desc: "Makes one long axle of two.", tip: "Push each axle in one hole deep.",
  },
  block3: {
    id: () => "39793", color: "#901f76", basis: () => FLAT, order: 25, cat: "Connectors", name: () => "Connector block 3×3", size: () => "3 × 3 × 1 holes",
    sizes: one({}), spec: () => ({ connectors: [hole([0, 0, 0]), hole([1, 0, 0]), hole([-1, 0, 0]), hole([0, 1, 0]), hole([0, -1, 0]), ...[-1, 1].flatMap(x => [-1, 1].map(y => hole([x, y, 0], Y)))] }),
    boxes: () => [[0, 0, 0, 1.4, 1.4, H]], grams: () => 2.4, connects: "Pins through its face and through two sides", desc: "A solid square with holes two ways.", tip: "A strong corner, or a carriage with holes to spare.",
  },
  rodEnd: {
    id: () => "22961", color: "#f4f4f4", basis: () => [X, Z, [0, -1, 0]], order: 28, cat: "Connectors", name: () => "Axle with pin hole",
    sizes: one({}), spec: () => ({ connectors: [hole([0, 0, 0]), { kind: "axle", pos: [1, 0, 0], axis: X, len: 1 }] }),
    boxes: () => [[0, 0, 0, 0.4, 0.4, H]], grams: () => 0.4, connects: "A pin through its eye, its stub in a cross hole", desc: "A round eye on the end of a short axle.", tip: "The end of a push rod.",
  },
  tooth: {
    id: () => "48267", color: "#f4f4f4", basis: () => [Y, Z, X], order: 41, cat: "Other", name: () => "Tooth 1×3",
    sizes: one({}), spec: () => ({ connectors: [cross([0, 0, 0], Z, 0.8)] }),
    boxes: () => [[0, 0, 0, H, H, 0.4], [-1.2, 0, 0, 1.1, 0.3, 0.3]], grams: () => 0.7, connects: "An axle", desc: "A claw tip locked to an axle.", tip: "The end of a gripper finger.",
  },
  turntable: {
    id: a => (+a.teeth === 60 ? "18938" : "99010"), basis: () => FLAT, order: 19, cat: "Gears", name: a => `Turntable ${a.teeth} teeth`, size: a => (+a.teeth === 60 ? "7 holes across" : "3 holes across"),
    sizes: [{ label: "28 teeth", args: { teeth: 28 } }, { label: "60 teeth", args: { teeth: 60 } }],
    spec: a => {
      const big = +a.teeth === 60, at = (z: number, body: string) => (big ? [-1, 0, 1].flatMap(x => [-2, 2].map(y => hole([x, y, z], Y, 1, body))) : [-1, 1].map(y => hole([0, y, z], X, 1, body)));
      return {
        bodies: ["base", "top"], connectors: [...at(-1, "base"), ...at(1, "top"), { kind: "gear", pos: [0, 0, 0], axis: Z, r: +a.teeth / 16, body: "top" }],
        internal: [{ kind: "hinge", a: "base", b: "top", pos: [0, 0, 0], axis: Z }],
      };
    },
    boxes: a => (+a.teeth === 60 ? [] : []), grams: a => (+a.teeth === 60 ? 22 : 5), tray: [-Math.PI / 2, 0, 0],
    connects: "Pins in the base and in the top; the teeth mesh with a gear", desc: "Two halves that turn on each other, the top one with gear teeth round it. It carries what stands on it.",
    tip: "Pin the base to the frame and drive the teeth with a small gear.",
  },
  colour: {
    id: () => "37308", basis: () => [nZ, Y, X], order: 3, cat: "Electronics", name: () => "Colour sensor", size: () => "3 × 3 × 3 holes",
    sizes: one({}), spec: () => ({ connectors: [...both([1]).flatMap(y => both([1]).map(z => hole([0, y, z], Z))), hole([0, 0, -1], X), hole([0, 0, 1], X), { kind: "sensor", pos: [2.45, 0, 0], axis: X }] }),
    boxes: () => [[1, 0, 0, 1.4, 1.4, 1.4]], grams: () => 13, connects: "Pins in its sides and its back",
    desc: "Sees the colour of what is right in front of it, and how much light that throws back.", tip: "It works best 8 to 16 mm from the surface. Point it at the floor to follow a line.",
  },
  force: {
    id: () => "37312", basis: () => [nZ, Y, X], order: 3, cat: "Electronics", name: () => "Force sensor", size: () => "3 × 3 × 5 holes",
    sizes: one({}), spec: () => ({ connectors: [...both([2]).flatMap(x => both([1]).flatMap(y => both([1]).map(z => hole([x, y, z], Z)))), ...both([1]).flatMap(x => both([1]).map(z => hole([x, -1, z], Y))), hole([-2, 0, -1], X), hole([-2, 0, 1], X), cross([3, 0, 0], X), { kind: "sensor", pos: [3.5, 0, 0], axis: X }] }),
    boxes: () => [[0, 0, 0, 2.45, 1.4, 1.4], [2.9, 0, 0, 0.5, 0.4, 0.4]], grams: () => 16, connects: "Pins in its sides, back and foot; an axle in its button",
    desc: "A button that also feels how hard it is pressed, up to 10 newtons.", tip: "Put an axle in the button to make a bumper.",
  },
};

export const isMore = (part: string) => Object.hasOwn(MORE, part);
/** Pins, axles and what sits on them: they live inside holes. */
export const FASTENERS = new Set(["pin", "longPin", "axle", "bush", "axlePin", "smoothPin", "smoothLongPin", "smoothAxlePin", "axlePin3", "halfBush", "joiner"]);
export const SENSORS = new Set(["distance", "colour", "force"]);
/** The turntable's two halves, as [radius, half height, middle] cylinders. */
export const TURNTABLE: Record<number, Record<"base" | "top", [number, number, number][]>> = {
  28: { base: [[1.35, 0.55, -0.85]], top: [[1.67, 0.3, -0.15], [1.35, 0.55, 0.85]] },
  60: { base: [[3.3, 0.5, -0.95]], top: [[3.67, 0.35, -0.12], [3.3, 0.55, 0.9]] },
};
