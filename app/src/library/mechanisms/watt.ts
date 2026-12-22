import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0, type XY } from "../build";
import { FRAME, handA, MOTOR, motor, pointOf, r0, r1, run, type Mechanism } from "../mech/kit";

const swing = (deg: number, speed = 60) => ({ title: "Swing", desc: `Back and forth ${deg}° each way.`, code: run(`for i in range(2):\n    await motor.run_for_degrees(port.A, ${deg}, ${speed})\n    await motor.run_for_degrees(port.A, ${-2 * deg}, ${speed})\n    await motor.run_for_degrees(port.A, ${deg}, ${speed})`) });

const mechanism: Mechanism = {
  id: "watt", name: "Watt's linkage", cat: "Linkages",
  oneLiner: "Two swinging arms make a point move in an (almost) straight line.",
  how: ["Two equal arms from opposite sides, joined by a short bar.", "Each arm's end swings on a circle, but the middle of the short bar goes nearly straight.", "James Watt used it on steam engines."],
  formula: "middle point: straight while the arms swing less than about 20°",
  tryThis: "Watch the drawn path of the middle hole.",
  combines: ["cheby", "peaucellier"],
  hand: handA(-25, 25, "Motor A (left arm)"),
  programs: [swing(20, 40)],
  readouts: (w, m) => { const p = pointOf(w, m, "coupler", [1, 0, 0]); return [{ k: "Arm", v: `${r0(motor(w))}°`, c: "in" }, { k: "Middle up/down", v: `${r1((p[1] - Y0 - 1) * 8)} mm`, c: "out" }, { k: "Sideways", v: `${r1((p[0] - 7) * 8)} mm`, c: "ink" }]; },
  anatomy: [MOTOR, { tag: "left", name: "Left arm", job: "4 holes, from the motor.", whole: true }, { tag: "right", name: "Right arm", job: "4 holes, from the frame's upper row.", whole: true }, { tag: "coupler", name: "Short bar", job: "Its middle hole traces the line.", whole: true }, FRAME()],
  trace: [{ tag: "coupler", hole: [1, 0, 0.6] }],
  uses: {
    examples: [["Car rear suspension", "A Watt's linkage keeps the rear axle centred under the car while it moves up and down over bumps."], ["Steam engines", "It guided the top of the piston rod straight up and down."]],
    history: "James Watt patented it in 1784 and wrote that he was prouder of it than of any of his other inventions.",
  },
  build: () => {
    const b = new Build().frame(3, 15).board(15, [2], [8, 14]).driveAxle(3, 2);
    const A = b.crank(3, 4, 0, 1, "left");
    const O2: XY = [11, Y0 + 2], B: XY = [7, Y0 + 2];
    b.bar(5, O2, B, 1, C.magenta, "right").join(O2, 0, 1);
    b.bar(3, A, B, 3, C.yellow, "coupler").join(A, 2, 3).join(B, 1, 3);
    return b.done("watt", "Watt's linkage", view(7, 9, 28));
  },
};
export default mechanism;
