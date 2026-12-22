import { PLASTIC as C } from "../../parts/materials";
import { orient } from "../orient";
import { Build, Q, type Model } from "../build";
import { deg, DRIVE, motor, r0, r1, run, type Mechanism } from "../mech/kit";
import type { World } from "../../sim/World";

// x is forward, z is right. The 88 mm wheel is on the right (motor B), the 56 mm one on the left (motor A).
// Both axles are at x = −3, each at its own wheel's radius above the table, so the hub is level.
const BIG = 88, SMALL = 56, X = -3, yB = BIG / 16, yA = SMALL / 16, HUB = yB + 1.5;
/** Middles of the wheels, sideways: the left motor is one beam further out. */
const zA = -9.425, zB = 8.425;

/** How far a motor has turned forwards, in degrees: the left one is mounted mirrored, so its own count goes down. */
const forward = (w: World, port: "A" | "B") => (port === "A" ? -1 : 1) * motor(w, port) || 0;
/** How far a wheel of the model has rolled, in cm. */
const rolled = (w: World, m: Model, tag: string, port: "A" | "B") => `${r1((forward(w, port) / 360) * Math.PI * (+m.project.placements[m.tags[tag]].args!.d / 10))} cm`;

const mechanism: Mechanism = {
  id: "wheels", name: "Big wheels, small wheels", cat: "Walk & drive",
  oneLiner: "The same motor turn goes further on a bigger wheel.",
  how: [
    "In one turn a wheel rolls its own circumference: 3.14 × its diameter.",
    "This base has a big wheel on the right and a small one on the left. Turn both once and the right side goes 27.6 cm, the left only 17.6 cm, so the base drives in a curve.",
    "The price is push. The same motor pushes the 88 mm wheel along with only 7/11 of the force it gives the 56 mm one.",
  ],
  formula: "one turn = π × diameter · 88 mm: 27.6 cm · 56 mm: 17.6 cm",
  tryThis: "Turn motor B by hand: the base swings round the small wheel, which stands on one spot. Then run 'One turn each' and compare the two lines on the floor. They show how far each wheel went.",
  note: "The wheels here never slip. Real ones do a little, and the skids drag, so a real base needs a little more than this to finish its circle.",
  combines: ["wheel", "diff", "gearup"],
  hand: { port: "B", label: "Motor B (big wheel)", min: -720, max: 720 },
  programs: [
    { title: "One turn each", desc: "Both motors turn once at the same speed. The big wheel rolls 10 cm further, and the base turns 40° to the left.", code: run(`await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=180)`, DRIVE) },
    { title: "Once round", desc: "Nearly nine turns of both wheels take the base round a whole circle, 79 cm across at the big wheel. It needs a clear metre of floor; on the screen, zoom out to see all of it.", code: run(`await motor_pair.move_for_degrees(motor_pair.PAIR_1, 3214, 0, velocity=360)`, DRIVE) },
    { title: "Drive straight", desc: "Give the small wheel 11 turns for every 7 of the big one, and both sides go equally far: about 32 cm in 2 seconds.", code: run(`# left: 56 mm wheel, right: 88 mm wheel\nmotor_pair.move_tank(motor_pair.PAIR_1, 330, 210)\nawait runloop.sleep_ms(2000)\nmotor_pair.stop(motor_pair.PAIR_1)`, DRIVE) },
  ],
  readouts: (w, m) => {
    const yaw = deg(w.solver.chassis.yaw);
    return [
      { k: "Big wheel turned", v: `${r0(forward(w, "B"))}°`, c: "in" }, { k: "Big wheel rolled", v: rolled(w, m, "wheelB", "B"), c: "out" },
      { k: "Small wheel turned", v: `${r0(forward(w, "A"))}°`, c: "in" }, { k: "Small wheel rolled", v: rolled(w, m, "wheelA", "A"), c: "out" },
      { k: "Base turned", v: `${r0(Math.abs(yaw))}°${Math.abs(yaw) < 0.5 ? "" : yaw > 0 ? " left" : " right"}`, c: "ink" },
    ];
  },
  anatomy: [
    { tag: "wheelB", name: "Big wheel", job: "88 mm across. One turn rolls 27.6 cm." },
    { tag: "wheelA", name: "Small wheel", job: "56 mm across. One turn rolls 17.6 cm." },
    { tag: "motorB", name: "Motor B", job: "Turns the big wheel. It is pinned straight to the hub.", port: "B", device: "Medium motor" },
    { tag: "motorA", name: "Motor A", job: "Turns the small wheel. It hangs 2 holes, 16 mm, lower: the difference between the two wheels' radii.", port: "A", device: "Medium motor" },
    { tag: "drop", name: "Drop beams", job: "Hold motor A below the hub's holes, so that the small wheel reaches the floor and the hub stays level." },
    { tag: "skidA", name: "Skids", job: "Two beams the front slides on. They slide any way the wheels take them." },
    { tag: "hub", name: "Hub", job: "The body everything is pinned to. It runs both motors.", whole: true },
  ],
  // points of the hub that are on the floor, under the middle of each wheel
  trace: [{ tag: "hub", hole: [X, 0.1 - HUB, zB] }, { tag: "hub", hole: [X, 0.1 - HUB, zA] }],
  uses: {
    examples: [
      ["Railway wheels", "Their treads are slightly cone-shaped. In a bend the pair shifts outwards, so the outer wheel rolls on a thicker part. Both turn together, the outer one goes further, and the pair steers itself round."],
      ["Four-wheel-drive tractors", "The small front wheels need more turns than the big rear ones to cover the same ground, so gears drive them faster."],
    ],
    history: "On the penny-farthing bicycles of the 1870s and 1880s the pedals were fixed to the front wheel, so a bigger wheel went further for each turn of the legs. Riders chose the largest one they could still reach the pedals on.",
  },
  build: () => {
    const b = new Build();
    b.step("Hub and skids", "The end of the hub with the charging socket is the front. Push four black pins into it: the lowest and the middle hole of both columns. Press a Beam 7 onto each pair by its top two holes. The front of the base will slide on these.");
    b.add("hub", [0, HUB, 0], {}, "hub");
    for (const s of [-1, 1]) {
      for (const y of [HUB - 0.5, HUB - 1.5]) b.pin([5.5, y, s * 2], "x");
      b.beam(7, [6, HUB - 0.5, s * 2], orient([0, -1, 0], [0, 0, 1]), C.azure, s < 0 ? "skidA" : "skidB");
    }
    b.step("Motor for the big wheel", "On the right side, push a pin into the lowest hole of each corner column. Press a medium motor onto them by the holes opposite its rotor, so that the rotor faces out, at the rear. Later, plug it into port B.");
    for (const x of [-4, 4]) b.pin([x, yB, 3.5]);
    b.add("motorM", [X, yB, 6.5], { rot: orient([-1, 0, 0], [0, -1, 0]), args: { port: "B" } }, "motorB");
    b.step("Motor for the small wheel", "On the left side, push a pin into the highest and the lowest hole of each corner column. Hang a Beam 5 on each pair, so that two of its holes are below the hub's. Pin the other medium motor to the bottom holes, again with its rotor facing out, at the rear. It sits 2 holes lower than the first, because its wheel's radius is 16 mm smaller. It goes into port A.");
    for (const x of [-4, 4]) {
      for (const y of [yB, yB + 2]) b.pin([x, y, -3.5]);
      b.beam(5, [x, yA, -4], [0, 0, Q], C.magenta, x < 0 ? "drop" : "dropFront").pin([x, yA, -4.5]);
    }
    b.add("motorM", [X, yA, -7.5], { rot: orient([-1, 0, 0], [0, 1, 0]), args: { port: "A" } }, "motorA");
    b.step("Two wheels", "Push an Axle 3 into the middle of each rotor, and a wheel onto each axle, close to the motor but not rubbing on it. The 88 mm wheel goes on the higher motor, the 56 mm one on the lower. (The parts list calls the 56 mm one Big wheel: the sets have a 24 mm one too.) Stand the base on a table: the hub is level. Plug in both cables and keep them clear of the wheels.");
    b.axle(3, [X, yB, 7.9]).add("wheel", [X, yB, zB], { args: { d: BIG, w: 14 } }, "wheelB");
    b.axle(3, [X, yA, -8.9]).add("wheel", [X, yA, zA], { args: { d: SMALL, w: 14 } }, "wheelA");
    return b.done("wheels", "Big wheels, small wheels", { pos: [-40, 33, 14], target: [10, 2, -4] }, { controls: [{ port: "A", label: "Motor A", min: -720, max: 720, fromStep: 1 }, { port: "B", label: "Motor B", min: -720, max: 720, fromStep: 1 }] });
  },
};
export default mechanism;
