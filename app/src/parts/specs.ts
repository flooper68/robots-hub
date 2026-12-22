import type { Connector, InternalJoint } from "../kinematics/connectors";
import type { PartSpec } from "../kinematics/assemble";
import type { V3 } from "../projects/types";
import { BEAM } from "./geometry";
import { pitchRadius, RACK_HOLE_TO_PITCH } from "./gears";
import { MM } from "./materials";
import { MORE } from "./more";

/**
 * Where each part connects, in the same frame its 3D model is drawn in.
 * Dimensions follow the LDraw CAD parts and the official spec sheet (docs/part-spec.md).
 */
type Args = Record<string, string | number>;
const Z: V3 = [0, 0, 1], Y: V3 = [0, 1, 0], X: V3 = [1, 0, 0];
const T = BEAM.thickness;

const hole = (pos: V3, axis: V3 = Z, len = T, body?: string): Connector => ({ kind: "hole", pos, axis, len, body });
const slide = (from: V3, dir: V3, len: number): Connector => ({ kind: "slide", pos: from, axis: dir, len });

/** Hub 45601 lying flat: length 11 along x (Bluetooth/USB end at +x), width 7 along z, height 4 along y. */
export const HUB_SIZE = { L: 11, H: 4, W: 7 };
/**
 * Angular motors 45603 / 45602. Local frame: rotor axis +z, housing top face at z = 0,
 * rotor disc standing 0.75 proud. Length 9 along x: front end at x = +1.5 (rotor is
 * 1.5 from the front), back end at −7.5. Width along y. Housing height 3 (z −3…0).
 */
export const MOTOR = {
  M: { width: 3 },
  L: { width: 5 },
  length: 9, front: 1.5, height: 3, rotorProud: 1.0, rotorR: 11.6 * MM, whiteLen: 4.2,
};
/** Distance sensor 45604: eyes look along +x. 7 wide (z), 2.9 tall (y), front face at x = 0.8, back at −3.15. */
export const SENSOR = { w: 7, h: 2.9, front: 0.8, back: -3.15, block: 2, eyeZ: 2 };

export const SPECS: Record<string, (a: Args) => PartSpec> = {
  beam: a => {
    const n = +a.n;
    if (n === 1) return { connectors: [hole([0, 0, 0])], fastener: true }; // a spacer on a pin
    return { connectors: [...Array.from({ length: n }, (_, i) => hole([i, 0, 0])), slide([0, 0, 0], X, n - 1)] };
  },
  lbeam: a => {
    const A = +a.a, B = +a.b;
    return {
      connectors: [
        ...Array.from({ length: A }, (_, i) => hole([i, 0, 0])),
        // the small one's long leg ends in a cross hole
        ...Array.from({ length: B - 1 }, (_, j): Connector => (A === 2 && j === B - 2 ? { kind: "axleHole", pos: [0, j + 1, 0], axis: Z, len: 1 } : hole([0, j + 1, 0]))),
        slide([0, 0, 0], X, A - 1), slide([0, 0, 0], Y, B - 1),
      ],
    };
  },
  pin: () => ({ fastener: true, connectors: [{ kind: "pin", pos: [0, 0, 0], axis: Z, len: 2 }] }),
  longPin: () => ({ fastener: true, connectors: [{ kind: "pin", pos: [0, 0, 0], axis: Z, len: 3 }] }),
  // the same pins without friction ridges: they turn freely, for hinges
  smoothPin: () => ({ fastener: true, connectors: [{ kind: "pin", pos: [0, 0, 0], axis: Z, len: 2 }] }),
  smoothLongPin: () => ({ fastener: true, connectors: [{ kind: "pin", pos: [0, 0, 0], axis: Z, len: 3 }] }),
  smoothAxlePin: () => ({ fastener: true, connectors: [{ kind: "pin", pos: [0, 0, -0.5], axis: Z, len: 1 }, { kind: "axle", pos: [0, 0, 0.5], axis: Z, len: 1 }] }),
  axlePin3: () => ({ fastener: true, connectors: [{ kind: "pin", pos: [0, 0, -1], axis: Z, len: 1 }, { kind: "axle", pos: [0, 0, 0.5], axis: Z, len: 2 }] }),
  halfBush: () => ({ fastener: true, connectors: [{ kind: "axleHole", pos: [0, 0, 0], axis: Z, len: 0.5 }] }),
  axlePin: () => ({ fastener: true, connectors: [{ kind: "pin", pos: [0, 0, -0.5], axis: Z, len: 1 }, { kind: "axle", pos: [0, 0, 0.5], axis: Z, len: 1 }] }),
  axle: a => ({ fastener: true, connectors: [{ kind: "axle", pos: [0, 0, 0], axis: Z, len: +a.length }] }),
  bush: () => ({ fastener: true, connectors: [{ kind: "axleHole", pos: [0, 0, 0], axis: Z, len: 0.95 }] }),
  // double-bevel gears are a full stud thick
  // (the blue one with clutch teeth has a round hole: it turns freely on an axle)
  gear: a => ({ connectors: [a.clutch ? hole([0, 0, 0]) : { kind: "axleHole", pos: [0, 0, 0], axis: Z, len: 1 }, { kind: "gear", pos: [0, 0, 0], axis: Z, r: pitchRadius(+a.teeth) }] }),
  /**
   * Gear rack 1 × 13 (64781), centred: runs along y (±6.5), teeth face −x with
   * their pitch line a quarter stud in front of the centre line. Cross holes
   * (axis z) 5 studs either side of the middle; round pin holes (axis x) at the ends.
   * The 1 × 7 rack (87761) is the same, with its cross holes 2 studs from the middle.
   */
  rack: a => {
    // the teeth stop short of the raised ends with the holes: 22 teeth on the long one, 6 on the short one
    const half = +a.n / 2, at = half - 1.5, teeth = +a.n === 7 ? 1.2 : 4.4;
    return {
      connectors: [
        { kind: "axleHole", pos: [0, -at, 0], axis: Z, len: 1 },
        { kind: "axleHole", pos: [0, at, 0], axis: Z, len: 1 },
        hole([0, -(half - 0.5), 0], X, 1), hole([0, half - 0.5, 0], X, 1),
        { kind: "rack", pos: [-RACK_HOLE_TO_PITCH, -teeth, 0], axis: [-1, 0, 0], dir: Y, len: 2 * teeth },
      ],
    };
  },
  wheel: a => {
    const big = +a.d >= 40;
    const c: Connector[] = [
      // the tyre is wider than the rim: the holes in it are one hole deep
      { kind: "axleHole", pos: [0, 0, 0], axis: Z, len: 1 },
      { kind: "wheel", pos: [0, 0, 0], axis: Z, r: (+a.d / 2) * MM },
    ];
    // pin holes along the 4 spokes: 2 on each of the 56 mm wheel's, 4 on the 88 mm one's, which has 3 more between each two spokes
    if (big) for (let k = 1; k <= (+a.d >= 80 ? 4 : 2); k++) for (const [x, y] of [[k, 0], [-k, 0], [0, k], [0, -k]]) c.push(hole([x, y, 0]));
    if (+a.d >= 80) for (const i of [-1, 1]) for (const j of [-1, 1]) for (const [x, y] of [[2, 3], [3, 3], [3, 2]]) c.push(hole([i * x, j * y, 0]));
    return { connectors: c };
  },
  // Beam 2 (60483): cross hole at x = 0, round hole at x = 1 — a short crank
  beam2: () => ({ connectors: [{ kind: "axleHole", pos: [0, 0, 0], axis: Z, len: 1 }, hole([1, 0, 0])] }),
  // Link 1 × 6 (2739a): thin, round holes 5 apart
  link: () => ({ connectors: [hole([0, 0, 0], Z, 0.6), hole([5, 0, 0], Z, 0.6)] }),
  // wedge belt wheel (4185): half a stud thick, the bottom of its groove 11 mm out
  pulley: () => ({ connectors: [{ kind: "axleHole", pos: [0, 0, 0], axis: Z, len: 0.5 }, { kind: "pulley", pos: [0, 0, 0], axis: Z, r: 1.37 }] }),
  // a rubber belt around two pulleys `len` apart along x; it moves with them, not as a body
  belt: a => ({ ride: true, connectors: [{ kind: "belt", pos: [0, 0, 0], axis: Z }, { kind: "belt", pos: [+a.len, 0, 0], axis: Z }] }),
  hub: () => {
    // from the LDraw model (45601): long sides have a column of 3 near each end and
    // one low hole at ±2; ends have 2 columns × 3 rows; 4 vertical holes in the face corners
    const { L, H, W } = HUB_SIZE;
    const c: Connector[] = [];
    const rows = [-1.5, -0.5, 0.5];
    for (const s of [-1, 1]) {
      for (const x of [-4, 4]) for (const y of rows) c.push(hole([x, y, s * (W / 2 - 0.5)], Z, 1));
      for (const x of [-2, 2]) c.push(hole([x, -1.5, s * (W / 2 - 0.5)], Z, 1));
      for (const z of [-2, 2]) for (const y of rows) c.push(hole([s * (L / 2 - 0.5), y, z], X, 1));
      for (const z of [-3, 3]) c.push(hole([s * 5, H / 2 - 0.5, z], Y, 1));
    }
    return { root: true, connectors: c };
  },
  // H-frame 3×5 (14720): two rows of face holes, and holes at right angles through the middle bar
  hframe: () => ({
    connectors: [
      ...[-1, 0, 1].flatMap(x => [hole([x, 2, 0]), hole([x, -2, 0])]),
      ...[-1, 0, 1].map(y => hole([0, y, 0], X)),
    ],
  }),
  // quarter-circle rack (24121): axle holes at both ends and the middle of the arc, pin holes between
  qrack: () => {
    const c: Connector[] = [[0, 10], [-10, 0], [-7.071, 7.071]].map(([x, y]) => ({ kind: "axleHole", pos: [x, y, 0] as V3, axis: Z, len: 1 }));
    for (const [x, y] of [[-9.659, 2.588], [-8.66, 5], [-5, 8.66], [-2.588, 9.659], [-8, 6], [-6, 8], [-1.414, 9.899], [-9.899, 1.414]]) c.push(hole([x, y, 0]));
    return { connectors: c };
  },
  // loose: rolls about on its own, not part of the model
  ball: () => ({ loose: true, connectors: [] }),
  motorM: () => motorSpec("M"),
  motorL: () => motorSpec("L"),
  distance: () => {
    const { w, back, block, front, eyeZ } = SENSOR;
    const bx = back + 0.5; // end holes sit half a stud from the back (LDraw 37316)
    void block;
    return {
      connectors: [
        // one ray from each eye
        { kind: "sensor", pos: [front + 0.05, 0, -eyeZ], axis: X },
        { kind: "sensor", pos: [front + 0.05, 0, eyeZ], axis: X },
        // ends: two holes stacked vertically
        ...[-1, 1].flatMap(s => [hole([bx, -1, s * (w / 2 - 0.5)], Z, 1), hole([bx, 1, s * (w / 2 - 0.5)], Z, 1)]),
        // back face
        ...[-3, 3].map(z => hole([back + 0.5, 0, z], X, 1)),
      ],
    };
  },
};

for (const [part, m] of Object.entries(MORE)) SPECS[part] = m.spec;

function motorSpec(size: "M" | "L"): PartSpec {
  const { width } = MOTOR[size];
  const { height, rotorProud } = MOTOR;
  const hw = Math.floor(width / 2);
  const c: Connector[] = [];
  const H = "housing", R = "rotor";
  // rotor: cross hole through the whole motor, and 4 pin holes in the disc
  c.push({ kind: "axleHole", pos: [0, 0, rotorProud / 2], axis: Z, len: rotorProud, body: R });
  c.push({ kind: "axleHole", pos: [0, 0, -height / 2], axis: Z, len: height, body: R });
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.push(hole([x, y, rotorProud / 2], Z, rotorProud, R));
  // top face (rotor side): outer columns beside the rotor and toward the back (large motor only)
  if (size === "L") for (const x of [0, -4, -6]) for (const y of [-2, 2]) c.push(hole([x, y, -0.5], Z, 1, H));
  // bottom face: left, right and in front of the rotor, and one at the back
  for (const [x, y] of [[0, -hw], [0, hw], [1, 0], [-7, 0]]) c.push(hole([x, y, -height + 0.5], Z, 1, H));
  // side faces: a 2 × 2 grid around the rotor axis and 2 near the back
  for (const s of [-1, 1]) for (const [x, z] of [[-1, -0.5], [1, -0.5], [-1, -2.5], [1, -2.5], [-7, -0.5], [-7, -2.5]]) c.push(hole([x, s * (width / 2 - 0.5), z], Y, 1, H));
  // ends: two holes each in the back end; the large motor has two in the front end too
  for (const y of [-1, 1]) c.push(hole([-7, y * (size === "L" ? 2 : 1), -1.5], X, 1, H));
  if (size === "L") for (const y of [-2, 2]) c.push(hole([1, y, -1.5], X, 1, H));
  const internal: InternalJoint[] = [{ kind: "motor", a: H, b: R, pos: [0, 0, 0], axis: Z }];
  return { bodies: [H, R], connectors: c, internal };
}
