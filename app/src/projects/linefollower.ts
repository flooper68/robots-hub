import * as THREE from "three";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot, type Robot } from "./build";

/** The nose: a Frame 5×7 lying flat in front of the hub, its middle at x = 8, level with the side beams. */
const NOSE = 8;
/** The front wheels' axle, under the last holes at the frame's sides. */
const FRONT = NOSE + 1;
/** The colour sensor's middle, one hole in front of the frame and one to the right of the robot's middle: over the right edge of the line. */
const EYE = { x: NOSE + 4, z: 1 };

/** Where the robot stands when a program starts, so that the whole track is in view. */
const START = -24;
// The track, 16 mm wide: straight on, a quarter turn to the left, a quarter turn to the right, straight to a red strip.
const WIDE = 2, R = 26, BEND = 0, END = 14;
const FINISH: [number, number] = [BEND + 2 * R + END + 1, -2 * R];
function track(b: Robot) {
  const strip = (x0: number, x1: number, z: number, wide = WIDE, color: string = PLASTIC.black) => b.add("tape", [(x0 + x1) / 2, 0, z], { prop: true, args: { x: x1 - x0, z: wide, color } });
  const bend = (x: number, from: number) => b.add("tape", [x, 0, -R], { prop: true, args: { r: R, w: WIDE, from, to: from + 90, color: PLASTIC.black } });
  strip(START - 8, BEND, 0);
  bend(BEND, 270);
  bend(BEND + 2 * R, 90);
  strip(BEND + 2 * R, FINISH[0] - 1, FINISH[1]);
  strip(FINISH[0] - 1, FINISH[0] + 1, FINISH[1], 10, PLASTIC.red);
}

/** How far the spot the sensor looks at is from the middle of the red strip, in mm. */
const toFinish = (w: World) => {
  const p = new THREE.Vector3(EYE.x, 0, EYE.z).applyMatrix4(w.bodyMatrix(w.mech.root));
  return Math.hypot(p.x - FINISH[0], p.z - FINISH[1]) * 8;
};
/** How far the robot has driven, in mm: the two wheels' average. Along the line it is about 805. */
const driven = (w: World) => { const { A, B } = w.hub.angles(); return ((B - A) / 720) * 56 * Math.PI; };
const arrived = (w: World) => {
  const d = toFinish(w);
  if (d >= 80) return `It stopped ${Math.round(d / 10)} cm from the red strip.`;
  if (driven(w) >= 900) return `It drove ${Math.round(driven(w) / 10)} cm to get there. Along the line it is about 80 cm, so it left the line on the way.`;
  // one that loses the line in the second bend can still run into the strip, but askew: along the line it gets there nearly straight
  const e = w.bodyMatrix(w.mech.root).elements, askew = Math.abs(Math.atan2(-e[2], e[0])) * 180 / Math.PI;
  return askew < 30 ? undefined : `It reached the strip ${Math.round(askew)}° askew, so it came across the floor and not along the line.`;
};

const PRE = "from hub import port, light_matrix\nimport color_sensor, motor_pair, runloop\n\nmotor_pair.pair(motor_pair.PAIR_1, port.A, port.B)\n\n";

export const linefollower = robot({
  id: "linefollower", name: "Line follower", time: "about 30 min", level: "Intermediate",
  blurb: "Drives along a black line. One colour sensor looks down at the line's edge and tells it which way to steer.",
  build: b => {
    const y = b.base({ front: false });
    b.step("Nose", "A frame between the side beams, in front of the hub. It will carry the sensor and the front wheels.",
      ["Push 2 black pins into the front of the hub, into the lowest hole of each of its two columns.", "Lay the black Frame 5×7 flat between the side beams, its long sides across the robot.", "Slide it back onto the two pins: they go into the outer two of the three holes in its back edge."],
      { check: "The frame is level with the side beams and touches the hub.", tip: "<b>A frame can't fold:</b> it is one piece. The sensor on its front edge therefore stays at the same height above the floor." });
    for (const z of [-2, 2]) b.pin([5.5, y, z], "x");
    b.add("frame", [NOSE, y, 0], { rot: orient([0, 0, 1], [1, 0, 0]), args: { l: 7, w: 5 } }, "nose");

    b.step("Front legs", "Two legs on each side, for the axles of the front wheels.",
      ["Push a black pin into the outside of each side beam, fourth hole from the front.", "Take 2 azure L-beams 3×5. Push a smooth long pin (beige) into the corner hole of each and a long pin (blue) into the next hole of its long leg, so that 2 holes' length sticks out. Make them mirror images: on the robot both pins point inwards.", "Hang a yellow Beam 3 by its end hole on each beige pin.", "Press an L-beam onto the outside of each side beam: short leg down, corner at the front. The blue pin goes through the side beam's front hole into the frame. The beige one is in front of the side beam and goes through the Beam 3 into the frame."],
      { check: "The Beam 3 hangs beside the short leg of the L-beam, and their bottom holes are in line. The frame no longer moves.", tip: "<b>Long pins</b> hold three layers together: here the L-beam, the side beam and the frame." });
    for (const s of [-1, 1]) {
      b.pin([5, y, s * 4.5]);
      b.add("lbeam", [FRONT, y, s * 5], { rot: orient([0, -1, 0], [-1, 0, 0]), args: { a: 3, b: 5, color: PLASTIC.azure } });
      for (const x of [FRONT - 1, FRONT]) b.longPin([x, y, s * 4]);
      b.beam(3, [FRONT, y, s * 4], [0, 0, -Math.PI / 2], PLASTIC.yellow);
    }

    b.step("Front wheels", "Two small wheels that turn freely.",
      ["Slide a small wheel onto each grey Axle 5, between two half bushes, at one end.", "Push each axle from outside through the bottom holes of both legs.", "Push a bush onto its inner end."],
      { mechanism: "wheel", check: "All four wheels touch the table. The small ones spin freely and don't slide out.", tip: "<b>In a bend</b> the front wheels are pushed sideways a little and have to skid. Narrow wheels do that easily." });
    for (const s of [-1, 1]) {
      b.axle(5, [FRONT, 1.5, s * 5]).bush([FRONT, 1.5, s * 3]);
      for (const z of [5.75, 7.25]) b.add("halfBush", [FRONT, 1.5, s * z]);
      b.add("wheel", [FRONT, 1.5, s * 6.5], { args: { d: 24, w: 7 } }, s < 0 ? "frontA" : "frontB");
    }

    b.step("Colour sensor", "The eye: it looks straight down, 8 mm above the floor.",
      ["Push 2 black pins into the front edge of the frame: into the middle hole and the one to its right, seen from behind the robot.", "Hold the colour sensor with its eye down and its cable up. Two opposite sides have two holes each: press one of them onto the pins."],
      { check: "There is a gap of about 8 mm under the sensor. It sits one hole to the right of the robot's middle.", tip: "<b>Why off the middle?</b> The robot follows the right edge of the line, not the line itself. With the sensor one hole to the right, the robot's middle is over the middle of a line 16 mm wide." });
    for (const z of [0, 2]) b.pin([NOSE + 2.5, y, z], "x");
    b.add("colour", [EYE.x, y, EYE.z], { rot: orient([0, -1, 0], [0, 0, 1]), args: { port: "D" } }, "eye");
    track(b);
  },
  start: { x: START },
  camera: { pos: [-20, 22, 34], target: [2, 3, 0] },
  done: "Every part is in. Push it along by hand and see how close the sensor stays to the floor. For a real track, stick black tape about 16 mm wide on a pale floor, in short pieces through wide bends, 20 cm in radius or more. Put a red strip across the end. Start with the sensor over the right edge of the line.",
  controls: [{ port: "A", label: "Left wheel, motor A", min: -360, max: 360, from: "Drive wheels" }, { port: "B", label: "Right wheel, motor B", min: -360, max: 360, from: "Drive wheels" }],
  demos: [
    { from: "Drive wheels", caption: "Both wheels forwards by the same amount: it drives straight.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 180, 0, velocity=360)\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, -180, 0, velocity=360)" },
    { from: "Colour sensor", caption: "Turning on the spot: the sensor is 128 mm in front of the drive wheels, so a small turn swings it well to the side.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 40, 100, velocity=100)\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, -80, 100, velocity=100)\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, 40, 100, velocity=100)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. The side beams and the nose are pinned to it.", tags: ["hub"] },
    { name: "Side beams", group: "Body", job: "The chassis. The motors hang on them.", steps: ["Side beams"] },
    { name: "Nose", group: "Body", job: "A frame that holds the sensor out in front and joins the two sides.", tags: ["nose"] },
    { name: "Left motor", group: "Drive", port: "A", job: "Turns the left wheel. Faster than the right one, it steers to the right." },
    { name: "Right motor", group: "Drive", port: "B", job: "Turns the right wheel. Faster than the left one, it steers to the left." },
    { name: "Drive wheels", group: "Drive", job: "56 mm across. The difference between their speeds steers the robot.", steps: ["Drive wheels"] },
    { name: "Front wheels", group: "Drive", job: "They carry the front and turn freely.", steps: ["Front wheels"] },
    { name: "Colour sensor", group: "Sensors", port: "D", job: "Shines light on the floor and measures how much comes back: little from the black line, a lot from a white floor, about half on the edge." },
  ],
  programs: [
    {
      title: "Light and dark", goal: "Find the number halfway between the line and the floor, and end where it began.", desc: "Swing the sensor across the line in small steps. Keep the darkest and the brightest reading.",
      ideas: ["for", "min and max", "reflection"],
      uses: [{ sig: "color_sensor.reflection(port.D)", desc: "how much light comes back: near 0 from black, near 100 from white" }],
      code: `${PRE}async def main():
    dark, bright = 100, 0
    # 10 small steps to the right, 20 to the left, 10 back
    for steps, degrees in ((10, 4), (20, -4), (10, 4)):
        for i in range(steps):
            await motor_pair.move_for_degrees(motor_pair.PAIR_1, degrees, 100, velocity=100)
            light = color_sensor.reflection(port.D)
            dark = min(dark, light)
            bright = max(bright, light)
    middle = (dark + bright) // 2
    light_matrix.write(str(middle))
    print("dark", dark, "bright", bright, "middle", middle)

runloop.run(main())
`,
      // the edge alone reads 62: a sensor that hasn't been over both the line and the floor doesn't get to 53
      check: w => {
        const e = w.bodyMatrix(w.mech.root).elements, off = Math.hypot(e[12] - START, e[14]) * 8, yaw = Math.abs(Math.atan2(-e[2], e[0])) * 180 / Math.PI, shown = Number(w.hub.matrix || NaN);
        if (off > 10 || yaw > 3) return `It ended ${Math.round(off)} mm away and ${Math.round(yaw)}° from how it began.`;
        return shown > 47 && shown < 59 ? undefined : `The hub shows "${w.hub.matrix}", which isn't halfway between the line and the floor.`;
      },
    },
    {
      title: "Left, right, left", goal: "Follow the line to the red strip and stop within 8 cm of it.", desc: "Dark: steer right, off the line. Light: steer left, back to it. It feels its way along the edge in many small corrections. EDGE is the number the first program showed: on a real floor, put your own there.",
      ideas: ["while", "if / else", "threshold"],
      uses: [{ sig: "color_sensor.color(port.D)", desc: "the colour as a number: 9 is red" }, { sig: "motor_pair.move(pair, steering, velocity=…)", desc: "drive until told otherwise; positive steering is to the right" }],
      code: `${PRE}EDGE = 53        # halfway between line and floor: the number from "Light and dark"
RED = 9

async def main():
    while color_sensor.color(port.D) != RED:
        if color_sensor.reflection(port.D) < EDGE:
            motor_pair.move(motor_pair.PAIR_1, 40, velocity=200)     # dark: to the right
        else:
            motor_pair.move(motor_pair.PAIR_1, -40, velocity=200)    # light: to the left
        await runloop.sleep_ms(10)
    motor_pair.stop(motor_pair.PAIR_1)
    light_matrix.write("END")

runloop.run(main())
`,
      check: arrived,
    },
    {
      title: "Smooth", type: "Challenge", goal: "Follow the line to the red strip in less than 8 seconds.", desc: "Steer a little when it is a little off the edge, and more when it is further off. Then try GAIN 0.3: it steers too weakly for the bends. With GAIN 4 it swings from side to side and loses the line. When it has lost the line, press Stop.",
      ideas: ["error", "gain", "proportional control"],
      uses: [{ sig: "steering = error * GAIN", desc: "error: how far the light is from the middle. GAIN: how strongly it answers" }],
      code: `${PRE}EDGE = 53        # the number from "Light and dark"
GAIN = 1.0
RED = 9

async def main():
    while color_sensor.color(port.D) != RED:
        error = EDGE - color_sensor.reflection(port.D)    # positive: too dark
        motor_pair.move(motor_pair.PAIR_1, int(error * GAIN), velocity=300)
        await runloop.sleep_ms(10)
    motor_pair.stop(motor_pair.PAIR_1)
    light_matrix.write("END")

runloop.run(main())
`,
      check: w => arrived(w) ?? (w.hub.time < 8 ? undefined : `It took ${w.hub.time.toFixed(1)} seconds.`),
    },
  ],
});
export default linefollower;
