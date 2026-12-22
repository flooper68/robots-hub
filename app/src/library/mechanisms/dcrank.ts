import { PLASTIC as C } from "../../parts/materials";
import { Build, meet, view, Y0, type XY } from "../build";
import { FRAME, handA, keepTurning, MOTOR, motor, mod360, r0, turnOf, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "dcrank", name: "Double crank", cat: "Linkages",
  oneLiner: "When the frame bar is the shortest, both side bars go all the way round.",
  how: ["Frame 2, cranks 3 and 4, link 4: the frame is the shortest bar.", "Both cranks turn right round, but one speeds up and slows down against the other.", "To stop the bars hitting the pivots, the second crank hangs from a beam in front."],
  formula: "frame shortest, and shortest + longest ≤ the other two",
  tryThis: "Run it slowly. When is the second crank ahead of the first?",
  combines: ["fourbar", "drocker"],
  hand: handA(),
  programs: [keepTurning(5000, 180)],
  readouts: (w, m) => { const a = mod360(motor(w)), b = mod360(-turnOf(w, m, "c2")); return [{ k: "Crank 1", v: `${r0(a)}°`, c: "in" }, { k: "Crank 2", v: `${r0(b)}°`, c: "out" }, { k: "Ahead by", v: `${r0(((b - a + 540) % 360) - 180)}°`, c: "ink" }]; },
  anatomy: [MOTOR, { tag: "c1", name: "Driving crank", job: "3 holes, on the motor.", whole: true }, { tag: "link", name: "Link", job: "4 holes.", whole: true }, { tag: "c2", name: "Following crank", job: "4 holes, on a pin from the front beam.", whole: true }, { tag: "front", name: "Front beam", job: "Held to the frame by two long axles: the second crank's pivot.", whole: true }, FRAME()],
  build: () => {
    const b = new Build().frame(4, 15).driveAxle(4, 2);
    const A = b.crank(4, 3, Math.PI / 2, 1, "c1");
    const O2: XY = [6, Y0];
    // the front beam, two layers out past everything else, on axles through the frame's end holes
    b.beam(15, [0, Y0, 5], [0, 0, 0], C.black, "front");
    for (const x of [0, 14]) b.axle(7, [x, Y0, 2.5]);
    const B = meet(A, 4, O2, 4, 1);
    b.bar(5, O2, B, 4, C.magenta, "c2").join(O2, 4, 5);
    b.bar(5, A, B, 3, C.yellow, "link").join(A, 2, 3).join(B, 3, 4);
    return b.done("dcrank", "Double crank", view(6, 9, 30));
  },
};
export default mechanism;
