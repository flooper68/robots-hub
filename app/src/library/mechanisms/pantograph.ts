import { PLASTIC as C } from "../../parts/materials";
import { Build, meet, view, Y0, type XY } from "../build";
import { orient } from "../orient";
import { FRAME, handA, keepTurning, MOTOR, pointOf, r0, run, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "pantograph", name: "Pantograph", cat: "Linkages",
  oneLiner: "Copies a drawing, twice as big.",
  how: ["Two long arms and two short bars are pinned into a parallelogram. The end of one arm turns on a fixed pivot.", "The pivot, the tracer and the pen always lie on one straight line.", "The pen is always twice as far from the pivot as the tracer, so everything it draws is twice as big."],
  formula: "pen from pivot = 2 × tracer from pivot",
  tryThis: "On the table, pull out the tracer pin, turn the crank down out of the way, and push the pin back through the two short bars only. Now lead it by hand, in a small square or a letter: the pen follows the same shape, twice as big.",
  note: "The sets have no pen: a pin with a bush marks where it would be, and the app draws the lines.",
  combines: ["parallel", "crank"],
  hand: handA(),
  programs: [
    { title: "Draw one circle", desc: "One turn of the crank. The tracer draws a circle 32 mm across, the pen one 64 mm across.", code: run(`await motor.run_for_degrees(port.A, 360, 90)`) },
    { title: "Quarter turns", desc: "Four stops of 3 seconds. At each one the pivot, the tracer and the pen are in line: check it with a ruler.", code: run(`for stop in range(4):\n    await motor.run_for_degrees(port.A, 90, 90)\n    await runloop.sleep_ms(3000)`) },
    keepTurning(6000, 180),
  ],
  readouts: (w, m) => {
    const o = pointOf(w, m, "long", [0, 0, 0]), from = (p: number[]) => Math.hypot(p[0] - o[0], p[1] - o[1]) * 8, t = from(pointOf(w, m, "crank", [0, 1, 0])), p = from(pointOf(w, m, "pen", [8, 0, 0]));
    return [{ k: "Pivot to tracer", v: `${r0(t)} mm`, c: "in" }, { k: "Pivot to pen", v: `${r0(p)} mm`, c: "out" }, { k: "Scale", v: `× ${(p / t).toFixed(2)}`, c: "ink" }];
  },
  anatomy: [
    MOTOR, { tag: "crank", name: "Crank", job: "Leads the tracer round a circle. The tracer pin is 2 holes, 16 mm, from the axle.", whole: true },
    { tag: "long", name: "Long arm", job: "Turns on the fixed pivot, a smooth pin in the frame.", whole: true },
    { tag: "pen", name: "Pen arm", job: "As long as the long arm. Its free end carries the pen.", whole: true },
    { tag: "short", name: "Short bar to the long arm", job: "Joins the tracer to the middle of the long arm. It stays parallel to the pen arm.", whole: true },
    { tag: "short2", name: "Short bar to the pen arm", job: "Joins the tracer to the middle of the pen arm. It stays parallel to the long arm.", whole: true },
    { tag: "tip", name: "Pen", job: "The bush at the end of the pen arm: where a pen would be.", whole: true },
    FRAME("The beam holds the fixed pivot and the motor. Everything else moves."),
  ],
  trace: [{ tag: "crank", hole: [0, 1, -2.6] }, { tag: "pen", hole: [8, 0, 1.6] }],
  uses: {
    examples: [["Copying drawings", "Trace a map or a picture with one point, and a pen at the other draws it bigger. Swap the pen and the tracer and the copy is smaller."], ["Engraving machines", "Somebody traces a large letter, and the cutter makes a small one in a key, a trophy or a nameplate."], ["Electric trains", "The folding arm on the roof that presses against the wire is called a pantograph, because the early diamond-shaped ones looked like this linkage."]],
    history: "Christoph Scheiner, a German priest and astronomer, invented the pantograph around 1603 and explained it in a book in 1631.",
  },
  build: () => {
    // layers: the crank and the long arm 1, the short bar and the pen arm 2, the other short bar 3
    const S: XY = [6, Y0], O: XY = [1, Y0], T: XY = [6, Y0 + 2];
    const A = meet(O, 4, T, 4, 1), far = (p: XY, q: XY): XY => [2 * q[0] - p[0], 2 * q[1] - p[1]];
    const top = far(O, A), pen = far(O, T), D: XY = [(top[0] + pen[0]) / 2, (top[1] + pen[1]) / 2];
    return new Build().frame(6, 13)
      .step("Crank", "Push the axle through the beam into the motor, leaving 1 hole (8 mm) out in front. The long leg of the L-beam ends in a cross hole: press that onto the axle, with the short leg at the top. Now the L turns with the motor.")
      .driveAxle(S[0], 1).add("lbeam", [S[0], S[1] + 3, 1], { rot: orient([1, 0, 0], [0, -1, 0]), args: { a: 2, b: 4, color: C.yellow } }, "crank")
      .step("Long arm", "Put a smooth pin into the frame beam, second hole from the left, and press the end of a Beam 9 onto it. This is the fixed pivot: the arm must swing freely on it.")
      .bar(9, O, top, 1, C.black, "long").join(O, 0, 1)
      .step("Pen arm", "Pin the second Beam 9 to the front of the long arm, at its other end, with a smooth pin. Push the axle-pin into its free end and the bush onto it: that is the pen.")
      .bar(9, top, pen, 2, C.black, "pen").join(top, 1, 2).add("axlePin", [pen[0], pen[1], 2.5]).add("bush", [pen[0], pen[1], 3], {}, "tip")
      .step("Two short bars", "Pin one Beam 5 to the middle hole of the long arm, and the other to the middle hole of the pen arm, both with smooth pins and both in front. Half of each arm and the two short bars will be the sides of a parallelogram.")
      .bar(5, A, T, 2, C.magenta, "short").join(A, 1, 2).bar(5, D, T, 3, C.magenta, "short2").join(D, 2, 3)
      .step("Tracer", "Bring the free ends of the short bars together in front of the crank. Push the smooth long pin through both and into the crank, in the hole two away from the axle. The parallelogram is closed: each side is 4 holes from pin to pin. Turn the crank by hand: the pen goes round a circle twice as big as the tracer's.")
      .join(T, 1, 3)
      .done("pantograph", "Pantograph", view(7, 9, 34));
  },
};
export default mechanism;
