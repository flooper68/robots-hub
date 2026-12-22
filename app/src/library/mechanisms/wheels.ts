import { Build, type Model } from "../build";
import { DRIVE, motor, r0, r1, run, type Mechanism } from "../mech/kit";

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
};
export default mechanism;
