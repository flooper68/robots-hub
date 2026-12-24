import { PLASTIC as C } from "../../parts/materials";
import type { World } from "../../sim/World";
import { Build, Q, Y0, type Model } from "../build";
import { deg, handA, MOTOR, pointAt, r0, r1, run, type Mechanism } from "../mech/kit";

/** The three wheels stand 6 holes apart, and their axles are 2 holes above the black beam that the ground is pinned to. */
const REAR = 1, MIDDLE = 7, FRONT = 13, AXLE = Y0 + 2;
/** The motor's axle, 4 holes from the middle wheel, and how far it turns for a bump of 18 mm and a dip of 12 mm. */
const X0 = 11, BUMP = 24, DIP = 23;
/** How high a wheel's axle is when the wheel stands on level ground: half a beam and half a wheel up, a hair less than on the grid. */
const LEVEL = Y0 + 0.45 + 1.5;
const WHEELS = ["rear", "middle", "front"];

/** How far a wheel, and the body at the rocker's pivot, are above where level ground puts them, in mm. */
const up = (w: World, m: Model, tag: string) => (pointAt(w, m, tag, [0, 0, 0]).y - LEVEL) * 8;
const bodyUp = (w: World, m: Model) => (pointAt(w, m, "body", [2, 0, 0]).y - LEVEL - 4) * 8;
/** How far a beam slopes, in degrees, its right end up positive. */
const slope = (w: World, m: Model, tag: string) => { const a = pointAt(w, m, tag, [0, 0, 0]), b = pointAt(w, m, tag, [6, 0, 0]); return deg(Math.atan2(b.y - a.y, b.x - a.x)); };
const tilt = (a: number) => (Math.abs(a) < 0.5 ? "level" : `${r0(Math.abs(a))}° ${a > 0 ? "up" : "down"} to the right`);

/** At the end the outer wheels are on their ground, the middle one is `mid` mm up, and the body a third of that. */
const ends = (mid: number) => (w: World, m: Model) => {
  const [rear, middle, front] = WHEELS.map(t => up(w, m, t)), b = bodyUp(w, m);
  if (Math.abs(rear) > 0.6 || Math.abs(front) > 0.6) return `the outer wheels are ${r1(rear)} and ${r1(front)} mm off the ground`;
  if (Math.abs(middle - mid) > 0.8) return `the middle wheel is at ${r1(middle)} mm, not ${mid}`;
  return Math.abs(b - mid / 3) < 0.6 ? undefined : `the body is at ${r1(b)} mm, not ${r1(mid / 3)}`;
};

const mechanism: Mechanism = {
  id: "bogie", name: "Rocker-bogie", cat: "Walk & drive", engine: "dynamic",
  oneLiner: "A frame with a hinge in it: when one wheel goes over a bump, the others stay on the ground.",
  how: [
    "With three wheels on one stiff beam, a bump under the middle one would lift at least one of the others off the ground. Here the beam is in two parts. The bogie carries two wheels and is hinged in its middle to the rocker, which carries the third.",
    "The body rests on the rocker's pivot. When one wheel rises, bogie and rocker tilt just enough for the others to stay down. Only weight does this: there is no spring, and no motor on the wheels or the arms.",
    "The middle wheel goes up 18 mm, the hinge half as much, 9 mm. The pivot is a third of the way from the hinge to the front wheel, so it goes up two thirds of that, 6 mm.",
  ],
  formula: "body at the pivot = (rear + middle + front) ÷ 3 = (0 + 18 + 0) ÷ 3 = 6 mm",
  tryThis: "On the one you build, lift the front wheel 18 mm with a finger instead. This time the bogie stays level and only the rocker tilts, twice as far as before. The body still goes up nearly a third of that: 5 mm. The missing millimetre is because the tall leg of the rocker now leans over.",
  note: "This is one side of a rover, standing still while the ground moves under it. A real one has a second side like it, and a differential between the two rockers, on Curiosity a bar across the top, that holds the body halfway between them. Here a post holds the body's left end instead, so the body tilts, and its height is measured at the rocker's pivot. The rocker's tall leg leans a little when it tilts, so the body can be a few tenths of a millimetre off an exact third.",
  combines: ["balance", "cam", "ackermann"],
  hand: handA(-DIP, BUMP, "Motor A (ground)"),
  programs: [
    { title: "A bump", desc: "The ground lifts the middle wheel by 18 mm. The other two stay where they are, and the body goes up 6 mm.", code: run(`await motor.run_for_degrees(port.A, ${BUMP}, 30)\nawait runloop.sleep_ms(1000)`), check: ends(18) },
    { title: "A dip", desc: "The ground sinks and the middle wheel follows it 12 mm down. The body goes down 4 mm.", code: run(`await motor.run_for_degrees(port.A, -${DIP}, 30)\nawait runloop.sleep_ms(1000)`), check: ends(-12) },
    { title: "Rough ground", desc: "Bump, dip, bump, dip, and level again. Watch the outer wheels: they turn a little, but they never leave the ground.", code: run(`for k in range(2):\n    await motor.run_for_degrees(port.A, ${BUMP}, 60)\n    await runloop.sleep_ms(500)\n    await motor.run_for_degrees(port.A, -${BUMP + DIP}, 60)\n    await runloop.sleep_ms(500)\n    await motor.run_for_degrees(port.A, ${DIP}, 60)\nawait runloop.sleep_ms(500)`), check: ends(0) },
  ],
  readouts: (w, m) => [
    { k: "Rear, middle, front wheel", v: `${WHEELS.map(t => r0(up(w, m, t))).join(", ")} mm`, c: "in" },
    { k: "Body at the pivot", v: `${r0(bodyUp(w, m))} mm`, c: "out" },
    { k: "Bogie", v: tilt(slope(w, m, "bogie")), c: "ink" }, { k: "Rocker", v: tilt(slope(w, m, "rocker")), c: "ink" },
  ],
  anatomy: [
    { tag: "bogie", name: "Bogie", job: "A Beam 7 with a wheel at each end. The smooth pin in its middle hole hangs it on the rocker.", whole: true },
    { tag: "rocker", name: "Rocker", job: "A Beam 11 from the bogie's hinge to the front wheel, 9 holes. The L-beam pinned to it reaches up to the body, 3 holes from the hinge and 6 from the wheel.", whole: true },
    { tag: "body", name: "Body", job: "One end rests on the rocker's pivot, the other swings on the post. In a real rover the computer is in here.", whole: true },
    { tag: "middle", name: "Middle wheel", job: "The one that goes up and down. Like the other two it rolls freely on a smooth axle pin." },
    { tag: "arm", name: "Moving ground", job: "A bent beam locked on the motor's axle. It lifts the middle wheel or lets it sink.", whole: true },
    { ...MOTOR, job: "Tilts the piece of ground under the middle wheel. It isn't joined to the rover." },
    { tag: "post", name: "Post", job: "Holds the body's left end, where the other side of a real rover would help to carry it." },
  ],
  uses: {
    examples: [
      ["Mars rovers", "Sojourner, Spirit, Opportunity, Curiosity and Perseverance all have six wheels on a rocker and a bogie on each side."],
      ["Railway carriages", "Each end rests on a bogie, a short frame with its own wheels that can turn under the carriage."],
    ],
    history: "Donald Bickler, an engineer at NASA's Jet Propulsion Laboratory, developed it in the late 1980s. It first drove on Mars in 1997, under the small rover Sojourner.",
  },
  build: () => {
    const b = new Build().frame(X0, 15);
    b.step("Ground", "Pin a Beam 3 to the front of the black beam at each end, with two pins each. The outer wheels will stand on these. Push the axle through the twelfth hole from the left into the motor, and press the bent beam onto it by the cross hole at the end of its long straight part. That part points left, level with the two short beams, and the bent end hangs down. Turn it by hand: it is the ground under the middle wheel.");
    for (const x of [REAR, FRONT]) b.beam(3, [x - 1, Y0, 1], [0, 0, 0], C.yellow, x === REAR ? "groundL" : "groundR").pin([x - 1, Y0, 0.5]).pin([x + 1, Y0, 0.5]);
    b.driveAxle(X0, 1).add("bent", [X0, Y0, 1], { rot: [0, 0, Math.PI], args: { kind: "7-3" } }, "arm");
    b.step("Post and body", "Stand the 5×7 frame up behind the black beam and pin its bottom corners into the beam's second and sixth holes. Hold the 7×11 frame flat, level with the top of it: this is the body. Push the Axle 8 through the body's first side hole on the left, the top left corner of the post and the body's other side. As it goes through, put on three bushes: one on each side of the post, close against it, and one behind the front of the body. The body should swing up and down easily, but not slide.");
    b.add("frame", [REAR + 2, Y0 + 3, -1], { rot: [0, 0, Q], args: { l: 7, w: 5 } }, "post").pin([REAR, Y0, -0.5]).pin([REAR + 4, Y0, -0.5]);
    b.add("frame", [REAR + 4, Y0 + 6, 0], { rot: [-Q, 0, 0], args: { l: 11, w: 7 } }, "body").axle(8, [REAR, Y0 + 6, 0]);
    for (const z of [-2, 0, 2]) b.bush([REAR, Y0 + 6, z]);
    b.step("Rocker", "Pin the L-beam to the front of the Beam 11: its three short holes on the fourth, fifth and sixth holes from the left, its long leg pointing up from the fourth. Pin a Beam 3 behind the right end, on the ninth and last holes. Push a smooth axle pin into its middle hole from behind, and a wheel onto the pin. Hang the L-beam's top hole on the front of the body with the Axle 9, through the fourth side hole on both sides. One bush goes in front of the L-beam and one inside the body.");
    b.beam(11, [MIDDLE - 3, AXLE, 3], [0, 0, 0], C.magenta, "rocker").add("lbeam", [MIDDLE, AXLE, 4], { args: { a: 3, b: 5, color: C.white } });
    for (const x of [0, 1, 2]) b.pin([MIDDLE + x, AXLE, 3.5]);
    b.axle(9, [MIDDLE, AXLE + 4, 1]).bush([MIDDLE, AXLE + 4, 2]).bush([MIDDLE, AXLE + 4, 5]);
    b.beam(3, [FRONT - 1, AXLE, 2], [0, 0, 0], C.white).pin([FRONT - 1, AXLE, 2.5]).pin([FRONT + 1, AXLE, 2.5]);
    const wheel = (x: number, tag: string) => b.add("smoothAxlePin", [x, AXLE, 1.5], { rot: [Math.PI, 0, 0] }).add("wheel", [x, AXLE, 1], { args: { d: 24, w: 7 } }, tag);
    wheel(FRONT, "front");
    b.step("Bogie", "Put a wheel on each end of the Beam 7 in the same way. Lift the left end of the rocker and hang the bogie behind its first hole, by the middle hole, with one smooth pin. Let go: all three wheels find the ground by themselves. If one stays up, a bush is squeezed on too tightly: give it a hair of room. Now move the ground by hand and watch the wheels, then the body.");
    b.beam(7, [REAR, AXLE, 2], [0, 0, 0], C.azure, "bogie").pin([REAR + 3, AXLE, 2.5]);
    wheel(REAR, "rear"); wheel(MIDDLE, "middle");
    return b.done("bogie", "Rocker-bogie", { pos: [13.5, 17, 36], target: [6.8, 7.6, 1] });
  },
};
export default mechanism;
