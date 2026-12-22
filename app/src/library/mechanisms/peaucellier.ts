import type { World } from "../../sim/World";
import { PLASTIC as C } from "../../parts/materials";
import { Build, meet, Q as QUARTER, turn, view, Y0, type Model, type XY } from "../build";
import { FRAME, handA, MOTOR, motor, pointOf, r0, r1, run, type Mechanism } from "../mech/kit";

/** In holes: the long arms, the diamond's sides, and the crank, which is also how far the motor's axle is from the pivot O. */
const ARM = 8, SIDE = 4, CRANK = 3;
/** The fixed pivot O, the motor's axle M, the crank pin P and the diamond's far corner Q, as built: all in one line. */
const O: XY = [1, Y0], M: XY = [O[0] + CRANK, Y0], P: XY = [M[0] + CRANK, Y0], Q: XY = [O[0] + (ARM * ARM - SIDE * SIDE) / (2 * CRANK), Y0];
/** The diamond's upper and lower corners. */
const A = meet(O, ARM, P, SIDE, 1), B = meet(O, ARM, P, SIDE, -1);

const pinQ = (w: World, m: Model) => pointOf(w, m, "aq", [SIDE, 0, 0]);
const fromO = (w: World, m: Model, p: number[]) => { const o = pointOf(w, m, "oa", [0, 0, 0]); return Math.hypot(p[0] - o[0], p[1] - o[1]); };
const signed = (mm: number) => (Math.abs(mm) < 0.05 ? "0.0" : `${mm > 0 ? "+" : "−"}${r1(Math.abs(mm))}`);

const mechanism: Mechanism = {
  id: "peaucellier", name: "Peaucellier's linkage", cat: "Linkages",
  oneLiner: "Bars and pins that turn part of a circle into an exactly straight line.",
  how: [
    "Two long arms swing on a fixed pivot, O. They hold two corners of a diamond made of four equal bars.",
    "The diamond's other two corners, P and Q, always stay in line with O. When P comes closer to O, Q moves away, so that OP × OQ stays the same.",
    "The crank moves P on a circle that goes through O. For such a circle, the rule puts Q on a straight line.",
  ],
  formula: "OP × OQ = arm² − side² = 8² − 4² = 48 (in holes)",
  tryThis: "Hold a ruler upright in front of the far pin, Q, and turn the crank by hand. The pin follows the ruler's edge all the way up and down.",
  note: "On the table every pin has a little play, so Q can wander slightly. The bars add no error of their own: with perfect pins the line would be perfectly straight.",
  combines: ["watt", "cheby"],
  hand: handA(-75, 75, "Motor A (minus is up)"),
  programs: [
    { title: "Draw the line", desc: "Down, all the way up, and back to the middle. Q draws a line 98 mm long while P draws its arc.", code: run(`await motor.run_for_degrees(port.A, 75, 40)\nawait motor.run_for_degrees(port.A, -150, 40)\nawait motor.run_for_degrees(port.A, 75, 40)`) },
    { title: "Equal turns, growing steps", desc: "Three turns of 25° lift Q by 14, 16 and 19 mm. The line is straight, but the speed along it isn't even.", code: run(`for step in range(3):\n    await motor.run_for_degrees(port.A, -25, 40)\n    await runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, 75, 40)`) },
  ],
  readouts: (w, m) => {
    const q = pinQ(w, m), op = fromO(w, m, pointOf(w, m, "crank", [0, 0, 0])), oq = fromO(w, m, q);
    return [{ k: "Crank", v: `${r0(motor(w))}°`, c: "in" }, { k: "Q up or down", v: `${signed((q[1] - Q[1]) * 8)} mm`, c: "out" }, { k: "Q sideways", v: `${signed((q[0] - Q[0]) * 8)} mm`, c: "out" }, { k: "OP × OQ", v: `${r1(op)} × ${r1(oq)} = ${r0(op * oq)}`, c: "ink" }];
  },
  anatomy: [
    MOTOR,
    { tag: "crank", name: "Crank", job: "An L-beam on the motor's axle. Its corner carries pin P, 3 holes from the axle. The pivot O is 3 holes from the axle too, so P's circle goes through O.", whole: true },
    { tag: "oa", name: "Upper arm", job: "8 holes from pivot to pin. It swings freely on the axle at O.", whole: true },
    { tag: "ob", name: "Lower arm", job: "The same length, on the same axle.", whole: true },
    { tag: "pa", name: "Diamond, near bar", job: "One of the two bars that start at the crank pin P. All four bars of the diamond are 4 holes from pin to pin, which keeps O, P and Q in one line.", whole: true },
    { tag: "aq", name: "Diamond, far bar", job: "One of the two bars that meet at the far corner. It carries Q, the pin that moves in a straight line.", whole: true },
    FRAME("One beam. It holds the motor's axle and the pivot O, 3 holes apart."),
  ],
  trace: [{ tag: "bq", hole: [SIDE, 0, 0.6] }, { tag: "pb", hole: [0, 0, 0.6] }],
  uses: {
    examples: [
      ["Ventilating the Houses of Parliament", "In the 1870s this linkage guided the engines that blew in fresh air. People noticed how quietly they ran."],
      ["Drawing very large circles", "Shift the pivot O a little and Q draws a gentle arc instead: part of a circle far too big for a compass."],
      ["Geometry lessons", "It is a machine for 'inversion', the rule OP × OQ = constant, which turns circles through O into straight lines."],
    ],
    history: "Charles-Nicolas Peaucellier, a French army engineer, announced it in 1864, and Yom Tov Lipman Lipkin found it again on his own around 1871. It was the first flat linkage to draw an exactly straight line; Watt's only comes very close.",
  },
  build: () => new Build()
    .step("Frame and motor", "Push two long pins into the motor's face, either side of the rotor. Slip the Beam 3 onto the left one by its last hole, then press the Beam 7 onto both pins, in front of it. A black pin joins the left ends of the two beams. Stand the motor on the open frame with two black pins.")
    .frame(M[0], 7, 5).beam(3, [0, Y0, -1], [0, 0, 0], C.yellow).pin([0, Y0, -0.5])
    .step("Crank", "Push the axle through the beam into the motor. The L-beam goes onto it by the cross hole at the end of its long leg. Put a smooth long pin through its corner hole, sticking out to the front: this is P. The crank points to the right, level with the beam.")
    .driveAxle(M[0], 1).add("lbeam", [P[0], P[1], 1], { rot: turn(QUARTER), args: { a: 2, b: 4, color: C.yellow } }, "crank").longPin([P[0], P[1], 2])
    .step("Pivot and lower arm", "Push the long axle through the second hole of the beam and the one behind it, and put a bush on its back end. This is O. On the front go a bush, the first arm and another bush. The arm should swing freely and pass in front of the motor's axle.")
    .axle(8, [O[0], O[1], 1.5]).bush([O[0], O[1], -2]).bush([O[0], O[1], 1]).bar(9, O, B, 2, C.black, "ob").bush([O[0], O[1], 3])
    .step("Near half of the diamond", "Put two Beam 5s on the crank pin P. The first one points up. The second goes in front of it, points down, and is pinned to the end of the arm with a smooth long pin that sticks out to the front.")
    .bar(5, P, A, 2, C.magenta, "pa").bar(5, P, B, 3, C.magenta, "pb").longPin([B[0], B[1], 3])
    .step("Upper arm", "Push a smooth long pin through the end of the bar that points up. The third Beam 5 goes onto it, then the second arm, whose other end goes onto the axle at O. A bush in front keeps both arms on.")
    .longPin([A[0], A[1], 3]).bar(5, A, Q, 3, C.magenta, "aq").bar(9, O, A, 4, C.black, "oa").bush([O[0], O[1], 5])
    .step("Close the diamond", "The last Beam 5 goes onto the pin at the end of the lower arm. A smooth pin joins its other end to the third Beam 5. That pin is Q. Turn the crank gently by hand, up and down: everything should move without rubbing.")
    .bar(5, B, Q, 4, C.magenta, "bq").pin([Q[0], Q[1], 3.5])
    .done("peaucellier", "Peaucellier's linkage", view(5, 7.5, 30)),
};
export default mechanism;
