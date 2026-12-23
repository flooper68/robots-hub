import { orient } from "../orient";
import { Build, Q, type Model } from "../build";
import { handA, MOTOR, motor, pointAt, r0, r1, run, turnBy, turnOf, way, type Mechanism } from "../mech/kit";
import type { World } from "../../sim/World";

// Everything turns about upright axles here. The ring's middle is above (0, −1), the motor's rotor below (−2, 3): 2 across and
// 4 along is 4.47 holes, and 12 + 60 teeth want 4.5. That is 0.2 mm too close; with the
// shapes of the real teeth the small gear can still move at least 1 degree there.
/** Middle of the turntable, and the two walls 3 holes in front of it and behind it. */
const Z = -1, FRONT = Z + 3, BACK = Z - 3;
/** The motor's rotor, and the height of the teeth. */
const RX = -2, RZ = 3, TEETH = 8.5;
/** Lying flat: a part's own z points up. */
const FLAT = [-Q, 0, 0] as [number, number, number];

/** How far the middle of the load is from the line the turntable turns about, in mm. */
const reach = (w: World, m: Model) => { const p = pointAt(w, m, "load", [0, 0, 0]); return Math.hypot(p.x, p.z - Z) * 8; };
/** Says so when the arm didn't end where the page promises. */
const ends = (want: number) => (w: World, m: Model) => { const a = Math.abs(turnOf(w, m, "arm")); return Math.abs(a - want) < 1 ? undefined : `the arm turned ${r1(a)}°, not ${want}°`; };

const mechanism: Mechanism = {
  id: "turntable", name: "Turntable", cat: "Gears",
  oneLiner: "A wide bearing carries a load off to one side, and the teeth round it slow the motor down.",
  how: [
    "The turntable is two rings that turn on each other. The lower one is pinned to the frames; the upper one carries the arm.",
    "The load's middle is outside the ring, so it tries to tip the arm. The wide ring holds the arm up near the load and down on the far side. A thin axle in one hole would lean.",
    "The upper ring has 60 teeth and the motor's gear 12. Five turns of the motor are one turn of the arm, the other way round, with five times the turning force, less a little friction.",
  ],
  formula: "ratio = 60 ÷ 12 = 5",
  tryThis: "Hold the foot and press gently on the load, then lift it a little. Feel how little the ring gives. Then turn the motor 90° and see how far the arm has gone: a fifth of that, 18°.",
  note: "The turntable here has no play at all. A real one rocks by a hair, because its two halves need a little room to turn.",
  combines: ["gear", "bearing", "clock"],
  hand: handA(-1800, 1800),
  programs: [
    { ...turnBy(1800, 720, "Once round", "Five turns of the motor take the load round once, back to where it began."), check: ends(360) },
    { title: "Four stops", desc: "The motor turns 450° at a time, and the arm a quarter turn. After the fourth it is back where it began.", code: run(`for i in range(4):\n    await motor.run_for_degrees(port.A, 450, 500)\n    await runloop.sleep_ms(700)`), check: ends(360) },
    { title: "Over and back", desc: "Like a crane: half a turn to put something down on the other side, a wait, and half a turn back.", code: run(`await motor.run_for_degrees(port.A, 900, 500)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, -900, 500)`), check: ends(0) },
  ],
  readouts: (w, m) => { const a = turnOf(w, m, "in"), b = turnOf(w, m, "arm"); return [
    { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Arm", v: `${r0(Math.abs(b))}°${way(a, b)}`, c: "out" },
    { k: "Motor ÷ arm", v: Math.abs(b) < 1 ? "–" : r1(Math.abs(a / b)), c: "ink" }, { k: "Load from the middle", v: `${r0(reach(w, m))} mm`, c: "ink" }]; },
  anatomy: [
    { ...MOTOR, job: "The input. It lies flat with its rotor facing up, and its side is pinned to both upright frames." },
    { tag: "in", name: "12-tooth gear", job: "Turns with the motor and pushes the ring's teeth along, one by one.", whole: true },
    { tag: "table", name: "Turntable", job: "Gear and bearing in one. The lower half stays still; the upper half has the 60 teeth. Its middle is open." },
    { tag: "arm", name: "Arm", job: "An open frame, pinned to the upper half on both sides. It reaches out to the right, past the ring.", whole: true },
    { tag: "load", name: "Load", job: "An 88 mm wheel lying flat on four pins. Here it is only a weight: it doesn't roll." },
    { tag: "wall", name: "Upright frames", job: "Two frames, 6 holes apart, hold the lower half between them. The motor fits through their openings." },
    { tag: "foot", name: "Foot", job: "The wide frame on the table. The weight stays above it wherever the load points, so nothing tips over." },
  ],
  uses: {
    examples: [["Excavators", "The cab, engine and arm sit on one wide bearing. A motor turns a small gear along its big ring of teeth, and the whole upper part swings round."], ["Wind turbines", "The housing at the top of the tower turns to face the wind. Several motors with small gears push on one big toothed ring."], ["Cranes", "A bearing like this, called a slewing ring, carries the upper part of many cranes and stops it from tipping off."]],
    history: "Bronze ball bearings nearly 2,000 years old were found with two Roman ships in Lake Nemi, near Rome, most of them when the ships were recovered between 1928 and 1932. They probably carried a platform that turned, but nobody is sure what it was for.",
  },
  build: () => {
    const b = new Build();
    b.step("Foot and two walls", "Lay the largest open frame on the table, a short side towards you. Pin two corner blocks to the bottom of each of two 7×11 frames, one at each end, and press the blocks into the long sides of the foot: the back pair into the last two holes, the front pair into the second and third holes from the front. The two walls stand upright, 6 holes apart, with the blocks on their outer sides. Two pins each way: nothing can swing.");
    b.add("frame", [0, 0.5, 0], { rot: orient([0, 0, 1], [1, 0, 0]), args: { l: 15, w: 11 } }, "foot");
    b.add("frame", [0, 4.5, FRONT], { args: { l: 11, w: 7 } }, "wall").add("frame", [0, 4.5, BACK], { args: { l: 11, w: 7 } }, "wallBack");
    for (const x of [-5, 5]) {
      b.add("cornerPins", [x, 1.5, FRONT + 1], { rot: orient([-1, 0, 0], [0, 1, 0]) });
      b.add("cornerPins", [x, 1.5, BACK - 1]);
    }
    b.step("Motor", "Push four black pins into the left side of the large motor: two in the holes just behind its rotor, two at the back end. Slide the motor through both openings from the front, rotor up and at the front end, then press it sideways against the left posts. It now ties the two walls together. Later, plug it into port A of the hub.");
    b.add("motorL", [RX, 5, RZ], { rot: orient([0, 0, 1], [1, 0, 0]), args: { port: "A" } }, "motor");
    for (const z of [FRONT, BACK]) for (const y of [2.5, 4.5]) b.pin([-4.5, y, z], "x");
    b.step("Turntable", "Lower the turntable between the tops of the walls, teeth up. Push two long pins through each wall into the lower half. They stick out one hole on the outside. Turn the upper half by hand: it runs easily and hardly rocks.");
    b.add("turntable", [0, TEETH, Z], { rot: FLAT, args: { teeth: 60 } }, "table");
    for (const z of [FRONT, BACK]) for (const x of [-1, 1]) b.add("longPin", [x, 7.5, z]);
    b.step("Small gear", "Push the axle down into the rotor and slide two bushes onto it, then the 12-tooth gear. The bushes hold the gear at the height of the ring. If the teeth don't meet the gaps, turn the ring a little. Now turn the ring slowly, once round, and count the small gear: five turns. It takes some force, because the motor turns with it.");
    b.axle(6, [RX, 5.9, RZ], "y").add("bush", [RX, 6.5, RZ], { rot: FLAT }).add("bush", [RX, 7.5, RZ], { rot: FLAT });
    b.add("gear", [RX, TEETH, RZ], { rot: FLAT, args: { teeth: 12 } }, "in");
    b.step("Arm", "Lay the third 7×11 frame round the two bars on top of the turntable, reaching out to the right. Push two long pins through each long side into the bars. The arm is now part of the upper half.");
    b.add("frame", [3, 9.5, Z], { rot: FLAT, args: { l: 11, w: 7 } }, "arm");
    for (const z of [FRONT, BACK]) for (const x of [-1, 1]) b.add("longPin", [x, 9.5, z]);
    b.step("Load", "Push four long pins down into the long sides of the arm, until one hole's length is in: on each side the first and the third hole from the right that face up. Lay the wheel on them and turn it until all four go into the holes between its spokes, then press it down. Its middle is now 6 holes, 48 mm, from the middle of the ring, and the ring's teeth are only 30 mm out.");
    for (const z of [FRONT, BACK]) for (const x of [4, 8]) b.add("longPin", [x, 10.5, z], { rot: FLAT });
    b.add("wheel", [6, 10.875, Z], { rot: FLAT, args: { d: 88, w: 14 } }, "load");
    return b.done("turntable", "Turntable", { pos: [-15, 21, 27], target: [2, 5.5, 0] });
  },
};
export default mechanism;
