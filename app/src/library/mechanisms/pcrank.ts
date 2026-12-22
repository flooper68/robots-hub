import { PLASTIC as C } from "../../parts/materials";
import type { World } from "../../sim/World";
import { Build, turn, view, Y0, type Model } from "../build";
import { deg, FRAME, handA, MOTOR, pointOf, r1, run, type Mechanism } from "../mech/kit";

/** From one hole of a tagged part to another, as it stands now. */
const from = (w: World, m: Model, tag: string, a: [number, number, number], b: [number, number, number]) => { const p = pointOf(w, m, tag, a), q = pointOf(w, m, tag, b); return [q[0] - p[0], q[1] - p[1]]; };
/** Where a crank points, clockwise from straight up. Its axle is in the cross hole, 3 holes from the corner. */
const clock = (w: World, m: Model, tag: string) => { const [x, y] = from(w, m, tag, [0, 3, 0], [0, 0, 0]); return `${(Math.round(deg(Math.atan2(x, y))) + 360) % 360}°`; };

const mechanism: Mechanism = {
  id: "pcrank", name: "Parallel cranks", cat: "Linkages",
  oneLiner: "Two equal cranks joined by a rod turn together, like the wheels of a steam engine.",
  how: [
    "The cranks are equally long, and the rod is as long as the gap between their axles. That makes a parallelogram, so the cranks always point the same way and the rod stays level.",
    "Twice in each turn the cranks and the rod lie in one line. There the rod alone can't decide which way the second crank goes: it could turn back.",
    "The three gears behind take it through that point. The two outer ones are the same size, so they turn equally fast, and the middle one makes them turn the same way.",
  ],
  formula: "crank 1 = crank 2 = 24 mm, rod = gap = 48 mm: the same angle all the time",
  tryThis: "Stop with both cranks straight up and pull the middle gear off its pin, towards you. Now turn the first crank by hand until everything is in one line. Carry on, but push the second crank gently back: it goes round the wrong way.",
  combines: ["parallel", "fourbar", "idler"],
  hand: handA(),
  programs: [
    { title: "Three turns", desc: "Three slow turns. The cranks stay side by side and the rod stays level.", code: run(`await motor.run_for_degrees(port.A, 1080, 180)`) },
    { title: "Stop in line", desc: "A quarter turn puts the cranks and the rod in one line, where the rod alone could go wrong. Half a turn back puts them in line on the other side. The gears take the second crank along each time.", code: run(`await motor.run_for_degrees(port.A, 90, 90)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, -180, 90)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, 90, 90)`) },
  ],
  readouts: (w, m) => {
    const [x, y] = from(w, m, "rod", [0, 0, 0], [6, 0, 0]);
    return [{ k: "Crank 1", v: clock(w, m, "c1"), c: "in" }, { k: "Crank 2", v: clock(w, m, "c2"), c: "out" }, { k: "Rod tilt", v: `${r1(Math.abs(deg(Math.atan2(y, x))))}°`, c: "ink" }];
  },
  anatomy: [
    MOTOR, { tag: "c1", name: "First crank", job: "Locked on the motor's axle by its cross hole. 3 holes from there to the rod's pin.", whole: true },
    { tag: "rod", name: "Coupling rod", job: "Joins the two cranks. Its pins are 6 holes apart, like the axles.", whole: true },
    { tag: "c2", name: "Second crank", job: "The same length, on an axle that turns freely in the frame.", whole: true },
    { tag: "g28", name: "Middle gear (28)", job: "Meshes with a 20-tooth gear on each side, so both turn the same way, equally fast.", whole: true },
    FRAME("The beam everything is fixed to. A short beam behind it gives the second axle another hole to turn in, so it can't lean."),
  ],
  trace: [{ tag: "rod", hole: [0, 0, 0.6] }, { tag: "rod", hole: [3, 0, 0.6] }, { tag: "rod", hole: [6, 0, 0.6] }],
  uses: {
    examples: [
      ["Steam locomotives", "Coupling rods join the driving wheels, so they all turn together and all grip the rails. The rods on the two sides are set a quarter turn apart: when one is in line, the other isn't."],
      ["Windscreen wipers", "In many cars a rod joins two arms under the windscreen, so both wipers swing side by side."],
      ["Drafting machines", "Arms made of parallelograms keep the ruler at the same angle wherever it is moved on the drawing board."],
    ],
    history: "Locomotion No. 1, built in England by Robert Stephenson and Company in 1825, was one of the first locomotives with coupling rods. Earlier ones joined their wheels with chains or gears.",
  },
  build: () => {
    const x1 = 3, x2 = 9, up = Y0 + 3, b = new Build().frame(x1, 11, 6);
    b.step("Second bearing", "Pin a Beam 3 behind the right end of the long beam with two black pins, one either side of the hole the second axle will use. Two holes in a row hold an axle straight; one lets it lean.")
      .beam(3, [x2 - 1, Y0, -1], [0, 0, 0], C.black).pin([x2 - 1, Y0, -0.5]).pin([x2 + 1, Y0, -0.5])
      .step("Two axles, two gears", "Push one axle through the beam into the motor and the other through both beams on the right, with a bush behind so it can't slide out. Put a 20-tooth gear on each, with a hair of space to the beam so it doesn't rub.")
      .driveAxle(x1, 2).gear(20, [x1, Y0, 1], "g1").axle(5, [x2, Y0, 0]).bush([x2, Y0, -2]).gear(20, [x2, Y0, 1], "g2")
      .step("Cranks", "Push the cross hole of an L-beam onto each axle, until the end of the axle is level with its front. Turn both until they stand straight up with their short legs pointing left.");
    for (const [x, tag] of [[x1, "c1"], [x2, "c2"]] as const) b.add("lbeam", [x, up, 2], { rot: turn(Math.PI), args: { a: 2, b: 4, color: C.yellow } }, tag);
    return b.step("Middle gear", "Click the smooth axle pin into the beam halfway between the axles. Keep both cranks straight up and slide the 28-tooth gear onto it; turn it a little until its teeth fit on both sides. Now turn the first crank by hand: the second goes with it.")
      .freeAxle(6, Y0, 1).gear(28, [6, Y0, 1], "g28")
      .step("Coupling rod", "Push a smooth pin into the corner of each crank and press the Beam 7 onto both. If it doesn't fit, one gear is a tooth out: take the middle gear off and set the cranks again. Turn the first crank all the way round: it should run freely.")
      .pin([x1, up, 2.5]).pin([x2, up, 2.5]).beam(7, [x1, up, 3], [0, 0, 0], C.azure, "rod")
      .done("pcrank", "Parallel cranks", view(6, 7, 30));
  },
};
export default mechanism;
