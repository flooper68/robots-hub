import { Q } from "../library/build";
import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * A rabbit on the chassis of the wheeled robots. In place of a wheel each motor turns a foot with three legs: a short one that
 * stands on the floor, a long one after it, and another short one. Between the first and the long one is a wide gap, so
 * the back sinks into it and is then thrown up by the long leg. One turn of the feet is one hop.
 *
 * x points forwards, y up, z to the rabbit's right. The axle is at (-4, Y). The hub sits two holes further to the front than on
 * the wheeled robots: its weight has to lie well in front of the feet, or the nose would go up in place of the back.
 */
const Y = 3.5, AX = -4, HUB = 2, HEAD = 8, SIDES = [1, -1];
/** So many degrees after standing the back is lowest. So many further on it has been up and has landed. */
const CROUCH = 85, LEAP = 135;
/** The hedge: where its front is, in holes. */
const HEDGE = 90;

const pose = (w: World) => { const e = w.bodyMatrix(w.mech.root).elements, d = 180 / Math.PI; return { x: e[12] * 8, z: e[14] * 8, up: e[5], nose: Math.asin(Math.max(-1, Math.min(1, e[1]))) * d, right: -Math.atan2(-e[2], e[0]) * d }; };
/** How far each foot has turned forwards at a moment: left and right, in degrees. */
const feet = (at: number[]) => [-at[0], at[1]];
const now = (w: World) => feet(["A", "B"].map(p => w.hub.angles()[p] ?? 0));
const fell = (w: World) => (pose(w).up < 0.7 ? "The rabbit has fallen over." : undefined);
/** Both feet did the same all the time. Half a turn apart, the rabbit would waddle and not hop. */
const apart = (w: World) => (w.trail!.stands.some(s => { const [l, r] = feet(s.at); return Math.abs(l - r) > 25; }) ? "The two feet didn't hop together." : undefined);
/** Its feet are where they began. */
const stands = (w: World) => (now(w).every(a => Math.abs(a - 360 * Math.round(a / 360)) <= 12) ? undefined : "At the end the feet aren't where they began. A whole hop is 360°.");
const hops = (w: World) => Math.floor(Math.min(...now(w)) / 360 + 0.03);
/** What the page says when there were fewer hops than it takes. */
const few = (w: World) => { const n = Math.max(0, hops(w)); return n < 3 ? `The feet have made ${n === 1 ? "1 whole turn" : `${n} whole turns`} forwards. It takes 3.` : undefined; };
/** Where the right foot rested for a moment, in degrees, in the order in which it got there. */
const rests = (w: World) => { const s = w.trail!.stands; return [...s.filter((x, i) => i + 1 < s.length && s[i + 1].t - x.t >= 0.08).map(x => x.at[1]), now(w)[1]]; };
/** When the right foot first got this far. */
const reached = (w: World, deg: number) => w.trail!.stands.find(s => s.at[1] >= deg)?.t;

const HEAD_CODE = `from hub import port
import motor_pair, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)
`;

export const rabbit = robot({
  id: "rabbit", name: "Rabbit", time: "about 40 min", level: "Intermediate", engine: "dynamic",
  blurb: "It has no wheels. Its hind feet have two short legs and a long one, so it sinks into a crouch and then leaps.",
  build: b => {
    const long = (pos: V3, s: number) => b.add("longPin", pos, s > 0 ? { rot: [0, Math.PI, 0] } : {});
    b.base({ hub: HUB, wheels: false });

    b.step("Hind feet", "A foot with three legs on each motor. The gap in front of its lowest leg makes the rabbit crouch, and the long leg throws it up.",
      ["Turn each rotor until the small mark on it is in line with the one on the motor. That is the motor's zero.",
        "Push a grey Axle 5 into the cross hole in the middle of each rotor, 2 holes deep, so that 3 stick out.",
        "Push a yellow L-beam 2×4 onto each axle by the cross hole at the end of its long leg. The long leg points straight down, and the short leg points forwards.",
        "Push a second yellow L-beam 2×4 onto each axle by the same hole. Its long leg points straight back, and its short leg up.",
        "Push a black bent beam 4-4 onto each axle by the cross hole at one end. The half with the axle points straight up, and the other half slopes up to the front."],
      { check: "The two feet are mirror images. On each, one yellow L-beam points down, one points back, and the black beam points up. The end of each axle is level with the outer side of the black beam: if it has slid in, pull it out again.", tip: "Look at the foot from the side. After the leg that stands there comes <b>a wide gap</b> and then the longest leg. When the foot turns forwards, the back of the rabbit sinks into the gap, and the long leg lifts it out again." });
    for (const s of SIDES) {
      const n = s > 0 ? "R" : "L";
      b.axle(5, [AX, Y, s * 9]);
      b.add("lbeam", [AX, Y - 3, s * 9], { args: { a: 2, b: 4 } }, `stand${n}`);
      b.add("lbeam", [AX - 3, Y, s * 10], { rot: orient([0, 1, 0], [1, 0, 0]), args: { a: 2, b: 4 } }, `heel${n}`);
      b.add("bent", [AX, Y, s * 11], { rot: orient([0, 1, 0], [1, 0, 0]), args: { kind: "4-4" } }, `leap${n}`);
    }

    b.step("Head", "The distance sensor is the rabbit's face, and two bent beams are its ears.",
      ["Each side of the distance sensor has two holes, one above the other. Push the short end of a blue long pin into the lower one, up to the ring, and a black pin into the upper one.",
        "Press a yellow bent beam 7-3 onto the two pins on each side, with the fourth and the sixth hole of its long part, counted from the end. The bend is at the top and points away from the eyes.",
        "From outside, push a black pin into the second and the third hole of each ear. The end hole is a cross hole and stays empty."],
      { check: "Both ears stand up straight and bend back. On each side, three pins stick out by one hole, one above the other." });
    b.add("distance", [HEAD + 2.65, Y + 5, 0], { args: { port: "C" } }, "eyes");
    for (const s of SIDES) {
      long([HEAD, Y + 4, s * 4], s); b.pin([HEAD, Y + 6, s * 3.5]);
      for (const y of [2, 3]) b.pin([HEAD, Y + y, s * 4.5]);
      b.add("bent", [HEAD, Y + 1, s * 4], { rot: orient([0, 1, 0], [-1, 0, 0]), args: { kind: "7-3" } }, s > 0 ? "earR" : "earL");
    }

    b.step("Front legs", "They hold the head, and they end in smooth paws that slide over the floor.",
      ["From outside, push the short ends of two long pins into the two front holes of each side beam, up to the ring.",
        "Hold the head over the front end of the hub, the eyes looking forwards. On the right, press a white L-beam 3×5 onto the two pins of the side beam and the three pins of the head. Its corner is at the front hole, its short leg points back, and the last three holes of its long leg are on the head's pins.",
        "Press a yellow L-beam 2×4 onto the two lower pins, on top of the white one. Its corner is at the front, its short leg points back and its long leg down.",
        "Do the same on the left."],
      { check: "The rabbit stands level on two paws and two hind feet, and its head doesn't wobble.", tip: "The front has <b>no wheels</b>. With wheels it would roll back when the back lands." });
    for (const s of SIDES) {
      for (const x of [HEAD - 1, HEAD]) long([x, Y, s * 5], s);
      b.add("lbeam", [HEAD, Y, s * 5], { rot: orient([-1, 0, 0], [0, 1, 0]), args: { a: 3, b: 5, color: C.white } }, s > 0 ? "neckR" : "neckL");
      b.add("lbeam", [HEAD, Y, s * 6], { rot: orient([-1, 0, 0], [0, -1, 0]), args: { a: 2, b: 4 } }, s > 0 ? "pawR" : "pawL");
    }

    b.step("Tail", "A small round tail.",
      ["The back end of the hub has two columns of three holes. Push a black pin into the top hole of each.",
        "Press a magenta Beam 5 across onto them, with its end holes.",
        "Push the round end of a blue axle pin into the middle hole of the beam, and press a small wheel onto its cross end."],
      { check: "The tail sits in the middle and doesn't touch the feet when they turn." });
    for (const z of [-2, 2]) b.pin([HUB - 5.5, Y + 2, z], "x");
    b.beam(5, [HUB - 6, Y + 2, -2], orient([0, 0, 1], [0, 1, 0]), C.magenta);
    b.add("axlePin", [HUB - 6.5, Y + 2, 0], { rot: [0, -Q, 0] }).add("wheel", [HUB - 7, Y + 2, 0], { rot: [0, Q, 0], args: { d: 24, w: 7 } }, "tail");

    b.add("block", [HEDGE + 1.5, 5, 0], { args: { x: 3, y: 10, z: 34, color: "#00852b" }, prop: true }, "hedge");
  },
  camera: { pos: [25, 19, 34], target: [1, 5, 0] },
  programCamera: { pos: [48, 42, 92], target: [42, 2, 0] },
  trail: ["A", "B"],
  done: "Every part is in. Before every start, turn both feet until the marks on the motors are in line: the rabbit then stands on the yellow legs next to the motors, and the black beams point up. Fold up the spare cable of each motor and tuck it in between the motor and the front leg. Turn both feet once round by hand: nothing may touch a cable. To charge the hub, plug the USB cable in at the front, under the rabbit's chin. Put the rabbit on the floor and not on a table, because it hops about 17 cm at a time. For the third program it needs a hedge: a shoe box will do, about 60 cm in front of its nose.",
  controls: [{ port: "A", label: "Left foot, motor A", min: -360, max: 360, from: "Hind feet" }, { port: "B", label: "Right foot, motor B", min: -360, max: 360, from: "Hind feet" }],
  demos: [
    { caption: "Both feet turn once. The rabbit crouches, leaps and lands.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=200)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. Its weight lies well in front of the hind feet. Further back, the nose would go up in place of the tail.", tags: ["hub"] },
    { name: "Side beams", group: "Body", job: "The chassis. The motors, the head and the front legs hang on them.", steps: ["Side beams"] },
    { name: "Left motor", group: "Legs", port: "A", job: "Turns the left hind foot." },
    { name: "Right motor", group: "Legs", port: "B", job: "Turns the right hind foot. When only one foot hops, the rabbit turns." },
    { name: "Hind feet", group: "Legs", job: "Two short legs and a long one. How far each reaches decides how high the back of the rabbit is.", steps: ["Hind feet"] },
    { name: "Front legs", group: "Legs", job: "They carry the front and slide along.", tags: ["pawR", "pawL", "neckR", "neckL"] },
    { name: "Ears", group: "Head", job: "They only make it a rabbit.", tags: ["earR", "earL"] },
    { name: "Eyes", group: "Head", port: "C", job: "The distance sensor measures how far away the thing in front of the rabbit is." },
  ],
  readouts: w => { const p = pose(w), n = Math.round(p.nose); return [{ label: "From the start", value: `${Math.round(Math.hypot(p.x, p.z) / 10)} cm` }, { label: "Nose", value: n ? `${Math.abs(n)}° ${n > 0 ? "up" : "down"}` : "level" }]; },
  programs: [
    {
      title: "Hop", goal: "The rabbit hops at least three times and stands as it did at the start.",
      desc: "Every whole turn of the feet is one hop. The motors turn evenly, but the feet are uneven, so the back sinks slowly and goes up fast. After four hops the rabbit is at the hedge, so don't let it hop more often than that. Try 100 instead of 300, and then 1000: with fast feet the nose goes up high first. What happens with 180° instead of 360°?",
      ideas: ["motor pair", "for", "uneven foot"],
      uses: [{ sig: "motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=300)", desc: "turns both feet once, straight on" }],
      code: `${HEAD_CODE}
async def main():
    for n in range(3):
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=300)
        await runloop.sleep_ms(300)

runloop.run(main())
`,
      check: w => fell(w) ?? apart(w) ?? few(w) ?? stands(w),
    },
    {
      title: "Crouch and leap", goal: "Three times the rabbit crouches slowly, waits, and leaps at least twice as fast.",
      desc: `A real rabbit gathers itself before it leaps. ${CROUCH}° after standing, the back is as low as it gets. The program stops the feet there for a moment. Then it turns them on as fast as the motors can, about 400° a second in such a short leap, and in the end slowly back to where they began. The three parts make 360° together. Change one of them, and the next hop begins in the wrong place.`,
      ideas: ["function", "speed", "phases of a turn"],
      uses: [{ sig: "async def crouch():", desc: "a function for each part of the hop" }, { sig: "acceleration=10000", desc: "how fast the motors get faster. Without it, it is 1000, and such a short leap is over before they are fast" }],
      code: `${HEAD_CODE}
async def crouch():
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, ${CROUCH}, 0, velocity=100)

async def leap():
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, ${LEAP}, 0, velocity=1000, acceleration=10000)

async def sit():
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, ${360 - CROUCH - LEAP}, 0, velocity=300)

async def main():
    for n in range(3):
        await crouch()
        await runloop.sleep_ms(500)
        await leap()
        await sit()
        await runloop.sleep_ms(300)

runloop.run(main())
`,
      check: w => {
        const bad = fell(w) ?? apart(w) ?? few(w); if (bad) return bad;
        for (let k = 0; k < 3; k++) {
          const [a, b, c, d, e] = [10, CROUCH - 15, CROUCH + 15, CROUCH + 30, CROUCH + 90].map(x => reached(w, 360 * k + x)!), n = `hop ${k + 1}`;
          const still = w.trail!.stands.reduce((most, s, i, all) => (i && s.t >= b && all[i - 1].t <= c ? Math.max(most, s.t - all[i - 1].t) : most), 0);
          if (still < 0.3) return `Before ${n}, the rabbit didn't wait for 0.3 seconds in its lowest crouch, about ${CROUCH}° after standing.`;
          const slow = (CROUCH - 25) / (b - a), fast = 60 / (e - d);
          // a little less than twice, because a picture has a length
          if (fast < 1.93 * slow) return `In ${n}, the feet turned at ${Math.round(slow)}° a second in the crouch and at ${Math.round(fast)}° in the leap. That is not twice as fast.`;
        }
        return stands(w);
      },
    },
    {
      title: "Round the hedge", goal: "After at least two hops towards the hedge, the rabbit turns by 75° or more. Then it hops on.",
      desc: "The eyes look only while the rabbit sits, because in a hop its nose points at the floor or at the sky. Nearer than 25 cm it turns: now only the left foot hops, and that takes the rabbit round to the right. The hub measures how far it has turned. Try the right foot instead. For that, use port.B and 360.",
      ideas: ["distance sensor", "yaw", "while"],
      uses: [{ sig: "distance_sensor.distance(port.C)", desc: "how far away it is, in mm, or -1 when it sees nothing" }, { sig: "motion_sensor.tilt_angles()[0]", desc: "how far the hub has turned, in tenths of a degree" }],
      code: `from hub import port, motion_sensor
import distance_sensor, motor, motor_pair, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)

async def hop():
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=400)
    await runloop.sleep_ms(300)

async def hop_round():
    await motor.run_for_degrees(port.A, -360, 400)
    await runloop.sleep_ms(300)

def hedge_ahead():
    return 0 < distance_sensor.distance(port.C) < 250

def turned():
    return abs(motion_sensor.tilt_angles()[0]) / 10

async def main():
    while not hedge_ahead():
        await hop()
    while turned() < 80:
        await hop_round()
    for n in range(2):
        await hop()

runloop.run(main())
`,
      check: w => {
        const bad = fell(w); if (bad) return bad;
        const s = w.trail!.stands.map(x => feet(x.at)), first = s.findIndex(([l, r]) => Math.abs(l - r) > 25), least = (x: number[]) => Math.min(...x);
        if (first < 0) return "Both feet have done the same, so the rabbit hasn't turned.";
        if (least(s[first]) < 700) return "It turned before it had made two whole hops.";
        const away = Math.round(Math.abs(pose(w).right)), end = now(w), last = s.findIndex((_, i) => s.slice(i).every(([l, r]) => Math.abs(l - r - (end[0] - end[1])) <= 25));
        if (away < 75) return `At the end it points only ${away}° away from the way it hopped at first.`;
        return least(end) - least(s[last]) < 330 ? "After the turn it hasn't hopped on with both feet." : undefined;
      },
    },
    {
      title: "Know your feet", type: "Challenge", goal: "The rabbit turns its feet once round in steps of 30° or less. Then it goes into its lowest crouch and stays there.",
      desc: `How did we know that the back is lowest after about ${CROUCH}°? The rabbit can find out by itself. It turns its feet by 15°, looks how far its nose points up, and remembers the best place. Then it goes there. It only measures every 15°, so it finds 90°: smaller steps come nearer. The numbers are tenths of a degree, so 55 is 5.5° up, and a minus means that the nose points down. Write them down and draw them as a curve: that is the shape of the foot.`,
      ideas: ["measure", "maximum", "motion sensor"],
      uses: [{ sig: "motion_sensor.tilt_angles()[1]", desc: "how far the nose points up or down, in tenths of a degree" }, { sig: "if nose > highest:", desc: "keeps the highest number seen so far" }],
      code: `from hub import port, motion_sensor
import motor_pair, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)

async def main():
    highest = 0
    best = 0
    for n in range(24):
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, 15, 0, velocity=200)
        await runloop.sleep_ms(150)
        nose = motion_sensor.tilt_angles()[1]
        print((n + 1) * 15, "degrees: nose", nose)
        if nose > highest:
            highest = nose
            best = (n + 1) * 15
    print("lowest crouch at", best)
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, best, 0, velocity=100)

runloop.run(main())
`,
      check: w => {
        const bad = fell(w) ?? apart(w); if (bad) return bad;
        const at = rests(w); let far = 0;
        for (const a of at) { if (far >= 345) break; if (a - far > 32) return `From ${Math.round(far)}° to ${Math.round(a)}° it didn't stop to measure.`; far = Math.max(far, a); }
        if (far < 345) return `It has measured only the first ${Math.round(far)}° of the turn.`;
        const end = ((now(w)[1] % 360) + 360) % 360;
        return Math.abs(end - CROUCH) > 15 ? "It has measured its feet, but it doesn't end in its lowest crouch." : undefined;
      },
    },
  ],
});
export default rabbit;
