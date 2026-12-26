import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * Two medium motors stand back to back with a gap of one hole: the body, with the rotors as shoulders. They hang on the
 * front of an upright frame, so that the cables leave them downwards, two holes above the table. The distance sensor
 * sits above them as the head, between two beams, and nothing covers the middle of its back, where its cable comes out.
 *
 * The hub lies in front. A tyre stands on its front right corner, a beam goes up its left end. With both motors at 0 the
 * sticks are half a hole above them, and 4° lower they touch. The motors look opposite ways, so up is + for A and − for E.
 */
const SHOULDER = { y: 9.5, z: -8 }, BACK = { y: 7.5, z: -10 }, DRUM = { x: 5, z: 3 }, HEAD = 14.5, STICK = -7;
/** The last hole of a bent beam 7-3, from its first. */
const TIP: V3 = [7.2, 1.6, 0];
const DRUM_COLOUR = "#e5484d", BEAM_COLOUR = "#c9850a", HAND = "#e8b48f";

/** When each stick has knocked: on the drum, on the beam. */
const knocks = (w: World) => [w.drums!.times(0), w.drums!.times(1)];
/** What went wrong, unless there were exactly `bars` bars (without it, at least two), each with three even knocks on the drum and two on the beam, the first of both together. */
const threeTwo = (w: World, bars?: number) => {
  const [drum, beam] = knocks(w), n = drum.length / 3;
  if (beam.length !== n * 2 || (bars ? n !== bars : n < 2)) return `The right stick knocked ${drum.length} times and the left one ${beam.length} times.`;
  const gap = (drum[drum.length - 1] - drum[0]) / (drum.length - 1), off = (t: number, want: number) => Math.abs(t - want) > gap / 6;
  if (drum.some((t, k) => k > 0 && off(t - drum[k - 1], gap))) return "The right stick doesn't knock evenly.";
  return beam.some((t, k) => off(t, k % 2 ? (drum[(k - 1) * 1.5 + 1] + drum[(k - 1) * 1.5 + 2]) / 2 : drum[k * 1.5])) ? "The left stick doesn't come at the right time." : undefined;
};

const PRE = `from hub import port, light_matrix
import motor, orientation, runloop

light_matrix.set_orientation(orientation.LEFT)      # upright for you, not for the hub

UP = 30
DOWN = -4                              # 4 degrees below level

def right(angle):
    return motor.run_to_absolute_position(port.A, angle, 1000,
        acceleration=10000, deceleration=10000)

def left(angle):                       # this motor looks the other way
    return motor.run_to_absolute_position(port.E, -angle, 1000,
        acceleration=10000, deceleration=10000)

`;
const BAR = `COUNT = 250                            # milliseconds

async def bar():
    for count in range(6):
        light_matrix.write(str(count + 1))
        if count % 2 == 0:             # 1, 3 and 5
            right(DOWN)
        if count % 3 == 0:             # 1 and 4
            left(DOWN)
        await runloop.sleep_ms(COUNT // 2)
        right(UP)
        left(UP)
        await runloop.sleep_ms(COUNT // 2)

`;

export const drummer = robot({
  id: "drummer", name: "Drummer", time: "about 30 min", level: "Beginner+",
  blurb: "One stick knocks three times while the other knocks twice. Hold a hand in front of the drummer's eyes, and it plays for you.",
  build: b => {
    b.step("Stage", "The hub lies in front, and a frame behind it carries the drummer.",
      ["Lay the hub flat, light matrix up. Turn it so that ports B, D and F face you. Left and right in these steps are yours, as you look at it from this side.",
        "On the side away from you, the bottom row has four holes. Push a black pin into each of the two in the middle.",
        "Lay a magenta frame 11×7 flat behind the hub. One of its long sides goes onto the two pins, with the second and the fourth of the five holes in it.",
        "Push 2 black pins into its other long side, from behind: into the first and the last of the five holes."],
      { check: "Lift the hub a little: the frame comes up with it." });
    b.add("hub", [0, 2, 0], {}, "hub");
    for (const x of [-2, 2]) b.pin([x, 0.5, -3.5]);
    b.add("frame", [0, 0.5, -7], { rot: [-Math.PI / 2, 0, 0], args: { l: 11, w: 7 } }, "floor");
    for (const s of [-1, 1]) b.pin([4 * s, 0.5, -10.5]);

    b.step("Backbone", "A second frame stands upright. The motors and the head will hang on it.",
      ["Take 2 azure L-beams 3×5. Hold them upright behind the frame, the long legs pointing up and the short legs pointing outwards, away from each other.",
        "Press the middle hole of each short leg onto a pin at the back of the frame. The L-beams stand on the table.",
        "Push 2 black pins into each long leg, from the front: into the third and the fifth hole, counting the corner as the first. 4 pins.",
        "Hold the other magenta frame 11×7 upright in front of the L-beams. Press its two bottom corners and the next hole up on each side onto the pins."],
      { check: "Under the upright frame there is a gap one hole high. It doesn't wobble when you push it gently.", tip: "<b>One pin or two.</b> With one pin, each L-beam could still swing. The upright frame joins them, and now nothing can." });
    for (const s of [-1, 1]) {
      b.add("lbeam", [3 * s, 0.5, -11], { rot: orient([s, 0, 0], [0, 1, 0]), args: { a: 3, b: 5, color: PLASTIC.azure } });
      for (const y of [2.5, 4.5]) b.pin([3 * s, y, -10.5]);
    }
    b.add("frame", [0, BACK.y, BACK.z], { rot: [0, 0, Math.PI / 2], args: { l: 11, w: 7 } }, "back");

    b.step("Shoulders", "Two motors, back to back. Their rotors are the shoulders.",
      ["Push 2 black pins into the front of the upright frame, into the two middle holes of its bottom side.",
        "Push one more into the second hole from the top of each long side.",
        "Turn the rotors of two medium motors until the two small marks on each are in line. That is the motor's zero.",
        "Hold one motor upright on the right: the rotor at the top, facing right, and the cable end at the bottom. Press the side that faces the frame onto the lower and the upper pin on the right.",
        "Press the other one onto the pins on the left, its rotor facing left."],
      { check: "The motors don't touch each other: there is a gap one hole wide between them.", tip: "<b>Mirrored.</b> The two motors look opposite ways. When both rotors turn clockwise, each seen from its own front, one arm goes up and the other goes down." });
    for (const s of [-1, 1]) {
      b.pin([s, 2.5, -9.5]).pin([3 * s, 10.5, -9.5]);
      b.add("motorM", [3.5 * s, SHOULDER.y, SHOULDER.z], { rot: orient([0, 1, 0], [0, 0, s]), args: { port: s > 0 ? "A" : "E" } }, s > 0 ? "right" : "left");
    }

    b.step("Head", "The distance sensor is the face. It looks out over the drums.",
      ["The left side of the upright frame has five holes. Push a black pin into each of the top two.",
        "Press an azure Beam 7 upright onto them, with its lowest and its third hole.",
        "Push 2 black pins into the same beam from the right: into the third hole from the top and the top one.",
        "Hold the distance sensor above the frame, its eyes towards you. Press its left end onto these two pins.",
        "Push 4 black pins into another azure Beam 7: into the first, the third, the fifth and the seventh hole. Press it on from the right. The lower two pins go into the frame and the upper two into the sensor."],
      { check: "The cable of the sensor comes out at the back, above the frame." });
    for (const s of [-1, 1]) {
      for (const y of [9.5, 11.5]) b.pin([3.5 * s, y, -10], "x");
      b.beam(7, [4 * s, 9.5, -10], orient([0, 1, 0], [0, 0, 1]), PLASTIC.azure);
      for (const y of [HEAD - 1, HEAD + 1]) b.pin([3.5 * s, y, -10], "x");
    }
    b.add("distance", [0, HEAD, -7.35], { rot: orient([0, 0, 1], [0, 1, 0]), args: { port: "C" } }, "eyes");

    b.step("Arms", "Each arm is an L-beam with a bent beam for a stick.",
      ["Push a black pin into the top and one into the bottom hole of each rotor: 4 pins.",
        "Hold an azure L-beam 3×5 against the right rotor, its short leg pointing up and its long leg towards you. Press the corner onto the lower pin and the end of the short leg onto the upper one.",
        "Push 2 black pins into the right side of the long leg: into its last hole and into the third hole from the corner, counting the corner as the first.",
        "Hold a yellow bent beam 7-3 with its long arm level and its short arm pointing down, towards you. Press it onto the pins with the second and the fourth hole of the long arm. The cross-shaped hole at its end is the first.",
        "Do the same on the left, the other way round."],
      { mechanism: "lever", check: "Both sticks end at the same height, level with each other.", tip: "<b>Short push, long way.</b> The stick is about nine holes long, and the pins sit only one hole from the middle of the rotor. A small turn makes the tip move far and fast." });
    for (const s of [-1, 1]) {
      for (const y of [-1, 1]) b.pin([4.5 * s, SHOULDER.y + y, SHOULDER.z], "x");
      b.add("lbeam", [5 * s, SHOULDER.y - 1, SHOULDER.z], { rot: orient([0, 1, 0], [0, 0, 1]), args: { a: 3, b: 5, color: PLASTIC.azure } }, s > 0 ? "armR" : "armL");
      for (const z of [-6, -4]) b.pin([5.5 * s, SHOULDER.y - 1, z], "x");
      b.add("bent", [6 * s, SHOULDER.y - 1, STICK], { rot: orient([0, 0, 1], [0, -1, 0]), args: { kind: "7-3" } }, s > 0 ? "stickR" : "stickL");
    }

    b.step("Drum and beam", "A tyre for the right stick, and a beam for the left one.",
      ["Turn both arms up by hand, out of the way.",
        "Push the round end of a long axle-pin into the hole in the front right corner of the hub's top. Its cross-shaped end sticks up.",
        "Slide a yellow half bush onto it, then a 56 mm wheel, lying flat. That is the drum.",
        "The left end of the hub has two columns of three holes. Push a black pin into the top and one into the middle hole of the front column.",
        "Hold an azure L-beam 3×5 with its corner at the top and its long leg pointing down. Its short leg points away from you. Press the last two holes of the long leg onto the pins. That is the beam."],
      { check: "Turn both arms down by hand until they touch. The right stick meets the tyre and the left one meets the beam.", tip: "<b>Two sounds.</b> The rubber tyre sounds dull, the hard beam clicks. So you can hear which stick it was." });
    const up = (part: string, y: number) => b.add(part, [DRUM.x, y, DRUM.z], { rot: [-Math.PI / 2, 0, 0] });
    up("axlePin3", 4.5); up("halfBush", 4.25);
    b.add("wheel", [DRUM.x, 5, DRUM.z], { rot: [Math.PI / 2, 0, 0], args: { d: 56, w: 14 } }, "drum");
    for (const y of [1.5, 2.5]) b.pin([-5.5, y, 2], "x");
    b.add("lbeam", [-6, 5.5, 2], { rot: orient([0, 0, -1], [0, -1, 0]), args: { a: 3, b: 5, color: PLASTIC.azure } }, "beam");

    b.add("block", [0, HEAD, 17], { args: { x: 6, y: 3, z: 14, shape: "hand", color: HAND }, prop: true }, "hand");
  },
  free: ["drum"],
  drums: [
    { name: "Drum", color: DRUM_COLOUR, on: "drum", by: "stickR", tip: TIP, radius: 0.46, at: [6, 5.9, 0.1], tone: 130 },
    { name: "Beam", color: BEAM_COLOUR, on: "beam", by: "stickL", tip: TIP, radius: 0.46, at: [-6, 5.95, 0.1], tone: 620 },
  ],
  passers: { list: [{ tag: "hand", name: "A hand", color: HAND, path: [[0, 0, 0, 40], [1.4, 0, 0, 0]], stay: 3.4, back: true }], visits: [[0.4, 0]] },
  camera: { pos: [5, 27, 36], target: [0, 7, -3] },
  programCamera: { pos: [30, 24, 28], target: [0, 6, 1] },
  done: "Every part is in. Lift both sticks by hand and knock with them, one after the other. Then try three knocks on the right while the left makes two. It is harder than it looks.",
  controls: [{ port: "A", label: "Right arm, motor A", min: -4, max: 60, from: "Arms" }, { port: "E", label: "Left arm, motor E", min: -60, max: 4, from: "Arms" }],
  demos: [
    { from: "Arms", caption: "The right arm goes up and down.", code: "await motor.run_to_absolute_position(port.A, 40, 300)\nawait motor.run_to_absolute_position(port.A, 0, 300)" },
    { from: "Arms", caption: "The left motor looks the other way, so up is minus.", code: "await motor.run_to_absolute_position(port.E, -40, 300)\nawait motor.run_to_absolute_position(port.E, 0, 300)" },
  ],
  components: [
    { name: "Hub", group: "Stage", job: "The computer and battery. The drum and the beam are fixed to it. Its lights show the count, though the tyre hides a corner of them.", tags: ["hub"] },
    { name: "Backbone", group: "Stage", job: "Two frames and two L-beams that hold the motors and the head up.", steps: ["Backbone"] },
    { name: "Right motor", group: "Arms", port: "A", job: "Lifts the right stick and brings it down on the drum." },
    { name: "Left motor", group: "Arms", port: "E", job: "Does the same on the left, for the beam. It looks the other way, so its angles have the other sign." },
    { name: "Sticks", group: "Arms", job: "Bent beams, so that only the tip knocks.", tags: ["stickR", "stickL"] },
    { name: "Drum", group: "Drums", job: "A wheel lying flat. Its rubber tyre sounds dull. It may turn a little on its pin, which does no harm.", tags: ["drum"] },
    { name: "Beam", group: "Drums", job: "An L-beam that clicks when the stick hits it.", tags: ["beam"] },
    { name: "Distance sensor", group: "Head", port: "C", job: "The face. It notices a hand in front of it." },
  ],
  readouts: w => ["Drum", "Beam"].map((label, i) => ({ label, value: `${w.drums!.times(i).length} knocks` })),
  programs: [
    {
      title: "Right, left", goal: "Four knocks on each side, one after the other.", desc: "A knock is two moves: up, then down. The sticks touch at 4 degrees below level, so that is where they stop. If your sticks don't quite reach, make DOWN one degree lower: -5. If they press on the drum, make it -3.",
      ideas: ["motor", "function", "for"],
      uses: [{ sig: "motor.run_to_absolute_position(port, angle, velocity)", desc: "turn to this angle, counted from the motor's zero" }, { sig: "acceleration=10000", desc: "how quickly the motor gets up to speed. Without it, a knock is slow" }, { sig: "for knock in range(4):", desc: "do what follows four times" }],
      code: `${PRE}async def main():
    for knock in range(4):
        light_matrix.write(str(knock + 1))
        await right(UP)
        await right(DOWN)
        await left(UP)
        await left(DOWN)

runloop.run(main())
`,
      check: w => {
        const [drum, beam] = knocks(w);
        return drum.length !== 4 || beam.length !== 4 ? `The right stick knocked ${drum.length} times and the left one ${beam.length} times.` : drum.every((t, k) => t < beam[k] && (k === 3 || beam[k] < drum[k + 1])) ? undefined : "The sticks didn't take turns.";
      },
    },
    {
      title: "Three against two", goal: "Four bars. A bar is one round of the rhythm: the right stick knocks three times and the left one twice, evenly.", desc: "Two rhythms at once are hard for two hands. The trick is to count to six, since both 3 and 2 fit into it. The right stick knocks on every second count: 1, 3, 5. The left one knocks on every third: 1 and 4. They only meet on 1.",
      ideas: ["counting", "remainder", "at the same time"],
      uses: [{ sig: "count % 2 == 0", desc: "% is what is left over after dividing. Nothing is left over on every second count" }, { sig: "right(DOWN)", desc: "without await, the program goes on while the motor turns. So both sticks can move at once" }],
      code: `${PRE}${BAR}async def main():
    right(UP)
    await left(UP)
    for number in range(4):
        await bar()

runloop.run(main())
`,
      check: w => threeTwo(w, 4),
    },
    {
      title: "Play for a hand", goal: "It plays while a hand is in front of its eyes, and stops when the hand has gone.", desc: "The drummer waits until something is nearer than 15 cm. After every bar it looks again. That is why it always finishes the bar it has begun.",
      ideas: ["sensor", "while", "waiting"],
      uses: [{ sig: "distance_sensor.distance(port)", desc: "how far away something is, in millimetres. -1 means nothing there" }, { sig: "runloop.until(near)", desc: "wait until this function says True. Write its name without brackets" }, { sig: "while near():", desc: "again and again, as long as this is true" }],
      code: `${PRE.replace("import motor", "import distance_sensor, motor")}${BAR}NEAR = 150                             # millimetres

def near():
    return 0 < distance_sensor.distance(port.C) < NEAR

async def main():
    right(UP)
    await left(UP)
    await runloop.until(near)
    while near():
        await bar()
    light_matrix.clear()

runloop.run(main())
`,
      check: w => threeTwo(w),
    },
    {
      title: "Write your own", type: "Sandbox", goal: "No goal. Write a rhythm for each stick, and listen.", desc: "Every x is a knock and every dot is a rest. This one is a simple beat of eight counts. Both lines have to be equally long. For four against three you need twelve counts. Which ones?",
      ideas: ["text", "lists", "rhythm"],
      uses: [{ sig: "zip(RIGHT, LEFT)", desc: "goes through both lines together, one character from each" }, { sig: "if r == \"x\":", desc: "two equals signs ask whether both are the same" }],
      code: `${PRE}COUNT = 250                            # milliseconds
RIGHT = "x...x.x."
LEFT  = "..x...x."

async def main():
    right(UP)
    await left(UP)
    for number in range(4):
        for r, l in zip(RIGHT, LEFT):
            if r == "x":
                right(DOWN)
            if l == "x":
                left(DOWN)
            await runloop.sleep_ms(COUNT // 2)
            right(UP)
            left(UP)
            await runloop.sleep_ms(COUNT // 2)

runloop.run(main())
`,
      check: w => { const [drum, beam] = knocks(w); return drum.length === 12 && beam.length === 8 ? undefined : `The right stick knocked ${drum.length} times and the left one ${beam.length} times.`; },
    },
  ],
});
export default drummer;
