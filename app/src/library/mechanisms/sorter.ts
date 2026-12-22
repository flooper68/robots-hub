import { PLASTIC as C } from "../../parts/materials";
import { Build } from "../build";
import { handA, MOTOR, motor, pointAt, r0, r1, run, type Mechanism } from "../mech/kit";
import { orient } from "../orient";

/** The motor's axle is this high, over the gap between the two bins. The flap's rails are level with it. */
const Y = 3.5, BALL = 19 / 16;
/** The ball sinks a little between the two rails: their inner edges are 0.55 of a hole from the middle. */
const REST = Y + 0.45 + Math.sqrt(BALL ** 2 - 0.55 ** 2);
/** Tip the flap, give the ball time to roll into its bin, and come back level. */
const send = (deg: number) => run(`await motor.run_for_degrees(port.A, ${deg}, 200)\nawait runloop.sleep_ms(1500)\nawait motor.run_for_degrees(port.A, ${-deg}, 100)`);

const mechanism: Mechanism = {
  id: "sorter", name: "Ball sorter", cat: "Robot tools", engine: "dynamic",
  oneLiner: "A ball rests on a flap. Tip the flap, and the ball rolls into the bin on that side.",
  how: [
    "The flap is two rails on the motor's axle. The ball lies in the groove between them, held in place by a small black spacer on each side.",
    "Tip the flap a little and the ball leans on the lower spacer. Tip it further, and the middle of the ball gets past the middle of the spacer: it rolls over it and down the rails.",
    "The motor only chooses the side. Gravity moves the ball.",
  ],
  formula: "sin(tip) = 5.2 mm ÷ 13.1 mm, so it rolls at about 23°",
  tryThis: "Tip the flap slowly by hand and watch the last number shrink to nothing: that is where the ball goes, a little past 20°. Then start again and tip it to 15° with a jerk. The ball gets a run-up, and can roll over the spacer sooner.",
  note: "The 13.1 mm is from the middle of the ball to the middle of the spacer it leans on, and the 5.2 mm is that same line measured along the rails. The edges of real beams are a little rounded and a table is never quite level, so a real ball may go a few degrees sooner.",
  combines: ["flap"],
  hand: handA(-35, 35, "Motor A (flap)"),
  programs: [
    { title: "Send it left", desc: "Tip 35° to the left, wait for the ball, and come back level for the next one.", code: send(-35) },
    { title: "Send it right", desc: "The same to the right. Only the signs have changed.", code: send(35) },
    { title: "Not far enough", desc: "Two slow tips of 15°, one to each side: the ball leans on a spacer and stays. Then 35° to the left, and it goes.", code: run(`for side in [15, -15]:\n    await motor.run_for_degrees(port.A, side, 30)\n    await runloop.sleep_ms(1000)\n    await motor.run_for_degrees(port.A, -side, 30)\n    await runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, -35, 200)\nawait runloop.sleep_ms(1500)\nawait motor.run_for_degrees(port.A, 35, 100)`) },
  ],
  readouts: (w, m) => {
    const b = pointAt(w, m, "ball", [0, 0, 0]), a = motor(w), on = b.y > 3;
    const left = (pointAt(w, m, "spacerR", [0, 0, 0]).x - b.x) * 8, right = (b.x - pointAt(w, m, "spacerL", [0, 0, 0]).x) * 8, short = Math.min(left, right);
    return [
      { k: "Flap", v: Math.abs(a) < 0.5 ? "level" : `${r0(Math.abs(a))}° to the ${a < 0 ? "left" : "right"}`, c: "in" },
      { k: "Ball", v: on ? "on the flap" : b.x < 0 ? "in the left bin" : "in the right bin", c: "out" },
      { k: "Before the middle of the spacer", v: on && short > 0 ? `${r1(short)} mm` : "past it", c: "ink" },
    ];
  },
  anatomy: [
    { ...MOTOR, job: "Lies on its side across both bins. Its rotor turns the axle, and the flap with it." },
    { tag: "flap", name: "Flap", job: "Two Beam 9s, one hole apart. The Beam 2 behind them locks them to the axle.", whole: true },
    { tag: "spacerR", name: "Spacer", job: "A Beam 1 on each side of the ball, 8 mm from the axle. It holds the ball until the flap is steep enough." },
    { tag: "ball", name: "Ball", job: "Loose. It is 19 mm across, too wide to fall between the rails." },
    { tag: "bin", name: "Bin", job: "One of two frames lying on the table. Its rim stops the ball." },
  ],
  trace: [{ tag: "ball", hole: [0, 0, 0] }],
  uses: {
    examples: [
      ["Parcel centres", "In a tilt-tray sorter each parcel rides on a tray of its own. At the right chute the tray tips sideways and the parcel slides off."],
      ["Rain gauges", "Rain runs into a small seesaw with a bucket on each side. When one is full it tips, empties and lets the other fill. Counting the tips tells how much it has rained."],
      ["Tipper lorries", "Some can tip their load to the left, to the right or out of the back."],
    ],
  },
  build: () => {
    const b = new Build();
    b.step("Two bins", "Lay the two magenta frames side by side on the table, with a gap of one hole between their long sides. Join them at the front with the Beam 3, pinned to the corner of each. The motor will join them at the back.");
    for (const s of [-1, 1]) b.add("frame", [4 * s, 0.5, 1], { rot: orient([0, 0, 1], [1, 0, 0]), args: { l: 11, w: 7 } }, s < 0 ? "binL" : "bin");
    b.beam(3, [-1, 1.5, 6], orient([1, 0, 0], [0, 0, -1]), C.yellow).pin([-1, 1, 6], "y").pin([1, 1, 6], "y");
    b.step("Motor", "Push two pins into the back of each frame: into the last two holes of the left bin's outer side, and of the right bin's inner side. Lay the large motor on its narrow side on top of them, its rotor facing you and right over the gap. Press it down onto all four. Later, plug it into port A of the hub.")
      .add("motorL", [0, Y, -1.5], { args: { port: "A" } }, "motor");
    for (const x of [-7, 1]) for (const z of [-4, -2]) b.pin([x, 1, z], "y");
    b.step("Axle and back rail", "Push the axle into the rotor until 4 holes of it stick out. Slide the Beam 2 on by its cross hole, up against the rotor, and pin it to the hole right of the middle of one Beam 9. That beam's middle hole goes on the axle. It can now only turn with the motor. Turn the rotor until the beam is level.")
      .axle(7, [0, Y, 0]).add("beam2", [0, Y, 0]).beam(9, [-4, Y, 1], [0, 0, 0], C.black, "flap").pin([1, Y, 0.5]);
    b.step("Spacers and front rail", "Put a black pin into the second Beam 9, in the hole right of its middle, and a Beam 1 on the pin. Slide this rail onto the axle, with the Beam 1 on the inside. Put the other Beam 1 between the rails, left of the axle, and push the long pin through all three from the front. The two rails now move as one.")
      .beam(1, [-1, Y, 2], [0, 0, 0], C.black, "spacerL").beam(1, [1, Y, 2], [0, 0, 0], C.black, "spacerR").beam(9, [-4, Y, 3], [0, 0, 0], C.black).longPin([-1, Y, 2]).pin([1, Y, 2.5]);
    b.step("Ball", "Lay the ball on the rails, between the two spacers. Tip the flap a little with your finger: the ball rolls 3 mm and stops. Tip it further and it drops into the bin. Take it out before you send the next one, so that the flap doesn't come down on it.")
      .add("ball", [0, REST + 0.01, 2], {}, "ball");
    return b.done("sorter", "Ball sorter", { pos: [8, 13, 23], target: [0, 2.6, 1] });
  },
};
export default mechanism;
