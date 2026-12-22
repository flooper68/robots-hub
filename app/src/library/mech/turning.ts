import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0 } from "../models";
import { FRAME, handA, keepTurning, MOTOR, motor, r0, turnBy, turnOf, way, type Mechanism } from "./kit";

/** Passing a turn along, and timing things. */
export const TURNING: Mechanism[] = [
  {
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
    build: () => new Build().frame(3, 9)
      .axle(4, [3, Y0, 0]).add("pulley", [3, Y0, 1], {}, "in")
      .axle(4, [7, Y0, 1]).add("pulley", [7, Y0, 1], {}, "out").pointer(7, 2, "outPtr")
      .add("belt", [3, Y0, 1], { args: { len: 4, r: 1.1, color: C.yellow } }, "belt")
      .done("belt", "Belt and pulleys", view(5, 7.5, 24)),
  },
  {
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
  },
];
