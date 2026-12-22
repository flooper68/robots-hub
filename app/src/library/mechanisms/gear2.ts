import { Build, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, r0, turnBy, turnOf, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "gear2", name: "Two-stage gear train", cat: "Gears",
  oneLiner: "Two slow-downs in a row multiply: 3 × 3 = 9.",
  how: ["Stage one: 12 drives 36, three times slower.", "A second 12 on the same axle as that 36 drives another 36.", "The output turns once for nine motor turns."],
  formula: "ratio = (36 ÷ 12) × (36 ÷ 12) = 9",
  tryThis: "Make the motor go 9 turns and check the output made exactly one.",
  combines: ["gear", "odometer"],
  hand: handA(-3240, 3240),
  programs: [turnBy(3240, 720, "Nine for one", "Nine motor turns: the output pointer goes round once.")],
  readouts: (w, m) => [
    { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Middle axle", v: `${r0(Math.abs(turnOf(w, m, "mid")))}°`, c: "ink" }, { k: "Output", v: `${r0(Math.abs(turnOf(w, m, "out")))}°`, c: "out" }],
  anatomy: [MOTOR, { tag: "in", name: "First 12", job: "On the motor's axle.", whole: true }, { tag: "mid", name: "Middle axle", job: "A 36 and a 12 locked on one axle: slows down, then drives the next stage.", whole: true }, { tag: "out", name: "Output 36", job: "Nine times slower than the motor.", whole: true }, FRAME()],
  uses: {
    examples: [["Winches and cranes", "Several stages multiply the force enough to lift a car with a small motor."], ["Robot arm joints", "Servo motors hide three or four gear stages inside a small box."], ["Kitchen mixers", "Two stages slow the motor down for kneading dough."]],
  },
  build: () => new Build().frame(2, 11)
    .driveAxle(2, 2).gear(12, [2, Y0, 1], "in").pointer(2, 2, "inPtr")
    .freeAxle(5, Y0, 2).gear(36, [5, Y0, 1], "mid").gear(12, [5, Y0, 2])
    .freeAxle(8, Y0, 3).gear(36, [8, Y0, 2], "out").pointer(8, 3, "outPtr")
    .done("gear2", "Two-stage gear train", view(5, 7.5, 28)),
};
export default mechanism;
