import { PLASTIC as C } from "../../parts/materials";
import { Build, Q, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, r0, r1, run, slideOf, type Mechanism } from "../mech/kit";

const RACK_MM = 12 * 3.2; // a 12-tooth gear moves a rack 38.4 mm per turn

const mechanism: Mechanism = {
  id: "slowrack", name: "Geared-down rack", cat: "Lift & slide",
  oneLiner: "A gearbox before the pinion: slower, stronger, more precise.",
  how: ["12 → 36 slows the motor three times.", "A second pinion on the 36's axle pushes the rack.", "Each motor degree now moves the rack a third as far."],
  formula: "travel = motor turns ÷ 3 × 38.4 mm",
  tryThis: "Move the rack 10 mm. How many motor degrees did it take?",
  combines: ["rack", "gear"],
  hand: handA(-640, 640),
  programs: [{ title: "Precise 10 mm", desc: "Exactly 10 mm, then back.", code: run(`d = round(10 / ${RACK_MM} * 360 * 3)\nprint("10 mm needs", d, "motor degrees")\nawait motor.run_for_degrees(port.A, d, 300)\nawait runloop.sleep_ms(400)\nawait motor.run_for_degrees(port.A, -d, 300)`) }],
  readouts: (w, m) => [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Rack", v: `${r1(slideOf(w, m, "slider"))} mm`, c: "out" }, { k: "Per motor turn", v: `${r1(RACK_MM / 3)} mm`, c: "ink" }],
  anatomy: [MOTOR, { tag: "in", name: "First 12", job: "On the motor.", whole: true }, { tag: "mid", name: "36 + pinion", job: "Slows down, then pushes the rack.", whole: true }, { tag: "slider", name: "Slider and rack", job: "Slides along the frame.", whole: true }, FRAME()],
  uses: {
    examples: [["Microscope focus", "A fine-focus knob drives the stage through extra gearing, so a full turn moves it a fraction of a millimetre."], ["Machine tools", "Hand wheels on lathes move the cutter slowly and precisely."]],
  },
  build: () => new Build().frame(2, 11)
    .driveAxle(2, 1).gear(12, [2, Y0, 1], "in")
    .freeAxle(5, Y0, 2).gear(36, [5, Y0, 1], "mid").gear(12, [5, Y0, 2])
    .beam(15, [-2, Y0 - 1, 0], [0, 0, 0], C.black, "slider")
    .add("rack", [5, Y0 - 1, 2], { rot: [0, 0, -Q], args: { n: 13 } }, "rack")
    .axle(3, [0, Y0 - 1, 1]).axle(3, [10, Y0 - 1, 1])
    .done("slowrack", "Geared-down rack", view(5, 7, 30)),
};
export default mechanism;
