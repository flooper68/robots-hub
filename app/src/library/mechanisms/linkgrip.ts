import type { V3 } from "../../projects/types";
import type { World } from "../../sim/World";
import { PLASTIC as C } from "../../parts/materials";
import { at, Build, Q, turn, view, Y0, type Model } from "../build";
import { deg, FRAME, handA, MOTOR, motor, pointOf, r0, r1, run, type Mechanism } from "../mech/kit";
import { orient } from "../orient";

// Two 36-tooth gears want their axles 4.5 holes apart. 4 along and 2 up is 4.47: 0.2 mm less, which the play between the
// teeth takes. So the right gear sits 2 holes higher, and the right arm holds its finger 2 holes higher up.
const LOW = Y0 - 2, L = 6;
/** The axles of the two gears, and the board's pivots of the outer arms. */
const G1: [number, number] = [3, LOW], G2: [number, number] = [7, Y0], F1: [number, number] = [0, LOW], F2: [number, number] = [10, LOW];
/** How far the arms lean out as built: a Beam 11 then just fits between the fingers, which sets the start by hand. A tooth of one gear has to meet a gap of the other: that makes 1.87° between the two sides. */
const OPEN = 42, HALF = 1.87 / 2, rad = Math.PI / 180, left = (90 + OPEN - HALF) * rad, right = (90 - OPEN - HALF) * rad;
/** Motor degrees until the fingers touch, and the finger's last hole. */
const SHUT = 56, TOP: V3 = [8, 0, 0];

/** The space between the fingers, in mm, at their feet or at their tips. */
const gap = (w: World, m: Model, p: V3 = TOP) => Math.max(0, (pointOf(w, m, "fingerR", p)[0] - pointOf(w, m, "fingerL", p)[0] - 1) * 8);
/** How far a finger is off upright, in degrees. */
const tilt = (w: World, m: Model, tag: string) => { const a = pointOf(w, m, tag, [0, 0, 0]), b = pointOf(w, m, tag, TOP); return deg(Math.atan2(b[0] - a[0], b[1] - a[1])); };

/** Says so when a program ends with another gap than the page promises, or with a finger that leans. */
const ends = (want: number) => (w: World, m: Model) => {
  const g = gap(w, m), t = Math.max(Math.abs(tilt(w, m, "fingerL")), Math.abs(tilt(w, m, "fingerR")));
  return Math.abs(g - want) > 1 ? `the gap ended at ${r1(g)} mm, not ${want}` : t > 0.5 ? `a finger leans by ${r1(t)}°` : undefined;
};
const MATHS = "from hub import port\nfrom math import asin, degrees, radians, sin\nimport motor, runloop\n\n";

const mechanism: Mechanism = {
  id: "linkgrip", name: "Parallel fingers", cat: "Robot tools",
  oneLiner: "Two fingers close from both sides at once and stay parallel, so they lie flat against the sides of a box.",
  how: [
    "Each finger stands on two arms of the same length. Arms, board and foot make a parallelogram: the arms swing, the finger stays upright.",
    "The motor turns one gear and that turns its twin, equally far the other way. Each gear's axle carries one arm, so both fingers move at once and meet in the middle.",
    "Jaws that swing, like the claw's, touch a box at an edge and can push it out. These touch it with their whole length.",
  ],
  formula: "gap = 24 mm + 2 × 48 mm × sin(how far the arms lean out)",
  tryThis: "Close the fingers slowly and watch their tips. They come together, but they also rise by 12 mm until the arms stand upright: each finger travels along part of a circle without turning.",
  note: "The simulation doesn't work out how hard the fingers press. From what the motor can hold it is about 2 newtons, the weight of a small glass of water. The claw's gears make it stronger; here both gears are the same size, so nothing is gained.",
  combines: ["claw", "parallel", "gear"],
  hand: handA(-SHUT, 0, "Motor A (minus closes)"),
  programs: [
    { title: "Close and open", desc: "56° closes the fingers to less than 1 mm. After a second they open again, to 88 mm.", code: run(`await motor.run_for_degrees(port.A, -${SHUT}, 60)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, ${SHUT}, 60)`), check: ends(88) },
    { title: "Ask for a gap", desc: "Start with a gap of 88 mm: a Beam 11 fits between the fingers. The program works out how far the arms have to lean out for a gap of 60, 40 and 20 mm, and goes there. A minus means they lean in. The fingers are parallel, so the gap is the same from the foot to the tip.", code: run(`motor.reset_relative_position(port.A, 0)\nfor gap in (60, 40, 20):\n    lean = degrees(asin((gap - 24) / 96))\n    # open, the arms lean out by ${OPEN} degrees\n    await motor.run_to_relative_position(port.A, round(lean - ${OPEN}), 60)\n    print("Gap", gap, "mm: the arms lean", round(lean), "degrees")\n    await runloop.sleep_ms(1000)`, MATHS), check: ends(20) },
    { title: "Measure a box", desc: "Start with a gap of 88 mm, as before, and hold a box between the fingers. The motor tries to close too far, so it stops only when the fingers can't go on. Its angle gives the width of the box, wherever between the fingers you hold it. With nothing there it prints about 0.", code: run(`motor.reset_relative_position(port.A, 0)\nawait motor.run_for_degrees(port.A, -80, 60)\nlean = ${OPEN} + motor.relative_position(port.A)\nwidth = 24 + 96 * sin(radians(lean))\nprint("About", max(0, round(width)), "mm wide")\nawait runloop.sleep_ms(2000)\nawait motor.run_to_relative_position(port.A, 0, 60)`, MATHS), check: ends(88) },
  ],
  readouts: (w, m) => [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Gap at the feet and tips", v: `${r0(gap(w, m, [0, 0, 0]))} and ${r0(gap(w, m))} mm`, c: "out" }, { k: "Finger tilt", v: `${r0(tilt(w, m, "fingerL"))}° and ${r0(tilt(w, m, "fingerR"))}°`, c: "ink" }],
  anatomy: [
    MOTOR,
    { tag: "gearR", name: "Motor's gear", job: "36 teeth, on the motor's axle.", whole: true },
    { tag: "gearL", name: "Its twin", job: "36 teeth as well, so it turns exactly as far, the other way.", whole: true },
    { tag: "driveR", name: "Driving arm", job: "A Beam 2 with a cross hole locks it to the gear's axle. There is one on each side, and they do the pushing.", whole: true },
    { tag: "followR", name: "Following arm", job: "The same length, on a smooth pin at each end. It only keeps the finger upright.", whole: true },
    { tag: "footL", name: "Foot", job: "Joins the ends of two arms. Its two pivots are as far apart, and in the same direction, as the two on the board.", whole: true },
    { tag: "fingerL", name: "Finger", job: "Fixed to the foot with two pins, so it stays as upright as the foot does.", whole: true },
    FRAME("Two long beams, joined behind by two L-beams. The gears' axles are 4 holes apart sideways and 2 upwards, which is where two 36-tooth gears mesh."),
  ],
  trace: [{ tag: "fingerL", hole: TOP }, { tag: "fingerR", hole: TOP }],
  uses: {
    examples: [
      ["Robot grippers", "Some industrial robots hold each jaw on two equal bars, like this one, so that the jaws stay parallel as they close. Other grippers also join their two arms with a pair of gears, so that both move together."],
      ["Parallel pliers", "Their jaws stay parallel as they close, so they lie flat on two sides of a nut instead of gripping its corners."],
    ],
    history: "William Bernard patented pliers with jaws that stay parallel in the United States in 1890. They were made in New Haven, Connecticut.",
  },
  build: () => {
    const b = new Build();
    b.step("Motor on its stand", "Put two black pins in a long side of the open frame, in the fourth and sixth of the holes that point up, counted from the left. Stand the motor on them, its rotor at the top and facing forwards, over the frame. Push two long pins into it, either side of the rotor: they will carry everything else.").foot(6);
    for (const x of [5, 9]) b.pin([x, 1, -3], "y");
    b.motor(7);
    // the L-beam 3×5 ends in front of the motor, one hole away from it: it can't be pinned on from behind once the board is in place
    b.step("Board", "Make the board on the table, then hang it on the motor. Lay the L-beam 3×5 down with its long leg pointing right and its short leg up. Pin the lower Beam 11 onto the long leg, holes 2 and 3 of the beam over its corner and the hole beside it, and the upper Beam 11 onto the end of the short leg, by hole 2. On the right, pin the L-beam 2×4 behind the lower beam: corner behind hole 10, short leg behind hole 9, long leg up. Now press the board onto the two long pins, through holes 6 and 10 of the upper beam. The right pin goes through the L-beam as well, and the rotor is behind hole 8.").beam(11, [0, Y0, 0], [0, 0, 0], C.magenta, "frame").beam(11, [0, LOW, 0], [0, 0, 0], C.magenta)
      .add("lbeam", [1, LOW, -1], { rot: orient([0, 1, 0], [1, 0, 0]), args: { a: 3, b: 5, color: C.azure } }).pin([1, LOW, -0.5]).pin([2, LOW, -0.5]).pin([1, Y0, -0.5])
      .add("lbeam", [9, LOW, -1], { rot: orient([-1, 0, 0], [0, 1, 0]), args: { a: 2, b: 4, color: C.yellow } }).pin([9, LOW, -0.5]).pin([8, LOW, -0.5]);
    b.step("Two gears", "Push one axle through hole 8 of the upper beam into the motor. Push the other through hole 4 of the lower beam and the L-beam behind it, which holds it straight, and put the bush on at the back. Slide a gear onto each. Turn the motor by hand: the gears turn opposite ways, equally far.")
      .add("axle", [...G2, 0.5], { rot: turn(right), args: { length: 6 } }).add("gear", [...G2, 1], { rot: turn(right), args: { teeth: 36 } }, "gearR")
      .add("axle", [...G1, 0.5], { rot: turn(left), args: { length: 6 } }).bush([...G1, -2]).add("gear", [...G1, 1], { rot: turn(left), args: { teeth: 36 } }, "gearL");
    b.step("Driving arms", "Pin a Beam 2 to each arm so that its cross hole is over the arm's end hole. Turn the motor until the cross of its axle leans about 42° to the right, and slide one arm on, Beam 2 in front. Slide the other arm onto the left axle as its mirror image. If the two don't match, take the left arm off, pull its gear forward out of the teeth, turn it by a tooth or more and push it back: each tooth is 10°. About 2° of difference is left: a tooth of one gear has to meet a gap of the other.");
    for (const [g, a, tag] of [[G1, left, "driveL"], [G2, right, "driveR"]] as const) b.beam(7, [...g, 2], turn(a), C.azure, tag).add("beam2", [...g, 3], { rot: turn(a) }).pin([...at(g, 1, a), 2.5]);
    b.step("Following arms", "Put a Beam 1 on a long smooth pin between each arm and the board: it fills the space the gears take up. These arms go into the two end holes of the lower beam and swing freely for now.");
    for (const [f, a, tag] of [[F1, left, "followL"], [F2, right, "followR"]] as const) b.beam(1, [...f, 1]).beam(7, [...f, 2], turn(a), C.azure, tag).longPin([...f, 1]);
    b.step("Feet", "Lay an L-beam 3×5 across each pair of arms, short leg up, long leg pointing outwards. A smooth pin joins the fourth hole of the long leg, the corner counted as the first, to the following arm. The driving arm goes to the corner on the left and to the top of the short leg on the right, because the right gear sits 2 holes higher. Swing the arms: both feet stay level.");
    const tl = at(G1, L, left), tr = at(G2, L, right), cr: [number, number] = [tr[0], tr[1] - 2];
    b.add("lbeam", [...tl, 3], { rot: turn(Q), args: { a: 3, b: 5, color: C.white } }, "footL").pin([...tl, 2.5]).pin([...at(F1, L, left), 2.5])
      .add("lbeam", [...cr, 3], { rot: orient([0, 1, 0], [1, 0, 0]), args: { a: 3, b: 5, color: C.white } }, "footR").pin([...tr, 2.5]).pin([...at(F2, L, right), 2.5]);
    b.step("Fingers", "Pin a Beam 9 upright in front of each short leg, its lowest hole over the corner. Use the two holes the arm's pin has left free. Close the fingers by hand: they meet along their whole length. Then open them until another Beam 11 just fits across between them. That is 88 mm, where the programs start.")
      .beam(9, [...tl, 4], turn(Q), C.black, "fingerL").pin([tl[0], tl[1] + 1, 3.5]).pin([tl[0], tl[1] + 2, 3.5])
      .beam(9, [...cr, 4], turn(Q), C.black, "fingerR").pin([...cr, 3.5]).pin([cr[0], cr[1] + 1, 3.5]);
    return b.done("linkgrip", "Parallel fingers", view(5, 9.3, 41));
  },
};
export default mechanism;
