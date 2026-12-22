import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0 } from "../build";
import { deg, FRAME, handA, MOTOR, motor, r0, run, turnOf, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "clutch", name: "Slipping clutch", cat: "Gears", engine: "dynamic",
  oneLiner: "A gear that lets go when something jams, so nothing breaks.",
  how: ["The blue gear has a clutch inside: it grips its axle, but only so hard.", "When the arm hits the stop, the clutch slips and the motor keeps turning."],
  formula: "grip: about 2.5–5 N·cm, then it slips",
  tryThis: "Watch the numbers when the arm hits: which one keeps going?",
  hand: handA(-720, 120, "Motor A"),
  programs: [{ title: "Drive into the stop", desc: "Two turns: the arm hits the stop after a third of one.", code: run(`await motor.run_for_degrees(port.A, -720, 240)\nprint("motor turned", motor.relative_position(port.A))`) }],
  readouts: (w, m) => {
    const slip = w.dyn?.slipped()[0] ?? 0;
    return [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Arm", v: `${r0(turnOf(w, m, "arm"))}°`, c: "out" }, { k: "Clutch slipped", v: `${r0(deg(slip))}°`, c: slip > 0.05 ? "warn" : "ink" }];
  },
  anatomy: [MOTOR, { tag: "g20", name: "Clutch gear", job: "20 teeth, on the motor: it slips above a small force.", whole: true }, { tag: "g28", name: "28-tooth gear", job: "Carries the arm.", whole: true }, { tag: "stop", name: "Stop", job: "A beam pinned to the frame: the arm can't pass it.", whole: true }, FRAME()],
  dynamics: { contact: ["armArm", "stop"], clutch: ["g20"] },
  uses: {
    examples: [["Cordless drills", "The numbered ring sets a slipping clutch, so screws stop at the right tightness instead of breaking."], ["Robot joints and servos", "A slip clutch saves the gears if someone bends the arm by hand."], ["Toy construction gears", "Some gears have a clutch built in, to protect motors and fingers."]],
  },
  build: () => {
    const b = new Build().frame(3, 13).driveAxle(3, 1);
    b.add("gear", [3, Y0, 1], { args: { teeth: 20, clutch: 1 } }, "g20");
    b.freeAxle(6, Y0, 3).gear(28, [6, Y0, 1], "g28");
    b.crank(6, 3, Math.PI / 2, 3, "arm", Y0, C.azure, true);
    b.beam(3, [9, Y0, 2], [0, 0, 0], C.magenta, "stop").join([9, Y0], 0, 2).join([10, Y0], 0, 2);
    return b.done("clutch", "Slipping clutch", view(6, 8, 28));
  },
};
export default mechanism;
