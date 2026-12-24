import type { World } from "../../sim/World";
import { PLASTIC as C } from "../../parts/materials";
import { Build, Q, view, Y0, type Model, type XY } from "../build";
import { FRAME, handA, MOTOR, motor, pointOf, r0, r1, run, type Mechanism } from "../mech/kit";
import { orient } from "../orient";

/** The motor's axle, the crank pin's distance from it, and the link's length, in holes. */
const X0 = 2, R = 2, L = 4;
/** The jaw's pivot when the crank and link are in line, and with the handle open (the crank straight up), as built. */
const SHUT = X0 + R + L, OPEN = X0 + Math.sqrt(L * L - R * R);

/** How far the handle's end moves for each bit the jaw moves, from where the pins are now. Without friction, the force grows by the same number. */
function gain(w: World, m: Model) {
  const [px, py] = pointOf(w, m, "handle", [6, 0, 0]), [ex, ey] = pointOf(w, m, "handle", [0, 0, 0]), [jx, jy] = pointOf(w, m, "jaw", [1, 0, 0]);
  // for a turn of 1 radian the pin moves (−(py − Y0), px − X0); what it does along the link, the jaw does too
  const ux = jx - px, uy = jy - py, jaw = Math.abs((-(py - Y0) * ux + (px - X0) * uy) / ux);
  return Math.hypot(ex - X0, ey - Y0) / Math.max(1e-6, jaw);
}
const toLine = (w: World) => { const a = 90 - motor(w); return Math.abs(a) < 0.5 ? "in line" : a > 0 ? `${r0(a)}° to the line` : `${r0(-a)}° past the line`; };

const mechanism: Mechanism = {
  id: "toggle", name: "Toggle clamp", cat: "Lift & slide",
  oneLiner: "Near the straight-line point, a small push presses many times harder.",
  how: [
    "The handle turns a crank, and a link joins the crank to a sliding jaw.",
    "As crank and link come into line, each degree of the handle moves the jaw less, so the same push on the handle presses the jaw harder.",
    "A little past the line the crank rests on a stop. Pushing back on the jaw now only presses it harder onto the stop: the clamp is locked.",
  ],
  formula: "force × = how far the handle's end moves ÷ how far the jaw moves",
  tryThis: "Close the gap to about 5 mm, then look at the force. Bring the gap down to about 1 mm: the force has doubled.",
  note: "The numbers leave out friction, bending and play. Real beams bend and real pins have a little play, so on the table the force stops growing before the line.",
  combines: ["crank", "guide"],
  hand: handA(0, 96, "Motor A (handle)"),
  programs: [
    { title: "Clamp and let go", desc: "Close slowly to 6° past the line, wait two seconds, open again.", code: run(`await motor.run_for_degrees(port.A, 96, 45)\nawait runloop.sleep_ms(2000)\nawait motor.run_for_degrees(port.A, -96, 90)`) },
    { title: "Six equal steps", desc: "15° each time. The first three each move the jaw about 4.5 mm, the last one only 0.8 mm.", code: run(`for step in range(6):\n    await motor.run_for_degrees(port.A, 15, 60)\n    await runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, -90, 90)`) },
  ],
  readouts: (w, m) => {
    const gap = (pointOf(w, m, "anvil", [0, 0, 0])[0] - pointOf(w, m, "jaw", [8, 0, 0])[0] - 1) * 8, f = gain(w, m);
    return [{ k: "Handle", v: toLine(w), c: "in" }, { k: "Gap", v: `${r1(Math.max(0, gap))} mm`, c: "ink" }, { k: "Force ×", v: f > 99 ? "99+" : r1(f), c: "out" }];
  },
  anatomy: [
    MOTOR,
    { tag: "handle", name: "Handle and crank", job: "One bent beam. Its short end is the crank, two holes long; its long end is the handle.", whole: true },
    { tag: "link", name: "Link", job: "Joins the crank to the jaw.", whole: true },
    { tag: "jaw", name: "Jaw", job: "Slides along the middle row, up to the anvil.", whole: true },
    { tag: "anvil", name: "Anvil", job: "Stays still. What you clamp goes between it and the jaw.", whole: true },
    { tag: "stop", name: "Stop", job: "A long pin that sticks out under the crank and catches it about 6° past the line.", whole: true },
    FRAME(),
  ],
  uses: {
    examples: [["Workshop toggle clamps", "Push the handle past the line and the clamp stays shut with nobody holding it."], ["Locking pliers", "A toggle in the handles locks the jaws on a bolt."], ["Stone crushers", "A jaw crusher uses a toggle to squeeze rock until it breaks."]],
    history: "The American inventor Eli Whitney Blake patented a stone crusher worked by a toggle in 1858.",
  },
  build: () => {
    const y = Y0, P: XY = [X0, y + R];
    const b = new Build()
      .step("Motor on its foot", "Stand the large motor on the open frame with two black pins. Push two long pins into its face, either side of the rotor, and slip a T-beam onto the right one by the middle hole of its three, its stem pointing right. It ends up behind the board, so it has to go on first.")
      .foot(X0 + 5);
    for (const x of [X0 - 2, X0 + 2]) b.pin([x, 1, -3], "y");
    b.motor(X0).add("tbeam", [X0 + 2, y, -1])
      .step("Board", "Push the middle beam onto the two long pins. Pin the beams above and below it to the T-beam, two holes further right, and pin a second T-beam across the back at the other end. Now the three hold together as one board. The pin in the lower beam's third hole is a long one, and one hole of it sticks out in front: that is the stop.")
      .beam(15, [0, y, 0], [0, 0, 0], C.black, "frame");
    for (const s of [-1, 1]) b.beam(15, [X0, y + s, 0]);
    b.add("longPin", [X0 + 2, y - 1, 0], {}, "stop").pin([X0 + 2, y + 1, -0.5]).pin([X0 + 3, y, -0.5])
      .add("tbeam", [14, y, -1], { rot: [0, Math.PI, 0] }).pin([14, y - 1, -0.5]).pin([14, y, -0.5]).pin([14, y + 1, -0.5]).pin([13, y, -0.5])
      // the bent beam's short leg points up, its cross hole on the motor's axle; the long leg leans back to the left
      .step("Handle", "Push the axle through the board into the motor, with the crank straight up. The bent beam locks onto it by the cross hole at its short end.")
      .driveAxle(X0, 1).add("bent", [X0 - 4.8, y + 5.6, 1], { rot: orient([0.8, -0.6, 0], [-0.6, -0.8, 0]), args: { kind: "7-3" } }, "handle")
      .step("Link and jaw", "The link swings on a smooth pin at each end: one in the corner of the bent beam, one in the jaw's second hole. The jaw lies flat on the middle row.")
      .bar(5, P, [OPEN, y], 2, C.white, "link").join(P, 1, 2)
      .beam(9, [OPEN - 1, y, 1], [0, 0, 0], C.azure, "jaw").join([OPEN, y], 1, 2)
      .step("Track", "Two short beams cross in front of the jaw, each on two long pins with a spacer above and below the jaw. Now it can only go left and right.").keepers([10, 12], y)
      .step("Anvil", "Pin the last beam upright across the end of the board. Turn the handle down: the jaw meets it when crank and link are in line, and a little further the crank rests on the stop. Fold a strip of paper until the jaw grips it, then tug.")
      .beam(3, [SHUT + 8, y - 1, 1], [0, 0, Q], C.magenta, "anvil").pin([SHUT + 8, y - 1, 0.5]).pin([SHUT + 8, y + 1, 0.5]);
    return b.done("toggle", "Toggle clamp", view(7, 8.5, 28));
  },
};
export default mechanism;
