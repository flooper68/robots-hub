import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0 } from "../build";
import { orient } from "../orient";
import { deg, FRAME, handA, MOTOR, pointOf, r0, run, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "parallel", name: "Parallelogram arm", cat: "Lift & slide",
  oneLiner: "The arm swings up and the tray on its end stays level.",
  how: ["Two arms of the same length are pivoted on the frame, one straight above the other.", "An upright joins their far ends, with its two pivots the same distance apart.", "Opposite sides of a parallelogram stay parallel: the frame never tilts, so the upright never tilts."],
  formula: "tray tilt = 0° · rise = 64 mm × sin(arm angle)",
  tryThis: "Lay a 20-tooth gear flat on the tray and swing the arm up. The arms tilt by 60°, but the gear stays level and doesn't slide off.",
  combines: ["scissor", "claw"],
  hand: handA(-60, 45, "Motor A (minus is up)"),
  programs: [
    { title: "Lift the tray", desc: "Up 60°, wait, and back down.", code: run(`await motor.run_for_degrees(port.A, -60, 60)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, 60, 60)`) },
    { title: "Four heights", desc: "Down 40°, up in three steps, and back to the middle. The tray is level at every stop.", code: run(`await motor.run_for_degrees(port.A, 40, 60)\nfor step in range(3):\n    await runloop.sleep_ms(700)\n    await motor.run_for_degrees(port.A, -30, 60)\nawait runloop.sleep_ms(700)\nawait motor.run_for_degrees(port.A, 50, 60)`) },
  ],
  readouts: (w, m) => {
    const angle = (tag: string, to: [number, number, number]) => { const a = pointOf(w, m, tag, [0, 0, 0]), b = pointOf(w, m, tag, to); return deg(Math.atan2(b[1] - a[1], b[0] - a[0])); };
    return [{ k: "Arm angle", v: `${r0(angle("lower", [8, 0, 0]))}°`, c: "in" }, { k: "Tray tilt", v: `${r0(angle("upright", [2, 0, 0]))}°`, c: "out" }, { k: "Tray raised", v: `${r0((pointOf(w, m, "tray", [0, 0, 0])[1] - Y0) * 8)} mm`, c: "ink" }];
  },
  anatomy: [
    MOTOR, { tag: "lower", name: "Lower arm", job: "Locked to the motor's axle: it does the lifting.", whole: true },
    { tag: "upper", name: "Upper arm", job: "The same length, on a smooth pin at each end. It holds the upright straight.", whole: true },
    { tag: "upright", name: "Upright", job: "Joins the ends of the arms. Its pivots are 4 holes apart, like the two on the frame.", whole: true },
    { tag: "tray", name: "Tray", job: "Fixed to the foot of the upright with two pins: while the upright stands straight, the tray is level.", whole: true },
    FRAME("The fixed side of the parallelogram. One arm turns at its bottom edge, the other at its top edge, 4 holes higher."),
  ],
  uses: {
    examples: [["Kitchen and shop scales", "In scales with the pans on top, each pan stands on an upright between two equal beams, so it stays level as it goes up and down."], ["Toolboxes", "The trays of a folding toolbox hang on pairs of equal arms: they swing out and stay level, so nothing falls out."], ["Robot arms", "Robots that stack boxes often have extra rods beside the arm, which keep the gripper level as the arm moves."]],
    history: "Gilles de Roberval, a French mathematician, showed scales built on this parallelogram to the Academy of Sciences in Paris in 1669.",
  },
  build: () => {
    const x = 3, end = x + 8, top = Y0 + 4, b = new Build();
    b.step("Frame and motor", "Pin the motor's back end to the open frame on the table, then pin the 5×7 frame across its rotor with two long pins. This frame can't fold, so it needs no bracing.")
      .foot(x + 3);
    for (const s of [-2, 2]) b.pin([x + s, 1, -3], "y");
    b.motor(x).add("frame", [x - 1, Y0 + 2, 0], { args: { l: 7, w: 5, color: C.black } }, "frame");
    b.step("Lower arm", "Push the axle through the frame into the motor. The arm's end hole is round, so the axle would turn in it without moving the arm. That is why a short beam with a cross hole goes in front, with a pin into the arm: now both turn with the motor.")
      .driveAxle(x, 2).beam(9, [x, Y0, 1], [0, 0, 0], C.azure, "lower").add("beam2", [x, Y0, 2]).pin([x + 1, Y0, 1.5]);
    b.step("Upper arm", "The same beam again, on a smooth pin straight above the axle. It swings freely for now.")
      .beam(9, [x, top, 1], [0, 0, 0], C.azure, "upper").join([x, top], 0, 1);
    b.step("Upright", "Pin the L-beam to the ends of both arms with smooth pins, its foot pointing outwards. Lift the arm slowly by hand: the L stays straight.")
      .add("lbeam", [end, Y0, 2], { args: { a: 3, b: 5, color: C.yellow } }, "upright").join([end, Y0], 1, 2).join([end, top], 1, 2);
    b.step("Tray", "Lay the H-frame flat and push it on from the front, round the foot of the L-beam. It takes two black pins: on one it could tip.")
      .add("hframe", [end + 1, Y0, 3], { rot: orient([0, 0, 1], [1, 0, 0]), args: { color: C.yellow } }, "tray").pin([end + 1, Y0, 2.5]).pin([end + 2, Y0, 2.5]);
    return b.done("parallel", "Parallelogram arm", view(6.5, 10, 33));
  },
};
export default mechanism;
