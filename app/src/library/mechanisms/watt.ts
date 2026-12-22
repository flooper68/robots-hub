import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0, type XY } from "../build";
import { deg, FRAME, handA, MOTOR, pointOf, r0, r1, run, type Mechanism } from "../mech/kit";

/** The arms are 6 holes long, the short bar 4; its middle starts at x = 8. */
const X = 2, ARM = 6, BAR = 4, MID: XY = [X + ARM, Y0 + BAR / 2];
/** "3.2 mm up", "0.0 mm" */
const which = (v: number, plus: string, minus: string) => `${r1(Math.abs(v))} mm${Math.abs(v) < 0.05 ? "" : " " + (v > 0 ? plus : minus)}`;

const mechanism: Mechanism = {
  id: "watt", name: "Watt's linkage", cat: "Linkages",
  oneLiner: "Two swinging arms make a point between them move in an almost straight line.",
  how: ["Two equal arms reach towards each other from opposite sides, one 4 holes higher than the other. A short bar joins their ends.", "The end of each arm moves on a circle, the blue paths. When the arms swing, the left one drifts to the left and the right one to the right. The middle of the short bar is halfway between them, so the two drifts cancel: that is the red path.", "They cancel well for about 20° each way. Further out one end drifts more than the other, and the path curls away."],
  formula: "arms 6 holes, short bar 4: with 20° each way, 33 mm up and down and only 0.1 mm sideways",
  tryThis: "Look straight from the front at the middle hole of the magenta bar and the black post behind it. Up to 20° each way the hole stays in front of the post. Then take the arm up to 45° (the slider at −45): the hole climbs above the post and bends 3 mm to the left.",
  combines: ["cheby", "peaucellier"],
  hand: handA(-45, 25, "Motor A (minus is up)"),
  programs: [
    { title: "The straight part", desc: "Twice up and down, 20° each way. The middle hole draws a line 33 mm long.", code: run(`for i in range(2):\n    await motor.run_for_degrees(port.A, -20, 40)\n    await motor.run_for_degrees(port.A, 40, 40)\n    await motor.run_for_degrees(port.A, -20, 40)`) },
    { title: "Hole by hole", desc: "Down 20°, then up in four steps of 10°. Each step lifts the middle by about 8 mm, one hole.", code: run(`await motor.run_for_degrees(port.A, 20, 40)\nfor step in range(4):\n    await runloop.sleep_ms(700)\n    await motor.run_for_degrees(port.A, -10, 40)\nawait runloop.sleep_ms(700)\nawait motor.run_for_degrees(port.A, 20, 40)`) },
    { title: "Too far", desc: "Up to 45° and back. The line starts straight, then bends to the left.", code: run(`await motor.run_for_degrees(port.A, -45, 40)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, 45, 40)`) },
  ],
  readouts: (w, m) => {
    const [x, y] = pointOf(w, m, "bar", [BAR / 2, 0, 0]), a = pointOf(w, m, "leftArm", [0, 0, 0]), b = pointOf(w, m, "leftArm", [ARM, 0, 0]), up = deg(Math.atan2(b[1] - a[1], b[0] - a[0]));
    return [{ k: "Left arm", v: `${r0(Math.abs(up))}°${Math.abs(up) < 0.5 ? "" : up > 0 ? " up" : " down"}`, c: "in" }, { k: "Middle hole", v: which((y - MID[1]) * 8, "up", "down"), c: "out" }, { k: "Off the line", v: which((x - MID[0]) * 8, "right", "left"), c: "ink" }];
  },
  anatomy: [
    MOTOR, { tag: "left", name: "Left arm", job: "Locked to the motor's axle. 6 holes from the axle to its end pin.", whole: true },
    { tag: "right", name: "Right arm", job: "The same length, 4 holes higher. It swings freely on a smooth pin in the corner of the black frame.", whole: true },
    { tag: "bar", name: "Short bar", job: "Joins the ends of the arms with smooth pins, 4 holes apart. Its middle hole draws the line.", whole: true },
    FRAME("The long beam and the black 5×7 frame pinned to it. They hold the pivots of the two arms, 12 holes apart and one 4 holes higher."),
  ],
  trace: [{ tag: "bar", hole: [BAR / 2, 0, 0.6] }, { tag: "bar", hole: [0, 0, 0.6] }, { tag: "bar", hole: [BAR, 0, 0.6] }],
  uses: {
    examples: [["Steam engines", "The piston rod has to go straight up and down, but the end of the big beam it moves swings on a circle. Watt's linkage joined the two."], ["Car rear suspension", "In some cars it lies across the back axle: the axle can move up and down over bumps, but hardly to the side."]],
    history: "James Watt patented it in 1784. With a few more bars it became the 'parallel motion' of his steam engines, and he wrote that he was prouder of that than of any other mechanical invention he had made.",
  },
  build: () => {
    const O2: XY = [X + 2 * ARM, Y0 + BAR], B: XY = [X + ARM, Y0 + BAR], b = new Build();
    b.step("Frame and motor", "Pin the motor behind the black Beam 15 with the two long pins, in the beam's first and fifth holes. Stand the motor on the back edge of the open frame with two black pins, in the first and third of the holes that face up, counted from the left.").frame(X, 15, 7);
    b.step("Pivot for the right arm", "Pin the 5×7 frame to the front of the long beam, at its right end, with two black pins through the frame's bottom corners. It stands 7 holes wide and 5 high. Its top right corner will hold the right arm. Its left side stands straight up: that is the post to compare the path with.")
      .add("frame", [MID[0] + 3, MID[1], 1], { args: { l: 7, w: 5 } }).pin([MID[0], Y0, 0.5]).pin([MID[0] + 6, Y0, 0.5]);
    b.step("Left arm", "Push the axle through the third hole of the long beam into the motor. Beam 2 locks onto it by its cross hole. The first hole of the blue Beam 7 goes on the end of the axle, and a black pin joins the two beams, so they turn as one. Turn the arm until it lies level: the programs start from there.")
      .driveAxle(X, 2);
    const A = b.crank(X, ARM, 0, 1, "left");
    b.step("Right arm", "Put a smooth pin in the top right corner of the black frame and press the end of the magenta Beam 7 onto it. Let go: it should drop and swing freely.")
      .bar(ARM + 1, O2, B, 2, C.magenta, "right").join(O2, 1, 2);
    b.step("Short bar", "Lift the right arm level and join the ends of the two arms with the magenta Beam 5 and two smooth pins. Now move the left arm up and down by hand: the right arm follows, and the middle hole of the magenta bar stays in front of the post.")
      .bar(BAR + 1, A, B, 3, C.magenta, "bar").join(A, 2, 3).join(B, 2, 3);
    return b.done("watt", "Watt's linkage", view(7, 8.5, 30));
  },
};
export default mechanism;
