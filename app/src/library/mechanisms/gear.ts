import { PLASTIC as C } from "../../parts/materials";
import { Build, Q, turn, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, r0, r1, run, turnBy, turnOf, way, type Mechanism } from "../mech/kit";

/** Both gears have a tooth in line with their cross hole. For a tooth to meet a gap, the big one stands half a tooth round. */
const HALF_TOOTH = Math.PI / 36;

const mechanism: Mechanism = {
  id: "gear", name: "Gear train", cat: "Gears",
  oneLiner: "A small gear driving a big one: slower, but stronger.",
  how: ["Each tooth of the 12-tooth gear pushes one tooth of the 36-tooth gear along.", "One motor turn moves 12 teeth, a third of the big gear. Three turns move all 36.", "Two gears side by side turn opposite ways, because their teeth move together where they meet."],
  formula: "ratio = 36 ÷ 12 = 3",
  tryThis: "Turn the motor exactly 360°. How far round has the long pointer gone?",
  combines: ["rack", "gearup", "gear2"],
  hand: handA(-1080, 1080),
  programs: [
    turnBy(1080, 360, "One output turn", "Three motor turns: the big gear goes round once."),
    { title: "A third at a time", desc: "One motor turn, three times with a pause between: each moves the long pointer a third of the way round.", code: run(`for i in range(3):\n    await runloop.sleep_ms(700)\n    await motor.run_for_degrees(port.A, 360, 360)`) },
  ],
  readouts: (w, m) => { const a = turnOf(w, m, "in"), b = turnOf(w, m, "out"); return [
    { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "36-tooth gear", v: `${r0(Math.abs(b))}°${way(a, b)}`, c: "out" }, { k: "Motor ÷ big gear", v: Math.abs(b) < 1 ? "–" : r1(Math.abs(a / b)), c: "ink" }]; },
  anatomy: [MOTOR,
    { tag: "in", name: "12-tooth gear", job: "On the motor's axle, with a short pointer.", whole: true },
    { tag: "out", name: "36-tooth gear", job: "A third of the speed and, but for a little lost to rubbing, three times the turning force. Its long pointer reaches the teeth.", whole: true },
    FRAME("Holds the two axles 3 holes apart, so the teeth mesh. The big gear's axle runs through two beams, which keeps it straight.")],
  uses: {
    examples: [["Electric screwdriver", "A fast little motor drives a gear train, so the bit turns slowly but with lots of force."], ["Car gearbox", "In first gear a small gear drives a big one, for pulling away from a stop."], ["Cement mixer", "On many small mixers a little gear turns a big ring of teeth round the drum, so a small motor can turn a heavy load."]],
    history: "One of the oldest geared machines we still have is the Antikythera mechanism, a Greek astronomical calculator more than 2,000 years old, found in a shipwreck. Thirty of its bronze gears survive.",
  },
  build: () => {
    const b = new Build().frame(3, 9)
      .step("A second hole for the big gear", "Pin the short beam behind the right end of the long one. Its first hole, right beside the motor, stays open and lines up with the hole in front of it: an axle through both can't tilt.")
      .beam(3, [6, Y0, -1], [0, 0, 0], C.yellow).pin([7, Y0, -0.5]).pin([8, Y0, -0.5])
      .step("Small gear", "Turn the motor until the marks on its rotor and body meet: that is 0. Push the axle through the long beam into the rotor, then slide on the gear and the short pointer, pointing straight up.")
      .driveAxle(3, 2).gear(12, [3, Y0, 1], "in").pointer(3, 2, "inPtr")
      .step("Big gear", "Push the axle through both beams and put the bush on behind, so it can't slide out. Slide the gear on in front until its teeth mesh. Turn it by hand: the small gear goes the other way, three times as far.")
      .add("axle", [6, Y0, 0.5], { rot: turn(-HALF_TOOTH), args: { length: 6 } }).bush([6, Y0, -2]).add("gear", [6, Y0, 1], { rot: turn(-HALF_TOOTH), args: { teeth: 36 } }, "out")
      .step("Long pointer", "Pin the two short beams together and push them onto the axle, pointing up. Upright isn't quite possible: where the teeth meet, the pointer leans half a tooth, 5°, to one side.");
    b.crank(6, 2, Q - HALF_TOOTH, 2, "outPtr", Y0, C.yellow);
    return b.done("gear", "Gear train", view(4.5, 7.5, 24));
  },
};
export default mechanism;
