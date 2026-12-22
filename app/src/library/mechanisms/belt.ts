import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0 } from "../build";
import { FRAME, handA, keepTurning, MOTOR, motor, r0, turnBy, turnOf, way, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "belt", name: "Belt and pulleys", cat: "Turn & time",
  oneLiner: "Passes a turn across a gap, the same way round.",
  how: ["A rubber belt round two pulleys carries the turn across.", "Unlike gears, both pulleys turn the same way.", "A real belt can slip, which saves the motor when something jams."],
  formula: "ratio = big pulley ÷ small pulley (here 1 : 1)",
  tryThis: "Compare with the gear train: which way does the far pointer turn?",
  combines: ["gear", "idler"],
  hand: handA(),
  programs: [turnBy(360, 180, "Same speed, same way", "Watch the pointer on the far pulley."), keepTurning(3000, 300)],
  readouts: (w, m) => { const a = turnOf(w, m, "in"), b = turnOf(w, m, "out"); return [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Far pulley", v: `${r0(Math.abs(b))}°${way(a, b)}`, c: "out" }, { k: "Ratio", v: "1 : 1", c: "ink" }]; },
  anatomy: [MOTOR, { tag: "in", name: "Driving pulley", job: "On the motor's axle.", whole: true }, { tag: "belt", name: "Belt", job: "Grips both pulleys." }, { tag: "out", name: "Driven pulley", job: "Turns the same way, at the same speed.", whole: true }, FRAME()],
  uses: {
    examples: [["Car engines", "A belt drives the alternator, water pump and air conditioning from the crankshaft."], ["3D printers", "Toothed belts move the print head quickly and precisely."], ["Washing machines and treadmills", "A belt carries the motor's turn to the drum or the running belt."]],
  },
  build: () => new Build().frame(3, 9)
    .axle(4, [3, Y0, 0]).add("pulley", [3, Y0, 1], {}, "in")
    .axle(4, [7, Y0, 1]).add("pulley", [7, Y0, 1], {}, "out").pointer(7, 2, "outPtr")
    .add("belt", [3, Y0, 1], { args: { len: 4, r: 1.1, color: C.yellow } }, "belt")
    .done("belt", "Belt and pulleys", view(5, 7.5, 24)),
};
export default mechanism;
