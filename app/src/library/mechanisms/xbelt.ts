import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, r0, turnBy, turnOf, way, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "xbelt", name: "Crossed belt", cat: "Turn & time",
  oneLiner: "Twist the belt into a figure of eight and the far pulley turns the other way.",
  how: ["Each straight run of the belt crosses over the other in the middle.", "The far pulley is pulled round backwards: same speed, opposite way."],
  formula: "ratio = −1 (same speed, other way)",
  tryThis: "Compare with the plain belt: which way does the pointer go now?",
  combines: ["belt", "idler"],
  hand: handA(),
  programs: [turnBy(360, 180, "Other way round", "One turn: watch the far pointer.")],
  readouts: (w, m) => { const a = turnOf(w, m, "in"), b = turnOf(w, m, "out"); return [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Far pulley", v: `${r0(Math.abs(b))}°${way(a, b)}`, c: "out" }, { k: "Ratio", v: "−1", c: "ink" }]; },
  anatomy: [MOTOR, { tag: "in", name: "Driving pulley", job: "On the motor's axle.", whole: true }, { tag: "belt", name: "Crossed belt", job: "A figure of eight: the runs cross in the middle." }, { tag: "out", name: "Driven pulley", job: "Turns the other way.", whole: true }, FRAME()],
  build: () => new Build().frame(3, 11)
    .axle(4, [3, Y0, 0]).add("pulley", [3, Y0, 1], {}, "in")
    .axle(4, [8, Y0, 1]).add("pulley", [8, Y0, 1], {}, "out").pointer(8, 2, "outPtr")
    .add("belt", [3, Y0, 1], { args: { len: 5, r: 1.1, color: C.yellow, crossed: 1 } }, "belt")
    .done("xbelt", "Crossed belt", view(5.5, 7.5, 26)),
};
export default mechanism;
