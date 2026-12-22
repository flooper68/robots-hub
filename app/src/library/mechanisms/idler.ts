import { Build, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, r0, turnBy, turnOf, way, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "idler", name: "Idler gear", cat: "Gears",
  oneLiner: "A gear in the middle turns the direction back, not the speed.",
  how: ["Every mesh reverses the turn: after two, it's back the same way.", "The middle gear's size cancels out: 12 → 36 → 12 is still 1 : 1."],
  formula: "ratio = 12 ÷ 12 = 1",
  tryThis: "Count the meshes. Odd number: opposite way. Even: same way.",
  combines: ["gear", "ladder"],
  hand: handA(),
  programs: [turnBy(360, 180, "Same way round", "Both pointers turn together.")],
  readouts: (w, m) => { const a = turnOf(w, m, "in"), b = turnOf(w, m, "out"), c = turnOf(w, m, "mid"); return [
    { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Middle (36)", v: `${r0(Math.abs(c))}°${way(a, c)}`, c: "ink" }, { k: "Output (12)", v: `${r0(Math.abs(b))}°${way(a, b)}`, c: "out" }]; },
  anatomy: [MOTOR, { tag: "in", name: "Input (12)", job: "On the motor's axle.", whole: true }, { tag: "mid", name: "Idler (36)", job: "Passes the turn on and flips it back. Its size changes nothing.", whole: true }, { tag: "out", name: "Output (12)", job: "Same speed and direction as the motor.", whole: true }, FRAME()],
  uses: {
    examples: [["Reverse gear in a car", "An extra gear slides in between two others, and the wheels turn the other way."], ["Printers", "Idler gears carry the turn from one motor to rollers spread across the machine."]],
  },
  build: () => new Build().frame(2, 11)
    .driveAxle(2, 2).gear(12, [2, Y0, 1], "in").pointer(2, 2, "inPtr")
    .freeAxle(5, Y0, 1).gear(36, [5, Y0, 1], "mid")
    .freeAxle(8, Y0, 2).gear(12, [8, Y0, 1], "out").pointer(8, 2, "outPtr")
    .done("idler", "Idler gear", view(5, 7.5, 26)),
};
export default mechanism;
