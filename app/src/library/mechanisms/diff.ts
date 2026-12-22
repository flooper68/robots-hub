import { Build, type Model } from "../build";
import { deg, DRIVE, motor, r0, run, type Mechanism } from "../mech/kit";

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

const mechanism: Mechanism = {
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
  uses: {
    examples: [["Robot vacuum cleaners", "Two driven wheels steer by speed difference, with a caster wheel to balance."], ["Wheelchairs", "Push one wheel harder and you turn."], ["Tanks and diggers", "Skid steering is the same idea with tracks."]],
  },
  build: () => base("diff", "Differential drive"),
};
export default mechanism;
