import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import { robot, type Robot } from "./build";
import type { V3 } from "./types";

/**
 * A tray that tips to and fro about the z axis. Balls lie loose on it. Two walls along its long sides (z ±5) and two
 * slanted ones across it make a parallelogram: at the right end the farthest corner is at the back, at the left end at
 * the front. So a ball that rolls down to an end is led over to the other side, and it goes round, seen from above
 * against the clock. Nothing else pushes it.
 *
 * A plate has holes that a slow ball stays in, so a sheet of paper lies on it.
 */
const Q = Math.PI / 2;
const UP: V3 = [0, 1, 0], RIGHT: V3 = [1, 0, 0], LEFT: V3 = [-1, 0, 0], BACK: V3 = [0, 0, -1], FRONT: V3 = [0, 0, 1];
/** How high the axis is, which is also the middle of the tray's plate, how high the walls are, and half a ball. */
const Y = 9.5, WALL = Y + 1, BALL = 19 / 16;
/** Where a ball comes to rest when the tray is tipped to the right. On the left it is the opposite corner. */
const CORNER: [x: number, z: number] = [5.37, -3.31];
const HUB = { x: 1, y: 4.5, z: 8.5 };

/** A sensor beyond one end of the tray, looking back into the far corner over the end of the slanted wall. `s`: 1 on the right. */
const eye = (b: Robot, s: 1 | -1, port: string, tag: string) => {
  for (const z of [-4, -2]) {
    for (const x of [5, 7]) b.pin([x * s, Y - 0.5, z * s], "y");
    b.beam(7, [5 * s, Y - 1, z * s], s > 0 ? [Q, 0, 0] : [Q, 0, Math.PI], C.azure);
    b.add("longPin", [11 * s, Y, z * s], { rot: [Q, 0, 0] });
  }
  b.beam(3, [11 * s, Y, -4 * s], orient([0, 0, s], RIGHT), C.yellow);
  b.add("colour", [11 * s, Y + 2, -3 * s], { rot: orient([-s, 0, 0], FRONT), args: { port } }, tag);
};

const NAMES = ["The ball", "The second ball"];
/** Every ball that was on the tray from the start has made so many rounds, and none has fallen off. */
const round = (w: World, n: number) => {
  const laps = w.rounds?.laps ?? [], fell = laps.findIndex(l => l.fell);
  if (fell >= 0) return `${NAMES[fell]} fell off the tray. Tip it less far, or more slowly.`;
  const k = laps.findIndex(l => l.since === 0 && l.at.length < n);
  if (k < 0) return undefined;
  const done = laps[k].at.length, less = laps[k].turns < -0.5;
  return less ? `${NAMES[k]} went round the wrong way. Give it more time to roll down before the tray tips back.`
    : `${NAMES[k]} made ${done ? `only ${done} round${done === 1 ? "" : "s"}` : "no whole round"}, not ${n}. ${done ? "Does the tray tip to both sides often enough, and does it wait until the ball has rolled down?" : "Tip the tray to one side, wait until the ball is there, and then tip it to the other."}`;
};
/** Seconds from the start until the first ball had made so many rounds, or for its last ones. */
const last = (w: World, n: number) => { const at = w.rounds!.laps[0].at; return at[at.length - 1] - at[at.length - 1 - n]; };

const HEAD = `TILT = 8       # degrees
SPEED = 100    # degrees a second`;

export const seesaw = robot({
  id: "seesaw", name: "Ball seesaw", time: "about 40 min", level: "Beginner+", engine: "dynamic",
  blurb: "A tray tips to and fro, and the balls on it go round and round. Two sensors can tell the hub when to tip it.",
  build: b => {
    b.step("Plate and motor", "A large motor stands at the back. Its rotor faces you and will tip the tray.",
      ["Lay a base plate 11×19 down, a short side towards you.",
        "Count the rows of holes from the back, the row along the edge first. The second and the fourth row have nine holes each. Push the short end of a blue long pin into the 3rd and the 7th hole of the second row, up to the ring, and a black pin into the 3rd and the 7th hole of the fourth.",
        "Press two yellow Beams 3 onto them, each onto a long pin and the black pin in front of it.",
        "Take a large motor. Lay its cable forwards between the two yellow beams, then stand the motor on the two long pins, its rotor at the top and facing you.",
        "Turn the rotor until its mark is in line with the one on the motor. That is the motor's zero.",
        "Push a black pin into the left and the right hole of the rotor. Press the 2nd and the 4th hole of a magenta Beam 5 onto them."],
      { check: "The magenta beam is level." });
    b.add("frame", [0, 0.5, -1], { rot: orient(BACK, RIGHT), args: { l: 19, w: 11 } }, "base");
    for (const x of [-2, 2]) b.add("longPin", [x, 1.5, -9], { rot: [Q, 0, 0] }).pin([x, 1, -7], "y").beam(3, [x, 1.5, -9], orient(FRONT, RIGHT), C.yellow);
    b.add("motorL", [0, Y, -7.5], { rot: orient(UP, LEFT), args: { port: "A" } }, "motor");
    for (const x of [-1, 1]) b.pin([x, Y, -6.5]);
    b.beam(5, [-2, Y, -6], [0, 0, 0], C.magenta, "crank");

    b.step("Tray", "The second plate is the tray. For now only the motor holds it.",
      ["Push a black pin into the first and the last hole of the magenta beam, from the front.",
        "Hold the other base plate 11×19 flat, a long side towards you. The side at the back has nine holes in it. Press the 4th and the 6th onto the two pins, and hold the motor from behind with your other hand."],
      { check: "Tip the tray a little by hand. The rotor turns with it." });
    for (const x of [-2, 2]) b.pin([x, Y, -5.5]);
    b.add("frame", [0, Y, 0], { rot: orient(RIGHT, BACK), args: { l: 19, w: 11 } }, "tray");

    b.step("Post", "The post holds the front of the tray, so that the motor doesn't have to carry it alone.",
      ["Take a grey corner with 4 pins. Hold it so that two of its pins point down and two point towards you.",
        "Press the 1st and the 3rd hole of a black Beam 9 onto the two pins that point towards you. The beam stands upright.",
        "Slide the grey corner under the front edge of the tray. The beam stays in front of it, and the motor's cable goes past it on the right. Count the rows of the lower plate from the front, the edge first. Push the two lower pins into the middle holes of the fourth and the sixth row.",
        "Now the top hole of the post is in front of the middle hole in the side of the tray. Lift or lower the tray a little until they are in line. From the front, push a tan smooth long pin through the post and into the tray, its long end first."],
      { check: "The tray still tips when you push it, and its front edge doesn't rub against the post." });
    b.add("cornerPins", [0, 1.5, 5], { rot: [0, 0, 0] });
    b.beam(9, [0, 1.5, 6], orient(UP, LEFT), C.black, "post");
    b.add("smoothLongPin", [0, Y, 6]);

    b.step("Paper and slanted walls", "A slow ball would stay in one of the plate's holes. Paper makes the tray smooth. You need a sheet of paper, scissors and a pencil.",
      ["First come twelve black pins. Hold the tray from below while you push. Count the rows from the front, the row along the edge first.",
        "On the right: in the second row the 7th hole from the right, in the middle row the 4th, and in the second row from the back the 1st. In the row along the back edge the 1st, the 4th and the 7th, again from the right.",
        "On the left it is the same, turned by half a turn: in the second row from the back the 7th hole from the left, in the middle row the 4th, and in the second row from the front the 1st. In the row along the front edge the 1st, the 4th and the 7th, again from the left.",
        "Cut a piece of paper, 15 cm long and 7.4 cm wide. Any colour but white will do: then you can see the balls well. Lay it between the two rows of pins along the edges, on top of the other six.",
        "Press on each of the six pins with a finger, so that it leaves a mark. Take the paper off, push the pencil through each mark, and press the paper down over the pins until it lies flat on the tray.",
        "Press the first, the middle and the last hole of a magenta Beam 11 onto the three pins on the right that stand in a slanting line. Do the same on the left."],
      { check: "The paper lies flat. Both walls slant the same way, with their right ends at the back." });
    b.add("block", [0, Y + 0.49, 0], { args: { x: 18.6, y: 0.06, z: 9.25, color: "#31456a", shape: "sheet" }, prop: true }, "paper");
    for (const s of [1, -1] as const) {
      b.pin([2 * s, WALL - 0.5, 4 * s], "y").pin([5 * s, WALL - 0.5, 0], "y").pin([8 * s, WALL - 0.5, -4 * s], "y");
      for (const x of [-9, -3, 3]) b.pin([x * s, WALL - 0.5, 5 * s], "y");
      b.beam(11, [2 * s, WALL, 4 * s], orient([0.6 * s, 0, -0.8 * s], [0.8 * s, 0, 0.6 * s]), C.magenta, s > 0 ? "slantRight" : "slantLeft");
    }

    b.step("Long walls", "Two azure beams keep the balls on the tray at the front and at the back.",
      ["Hold the tray from below. Press the first, the middle and the last hole of an azure Beam 13 onto the three pins along the front edge.",
        "Press the other one onto the three pins along the back edge."],
      { check: "Take a ball from the set and lay it between the walls. Tip the tray a little to one side, wait until the ball is down, then tip it to the other side. The ball goes round.", tip: "<b>Why it goes round.</b> When the tray tips to the right, the ball rolls along the front to the slanted wall. This leads it to the back. When the tray tips to the left, the other slanted wall leads it to the front again." });
    for (const s of [1, -1] as const) b.beam(13, [-9 * s, WALL, 5 * s], s > 0 ? [Q, 0, 0] : [Q, 0, Math.PI], C.azure, s > 0 ? "front" : "back");

    b.step("Sensors", "A colour sensor at each end looks into the corner where the ball arrives.",
      ["Start on the right. Under the tray, push black pins from below into the second and the fourth row from the back: in both rows into the 2nd and the 4th hole from the right.",
        "Press the 1st and the 3rd hole of an azure Beam 7 onto the two pins of each row, from below. The beams reach out to the right, beyond the tray.",
        "Push the short end of a blue long pin from above into the last hole of each azure beam, up to the ring. Press the first and the last hole of a yellow Beam 3 onto the two long pins.",
        "Press a colour sensor onto the ends of the two long pins, so that it looks at the tray.",
        "The left side is the same, turned by half a turn: count the rows from the front and the holes from the left."],
      { check: "Each sensor looks over the end of a slanted wall. Lay a ball on the tray and tip it a little: the ball comes to rest in front of a sensor." });
    eye(b, 1, "C", "eyeRight"); eye(b, -1, "E", "eyeLeft");

    b.step("Hub", "The hub stands on its long side at the front, with its lights towards you.",
      ["The row along the front edge of the lower plate has six holes. Count from the left and push a black pin into the 2nd and the last one. The row behind it has nine. Push a black pin into the 2nd, the 4th and the 8th.",
        "Hold the hub upright, its lights towards you and ports A, C and E on top. Bring it in from the front, under the end of the tan pin, and press its lower side onto the five pins."],
      { check: "Tip the tray a little to both sides by hand. It doesn't touch the hub." });
    for (const [x, z] of [[-4, 7], [-2, 7], [2, 7], [-4, 8], [4, 8]]) b.pin([HUB.x + x, 1, z], "y");
    b.add("hub", [HUB.x, HUB.y, HUB.z], { rot: orient(RIGHT, FRONT) }, "hub");

    b.add("ball", [-CORNER[0], Y + 0.5 + BALL + 0.02, -CORNER[1]], { prop: true }, "ball");
    b.add("ball", [-13, BALL + 0.01, 9], { prop: true }, "spare");
  },
  rounds: { ask: "On the tray", tray: "tray", balls: ["ball", "spare"], names: ["One ball", "Two balls"] },
  stuck: { paper: "tray" },
  camera: { pos: [16, 30, 40], target: [0, 7, 0] },
  done: "Every part is in. Lay a ball on the tray, in the corner at the front on the left. Then run a program, and choose under the picture whether one ball goes round or two.",
  controls: [{ port: "A", label: "Tray, motor A", min: -15, max: 15 }],
  readouts: w => (w.rounds?.laps ?? []).flatMap((l, k) => (l.since === null ? [] : [{ label: k ? "Rounds, second ball" : "Rounds", value: l.fell ? "fell off" : `${l.at.length}` }])),
  components: [
    { name: "Hub", group: "Stand", job: "The computer and battery. It stands on its long side, so you can read its lights from the front.", tags: ["hub"] },
    { name: "Motor", group: "Stand", port: "A", job: "Tips the tray. At 0 the tray is level.", tags: ["motor"] },
    { name: "Post", group: "Stand", job: "Holds the front of the tray. It stands exactly opposite the motor.", tags: ["post"] },
    { name: "Tray", group: "Tray", job: "A base plate with paper on it, so that a ball can roll over the holes.", tags: ["tray", "paper"] },
    { name: "Slanted walls", group: "Tray", job: "They lead a ball from the front to the back and from the back to the front.", tags: ["slantRight", "slantLeft"] },
    { name: "Long walls", group: "Tray", job: "They keep the balls on the tray.", tags: ["front", "back"] },
    { name: "Right colour sensor", group: "Sensors", port: "C", job: "Sees a ball that has arrived on the right.", tags: ["eyeRight"] },
    { name: "Left colour sensor", group: "Sensors", port: "E", job: "Sees a ball that has arrived on the left.", tags: ["eyeLeft"] },
  ],
  programs: [
    {
      title: "Round and round", goal: "The ball goes round five times.",
      desc: "The tray tips to the right and waits, then it tips to the left and waits. That is one round. Each wait has to be long enough for the ball to roll down. Try WAIT = 100: what does the ball do now?",
      ideas: ["loop", "function", "waiting"],
      uses: [{ sig: "for n in range(5):", desc: "does everything below it five times" }, { sig: "await tip(TILT)", desc: "our own function: tips the tray to this angle. A minus sign means to the left" }],
      code: `from hub import port
import motor, runloop

${HEAD}
WAIT = 700     # milliseconds

async def tip(angle):
    await motor.run_to_absolute_position(port.A, angle, SPEED)
    await runloop.sleep_ms(WAIT)

async def main():
    for n in range(5):
        await tip(TILT)
        await tip(-TILT)
    await motor.run_to_absolute_position(port.A, 0, SPEED)

runloop.run(main())
`,
      check: w => round(w, 5),
    },
    {
      title: "As soon as it is there", goal: "The ball goes round ten times.",
      desc: "Nobody has to guess how long the ball rolls. The sensor at the lower end looks into the corner, and as soon as it sees something white, the tray tips the other way. Make TILT smaller, down to 3. The ball rolls more slowly, and the tray waits longer by itself. Then lay the second ball on the tray.",
      ideas: ["sensor", "while", "function"],
      uses: [{ sig: "color_sensor.color(eye)", desc: "the colour in front of the sensor on this port. The balls are white" }, { sig: "while color_sensor.color(eye) != color.WHITE:", desc: "waits for as long as the sensor doesn't see a ball" }],
      code: `from hub import port
import color, color_sensor, motor, runloop

${HEAD}

async def tip(angle, eye):
    await motor.run_to_absolute_position(port.A, angle, SPEED)
    while color_sensor.color(eye) != color.WHITE:
        await runloop.sleep_ms(10)

async def main():
    for n in range(10):
        await tip(TILT, port.C)
        await tip(-TILT, port.E)
    await motor.run_to_absolute_position(port.A, 0, SPEED)

runloop.run(main())
`,
      check: w => round(w, 10),
    },
    {
      title: "Find the shortest wait", goal: "The ball goes round at least six times, and the last five rounds take less than 12 seconds.",
      desc: "Here the hub does an experiment. It waits for a second and looks whether the ball has arrived. If it has, the next wait is a little shorter. As soon as the ball is late, the hub goes one step back and stays there. It tries no wait shorter than 200 milliseconds. The lights show the wait in tenths of a second. Change TILT and find out which angle needs the shortest wait.",
      ideas: ["sensor", "while", "variable"],
      uses: [{ sig: "return color_sensor.color(eye) == color.WHITE", desc: "gives back True when the ball is there, and False when it is late" }, { sig: "wait = wait - 100", desc: "makes the wait 100 milliseconds shorter" }],
      code: `from hub import light_matrix, port
import color, color_sensor, motor, orientation, runloop

light_matrix.set_orientation(orientation.LEFT)   # upright for you
${HEAD}

async def tip(angle, eye, wait):      # True if the ball is there
    await motor.run_to_absolute_position(port.A, angle, SPEED)
    await runloop.sleep_ms(wait)
    return color_sensor.color(eye) == color.WHITE

async def main():
    wait = 1100
    in_time = True
    while in_time and wait > 200:
        wait = wait - 100
        light_matrix.write(str(wait // 100))
        right = await tip(TILT, port.C, wait)
        left = await tip(-TILT, port.E, wait)
        in_time = right and left
    if not in_time:
        wait = wait + 100
    light_matrix.write(str(wait // 100))
    if wait > 1000:
        print("One second is too short. Make TILT larger.")
    else:
        print("The shortest wait is", wait)
    for n in range(5):
        await tip(TILT, port.C, wait)
        await tip(-TILT, port.E, wait)
    await motor.run_to_absolute_position(port.A, 0, SPEED)

runloop.run(main())
`,
      check: w => {
        const bad = round(w, 6); if (bad) return bad;
        const s = last(w, 5);
        return s < 12 ? undefined : `The last five rounds took ${(Math.ceil(s * 10) / 10).toFixed(1)} seconds. Make the waits shorter for as long as the ball still arrives in time, or tip the tray further.`;
      },
    },
    {
      title: "A run that never ends", type: "Sandbox", goal: "No goal. Let the balls go round and watch the counter.",
      desc: "The hub counts the rounds and beeps after each one. It goes on until you stop it. How many rounds do the balls make in a minute? Change TILT and SPEED and count again. Is it faster with two balls?",
      ideas: ["counting", "sensor", "sound"],
      uses: [{ sig: "sound.beep(880, 100)", desc: "a short beep for each round" }, { sig: "rounds = rounds + 1", desc: "counts one more" }],
      code: `from hub import light_matrix, port, sound
import color, color_sensor, motor, orientation, runloop

light_matrix.set_orientation(orientation.LEFT)   # upright for you
${HEAD}

async def tip(angle, eye):
    await motor.run_to_absolute_position(port.A, angle, SPEED)
    while color_sensor.color(eye) != color.WHITE:
        await runloop.sleep_ms(10)

async def main():
    rounds = 0
    while True:
        light_matrix.write(str(rounds))
        await tip(TILT, port.C)
        await tip(-TILT, port.E)
        rounds = rounds + 1
        sound.beep(880, 100)

runloop.run(main())
`,
    },
  ],
});
export default seesaw;
