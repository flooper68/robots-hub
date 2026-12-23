import { at, meet, Q, turn, type XY } from "../library/build";
import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * Four legs, each a crank, a rocker and a long leg beam. Pin to pin, in holes: crank 1, crank axle to rocker pivot 6,
 * rocker 5, crank pin to knee 5, crank pin to foot 10. One crank works the front and the back leg of its side: they are
 * mirror images, so when one stands the other swings. The two sides are half a turn apart, so the feet that stand are
 * always one at the front and the one across from it at the back.
 *
 * With its crank straight up or straight down both feet of a side are at the same height, and the two heights differ by a
 * quarter of a millimetre: that is how it is built and how every program leaves it. AXLE is how high the axles are then.
 *
 * Layers, from the middle outwards: motors 0.5 … 3.5, inner beams 4, gears and T-beams 5, outer beams 6, cranks and front
 * rockers 7, front legs and back rockers 8, back legs 9.
 */
const PIVOT = 6, ARM = 5, FOOT = 10, AXLE = 8.47;
/** Motor degrees for half a turn of the cranks (3 : 1), and how far the body goes in it, in mm: 2.81 holes from the leg's geometry. */
const HALF = 540, STEP_MM = 22.5;

const pose = (w: World) => { const e = w.bodyMatrix(w.mech.root).elements; return { x: e[12] * 8, z: e[14] * 8, upright: e[5] > 0.99, right: (-Math.atan2(-e[2], e[0]) * 180) / Math.PI }; };
/** Every program ends as it began, with one crank up and the other down: all four feet on the floor, ready to walk. */
const ready = (w: World) => {
  if (!pose(w).upright) return "It has tipped over.";
  const a = w.hub.angles(), n = [a.A ?? 0, a.B ?? 0].map(deg => deg / HALF), k = n.map(Math.round);
  return n.every((x, i) => Math.abs(x - k[i]) < 0.04) && (k[0] + k[1]) % 2 === 0 ? undefined : "The cranks don't stand opposite each other, one up and one down.";
};

export const walker = robot({
  id: "walker", name: "Four-legged walker", time: "about 60 min", level: "Advanced", engine: "dynamic",
  blurb: "Walks on four legs and has no wheels. Each motor turns one crank, and a linkage makes steps out of the turning for a front and a back leg.",
  build: b => {
    const Y = AXLE, sides = [1, -1], ends = [-1, 1];
    b.step("Hub and upper beams", "The hub is the body. A magenta beam along each side will carry everything else.",
      ["Lay the hub flat, light matrix up, the Bluetooth button to the front.", "Push 2 long pins into each long side: the lowest hole of each corner column.", "Push 2 black pins into the two low holes between them, on each side too.",
        "Press a magenta Beam 11 onto the 4 pins of each side: holes 2, 4, 8 and 10. It is as long as the hub.", "Push a black pin into the outside of each beam's first and last hole."],
      { check: "On each side 4 pins stick out, two next to each other at both ends." });
    b.add("hub", [0, Y + 3.5, 0], {}, "hub");
    for (const s of sides) {
      for (const x of [-2, 2]) b.pin([x, Y + 2, s * 3.5]);
      for (const x of [-4, 4]) b.longPin([x, Y + 2, s * 4]);
      b.beam(11, [-5, Y + 2, s * 4], [0, 0, 0], C.magenta, s > 0 ? "topB" : "topA");
      for (const x of [-5, 5]) b.pin([x, Y + 2, s * 4.5]);
    }
    for (const s of sides) {
      b.step(s > 0 ? "Right motor" : "Left motor", s > 0 ? "A medium motor on a beam, hung under the right side of the hub by two T-beams." : "The same again for the left side, turned round: this motor points backwards.",
        [`Push 2 black pins into a magenta Beam 11: holes 2 and 10.`, "Lay a medium motor along the beam, its bottom on the pins: the hole at its white end, in front of the rotor, and the single hole at the other end. The rotor faces away from the beam.",
          "Push a long pin through each end hole of the beam from the motor's side, until 2 holes of it stick out on the other side.", "Press a yellow T-beam onto each long pin by the foot of its T, with the crossbar at the top. 1 hole of the pin still sticks out.",
          s > 0 ? "Hold it at the hub's right side with the white end of the motor to the front. Slide the motor in under the hub and press the crossbars onto the 4 pins." : "Hold it at the hub's left side with the white end of the motor to the back. Slide the motor in under the hub and press the crossbars onto the 4 pins."],
        s > 0 ? { check: "Each crossbar sits on 2 pins, and the motor's cable end is at the back.", tip: "The crossbar's two pins and the pin in the foot of the T make a <b>stiff corner</b>. With one pin at the top and one below, the motor could swing to and fro." }
          : { check: "The two motors lie side by side and point opposite ways, so their weights balance.", tip: "The rotors face the middle. With one motor turned round, each has room next to the other's housing." });
      b.beam(11, [-5, Y, s * 4], [0, 0, 0], C.magenta, s > 0 ? "lowB" : "lowA");
      for (const x of [-4, 4]) b.pin([x, Y, s * 3.5]);
      b.add("motorM", [3 * s, Y, s * 0.5], { rot: orient([s, 0, 0], [0, -1, 0]), args: { port: s > 0 ? "B" : "A" } }, s > 0 ? "motorB" : "motorA");
      for (const e of ends) b.add("tbeam", [5 * e, Y + 2, s * 5], { rot: turn(-Q), args: { color: C.yellow } }).longPin([5 * e, Y, s * 5]);
      // the cable goes out under the end of the hub and up round its corner, clear of the gears
      b.cable(s > 0 ? "B" : "A", [[-7 * s, Y + 0.5, s * 2.5], [-6.5 * s, Y + 4, s * 5]]);
    }
    b.step("Gears", "A small gear on each motor turns a large one three times slower.",
      ["Push an Axle 5 into a 12-tooth gear until its end is level with the gear. Make two.", "Push each one through the third hole of a lower beam, counted from the motor's white end, and on into the rotor, until the gear touches the beam.",
        "Put an Axle 4 through each 36-tooth gear, so that 1 hole of it sticks out on one side and 2 on the other.", "Push the short end into the middle hole of each lower beam. The teeth slide in between those of the small gear."],
      { mechanism: "gear", check: "Turn a large gear slowly by hand. It is stiff, because it takes the motor along: the small gear goes round three times, the other way.", tip: "<b>Slower and stronger:</b> 12 teeth drive 36, so three turns of the motor make one turn of the large gear, with three times the twist." });
    for (const s of sides) b.axle(5, [3 * s, Y, s * 3]).gear(12, [3 * s, Y, s * 5]).axle(4, [0, Y, s * 5.5]).gear(36, [0, Y, s * 5], s > 0 ? "gearB" : "gearA");
    b.step("Outer beams and cranks", "The gears are shut in between two beams. A Beam 2 on the end of each large gear's axle is the crank.",
      ["Press an azure Beam 13 onto the 2 long pins of each side, holes 2 and 12. The large gear's axle goes through its middle hole.", "Turn the right large gear until the cross on its axle stands square. Push a Beam 2 onto the axle by its cross hole, pointing straight up.", "Do the same on the left, but with the Beam 2 pointing straight down."],
      { mechanism: "crank", check: "Right crank up, left crank down. If they aren't, pull one off and put it back the right way.", tip: "The axle now turns in two beams with the gear between them. It <b>can't lean</b>, although the legs pull at its end." });
    for (const s of sides) b.beam(13, [-6, Y, s * 6], [0, 0, 0], C.azure, s > 0 ? "outB" : "outA").add("beam2", [0, Y, s * 7], { rot: turn(s * Q) }, s > 0 ? "crankB" : "crankA");

    /** Side s, end e (1 front, −1 back): the crank pin, the rocker's pivot, and the knee, where rocker and leg meet. */
    const pins = (s: number, e: number) => { const a: XY = [0, Y + s], o: XY = [PIVOT * e, Y]; return { a, o, k: meet(a, ARM, o, ARM, e > 0 ? -1 : 1) }; };
    const heading = (p: XY, q: XY) => Math.atan2(q[1] - p[1], q[0] - p[0]);
    b.step("Rockers", "Four azure beams that swing from the ends of the outer beams. They will guide the legs.",
      ["At the front end of each outer beam: put a smooth pin through the second hole of an azure Beam 7 and press it into the last hole.", "At the back end of each: a long smooth pin through the second hole of a Beam 7, then a Beam 1 on the pin as a spacer, and press it into the last hole."],
      { mechanism: "fourbar", check: "All four swing by their own weight. The back ones stand one hole further out than the front ones.", tip: "<b>Smooth pins</b> turn easily. The black ones have ridges that hold, which is right for the frame and wrong for a joint." });
    for (const s of sides) for (const e of [1, -1]) {
      const { o, k } = pins(s, e);
      if (e < 0) b.beam(1, [...o, s * 7]).longPin([...o, s * 7]); else b.pin([...o, s * 6.5]);
      b.bar(7, at(o, -1, heading(o, k)), k, s * (e > 0 ? 7 : 8), C.azure, (e > 0 ? "frontRocker" : "backRocker") + (s > 0 ? "B" : "A"));
    }
    const legs = (e: number) => {
      for (const s of sides) {
        const { a, k } = pins(s, e), z = e > 0 ? 8 : 9, dir = heading(a, k), end = at(a, FOOT - 1, dir), up: V3 = [-Math.cos(dir), -Math.sin(dir), 0], tag = (e > 0 ? "front" : "back") + (s > 0 ? "B" : "A");
        if (e > 0) b.longPin([...a, s * 8]);
        b.bar(11, at(a, -1, dir), end, s * z, C.magenta, tag).pin([...k, s * (z - 0.5)]);
        // the corner piece: its two pins on the side go into the leg, the two below into the foot
        b.add("cornerPins", [...end, s * (z - 1)], { rot: orient([up[1] * s, -up[0] * s, 0], up) });
        b.beam(7, [...at(a, FOOT, dir), s * 2], orient([0, 0, s], [up[1] * s, -up[0] * s, 0]), C.azure, tag + "Foot");
      }
    };
    b.step("Front legs", "Two long legs, each with a wide foot that reaches in under the hub.",
      ["Press the 2 side pins of a grey corner piece into the last hole and the third hole from the end of a magenta Beam 11.", "Press its other 2 pins into the second and the fourth hole of an azure Beam 7: the foot. One hole of it reaches out under the leg and three reach the other way. Build a second leg exactly like it.",
        "Turn the foot inwards. Push a long smooth pin through the second hole from the top of each leg and into the end of the crank. 1 hole of it stays free on the outside.", "Join the seventh hole from the top to the lower end of the front rocker with a smooth pin."],
      { mechanism: "lambda", check: "The long ends of both feet point to the middle.", tip: "The crank only goes round, but the end of the leg goes back along the floor, then <b>up and forwards</b> through the air. Chebyshev's leg has the same three moving bars in other lengths, and more bars to bring the motion down to a foot. This one has fewer parts and a rounder path, so the body rises and sinks by about 6 mm in every step." });
    legs(1);
    b.step("Back legs", "Two more legs, on the same cranks. Now it stands by itself.",
      ["Build two more legs in the same way, but with the corner piece in the first and the third hole of the foot: nothing of these feet reaches out under the leg.", "Turn the foot inwards again and press the second hole from the top of each leg onto the free end of the long pin in the crank.", "Join the seventh hole from the top to the lower end of the back rocker with a smooth pin.", "Set it down on its feet."],
      { check: "With one crank up and the other down, all four feet touch the table.", tip: "The front and the back leg share a crank, but they lean opposite ways, like mirror images: while one pushes along the floor, the other swings. The left side is <b>half a turn behind</b>, so a front foot always stands together with the back foot across from it." });
    legs(-1);
  },
  camera: { pos: [23, 21, 34], target: [0, 7, 0] },
  done: "Every part is in. Lift it up and turn one large gear slowly by hand: one foot goes back while the other swings forwards. Before it walks, turn the right crank straight up and the left one straight down.",
  controls: [{ port: "A", label: "Left legs, motor A", min: -1080, max: 1080 }, { port: "B", label: "Right legs, motor B", min: -1080, max: 1080 }],
  demos: [
    { caption: "Both motors, three turns each: one turn of the cranks, two steps forwards.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, -1080, 0, velocity=500)" },
    { caption: "Only the left legs walk. The right side stands on both its feet, and the robot turns a little to the right.", code: "await motor.run_for_degrees(port.A, 1080, 500)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery, and about half of the weight.", tags: ["hub"] },
    { name: "Frame", group: "Body", job: "Three beams on each side, held together by the T-beams. The two lower ones carry the crank's axle, with the gears between them.", tags: ["topA", "topB", "lowA", "lowB", "outA", "outB"] },
    { name: "Left motor", group: "Drive", port: "A", job: "Works both left legs." },
    { name: "Right motor", group: "Drive", port: "B", job: "Works both right legs." },
    { name: "Gears", group: "Drive", job: "12 teeth drive 36: a third of the speed and three times the twist.", steps: ["Gears"] },
    { name: "Cranks", group: "Legs", job: "1 hole long. Each moves a front and a back leg. The two stand half a turn apart.", tags: ["crankA", "crankB"] },
    { name: "Rockers", group: "Legs", job: "5 holes from pin to pin. Each guides the knee of its leg along an arc.", tags: ["frontRockerA", "frontRockerB", "backRockerA", "backRockerB"] },
    { name: "Front legs", group: "Legs", job: "From the crank past the rocker to the foot. The wide foot keeps the robot from tipping while only two feet stand.", steps: ["Front legs"] },
    { name: "Back legs", group: "Legs", job: "The front legs' mirror images, on the same crank pins.", steps: ["Back legs"] },
  ],
  readouts: w => {
    const p = pose(w), t = Math.round(Math.abs(p.right));
    return [{ label: "From the start", value: `${Math.round(Math.hypot(p.x, p.z))} mm` }, { label: "Turned", value: t ? `${t}° to the ${p.right > 0 ? "right" : "left"}` : "0°" }];
  },
  programs: [
    {
      title: "Ten steps", goal: "Walk about 22 cm straight ahead and stop on all four feet.", desc: "Both motors turn by the same amount, so the two sides stay half a turn apart.",
      ideas: ["motor_pair", "gear ratio"],
      uses: [{ sig: "motor_pair.move_for_degrees(pair, degrees, 0, velocity=…)", desc: "turn both motors this far, at the same speed" }],
      code: `from hub import port, light_matrix
import motor_pair, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)

# Start with the right crank up and the left crank down.
# One step is half a turn of the cranks. The motors turn 3 times as far.
# These legs walk against the turning of the cranks: where wheels
# would roll forwards they walk backwards. So minus is forwards.
STEP = -180 * 3

async def main():
    light_matrix.write("10")
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 10 * STEP, 0, velocity=700)

runloop.run(main())
`,
      check: w => { const p = pose(w), far = 10 * STEP_MM; return ready(w) ?? (Math.abs(p.x - far) < 25 && Math.abs(p.z) < 20 ? undefined : `It walked ${Math.round(p.x)} mm ahead and ${Math.round(Math.abs(p.z))} mm sideways.`); },
    },
    {
      title: "Round the corner", goal: "Walk four steps, turn right by about 90°, and walk four more.", desc: "To turn, the right side stands still on both its feet and only the left legs walk. The hub measures how far it has turned.",
      ideas: ["while", "yaw", "feedback"],
      uses: [{ sig: "motion_sensor.tilt_angles()[0]", desc: "how far the hub has turned, in tenths of a degree; to the right is negative" }, { sig: "motor.run_for_degrees(port, degrees, velocity)", desc: "turn one motor this far" }],
      code: `from hub import port, light_matrix, motion_sensor
import motor, motor_pair, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)
STEP = -180 * 3

async def walk(steps):
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, steps * STEP, 0, velocity=700)

async def main():
    motion_sensor.reset_yaw(0)
    light_matrix.write("GO")
    await walk(4)
    light_matrix.write("R")
    # One whole turn of the left crank turns the robot by about 11 degrees.
    while motion_sensor.tilt_angles()[0] > -850:
        await motor.run_for_degrees(port.A, 1080, 900)
    light_matrix.write("GO")
    await walk(4)
    print("turned", -motion_sensor.tilt_angles()[0] / 10, "degrees")

runloop.run(main())
`,
      check: w => { const p = pose(w); return ready(w) ?? (Math.abs(p.right - 90) > 12 ? `It turned ${Math.round(p.right)}° to the right.` : p.x < 100 ? `It only came ${Math.round(p.x)} mm ahead before and in the corner.` : p.z < 80 ? `It only came ${Math.round(p.z)} mm round the corner.` : undefined); },
    },
    {
      title: "Turn on the spot", goal: "Turn right by about 90° and stay within 3 cm of where it stood.", desc: "The left legs walk forwards and the right legs backwards. First the left crank has to move on by half a turn. Without that, the two front feet would lift together and then the two back ones: it would rock to and fro and hardly turn.",
      ideas: ["phase", "while"],
      uses: [{ sig: "motor_pair.move_for_degrees(pair, degrees, 100, …)", desc: "steering 100: the two motors work against each other" }],
      code: `from hub import port, light_matrix, motion_sensor
import motor, motor_pair, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)
HALF = 180 * 3          # half a turn of a crank

async def main():
    motion_sensor.reset_yaw(0)
    light_matrix.write("R")
    # both cranks up: now the legs are in step for going opposite ways
    await motor.run_for_degrees(port.A, HALF, 500)
    while motion_sensor.tilt_angles()[0] > -900:
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, -HALF, 100, velocity=900)
    # and back, ready to walk; this undoes a few degrees
    await motor.run_for_degrees(port.A, -HALF, 500)
    print("turned", -motion_sensor.tilt_angles()[0] / 10, "degrees")

runloop.run(main())
`,
      check: w => { const p = pose(w), d = Math.hypot(p.x, p.z); return ready(w) ?? (Math.abs(p.right - 90) > 12 ? `It turned ${Math.round(p.right)}° to the right.` : d > 30 ? `It ended ${Math.round(d)} mm from where it stood.` : undefined); },
    },
  ],
});
export default walker;
