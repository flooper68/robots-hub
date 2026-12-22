import { PLASTIC as C } from "../../parts/materials";
import { Build, meet, view, Y0, type Model, type XY } from "../build";
import { deg, FRAME, handA, MOTOR, pointOf, r1, run, type Mechanism } from "../mech/kit";
import type { World } from "../../sim/World";

const cross = (a: number[], b: number[]) => a[0] * b[1] - a[1] * b[0];
/** The three moving bars as they stand now: from each pivot to its pin, and along the link. */
const bars = (w: World, m: Model) => {
  const from = (tag: string, a: number, b: number) => { const p = pointOf(w, m, tag, [a, 0, 0]), q = pointOf(w, m, tag, [b, 0, 0]); return [q[0] - p[0], q[1] - p[1]]; };
  return { one: from("c1Arm", 0, 4), link: from("link", 0, 4), two: from("c2", 0, 4) };
};
/** Clockwise from straight up, 0 to 359°. */
const clock = (v: number[]) => Math.round(deg(Math.atan2(v[0], v[1])) + 360) % 360;

const mechanism: Mechanism = {
  id: "dcrank", name: "Double crank", cat: "Linkages",
  oneLiner: "When the frame is the shortest bar, both side bars go all the way round.",
  how: [
    "Four bars in a loop: two cranks and a link, each 4 holes from pin to pin, and a frame of 2. The frame bar is the gap between the two pivots.",
    "Both cranks make one turn in the same time, but the second hurries through one part of it and dawdles through the rest.",
    "Nothing may stand in the way of a full turn. So the first crank turns on the back beam, the second on the front beam, and the link passes between them.",
  ],
  formula: "frame shortest, and shortest + longest ≤ the other two: 2 + 4 ≤ 4 + 4",
  tryThis: "Turn crank 1 slowly and watch the speed of crank 2. It is about twice as fast as crank 1 near 90°, and about half as fast near 200°.",
  combines: ["fourbar", "drocker"],
  hand: handA(),
  programs: [
    { title: "Four equal steps", desc: "The motor makes four quarter turns of the same size. Crank 2 makes four steps of different sizes.", code: run(`for step in range(4):\n    await motor.run_for_degrees(port.A, 90, 90)\n    await runloop.sleep_ms(800)`) },
    { title: "Keep it going", desc: "Three turns at a steady speed. Crank 2 speeds up and slows down once in each.", code: run(`await motor.run_for_degrees(port.A, 1080, 180)`) },
  ],
  readouts: (w, m) => {
    const { one, link, two } = bars(w, m), a = clock(one), b = clock(two);
    // the link can't stretch: both its ends move equally fast along it, and that fixes the ratio of the speeds
    return [
      { k: "Crank 1", v: `${a}°`, c: "in" }, { k: "Crank 2", v: `${b}°`, c: "out" },
      { k: "Crank 2 ahead by", v: `${(b - a + 360) % 360}°`, c: "ink" },
      { k: "Speed of crank 2", v: `${r1(cross(one, link) / cross(two, link))} × crank 1`, c: "out" },
    ];
  },
  anatomy: [
    MOTOR, { tag: "c1Arm", name: "Crank 1", job: "Turns with the motor. 4 holes from its axle to the link's pin.", whole: true },
    { tag: "link", name: "Link", job: "Joins the ends of the two cranks, 4 holes apart.", whole: true },
    { tag: "c2", name: "Crank 2", job: "Also 4 holes. It turns on a smooth pin in the front beam, 2 holes to the right of the motor's axle.", whole: true },
    { tag: "front", name: "Front beam", job: "Part of the frame. It holds crank 2 from the front, so there is no axle in the link's way.", whole: true },
    FRAME("The back beam and the front beam, joined by an axle at each end. Together they are the fourth bar."),
  ],
  uses: {
    examples: [
      ["Metal-cutting machines", "A drag link, another name for the double crank, can drive the cutting tool. It pushes slowly through the metal and comes back quickly, so less time is wasted."],
      ["Paddle steamers", "In a feathering paddle wheel the rods turn about a point a little to one side of the wheel's own axle. That small gap is the short frame bar, and it keeps each paddle nearly upright while it is in the water."],
    ],
    history: "Elijah Galloway patented a feathering paddle wheel in 1829. The rule in the formula is named after the German engineer Franz Grashof.",
  },
  build: () => {
    const x = 6, O2: XY = [x + 2, Y0], b = new Build().frame(x, 15);
    b.step("Crank 1", "Push the axle through the beam into the motor. The short beam locks onto it by its cross hole. Push a black pin into its round hole and press the long arm onto the pin and the end of the axle: the arm now turns with the motor.");
    b.driveAxle(x, 2);
    const A = b.crank(x, 4, Math.PI / 2, 1, "c1"), B = meet(A, 4, O2, 4, 1);
    b.step("Link and crank 2", "Two more beams of the same length, each on a smooth pin, one in front of the other. They dangle for now.")
      .bar(5, A, B, 3, C.yellow, "link").join(A, 2, 3).bar(5, O2, B, 4, C.magenta, "c2").join(B, 3, 4);
    b.step("Two posts", "Push a long axle through each end hole of the back beam. Slide a bush up tight against the beam on both sides, so the axle can't move.");
    for (const px of [0, 14]) b.axle(8, [px, Y0, 2.5]).bush([px, Y0, -1]).bush([px, Y0, 1]);
    b.step("Front beam", "Put another bush on each post, leaving a gap of 2 holes behind it. Push a smooth pin into the free end of crank 2, then slide the front beam onto the posts and that pin. Two more bushes lock it, level with the ends of the posts. Turn crank 1 by hand: both cranks go right round.");
    for (const px of [0, 14]) b.bush([px, Y0, 4]);
    b.beam(15, [0, Y0, 5], [0, 0, 0], C.black, "front").join(O2, 4, 5);
    for (const px of [0, 14]) b.bush([px, Y0, 6]);
    return b.done("dcrank", "Double crank", view(7, 8, 30));
  },
};
export default mechanism;
