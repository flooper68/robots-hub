import { Build, view, Y0 } from "../build";
import { FRAME, handA, keepTurning, MOTOR, r0, r1, turnBy, turnOf, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "odometer", name: "Odometer", cat: "Gears",
  oneLiner: "Three slow-downs make dials, like a car's mileage counter.",
  how: ["Each stage is 12 → 36: three times slower.", "Three stages: 3 × 3 × 3 = 27 motor turns for one turn of the last dial."],
  formula: "ratio = 3 × 3 × 3 = 27",
  tryThis: "How many motor degrees move the last dial by one degree?",
  combines: ["gear2"],
  hand: handA(-9720, 9720),
  programs: [turnBy(9720, 1000, "Spin the counter", "27 motor turns: the last dial goes round once."), keepTurning(6000, 1000)],
  readouts: (w, m) => [
    { k: "Dial 1", v: `${r0(Math.abs(turnOf(w, m, "d1")))}°`, c: "ink" }, { k: "Dial 2", v: `${r0(Math.abs(turnOf(w, m, "d2")))}°`, c: "ink" }, { k: "Dial 3", v: `${r1(Math.abs(turnOf(w, m, "d3")))}°`, c: "out" }],
  anatomy: [MOTOR, { tag: "d1", name: "Dial 1", job: "A third of the motor's speed.", whole: true }, { tag: "d2", name: "Dial 2", job: "A ninth.", whole: true }, { tag: "d3", name: "Dial 3", job: "A 27th.", whole: true }, FRAME()],
  uses: {
    examples: [["Car odometers", "Before digital dashboards, each number wheel turned the next one a tenth of a turn when it rolled over."], ["Water and gas meters", "Rows of dials, each ten times slower than the one before."]],
    history: "The Roman engineer Vitruvius described an odometer for carts about 2,000 years ago: gears dropped a pebble into a box for every mile travelled.",
  },
  build: () => new Build().frame(2, 13)
    .driveAxle(2, 1).gear(12, [2, Y0, 1], "in")
    .freeAxle(5, Y0, 3).gear(36, [5, Y0, 1], "d1").gear(12, [5, Y0, 2]).pointer(5, 3, "p1")
    .freeAxle(8, Y0, 4).gear(36, [8, Y0, 2], "d2").gear(12, [8, Y0, 3]).pointer(8, 4, "p2")
    .freeAxle(11, Y0, 4).gear(36, [11, Y0, 3], "d3").pointer(11, 4, "p3")
    .done("odometer", "Odometer", view(6.5, 7.5, 32)),
};
export default mechanism;
