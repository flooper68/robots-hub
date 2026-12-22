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
  uses: {
    examples: [["Robots and cars", "Counting wheel turns is how a robot knows how far it has driven."], ["Bicycle computers", "A magnet on the wheel counts turns, and the circumference turns them into distance."]],
    history: "The first wheels, in Mesopotamia about 5,500 years ago, were potter's wheels. Wheels on carts came a few hundred years later.",
  },
  build: () => base("wheel", "Wheel and axle"),
};
export default mechanism;
