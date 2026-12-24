import { type Model } from "../library/build";
import { r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * The buggy's base with a force sensor in front, and two bent beams on its button: the feelers. The base's side beams are at y = Y.
 * The sensor's cable comes out in the middle of its back, so two L-beams hold it, one on each side, and a Beam 1 on each keeps it
 * 2 holes away from the hub.
 */
const Y = 3.5, SENSOR = 10, SIDES = [-1, 1];
/** The pen: four walls, `T` thick, with a gap in the one on the right. */
const T = 2, H = 7, PEN = { x0: -22, x1: 46, z0: -34, z1: 34 }, GAP = [-2, 34];
const walls: [V3, { x: number; z: number }][] = [
  [[PEN.x1 + T / 2, H / 2, 0], { x: T, z: PEN.z1 - PEN.z0 + 2 * T }],
  [[PEN.x0 - T / 2, H / 2, 0], { x: T, z: PEN.z1 - PEN.z0 + 2 * T }],
  [[(PEN.x0 + PEN.x1) / 2, H / 2, PEN.z0 - T / 2], { x: PEN.x1 - PEN.x0, z: T }],
  [[(PEN.x0 + GAP[0]) / 2, H / 2, PEN.z1 + T / 2], { x: GAP[0] - PEN.x0, z: T }],
  [[(GAP[1] + PEN.x1) / 2, H / 2, PEN.z1 + T / 2], { x: PEN.x1 - GAP[1], z: T }],
];
/** Where it is, in holes from its start (forwards, to the right), and how far it has turned to the left, in degrees. */
const went = (w: World) => { const e = w.bodyMatrix(w.mech.root).elements; return { x: e[12], z: e[14], yaw: (Math.atan2(-e[2], e[0]) * 180) / Math.PI }; };
const PRE = "from hub import port, light_matrix, motion_sensor\nimport motor_pair, force_sensor, runloop\n\nmotor_pair.pair(motor_pair.PAIR_1, port.A, port.B)\n\n";
const TURN = `async def turn_right(degrees):
    motion_sensor.reset_yaw(0)
    await runloop.sleep_ms(100)          # give the hub a moment to reset
    motor_pair.move(motor_pair.PAIR_1, 100, velocity=250)
    while motion_sensor.tilt_angles()[0] > -degrees * 10:
        await runloop.sleep_ms(10)
    motor_pair.stop(motor_pair.PAIR_1)

`;
const DRIVE = `async def drive(cm):
    """Drive until something touches the feelers, but no further than this."""
    motor.reset_relative_position(port.B, 0)
    motor_pair.move(motor_pair.PAIR_1, 0, velocity=400)
    touched = False
    while not touched and motor.relative_position(port.B) < cm / 17.6 * 360:   # one turn is 17.6 cm
        await runloop.sleep_ms(10)
        touched = force_sensor.pressed(port.D)
    motor_pair.stop(motor_pair.PAIR_1)
    return touched

`;
const BACK = `async def back_off():
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, -160, 0, velocity=400)   # 8 cm

`;

export const beetle = robot({
  id: "beetle", name: "Beetle", time: "about 30 min", level: "Beginner",
  blurb: "It has no eyes, only two feelers on a button. When they touch something, it backs off, turns and tries another way.",
  build: b => {
    b.base();
    b.step("Force sensor", "The sensor sits in front of the hub. It is a button that feels how hard it is pushed.",
      ["The front of the hub, the end with the USB socket, has two columns of three holes. Push a black pin into the lowest hole and one into the middle hole of each column.", "Hold the force sensor with the side that has no holes facing up. Its back has two holes, one on each side of the cable. Push the short end of a long pin into each, up to the ring.", "Slide a Beam 1, a beam with one hole, onto each long pin, up to the sensor.", "Take 2 yellow L-beams 2×4. Hold each one with its long leg up and its short leg pointing to the middle. Press the end hole of the short leg onto the long pin.", "Hold the sensor with its button to the front and press both L-beams onto the pins of the hub: the corner hole onto the lower pin, the hole above it onto the upper one."],
      { check: "The button points straight ahead, and the sensor can't swing. The cable comes out between the two L-beams.", tip: "<b>A button with a scale:</b> the sensor doesn't only know whether it is pushed. It measures how hard, up to 10 newtons, about the weight of a full one-litre bottle." });
    for (const s of SIDES) {
      for (const y of [Y, Y + 1]) b.pin([5.5, y, s * 2], "x");
      b.add("longPin", [7, Y, s], { rot: orient([0, 0, 1], [0, 1, 0]) }).beam(1, [7, Y, s], orient([0, 0, 1], [0, 1, 0]), PLASTIC.lightGrey);
      b.add("lbeam", [6, Y, s * 2], { rot: orient([0, 0, -s], [0, 1, 0]), args: { a: 2, b: 4, color: PLASTIC.yellow } }, s < 0 ? "holdL" : "holdR");
    }
    b.add("force", [SENSOR, Y, 0], { args: { port: "D" } }, "sensor");

    b.step("Feelers", "Two bent beams on the button. Whatever touches one of them pushes the button.",
      ["Push an axle 3 into the cross hole of the button, 1 hole deep.", "Take 2 double-bent beams. Each has a cross hole at both ends. Slide the end of the longer straight part of one onto the axle, up to the button, so that the beam points to the beetle's right and its other end points up.", "Slide the second one on in front of it, pointing to the left, its other end up as well."],
      { check: "Push the feelers in the middle: the button goes in, and comes out again when you let go.", tip: "<b>Wide feelers</b> also find what the button alone would miss. A push far out at a tip bends the axle to the side as well, so the real button feels it less than a push near the middle." });
    b.add("axle", [SENSOR + 4, Y, 0], { rot: orient([0, 0, -1], [0, 1, 0]), args: { length: 3 } }, "feelAxle");
    for (const s of [1, -1]) b.add("bent", [SENSOR + (s > 0 ? 4 : 5), Y, s * 8], { rot: orient([0, 0, -s], [0, 1, 0]), args: { kind: "double" } }, s < 0 ? "feelL" : "feelR");

    for (const [pos, size] of walls) b.add("block", pos, { args: { ...size, y: H, color: PLASTIC.wood }, prop: true });
  },
  camera: { pos: [30, 26, 34], target: [3, 3.5, 0] },
  programCamera: { pos: [44, 92, 92], target: [14, 0, 6] },
  done: "Every part is in. Push the beetle over the table by hand, up to a book: the feelers touch it before anything else does. Then build it a pen from books or boxes, with a gap in one side.",
  controls: [{ port: "A", label: "Left wheel, motor A", min: -360, max: 360, from: "Drive wheels" }, { port: "B", label: "Right wheel, motor B", min: -360, max: 360, from: "Drive wheels" }],
  demos: [
    { from: "Drive wheels", caption: "Both wheels turn by the same amount, so it drives straight: out and back.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=360)\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, -360, 0, velocity=360)" },
    { from: "Feelers", caption: "Forwards until the feelers touch the wall, then back to where it was.", code: "motor_pair.move(motor_pair.PAIR_1, 0, velocity=400)\nawait runloop.until(lambda: force_sensor.pressed(port.D))\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, -500, 0, velocity=400)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. It also knows how far the beetle has turned.", tags: ["hub"] },
    { name: "Side beams", group: "Body", job: "The chassis. The motors and the front legs hang on them.", steps: ["Side beams"] },
    { name: "Left motor", group: "Drive", port: "A", job: "Turns the left wheel." },
    { name: "Right motor", group: "Drive", port: "B", job: "Turns the right wheel." },
    { name: "Drive wheels", group: "Drive", job: "56 mm across, so one turn rolls 176 mm.", steps: ["Drive wheels"] },
    { name: "Front wheels", group: "Drive", job: "They carry the front and turn freely.", steps: ["Front wheels"] },
    { name: "Force sensor", group: "Touch", port: "D", job: "Feels when something pushes its button, and how hard. Two yellow L-beams hold it in front of the hub.", tags: ["sensor", "holdL", "holdR"] },
    { name: "Feelers", group: "Touch", job: "Reach 7 cm to each side, so that a wall in front touches them first.", tags: ["feelL", "feelR", "feelAxle"] },
  ],
  readouts: (w: World, _m: Model) => {
    const { yaw } = went(w), f = w.force("D");
    return [{ label: "Feelers", value: f > 0.2 ? "touching" : "free" }, { label: "It points", value: Math.abs(yaw) < 0.5 ? "the way it started" : `${r0(Math.abs(yaw))}° to the ${yaw > 0 ? "left" : "right"}` }];
  },
  programs: [
    {
      title: "Up to the wall", goal: "Drive until the feelers touch the wall, and stop there.",
      desc: "The program doesn't know how far the wall is. It drives and asks the button again and again, until something pushes it. Give the real beetle a wall that stays where it is, such as a heavy book.",
      ideas: ["sensor", "while", "stop"],
      uses: [{ sig: "force_sensor.pressed(port)", desc: "True while something pushes the button" }],
      code: `${PRE.replace(", motion_sensor", "")}async def main():
    light_matrix.write("GO")
    motor_pair.move(motor_pair.PAIR_1, 0, velocity=400)
    while not force_sensor.pressed(port.D):
        await runloop.sleep_ms(10)
    motor_pair.stop(motor_pair.PAIR_1)
    light_matrix.write("!")
    print("force", force_sensor.force(port.D) / 10, "newtons")

runloop.run(main())
`,
      check: w => (w.force("D") > 0.2 ? (Math.abs(went(w).yaw) < 3 ? undefined : "It touches something, but not the wall in front.") : "The feelers don't touch the wall."),
    },
    {
      title: "Three walls", goal: "Touch three walls, one after the other, and end up clear of all of them.",
      desc: "After each touch it has to back off first, because the feelers would catch on the wall if it turned at once. Then it turns a quarter to the left and drives on, until it has touched three. The hub measures the turn by itself.",
      ideas: ["for", "function", "yaw"],
      uses: [{ sig: "motion_sensor.tilt_angles()[0]", desc: "how far the hub has turned since reset_yaw, in tenths of a degree; to the left is plus" }],
      code: `${PRE}async def drive_to_wall():
    motor_pair.move(motor_pair.PAIR_1, 0, velocity=400)
    while not force_sensor.pressed(port.D):
        await runloop.sleep_ms(10)
    motor_pair.stop(motor_pair.PAIR_1)

${BACK}${TURN.replace("right", "left").replace("_1, 100,", "_1, -100,").replace("> -degrees", "< degrees")}async def main():
    for wall in range(3):
        light_matrix.write(str(wall + 1))
        await drive_to_wall()
        await back_off()
        await turn_left(90)

runloop.run(main())
`,
      check: w => { const { yaw } = went(w), off = Math.abs(((yaw + 90 + 540) % 360) - 180); return w.force("D") > 0.2 ? "The feelers still touch a wall." : off < 12 ? undefined : "It hasn't turned three quarters of the way round."; },
    },
    {
      title: "The way out", goal: "Find the gap in the pen and drive out through it.",
      desc: "It has no map. It turns a bit more than a quarter after each touch, so it comes to a new place every time. This pen is 54 cm wide inside, too small to drive 60 cm in a straight line, so after 60 cm without a touch it must be out. In a pen of your own it may take more touches, or fewer. Make the gap at least 25 cm wide: the wheels stand out a little further than the feelers. If the pen is larger, make FREE larger. Change TURN when it keeps coming back to the same places, but keep it under 170.",
      ideas: ["function that answers", "while", "trial and error"],
      uses: [{ sig: "if not await drive(FREE)", desc: "drive() answers True when it touched something, False when it has come that far without a touch" }, { sig: "motor.relative_position(port.B)", desc: "how far the right wheel has turned since reset_relative_position, in degrees" }],
      code: `${PRE.replace("import motor_pair", "import motor, motor_pair")}TURN = 110       # degrees to the right after each touch
FREE = 60        # cm without a touch: it must be out

${DRIVE}${BACK}${TURN}async def main():
    for touches in range(20):
        light_matrix.write(str(touches))
        if not await drive(FREE):
            print("out after", touches, "touches")
            return
        await back_off()
        await turn_right(TURN)
    print("still inside")

runloop.run(main())
`,
      check: w => { const { x, z } = went(w); return z > PEN.z1 + 10 || z < PEN.z0 - 10 || x > PEN.x1 + 10 || x < PEN.x0 - 10 ? undefined : "It is still in the pen."; },
    },
    {
      title: "Wander", type: "Sandbox", goal: "No goal. After each touch it turns by a different amount.",
      desc: "The hub draws the turn at random, so no two runs are the same. It stops after ten touches, or after 60 cm without one. Change the two numbers in randint, or how far it backs off.",
      ideas: ["random", "anything"], uses: [{ sig: "random.randint(60, 170)", desc: "a whole number from 60 to 170, a different one each time" }],
      code: `import random
${PRE.replace("import motor_pair", "import motor, motor_pair")}${DRIVE}${BACK}${TURN}async def main():
    for touches in range(10):
        light_matrix.write(str(touches))
        if not await drive(60):
            break
        await back_off()
        await turn_right(random.randint(60, 170))

runloop.run(main())
`,
    },
  ],
});
export default beetle;
