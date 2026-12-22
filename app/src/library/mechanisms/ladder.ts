import { Build, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, r0, turnBy, turnOf, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "ladder", name: "Gear chain", cat: "Gears",
  oneLiner: "12, 36, 28, 20 in a row: every gear turns at its own speed.",
  how: ["Each gear's speed is the motor's × 12 ÷ its own teeth.", "The gears in between only pass the turn on: the last one's speed is 12 ÷ 20 of the motor's.", "Three meshes: the last one turns the opposite way."],
  formula: "speed = motor × 12 ÷ teeth",
  tryThis: "Predict each gear's angle for one motor turn, then check.",
  combines: ["idler", "gear"],
  hand: handA(-1080, 1080),
  programs: [turnBy(360, 120, "One motor turn", "Each gear turns by 360 × 12 ÷ its teeth.")],
  readouts: (w, m) => [
    { k: "36 teeth", v: `${r0(Math.abs(turnOf(w, m, "g36")))}°`, c: "ink" }, { k: "28 teeth", v: `${r0(Math.abs(turnOf(w, m, "g28")))}°`, c: "ink" }, { k: "20 teeth", v: `${r0(Math.abs(turnOf(w, m, "g20")))}°`, c: "out" }],
  anatomy: [MOTOR, { tag: "in", name: "12 teeth", job: "On the motor: turns at motor speed.", whole: true }, { tag: "g36", name: "36 teeth", job: "A third of the motor's speed.", whole: true }, { tag: "g28", name: "28 teeth", job: "12/28 of the motor's speed.", whole: true }, { tag: "g20", name: "20 teeth", job: "12/20 of the motor's speed.", whole: true }, FRAME()],
  uses: {
    examples: [["Mechanical clocks and watches", "A chain of gears, each with its own ratio, runs from the spring to the seconds, minutes and hours."], ["Music boxes", "A gear chain slows the spring so the tune plays at the right speed."]],
  },
  build: () => new Build().frame(2, 13)
    .driveAxle(2, 1).gear(12, [2, Y0, 1], "in")
    .freeAxle(5, Y0, 1).gear(36, [5, Y0, 1], "g36")
    .freeAxle(9, Y0, 1).gear(28, [9, Y0, 1], "g28")
    .freeAxle(12, Y0, 2).gear(20, [12, Y0, 1], "g20").pointer(12, 2, "outPtr")
    .done("ladder", "Gear chain", view(6.5, 7.5, 32)),
};
export default mechanism;
