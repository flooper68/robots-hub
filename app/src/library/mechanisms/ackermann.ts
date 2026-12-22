import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, r0, run, turnOf, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "ackermann", name: "Ackermann steering", cat: "Linkages",
  oneLiner: "In a bend the inside wheel has to turn more: a trapezoid of bars does it.",
  how: ["Seen from above: each front wheel turns on its own pivot.", "Short arms angled in toward the back are joined by one tie rod.", "Steer, and the inner arm swings further than the outer one."],
  formula: "1 ÷ tan(outer) − 1 ÷ tan(inner) = track ÷ wheelbase",
  tryThis: "Steer 20° one way: how far does the other wheel turn?",
  combines: ["drocker", "diff"],
  hand: handA(-22, 22, "Motor A (left wheel)"),
  programs: [{ title: "Left, right", desc: "Steer one way and the other.", code: run(`await motor.run_for_degrees(port.A, 20, 40)\nawait motor.run_for_degrees(port.A, -40, 40)\nawait motor.run_for_degrees(port.A, 20, 40)`) }],
  readouts: (w, m) => { const l = -turnOf(w, m, "kl"), r = -turnOf(w, m, "kr"); return [{ k: "Left wheel", v: `${r0(l)}°`, c: "in" }, { k: "Right wheel", v: `${r0(r)}°`, c: "out" }, { k: "Inner turns more by", v: `${r0(Math.abs(Math.abs(l) - Math.abs(r)))}°`, c: "ink" }]; },
  anatomy: [MOTOR, { tag: "kl", name: "Left knuckle", job: "Arm and wheel pointer on the motor's axle.", whole: true }, { tag: "kr", name: "Right knuckle", job: "Arm and wheel pointer on a free axle.", whole: true }, { tag: "rod", name: "Tie rod", job: "6 holes: shorter than the gap between the pivots, which makes the trapezoid.", whole: true }, FRAME()],
  build: () => {
    // arms 2 long, angled 60° below the line between the pivots (8 apart): their ends are 6 apart
    const b = new Build().frame(3, 13).driveAxle(3, 4);
    b.freeAxle(11, Y0, 4);
    const A = b.crank(3, 2, -Math.PI / 3, 1, "kl", Y0, C.azure);
    const B = b.crank(11, 2, -(2 * Math.PI) / 3, 1, "kr", Y0, C.azure);
    b.bar(7, A, B, 3, C.black, "rod").join(A, 2, 3).join(B, 2, 3);
    // the wheels, as pointers straight up (forward)
    b.crank(3, 3, Math.PI / 2, 4, "wl", Y0, C.yellow);
    b.crank(11, 3, Math.PI / 2, 4, "wr", Y0, C.yellow);
    return b.done("ackermann", "Ackermann steering", view(7, 9, 30));
  },
};
export default mechanism;
