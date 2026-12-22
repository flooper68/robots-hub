import { Build, type Model } from "../models";
import { deg, DRIVE, motor, r0, r1, run, type Mechanism } from "./kit";

const controls = [{ port: "A", label: "Motor A", min: -720, max: 720, fromStep: 1 }, { port: "B", label: "Motor B", min: -720, max: 720, fromStep: 1 }];
const base = (id: string, name: string, wheel?: { d: number; w: number }): Model =>
  new Build().driveBase(wheel).done(id, name, { pos: [-22, 20, 30], target: [0, 3, 0] }, { controls });
const DRIVE_PARTS = [
  { tag: "hub", name: "Hub", job: "The body: everything else is pinned to it.", whole: true },
  { tag: "motorA", name: "Motor A", job: "Turns the left wheel.", port: "A", device: "Medium motor" },
  { tag: "motorB", name: "Motor B", job: "Turns the right wheel.", port: "B", device: "Medium motor" },
  { tag: "wheelA", name: "Wheels", job: "Locked to the motors' rotors by short axles." },
  { tag: "skidA", name: "Skids", job: "Two beams the front slides on." },
];

/** Moving across the floor. */
export const MOVING: Mechanism[] = [
  {
    id: "wheel", name: "Wheel and axle", cat: "Walk & drive",
    oneLiner: "Turns rotation into rolling forward.",
    how: ["Each wheel turn lays down one tyre's length of floor.", "The big wheel is 56 mm across: about 176 mm per turn."],
    formula: "distance = turns × π × diameter",
    tryThis: "How many degrees do you need for exactly 50 cm?",
    inForklift: { title: "Drive wheels", note: "The big wheels", href: "#/play/6" },
    combines: ["diff", "gear"],
    hand: { port: "A", label: "Motor A", min: -720, max: 720 },
    programs: [
      { title: "Roll one turn", desc: "Both wheels turn once.", code: run(`await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=360)`, DRIVE) },
      { title: "Drive 50 cm", desc: "Work out the degrees for a distance.", code: run(`WHEEL_MM = 56\ndistance_mm = 500\ndegrees = round(distance_mm / (3.1416 * WHEEL_MM) * 360)\nprint("turning the wheels", degrees, "degrees")\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, degrees, 0, velocity=400)`, DRIVE) },
    ],
    readouts: (w) => [{ k: "Motor A", v: `${r0(motor(w, "A"))}°`, c: "in" }, { k: "Wheel turns", v: r1(Math.abs(motor(w, "A")) / 360), c: "ink" }, { k: "Distance", v: `${r1(w.solver.travelled() * 0.8)} cm`, c: "out" }],
    anatomy: DRIVE_PARTS,
    build: () => base("wheel", "Wheel and axle"),
  },
  {
    id: "diff", name: "Differential drive", cat: "Walk & drive",
    oneLiner: "Two driven wheels steer by going at different speeds.",
    how: ["Same speed both sides: straight.", "One side slower: a curve. Opposite ways: a spin on the spot."],
    formula: "turn rate = speed difference ÷ wheel spacing",
    tryThis: "Run the square. Does it end where it started?",
    inForklift: { title: "Drive motors A + B", note: "The drive motors", href: "#/play/3" },
    combines: ["wheel"],
    hand: { port: "A", label: "Motor A", min: -720, max: 720 },
    programs: [
      { title: "Spin on the spot", desc: "Steering 100: wheels turn opposite ways.", code: run(`await motor_pair.move_for_degrees(motor_pair.PAIR_1, 484, 100, velocity=300)`, DRIVE) },
      { title: "Drive a square", desc: "Four sides, four quarter turns.", code: run(`for side in range(4):\n    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 400, 0, velocity=400)\n    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 242, 100, velocity=300)`, DRIVE) },
      { title: "Curve", desc: "Steering 40: one wheel slower.", code: run(`await motor_pair.move_for_degrees(motor_pair.PAIR_1, 1080, 40, velocity=400)`, DRIVE) },
    ],
    readouts: (w) => [{ k: "Motor A", v: `${r0(motor(w, "A"))}°`, c: "in" }, { k: "Motor B", v: `${r0(motor(w, "B"))}°`, c: "in" }, { k: "Heading", v: `${r0(-deg(w.solver.chassis.yaw))}°`, c: "out" }],
    anatomy: DRIVE_PARTS,
    build: () => base("diff", "Differential drive"),
  },
  {
    id: "wheels", name: "Big wheels, small wheels", cat: "Walk & drive",
    oneLiner: "The same motor turn goes further on a bigger wheel.",
    how: ["This base has the 88 mm wheels from the expansion set.", "One turn rolls 3.14 × 88 mm ≈ 276 mm: over half as far again as the 56 mm wheels."],
    formula: "88 mm: 276 mm per turn · 56 mm: 176 mm per turn",
    tryThis: "Run 'One turn' here and on Wheel and axle. Compare the distances.",
    combines: ["wheel", "gearup"],
    hand: { port: "A", label: "Motor A", min: -720, max: 720 },
    programs: [{ title: "One turn", desc: "Both wheels turn once.", code: run(`await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=360)`, DRIVE) }],
    readouts: (w) => [{ k: "Motor A", v: `${r0(motor(w, "A"))}°`, c: "in" }, { k: "Distance", v: `${r1(w.solver.travelled() * 0.8)} cm`, c: "out" }, { k: "Per turn", v: "27.6 cm", c: "ink" }],
    anatomy: DRIVE_PARTS,
    build: () => base("wheels", "Big wheels", { d: 88, w: 14 }),
  },
];
