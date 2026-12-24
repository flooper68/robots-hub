import { PLASTIC as C } from "../../parts/materials";
import { orient } from "../orient";
import { Build, Q, turn, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, r0, r1, run, turnBy, turnOf, type Mechanism } from "../mech/kit";

/** Both gears have a tooth in line with their cross hole. For a tooth to meet a gap, the small one stands half a tooth round, and its axle and pointer with it. */
const HALF_TOOTH = Math.PI / 12;
/** Along x, a part's own x pointing up but for that half tooth. */
const ACROSS = orient([0, Math.cos(HALF_TOOTH), Math.sin(HALF_TOOTH)], [0, -Math.sin(HALF_TOOTH), Math.cos(HALF_TOOTH)]);

const mechanism: Mechanism = {
  id: "drill", name: "Hand drill", cat: "Gears",
  oneLiner: "A big wheel turns a small gear round a corner, and the bit spins three times as fast.",
  how: ["The handle turns the 36-tooth wheel. The teeth of both gears slope, so they fit together at a right angle.", "All 36 teeth pass the 12-tooth gear in one turn, so it goes round 3 times, and the bit with it.", "Speed costs turning force: the bit has a third of what the handle gets, less a little friction."],
  formula: "bit turns = handle turns × 36 ÷ 12 = handle turns × 3",
  tryThis: "Unplug the motor and turn the handle once by hand. Count how often the short beam on the bit comes round. Then hold the bit between two fingers and feel how much harder the handle is to turn.",
  combines: ["bevel", "gearup"],
  hand: handA(),
  programs: [
    turnBy(360, 180, "One turn of the handle", "The handle goes round once, the bit three times. Both end where they began."),
    { title: "A third at a time", desc: "The handle turns 120° and waits. Each time the bit has made one whole turn, so its short beam stops in the same place.", code: run(`for i in range(3):\n    await motor.run_for_degrees(port.A, 120, 120)\n    await runloop.sleep_ms(800)`) },
    { title: "Drill and back out", desc: "Four turns of the handle one way and four back. The bit makes 12 turns in and 12 out.", code: run(`await motor.run_for_degrees(port.A, 1440, 720)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, -1440, 720)`) },
  ],
  readouts: (w, m) => { const a = turnOf(w, m, "in"), b = turnOf(w, m, "out"); return [
    { k: "Handle", v: `${r0(motor(w))}°`, c: "in" }, { k: "Bit", v: `${r1(Math.abs(b) / 360)} turns`, c: "out" }, { k: "Bit ÷ handle", v: Math.abs(a) < 1 ? "–" : r1(Math.abs(b / a)), c: "ink" }]; },
  anatomy: [MOTOR,
    { tag: "handle", name: "Handle", job: "Locked on the same axle as the big wheel. The motor turns it, or you do.", whole: true },
    { tag: "in", name: "36-tooth gear", job: "The big wheel. The long beam behind it takes the push when the teeth press it backwards.", whole: true },
    { tag: "out", name: "12-tooth gear", job: "Locked on the bit's axle, at a right angle to the big wheel. The end of the open frame takes the push from the teeth.", whole: true },
    { tag: "bearing", name: "Open frame 5×7", job: "The bit's axle turns in a hole at each end of it, six holes apart, so it can't tilt.", whole: true },
    { tag: "bit", name: "Bit", job: "The free end of the axle is the bit. The short beam shows its turns and stops the axle from being pushed back into the wheel.", whole: true },
    FRAME("The long beam the motor's axle turns in. The motor holds it up and stands on the big open frame.")],
  uses: {
    examples: [["Hand drill", "The crank wheel has teeth on its side. They spin a small bevel gear on the drill's spindle."], ["Egg beater", "One big hand-turned wheel spins two small gears, one for each whisk."], ["Spinning reel", "On a fishing reel, the handle turns a big gear that drives a small one at a right angle, so the line winds on quickly."]],
    history: "In 1870 Turner Williams patented an egg beater with two whisks turning opposite ways, which became the well-known Dover beater. Hand drills with the same kind of crank wheel are still called eggbeater drills.",
  },
  build: () => new Build().frame(2, 11, 5)
    .step("Two uprights", "Pin two 5-hole beams upright in front of the long beam, each by its middle hole: one at the 8th hole from the left, one at the 10th. They still swing on their pins; the next step stops that.")
    .beam(5, [7, Y0 - 2, 1], turn(Q), C.magenta).pin([7, Y0, 0.5]).beam(5, [9, Y0 - 2, 1], turn(Q), C.magenta).pin([9, Y0, 0.5])
    .step("Open frame", "Pin the small open frame to the ends of both uprights, by the two middle holes of its top and bottom edges: four pins in all. Now nothing swings. The middle holes in its two short ends are for the bit's axle.")
    .add("frame", [8, Y0, 2], { args: { l: 7, w: 5 } }, "bearing").pin([7, Y0 - 2, 1.5]).pin([7, Y0 + 2, 1.5]).pin([9, Y0 - 2, 1.5]).pin([9, Y0 + 2, 1.5])
    .step("Big wheel", "Push the axle through the long beam into the motor. Slide the 36-tooth gear up to the beam and leave a hair of space, so it doesn't rub.")
    .driveAxle(2, 4).gear(36, [2, Y0, 1], "in")
    .step("Small gear and bit", "Hold the 12-tooth gear against the left end of the open frame, its teeth in those of the big wheel. Push the long axle through the frame from the right and on into the gear, until it is level with the gear's face. Slide the short beam on from the right, up to the frame. What sticks out is the bit. When the handle, which comes next, stands straight up, this beam leans half a tooth, 15°: that is how the teeth fit.")
    .add("axle", [9, Y0, 2], { rot: ACROSS, args: { length: 11 } }, "bitAxle").add("gear", [4, Y0, 2], { rot: ACROSS, args: { teeth: 12 } }, "out")
    .add("beam2", [12, Y0, 2], { rot: ACROSS }, "bit")
    .step("Handle", "Push the round end of the long axle-pin into the corner of the L-beam and slide two bushes on it: that is the grip. The cross hole at the end of the L-beam goes on the front of the motor's axle. Turn it by hand: it passes in front of the small gear without touching.")
    .add("lbeam", [2, Y0 + 3, 4], { rot: [Math.PI, 0, 0], args: { a: 2, b: 4, color: C.yellow } }, "handle").add("axlePin3", [2, Y0 + 3, 5]).bush([2, Y0 + 3, 5]).bush([2, Y0 + 3, 6])
    .done("drill", "Hand drill", { pos: [18, 19, 24], target: [6, 6.5, 2] }),
};
export default mechanism;
