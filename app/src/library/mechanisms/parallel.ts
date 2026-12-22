import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0 } from "../build";
import { deg, FRAME, handA, MOTOR, motor, pointOf, r0, run, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "parallel", name: "Parallelogram arm", cat: "Lift & slide",
  oneLiner: "The arm swings up and the end stays level.",
  how: ["Two arms of the same length, pivoted one above the other.", "Their ends are joined by an upright piece.", "Opposite sides of a parallelogram stay parallel, so it never tilts."],
  formula: "end angle = 0, whatever the arm angle",
  tryThis: "Swing the arm right up. Does the yellow tray tip?",
  combines: ["scissor", "gripper"],
  hand: handA(-60, 60, "Motor A (lower arm)"),
  programs: [{ title: "Lift the tray", desc: "Up 60°, wait, down.", code: run(`await motor.run_for_degrees(port.A, -60, 60)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, 60, 60)`) }],
  readouts: (w, m) => {
    const a = pointOf(w, m, "tray", [0, 0, 0]), b = pointOf(w, m, "tray", [0, 1, 0]);
    const tilt = deg(Math.atan2(b[0] - a[0], b[1] - a[1]));
    return [{ k: "Arm", v: `${r0(motor(w))}°`, c: "in" }, { k: "Tray tilt", v: `${r0(Math.abs(tilt) < 0.5 ? 0 : tilt)}°`, c: "out" }, { k: "Tray height", v: `${r0((a[1] - Y0) * 8)} mm`, c: "ink" }];
  },
  anatomy: [MOTOR, { tag: "lower", name: "Lower arm", job: "Turned by the motor.", whole: true }, { tag: "upper", name: "Upper arm", job: "Same length, pivoted two holes higher: it keeps the tray level.", whole: true }, { tag: "tray", name: "Tray", job: "Joins the arm ends. Always upright.", whole: true }, FRAME()],
  uses: {
    examples: [["Desk lamps", "Balanced-arm lamps keep the lamp head at the same angle wherever you move it."], ["Toolboxes", "Cantilever trays swing out and stay level, so nothing falls out."], ["Robot arms", "A parallel link keeps a gripper level as the arm lifts."]],
    history: "The Anglepoise lamp, designed by George Carwardine in 1932, made the parallelogram arm famous in homes and offices.",
  },
  build: () => {
    const b = new Build().frame(3, 11).board(11, [2], [7, 10]).driveAxle(3, 2);
    b.bar(9, [3, Y0], [11, Y0], 1, C.azure, "lower");
    b.add("beam2", [3, Y0, 2]).pin([4, Y0, 1.5]); // locks the lower arm to the motor
    b.bar(9, [3, Y0 + 2], [11, Y0 + 2], 1, C.azure, "upper").join([3, Y0 + 2], 0, 1);
    b.add("lbeam", [11, Y0, 2], { args: { a: 2, b: 4, color: C.yellow } }, "tray");
    b.join([11, Y0], 1, 2).join([11, Y0 + 2], 1, 2);
    return b.done("parallel", "Parallelogram arm", view(7, 9, 30));
  },
};
export default mechanism;
