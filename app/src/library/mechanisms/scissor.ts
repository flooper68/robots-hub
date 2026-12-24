import { PLASTIC as C } from "../../parts/materials";
import { at, Build, Q, turn, view, Y0, type XY } from "../build";
import { deg, handA, MOTOR, pointOf, r0, r1, run, type Mechanism } from "../mech/kit";

const ARM = 8, STAGES = 2, REST = (40 * Math.PI) / 180; // Beam 9s: 8 holes from end to end, 64 mm; built at 40°, half-way up
const PIVOT: XY = [2, Y0]; // the motor's axle

const mechanism: Mechanism = {
  id: "scissor", name: "Scissor lift", cat: "Lift & slide",
  oneLiner: "Crossed arms stand up as their feet come together, and lift a level platform.",
  how: ["Each X is two equal beams pinned at their middles. One foot stays put, the other slides.", "As the arms stand up, the sliding foot is pulled in and the X gets taller.", "The second X stands on the tips of the first, so the platform rises twice as far."],
  formula: "height above the motor's axle = 2 X's × 64 mm × sin(arm angle)",
  tryThis: "Lower it to 20°, then raise it 10° at a time. The first 10° lift the platform 20 mm, the last 10° to 60° only 13 mm.",
  combines: ["parallel", "rack"],
  hand: handA(-20, 20, "Motor A (bottom arm)"),
  programs: [
    { title: "Raise and lower", desc: "Down to 20°, all the way up to 60°, and back to the middle.", code: run(`await motor.run_for_degrees(port.A, 20, 30)\nawait runloop.sleep_ms(800)\nawait motor.run_for_degrees(port.A, -40, 30)\nawait runloop.sleep_ms(800)\nawait motor.run_for_degrees(port.A, 20, 30)`) },
    { title: "Four equal steps", desc: "From the bottom, the arms turn 10° each time. The platform rises a little less each time.", code: run(`await motor.run_for_degrees(port.A, 20, 30)\nawait runloop.sleep_ms(700)\nbefore = 2 * 64 * math.sin(math.radians(20))\nfor angle in (30, 40, 50, 60):\n    await motor.run_for_degrees(port.A, -10, 30)\n    height = 2 * 64 * math.sin(math.radians(angle))\n    print(angle, "degrees: up", round(height - before), "mm")\n    before = height\n    await runloop.sleep_ms(700)\nawait motor.run_for_degrees(port.A, 20, 30)`, "from hub import port\nimport math, motor, runloop\n\n") },
  ],
  readouts: (w, m) => {
    const a = pointOf(w, m, "a1", [0, 0, 0]), b = pointOf(w, m, "a1", [ARM, 0, 0]), foot = pointOf(w, m, "b1", [0, 0, 0]), top = pointOf(w, m, "platform", [0, 1, 0]);
    const x = foot[0] - a[0], h = top[1] - a[1];
    return [
      { k: "Arm angle", v: `${r0(deg(Math.atan2(b[1] - a[1], b[0] - a[0])))}°`, c: "in" },
      { k: "Between the feet", v: `${r1(x * 8)} mm`, c: "ink" },
      { k: "Height above axle", v: `${r1(h * 8)} mm`, c: "out" },
      // each X is a right-angled triangle: x² + (h ÷ 2)² = arm², so a small move of the foot raises the top 4x ÷ h times as far
      { k: "Rise for 1 mm of foot", v: `${r1((STAGES * STAGES * x) / h)} mm`, c: "ink" },
    ];
  },
  anatomy: [
    MOTOR,
    { tag: "a1", name: "Driven arm", job: "Locked to the motor's axle at its bottom end. When it turns, everything else has to follow.", whole: true },
    { tag: "b1", name: "Cross arm", job: "Pinned to the driven arm at the middle. Its foot slides, its top stays straight above the motor's axle.", whole: true },
    { tag: "slider", name: "Sliding foot", job: "Runs between two rails, so the bottom of the X can close and open.", whole: true },
    { tag: "a2", name: "Upper arm", job: "One arm of the second X, which stands on the tips of the first. It always turns by the same angle as the driven arm.", whole: true },
    { tag: "platform", name: "Platform", job: "Pinned to one top end. The other top end slides along inside it, and that keeps it level.", whole: true },
    { tag: "frame", name: "Frame and track", job: "Three beams joined into one board. It holds the motor and the rails.", whole: true },
  ],
  uses: {
    examples: [["Scissor lifts", "Work platforms fold flat for driving and open up to many metres high. A hydraulic ram pushes the arms open, and has to push hardest at the start, when they lie almost flat."], ["Car jacks", "A long screw pulls the left and right corners of a diamond together, and its top lifts the car."], ["Extending mirrors", "A shaving mirror on a row of X's pulls out from the wall and folds back flat."]],
  },
  build: () => {
    const [x0, y0] = PIVOT, tip = (p: XY, a: number) => at(p, ARM, a), mid = (p: XY, a: number) => at(p, ARM / 2, a), up = Math.PI - REST;
    const foot: XY = [x0 + ARM * Math.cos(REST), y0], left: XY = [x0, y0 + ARM * Math.sin(REST)], right = tip(PIVOT, REST), topL = tip(right, up), topR = tip(left, REST);
    const y = topL[1];
    return new Build().frame(x0, 15, 7)
      .step("Two more rows", "Pin a T-beam across the back at two places: the three beams now hold together as one board.").board(15, [-1, 1], [7, 14])
      .step("Track", "Pin the two rails to the board and lay the sliding foot between them. The short beam goes across the front on two long pins. The foot must slide easily from side to side and not come out.")
      .beam(7, [5, y0 - 1, 1], [0, 0, 0], C.darkGrey, "railLow").beam(7, [5, y0 + 1, 1], [0, 0, 0], C.darkGrey, "railHigh").pin([5, y0 - 1, 0.5]).pin([5, y0 + 1, 0.5])
      .beam(7, [foot[0] - 1, y0, 1], [0, 0, 0], C.white, "slider")
      .beam(3, [11, y0 - 1, 2], [0, 0, Q], C.darkGrey).longPin([11, y0 - 1, 1]).longPin([11, y0 + 1, 1])
      .step("Drive", "Push the axle through the board into the motor. The bush keeps the arms clear of the rails, and the short beam in front of it turns with the axle.")
      .driveAxle(x0, 3).bush([x0, y0, 1]).add("beam2", [x0, y0, 2], { rot: turn(REST) }, "lock")
      .step("First X", "Put the black pin in the round hole of the short beam: it locks the driven arm to the motor. The smooth grey pins go where arms turn. Pin the cross arm to the second hole of the sliding foot, then push the driven arm on from the front, onto the axle, the black pin and the smooth pin in the middle of the cross arm.")
      .add("beam", [foot[0], foot[1], 2], { rot: turn(up), args: { n: 9, color: C.magenta } }, "b1").join(foot, 1, 2)
      .add("beam", [x0, y0, 3], { rot: turn(REST), args: { n: 9, color: C.azure } }, "a1").join(at(PIVOT, 1, REST), 2, 3).join(mid(PIVOT, REST), 2, 3)
      .step("Second X", "Pin one arm behind the right tip, then the other in front of the left tip and the middle.")
      .add("beam", [right[0], right[1], 2], { rot: turn(up), args: { n: 9, color: C.magenta } }, "b2").join(right, 2, 3)
      .add("beam", [left[0], left[1], 3], { rot: turn(REST), args: { n: 9, color: C.azure } }, "a2").join(left, 2, 3).join(mid(left, REST), 2, 3)
      .step("Platform", "Pin the first L-beam to the left top end by the second hole of its long side, and the slider to the right top end by its third hole. Put the two rails above and below the slider, and close the front with the other L-beam. Now move the lift up and down by hand: the platform stays level. Leave it half-way, with the arms at about 40°, because the programs start from there.")
      .add("lbeam", [x0, y - 1, 3], { args: { a: 2, b: 4, color: C.yellow } }, "platform").join(topL, 2, 3)
      .beam(7, [topR[0] - 2, y, 4], [0, 0, 0], C.white, "slider2").join(topR, 3, 4)
      .beam(9, [x0, y - 1, 4], [0, 0, 0], C.yellow, "platLow").beam(9, [x0, y + 1, 4], [0, 0, 0], C.yellow, "platHigh")
      .pin([x0, y - 1, 3.5]).pin([x0 + 1, y - 1, 3.5]).pin([x0, y + 1, 3.5])
      .add("lbeam", [x0 + 8, y - 1, 5], { rot: [0, Math.PI, 0], args: { a: 2, b: 4, color: C.yellow } }, "platEnd")
      .pin([x0 + 8, y - 1, 4.5]).pin([x0 + 7, y - 1, 4.5]).pin([x0 + 8, y + 1, 4.5])
      .done("scissor", "Scissor lift", view(7, 12.3, 40));
  },
};
export default mechanism;
