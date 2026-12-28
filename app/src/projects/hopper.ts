import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import { robot, type Robot } from "./build";

/** The hub and the motors' axles are at this height, the legs turn at x = AX, and the hub's middle is at x = HUB. */
const Y = 3.5, AX = -4, HUB = 2, SIDES = [1, -1], BAR = HUB + 5;
/** The tip of the nose, the line at the start, and the wall one metre further on. */
export const NOSE = 11.4, LINE = 12, WALL = LINE + 125;

const UP = orient([0, 1, 0], [0, 0, 1]), ACROSS = orient([0, 0, 1], [1, 0, 0]);

type Leg = { name: string; do: string[]; check: string; build: (b: Robot, s: number) => void };
/** The four kinds of legs, for a motor on each side. */
export const LEGS: Leg[] = [
  { name: "Short", do: ["If the beams still have yellow feet, take those and their pins off.", "Press a black Beam 9 onto the two pins of each motor, with its 4th and its 6th hole."],
    check: "On both sides the beam lies level, and the same length of it sticks out at the front and at the back.", build: (b, s) => { b.beam(9, [AX - 4, Y, s * 9], [0, 0, 0], C.black, s > 0 ? "legR" : "legL"); } },
  { name: "Long", do: ["Press an azure Beam 13 onto the two pins of each motor, with its 6th and its 8th hole."],
    check: "On both sides the beam lies level, and the same length of it sticks out at the front and at the back.", build: (b, s) => { b.beam(13, [AX - 6, Y, s * 9], [0, 0, 0], C.azure, s > 0 ? "legR" : "legL"); } },
  { name: "One-sided", do: ["If the beams still have yellow feet, take those and their pins off.", "Press a black Beam 9 onto the two pins of each motor, with its 6th and its 8th hole, counted from the back end."],
    check: "On both sides the beam lies level. Its long part points back.", build: (b, s) => { b.beam(9, [AX - 6, Y, s * 9], [0, 0, 0], C.black, s > 0 ? "legR" : "legL"); } },
  { name: "With feet", do: ["Take two black Beams 9, for example the short legs. Push black pins into the 1st, 2nd, 8th and 9th hole of each. These pins will point outwards.",
      "Press a yellow L-beam 2×4 onto each two of the pins, with the two holes of its short leg. The corner is at the end of the beam. The long legs of the two L-beams point opposite ways.",
      "Lay the two finished beams side by side with the yellow legs on top: they are mirror images. If they are the same, take the two L-beams of one of them off, and put them back so that both point the other way.",
      "Press each beam onto the two pins of a motor, with its 4th and its 6th hole. The yellow leg at the back points down, and the one at the front up."],
    check: "On both sides the beam lies level, and the yellow leg at the back stands on the floor.", build: (b, s) => {
    b.beam(9, [AX - 4, Y, s * 9], [0, 0, 0], C.black, s > 0 ? "legR" : "legL");
    for (const e of [1, -1]) {
      for (const k of [3, 4]) b.pin([AX + e * k, Y, s * 9.5]);
      b.add("lbeam", [AX + e * 4, Y, s * 10], { rot: orient([-e, 0, 0], [0, e, 0]), args: { a: 2, b: 4 } });
    }
  } },
];

/** How far the hopper has come, in millimetres, whether it stands upright, and how many degrees its nose points up. */
const pose = (w: World) => { const e = w.bodyMatrix(w.mech.root).elements; return { x: e[12] * 8, up: e[5], nose: (Math.asin(Math.max(-1, Math.min(1, e[1]))) * 180) / Math.PI }; };
/** How far the legs have turned forwards at a moment, both together, in degrees. */
const turned = (at: number[]) => (at[1] - at[0]) / 2;
/** On its way to the wall: what is still missing. */
const race = (w: World) => (w.track!.done === null ? "Its nose hasn't touched the wall yet." : undefined);
const fell = (w: World) => (pose(w).up < 0.7 ? "The hopper has fallen over." : undefined);
/** How far the legs went on turning forwards after the nose was at the wall. */
const pushed = (w: World) => { const s = w.trail!.stands, from = turned(w.trail!.when(w.track!.done!)); return Math.max(...s.filter(x => x.t >= w.track!.done!).map(x => turned(x.at)), from) - from; };
const stopped = (w: World) => (pushed(w) > 180 ? "At the wall its legs went on turning." : undefined);
/** The seconds from the first turn of the legs to the wall. */
const took = (w: World) => w.track!.done! - (w.trail!.stands.find(s => turned(s.at) > 0.5)?.t ?? 0);
/** The highest speed of the legs, over a quarter of a second, in degrees a second. */
function fastest(w: World) {
  const end = w.track!.done!; let most = 0;
  for (let t = 0.25; t <= end; t += 0.05) most = Math.max(most, (turned(w.trail!.when(t)) - turned(w.trail!.when(t - 0.25))) / 0.25);
  return most;
}

const PAIR = "motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)";

export const hopper = robot({
  id: "hopper", name: "Hopper", time: "about 45 min", level: "Intermediate", engine: "dynamic",
  blurb: "It pushes itself along with turning legs. There are four kinds to try, and a track with a clock shows which is the fastest.",
  shapes: { ask: "Legs", step: "Legs", names: LEGS.map(l => l.name) },
  track: { from: LINE, to: WALL - 0.1, width: 40, nose: [NOSE, Y + 6, 0] },
  build: (b, shape) => {
    b.base({ hub: HUB, wheels: false, front: true });

    b.step("Heels", "Two upright beams at the back. The hopper rests on them while its legs are in the air.",
      ["The back end of the hub has two columns of three holes. Push a black pin into the top and into the lowest hole of each.",
        "Press an azure Beam 7 upright onto each column, with its 4th and its 6th hole, counted from below."],
      { check: "The hopper stands level on its two small wheels and the two heels." });
    for (const z of [-2, 2]) { b.beam(7, [HUB - 6, 0.5, z], UP, C.azure, z > 0 ? "heelR" : "heelL"); for (const y of [Y, Y + 2]) b.pin([HUB - 5.5, y, z], "x"); }

    b.step("Nose", "The force sensor sticks out at the front. It feels when the hopper has reached the wall.",
      ["The hub has four holes in its top. Push a black pin into the two at the front, on the side of the USB socket.",
        "Press an azure Beam 7 across onto them, with its end holes. Push a black pin into its 3rd and its 5th hole, from above.",
        "Press the force sensor onto these two pins, with the two holes in its underside that are nearer the cable. Its button looks forwards."],
      { check: "The button is the foremost part of the whole hopper." });
    b.beam(7, [BAR, Y + 4, -3], ACROSS, C.azure);
    for (const z of [-3, 3]) b.pin([BAR, Y + 3.5, z], "y");
    for (const z of [-1, 1]) b.pin([BAR, Y + 4.5, z], "y");
    b.add("force", [BAR + 1, Y + 6, 0], { args: { port: "C" } }, "nose");

    b.step("Legs", "One leg on each motor. There are four kinds, one behind each button here. Begin with the short ones, and come back to this step for the others.",
      ["If other legs are on the motors, pull them off first.", "Turn each rotor until the small mark on it is in line with the one on the motor. That is the motor's zero.",
        "Each rotor needs a black pin in the hole in front of its middle and one in the hole behind it. Push them in if they aren't there.", LEGS[shape].do].flat(),
      { check: LEGS[shape].check, tip: "A leg with 3 holes beyond the middle of the rotor just touches the floor. One that reaches further <b>lifts the back</b> of the hopper when it turns, and pushes it forwards. The further it reaches, the longer the step, and the higher the hop." });
    for (const s of SIDES) { for (const d of [-1, 1]) b.pin([AX + d, Y, s * 8.5]); LEGS[shape].build(b, s); }

    b.add("tape", [LINE + 0.3, 0, 0], { args: { x: 0.6, z: 40, color: "#c91a09" }, prop: true }, "line");
    b.add("block", [WALL + 1, 8, 0], { args: { x: 2, y: 16, z: 40, color: C.yellow }, prop: true }, "wall");
  },
  camera: { pos: [25, 19, 34], target: [1, 5, 0] },
  programCamera: { pos: [-44, 68, 74], target: [48, -6, 4] },
  trail: ["A", "B"],
  done: "Every part is in. Before every start, turn both legs until the marks on the motors are in line. Fold up the spare cable of each motor and tuck it in between the motor and the front wheel, and if it falls out again, fix it to the azure beam there with a strip of tape. Wind the spare cable of the force sensor once round the sensor, but not over its button. Turn both legs once round by hand: nothing may touch a cable. The track is one metre of smooth floor. Stick a strip of tape across it for the start, put the nose behind it, and place something heavy with a flat side at the other end, at least 10 cm high, such as a box full of books. To charge the hub, plug the USB cable in at the front, under the nose.",
  controls: [{ port: "A", label: "Left leg, motor A", min: -360, max: 360, from: "Legs" }, { port: "B", label: "Right leg, motor B", min: -360, max: 360, from: "Legs" }],
  demos: [
    { caption: "Both legs turn once. The back goes up and the hopper moves on.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=200)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. Its motion sensor feels how far the hopper tips.", tags: ["hub"] },
    { name: "Side beams", group: "Body", job: "The chassis. The motors and the front wheels hang on them.", steps: ["Side beams"] },
    { name: "Front wheels", group: "Body", job: "They carry the front and roll along. The motors don't turn them.", steps: ["Front wheels"] },
    { name: "Heels", group: "Body", job: "The back stands on them between two hops.", tags: ["heelR", "heelL"] },
    { name: "Left motor", group: "Legs", port: "A", job: "Turns the left leg." },
    { name: "Right motor", group: "Legs", port: "B", job: "Turns the right leg, exactly as far as the left one." },
    { name: "Legs", group: "Legs", job: "How far they reach decides how long a step is and how high the back goes.", tags: ["legR", "legL"] },
    { name: "Nose", group: "Sensor", port: "C", job: "The force sensor. Its button is pressed when the hopper is at the wall." },
  ],
  readouts: w => { const t = w.track?.time, n = Math.round(pose(w).nose); return [{ label: "Track", value: t == null ? "–" : `${t.toFixed(1)} s` }, { label: "Nose", value: n ? `${Math.abs(n)}° ${n > 0 ? "up" : "down"}` : "level" }]; },
  programs: [
    {
      title: "Hop to the wall", goal: "The hopper hops along the whole track and stops at the wall.",
      desc: "The motors turn the legs on and on. Each time an end of a leg comes down, it lifts the back and pushes the hopper forwards. When the button in its nose is pressed, it stops. The track is one metre long. Now choose other legs under the picture and run the program again. Each kind keeps its time, so you can compare them. After that change SPEED to 600: are the same legs still the best? With 1000 the long and the one-sided legs throw it off the track or right over. Then press Stop.",
      ideas: ["motor pair", "while", "force sensor"],
      uses: [{ sig: "motor_pair.move(motor_pair.PAIR_1, 0, velocity=SPEED)", desc: "starts both motors, straight on, and doesn't wait" }, { sig: "force_sensor.pressed(port.C)", desc: "True while the button is pressed" }],
      code: `from hub import port
import force_sensor, motor_pair, runloop

${PAIR}
SPEED = 300

async def main():
    motor_pair.move(motor_pair.PAIR_1, 0, velocity=SPEED)
    while not force_sensor.pressed(port.C):
        await runloop.sleep_ms(10)
    motor_pair.stop(motor_pair.PAIR_1)

runloop.run(main())
`,
      check: w => race(w) ?? fell(w) ?? stopped(w),
    },
    {
      title: "With a stopwatch", goal: "At the wall the lights show how many seconds the hopper took, right to 0.3 s.",
      desc: "On your own floor nobody measures the time for you, so the hopper does it. The hub has a clock that counts thousandths of a second. The program looks at it at the start and again at the wall, and shows the difference. This time is a little longer than the one of the track: the track's clock starts when the nose goes over the red line, and before that the legs have to come round to the floor. With which legs does that take the longest?",
      ideas: ["stopwatch", "variables", "light matrix"],
      uses: [{ sig: "time.ticks_ms()", desc: "what the clock of the hub shows, in thousandths of a second" }, { sig: "time.ticks_diff(end, start)", desc: "how much time lies between the two" }],
      code: `from hub import light_matrix, port
import force_sensor, motor_pair, runloop, time

${PAIR}
SPEED = 300

async def main():
    start = time.ticks_ms()
    motor_pair.move(motor_pair.PAIR_1, 0, velocity=SPEED)
    while not force_sensor.pressed(port.C):
        await runloop.sleep_ms(10)
    end = time.ticks_ms()
    motor_pair.stop(motor_pair.PAIR_1)
    seconds = time.ticks_diff(end, start) / 1000
    print(seconds, "seconds")
    light_matrix.write(str(round(seconds, 1)))

runloop.run(main())
`,
      check: w => {
        const bad = race(w) ?? fell(w) ?? stopped(w); if (bad) return bad;
        const shown = w.hub.matrix.trim(), n = shown === "" ? NaN : Number(shown);
        if (Number.isNaN(n)) return shown ? `The lights show "${shown}", which isn't a number.` : "The lights show nothing.";
        return Math.abs(n - took(w)) > 0.3 ? `The lights show ${shown}, but it took ${took(w).toFixed(1)} s from the first turn of the legs to the wall.` : undefined;
      },
    },
    {
      title: "There and back", goal: "The hopper hops to the wall and then at least 50 cm back.",
      desc: "Going back there is no wall to feel. So the program remembers how far the legs have turned on the way there, and turns them back by just as much. With the short legs the hopper comes back to about where it began. Try the long ones: they throw it forwards on the way there, and it stops about 25 cm too early. Counting turns is not the same as measuring a way. What do you have to multiply turned by to get it all the way back? Write int(…) round the result, because the motors want a whole number.",
      ideas: ["motor position", "variables", "forwards and backwards"],
      uses: [{ sig: "motor.relative_position(port.B)", desc: "how far this motor has turned since it was set to 0, in degrees" }, { sig: "move_for_degrees(motor_pair.PAIR_1, -turned, 0)", desc: "a minus turns both motors backwards" }],
      code: `from hub import port
import force_sensor, motor, motor_pair, runloop

${PAIR}
SPEED = 300

async def main():
    motor.reset_relative_position(port.B, 0)
    motor_pair.move(motor_pair.PAIR_1, 0, velocity=SPEED)
    while not force_sensor.pressed(port.C):
        await runloop.sleep_ms(10)
    motor_pair.stop(motor_pair.PAIR_1)
    await runloop.sleep_ms(500)
    turned = motor.relative_position(port.B)
    print("there:", turned, "degrees")
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, -turned, 0, velocity=SPEED)

runloop.run(main())
`,
      check: w => {
        const bad = race(w) ?? fell(w); if (bad) return bad;
        const back = Math.round(((WALL - NOSE) * 8 - pose(w).x) / 10);
        return back < 50 ? `At the end its nose is only ${Math.max(0, back)} cm away from the wall.` : undefined;
      },
    },
    {
      title: "As fast as it dares", type: "Challenge", goal: "The hopper gets to the wall without falling over, and on the way its legs reach 500° a second.",
      desc: "Some legs tip the hopper over or throw it off the track when they turn too fast, and others never do. This program doesn't know which legs are on. It gets faster and faster, and all the time the motion sensor tells it how far the hopper tips. When that is more than LIMIT, it slows down. Try it with all four kinds and compare the times with those of the first program. With LIMIT = 5 it is so careful that it hardly gets faster. Only with the short legs it still does: why? With LIMIT = 60 the one-sided legs may throw it off the track. If they do, press Stop.",
      ideas: ["motion sensor", "feedback", "limit"],
      uses: [{ sig: "motion_sensor.tilt_angles()[1]", desc: "how far the nose points up or down, in tenths of a degree" }, { sig: "min(1000, speed + 5)", desc: "the smaller of the two, so the speed never goes over 1000" }],
      code: `from hub import motion_sensor, port
import force_sensor, motor_pair, runloop

${PAIR}
LIMIT = 20

async def main():
    speed = 300
    while not force_sensor.pressed(port.C):
        tilt = abs(motion_sensor.tilt_angles()[1]) / 10
        if tilt > LIMIT:
            speed = max(200, speed - 40)
        else:
            speed = min(1000, speed + 5)
        motor_pair.move(motor_pair.PAIR_1, 0, velocity=speed)
        await runloop.sleep_ms(20)
    motor_pair.stop(motor_pair.PAIR_1)
    print("at the end:", speed)

runloop.run(main())
`,
      check: w => {
        const bad = fell(w) ?? race(w) ?? stopped(w); if (bad) return bad;
        const most = Math.round(fastest(w)); return most < 500 ? `Its legs turned at ${most}° a second at most.` : undefined;
      },
    },
  ],
});
export default hopper;
