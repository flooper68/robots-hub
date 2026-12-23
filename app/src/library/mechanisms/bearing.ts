import { PLASTIC as C } from "../../parts/materials";
import type { World } from "../../sim/World";
import { Build, Q, type Model } from "../build";
import { handA, mod360, motor, MOTOR, pointAt, r0, run, type Mechanism } from "../mech/kit";
import { orient } from "../orient";

/** The axle runs along x at this height and depth. The bearing beams stand at x = ±SIDE. */
const Y = 4.5, Z = 2, SIDE = 3;
/** Which way a part points round the axle now, from one of its holes to another, in degrees the way the motor counts. 0 is straight up. */
const points = (w: World, m: Model, tag: string, from: [number, number, number], to: [number, number, number]) => {
  const a = pointAt(w, m, tag, from), b = pointAt(w, m, tag, to);
  return (Math.atan2(a.z - b.z, b.y - a.y) * 180) / Math.PI;
};
/** An angle brought to −180 … 180. */
const near = (a: number) => mod360(a + 180) - 180;
/** The arm's angle, counted on past a full turn like the motor's: where it points, in the turn the motor is in. */
const arm = (w: World, m: Model) => motor(w) + near(points(w, m, "arm", [0, 3, 0], [0, 0, 0]) - motor(w));
/** How far the short beam is from hanging straight down. */
const loose = (w: World, m: Model) => near(points(w, m, "loose", [0, 0, 0], [2, 0, 0]) - 180);
const goal = (want: number) => (w: World, m: Model) =>
  Math.abs(arm(w, m) - want) > 3 ? `the arm is at ${r0(arm(w, m))}°, not ${want}°` : Math.abs(loose(w, m)) > 6 ? `the short beam is ${r0(loose(w, m))}° from hanging straight down` : undefined;

const mechanism: Mechanism = {
  id: "bearing", name: "Axle and bearing", cat: "Turn & time", engine: "dynamic",
  oneLiner: "Round holes let an axle turn. Cross holes make a part turn with it.",
  how: [
    "The axle turns in a round hole of each upright beam. Those two holes are its bearings. They are 48 mm apart, so the axle stays straight.",
    "The arm and the motor have cross holes. The axle is a cross too, so they can only turn together. The short beam between the bearings has a round hole, and stays hanging while the axle turns inside it.",
    "Nothing in a round hole stops an axle from sliding along. The two bushes do: each sits against the outside of a bearing.",
  ],
  formula: "round hole = turns · cross hole = locked · a stop at each end = stays in",
  tryThis: "On the real one, take the arm off and hang another Beam 3 on the end of the axle in its place. Start the motor: the axle turns, but the beam stays hanging, because all its holes are round. It may creep off the end, since no bush holds it there. Put the arm back: that goes round.",
  note: "On screen the short beam hangs perfectly still. On the real one the turning axle rubs in its hole and drags it a little to one side, and it can wander along the axle.",
  combines: ["joint", "wheel"],
  hand: handA(-720, 720),
  programs: [
    { title: "Three turns", desc: "The arm goes round three times with the axle. The short beam is on the same axle and stays hanging.", code: run(`await motor.run_for_degrees(port.A, 1080, 360)`), check: goal(1080) },
    { title: "Quarter turns", desc: "Three quarter turns with a rest after each. The arm stops at 90°, 180° and 270° with the axle, and the short beam hangs down every time.", code: run(`for q in range(3):\n    await motor.run_for_degrees(port.A, 90, 180)\n    await runloop.sleep_ms(700)`), check: goal(270) },
    { title: "To and fro", desc: "Half a turn one way and half a turn back, three times. A cross hole locks both ways, so the arm comes back to where it began.", code: run(`for k in range(3):\n    await motor.run_for_degrees(port.A, 180, 500)\n    await motor.run_for_degrees(port.A, -180, 500)`), check: goal(0) },
  ],
  readouts: (w, m) => [
    { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" },
    { k: "Arm, cross hole", v: `${r0(arm(w, m))}°`, c: "out" },
    { k: "Short beam, round hole", v: `${r0(Math.abs(loose(w, m)))}°`, c: "ink" },
  ],
  anatomy: [
    MOTOR,
    { tag: "axle", name: "Axle", job: "12 holes long. Its cross shape fits cross holes tightly and turns freely in round ones." },
    { tag: "left", name: "Left bearing", job: "The axle turns in its top hole. Two long pins lock the beam between the two frames." },
    { tag: "right", name: "Right bearing", job: "The second round hole, 48 mm from the first. Together they hold the axle in line." },
    { tag: "stopL", name: "Left bush", job: "A stop: the axle can't slide to the right." },
    { tag: "stopR", name: "Right bush", job: "A stop: the axle can't slide to the left." },
    { tag: "arm", name: "Arm", job: "The last hole of its long side is a cross, so it turns with the axle." },
    { tag: "loose", name: "Short beam", job: "On the same axle by a round hole. The axle turns and the beam doesn't." },
  ],
  free: ["loose"],
  uses: {
    examples: [
      ["Bicycle cranks", "The axle between the two cranks turns in two bearings, one at each side of the frame. The cranks are locked onto its ends. On many bikes the ends are square, and so are the holes in the cranks."],
      ["Electric motors", "The shaft runs in two bearings, one in the cover at each end. They keep it in the middle, so it can't touch the part around it."],
    ],
    history: "In 1794 Philip Vaughan, an ironmaster in Carmarthen in Wales, patented a bearing with iron balls between a carriage's axle and its wheel. The balls roll, where a plain axle rubs.",
  },
  build: () => {
    const b = new Build(), across: [number, number, number] = [0, Q, 0], foot = { rot: [-Q, 0, Q] as [number, number, number], args: { l: 7, w: 5 } };
    const upright = (x: number, tag: string) => b.add("lbeam", [x, 0.5, Z], { rot: orient([0, 0, -1], [0, 1, 0]), args: { a: 3, b: 5, color: C.azure } }, tag);
    b.step("First bearing", "Lay the two frames on the table with their long sides next to each other and stand an L-beam between them, its short leg at the bottom and pointing away from you. Push two long pins through all three, in the first and third holes of the short leg: the front and middle holes in the sides of the frames. Two pins are a lock, so the beam stays upright. Its top hole is round: that is the first bearing.");
    b.add("frame", [0, 0.5, 0], foot, "foot").add("frame", [-6, 0.5, 0], foot);
    upright(-SIDE, "left"); for (const z of [Z, Z - 2]) b.add("longPin", [-SIDE, 0.5, z], { rot: across });
    b.step("Second bearing", "Push the axle through the first bearing until it sticks out on the left by the length of three holes. Hold the other end and move it: in one short hole it tilts. Hang the short beam on it by an end hole. Then slide the second L-beam onto the axle and pin it to the outside of the frame with two black pins, level with the first. Now the axle turns easily and stays straight.");
    b.add("axle", [-0.5, Y, Z], { rot: across, args: { length: 12 } }, "axle").beam(3, [0, Y, Z], orient([0, -1, 0], [0, 0, 1]), C.yellow, "loose");
    upright(SIDE, "right"); for (const z of [Z, Z - 2]) b.add("pin", [SIDE - 0.5, 0.5, z], { rot: across });
    b.step("A stop at each end", "Push on one end of the axle: it slides through both round holes and would come out. Slide a bush onto each end, up against the beam. Try again: it stays. Leave a gap as thin as paper at one bush, or it rubs and the axle turns stiffly.");
    b.add("bush", [-SIDE - 1, Y, Z], { rot: across }, "stopL").add("bush", [SIDE + 1, Y, Z], { rot: across }, "stopR");
    b.step("Arm", "Find the cross hole at the end of the small L-beam's long side. All its other holes are round. Push it onto the right end of the axle until the two are level. Turn the arm: the axle turns with it, and the short beam keeps hanging.");
    b.add("lbeam", [SIDE + 2, Y + 3, Z], { rot: orient([0, 0, 1], [0, -1, 0]), args: { a: 2, b: 4, color: C.yellow } }, "arm");
    b.step("Motor", "Turn the motor until the marks on its rotor and body meet, and point the arm straight up. Slide the rotor onto the left end of the axle until it meets the bush: its hole is a cross as well. Slide a Beam 7 between the motor and the frame, along the outer side of the frame: the motor's weight rests on it. Lift the model and push two long pins up from below, through the front two holes of that side of the frame and through the beam into the motor. Later, plug it into port A of the hub.");
    b.add("motorL", [-5.5, Y, Z], { rot: orient([0, 0, 1], [0, -1, 0]), args: { port: "A" } }, "motor").beam(7, [-8, 1.5, -3], orient([0, 0, 1], [1, 0, 0]), C.azure);
    for (const z of [Z - 1, Z + 1]) b.add("longPin", [-8, 1.5, z], { rot: [Q, 0, 0] });
    return b.done("bearing", "Axle and bearing", { pos: [17, 10.5, 19], target: [-1.2, 3.4, 0.5] });
  },
};
export default mechanism;
