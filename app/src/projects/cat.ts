import { r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * The hub sits upright on a medium motor that lies on a base plate, the cat's cushion. The motor's rotor looks to the front.
 * A beam on it is the shoulders: it rocks like a seesaw, so one paw goes down while the other goes up. A second motor
 * behind the first swings the tail beside the body.
 *
 * On the hub stands the force sensor, its button up. Two upright beams go from the hub's corner holes to the ears, and the
 * ears are pinned to the sensor too, so the head can't nod. They leave the hub's Bluetooth button free, and end 2 holes
 * below the sensor's button, so that a hand can pass over them.
 *
 * Layers from the front of the hub (z 2) on: 2.5 the shoulders and the upright beams, 3.5 the arms and the ears, 4.5 the paws.
 */
const UP = orient([0, 1, 0], [0, 0, 1]), STEM = orient([0, 1, 0], [-1, 0, 0]);
const AXIS = 3.5, HUB_Y = 11.5, TAIL = 6, BROW = 19.5, BUTTON = 24, KNEAD = 10, LASH = 35, HARD = 6, SKIN = "#e8b48f";

const paws = (w: World) => w.hub.angles().A ?? 0, tail = (w: World) => w.hub.angles().C ?? 0;
type Touches = NonNullable<World["passers"]>["touches"];
const touches = (w: World): Touches => w.passers?.touches ?? [];
/** Degrees. The paws go back from up to 10° and the tail from 35°, so less than this may be left over from the touch before. */
const MOVES = 15, LASHES_AGAIN = 40;
const kneads = (t: Touches[number]) => (t.moved.A ?? 0) >= MOVES;
const still = (w: World) => (Math.abs(paws(w)) > 3 ? `The paws stopped at ${r0(paws(w))}°, not at 0°.` : Math.abs(tail(w)) > 3 ? `The tail stopped at ${r0(tail(w))}°, not at 0°.` : undefined);
/** The program stopped measuring before the push was at its strongest. */
const hasty = (t: Touches[number]) => t.felt >= HARD && t.most < HARD;
const HASTE = (t: Touches[number]) => `The program stopped measuring at ${t.most.toFixed(1)} newtons. A push needs a moment to reach its full strength.`;
/** Whether every touch got the right answer. The last one may be so late that the program had already ended. */
const answered = (w: World, least: number) => {
  const all = touches(w);
  for (const [k, t] of all.entries()) {
    const hard = t.felt >= HARD, name = hard ? "hard poke" : "gentle stroke";
    const right = hard ? (t.moved.C ?? 0) >= MOVES : kneads(t), wrong = hard ? kneads(t) : (t.moved.C ?? 0) >= LASHES_AGAIN;
    if (wrong && hasty(t)) return `Touch ${k + 1} was a hard poke of ${t.felt.toFixed(1)} newtons. ${HASTE(t)}`;
    if (wrong) return `Touch ${k + 1} was a ${name}, and ${hard ? "the paws kneaded" : "the tail lashed"}.`;
    if (!right && !(k === all.length - 1 && k >= least)) return `Touch ${k + 1} was a ${name}, and ${hard ? "the tail didn't lash" : "the paws didn't knead"}.`;
  }
  if (all.length < least) return `Touches noticed: ${all.length}. It takes ${least}.`;
  return all.some(t => t.felt >= HARD) && all.some(t => t.felt < HARD) ? undefined : "It takes a gentle stroke and a hard poke to see whether the cat can tell them apart.";
};
/** Whether the number on the lights went up and down as it should. */
const moody = (w: World) => {
  const all = touches(w), number = /^-?\d+$/, lights = (text?: string) => (!text ? "nothing" : text.startsWith("img:") ? "a picture" : text);
  /** Without a touch: always one less, from `from` on. */
  const falls = (from: string, texts: string[]) => {
    for (const [i, now] of texts.entries()) {
      const was = i ? texts[i - 1] : from;
      if (!number.test(now)) return `The mood was ${was}, and then the lights showed ${lights(now)}, not a number.`;
      if (+now !== +was - 1) return `Nobody touched the cat, and the mood went from ${was} to ${now}.`;
    }
  };
  const start = w.passers!.first.findIndex(t => number.test(t)), early = start < 0 ? undefined : falls(w.passers!.first[start], w.passers!.first.slice(start + 1));
  if (early) return early;
  for (const [k, t] of all.entries()) {
    const texts = [...t.shown], end = w.hub.matrix;
    if (k === all.length - 1 && end !== (texts.at(-1) ?? t.before)) texts.push(end); // written just before the program ended
    const next = texts[0];
    if (!number.test(t.before)) return `The lights showed ${lights(t.before)} when touch ${k + 1} came, not a number.`;
    const was = +t.before, hard = t.felt >= HARD, want = hard ? Math.max(was - 3, 0) : Math.min(was + 2, 9), name = hard ? "hard poke" : "gentle stroke";
    if (was < 0 || was > 9) return `The mood was ${was} when touch ${k + 1} came. It has to stay between 0 and 9.`;
    if (want === was) { if (next !== undefined && number.test(next) && +next !== was - 1) return `The mood was ${was} when a ${name} came. It should stay ${was}, and the lights showed ${next} next.${hasty(t) ? ` ${HASTE(t)}` : ""}`; }
    else if (texts.shift() !== `${want}`) return `The mood was ${was} when a ${name} came. The lights should show ${want} next, and they showed ${next === undefined ? "nothing new" : lights(next)}.${hasty(t) ? ` ${HASTE(t)}` : ""}`;
    const wrong = falls(`${want}`, texts);
    if (wrong) return wrong;
  }
  return w.hub.matrix === "0" ? undefined : `At the end the lights show ${lights(w.hub.matrix)}, not 0.`;
};

const PRE = (parts: string) => `from hub import port, light_matrix, sound
import ${parts}

`;
const KNEADS = `async def knead():
    for n in range(3):
        await sound.beep(110, 150)          # purr
        await motor.run_to_absolute_position(port.A, ${KNEAD}, 200)
        await motor.run_to_absolute_position(port.A, ${-KNEAD}, 200)
    await motor.run_to_absolute_position(port.A, 0, 200)

`;
const LASHES = `async def lash():
    for n in range(2):
        await motor.run_to_absolute_position(port.C, ${LASH}, 600)
        await motor.run_to_absolute_position(port.C, 0, 600)

`;

export const cat = robot({
  id: "cat", name: "Purring cat", time: "about 45 min", level: "Beginner+",
  blurb: "Stroke its head, and it purrs and kneads its cushion. Poke it, and its tail lashes. Its mood is a number in the program that goes up and down.",
  build: b => {
    b.step("Paw motor", "The base plate is the cat's cushion. The motor that will move the paws lies on it.",
      ["Lay the base plate 11×19 on the table, a long side towards you. Count its rows from the back: the row along the edge is the first.",
        "Push the long ends of two long pins through the two end holes of a yellow Beam 3, up to the rings. Make three of these.",
        "Press all three onto the plate from above, the beams pointing from front to back, with their pins in the 5th and the 7th row. In these rows, counted from the left with the hole in the edge as the first, they go into the 3rd, the 9th and the 11th hole.",
        "Turn the rotor of a medium motor until the two small marks are in line. That is the motor's zero.",
        "Lay the motor on the three beams, its rotor facing you and its cable end pointing left. Press the holes in its lower side onto the six pins."],
      { check: "The motor lies level and doesn't move when you push it. You can see its rotor from the front.", tip: "<b>Long pins</b> have a ring one hole from their short end. Here the long end goes through the beam and into the plate, and the short end holds the motor." });
    b.plate(0, -0.5);
    const feet = (xs: number[], z: number) => { for (const x of xs) { b.beam(3, [x, 1.5, z], orient([0, 0, 1], [1, 0, 0]), PLASTIC.yellow); for (const dz of [0, 2]) b.add("longPin", [x, 1.5, z + dz], { rot: [Math.PI / 2, 0, 0] }); } };
    feet([-7, -1, 1], -1.5);
    b.add("motorM", [0, AXIS, 1], { args: { port: "A" } }, "pawMotor");

    b.step("Tail motor", "A second motor lies behind the first. It will swing the tail.",
      ["Make three more yellow Beams 3 with two long pins each, as before.",
        "Press them onto the plate in the same way, behind the first motor, with their pins in the 2nd and the 4th row. Seen from above, these rows have no hole in the edge, so their first hole is one place further in. Counted from the left, they go into the 8th, the 14th and the 16th hole.",
        "Turn the rotor of the other medium motor to its mark.",
        "Lay it on the beams, its rotor facing you and its cable end pointing left, and press it onto the six pins."],
      { check: "Both rotors face you. The one on the right is 3 holes further back." });
    feet([TAIL - 7, TAIL - 1, TAIL + 1], -4.5);
    b.add("motorM", [TAIL, AXIS, -2], { args: { port: "C" } }, "tailMotor");

    b.step("Body", "The hub sits upright on the front motor. Its lights will be the cat's face.",
      ["Push a black pin into the 2nd and the 4th hole of a magenta Beam 5, from below, and into both end holes from above. Make two of these.",
        "The front motor has a square of four holes in its upper side, just behind the rotor. Press one beam onto the two front holes and the other onto the two behind them, pointing from left to right.",
        "Hold the hub upright, its lights facing you and the end with the USB socket at the top. Press its lower end onto the four pins: they go into the front and the back hole of each column."],
      { check: "The hub stands straight, and its front is level with the front of the rotor." });
    for (const z of [-1.5, 0.5]) { for (const x of [-1, 1]) b.pin([x, 5, z], "y"); b.beam(5, [-2, 5.5, z], orient([1, 0, 0], [0, 0, -1]), PLASTIC.magenta); for (const x of [-2, 2]) b.pin([x, 6, z], "y"); }
    b.add("hub", [0, HUB_Y, 0], { rot: UP }, "hub");

    b.step("Shoulders", "A beam on the rotor rocks like a seesaw.",
      ["Push a black pin into the left and the right hole of the front rotor.",
        "Press a black Beam 9 onto them, level, with the 4th and the 6th hole.",
        "Push the short end of a long pin into each end hole of the beam, from the front, up to the ring. Push a black pin into the 3rd hole from each end.",
        "Take two yellow L-beams 2×4. Hold one with its long leg along the beam and its short leg pointing down at the outside. Press it onto the pins at the left end: the corner on the long pin, and the 3rd hole of the long leg on the black one, with the corner as the first.",
        "Press the other one onto the right end in the same way, the other way round."],
      { mechanism: "lever", check: "Push one end of the beam down: the other end goes up. Then put it level again.", tip: "<b>A seesaw.</b> Both ends sit on one beam, so one motor moves two paws, and always one down and one up." });
    for (const x of [-1, 1]) b.pin([x, AXIS, 2]);
    b.beam(9, [-4, AXIS, 2.5], [0, 0, 0], PLASTIC.black, "shoulders");
    for (const s of [-1, 1]) b.pin([s * 2, AXIS, 3]).add("longPin", [s * 4, AXIS, 3.5]);
    for (const s of [-1, 1]) b.add("lbeam", [s * 4, AXIS, 3.5], { rot: orient([0, -1, 0], [-s, 0, 0]), args: { a: 2, b: 4, color: PLASTIC.yellow } }, s < 0 ? "armL" : "armR");

    b.step("Paws", "Two T-beams are the paws, with three toes each.",
      ["Push a black pin into the lower hole of each L-beam, from the front.",
        "Hold a black T-beam 3×3 with its three holes in a row at the bottom. Press it onto the left pair of pins: the middle hole of the row on the black pin, the hole above it on the long one.",
        "Press another one onto the right pair."],
      { mechanism: "lever", check: "Rock the shoulders a little by hand: one paw goes down, the other goes up. If you push further, the toes touch the cushion. The program stops before that." });
    for (const s of [-1, 1]) b.pin([s * 4, AXIS - 1, 4]);
    for (const s of [-1, 1]) b.add("tbeam", [s * 4, AXIS - 1, 4.5], { rot: STEM, args: { color: PLASTIC.black } }, s < 0 ? "pawL" : "pawR");

    b.step("Tail", "A beam with a bent tip.",
      ["Reach in from the right and push a black pin into the upper and the lower hole of the rotor there.",
        "Hold a black Beam 9 upright beside the hub. Press its lowest hole and its 3rd hole from the bottom onto the two pins.",
        "Push a black pin into the 7th and the 9th hole of the beam, from the front.",
        "Take a black bent beam 4-4. Hold it with one half upright and the bend at the top, its tip pointing up to the right. Press the 2nd and the 4th hole of the upright half onto the pins, counted from its lower end."],
      { check: "Swing the tail to the right by hand and back: it doesn't touch the hub." });
    for (const y of [-1, 1]) b.pin([TAIL, AXIS + y, -1]);
    b.beam(9, [TAIL, AXIS - 1, -0.5], [0, 0, Math.PI / 2], PLASTIC.black, "tail");
    for (const y of [AXIS + 5, AXIS + 7]) b.pin([TAIL, y, 0]);
    b.add("bent", [TAIL, AXIS + 4, 0.5], { rot: orient([0, 1, 0], [1, 0, 0]), args: { kind: "4-4" } }, "tip");

    b.step("Touch sensor", "A force sensor on top of the hub feels every touch.",
      ["Push a black pin into both end holes of a magenta Beam 5, from below, and into the 2nd and the 4th hole from above.",
        "The upper end of the hub has two columns of three holes. Press the beam onto the front hole of each column.",
        "Hold the force sensor upright, its button at the top. One of its four sides has four holes in a square near the middle: turn that side towards you. The cable comes out in the middle of the lower end. Lay it flat in the groove there, so that it leaves at the back.",
        "Press the two holes in the sensor's lower end onto the pins."],
      { check: "Press the button: it goes down a little and comes back up. The cable isn't squashed. The sensor may still nod a little: the next step holds it.", tip: "<b>How hard?</b> This sensor measures the push in newtons, up to 10. 1 newton is about what a bar of chocolate weighs in your hand." });
    for (const x of [-2, 2]) b.pin([x, 17, 0.5], "y");
    b.beam(5, [-2, 17.5, 0.5], orient([1, 0, 0], [0, 0, -1]), PLASTIC.magenta);
    for (const x of [-1, 1]) b.pin([x, 18, 0.5], "y");
    b.add("force", [0, 20.5, 0.5], { rot: orient([0, 1, 0], [0, 0, -1]), args: { port: "E" } }, "feel");

    b.step("Ears", "Two upright beams tie the head to the body and carry the ears.",
      ["Push a black pin into each upper corner hole in the front of the hub.",
        "Push a black pin into the 4th hole of a magenta Beam 5. Make two of these. Hold them upright, these pins towards you and the 4th hole counted from the bottom. Press their lowest holes onto the pins in the hub. The hub's Bluetooth button stays free, below the right beam and a little to its left.",
        "Hold the sensor from behind and push the short end of a long pin into each of the two lower holes in its front, up to the ring.",
        "Hold a yellow T-beam 3×3 with its three holes in a row at the bottom. Press the row on at the left: its left hole on the black pin, its right hole on the end of the long pin.",
        "Press another one on at the right, the other way round."],
      { check: "The head doesn't nod any more, and you can press the Bluetooth button. The sensor's button is the highest point, 2 holes above the ears." });
    for (const s of [-1, 1]) { b.pin([s * 3, 16.5, 2]); b.beam(5, [s * 3, 16.5, 2.5], [0, 0, Math.PI / 2], PLASTIC.magenta, s < 0 ? "sideL" : "sideR"); b.add("longPin", [s, BROW, 2.5]).pin([s * 3, BROW, 3]); }
    for (const s of [-1, 1]) b.add("tbeam", [s * 2, BROW, 3.5], { rot: STEM, args: { color: PLASTIC.yellow } }, s < 0 ? "earL" : "earR");

    // out at the back of the sensor's foot, and down behind the hub to its side
    b.cable("E", [[0, 17.6, -1], [-1, 16.5, -3], [-4.6, 13, -2.6]]);
    const hand = (deep: number, tag: string) => b.add("block", [5, BUTTON + 1 - deep, 0.5], { rot: [0, Math.PI / 2, 0], args: { x: 6, y: 2, z: 14, shape: "hand", color: SKIN }, prop: true }, tag);
    hand(0.15, "stroke"); hand(0.42, "poke");
  },
  passers: {
    touch: "E", ask: "Touch its head",
    list: [
      { tag: "stroke", name: "A gentle stroke", color: "#1ea896", path: [[0, 12, 6, 0], [0.8, 4, 0, 0], [2, -2, 0, 0], [2.6, 2, 7, 0]] },
      { tag: "poke", name: "A hard poke", color: "#d9480f", path: [[0, 5, 9, 0], [0.45, 0, 0, 0], [0.7, 0, 0, 0], [1.1, 4, 9, 0]] },
    ],
    visits: [[0.6, 0], [5.5, 0], [10.5, 1]],
  },
  still: ["sideL", "sideR", "earL", "earR"], // each is held at two places: beam, ear and sensor make a triangle
  camera: { pos: [9, 19, 44], target: [1.5, 11.5, 0] },
  done: "Every part is in. Tuck the spare cable behind the hub, away from the tail. Start the first program and stroke your hand over the button, from side to side. Then try the second one and poke it, straight down: a slanting poke can tip the cat over. To charge the hub, pull the ears off to the front. Then lift off the sensor with the magenta beam under it. The USB socket is under them.",
  controls: [{ port: "A", label: "Paws, motor A", min: -KNEAD, max: KNEAD, from: "Shoulders" }, { port: "C", label: "Tail, motor C", min: -10, max: 45, from: "Tail" }],
  demos: [
    { from: "Paws", caption: "One motor moves both paws, one down and one up.", code: `for n in range(2):\n    await motor.run_to_absolute_position(port.A, ${KNEAD}, 150)\n    await motor.run_to_absolute_position(port.A, ${-KNEAD}, 150)\nawait motor.run_to_absolute_position(port.A, 0, 150)` },
    { from: "Tail", caption: "The other motor lashes the tail.", code: `for n in range(2):\n    await motor.run_to_absolute_position(port.C, ${LASH}, 600)\n    await motor.run_to_absolute_position(port.C, 0, 600)` },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. Its lights are the cat's face, or show its mood as a number.", tags: ["hub"] },
    { name: "Cushion", group: "Body", job: "The base plate. It is wide, so the tall cat stands firmly when you press straight down on its head.", tags: ["plate"] },
    { name: "Force sensor", group: "Head", port: "E", job: "Feels every touch, and how hard it is.", tags: ["feel"] },
    { name: "Ears", group: "Head", job: "Two T-beams. The upright beams behind them tie the head to the body.", steps: ["Ears"] },
    { name: "Paw motor", group: "Paws", port: "A", job: "Rocks the shoulders to and fro.", tags: ["pawMotor"] },
    { name: "Paws", group: "Paws", job: "They sit on the two ends of one beam. When one goes down, the other goes up.", steps: ["Shoulders", "Paws"] },
    { name: "Tail motor", group: "Tail", port: "C", job: "Swings the tail to the right and back.", tags: ["tailMotor"] },
    { name: "Tail", group: "Tail", job: "Lashes when the cat is annoyed.", steps: ["Tail"] },
  ],
  readouts: (w: World) => [{ label: "Touches noticed", value: String(touches(w).length) }, { label: "Last touch", value: touches(w).length ? `${touches(w).at(-1)!.felt.toFixed(1)} N` : "none" }],
  programs: [
    {
      title: "Stroke it", goal: "The cat is touched three times or more. Each time it kneads its cushion, and at the end its paws are level.",
      desc: "The cat sleeps until its sensor feels a touch. Then it smiles, purrs and kneads, and waits until the hand has gone.",
      ideas: ["function", "sensor", "for"],
      uses: [{ sig: "force_sensor.pressed(port)", desc: "True while something presses the button" }, { sig: "runloop.until(touched)", desc: "wait until this function says True. Write its name without brackets" }],
      code: `${PRE("force_sensor, motor, runloop")}def touched():
    return force_sensor.pressed(port.E)

def let_go():
    return not force_sensor.pressed(port.E)

${KNEADS}async def main():
    for touch in range(3):
        light_matrix.show_image(light_matrix.IMAGE_ASLEEP)
        await runloop.until(touched)
        light_matrix.show_image(light_matrix.IMAGE_HAPPY)
        await knead()
        await runloop.until(let_go)
    light_matrix.show_image(light_matrix.IMAGE_ASLEEP)

runloop.run(main())
`,
      check: w => {
        const n = touches(w).filter(kneads).length;
        return n < 3 ? `Touches noticed: ${touches(w).length}. The cat kneaded after ${n} of them. It takes 3.` : still(w);
      },
    },
    {
      title: "Not so hard!", goal: "The cat is touched three times or more, sometimes gently and sometimes hard. After a gentle one the paws knead. After a hard one, 6 newtons or more, the tail lashes. At the end paws and tail are back at 0.",
      desc: "A stroke and a poke both press the button. The difference is how hard. The program measures as long as the hand is there and remembers the strongest push.",
      ideas: ["variable", "while", "if / else"],
      uses: [{ sig: "force_sensor.force(port)", desc: "how hard the button is pressed, from 0 to 100. 10 of these make 1 newton" }, { sig: "max(hardest, push)", desc: "the bigger of the two numbers" }],
      code: `${PRE("force_sensor, motor, runloop")}HARD = 60                    # 6 newtons

async def feel():            # how hard was the touch?
    hardest = 0
    while hardest == 0 or force_sensor.force(port.E) > 0:
        push = force_sensor.force(port.E)
        hardest = max(hardest, push)
        await runloop.sleep_ms(10)
    return hardest

${KNEADS}${LASHES}async def main():
    for touch in range(3):
        hardest = await feel()
        print(hardest / 10, "newtons")
        if hardest < HARD:
            light_matrix.show_image(light_matrix.IMAGE_HAPPY)
            await knead()
        else:
            light_matrix.show_image(light_matrix.IMAGE_ANGRY)
            await lash()

runloop.run(main())
`,
      check: w => answered(w, 3) ?? still(w),
    },
    {
      title: "Moods", type: "Challenge", goal: "The lights show the cat's mood, from 0 to 9. A gentle touch adds 2, a hard one takes 3 away. While nobody comes, it goes down 1 at a time. At least one touch of each kind comes, and the program ends at 0.",
      desc: "The mood is a variable. It starts at 5. Every touch changes it, and so does every 2 seconds without one. A touch while the cat is still moving doesn't count. The buttons below the picture touch the cat for you. When the mood is 0, the cat meows.",
      ideas: ["variable", "while", "if / elif / else"],
      uses: [{ sig: "min(mood + 2, 9)", desc: "the smaller of the two numbers, so the mood never goes above 9" }, { sig: "max(mood - 3, 0)", desc: "the bigger of the two, so it never goes below 0" }, { sig: "time.ticks_diff(now, start)", desc: "how many milliseconds have passed from start to now" }],
      code: `${PRE("force_sensor, motor, runloop, time")}HARD = 60                    # 6 newtons
PATIENCE = 2000              # milliseconds

def waited(start):           # milliseconds since start
    return time.ticks_diff(time.ticks_ms(), start)

async def feel():            # how hard? 0: nobody came
    start = time.ticks_ms()
    hardest = 0
    while force_sensor.force(port.E) > 0 or (hardest == 0 and waited(start) < PATIENCE):
        hardest = max(hardest, force_sensor.force(port.E))
        await runloop.sleep_ms(10)
    return hardest

${KNEADS}${LASHES}async def meow():
    await sound.beep(700, 150)
    await sound.beep(900, 200)
    await sound.beep(600, 300)

async def main():
    mood = 5
    light_matrix.write(str(mood))
    while mood > 0:
        push = await feel()
        if push == 0:
            mood = mood - 1
        elif push < HARD:
            mood = min(mood + 2, 9)
        else:
            mood = max(mood - 3, 0)
        light_matrix.write(str(mood))
        if push >= HARD:
            await lash()
        elif push > 0:
            await knead()
    await meow()

runloop.run(main())
`,
      check: w => {
        const all = touches(w);
        if (!all.some(t => t.felt < HARD) || !all.some(t => t.felt >= HARD)) return "It takes a gentle touch and a hard one to see how the mood changes.";
        return moody(w);
      },
    },
    {
      title: "Your own cat", type: "Sandbox", goal: "No goal. Give your cat a character: one that likes pokes, or one that never has enough.",
      desc: "This cat counts the strokes. The first two make it purr. The third is one too many, and its tail says so.",
      ideas: ["counting", "if / else"], uses: [{ sig: "light_matrix.IMAGE_ANGRY", desc: "one of the hub's built-in pictures. HEART, SAD, SMILE and NO are others" }],
      code: `${PRE("force_sensor, motor, runloop")}def touched():
    return force_sensor.pressed(port.E)

def let_go():
    return not force_sensor.pressed(port.E)

${KNEADS}${LASHES}async def main():
    strokes = 0
    while strokes < 3:
        await runloop.until(touched)
        strokes = strokes + 1
        if strokes <= 2:
            light_matrix.show_image(light_matrix.IMAGE_HEART)
            await knead()
        else:
            light_matrix.show_image(light_matrix.IMAGE_ANGRY)
            await lash()
        await runloop.until(let_go)

runloop.run(main())
`,
    },
  ],
});
export default cat;
