import { PLASTIC as C } from "../../parts/materials";
import { Build, meet, view, Y0, type XY } from "../build";
import { FRAME, handA, MOTOR, motor, r0, run, turnOf, type Mechanism } from "../mech/kit";

const swing = (deg: number, speed = 60) => ({ title: "Swing", desc: `Back and forth ${deg}° each way.`, code: run(`for i in range(2):\n    await motor.run_for_degrees(port.A, ${deg}, ${speed})\n    await motor.run_for_degrees(port.A, ${-2 * deg}, ${speed})\n    await motor.run_for_degrees(port.A, ${deg}, ${speed})`) });

const mechanism: Mechanism = {
  id: "drocker", name: "Double rocker", cat: "Linkages",
  oneLiner: "When no bar is short enough, neither side can go round.",
  how: ["Bars 4, 10, 4 on a frame of 8: shortest + longest is more than the other two.", "So both side bars can only swing; push too far and it locks."],
  formula: "4 + 10 > 4 + 8 → both rock",
  tryThis: "Swing the motor arm as far as it goes. Where does it stop?",
  combines: ["fourbar"],
  hand: handA(-35, 35, "Motor A (left rocker)"),
  programs: [swing(30)],
  readouts: (w, m) => [{ k: "Left rocker", v: `${r0(motor(w))}°`, c: "in" }, { k: "Right rocker", v: `${r0(turnOf(w, m, "right"))}°`, c: "out" }, { k: "Bars", v: "4-10-4-8", c: "ink" }],
  anatomy: [MOTOR, { tag: "left", name: "Left rocker", job: "4 holes, turned by the motor.", whole: true }, { tag: "link", name: "Link", job: "10 holes.", whole: true }, { tag: "right", name: "Right rocker", job: "4 holes: follows.", whole: true }, FRAME()],
  uses: {
    examples: [["Car steering", "The steering linkage between the front wheels is a double rocker, so the inner wheel turns more in a bend."], ["Folding mechanisms", "Pushchairs and folding tables lock open where a double rocker reaches its end."]],
  },
  build: () => {
    const b = new Build().frame(3, 15).driveAxle(3, 2);
    const A = b.crank(3, 4, Math.PI / 2, 1, "left");
    const O2: XY = [11, Y0];
    const B = meet(A, 10, O2, 4, -1);
    b.bar(5, O2, B, 1, C.magenta, "right").join(O2, 0, 1);
    b.bar(11, A, B, 3, C.black, "link").join(A, 2, 3).join(B, 1, 3);
    return b.done("drocker", "Double rocker", view(7, 11, 34));
  },
};
export default mechanism;
