import { PLASTIC as C } from "../../parts/materials";
import { Build, meet, view, Y0, type XY } from "../build";
import { FRAME, handA, MOTOR, motor, pointOf, r0, r1, run, type Mechanism } from "../mech/kit";

const sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]];
const add = (a: XY, b: XY): XY => [a[0] + b[0], a[1] + b[1]];
const scale = (a: XY, k: number): XY => [a[0] * k, a[1] * k];
const swing = (deg: number, speed = 60) => ({ title: "Swing", desc: `Back and forth ${deg}° each way.`, code: run(`for i in range(2):\n    await motor.run_for_degrees(port.A, ${deg}, ${speed})\n    await motor.run_for_degrees(port.A, ${-2 * deg}, ${speed})\n    await motor.run_for_degrees(port.A, ${deg}, ${speed})`) });

const mechanism: Mechanism = {
  id: "peaucellier", name: "Peaucellier's linkage", cat: "Linkages",
  oneLiner: "The first machine that draws a perfectly straight line with only pins and bars.",
  how: ["A diamond of four equal bars, held by two long arms from a fixed pivot.", "The diamond 'turns inside out' the circle the crank draws.", "A circle through the pivot becomes a straight line."],
  formula: "OP × OQ = arm² − side² = 25 − 4 = 21",
  tryThis: "Swing the crank: does the drawn line bend at all?",
  combines: ["watt", "cheby"],
  hand: handA(-60, 60, "Motor A (crank)"),
  programs: [swing(55, 40)],
  readouts: (w, m) => { const q = pointOf(w, m, "aq", [2, 0, 0]); return [{ k: "Crank", v: `${r0(motor(w))}°`, c: "in" }, { k: "Q height", v: `${r1((q[1] - (Y0 + 3.25)) * 8)} mm`, c: "out" }, { k: "Q along", v: `${r1((q[0] - 4) * 8)} mm`, c: "ink" }]; },
  anatomy: [MOTOR, { tag: "crank", name: "Crank", job: "2 holes, from a pivot 2 holes from O.", whole: true }, { tag: "oa", name: "Long arms", job: "Two thin links of 5 from the fixed pivot O.", whole: true }, { tag: "pa", name: "Diamond", job: "Four bars of 2: its far corner Q runs straight.", whole: true }, FRAME()],
  trace: [{ tag: "aq", hole: [2, 0, 0.6] }, { tag: "crankArm", hole: [2, 0, 0.6] }],
  uses: {
    examples: [["Early engines and pumps", "It guided piston rods along a perfectly straight line."], ["Ventilation of the Houses of Parliament", "In the 1870s a blowing engine there used a Peaucellier linkage."], ["Geometry teaching", "It's still the classic example of 'inversion' in maths."]],
    history: "Charles-Nicolas Peaucellier, a French army engineer, found it in 1864; Yom Tov Lipman Lipkin found it again on his own in 1871. Before that, people thought a perfect straight line from pins and bars alone might be impossible.",
  },
  build: () => {
    const b = new Build().frame(4, 11).board(11, [-2], [0, 10]).driveAxle(4, 2);
    const P = b.crank(4, 2, Math.PI / 2, 1, "crank");
    const O: XY = [4, Y0 - 2];
    const A = meet(O, 5, P, 2, -1), Bv = meet(O, 5, P, 2, 1);
    const Q = add(O, scale(sub(P, O), 21 / 16));
    b.bar(3, P, A, 3, C.yellow, "pa").bar(3, P, Bv, 4, C.yellow, "pb").join(P, 2, 4);
    b.bar(3, A, Q, 4, C.yellow, "aq").bar(3, Bv, Q, 5, C.yellow, "bq").join(Q, 4, 5);
    b.bar("link", O, A, 5, C.black, "oa").join(A, 3, 5);
    b.bar("link", O, Bv, 6, C.black, "ob").join(Bv, 4, 6);
    b.freeAxle(O[0], O[1], 6).bush([O[0], O[1], 1]);
    return b.done("peaucellier", "Peaucellier's linkage", view(4, 10, 30));
  },
};
export default mechanism;
