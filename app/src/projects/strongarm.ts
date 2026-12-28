import { turn, type Model } from "../library/build";
import { deg, pointOf, r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { Wish } from "../sim/finger";
import type { World } from "../sim/World";
import { grams } from "../verify/weights";
import { robot } from "./build";

/**
 * A forearm that turns at an elbow and carries a dumbbell. A finger pushes a force sensor from below, close to the elbow.
 *
 * The large motor stands upright on the plate, its rotor facing you: that is the elbow. The arm, a Beam 15, is pinned straight
 * to the rotor, so the motor's angle is the arm's angle, and 0 is level. From back to front: the hub, the motor (z −3 to 0),
 * the arm (1 to 2), the sensor (2 to 5). The dumbbell's axle goes through the end of the arm, two wheels on each side.
 *
 * About 11.2 N·cm at the elbow when the arm is level, and the motor holds 18. At the finger, 3 holes from the elbow, that is 4.7 N.
 */
const E = 9.5, REACH = 12, PUSH = 3, WHEEL = 5.5, ARM = 1.5, MID = 2, CELL = 3.5;
/** The arm lies on the table with its big wheels, or, turned over to the other side, on the plate, whose top is at 1. */
const LIES = -deg(Math.asin((E - WHEEL) / REACH)), OVER = 180 + deg(Math.asin((E - WHEEL - 1) / REACH));
/** The programs stop a little above the table and well before the arm is upright. */
const LOW = -19, TOP = 50;
/** How far the finger leans towards you, in radians. */
const SLANT = 0.45;
const [LIGHT, HARD, MIDDLE] = [0, 1, 2], HALF = 20;

const angle = (w: World) => w.hub.angles().A ?? 0;
const lean = (w: World, m: Model) => { const p = pointOf(w, m, "arm", [0, 0, 0]), q = pointOf(w, m, "arm", [REACH, 0, 0]); return Math.atan2(q[1] - p[1], p[0] - q[0]); };
/** What a finger under the sensor would have to push without the motor, in newtons: everything that hangs on the elbow, at its distance from it. */
const alone = (w: World, m: Model) => {
  const P = w.project.placements, first = P[m.tags.arm].step, a = lean(w, m);
  const load = P.reduce((s, p) => (p.step < first || p.prop || p.part === "cable" ? s : s + grams(p) * (-p.pos[0] * Math.cos(a) - (p.pos[1] - E) * Math.sin(a))), 0);
  return Math.max(0, load * 0.00981) / PUSH;
};
const wishes = (w: World) => w.finger?.wishes ?? [];
const pushed = (x: Wish) => x.who !== null && x.read > 0;
/** So many degrees up count as lifting. */
const RISE = 8;
const rises = (w: World, rise = RISE) => wishes(w).filter(x => pushed(x) && x.high - x.from >= rise);
/** The times when the finger let go of an arm that had just gone up by so many degrees. */
const letGo = (w: World, rise = RISE) => { const ups = rises(w, rise); return wishes(w).filter((x, i, all) => x.who === null && ups.includes(all[i - 1])); };
/** The highest the arm got during a wish. After a letting go it counts up to the last look, or to the end when the program never looked. */
const top = (x: Wish) => (x.who === null && x.until > 0 ? x.peak : x.high);
const lies = (w: World) => Math.abs(angle(w) - LOW) < 6;
const NOBODY = "Nobody has pushed the button while the program was looking at it. Let the program wait longer for the finger.";
/** As close to the waiting finger as the arm has to come, in degrees. */
const NEAR = 6;

const HEAD = `from hub import port
import force_sensor, motor, runloop
`;
const LIMITED = `def limited(speed):
    angle = motor.absolute_position(port.A)
    if angle >= TOP and speed > 0:
        return 0
    if angle <= FLOOR and speed < 0:
        return 0
    return speed
`;

export const strongarm = robot({
  id: "strongarm", name: "Strong arm", time: "about 25 min", level: "Beginner+",
  blurb: "An arm that holds a dumbbell. Push it lightly with one finger, and the motor does the heavy part.",
  build: b => {
    b.step("Plate", "Everything stands on this plate. Build with the robot in front of you: front, back, left and right are always as you see them from there.",
      ["Lay the base plate 11×19 down, a long side towards you.",
        "Push the long end of a blue long pin through a black Beam 1, up to its ring. Make two of them.",
        "Press them into the plate from above. Count the rows from the front: the row along the edge, with a hole only at every second place, is the first. In the 4th row, count the holes from the left: one pin goes into the 4th hole, the other one into the 8th."],
      { check: "Two short pin ends look up, each with a black Beam 1 round its foot." });
    b.plate(3, -3.5);
    for (const x of [-2, 2]) b.add("longPin", [x, 1.5, -1.5], { rot: [Math.PI / 2, 0, 0] }).add("beam", [x, 1.5, -1.5], { rot: [Math.PI / 2, 0, 0], args: { n: 1, color: PLASTIC.black } });

    b.step("Hub and elbow", "The large motor is the elbow, and the hub is the body: its weight keeps the arm from tipping over. Join the two first, then press both onto the plate together.",
      ["Lay the hub down with its lights up and its USB socket to the right. Push two grey corners with 4 pins into its left end and two into its right end, one at each column of holes, its pins in the lowest and the highest hole. Their other pins point down.",
        "Turn the rotor of the large motor until the mark on it is in line with the one on the motor. That is the motor's zero.",
        "Hold the motor upright, its rotor at the top and facing you. Push a black pin into the single hole near the foot of its back.",
        "Hold the motor in front of the hub and press this pin into the hub: near the left end of its front side there are 3 holes one above the other, and it goes into the middle one.",
        "Hold the hub and the motor together over the plate, and lead the motor's cable out to the front, between the two black Beam 1s.",
        "Press them straight down. The motor goes onto the two long pins, and the two corners at the back stand in the row along the back edge of the plate."],
      { check: "Push the motor to and fro at the top. It stands firm. The back of the hub sticks out one hole over the plate." });
    b.add("hub", [4, 3, -6.5], {}, "hub");
    for (const z of [-8.5, -4.5]) { b.add("cornerPins", [-2, 1.5, z], { rot: [0, Math.PI / 2, 0] }); b.add("cornerPins", [10, 1.5, z], { rot: [0, -Math.PI / 2, 0] }); }
    b.pin([0, 2.5, -3]);
    b.add("motorL", [0, E, 0], { rot: orient([0, 1, 0], [-1, 0, 0]), args: { port: "A" } }, "motor");

    b.step("Forearm", "The arm sits straight on the motor, so both always have the same angle: 0 is level.",
      ["Check that the two marks on the motor are still in line.",
        "Push a black pin into the hole on the left and the one on the right of the middle of the rotor.",
        "Hold a black Beam 15 level in front of the motor, so that most of it points to the left. Press its 2nd and its 4th hole from the right onto the two pins."],
      { check: "Turn the arm by hand. Its 3rd hole from the right stays where it is: that is the elbow." });
    for (const x of [-1, 1]) b.pin([x, E, 1]);
    b.beam(15, [2, E, ARM], turn(Math.PI), PLASTIC.black, "arm");

    b.step("Force sensor", "It rides on the arm, close to the elbow, and feels how hard you push it from below.",
      ["Count the holes of the arm from the right. From the front, push a black pin into the 5th hole and one into the 7th.",
        "Hold the force sensor upright in front of the arm, its button down. Two of its sides have a hole in each corner. Turn one of these to the arm, and press its two lowest holes onto the pins."],
      { check: "Hold the arm still and push the button up with a finger. It moves, and the sensor doesn't wobble." });
    for (const x of [PUSH - 1, PUSH + 1]) b.pin([-x, E, 2]);
    b.add("force", [-PUSH, E + 2, CELL], { rot: orient([0, -1, 0], [1, 0, 0]), args: { port: "E" } }, "feel");

    b.step("Dumbbell", "Four wheels are the weight, two on each side of the arm. It hangs four times as far from the elbow as your finger will push.",
      ["Now count from the left. From the front, push a black pin into the 2nd hole of the arm and one into the 3rd. Press a yellow Beam 3 onto them, so that it ends where the arm ends.",
        "Push a yellow axle 11 through the last hole of both, until it sticks out the same length in front and behind.",
        "Slide these onto it, first in front and then behind: a half bush, an 88 mm wheel, a 56 mm wheel and a bush. Hold the arm with your other hand while you push them together.",
        "Let the arm sink until the 88 mm wheels lie on the table."],
      { check: "Lift the arm by its left end and let it go gently. The wheels stay on their axle, and nothing rubs against the sensor." });
    for (const x of [REACH - 2, REACH - 1]) b.pin([-x, E, 2]);
    b.beam(3, [-REACH, E, 2.5], [0, 0, 0], PLASTIC.yellow);
    b.axle(11, [-REACH, E, MID]);
    for (const s of [-1, 1]) {
      b.add("halfBush", [-REACH, E, MID + s * 1.25]);
      b.add("wheel", [-REACH, E, MID + s * 2.4], { args: { d: 88, w: 14 } }, s > 0 ? "disc" : "discBack");
      b.add("wheel", [-REACH, E, MID + s * 4.2], { args: { d: 56, w: 14 } }, s > 0 ? "small" : "smallBack");
      b.bush([-REACH, E, MID + s * 5.2]);
    }
    // it reaches in from the front and from below, its tip at the button
    const long = 7, r = 0.95, [down, front] = [Math.cos(SLANT), Math.sin(SLANT)], back = long / 2 - r;
    b.add("block", [-PUSH, E - 1.5 - r - back * down, CELL + back * front], { rot: orient([-1, 0, 0], [0, -down, front]), args: { x: 2 * r, y: long, z: 1.7, shape: "finger", nail: 1 }, prop: true }, "finger");
  },
  free: ["disc"],
  finger: {
    tag: "finger", port: "E", arm: "A", table: [LIES, OVER], ask: "Finger",
    list: [{ name: "Light", color: "#1ea896", to: 80, newtons: 1 }, { name: "Hard", color: "#d9480f", to: 80, newtons: 2.5 }, { name: "Middle", color: "#3e63dd", to: HALF, newtons: 1 }],
    visits: [[0.6, LIGHT], [2, null], [3.4, HARD], [5.7, null], [11, MIDDLE], [13.5, LIGHT], [15.5, MIDDLE], [18.5, null]], again: 20.5,
  },
  camera: { pos: [-13, 23, 46], target: [-3, 9.5, -1] },
  done: "Every part is in. Let the arm down onto its wheels. Run a program and push the button of the force sensor up with one finger. You feel hardly anything of the weight: the motor lifts it. Now stop the program and lift the arm at the same place: that is how it feels without help.",
  controls: [{ port: "A", label: "Arm, motor A", min: LOW, max: TOP, from: "Forearm" }],
  demos: [{ caption: "The large motor lifts the arm and the dumbbell.", code: "await motor.run_to_absolute_position(port.A, 40, 40)\n    await runloop.sleep_ms(500)\n    await motor.run_to_absolute_position(port.A, -19, 40)", from: "Dumbbell" }],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. It is heavy, and it sits on the other side of the elbow from the dumbbell.", tags: ["hub"] },
    { name: "Elbow motor", group: "Arm", port: "A", job: "Does the heavy part. The program tells it how fast to go up or down.", tags: ["motor"] },
    { name: "Forearm", group: "Arm", job: "Sits straight on the motor. When it is level, the motor is at 0.", tags: ["arm"] },
    { name: "Force sensor", group: "Arm", port: "E", job: "Feels how hard a finger pushes its button, in tenths of a newton.", tags: ["feel"] },
    { name: "Dumbbell", group: "Arm", job: "The load: four wheels, 12 holes from the elbow.", tags: ["disc", "discBack", "small", "smallBack"] },
  ],
  readouts: (w: World, m: Model) => [{ label: "Arm", value: `${r0(angle(w))}°` }, { label: "Finger", value: `${(w.finger?.newtons ?? 0).toFixed(1)} N` }, { label: "Without the motor", value: `${alone(w, m).toFixed(1)} N` }],
  programs: [
    {
      title: "Press and it lifts", goal: "The arm goes up while the finger pushes, and stays where it is when the finger lets go. In the end it lies down again.",
      desc: "Many machines help people in this way: somebody shows with a light push where to go, and a motor brings the strength. The light push here is 1 newton. Without the motor, it would take nearly 5 newtons at the same place to lift the arm. The finger comes by itself, or you can choose with the buttons under the picture: Light, Hard, or Middle, where it waits at 20 degrees.",
      ideas: ["sensor", "while", "if / else"],
      uses: [{ sig: "force_sensor.pressed(port.E)", desc: "True while somebody pushes the button, no matter how hard" }, { sig: "motor.run(port.A, 0)", desc: "a speed of 0: the motor holds the arm still, also against the weight" }],
      code: `${HEAD}
TOP = 50       # degrees, 0 is level
FLOOR = -19    # here the wheels are nearly on the table

async def main():
    while motor.absolute_position(port.A) < TOP:
        if force_sensor.pressed(port.E):
            motor.run(port.A, 25)
        else:
            motor.run(port.A, 0)
        await runloop.sleep_ms(20)
    motor.run(port.A, 0)
    await runloop.sleep_ms(1000)
    await motor.run_to_absolute_position(port.A, FLOOR, 40)

runloop.run(main())
`,
      check: w => {
        const all = wishes(w), pushes = all.filter(pushed), first = pushes[0];
        if (!first) return NOBODY;
        if (first.from - LOW > 8) return `The arm had already gone up to ${r0(first.from)} degrees before the finger pushed.`;
        if (Math.max(...all.map(top)) - first.from < RISE) return `The finger pushed, but the arm went up by less than ${RISE} degrees.`;
        // what counts is where the arm was while the program looked: afterwards it may lower the arm
        const free = letGo(w, 3), fast = Math.max(...pushes.map(x => x.fast));
        // it may go on a little while the finger comes away, a fast arm further than a slow one
        const seen = free.some(x => x.until >= 0.5), off = free.find(x => (x.until > 0 && top(x) - x.last > 5) || ((x.until > 0 || !seen) && top(x) - x.from > Math.max(8, fast * 0.4)));
        if (off) return `The finger let go at ${r0(off.from)} degrees, but the arm didn't stay there: it went to ${r0(off.until > 0 && top(off) - off.last > 5 ? off.last : top(off))}.`;
        if (!lies(w)) return `The arm is still up, at ${r0(angle(w))} degrees. Let the program lower it before it ends.`;
        return seen ? undefined : "The arm went up, but the finger didn't let go for long enough on the way, so nobody knows whether it stays there. Choose a lower speed, or press Light, and Let go a second later.";
      },
    },
    {
      title: "The harder, the faster", goal: "A hard push lifts the arm at least twice as fast as a light one, and without a push it sinks.",
      desc: "A force sensor knows more than pressed and not pressed: it measures. The force comes in tenths of a newton, so 10 is 1 newton, about the weight of a bar of chocolate. The program turns the force into a speed. Change the 2 in 2 * force, and the arm gets more or less eager.",
      ideas: ["sensor", "calculating", "function"],
      uses: [{ sig: "force_sensor.force(port.E)", desc: "how hard somebody pushes, from 0 to 100 tenths of a newton" }, { sig: "limited(speed)", desc: "our own function: the same speed, or 0 when the arm would go too far" }, { sig: "time.ticks_diff(time.ticks_ms(), start)", desc: "how many milliseconds the program has been running" }],
      code: `${HEAD}import time

TOP = 50
FLOOR = -19

${LIMITED}
async def main():
    start = time.ticks_ms()
    while time.ticks_diff(time.ticks_ms(), start) < 10500:
        force = force_sensor.force(port.E)
        if force > 0:
            speed = 2 * force
        else:
            speed = -20
        motor.run(port.A, limited(speed))
        await runloop.sleep_ms(20)
    await motor.run_to_absolute_position(port.A, FLOOR, 40)

runloop.run(main())
`,
      check: w => {
        const ups = rises(w).filter(x => x.fast > 0), light = ups.filter(x => x.who === LIGHT), hard = ups.filter(x => x.who === HARD);
        if (!wishes(w).some(pushed)) return NOBODY;
        if (!light.length || !hard.length) {
          const which = light.length ? HARD : LIGHT, there = wishes(w).filter(x => x.who === which && pushed(x));
          if (!there.length) return `There was no ${which === HARD ? "Hard" : "Light"} push yet. It takes one Light and one Hard push, so that you can compare.`;
          if (there.some(x => x.high - x.from >= RISE)) return `The ${which === HARD ? "Hard" : "Light"} push was too short to compare. Let the finger push for a second.`;
          return `The finger pushed ${which === HARD ? "hard" : "lightly"}, but the arm went up by less than ${RISE} degrees.`;
        }
        const slow = Math.min(...light.map(x => x.fast)), fast = Math.max(...hard.map(x => x.fast));
        if (fast < 2 * slow) return `The hard push lifted the arm at ${r0(fast)} degrees a second, the light one at ${r0(slow)}. The hard one should be at least twice as fast.`;
        // what counts is where the arm was while the program looked: in the end the program lowers it anyway
        const free = letGo(w).filter(x => x.until >= 1);
        if (!free.length) return "The finger hasn't let go for a second or longer while the program was looking. Then the arm should sink.";
        const up = free.find(x => x.peak - x.last < 3);
        return up ? `The finger let go at ${r0(up.from)} degrees, but the arm didn't sink.` : undefined;
      },
    },
    {
      title: "It follows your finger", goal: "The finger waits at 20 degrees. The arm comes to it, once from below and once from above, and stops there.",
      desc: "Now the arm always wants to keep a light touch of half a newton. When the push is stronger, it goes up. When it is weaker, it comes down. Hold your finger still, and the arm comes to rest on it, as if it weighed nothing. Try another QUICK: with a small number the arm lags behind the finger.",
      ideas: ["sensor", "feedback", "calculating"],
      uses: [{ sig: "force - TOUCH", desc: "above 0 when the push is too strong, below 0 when it is too weak" }, { sig: "min(speed, 80)", desc: "the smaller of the two, so the arm never goes up faster than 80 degrees a second" }],
      code: `${HEAD}import time

TOP = 50
FLOOR = -19
TOUCH = 5      # tenths of a newton
QUICK = 4

${LIMITED}
async def main():
    start = time.ticks_ms()
    while time.ticks_diff(time.ticks_ms(), start) < 20000:
        force = force_sensor.force(port.E)
        speed = QUICK * (force - TOUCH)
        motor.run(port.A, limited(min(speed, 80)))
        await runloop.sleep_ms(20)
    await motor.run_to_absolute_position(port.A, FLOOR, 40)

runloop.run(main())
`,
      check: w => {
        const waits = wishes(w).filter(x => x.who === MIDDLE && x.until >= 2.4), off = waits.find(x => Math.abs(x.last - HALF) > NEAR);
        const below = waits.some(x => x.from < HALF - NEAR), above = waits.some(x => x.from > HALF + NEAR);
        if (!waits.length) return "The finger hasn't waited long enough at 20 degrees yet, while the program was looking. Let the program run longer.";
        if (off) return `The finger waited at 20 degrees, and the arm ended up at ${r0(off.last)}. Is it quick enough, and does it stop when it only just touches the finger?`;
        if (!below) return "The arm didn't come to the finger from below. Let it sink before the finger goes to the middle.";
        if (!above) return "The arm didn't come to the finger from above. Let the finger push it up first and then go to the middle, and let the program run long enough.";
        return undefined;
      },
    },
    {
      title: "Your own workout", type: "Sandbox", goal: "No goal. Lift the dumbbell and let the hub count.",
      desc: "The hub counts one lift each time the arm has been up and down again. Choose how much the motor helps, or give yourself a target and play a tune when you reach it. This program runs until you stop it.",
      ideas: ["counting", "variable", "sensor"],
      uses: [{ sig: "up = True", desc: "remembers that the arm has been up, so that each lift counts once" }],
      code: `from hub import light_matrix, port, sound
import force_sensor, motor, runloop

TOP = 50
FLOOR = -19
TOUCH = 5      # tenths of a newton
HELP = 4       # try 2 or 8

${LIMITED}
async def main():
    lifts = 0
    up = False
    light_matrix.write("0")
    while True:
        force = force_sensor.force(port.E)
        motor.run(port.A, limited(min(HELP * (force - TOUCH), 80)))
        angle = motor.absolute_position(port.A)
        if angle > 40:
            up = True
        if angle < 0 and up:
            up = False
            lifts = lifts + 1
            light_matrix.write(str(lifts))
            sound.beep(660, 100)
        await runloop.sleep_ms(20)

runloop.run(main())
`,
    },
  ],
});
export default strongarm;
