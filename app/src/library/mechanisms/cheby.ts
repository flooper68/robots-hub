import { PLASTIC as C } from "../../parts/materials";
import { at, Build, turn, view, Y0, type XY } from "../build";
import { FRAME, handA, MOTOR, motor, pointOf, r0, r1, run, type Mechanism } from "../mech/kit";

/** Pin to pin, in holes. At rest the bar lies level, this far above the two pivots. */
const BASE = 8, BAR = 4, RISE = 8;
/** The arms are 10 from pin to pin. Beam 13s, for their colour: they go on for 2 holes below their pivots. */
const TAIL = 2;

const mechanism: Mechanism = {
  id: "cheby", name: "Chebyshev's straight line", cat: "Linkages",
  oneLiner: "Two long crossed arms carry the middle of a short bar along an almost straight line.",
  how: [
    "Pin to pin, the arms are 10 holes, the bar between their tops 4, and the pivots stand 8 apart.",
    "Each end of the bar swings on a circle. When one end goes up the other comes down, and in the middle the two nearly cancel out.",
    "Between the points straight above the two pivots, 64 mm apart, the middle hole stays level to within 0.2 mm.",
  ],
  formula: "pivots : arms : bar = 8 : 10 : 4",
  tryThis: "Turn the motor to −45°. Up to −37°, where the driven arm stands upright, the middle hole keeps its height. After that it begins to climb.",
  note: "The motor stops at 13° because at 16° the bar folds onto the following arm, and the driven arm can't push them any further. So the motor draws the left 51 mm of the 64.",
  combines: ["watt", "peaucellier"],
  hand: handA(-45, 13, "Motor A (driven arm)"),
  programs: [
    { title: "Draw the line", desc: "To the right, all the way to the left, and back to the middle. The height changes by less than 0.2 mm.", code: run(`await motor.run_for_degrees(port.A, 13, 30)\nawait motor.run_for_degrees(port.A, -50, 30)\nawait motor.run_for_degrees(port.A, 37, 30)`) },
    { title: "Equal turns, unequal steps", desc: "Four turns of 12° move the middle hole 17, 12, 10 and 9 mm. The line is straight, but the speed along it isn't even.", code: run(`await motor.run_for_degrees(port.A, 12, 30)\nfor i in range(4):\n    await runloop.sleep_ms(800)\n    await motor.run_for_degrees(port.A, -12, 30)\nawait runloop.sleep_ms(800)\nawait motor.run_for_degrees(port.A, 36, 30)`) },
    { title: "Past the end", desc: "Stops with the driven arm upright, where the straight part ends, then goes 8° further. The middle hole climbs half a millimetre.", code: run(`await motor.run_for_degrees(port.A, -37, 30)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, -8, 15)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, 45, 30)`) },
  ],
  readouts: (w, m) => {
    const [x, y] = pointOf(w, m, "bar", [BAR / 2, 0, 0]), [x0, y0] = pointOf(w, m, "right", [TAIL, 0, 0]);
    return [{ k: "Motor", v: `${r0(motor(w))}°`, c: "in" }, { k: "Middle hole, along", v: `${r1((x - x0 + BASE / 2) * 8)} mm`, c: "ink" }, { k: "Middle hole, height change", v: `${(Math.abs(y - y0 - RISE) * 8).toFixed(2)} mm`, c: "out" }];
  },
  anatomy: [
    MOTOR,
    { tag: "left", name: "Driven arm", job: "10 holes from pivot to pin; the 2 below the pivot do nothing. The Beam 2 in front locks it to the motor's axle.", whole: true },
    { tag: "right", name: "Following arm", job: "The same length as the driven arm. It crosses in front of the other arm and turns freely on a smooth pin.", whole: true },
    { tag: "bar", name: "Short bar", job: "4 holes from pin to pin, between the two arms. Its middle hole draws the line.", whole: true },
    { tag: "stand", name: "Spacers", job: "Two yellow beams that bring the following arm's pivot forward, so that the bar has room between the arms.", whole: true },
    FRAME("Keeps the two pivots 8 holes apart, at the same height."),
  ],
  trace: [{ tag: "bar", hole: [BAR / 2, 0, 0.6] }, { tag: "bar", hole: [0, 0, 0.6] }, { tag: "bar", hole: [BAR, 0, 0.6] }],
  uses: {
    examples: [
      ["Walking machines", "Chebyshev built one with four legs. He used a relative of this linkage in which a crank goes right round and a point draws the same kind of path."],
      ["Robot legs", "That path is flat below and arched above. A foot that follows it stays level while it pushes on the ground, then lifts to step forward."],
    ],
    history: "Pafnuty Chebyshev, a Russian mathematician, studied Watt's linkage in the 1850s and went on to design straight-line linkages of his own. His walking machine was shown at the Paris World's Fair of 1878.",
  },
  build: () => {
    const O1: XY = [3, Y0], O2: XY = [O1[0] + BASE, Y0], top = Y0 + RISE, L: XY = [O1[0] + 6, top], R: XY = [O2[0] - 6, top], lean = Math.atan2(RISE, 6);
    return new Build()
      .step("Frame and motor", "Pin the motor behind the black Beam 15 with the two long pins, in the beam's second and sixth holes. Stand the motor on the back edge of the open frame with two black pins, in the second and fourth of the holes that face up, counted from the left. Later, plug it into port A of the hub.").frame(O1[0], 15)
      .step("Driven arm", "Pin the Beam 2 to the front of a Beam 13: its cross hole over the third hole, the black pin through the fourth. Push the axle through both, then through the fourth hole of the black beam into the motor, until its end is level with the Beam 2. The long part of the arm points up and to the right.")
      .driveAxle(O1[0], 2).add("beam2", [...O1, 2], { rot: turn(lean) }).bar(13, at(O1, -TAIL, lean), L, 1, C.azure, "left").pin([...at(O1, 1, lean), 1.5])
      .step("Short bar", "Pin an end hole of the magenta Beam 5 to the front of the arm's top, with a smooth pin. It hangs down for now.")
      .bar(BAR + 1, R, L, 2, C.magenta, "bar").join(L, 1, 2)
      .step("Following arm", "Lay the two yellow Beam 3s on top of each other over the eleventh, twelfth and thirteenth holes of the black beam, and push a long pin through each end. A smooth pin in the middle hole carries the other Beam 13 by its third hole. Lean its long part to the left, across the front of the first arm, and pin its top to the free end of the bar. Turn the driven arm by hand until the bar is level: the programs start from there.")
      .beam(3, [O2[0] - 1, Y0, 1], [0, 0, 0], C.yellow, "stand").beam(3, [O2[0] - 1, Y0, 2], [0, 0, 0], C.yellow).longPin([O2[0] - 1, Y0, 1]).longPin([O2[0] + 1, Y0, 1])
      .bar(13, at(O2, -TAIL, Math.PI - lean), R, 3, C.azure, "right").join(O2, 2, 3).join(R, 2, 3)
      .done("cheby", "Chebyshev's straight line", view(7, 11, 36));
  },
};
export default mechanism;
