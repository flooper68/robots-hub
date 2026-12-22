import { PLASTIC as C } from "../../parts/materials";
import { Build, meet, turn, view, Y0, type XY } from "../build";
import { FRAME, handA, keepTurning, MOTOR, pointOf, r1, type Mechanism } from "../mech/kit";

const sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]];
const add = (a: XY, b: XY): XY => [a[0] + b[0], a[1] + b[1]];
const scale = (a: XY, k: number): XY => [a[0] * k, a[1] * k];

const mechanism: Mechanism = {
  id: "pantograph", name: "Pantograph", cat: "Linkages",
  oneLiner: "Copies a drawing, twice as big.",
  how: ["A parallelogram of bars with one corner on a fixed pivot.", "The pivot, the tracer and the pen always stay in a line.", "The pen is twice as far from the pivot: everything it draws is 2× bigger."],
  formula: "pen path = 2 × tracer path",
  tryThis: "The crank moves the tracer round a small circle: measure the pen's circle.",
  combines: ["parallel"],
  hand: handA(),
  programs: [keepTurning(5000, 180)],
  readouts: (w, m) => { const t = pointOf(w, m, "at", [4, 0, 0]), p = pointOf(w, m, "cp", [8, 0, 0]); return [{ k: "Tracer moved", v: `${r1(Math.hypot(t[0] - 6, t[1] - Y0 - 1) * 8)} mm`, c: "in" }, { k: "Pen moved", v: `${r1(Math.hypot(p[0] - 10, p[1] - Y0 - 2) * 8)} mm`, c: "out" }, { k: "Scale", v: "× 2", c: "ink" }]; },
  anatomy: [MOTOR, { tag: "crank", name: "Crank", job: "Drives the tracer round a circle.", whole: true }, { tag: "oc", name: "Long arm", job: "From the fixed pivot.", whole: true }, { tag: "at", name: "Tracer bar", job: "Its end is the tracer.", whole: true }, { tag: "cp", name: "Pen bar", job: "Its end is the pen: twice as far out.", whole: true }, FRAME()],
  trace: [{ tag: "at", hole: [4, 0, 0.6] }, { tag: "cp", hole: [8, 0, 0.6] }],
  uses: {
    examples: [["Copying and enlarging drawings", "Trace a picture with one point and a pen at another draws it bigger."], ["Engraving machines", "Keys, trophies and nameplates are engraved by tracing a big template."], ["Electric trains", "The diamond-shaped arm on the roof that touches the wire is called a pantograph after this linkage."]],
    history: "Christoph Scheiner, a German astronomer, described the pantograph for copying drawings in 1603.",
  },
  build: () => {
    // the crank in layer 1 (its axle ends there) and the bars in front, so they sweep over the axle
    const b = new Build().frame(6, 13).driveAxle(6, 1);
    const O: XY = [2, Y0], T: XY = [6, Y0 + 1];
    const A = meet(O, 4, T, 4, 1), Cc = sub(scale(A, 2), O), D = add(Cc, sub(T, A)), Pn = add(O, scale(sub(T, O), 2));
    b.add("beam2", [6, Y0, 1], { rot: turn(Math.PI / 2) }, "crank");
    b.bar(9, O, Cc, 1, C.black, "oc").join(O, 0, 1);
    b.bar(5, A, T, 2, C.azure, "at").join(A, 1, 2);
    b.bar(9, Cc, Pn, 2, C.magenta, "cp").join(Cc, 1, 2);
    b.bar(5, T, D, 3, C.azure, "td").join(D, 2, 3);
    b.join(T, 1, 3);
    return b.done("pantograph", "Pantograph", view(6, 11, 32));
  },
};
export default mechanism;
