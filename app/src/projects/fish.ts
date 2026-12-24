import { at, meet, type Model, type XY } from "../library/build";
import { pointAt, r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import type { V3 } from "./types";
import { robot } from "./build";

/**
 * A flat fish over the hub, seen from above, its head on the left. Everything moves level, so the places here are
 * [x, z] on the plan, and y is the layer:
 *   4.5 the frame, 5.5 the front beam, 6.5 the gears, 7.5 the cranks, 8.5 the links, 9.5 the middle of the fish,
 *   10.5 its front and its tail, 11.5 and up what lies on them.
 *
 * A medium motor lies at the hub's right end, rotor up. Its gear has 20 teeth, and so have the two in the front beam,
 * with a gear of 12 between each two: all three turn the same way, equally fast. The cranks on them stand a quarter
 * turn apart, and each link pushes the fish to and fro at another place. So these places do the same thing one after the
 * other: a wave. Minus turns it round.
 */
const ROW = 3, POST: XY = [-5, -1], SEG = 4;
const SHAFTS: XY[] = [[-1, ROW], [3, ROW], [7, ROW]];
/** Where the pin of each crank is at the motor's zero, as an angle on the plan: left, towards you, right. */
const PINS = SHAFTS.map((s, i) => at(s, 1, [Math.PI, Math.PI / 2, 0][i]));
const J1 = meet(POST, SEG, PINS[0], SEG, -1), J2 = meet(J1, SEG, PINS[1], SEG, -1), J3 = meet(J2, SEG, PINS[2], SEG, -1);
const JOINTS = [J1, J2, J3], PARTS: [XY, XY][] = [[POST, J1], [J1, J2], [J2, J3]];

/** Upright, for pins, axles, gears and bushes. */
const UPR = orient([1, 0, 0], [0, 0, -1]);
const put = (p: XY, y: number): V3 => [p[0], y, p[1]];
/** Level, and pointing from one place to another. */
const flat = (from: XY, to: XY): V3 => { const l = Math.hypot(to[0] - from[0], to[1] - from[1]), x = (to[0] - from[0]) / l, z = (to[1] - from[1]) / l; return orient([x, 0, z], [z, 0, -x]); };
/** On part i of the fish, k holes from its front joint towards the back one, and so many to the side. */
const on = (i: number, k: number, side = 0): XY => { const [p, q] = PARTS[i], x = (q[0] - p[0]) / SEG, z = (q[1] - p[1]) / SEG; return [p[0] + x * k - z * side, p[1] + z * k + x * side]; };

const turns = (w: World) => (w.hub.angles().A ?? 0) / 360;
const waves = (w: World, n: number) => (Math.abs(turns(w) - n) > 0.03 ? `The motor made ${turns(w).toFixed(2)} turns, not ${n}.` : undefined);
/** How far a place on the fish is from the middle line, in millimetres: plus is towards you. */
const side = (w: World, m: Model, tag: string, k: number) => `${r0((pointAt(w, m, tag, [k, 0, 0]).z - POST[1]) * 8)} mm`;

export const fish = robot({
  id: "fish", name: "Swimming fish", time: "about 45 min", level: "Intermediate",
  blurb: "Three cranks, each a quarter turn behind the one before, send a wave from the head of a fish to its tail.",
  build: b => {
    b.step("Pond", "A frame on the hub. It carries the gears and the fish.",
      ["Lay the hub flat, its lights up. Turn it so that ports B, D and F face you.", "The top of the hub has a hole near each corner. Push the short end of a long pin into each of the two on the left, and a black pin into the back one on the right. The front one on the right stays empty.", "Press the magenta frame 7×11 onto the pins. Its edges lie exactly on the edges of the hub.", "The front edge of the frame has six holes from above, counted with the corners. Push a black pin into the second one from the left.", "Lay a magenta Beam 11 along the front edge. Press its left end hole onto the long pin and its third hole onto the black one.", "Press the end hole of a yellow Beam 3 onto the long pin at the back. The beam lies on the left edge and points towards you."],
      { check: "The front beam and the yellow one lie flat on the frame." });
    b.add("hub", [0, 2, 0], {}, "hub");
    b.pin([5, 4, -3], "y");
    for (const z of [-3, 3]) b.add("longPin", [-5, 4.5, z], { rot: UPR });
    b.add("frame", [0, 4.5, 0], { rot: [-Math.PI / 2, 0, 0], args: { l: 11, w: 7 } }, "pond");
    b.pin([-3, 5, ROW], "y");
    b.beam(11, [-5, 5.5, ROW], flat([0, 0], [1, 0]), PLASTIC.magenta, "front");
    b.beam(3, [-5, 5.5, -3], flat([0, 0], [0, 1]), PLASTIC.yellow, "side");

    b.step("Motor", "The motor lies at the right end of the hub, its rotor up.",
      ["The right end of the hub has two columns of three holes. In the column nearer to you, push a black pin into the top hole and one into the bottom hole.", "Lay a medium motor on the table, rotor up and at the front, cable at the back.", "On its left side are four holes in a square, near the rotor. Of these four, press the two at the back onto the pins."],
      { check: "The motor lies flat on the table and against the hub. The rotor is in line with the front beam." });
    for (const y of [0.5, 2.5]) b.pin([5.5, y, 2], "x");
    b.add("motorM", [7, 3, ROW], { rot: orient([0, 0, 1], [1, 0, 0]), args: { port: "A" } }, "motor");

    b.step("Gears", "Five gears in a row pass the motor's turn along the front.",
      ["Turn the rotor until the mark on it is in line with the one on the motor. That is the motor's zero.", "Push an axle 6 into the rotor, two holes deep. Slide 2 bushes onto it, and then a gear with 20 teeth.", "Count the holes of the front beam from the left. Put an axle 4 into each of these: the fifth and the ninth hole. The axles go down to the hub.", "Push the round end of a smooth axle-pin into each of these: the seventh and the last hole.", "Slide a gear with 12 teeth onto each of the two axle-pins.", "Slide a gear with 20 teeth onto each of the two axles. Before the teeth meet, turn it until one bar of its cross points along the front beam, like the one on the motor. The small gears turn freely and fit themselves in."],
      { check: "Turn the rotor by hand. All three big gears turn the same way and equally fast. Then turn it back to zero.", mechanism: "idler", tip: "<b>The small gears</b> only pass the turn on. Two gears that touch turn opposite ways, so with a small one between them two big ones turn the same way." });
    const motorShaft = SHAFTS[2];
    b.add("axle", put(motorShaft, 5), { rot: UPR, args: { length: 6 } });
    for (const y of [4.5, 5.5]) b.add("bush", put(motorShaft, y), { rot: UPR });
    for (const s of SHAFTS.slice(0, 2)) b.add("axle", put(s, 6), { rot: UPR, args: { length: 4 } });
    SHAFTS.forEach((s, i) => b.add("gear", put(s, 6.5), { rot: UPR, args: { teeth: 20 } }, `gear${i + 1}`));
    for (const x of [1, 5]) b.add("smoothAxlePin", [x, 6, ROW], { rot: UPR }).add("gear", [x, 6.5, ROW], { rot: UPR, args: { teeth: 12 } });

    b.step("Cranks", "They stand a quarter turn apart. That is what makes the wave.",
      ["An azure Beam 2 has a round hole and a cross hole. Each of the three big gears has an axle sticking out. Slide the cross hole of a Beam 2 onto each.", "With the rotor at zero, the round hole of the left one points to the left, that of the middle one towards you, and that of the right one to the right.", "Push a smooth pin into each round hole, from above.", "Press the end hole of a magenta Beam 5 onto each smooth pin. Let the three beams point to the back."],
      { check: "The rotor is still at zero, and the cranks point left, towards you and right.", mechanism: "crank", tip: "<b>A quarter turn</b> is the smallest step a cross hole allows. If a crank points the wrong way, lift it off, turn it and put it back." });
    SHAFTS.forEach((s, i) => b.add("beam2", put(s, 7.5), { rot: flat(s, PINS[i]), args: { color: PLASTIC.azure } }, `crank${i + 1}`).add("smoothPin", put(PINS[i], 8), { rot: UPR }));
    SHAFTS.forEach((_, i) => b.beam(5, put(PINS[i], 8.5), flat(PINS[i], JOINTS[i]), PLASTIC.magenta, `link${i + 1}`));

    b.step("Backbone", "The black beam swings on a post, and a joint ties the middle of the fish to it.",
      ["Push an axle 8 through the free end hole of the yellow Beam 3 and the frame below it, down to the hub. Slide 4 bushes onto it. That is the post.", "Push the short end of a smooth long pin into the free end hole of the left link, from above, up to the ring on the pin. Do the same with the middle link. Hold the link from below.", "Press the end holes of a magenta Beam 5 onto these two pins. That is the middle of the fish.", "Push a black pin into each of these holes of this beam: the second and the fourth. Press the end holes of a yellow Beam 3 onto them.", "Slide the middle hole of a black Beam 9 onto the post, so that the beam lies from left to right. Press its right end hole onto the left pin."],
      { check: "Turn the rotor slowly by hand. The black beam swings on the post, and the middle moves with it. The right link still swings freely: keep it pointing to the back. Turn the rotor back to zero.", tip: "<b>Two holes, then the hub:</b> the post stands in the yellow beam on the frame and in the frame itself, so it can't lean." });
    b.add("axle", put(POST, 8), { rot: UPR, args: { length: 8 } }, "post");
    for (const y of [6.5, 7.5, 8.5, 9.5]) b.add("bush", put(POST, y), { rot: UPR });
    for (const j of [J1, J2]) b.add("smoothLongPin", put(j, 9.5), { rot: UPR });
    b.beam(5, put(J1, 9.5), flat(J1, J2), PLASTIC.magenta, "middle");
    for (const k of [1, 3]) b.add("pin", put(on(1, k), 10), { rot: UPR });
    b.beam(3, put(on(1, 1), 10.5), flat(J1, J2), PLASTIC.yellow, "back");
    b.beam(9, put(on(0, -4), 10.5), flat(POST, J1), PLASTIC.black, "spine");

    b.step("Tail", "The last part of the fish, with a fin to each side. Build it on the table first.",
      ["Lay a yellow L-beam 2×4 on the table, its short leg to the left and its long leg pointing away from you. Push the short end of a long pin into its corner hole, from above, up to the ring.", "Press an azure Beam 7 on top, from left to right, with its second hole from the right on the pin. Its third hole from the right is now over the end of the short leg.", "Push a black pin into the right end hole of the azure beam. Press the other yellow L-beam onto both pins: its corner on the long pin, its short leg to the right, its long leg towards you.", "Push the short end of a smooth long pin into the free end hole of the right link, from above, up to the ring. Hold the link from below.", "Press the tail on. The left end hole of the azure beam goes onto the pin at the right end of the middle, and the end of the lower short leg, with the azure hole above it, onto the pin in the right link."],
      { check: "Seen from above, the two long legs are in one line. Turn the rotor by hand: now the whole fish bends. Then turn it back to zero." });
    const [p, q] = PARTS[2], u: V3 = [(q[0] - p[0]) / SEG, 0, (q[1] - p[1]) / SEG], v: V3 = [-u[2], 0, u[0]], minus = (a: V3): V3 => [-a[0], -a[1], -a[2]];
    b.add("lbeam", put(on(2, 5), 9.5), { rot: orient(minus(u), minus(v)), args: { a: 2, b: 4, color: PLASTIC.yellow } }, "finLow");
    b.add("longPin", put(on(2, 5), 10.5), { rot: UPR });
    b.beam(7, put(J2, 10.5), flat(J2, J3), PLASTIC.azure, "tail");
    b.add("pin", put(on(2, 6), 11), { rot: UPR });
    b.add("lbeam", put(on(2, 5), 11.5), { rot: orient(u, v), args: { a: 2, b: 4, color: PLASTIC.yellow } }, "finTop");
    b.add("smoothLongPin", put(J3, 9.5), { rot: UPR });

    b.step("Head", "A frame, with two wheels for eyes.",
      ["Slide a bush onto the top of the post, down to the black beam.", "Push a black pin into the third hole of the black beam from the left, and one into the seventh. Press the middle hole of a magenta Beam 5 onto each, square across the black beam.", "Push a black pin into each end hole of the two magenta beams, four in all.", "Lay a black frame 5×7 on top, a long side towards you. Each long side has four holes from above: press the second and the last one from the left onto the pins.", "Push the round end of a long axle-pin into each of the two corners on the left. Slide a half bush onto each, and then a small wheel."],
      { check: "Turn the rotor once round by hand. The fish bends freely, and nothing rubs." });
    b.add("bush", put(POST, 11.5), { rot: UPR });
    for (const k of [-2, 2]) {
      b.add("pin", put(on(0, k), 11), { rot: UPR }).beam(5, put(on(0, k, -2), 11.5), flat(on(0, k, -2), on(0, k, 2)), PLASTIC.magenta);
      for (const s of [-2, 2]) b.add("pin", put(on(0, k, s), 12), { rot: UPR });
    }
    b.add("frame", put(on(0, -1), 12.5), { rot: flat(POST, J1), args: { l: 7, w: 5 } }, "head");
    for (const s of [-2, 2]) b.add("axlePin3", put(on(0, -4, s), 13.5), { rot: UPR }).add("halfBush", put(on(0, -4, s), 13.27), { rot: UPR }).add("wheel", put(on(0, -4, s), 14.42), { rot: UPR, args: { d: 24, w: 14 } }, s < 0 ? "eyeBack" : "eyeFront");
  },
  free: ["eyeBack", "eyeFront"],
  camera: { pos: [1, 44, 17], target: [1, 7, 0] },
  done: "Every part is in. Turn the rotor by hand, the way the hands of a clock go, and watch the bend run from the head to the tail. Stop when the cranks point left, towards you and right again. Then start the first program and look at the fish from above.",
  controls: [{ port: "A", label: "Cranks, motor A", min: 0, max: 360, from: "Gears" }],
  demos: [{ from: "Tail", caption: "One turn of the motor: one wave.", code: "await motor.run_for_degrees(port.A, 360, 180)" }],
  components: [
    { name: "Hub", group: "Pond", job: "The computer and battery. The fish swims over it.", tags: ["hub"] },
    { name: "Frame and beams", group: "Pond", job: "Hold the post, and four of the five gears.", tags: ["pond", "front", "side"] },
    { name: "Motor", group: "Drive", port: "A", job: "Turns the right crank. One turn is one wave." },
    { name: "Gears", group: "Drive", job: "Turn the other two cranks the same way, equally fast.", tags: ["gear1", "gear2", "gear3"] },
    { name: "Cranks", group: "Drive", job: "Go round, each a quarter turn behind the one on its left.", tags: ["crank1", "crank2", "crank3"] },
    { name: "Links", group: "Drive", job: "Each one pushes and pulls the fish in a different place.", tags: ["link1", "link2", "link3"] },
    { name: "Head", group: "Fish", job: "Swings a little on the post.", tags: ["spine", "head", "eyeBack", "eyeFront"] },
    { name: "Middle", group: "Fish", job: "Joins the head to the tail, with a joint at each end.", tags: ["middle", "back"] },
    { name: "Tail", group: "Fish", job: "Reaches past the last link, so its end swings the furthest.", tags: ["tail", "finLow", "finTop"] },
  ],
  readouts: (w: World, m: Model) => [
    { label: "Waves", value: turns(w).toFixed(1) },
    { label: "First link", value: side(w, m, "spine", 8) }, { label: "Second link", value: side(w, m, "tail", 0) }, { label: "Third link", value: side(w, m, "tail", 4) },
    { label: "End of the tail", value: side(w, m, "tail", 6) },
  ],
  programs: [
    {
      title: "Swim", goal: "Four waves run from the head to the tail, and the fish ends as it began.", desc: "One turn of the motor is one wave. The left crank is the first to push, the middle one follows a quarter turn later, and the right one a quarter turn after that.",
      ideas: ["motor", "angle", "variable"],
      uses: [{ sig: "motor.run_for_degrees(port, degrees, velocity)", desc: "turn this far, at this many degrees a second" }],
      code: `from hub import port
import motor, runloop

WAVES = 4

async def main():
    # one turn, one wave
    await motor.run_for_degrees(port.A, WAVES * 360, 360)

runloop.run(main())
`,
      check: w => waves(w, 4),
    },
    {
      title: "Swim and glide", goal: "Three times: two quick waves, then a rest. The motor makes six turns in all.", desc: "The fish beats its tail and then keeps still, as if it glides through the water. Change how long it rests, and it looks lazy or in a hurry.",
      ideas: ["for", "sleep_ms"],
      uses: [{ sig: "runloop.sleep_ms(ms)", desc: "wait this many thousandths of a second" }],
      code: `from hub import port
import motor, runloop

async def main():
    for n in range(3):
        await motor.run_for_degrees(port.A, 720, 600)
        await runloop.sleep_ms(800)

runloop.run(main())
`,
      check: w => waves(w, 6),
    },
    {
      title: "Oh, a wall", type: "Challenge", goal: "The fish swims slowly, then faster and faster. Then it backs off: two waves run from the tail to the head. The wall is only pretend.", desc: "The speed grows by 150 each time round the loop. Minus turns the motor the other way. Then the right crank is the first, and the wave runs forwards along the fish. How many turns from its start is the motor at the end? Work it out before you run it.",
      ideas: ["range", "variable", "negative numbers"],
      uses: [{ sig: "range(150, 601, 150)", desc: "the numbers 150, 300, 450 and 600. It stops before 601" }],
      code: `from hub import port
import motor, runloop

async def main():
    for speed in range(150, 601, 150):
        await motor.run_for_degrees(port.A, 360, speed)
    await runloop.sleep_ms(500)
    await motor.run_for_degrees(port.A, -720, 300)

runloop.run(main())
`,
      check: w => waves(w, 2),
    },
    {
      title: "Your own fish", type: "Sandbox", goal: "No goal. Make a fish that sleeps, one that is startled, or one that never does the same thing twice.", desc: "This one swims as it likes: chance decides how many waves, how fast, and how long it rests.",
      ideas: ["random", "for"],
      uses: [{ sig: "random.randint(1, 3)", desc: "1, 2 or 3, as if you threw a dice with three sides" }],
      code: `from hub import port
import motor, random, runloop

async def main():
    for n in range(4):
        waves = random.randint(1, 3)
        speed = random.randint(200, 700)
        await motor.run_for_degrees(port.A, waves * 360, speed)
        await runloop.sleep_ms(random.randint(200, 1000))

runloop.run(main())
`,
    },
  ],
});
export default fish;
