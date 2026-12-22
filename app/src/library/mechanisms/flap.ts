import type { V3 } from "../../projects/types";
import { PLASTIC as C } from "../../parts/materials";
import { Build, Q } from "../build";
import { handA, MOTOR, motor, pointAt, r0, run, type Mechanism } from "../mech/kit";
import { orient } from "../orient";

/**
 * The board leans back as far as a bent beam bends: a 3-4-5 triangle, 53° from the table. `on` gives a place on it:
 * x across from its middle, k holes up along it from the bend of the bent beams, n layers out from it. The plate is
 * layer 0; the walls and the flap are layers 1 and 2, because one layer is lower than the middle of the ball.
 */
const LEAN = -Math.asin(0.6), DOWN: V3 = [0, -0.8, 0.6], OUT: V3 = [0, 0.6, 0.8];
const on = (x: number, k: number, n: number): V3 => [x, 0.5 + 0.8 * k + 0.6 * n, -0.6 * k + 0.8 * n], flat = (t = 0): V3 => [LEAN, 0, t];
/** The flap's axle is at k = 8, its tip hole 4 further up; the ball is 19 mm across. */
const PIVOT = 8, TIP = 4, BALL = 19 / 16;

const mechanism: Mechanism = {
  id: "flap", name: "Sorting flap", cat: "Robot tools", engine: "dynamic",
  oneLiner: "A flap swings left or right and sends a ball down one of two lanes.",
  how: ["The flap stands right below the end of a chute. Upright, it holds the ball there.", "Swing its tip to the right and it shuts the right lane, so the ball drops into the left one. Swing it left for the right lane.", "The motor never lifts the ball. It only moves the flap; gravity does the rest."],
  formula: "gap beside the tip = 8 mm + 32 mm × sin(angle) = 19 mm at 20°",
  tryThis: "Turn the flap slowly by hand. The ball waits until the gap beside the tip is about as wide as the ball itself, 19 mm. That is close to 20°.",
  note: "Here the board is smooth. The real one is full of holes, so the ball rattles on its way down.",
  combines: ["sorter"],
  hand: handA(-40, 40, "Motor A (flap)"),
  programs: [
    { title: "Left lane", desc: "Tip to the right: the ball drops into the left lane. Then the flap goes back to the middle, ready for the next ball.", code: run(`await motor.run_for_degrees(port.A, 30, 200)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, -30, 200)`) },
    { title: "Right lane", desc: "The same with the tip to the left. Only the sign has changed.", code: run(`await motor.run_for_degrees(port.A, -30, 200)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, 30, 200)`) },
    { title: "Left, right, left", desc: "Works through a list. On the real one, put the ball back into the chute in each pause of 4 seconds. Here it goes down once, and then you see the flap alone.", code: run(`for side in [30, -30, 30]:\n    await motor.run_for_degrees(port.A, side, 200)\n    await runloop.sleep_ms(1000)\n    await motor.run_for_degrees(port.A, -side, 200)\n    await runloop.sleep_ms(4000)`) },
  ],
  readouts: (w, m) => {
    // the tip is half a hole round, and the chute's sides are 1.5 holes from the middle
    const tip = pointAt(w, m, "flap", [TIP, 0, 0]).x, ball = pointAt(w, m, "ball", [0, 0, 0]), waits = ball.y > on(0, PIVOT + TIP, 0)[1];
    return [{ k: "Flap", v: `${r0(motor(w))}°`, c: "in" }, { k: "Gap beside the tip", v: `${r0((Math.abs(tip) + 1) * 8)} mm`, c: "ink" }, { k: "Ball", v: waits ? "in the chute" : ball.x < 0 ? "left lane" : "right lane", c: "out" }];
  },
  anatomy: [
    MOTOR,
    { tag: "flap", name: "Flap", job: "Two Beam 5s, one on the other, locked to the motor's axle at their lower end. Their tip swings under the chute.", whole: true },
    { tag: "chute", name: "Chute", job: "Two blocks on each side with 3 holes, 24 mm, between them. They keep the ball above the tip." },
    { tag: "divider", name: "Divider", job: "Keeps the two lanes apart below the flap." },
    { tag: "walls", name: "Walls", job: "Two frames, one on the other, so that they are higher than the middle of the ball." },
    { tag: "ball", name: "Ball", job: "Loose. It is 19 mm across and goes where gravity and the flap send it." },
    { tag: "plate", name: "Board", job: "Leans back at 53°, held by a bent beam on each side. The ball runs down it quickly, and still lies against it." },
  ],
  trace: [{ tag: "ball", hole: [0, 0, 0] }],
  uses: {
    examples: [["Grain silos", "A flap where a pipe forks sends the falling grain down one leg or the other."], ["Airport baggage halls", "Arms swing out over the belt and steer a suitcase off it, towards its plane."], ["Railway points", "Two tapered rails move sideways together and send a train onto one track or the other."]],
  },
  build: () => {
    const b = new Build();
    const long = (x: number, k: number, n = 1) => b.add("longPin", on(x, k, n), { rot: flat() });
    b.step("Leaning board", "Push black pins into the two front holes of each long side of the azure frame. In each long edge of the yellow plate, put a black pin in the lowest hole and the round end of an axle-pin in the next. Then press a bent beam on from each side: its bend goes on the frame's second pin, the end of its long arm on the axle-pin. The board leans back and doesn't swing.")
      .add("frame", [0, 0.5, -4], { rot: orient([0, 0, 1], [1, 0, 0]), args: { l: 15, w: 11 } }, "foot").add("frame", on(0, 11, 0), { rot: flat(Q), args: { l: 19, w: 11 } }, "plate");
    for (const s of [-1, 1]) {
      b.add("bent", on(6 * s, 5, 0), { rot: orient(DOWN, OUT), args: { kind: "6-4" } });
      b.pin([5.5 * s, 0.5, 0], "x").pin([5.5 * s, 0.5, 2], "x").pin(on(5.5 * s, 3, 0), "x").add("axlePin", on(5.5 * s, 5, 0), { rot: orient(DOWN, s > 0 ? [0, -0.6, -0.8] : OUT) });
    }
    b.step("Walls", "Lay two more azure frames on the board, one on the other, level with its lower edge. Four long pins go through both into the plate, with your hand behind it. One frame alone would be too low: the ball would roll over it.");
    for (const n of [1, 2]) b.add("frame", on(0, 9, n), { rot: flat(Q), args: { l: 15, w: 11 } }, n === 2 ? "walls" : undefined);
    for (const x of [-5, 5]) for (const k of [4, 14]) long(x, k);
    b.step("Chute and divider", "Fill the two top corners with blocks, two deep, each pair on two long pins. The ball should drop easily through the space between them. Put two white Beam 3s, one on the other, up the middle from the bottom wall, also on two long pins.");
    for (const x of [-3, 3]) { for (const n of [1, 2]) b.add("block3", on(x, 14, n), { rot: flat(), args: { color: C.black } }, x > 0 && n === 2 ? "chute" : undefined); for (const k of [13, 15]) long(x, k); }
    for (const n of [1, 2]) b.beam(3, on(0, 3, n), flat(Q), C.white, n === 2 ? "divider" : undefined);
    for (const k of [3, 5]) long(0, k);
    b.step("Motor", "Push four long pins into the rotor side of the large motor: one on each side of the rotor, and two in the next pair of holes. Press it onto the back of the board, rotor end down, with the rotor behind the sixth hole up the middle. Later, plug it into port A of the hub.")
      .add("motorL", on(0, PIVOT, -1.5), { rot: flat(-Q), args: { port: "A" } }, "motor");
    for (const x of [-2, 2]) for (const k of [PIVOT, PIVOT + 4]) long(x, k, -1);
    b.step("Flap", "Put two magenta Beam 5s together with a black pin through their last holes. Pin a Beam 2 on top with a long pin through their second holes, its cross hole over their first ones. Push the axle through all three and the board into the motor, with the flap pointing straight up. It should swing to both sides without touching the blocks.");
    b.add("axle", on(0, PIVOT, 0.5), { rot: flat(), args: { length: 6 } });
    for (const n of [1, 2]) b.beam(5, on(0, PIVOT, n), flat(Q), C.magenta, n === 2 ? "flap" : undefined);
    b.add("beam2", on(0, PIVOT, 3), { rot: flat(Q) });
    long(0, PIVOT + 1, 2); b.add("pin", on(0, PIVOT + TIP, 1.5), { rot: flat() });
    b.step("Ball", "Put the ball into the chute from the front. It rests on the tip of the flap and leans on one side of the chute. Swing the flap and it drops.")
      .add("ball", on(0, PIVOT + TIP + 0.45 + BALL + 0.02, 0.45 + BALL + 0.01), {}, "ball");
    return b.done("flap", "Sorting flap", { pos: [9, 17, 27], target: [0, 7.5, -4] });
  },
};
export default mechanism;
