import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0, type XY } from "../build";
import { FRAME, handA, MOTOR, motor, pointOf, r0, r1, run, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "cheby", name: "Chebyshev's straight line", cat: "Linkages",
  oneLiner: "Two long crossed arms make the middle of a short bar travel straight.",
  how: ["Arms of 10 crossing over, on pivots 8 apart; a bar of 4 joins their tops.", "The bar's middle hole stays on a level line for a long way."],
  formula: "frame 8 : arms 10 : bar 4 (2 : 2.5 : 1)",
  tryThis: "Swing it and watch the path. Where does it start to curve?",
  combines: ["watt", "peaucellier"],
  hand: handA(-36, 10, "Motor A (driven arm)"),
  programs: [{ title: "Draw the line", desc: "Sweep the whole straight part and back.", code: run(`await motor.run_for_degrees(port.A, 8, 30)\nawait motor.run_for_degrees(port.A, -42, 30)\nawait motor.run_for_degrees(port.A, 34, 30)`) }],
  readouts: (w, m) => { const p = pointOf(w, m, "bar", [2, 0, 0]); return [{ k: "Arm", v: `${r0(motor(w))}°`, c: "in" }, { k: "Height change", v: `${r1((p[1] - Y0 - 8) * 8)} mm`, c: "out" }, { k: "Along", v: `${r1((p[0] - 7) * 8)} mm`, c: "ink" }]; },
  anatomy: [MOTOR, { tag: "left", name: "Driven arm", job: "10 holes, from the motor.", whole: true }, { tag: "right", name: "Crossed arm", job: "10 holes, crossing the other.", whole: true }, { tag: "bar", name: "Top bar", job: "Its middle draws the line.", whole: true }, FRAME()],
  trace: [{ tag: "bar", hole: [2, 0, 0.6] }],
  uses: {
    examples: [["Walking machines", "Chebyshev used his linkages in a 'plantigrade machine' that walked on four legs."], ["Robot legs", "A Chebyshev linkage gives a foot a flat bottom to its step."]],
    history: "The Russian mathematician Pafnuty Chebyshev worked out these linkages in the 1850s, and showed his walking machine at the 1878 Paris World Fair.",
  },
  build: () => {
    const b = new Build().frame(3, 13).driveAxle(3, 3);
    const B = b.crank(3, 10, Math.atan2(8, 6), 2, "left");
    const O2: XY = [11, Y0], A: XY = [5, Y0 + 8];
    b.bar(11, O2, A, 1, C.magenta, "right").join(O2, 0, 1);
    b.bar(5, A, B, 2, C.yellow, "bar").join(A, 1, 2).join(B, 2, 3);
    return b.done("cheby", "Chebyshev's straight line", view(7, 12, 36));
  },
};
export default mechanism;
