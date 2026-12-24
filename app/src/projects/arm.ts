import { Matrix4, Vector3 } from "three";
import { turn, type Model } from "../library/build";
import { deg, pointAt } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";

const Q = Math.PI / 2;
/** The turntable's middle, over the front half of the hub. */
const RING = 4;
/** The shoulder; from joint to joint in the upper arm; from the elbow back to the rod and forwards to the moving finger. In holes. */
const X = 5, Y = 11.5, UPPER = 8, BACK = 2, HAND = 8;
/** The elbow's height as built, and the moving finger's axle. The arms and fingers move in the plane z = 0, over the turntable's middle; the forearm is one layer to the left. */
const E = Y + UPPER, PX = X + HAND;
/** A bent beam turned so that its short part lies along the forearm: the rest then hangs straight down when the forearm points 36.87° down. */
const BEND = Math.PI - Math.atan2(4, 3);

/** Between the two fingertips when they are parallel, as the program's `angles` counts it. */
const hand = (w: World, m: Model) => pointAt(w, m, "fixed", [-0.5, 1.6, 0]);
const height = (w: World, m: Model) => hand(w, m).y * 8;
/** From the line the arm turns about, in mm. */
const reach = (w: World, m: Model) => { const g = hand(w, m); return Math.hypot(g.x - RING, g.z) * 8; };
/** How far the fixed finger is off upright, in degrees: tip forwards is positive. */
const tilt = (w: World, m: Model) => { const p = pointAt(w, m, "fixed", [0, 0, 0]), q = pointAt(w, m, "fixed", [6, 0, 0]), out = (v: typeof p) => Math.hypot(v.x - RING, v.z); return deg(Math.atan2(out(p) - out(q), q.y - p.y)); };
/** The marks on the table: straight ahead and to the right, this many holes from the ring's middle (130 mm). */
const SPOT = 16.25, RED: [number, number] = [RING + SPOT, 0], BLUE: [number, number] = [RING, SPOT];
/** Two 2×4 bricks, one on top of the other: 16 mm between the fingers, 19 high and 32 wide. */
const BLOCK = { x: 1.98, y: 2.4, z: 3.98, grip: 1 };
const blockAt = (w: World) => { const i = w.project.placements.findIndex(p => p.args?.grip); return new Vector3(...w.project.placements[i].pos).applyMatrix4(w.propMatrix(i) ?? new Matrix4()); };
/** The hand has to be this many mm above a mark, give or take 5 (it aims 3 mm past the middle of the block). */
const over = (w: World, m: Model, [x, z]: [number, number], mark: string, up: number) => {
  const g = hand(w, m), off = Math.hypot(g.x - x, g.z - z) * 8, h = g.y * 8;
  return off > 5 ? `The hand ended ${Math.round(off)} mm beside the ${mark} mark.` : Math.abs(h - up) > 4 ? `The hand ended ${Math.round(h)} mm above the table, not ${up}.` : undefined;
};

const besides = (w: World) => { const p = blockAt(w), off = Math.hypot(p.x - BLUE[0], p.z - BLUE[1]) * 8; return off > 6 ? `The block is ${Math.round(off)} mm beside the blue mark.` : p.y > BLOCK.y / 2 + 0.05 ? "The block isn't on the table." : undefined; };

const NAMES = "TURN, SHOULDER, ELBOW, GRIP = port.A, port.B, port.C, port.E\n";
const ANGLES = `HOLD = 2        # stop=HOLD: the motor keeps its place, so the arm can't sink
UPPER = 64      # mm from the shoulder to the elbow
HAND = 127      # mm from the elbow to the fingertips
LEAN = 22.8     # degrees: how far the fingertips are below the line of the forearm

def angles(reach, height):
    x = reach - 8       # the shoulder is 8 mm in front of the middle of the ring
    y = height - 92     # and 92 mm above the table
    far = math.sqrt(x * x + y * y)
    corner = math.acos((UPPER ** 2 + far ** 2 - HAND ** 2) / (2 * UPPER * far))
    upper = math.atan2(y, x) + corner
    hand = math.atan2(y - UPPER * math.sin(upper), x - UPPER * math.cos(upper))
    return round(math.degrees(upper)) - 90, round(-math.degrees(hand) - LEAN)

async def hand_to(reach, height):
    shoulder, elbow = angles(reach, height)
    motor.run_to_relative_position(ELBOW, elbow, 60, stop=HOLD)      # no await: both move at once
    await motor.run_to_relative_position(SHOULDER, shoulder, 60, stop=HOLD)
    await runloop.sleep_ms(100)
`;
const ZERO = `    motor.reset_relative_position(TURN, 0)                # straight ahead is 0
    for joint in (SHOULDER, ELBOW, GRIP):                 # for the others, the mark is 0
        motor.reset_relative_position(joint, motor.absolute_position(joint))
    await motor.run_to_relative_position(GRIP, 0, 60)
`;

export const arm = robot({
  id: "arm", name: "Robot arm", time: "about 75 min", level: "Advanced",
  blurb: "It turns, lifts, reaches and grips, with one motor for each. Three of the motors stay low down, two of them heavy ones; only one light one rides on the arm.",
  build: b => {
    b.step("Base", "The hub stands on a wide plate. Its weight keeps the arm from tipping over.",
      ["Check that the hub is charged: its socket will be hard to reach behind the turning motor.", "Lay the yellow Base plate 11×19 on the table, a short side towards you. That side is the back.", "Hold the hub light matrix up, its large round button towards you: that is its back end. Push the 2 grey corner blocks into it, into the lowest and the highest hole of each column. Their other two pins point down.", "Press the hub with the blocks onto the middle of the plate. 4 rows of holes stay free in front of the hub, and 4 behind it, where the blocks stand."],
      { check: "Lift the hub: the plate comes up with it.", tip: "<b>Wide and heavy:</b> an arm pulls its base over when it reaches out. The plate goes further out than the weight ever does." });
    b.add("hub", [0, 3, 0], {}, "hub");
    b.add("frame", [0, 0.5, 0], { rot: [-Q, 0, 0], args: { l: 19, w: 11 } }, "plate");
    for (const z of [-2, 2]) b.add("cornerPins", [-6, 1.5, z], { rot: [0, Q, 0] });

    b.step("Turning motor", "A medium motor lies across the front of the plate, its rotor facing up. It will go into port A.",
      ["Push 2 black pins into the plate, in the second row from the front: the fourth hole to the left of the middle and the fourth to the right.", "Press the medium motor onto them, rotor up and on the right."],
      { check: "The motor lies flat and doesn't touch the hub." });
    b.add("motorM", [8, 4, 3], { rot: orient([0, 0, 1], [1, 0, 0]), args: { port: "A" } }, "motorA");
    for (const z of [4, -4]) b.pin([8, 1, z], "y");

    b.step("Turntable", "A wide bearing over the front half of the hub. It carries everything that turns.",
      ["Hold the turntable with its teeth up. Lay a yellow Beam 3 against each side of its lower half and push 2 long pins through each: through the middle hole and the back one. They stick out one hole.", "Push 2 black pins into each long side of the hub, into the two upper holes of the front column.", "Hold the turntable over the hub. From each side, press on an azure L-beam 3×5: long leg down, corner on the front long pin, short leg pointing back. Its two lowest holes go onto the pins in the hub."],
      { mechanism: "turntable", check: "The lower half is fixed, 8 mm above the hub. The upper half turns easily.", tip: "<b>A wide ring</b> holds a load that is off to one side. On a thin axle the arm would lean." });
    b.add("turntable", [RING, 7.5, 0], { rot: [-Q, 0, 0], args: { teeth: 60 } }, "ring");
    for (const s of [-1, 1]) {
      b.beam(3, [RING - 1, 6.5, s * 3], [0, 0, 0], C.yellow);
      for (const x of [RING, RING - 1]) b.longPin([x, 6.5, s * 3]);
      for (const y of [2.5, 3.5]) b.pin([RING, y, s * 3.5]);
      b.add("lbeam", [RING, 6.5, s * 4], { rot: orient([-1, 0, 0], [0, -1, 0]), args: { a: 3, b: 5, color: C.azure } });
    }

    b.step("Small gear", "20 teeth push the 60 teeth of the ring round.",
      ["Push an Axle 5 down into the rotor, 2 holes deep.", "Slide 2 bushes and the 20-tooth gear onto it. The bushes hold the gear level with the ring. If the teeth don't meet, turn the ring a little."],
      { mechanism: "gear", check: "Turn the ring once round by hand: the small gear goes round 3 times.", tip: "<b>60 ÷ 20 = 3:</b> the arm turns a third as far as the motor, with three times the turning force." });
    b.axle(5, [8, 5.5, 3], "y");
    for (const y of [5.5, 6.5]) b.add("bush", [8, y, 3], { rot: [Q, 0, 0] });
    b.add("gear", [8, 7.5, 3], { rot: [-Q, 0, 0], args: { teeth: 20 } }, "gear");

    b.step("Platform", "A frame round the top of the turntable. The two large motors will stand on it.",
      ["Lay the magenta Frame 7×11 round the two bars on top of the turntable, so that it sticks out furthest at the back.", "Push 2 long pins through each long side of the frame into the bars: through the first two holes that go in from the side, counted from the front."],
      { check: "Frame and ring turn as one, once round, without touching the small gear." });
    b.add("frame", [1, 8.5, 0], { rot: [-Q, 0, 0], args: { l: 11, w: 7 } }, "platform");
    for (const s of [-1, 1]) for (const x of [3, 5]) b.longPin([x, 8.5, s * 3]);

    b.step("Shoulder", "A large motor on the right, with the upper arm straight on its rotor. It will go into port B.",
      ["Turn the motor's rotor until its mark meets the mark on the motor. That is 0, and the arm belongs upright there.", "Lay the motor on its side, white end to the front, rotor facing left. Hold a yellow Beam 3 upright across the rotor and a magenta Beam 11 upright on top of it. Fix both with 2 long pins: through the second and the fourth hole of the Beam 11 from the bottom, the outer holes of the Beam 3, and into the rotor.", "Push 2 black pins down into the right side of the frame. Of the holes that open upwards, take the first and the fifth from the front. Press the motor onto them."],
      { check: "The upper arm stands upright over the middle of the ring. It turns only with the rotor.", tip: "<b>The Beam 3</b> is only there to fill a gap: it brings the arm to the middle, exactly over the hub." });
    b.add("motorL", [X, Y, 2.5], { rot: orient([1, 0, 0], [0, -1, 0]), args: { port: "B" } }, "motorB");
    for (const x of [-2, 6]) b.pin([x, 9, 3], "y");
    b.beam(3, [X, Y - 1, 1], [0, 0, Q], C.yellow).beam(11, [X, Y - 2, 0], [0, 0, Q], C.magenta, "upper");
    for (const s of [-1, 1]) b.longPin([X, Y + s, 1]);

    b.step("Elbow motor and rod", "The second large motor on the left. It will move the forearm through a crank and a rod, from down here. It will go into port C.",
      ["Turn this rotor to its mark too. Pin a magenta Beam 5, the crank, level across it with 2 black pins, through its second and fourth hole.", "Pin a black Beam 9, the rod, to the back end of the crank with a smooth pin, on the side away from the motor. It has to swing freely.", "Push 2 black pins down into the left side of the frame, into the same two holes as on the right, and press the motor onto them. The rod stands up behind the upper arm.", "Push a black pin into the upper hole at the back end of each large motor. Press a black Beam 9 across both."],
      { check: "The motors are mirror images, and the beam behind them stops them from rocking.", tip: "<b>Heavy things low:</b> on the elbow itself this motor would be 64 grams for the shoulder to lift every time." });
    b.add("motorL", [X, Y, -2.5], { args: { port: "C" } }, "motorC");
    for (const x of [-2, 6]) b.pin([x, 9, -3], "y");
    b.beam(5, [X - BACK, Y, -1], [0, 0, 0], C.magenta, "crank");
    for (const s of [-1, 1]) b.pin([X + s, Y, -1.5]);
    b.beam(9, [X - BACK, Y, 0], [0, 0, Q], C.black, "rod").pin([X - BACK, Y, -0.5]);
    b.beam(9, [-3, Y + 2, -4], orient([0, 0, 1], [0, 1, 0]), C.black, "tie");
    for (const z of [-4, 4]) b.pin([-2.5, Y + 2, z], "x");

    b.step("Forearm", "The long beam that carries the hand. It hangs on the upper arm and on the rod.",
      ["Push a smooth pin into the top hole of the upper arm and one into the top hole of the rod, from the left.", "Press a black Beam 15 onto both: the rod goes into its first hole from the back, the upper arm into its third."],
      { mechanism: "arm2", check: "Lean the upper arm forwards by hand: the forearm stays level.", tip: "<b>A parallelogram:</b> crank, rod, upper arm and forearm. Opposite sides stay parallel, so the forearm always points the same way as the crank, wherever the upper arm goes." });
    b.beam(15, [X - BACK, E, -1], [0, 0, 0], C.black, "fore").pin([X - BACK, E, -0.5]).pin([X, E, -0.5]);

    b.step("Gripper motor", "The other medium motor, along the left side of the forearm. It will go into port E.",
      ["Turn the rotor to its mark.", "Push 2 black pins into the forearm from the left, into the fourth hole from the front and the fourth from the back.", "Press the motor's flat back onto them: white end to the front, rotor facing left."],
      { check: "You can see the cross hole of the motor through the fifth hole of the forearm from the front." });
    b.add("motorM", [PX, E, -4.5], { rot: orient([1, 0, 0], [0, -1, 0]), args: { port: "E" } }, "motorE");
    for (const x of [1, -7]) b.pin([PX + x, E, -1.5]);

    b.step("Two fingers", "One finger is fixed. The motor swings the other one towards it.",
      ["Lay the short end of a yellow bent beam 7-3 on the right side of the forearm, its long part hanging down and forwards. Pin it with 2 black pins through the first two holes of the forearm: the hole at the bend is over the very first.", "Pin a Beam 2 to a black Beam 9 with a black pin, so that its cross hole is over the end hole of the Beam 9.", "Hold them against the fifth hole of the forearm, the Beam 9 hanging straight down and the Beam 2 on the outside. Push an Axle 5 through all of them into the motor, until it is level with the Beam 2."],
      { mechanism: "claw", check: "The moving finger is at right angles to the forearm. Swing it forwards by about 37° and the two are parallel, 18 mm apart.", tip: "<b>Why the bend:</b> when the forearm points 37° down, the bent finger points straight down at the table." });
    b.add("bent", [PX + 4 + 6 * 0.6, E - 6 * 0.8, 0], { rot: turn(BEND), args: { kind: "7-3" } }, "fixed");
    for (const x of [3, 4]) b.pin([PX + x, E, -0.5]);
    b.beam(9, [PX, E, 0], [0, 0, -Q], C.black, "jaw").add("beam2", [PX, E, 1], { rot: [0, 0, -Q] }).pin([PX, E - 1, 0.5]);
    b.axle(5, [PX, E, -1]);

    b.add("tape", [RED[0], 0, RED[1]], { prop: true, args: { x: 2, z: 4, color: C.red } });
    b.add("tape", [BLUE[0], 0, BLUE[1]], { prop: true, args: { x: 4, z: 2, color: C.blue } });
    b.add("block", [RED[0], BLOCK.y / 2, RED[1]], { prop: true, args: { ...BLOCK, color: C.white } });
  },
  camera: { pos: [34, 28, 42], target: [8, 9, 2] },
  done: "Every part is in. Move each joint by hand and feel which motor turns with it. Then lean the upper arm forwards and watch the hand: it goes down without tilting. Let the arm turn a quarter turn to each side and no further, or the cables pull tight.",
  // these ranges keep clear in every combination; the programs also lower the hand to the table, with both joints at once
  controls: [
    { port: "A", label: "Turn, motor A (minus is right)", min: -270, max: 270, from: "Platform" },
    { port: "B", label: "Shoulder, motor B (minus is forwards)", min: -55, max: 0, from: "Forearm" },
    { port: "C", label: "Elbow, motor C", min: 0, max: 25, from: "Forearm" },
    { port: "E", label: "Gripper, motor E", min: 0, max: 40, from: "Two fingers" },
  ],
  demos: [
    { from: "Platform", caption: "270° of the motor are a quarter turn of the platform.", code: "await motor.run_for_degrees(port.A, -270, 300)\nawait motor.run_for_degrees(port.A, 270, 300)" },
    { from: "Forearm", caption: "Only the shoulder turns. The forearm goes forwards and down, but stays level.", code: "await motor.run_for_degrees(port.B, -50, 60)\nawait motor.run_for_degrees(port.B, 50, 60)" },
    { from: "Forearm", caption: "Only the elbow motor turns. The rod passes its turn on, and the forearm tilts as far as the crank.", code: "await motor.run_for_degrees(port.C, 25, 60)\nawait motor.run_for_degrees(port.C, -25, 60)" },
    { from: "Two fingers", caption: "37° closes the fingers until they are parallel, 18 mm apart.", code: "await motor.run_for_degrees(port.E, 37, 60)\nawait motor.run_for_degrees(port.E, -37, 60)" },
  ],
  components: [
    { name: "Hub", group: "Base", job: "The computer and battery. It is also the heaviest part, so it stands right at the bottom.", tags: ["hub"] },
    { name: "Base plate", group: "Base", job: "Spreads the feet wide, so that nothing tips over when the arm reaches out to a side.", tags: ["plate"] },
    { name: "Turning motor", group: "Turn", port: "A", job: "Turns the ring through a small gear, three times slower than itself." },
    { name: "Turntable", group: "Turn", job: "Gear and bearing in one. The lower half is fixed to the hub, the upper half carries the arm.", tags: ["ring"] },
    { name: "Platform", group: "Turn", job: "The frame that turns with the ring. Both large motors stand on it.", steps: ["Platform"] },
    { name: "Shoulder motor", group: "Lift and reach", port: "B", job: "Leans the upper arm forwards and back. That lifts and lowers the hand." },
    { name: "Upper arm", group: "Lift and reach", job: "64 mm from the shoulder to the elbow.", tags: ["upper"] },
    { name: "Elbow motor", group: "Lift and reach", port: "C", job: "Sets how far the forearm and the hand tilt." },
    { name: "Crank and rod", group: "Lift and reach", job: "Carry the elbow motor's turn up to the forearm.", tags: ["crank", "rod"] },
    { name: "Forearm", group: "Lift and reach", job: "Carries the hand. Behind the elbow it goes on for 2 holes, where the rod holds it.", tags: ["fore"] },
    { name: "Gripper motor", group: "Grip", port: "E", job: "Swings the moving finger. It is the only motor on the arm, and at 40 grams a light one." },
    { name: "Fixed finger", group: "Grip", job: "Stands still, so that the other one has something to press against.", tags: ["fixed"] },
    { name: "Moving finger", group: "Grip", job: "Locked to the motor's axle by the Beam 2.", tags: ["jaw"] },
  ],
  readouts: (w, m) => (!w.mech.bodyOf.has(`${m.tags.fixed}:main`) ? [] : [
    { label: "Fingertips above the table", value: `${Math.round(height(w, m))} mm` },
    { label: "Reach from the middle of the ring", value: `${Math.round(reach(w, m))} mm` },
    { label: "Fingers off upright", value: `${Math.round(tilt(w, m))}°` },
  ]),
  programs: [
    {
      title: "One joint at a time", goal: "Move each joint out and back, and end where the hand began.", desc: "Four motors, one after the other. Before you run it, set the arm by hand: straight ahead, upper arm upright, forearm level, fingers open. The other two programs only need it to point straight ahead; they find the marks on the other three motors by themselves.",
      ideas: ["await", "four motors"],
      uses: [{ sig: "motor.run_for_degrees(port, degrees, velocity)", desc: "turn one motor this far; minus goes the other way" }],
      code: `from hub import port
import motor, runloop

${NAMES}
async def there_and_back(joint, degrees, speed):
    await motor.run_for_degrees(joint, degrees, speed)
    await runloop.sleep_ms(300)
    await motor.run_for_degrees(joint, -degrees, speed)

async def main():
    await there_and_back(TURN, 180, 300)       # gears: 180 / 3 = 60 degrees to the left
    await there_and_back(TURN, -180, 300)      # and to the right
    await there_and_back(SHOULDER, -50, 80)    # forwards and down, the hand stays level
    await there_and_back(ELBOW, 25, 80)        # the hand tilts and comes nearer
    await there_and_back(GRIP, 37, 80)         # close and open

runloop.run(main())
`,
      check: (w, m) => { const g = hand(w, m), off = Math.hypot(g.x - (X + 14.62), g.y - (E - 6.16), g.z) * 8; return off > 2 ? `The hand ended ${Math.round(off)} mm from where it began.` : Math.abs(w.hub.angles().E ?? 0) > 2 ? "The fingers are still closed." : w.hub.time < 7 ? "It ended before every joint had its turn." : undefined; },
    },
    {
      title: "Reach a point", goal: "Move the hand 40 mm in a straight line, then lower it round the block on the red mark.", desc: "You say how far out and how high, in millimetres. The function works out the angles: shoulder, elbow and fingertips make a triangle, and all three of its sides are known. The red mark is 86 mm in front of the plate, straight ahead.",
      ideas: ["functions", "triangles"],
      uses: [{ sig: "math.acos(x), math.atan2(y, x)", desc: "from sides to an angle, in radians" }, { sig: "motor.run_to_relative_position(port, position, velocity)", desc: "turn to an angle counted from the last reset" }, { sig: "motor.absolute_position(port)", desc: "the angle from the mark on the motor, whatever happened before" }],
      code: `from hub import port
import math, motor, runloop

${NAMES}${ANGLES}
async def main():
${ZERO}    await hand_to(110, 40)
    for reach in range(115, 151, 5):       # outwards, always 40 mm above the table
        await hand_to(reach, 40)
    await runloop.sleep_ms(500)
    await hand_to(130, 40)
    for height in (30, 20, 10, 3):         # straight down
        await hand_to(130, height)

runloop.run(main())
`,
      check: (w, m) => over(w, m, RED, "red", 3),
    },
    {
      title: "Pick and place", goal: "Carry the block from the red mark to the blue one, and end above it with the fingers open.", desc: "The block is two 2×4 bricks, one on top of the other. For a real one, click two together and put them on the red mark: they cover it exactly. The blue mark is 86 mm to the right of the plate, level with the middle of the ring. The hand aims 3 mm past the middle of the block, so the fixed finger has room to pass in front of it.",
      ideas: ["functions", "sequence"],
      uses: [{ sig: "motor.run_for_time(port, duration, velocity)", desc: "turn for this many ms, even if a block stops the motor" }, { sig: "stop=HOLD", desc: "after the move, keep pushing back against anything that turns the motor" }],
      code: `from hub import port
import math, motor, runloop

${NAMES}${ANGLES}
async def lower():
    for height in (30, 20, 10, 3):
        await hand_to(133, height)

async def lift():
    for height in (10, 20, 30, 45):
        await hand_to(133, height)

async def turn_to(degrees):
    await motor.run_to_relative_position(TURN, degrees * 3, 300, stop=HOLD)      # gears, 3 to 1

async def close():
    await motor.run_for_time(GRIP, 1000, 50, stop=HOLD)   # a block stops it at about 39

async def open_up():
    await motor.run_to_relative_position(GRIP, 0, 60)

async def main():
${ZERO}    await hand_to(133, 45)
    await lower()
    await close()
    await lift()
    await turn_to(-90)                                    # a quarter turn to the right
    await lower()
    await open_up()
    await lift()

runloop.run(main())
`,
      check: (w, m) => over(w, m, BLUE, "blue", 45) ?? besides(w) ?? (Math.abs(w.hub.angles().E ?? 0) > 2 ? "The fingers are still closed." : undefined),
    },
  ],
});
export default arm;
