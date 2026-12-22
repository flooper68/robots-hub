import { Build, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, r0, turnBy, turnOf, way, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "gear", name: "Gear train", cat: "Gears",
  oneLiner: "A small gear driving a big one: slower, but stronger.",
  how: ["The 12-tooth gear pushes the 36-tooth gear one tooth at a time.", "Three motor turns move all 36 teeth past: one output turn.", "Meshing gears always turn opposite ways."],
  formula: "ratio = 36 ÷ 12 = 3",
  tryThis: "Turn the motor by hand exactly 360°. Where does the pointer on the big gear stop?",
  inForklift: { title: "Optional in the lift", note: "Add before the pinion for a slower, stronger lift", href: "#/play/13" },
  combines: ["rack", "gearup", "gear2"],
  hand: handA(-1080, 1080),
  programs: [turnBy(1080, 360, "One output turn", "Three motor turns: the big gear goes round once.")],
  readouts: (w, m) => { const a = turnOf(w, m, "in"), b = turnOf(w, m, "out"); return [
    { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "36-tooth gear", v: `${r0(Math.abs(b))}°${way(a, b)}`, c: "out" }, { k: "Ratio", v: "3 : 1", c: "ink" }]; },
  anatomy: [MOTOR, { tag: "in", name: "12-tooth gear", job: "On the motor's axle.", whole: true }, { tag: "out", name: "36-tooth gear", job: "A third of the speed, three times the force.", whole: true }, FRAME()],
  uses: {
    examples: [["Electric screwdriver", "A fast little motor drives a gear train, so the bit turns slowly but with lots of force."], ["Car gearbox", "First gear is a small gear driving a big one, for pulling away from a stop."], ["Wind-up clocks", "Rows of gears share out the spring's force to the hands."]],
    history: "The oldest gear train we know is the Antikythera mechanism, a Greek astronomical calculator from about 2,100 years ago, found in a shipwreck. It has over 30 bronze gears.",
  },
  build: () => new Build().frame(3, 9)
    .driveAxle(3, 2).gear(12, [3, Y0, 1], "in").pointer(3, 2, "inPtr")
    .freeAxle(6, Y0, 2).gear(36, [6, Y0, 1], "out").pointer(6, 2, "outPtr")
    .done("gear", "Gear train", view(4.5, 7.5, 24)),
};
export default mechanism;
