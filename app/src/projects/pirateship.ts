import type { Model } from "../library/build";
import { bodyOf, deg, pointOf, r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { V3 } from "./types";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * A large motor stands in an upright frame, its rotor near the top. An L-beam on the rotor holds an axle two holes
 * higher, and the ship hangs on that axle on two beams. The motor doesn't push the ship: it rocks the axle by a few
 * millimetres. In step with the ship the small nudges add up, out of step they cancel. Gravity does the rest, so this
 * one needs the physics engine.
 *
 * Layers from the frame (z −4) to the front: −3 two level beams that hold the motor, −2 the L-beam, −1 the far side of
 * the hull, 0 and 2 the ropes, 1 the sail and the bow, 3 the near side of the hull. Under it lies the hub, z −3.5 … 3.5.
 * Rope, rope and hull make a triangle, 8, 8 and 4 holes long, so the ship can't fold.
 */
const F = -4, ROTOR = 13.5, TOP = ROTOR + 2, ROPE = 8, SIDE = 2 / ROPE, DOWN = Math.sqrt(1 - SIDE ** 2), HULL = TOP - ROPE * DOWN;
const UP: V3 = [0, 1, 0];
/** Hole k of a rope, counted from 0 at the axle. `s` is −1 for the one that goes to the stern, 1 for the one to the bow. (`0 +` turns −0 into 0.) */
const rope = (s: number, k: number, z: number): V3 => [0 + s * SIDE * k, TOP - DOWN * k, z];

/** How far the ship has swung to the right, in degrees. */
const heel = (w: World, m: Model) => { const a = pointOf(w, m, "hull", [2, 0, 0]), b = pointOf(w, m, "hull", [6, 0, 0]); return deg(Math.atan2(b[1] - a[1], b[0] - a[0])); };
/** How far it swings to each side, from where it is and how fast it moves. One swing to and fro takes half a second. */
const reach = (w: World, m: Model) => Math.hypot(heel(w, m), (w.dyn?.spin(bodyOf(w, m, "hull")!) ?? 0) / (2 * Math.PI / 0.5));
const arm = (w: World) => w.hub.angles().E ?? 0;

const program = (beat: string, main: string, against = "") => `from hub import light_matrix, port
import motor, orientation, runloop, time

light_matrix.set_orientation(orientation.LEFT)   # upright for you

${beat}
NUDGE = 5       # degrees to each side${against && `
AGAINST = 10    # after this many nudges, slow the ship down`}

async def rock(nudges):
    start = time.ticks_ms()
    for n in range(nudges):
        side = NUDGE if n % 2 == 0 else -NUDGE
${against}        motor.run_to_absolute_position(port.E, side, 500,
            acceleration=5000, deceleration=5000)
        light_matrix.write(str(n // 2 + 1))
        due = start + (n + 1) * BEAT
        await runloop.sleep_ms(due - time.ticks_ms())

async def main():
${main}
runloop.run(main())
`;

export const pirateship = robot({
  id: "pirateship", name: "Pirate ship", time: "about 30 min", level: "Beginner", engine: "dynamic",
  blurb: "A ship on a swing. The motor gives it only small nudges, but in the right rhythm they add up.",
  build: b => {
    b.step("Tower", "A tall frame on a wide plate. The ship will hang from its top.",
      ["Lay the base plate 11×19 on the table, a long side towards you.", "Count the rows of holes from the back: the row along the edge is the first. In the third row, push a black pin into the seventh hole from the left and another one into the eleventh.", "Hold the azure frame 11×15 upright. It has five holes in its lower edge. Press the second and the fourth of them onto the two pins."],
      { check: "The frame stands upright. Three rows of holes are free to the left of it and five to the right." });
    b.plate(0, -1);
    for (const x of [-3, 1]) b.pin([x, 1, F], "y");
    b.add("frame", [-1, 8.5, F], { rot: orient(UP, [-1, 0, 0]), args: { l: 15, w: 11 } }, "tower");

    b.step("Hub", "The hub lies in front of the tower. Its weight keeps everything standing while the ship swings.",
      ["The bottom bar of the frame has a row of six holes on its front, the corners included. Counted from the left, push a black pin into the second, the third and the sixth.", "Push another one into the front of the frame's right side, into the next hole above the corner.", "Lay the hub on the plate, its lights up and its USB socket on the right. Press its back side onto the four pins."],
      { check: "The hub lies flat on the plate, in the middle between left and right." });
    for (const [x, y] of [[-4, 1.5], [-2, 1.5], [4, 1.5], [4, 3.5]]) b.pin([x, y, F + 0.5]);
    b.add("hub", [0, 3, 0], {}, "hub");

    b.step("Motor", "The motor hangs inside the frame, its rotor near the top.",
      ["Count the holes on the front of the frame's left side from below, the corner included. Push a black pin into the fourth and one into the fifth. Do the same on the right side.", "Press a magenta Beam 11 across onto the two lower pins, and another one onto the two upper pins, with their end holes.", "From behind, push a black pin into the fifth and the ninth hole of each magenta beam, counted from the left when you look from the front.", "Hold the large motor upright, its rotor at the top and facing you, its cable at the bottom. From behind, press the four lowest holes of its front onto the four pins."],
      { check: "The rotor looks out above the magenta beams, straight above the middle of the hub." });
    for (const y of [ROTOR - 6, ROTOR - 4]) for (const x of [-6, 4]) b.pin([x, y, F + 0.5]);
    for (const y of [ROTOR - 6, ROTOR - 4]) b.beam(11, [-6, y, F + 1], [0, 0, 0], PLASTIC.magenta);
    for (const y of [ROTOR - 6, ROTOR - 4]) for (const x of [-2, 2]) b.pin([x, y, F + 0.5]);
    b.add("motorL", [0, ROTOR, F + 0.5], { rot: orient(UP, [-1, 0, 0]), args: { port: "E" } }, "motor");

    b.step("Rocking arm", "A short arm on the rotor. The ship will hang from its axle.",
      ["Turn the rotor until the mark on it is in line with the one on the motor. That is the motor's zero.", "Push a black pin into the top hole and one into the bottom hole of the rotor.", "Take the yellow L-beam 2×4. Push an Axle 7 through the cross hole at the end of its long leg. Push a half bush onto the back end of the axle until the axle sticks out a quarter of a hole. Then push the axle forwards until the half bush touches the L-beam.", "Press the L-beam onto the two pins, the long leg upright, the axle at the top, the short leg to the right. Slide a grey bush onto the axle, up to the L-beam."],
      { check: "The axle points towards you, right above the rotor. When you turn the rotor a little, the axle moves to the side.", tip: "<b>Small on purpose.</b> The axle is two holes above the middle of the rotor. When the motor turns 5 degrees, the axle moves only 1.4 mm." });
    for (const y of [-1, 1]) b.pin([0, ROTOR + y, F + 1.5]);
    b.add("lbeam", [0, ROTOR - 1, F + 2], { args: { a: 2, b: 4 } }, "arm");
    b.axle(7, [0, TOP, 0.25]).add("halfBush", [0, TOP, -2.75]).bush([0, TOP, -1]);

    b.step("Ropes and sail", "Two beams are the ropes. The sail between them holds them apart.",
      ["Make the ship on the table. It goes onto the axle at the end of the next step. The picture shows where it will hang.", "Push a smooth pin into the fifth hole of a black Beam 9, from the front. Push another one into the fifth hole of a second Beam 9, from the back.", "Hold a magenta connector block 3×3 between the beams. Press the first beam onto its back, with the pin in the left hole of the middle row. Press the second beam onto its front, with the pin in the right hole of that row.", "Turn the beams until their top end holes are in line, one behind the other."],
      { check: "The two beams make a narrow A, with the magenta sail in the middle.", tip: "<b>A triangle can't fold.</b> The pins are smooth, so on the table the ship can still lean to one side. On the axle, the two ropes and the hull make a triangle, and the ship keeps its shape." });
    b.pin(rope(-1, 4, 0.5)).pin(rope(1, 4, 1.5));
    b.beam(9, rope(-1, 0, 0), orient([-SIDE, -DOWN, 0], [DOWN, -SIDE, 0]), PLASTIC.black, "sternRope");
    b.beam(9, rope(1, 0, 2), orient([SIDE, -DOWN, 0], [DOWN, SIDE, 0]), PLASTIC.black, "bowRope");
    b.add("block3", [0, rope(1, 4, 1)[1], 1], {}, "sail");

    b.step("Hull", "Two bent beams are the sides of the ship. Its stern is on the left, its yellow bow on the right.",
      ["Push a smooth pin into the bottom hole of the back rope, from behind, and another one into the bottom hole of the front rope, from the front.", "Take two black double-bent beams. Hold them with the short end on the left, pointing up. Count the holes of the long part from the right, the end hole first: press the seventh hole of one beam onto the back pin, and the third hole of the other one onto the front pin.", "Push an Axle 5 through the right end hole of the front beam. Then slide on a grey bush, the cross hole of a yellow L-beam 2×4, and another bush, and push the axle into the back beam. The long leg of the yellow beam points up and its short leg to the right.", "Push another Axle 5 through the top end holes of both beams, on the left.", "Bring the top ends of the ropes in line again, with a grey bush between them, and slide all three onto the axle of the tower. Push another bush on in front."],
      { check: "The ship hangs level. Push it with a finger: it swings to and fro without touching anything.", tip: "<b>Round holes on an axle.</b> The arm holds the axle with a cross hole, so they turn together. The ropes have round holes, so the ship can swing." });
    b.pin(rope(-1, 8, -0.5)).pin(rope(1, 8, 2.5));
    b.add("bent", [-4, HULL, -1], { args: { kind: "double" } }, "hull").add("bent", [-4, HULL, 3], { args: { kind: "double" } }, "nearSide");
    b.axle(5, [4, HULL, 1]).bush([4, HULL, 0]).bush([4, HULL, 2]).add("lbeam", [4, HULL + 3, 1], { rot: orient([1, 0, 0], [0, -1, 0]), args: { a: 2, b: 4 } }, "bow");
    b.axle(5, [-4, HULL + 4, 1]);
    b.bush([0, TOP, 1]).bush([0, TOP, 3]);
  },
  free: ["hull", "nearSide"],
  camera: { pos: [9, 21, 42], target: [0, 8.2, 0] },
  done: "Every part is in. Give the ship a push and count ten swings to and fro with a stopwatch. On screen they take 5 seconds. If yours take longer or shorter, divide the time in milliseconds by 20: that is your BEAT.",
  controls: [{ port: "E", label: "Rocking arm, motor E", min: -20, max: 20, from: "Rocking arm" }],
  demos: [{ caption: "The arm moves the axle a little to each side. The ship hangs on it and starts to sway.", code: "await motor.run_for_degrees(port.E, 10, 300)\nawait motor.run_for_degrees(port.E, -20, 300)\nawait motor.run_for_degrees(port.E, 10, 300)", from: "Hull" }],
  components: [
    { name: "Hub", group: "Stand", job: "The computer and battery. Its lights count the nudges in pairs, one to each side. Its weight holds the tower down.", tags: ["hub"] },
    { name: "Tower", group: "Stand", job: "A frame in one piece. It can't lean to the side when the ship swings.", steps: ["Tower"] },
    { name: "Motor", group: "Drive", port: "E", job: "Turns 5 degrees to one side, then 5 degrees to the other.", tags: ["motor"] },
    { name: "Rocking arm", group: "Drive", job: "Makes a small sideways nudge of the motor's turn, at the point the ship hangs from.", tags: ["arm"] },
    { name: "Ropes and sail", group: "Ship", job: "Let the ship swing round the axle.", steps: ["Ropes and sail"] },
    { name: "Hull", group: "Ship", job: "Most of the ship's weight is down here, far from the axle.", steps: ["Hull"] },
  ],
  readouts: (w, m) => [{ label: "Arm", value: `${r0(arm(w))}°` }, { label: "Ship", value: `${r0(heel(w, m))}°` }, { label: "Swings up to", value: `${r0(reach(w, m))}°` }],
  programs: [
    {
      title: "In step", goal: "18 small nudges make the ship swing more than 30 degrees to each side.",
      desc: "The ship takes half a second to swing to one side, to the other side and back. The motor nudges twice in that time, once each way, so every nudge comes when the ship is ready for it. Each one adds a little to the swing.",
      ideas: ["rhythm", "function", "for"],
      uses: [{ sig: "time.ticks_ms()", desc: "the hub's stopwatch, in milliseconds. Every nudge is timed from the start, so that small delays don't add up" }, { sig: "motor.run_to_absolute_position(port, position, velocity)", desc: "turn to an angle counted from the motor's zero. Without await, the program goes on at once" }],
      code: program("BEAT = 250      # milliseconds from one nudge to the next", `    await rock(18)
    motor.run_to_absolute_position(port.E, 0, 500)
    await runloop.sleep_ms(2000)                 # watch it swing
`),
      check: (w, m) => (reach(w, m) < 30 ? `The ship swings only ${r0(reach(w, m))}° to each side.` : undefined),
    },
    {
      title: "Out of step", goal: "The same 18 nudges, but too fast. The ship stays below 15 degrees.",
      desc: "The nudges are as strong as before, but they come every 190 milliseconds. Some help the ship and some slow it down, so the swing never gets big. Try other numbers for BEAT, from 150 to 350, and see which ones work.",
      ideas: ["rhythm", "variable", "comparing"],
      uses: [{ sig: "BEAT = 190", desc: "the only line that is different from the first program" }],
      code: program("BEAT = 190      # too fast for this ship", `    await rock(18)
    motor.run_to_absolute_position(port.E, 0, 500)
    await runloop.sleep_ms(2000)                 # watch it swing
`),
      check: (w, m) => (reach(w, m) > 15 ? `The ship swings ${r0(reach(w, m))}° to each side.` : undefined),
    },
    {
      title: "Everybody off", type: "Challenge", goal: "Make the ship swing, then stop it with nudges, to less than 10 degrees.",
      desc: "The first 10 nudges speed the ship up. After that the program swaps the two sides, so every nudge comes against the ship and takes away some of its swing. How many nudges in all stop it best?",
      ideas: ["rhythm", "if", "negative numbers"],
      uses: [{ sig: "side = -side", desc: "the other side: 5 becomes -5, and -5 becomes 5" }, { sig: "await rock(18)", desc: "18 nudges in all: 10 with the ship, 8 against it" }],
      code: program("BEAT = 250      # milliseconds from one nudge to the next", `    await rock(18)
    motor.run_to_absolute_position(port.E, 0, 500)
    await runloop.sleep_ms(1000)
`, `        if n >= AGAINST:
            side = -side
`),
      check: (w, m) => (reach(w, m) > 10 ? `The ship still swings ${r0(reach(w, m))}° to each side.` : undefined),
    },
    {
      title: "Your own ride", type: "Sandbox", goal: "No goal. Change the rides in the list, or make the nudges bigger.",
      desc: "Each number in the list is one ride: that many nudges, then a rest of 2 seconds. The ship goes on swinging in between, so the next ride can help it or slow it down. A nudge of 7 degrees makes the ship swing high.",
      ideas: ["list", "for", "anything"],
      uses: [{ sig: "for nudges in [6, 10, 4]:", desc: "take the numbers of the list one after the other" }],
      code: program("BEAT = 250      # milliseconds from one nudge to the next", `    for nudges in [6, 10, 4]:
        await rock(nudges)
        motor.run_to_absolute_position(port.E, 0, 500)
        await runloop.sleep_ms(2000)
`),
    },
  ],
});
export default pirateship;
