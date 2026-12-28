import { MECHANISMS } from "../library/mechanisms";
import { buildSteps } from "../progress";
import { PROJECTS } from "../projects";
import { mended } from "../projects/mistakes";
import type { Act, Label, Look, Video } from "./types";

/**
 * One short silent clip for every robot (`robot-<id>`) and mechanism (`mech-<id>`): what it does, with a few words
 * on the picture. A robot's clip ends with its build in fast motion, and the parts, steps and time from its own file.
 * scripts/videos/README.md says how to film them.
 */
interface Beat { /** Seconds. */ s: number; /** Another set from here on, such as the second shape of a robot: "robot:hopper+1". */ show?: string; text: string; label?: Label | Label[]; acts?: Act[] }

const beats = (list: Beat[], show: string, look?: Look, reads?: string[]): Video["scenes"] => list.map((b, i) => ({
  say: "", hold: b.s, show: b.show ?? (i ? undefined : show),
  acts: [...(i ? [] : [{ look: { zoom: 1, over: 0, ...look } }, ...(reads ? [{ readouts: reads }] : [])]), { big: b.text }, ...(b.label ? [{ label: b.label }] : []), ...(b.acts ?? [])],
}));
const mech = (id: string, list: Beat[], more: { look?: Look; reads?: string[]; poster?: number } = {}): [string, Video] =>
  [`mech-${id}`, { silent: true, poster: more.poster, id: `mech-${id}`, kicker: "", title: MECHANISMS.find(m => m.id === id)!.name, scenes: beats(list, `mech:${id}`, more.look, more.reads) }];

/** An earthquake: so many degrees a second, one after the other, each for so many seconds. */
const quake = (speeds: number[], seconds: number) => `from hub import port
import motor, runloop
async def main():
    for speed in ${JSON.stringify(speeds)}:
        motor.run(port.B, speed)
        await runloop.sleep_ms(${seconds * 1000})
runloop.run(main())
`;

/** The ball thrower: too short, too far and in the box, one after the other. Then it measures where the box stands now. */
const fourThrows = () => PROJECTS.find(p => p.id === "thrower")!.programs[2].code.replace("1500", "speed if speed > 400 else 820").replace("2000", "1200").replace(/async def main[^]*/, `async def main():
    await throw(400)
    await throw(900)
    await throw(650)
    await throw(speed_for(distance_sensor.distance(port.D) + MIDDLE))
runloop.run(main())
`);

/** The dart launcher: level, a little tilted and steep, with shorter waits. */
const threeAngles = () => PROJECTS.find(p => p.id === "dart")!.programs[1].code.replace("[0, 20, 40, 60]", "[0, 20, 50]").replace("1000", "700").replace("2000", "1400").replace("light_matrix.write(str(angle))", "pass");

/** The helping hand: the bottle too loosely and firmly, then the paper cup just as firmly and gently. */
const fourGrips = () => PROJECTS.find(p => p.id === "helpinghand")!.programs[2].code.replace("80)", "110)").replace("-10)", "-14)").replace("100)", "200)").replace(/async def main[^]*/, `async def main():
    for grip, near in [(5, 39), (12, 39), (12, 48), (2, 48)]:
        await runloop.sleep_ms(300)
        await arm(DOWN)
        await finger(near)
        await close(grip)
        await runloop.sleep_ms(300)
        if grip == 5:
            await motor.run_to_absolute_position(port.A, -10, 16)
        await arm(UP)
        await runloop.sleep_ms(600 if grip != 5 else 200)
        if force_sensor.force(port.E) > 0:
            await arm(DOWN)
        await finger(56)
        await arm(UP)
runloop.run(main())
`);

/** The finished robot, then its build in fast motion, then the finished robot again. `more`: what it needs besides the parts of the sets. */
const DONE = 0.6, REST = 0.9;
const robot = (id: string, list: Beat[], look?: Look, poster?: number, reads?: Video["reads"], more = ""): [string, Video] => {
  const p = PROJECTS.find(p => p.id === id)!, steps = buildSteps(p), last = steps[steps.length - 1], n = p.placements.filter(x => !x.prop && x.part !== "cable").length;
  const build = Math.min(5, steps.length * 0.42), grow: Act[] = [{ step: last }, ...steps.map((k, i): Act => ({ wait: DONE + (build * i) / steps.length, step: k, keep: true }))];
  return [`robot-${id}`, { silent: true, poster, reads, id: `robot-${id}`, kicker: "", title: p.name, scenes: [
    ...beats(list, `robot:${id}`, look),
    { say: "", hold: DONE + build + REST, show: list.some(b => b.show) ? `robot:${id}` : undefined, acts: [{ look: { zoom: 1, over: 0 }, readouts: false, focus: null }, { big: `${n} parts${more} · ${steps.length} steps · ${p.time}` }, ...grow] },
  ] }];
};
/** The camera, from the middle of the model or from its frame: the working parts fill the picture, not the foot. */
const at = (zoom: number, hole: Look["hole"], more: Look = {}): Look => ({ zoom, hole, ...more }), frame = (zoom: number, hole: Look["hole"], more: Look = {}): Look => ({ tag: "frame", zoom, hole, ...more });
/** Turn a motor, `at` seconds into the beat. */
const turn = (to: number, over: number, at = 0, port = "A"): Act => ({ wait: at, turn: { port, to, over } });
const steady = (to: number, over: number, at = 0, port = "A"): Act => ({ wait: at, turn: { port, to, over, steady: true } });
const run = (program: string | number, at = 0): Act => ({ wait: at, program });
const again: Act = { reset: true };
/** The dart launcher with its ruler, and room for the steepest flight. */
const LAUNCHES: Look = at(0.67, [17, 2, 0], { still: true, az: -28, el: 6, over: 0.7 });
/** The puppy, with a camera that stays where it is, so that it rolls through the picture. */
const PUP = (zoom: number, middle: Look["hole"], over: number): Look => at(zoom, middle, { still: true, over, el: 21 });
/** The hopper's whole track, from the side. */
const RACE: Look = at(0.36, [65, 3, 0], { still: true, az: -34, el: 2, over: 0 });
/** The hopper at the start of it, close by. */
const NEAR: Look = at(0.93, [10, 2, 0], { still: true, az: -34, el: 2, over: 0 });
/** One kind of legs: first close by, then the race in fast motion. */
const legs = (text: string): Act[] => [{ look: NEAR }, { readouts: true }, rate(1), run(0, 0), { wait: 0.75, look: { ...RACE, over: 0.5 } }, rate(4, 1.2), then(1.2, `${text} · 4× speed`)];
/** The times on that track so far, one for each kind of legs. */
const raced: string[] = [];
/** The rabbit from its right side, and room to hop. */
const HOP = (zoom: number, middle: Look["hole"], over: number): Look => at(zoom, middle, { still: true, az: -12, el: 4, over });
/** The skier close by, and the whole hill. */
const SKI = (zoom: number): Look => at(zoom, [3, -1.2, 0], { az: -20, over: 0 }), HILL = (zoom: number, over: number, x = 34): Look => at(zoom, [x, -4, 0], { still: true, az: -12, el: 4, over });
/** The sled dog with its sled, and room to walk. */
const SLED = (zoom: number, over = 0): Look => at(zoom, [0.5, 2, 0], { still: true, az: -22, el: 2, over });
/** The sea turtle's whole beach, from the sea to the grass. */
const BEACH: Look = { zoom: 0.55, hole: [14, 3, 0], still: true, az: -30, el: 26, over: 0 };
/** The dice roller, to the left of its bar graph. */
const DICE: Look = at(0.92, [5, 0, 0], { still: true, el: 14, over: 0.7 });
/** The treasure hunter's whole maze, from behind the robot: its right is on the right. */
const MAZE: Look = { zoom: 0.43, hole: [36, -7, 5], still: true, el: 18, az: -129, over: 0 };
/** The delivery cart's road from the side, with the blue door across. */
const ROAD: Look = { zoom: 0.46, hole: [36, -3, -6], still: true, el: 22, az: -56, over: 0 };
/** The little bus from its door side, with the pavement and the next stop's sign. */
const STREET: Look = { zoom: 0.72, hole: [6, -4, 9], el: 6, over: 0 };
/** The same bus nearer and from higher up: its passengers and the stop button, and the signs it drives past. */
const INSIDE: Look = { zoom: 1.16, hole: [3.5, 0.9, 1], az: 4, el: 30 };
/** The delivery cart's broken program with its first `n` mistakes mended, without the ring at the end. While it can't turn it stops there, before it backs up. */
const withMistakes = (n: number) => mended(PROJECTS.find(p => p.id === "cart")!.programs[1], k => k < n).replace("    await ring()\n", "").replace(/    await drive\(-10\).*\n/, s => (n < 2 ? "" : s));
/** One of the fruit machine's programs, with the same luck in every film. */
const luck = (k: number, seed: number) => PROJECTS.find(p => p.id === "fruits")!.programs[k].code.replace("\nimport motor", `\nimport random; random.seed(${seed})\nimport motor`);
/** One of the dancer's programs. */
const dance = (k: number) => PROJECTS.find(p => p.id === "dancer")!.programs[k].code;
/** The trombone's first program, and as soon as the song is over the glide, all in one run. */
const slides = () => { const [five, glide] = PROJECTS.find(p => p.id === "trombone")!.programs.map(p => p.code); return five.replace("\nrunloop.run(main())\n", "    light_matrix.clear()\n" + glide.slice(glide.indexOf("    quiet = 0"))); };
/** The desk clock from straight in front, so that its hands can be read. */
const FACE: Look = { zoom: 1.14, hole: [0, 0.6, 0], az: -6, el: 5, over: 0 };
/** The desk clock goes one hour on and strikes. */
const oneHour = () => PROJECTS.find(p => p.id === "deskclock")!.programs[2].code.replace("range(3)", "range(1)").replace("360, 200)", "360, 170)");
/** One of the xylophone's programs. */
const bells = (k: number) => PROJECTS.find(p => p.id === "xylophone")!.programs[k].code;
/** The bull's stopwatch program this wild, with the same luck in every film. */
const bucks = (wild: number, seed: number) => PROJECTS.find(p => p.id === "bull")!.programs[2].code.replace(/WILD = \d+ .*/, `WILD = ${wild}\nrandom.seed(${seed})`);
/** One of a robot's programs with one touch instead of three. */
const once = (id: string, k: number) => PROJECTS.find(p => p.id === id)!.programs[k].code.replace("touch in range(3)", "touch in range(1)");
/** Other words, while the labels stay. */
const then = (at: number, text: string): Act => ({ wait: at, big: text });
const rate = (rate: number, at = 0): Act => ({ wait: at, rate });

/** One of the record player's programs at this many milliseconds for each place. */
const disc = (k: number, beat: number) => PROJECTS.find(p => p.id === "recordplayer")!.programs[k].code.replace(/BEAT = \d+/, `BEAT = ${beat}`).replace("BEAT - 50", "BEAT - 80");
/** Another tune for the record's outer ring: up the notes and down again. */
const STAIRS = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 0, null, 4, 4, 0, null];
/** The two cranks by their names, as long as they stand up: lower down the words would cover them. */
const CRANKS = (one: string, two: string): Label[] => [{ tag: "c1Arm", hole: [2, 0, 0.6], text: one, by: [-190, -60] }, { tag: "c2", hole: [2, 0, 0.6], text: two, by: [210, -60] }];

export const CLIPS: Record<string, Video> = Object.fromEntries([
  // --- robots ---
  robot("gate", [
    { s: 7.7, text: "The sensor sees a ball, and the ball has to wait", label: { tag: "distance@3", text: "Sensor", by: [90, 150] }, acts: [rate(0), rate(1, 0.5), run(PROJECTS.find(p => p.id === "gate")!.programs[2].code.replace("range(8)", "range(4)"), 0.1), then(3, "The gate opens and lets it through"), { wait: 3, unlabel: true }, then(5.4, "Then it shuts again")] },
  ], at(0.76, [4, 4.6, 0], { az: 110 }), 3.4),
  robot("buggy", [{ s: 8.8, text: "Drives away, turns round and comes back", acts: [run(1, 0.2)] }], at(0.62, [13, 0, 0], { still: true }), 5),
  robot("weatherdial", [
    { s: 8.95, text: "A week of weather: each day's temperature", label: [{ tag: "beam2@5", text: "0 °C", by: [-60, 100] }, { tag: "crossBlockP@5", text: "30 °C", by: [140, -20] }], acts: [{ readouts: true }, run(1, 0.3), then(7.05, "Then back to the warmest day")] },
  ], at(1.15, [0, 0, 0]), 5.4, w => {
    // the program prints a line for every day, and one more for the warmest
    const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Sat"][w.hub.log.length - 1] ?? "–";
    return [{ k: "Day", v: day, c: "ink" }, { k: "Needle", v: `${Math.round((w.hub.angles().A ?? 0) / 3)} °C`, c: "out" }];
  }),
  robot("grill", [
    { s: 5.2, text: "One motor, three skewers. The hub's lights are the coals", acts: [run(1, 0)] },
    { s: 4.9, text: "Big gears one way, small gears the other way", acts: [{ look: { hole: [-1.5, 1.5, 5], zoom: 1.75, az: -16, el: -14, over: 0.9 } }] },
  ], at(1.2, [0, -0.6, 0], { el: 9, az: -8 }), 2.6),
  robot("windmill", [
    { s: 7, text: "One turn of the motor, three turns of the sails", label: [{ tag: "gear@4", text: "36 teeth", by: [230, 90] }, { tag: "gear@5", text: "12 teeth", by: [240, -10] }], acts: [{ readouts: true }, steady(360, 6.4, 0.2, "B")] },
  ], at(1.05, [0, 2, 0], { az: 14 }), 3.4, w => { const a = Math.abs(w.hub.angles().B ?? 0) / 360; return [{ k: "Motor", v: `${a.toFixed(1)} turns`, c: "in" }, { k: "Sails", v: `${(a * 3).toFixed(1)} turns`, c: "out" }]; }),
  robot("forklift", [
    { s: 4.4, text: "Finds a pallet and lifts it", acts: [run(0, 0.2)] },
    { s: 5.6, text: "Carries it away and sets it down", acts: [{ look: at(0.92, [3, 0, 0], { still: true, az: 60, over: 1 }) }] },
  ], at(1.2, [7, 0, 0], { still: true, az: 60 }), 3.8),
  robot("wipers", [
    { s: 4.3, text: "The motor turns one way, the wipers swing both ways", acts: [run(PROJECTS.find(p => p.id === "wipers")!.programs[0].code.replace("360, 180", "720, 220"), 0.2)] },
  ], at(1.33, [0, 0, 0]), 1.2),
  robot("fruits", [
    // one play, so that the next program starts from three different pictures
    { s: 4.7, text: "Pull the lever, and the reels turn", label: { tag: "beam@10#1", hole: [0, 0, 0.5], text: "Pulled by hand", by: [70, 130] }, acts: [{ readouts: true }, run(luck(0, 35).replace("play in range(3)", "play in range(1)"), 0), { wait: 0.95, flip: true }, { wait: 2.5, unlabel: true }, then(2.7, "Chance decides where each one stops")] },
    { s: 5, text: "Now they turn until all three are the same", acts: [run(luck(1, 46), 0), then(3.05, "After 3 more plays, all three are lemons")] },
    { s: 9, text: "A hundred plays, 8 times as fast", acts: [again, rate(8), run(luck(2, 35), 0), then(6.35, "14 in 100. On average it is about 17"), rate(1, 6.5)] },
  ], at(1.27, [3.8, 0.7, 0]), 8.9, w => [{ k: "Plays", v: String(w.reels?.plays.length ?? 0), c: "in" }, { k: "Three the same", v: String(w.reels?.plays.filter(p => p.shown.every(x => x && x === p.shown[0])).length ?? 0), c: "out" }]),
  robot("uselessbox", [
    { s: 1.2, text: "Flip the lever", label: { tag: "beam@3#1", hole: [1, 0, 0.5], text: "Flipped by hand", by: [190, -45] }, acts: [run(`from hub import port
import motor, runloop
def is_on():
    return motor.absolute_position(port.C) < -25
async def main():
    for speed in [400, 700]:
        await runloop.until(is_on)
        await motor.run_to_absolute_position(port.A, 117, speed)
        if speed > 500:
            for time in range(2):
                await motor.run_to_absolute_position(port.A, 75, 600)
                await motor.run_to_absolute_position(port.A, 100, 600)
        await motor.run_to_absolute_position(port.A, 0, speed)
runloop.run(main())
`, 0)] },
    { s: 1.4, text: "The box flips it back" },
    { s: 3.1, text: "Tease it again, and it shakes its arm at you" },
  ], at(1.4, [0, -1.6, 0]), 1.42),
  robot("bigwheel", [
    { s: 2.9, text: "Each cabin hangs on one pin, so it stays level", acts: [run(`from hub import port, light_matrix
import motor, runloop
async def main():
    light_matrix.write("1")
    await motor.run_for_degrees(port.E, 360, 160, acceleration=300, deceleration=300)
    for n in range(2, 4):
        await runloop.sleep_ms(500 if n < 3 else 700)
        await motor.run_for_degrees(port.E, 90, 160, acceleration=300, deceleration=300)
        light_matrix.write(str(n))
runloop.run(main())
`, 0.2)] },
    { s: 4.7, text: "A quarter turn brings the next cabin to the bottom" },
  ], at(1.1, [0, 0, 0]), 4.9),
  robot("beetle", [
    { s: 1.9, text: "It has no eyes, only two feelers on a button", acts: [run(PROJECTS.find(p => p.id === "beetle")!.programs[2].code.replaceAll("velocity=400", "velocity=600").replace("velocity=250", "velocity=500").replace("range(20)", "range(5)"), 0.3)] },
    { s: 8, text: "Touch, back off, turn, try again", acts: [{ look: at(0.42, [3, 0, 16], { still: true, el: 24, az: -55, over: 0.9 }) }] },
    { s: 3.5, text: "After four touches it finds the gap" },
  ], at(1.0, [5, 0, 0], { az: -50 }), 12.8),
  robot("turtle", [
    { s: 1.4, text: "A pen stands between the two big wheels", acts: [run(PROJECTS.find(p => p.id === "turtle")!.programs[1].code.replace("velocity=400", "velocity=800").replace("velocity=250", "velocity=500"), 0.2)] },
    { s: 6, text: "It turns round the pen: sharp corners", acts: [{ wait: 1.2, look: at(0.44, [9, 0, 3], { still: true, el: 58, az: 37, over: 0.8 }) }, rate(1.5, 2)] },
    { s: 4, text: "Five lines, five corners: a star" },
  ], at(0.95, [-2, 2, 0], { az: -25 }), 9.8),
  robot("pirateship", [
    { s: 5.6, text: "Small nudges in step make the ship swing higher", label: { tag: "lbeam@4", hole: [0, 3, 5.8], text: "The motor nudges here", by: [-270, 20] }, acts: [{ readouts: true }, run(0, 0.2), { wait: 2.2, unlabel: true }] },
    { s: 4.2, text: "The same nudges, but too fast: the ship hardly swings", label: { tag: "lbeam@4", hole: [0, 3, 5.8], text: "The motor nudges here", by: [-270, 20] }, acts: [again, run(1, 0.2), { wait: 2.2, unlabel: true }] },
  ], at(1.04, [0, -0.2, 0]), 4.75, w => [{ k: "Swings up to", v: PROJECTS.find(p => p.id === "pirateship")!.readouts!(w).find(r => r.label === "Swings up to")!.value, c: "out" }]),
  robot("drummer", [
    { s: 2.1, text: "The right stick knocks three times", acts: [{ readouts: true }, run(PROJECTS.find(p => p.id === "drummer")!.programs[1].code.replace(/async def bar[^]*$/, `async def bar(drum, side):
    for count in range(6):
        light_matrix.write(str(count + 1))
        if drum and count % 2 == 0:
            right(DOWN)
        if side and count % 3 == 0:
            left(DOWN)
        await runloop.sleep_ms(COUNT // 2)
        right(UP)
        left(UP)
        await runloop.sleep_ms(COUNT // 2)

async def main():
    right(UP)
    await left(UP)
    await runloop.sleep_ms(150)
    await bar(True, False)
    await bar(False, True)
    await bar(True, True)
    await bar(True, True)
runloop.run(main())
`), 0)] },
    { s: 1.6, text: "The left stick knocks twice" },
    { s: 3.6, text: "Both at once: three against two" },
    { s: 7, text: "It waits for a hand, then plays", acts: [again, { look: at(0.86, [1, 3.6, 5], { az: 52, el: -6, over: 0.7 }) }, run(2, 0), then(4.7, "The hand goes: it finishes the round and stops")] },
  ], at(1.1, [2.4, 0, 0]), 6.2, () => []),
  robot("stacker", [
    { s: 6.2, text: "Press at the right moment, and the block lands on the tray", acts: [{ readouts: true }, rate(1), run(PROJECTS.find(p => p.id === "stacker")!.programs[1].code.replace("[4, 3, 2, 1, 0]", "[4, 3, 2, 1]"), 0), then(2.7, "A hand puts in the next block"), then(4.7, "Press again at the right moment")] },
    { s: 4.9, text: "The lights draw the tower · 2 times as fast", acts: [rate(2), then(3.6, "Four blocks, and the tower stands")] },
    { s: 6, text: "The robot plays alone: a leaning tower · 4 times as fast", acts: [again, rate(4), run(3, 0)] },
  ], at(1.08, [0, 0, 0]), 9.8, w => [{ k: "Tower", v: PROJECTS.find(p => p.id === "stacker")!.readouts!(w).find(r => r.label === "Tower of blocks")!.value, c: "out" }]),
  robot("quake", [
    { s: 4.7, text: "A motor pushes one leg, and the table shakes", label: [{ tag: "motorM@2", hole: [-4, 0, 0], text: "Motor", by: [-190, 90] }, { tag: "beam@2", hole: [2, 0, 0.5], text: "Rod", by: [190, 20] }], acts: [{ readouts: true }, run(PROJECTS.find(p => p.id === "quake")!.programs[1].code.replace("range(1, 10)", "range(4, 10)").replace("speed, 2)", "speed, 3.95 if level == 4 else 1.4)").replace("range(seconds * 10)", "range(int(seconds * 10))").replace("await motor.run_to_absolute_position(port.B, 0, 200)", "motor.stop(port.B)"), 0), { wait: 2.4, unlabel: true }, then(2.4, "This quake is too weak for the three towers"), { wait: 2.5, label: [{ tag: "beam@6#3", hole: [2, 0, 0.5], text: "Narrow foot", by: [190, -70] }, { tag: "beam@10#3", hole: [0, 0, 0], text: "Broad foot", by: [-100, -330] }] }, { wait: 4.6, unlabel: true }] },
    { s: 5.5, text: "Harder and harder", acts: [rate(0.5, 2.4), then(2.4, "The narrow foot tips · half speed"), rate(1, 3.3), then(3.3, "The sensor notices and stops the table"), { wait: 3.3, label: { tag: "distance@5", hole: [0.8, 0, 2], text: "Sensor", by: [-60, -170] } }, { wait: 5.4, unlabel: true }] },
    { s: 7.2, text: "Level 8, without the sensor · half speed", acts: [again, rate(0.5), run(quake([800], 5.3).replace("port\n", "light_matrix, port\n").replace("async def main():", 'async def main():\n    light_matrix.write("8")').replace("runloop.run", "    motor.stop(port.B)\nrunloop.run"), 0), rate(1, 2.7), then(2.7, "The other two only slide about"), then(4.9, "Just as tall, but on a broad foot it stands"), { wait: 4.9, label: { tag: "beam@10#3", hole: [0, 0, 0], text: "Broad foot", by: [-100, -330] } }, { wait: 7.1, unlabel: true }] },
  ], at(1.04, [0, 0, 0]), 7.92, w => [{ k: "Level", v: w.hub.matrix || "–", c: "out" }]),
  robot("strongarm", [
    { s: 2.7, text: "A finger pushes lightly, the motor lifts the dumbbell", label: { tag: "force@4", hole: [6.2, 0.1, 2.3], text: "Finger", by: [250, 90] }, acts: [{ readouts: true }, run(2, 0), { wait: 0.05, finger: 2 }] },
    { s: 2.4, text: "The finger waits, and the arm waits with it", label: { tag: "force@4", text: "Force sensor", by: [250, 60] }, acts: [{ look: at(1.42, [-3.4, 2.5, 1], { over: 2.3 }) }] },
    { s: 2.2, text: "No push: the arm sinks slowly", acts: [{ unlabel: true }, { finger: -1 }, { look: at(1.06, [-1.8, 3.2, 0], { over: 1.6 }) }] },
    { s: 2.5, text: "A hard push lifts it faster", acts: [{ wait: 0.45, finger: 1 }] },
  ], at(1.2, [-2.6, 1.2, 0]), 2.2, w => [{ k: "Finger pushes", v: `${(w.finger?.newtons ?? 0).toFixed(1)} N`, c: "in" }, { k: "Without the motor", v: "up to 4.7 N", c: "ink" }]),
  robot("helpinghand", [
    { s: 2.5, text: "One finger closes against a force sensor", label: [{ tag: "force@5", hole: [3, 0, 0], text: "Force sensor", by: [170, 100] }, { tag: "beam@7", hole: [6, 0, 0.5], text: "Finger", by: [-150, -60] }], acts: [{ readouts: true }, turn(25, 0), turn(56, 0, 0, "C"), run(fourGrips(), 0.1)] },
    { s: 2.7, text: "Too loose: the bottle slips", acts: [{ unlabel: true }] },
    { s: 3.55, text: "A firmer grip lifts the bottle" },
    { s: 6.05, text: "The same grip squashes a paper cup", acts: [{ thing: 1 }] },
    { s: 3.3, text: "A light grip lifts a new cup whole" },
  ], at(1.2, [-1, 0.3, 0]), 6.6, w => [{ k: "Grip", v: `${(w.things?.newtons ?? 0).toFixed(1)} N`, c: "in" }, w.things?.thing?.name === "Paper cup" ? { k: "Too firm above", v: "0.5 N", c: "ink" } : { k: "Too loose below", v: "1.0 N", c: "ink" }]),
  robot("dart", [
    { s: 2.1, text: "Two wheels turn opposite ways · slow motion", label: [{ tag: "wheel@8#0", text: "Wheel", by: [-60, 200] }, { tag: "wheel@8#1", text: "Wheel", by: [170, 40] }], acts: [{ readouts: true }, run(threeAngles(), 0), rate(0.25)] },
    { s: 2.3, text: "The arm pushes a paper dart between them · slow motion", label: { tag: "lbeam@10#0", text: "Arm", by: [-170, -70] }, acts: [rate(0.13, 0.8), { wait: 2.05, look: LAUNCHES }] },
    { s: 2.9, text: "Level: it is down after a moment · slow motion", acts: [rate(0.2), rate(1, 1.1), then(1.1, "Level: it is down after a moment")] },
    { s: 4.3, text: "Tilted by 20°: it gets further", acts: [then(1.15, "Tilted by 20°: it gets further · slow motion"), rate(0.3, 1.15), rate(1, 2.6), then(2.6, "Tilted by 20°: it gets further")] },
    { s: 4, text: "Tilted by 50°: high up, but not far", acts: [then(1.75, "Tilted by 50°: high up, but not far · slow motion"), rate(0.3, 1.75), rate(1, 3.4), then(3.4, "Tilted by 50°: high up, but not far")] },
    { s: 2.4, text: "The best angle is somewhere in between", acts: [{ look: at(0.78, [19, -1, 3], { still: true, az: -24, el: 12, over: 1.8 }) }] },
  ], at(1.08, [2.5, 0.6, 0], { az: -28, el: 10 }), 14.15, w => { const l = w.throws?.list, t = l?.[l.length - 1]; return [{ k: "Tilt", v: `${Math.round(w.hub.angles().A ?? 0)}°`, c: "out" }, { k: "Last launch", v: t ? `${Math.round(t.from?.angle.A ?? 0)}°: ${Math.round(t.mm / 10)} cm` : "none yet", c: "out" }]; }),
  robot("thrower", [
    { s: 2.5, text: "Two wheels turn opposite ways · slow motion", label: [{ tag: "wheel@8#1", text: "Wheel", by: [-190, 60] }, { tag: "wheel@8#0", text: "Wheel", by: [150, -40] }], acts: [{ readouts: true }, run(fourThrows(), 0), rate(0.2, 0.4)] },
    { s: 2.4, text: "The arm pushes a ball between them · slow motion", acts: [rate(0.158)] },
    { s: 3.05, text: "Slow wheels: the ball falls short · slow motion", acts: [rate(0.03), rate(0.35, 0.5), rate(1, 1.65), then(1.65, "Slow wheels: the ball falls short")] },
    { s: 3.8, text: "Faster: it flies over the box", acts: [then(1.15, "Faster: it flies over the box · slow motion"), rate(0.4, 1.15), rate(1, 2.35), then(2.35, "Faster: it flies over the box")] },
    { s: 2.9, text: "In between: it lands in the box", acts: [then(0.95, "In between: it lands in the box · slow motion"), rate(0.4, 0.95), rate(1, 2.15), then(2.15, "In between: it lands in the box")] },
    { s: 2.35, text: "The box moves, and the sensor measures again", label: { tag: "distance@1", text: "Sensor", by: [10, 185] }, acts: [rate(0.15, 1.5), then(1.5, "The sensor measures again · slow motion")] },
    { s: 2.2, text: "It works out the speed and hits · slow motion", acts: [rate(0.4), rate(1, 1.4), then(1.4, "It works out the speed and hits")] },
  ], at(0.92, [7.5, -2.2, 0], { az: -28, el: 6 }), 13.75, w => [{ k: "Motor", v: `${Math.round(Math.abs(w.hub.motors.B?.speed ?? 0))} °/s`, c: "out" }, { k: "Sensor", v: `${(Math.max(0, w.distance("D")) / 10).toFixed(1)} cm`, c: "out" }]),
  robot("spinner", [
    { s: 6.7, text: "One motor turns the card, the other moves the pen", acts: [run(PROJECTS.find(p => p.id === "spinner")!.programs[0].code.replace("SPEED = 60", "SPEED = 90"), 0.2), then(2.7, "Five loops while the card turns once"), then(4.8, "The line ends where it began"), { wait: 4.8, focus: ["card"] }, { wait: 6.4, focus: null }] },
    { s: 7.5, text: "A new card: seven loops in two turns", acts: [again, run(PROJECTS.find(p => p.id === "spinner")!.programs[1].code.replace("SPEED = 60", "SPEED = 180"), 0.1), then(2.3, "One turn: the line isn't closed yet"), rate(0, 2.3), { wait: 2.3, focus: ["card"] }, rate(1, 3.7), { wait: 3.7, focus: null }, then(3.7, "The second turn goes between the old loops"), then(5.8, "Two turns: now it is closed"), { wait: 5.8, focus: ["card"] }, { wait: 7.2, focus: null }] },
    { s: 5.6, text: "5.61 loops in each turn · 8 times as fast", acts: [again, rate(8), run(2, 0), then(4.2, "Eight turns, and always a new line")] },
  ], at(1.2, [-2.9, 2.2, 0.4], { el: 20 }), 4.65),
  robot("safe", [
    { s: 5.6, text: "This safe opens at 3. Somebody tries 1", acts: [{ readouts: true }, rate(1), run(0, 0), { wait: 0.1, dial: [1, 3] }, then(1.6, "1 is wrong: the door stays shut"), then(2.65, "3 is right: the bolt swings away, the door opens")] },
    { s: 6.5, text: "Now it opens at 5, 8, 3 · 4 times as fast", acts: [again, rate(4), run(1, 0), then(2.05, "8, 5, 3 is the wrong order · 4 times as fast"), rate(1, 3.85), then(4.05, "5, 8, 3 is right: the safe opens")] },
    { s: 6, text: "One number again. Now the motor turns the dial", label: { tag: "motorL@5", hole: [-5, 0, 0], text: "Motor", by: [-150, -30] }, acts: [again, rate(1), run(PROJECTS.find(p => p.id === "safe")!.programs[3].code.replace("random.randint(0, 9)", "4"), 0), { wait: 2.2, unlabel: true }, then(2.2, "Like a thief, it tries 1, 2, 3, 4"), then(3.95, "4 is right, after 4 seconds")] },
  ], at(1.04, [0, -1.2, 0]), 5.2, w => [{ k: "Dialled so far", v: w.dial?.was.map((x, i) => (x.hand && i && i % 3 === 0 ? "· " : "") + x.no).join(" ") || "nothing", c: "in" }, { k: "Lights show", v: w.hub.matrix.startsWith("img:") ? "a smile" : w.hub.matrix || "nothing", c: "out" }]),
  robot("curling", [
    { s: 3.35, text: "A soft push: this curling stone won't get far", acts: [{ readouts: true, graph: { across: "seconds", up: "Speed, cm/s", to: [2, 60], lines: { 6: "soft push", 9: "hard push", 8: "in between" } } }, run(PROJECTS.find(p => p.id === "curling")!.programs[1].code.replace("sleep_ms(1500)", "sleep_ms(300)"), 0), { wait: 0.1, push: 0 }, then(1.3, "Its motor doesn't drive. It measures the speed")] },
    { s: 1.1, text: "Back to the line · 2 times as fast", acts: [rate(2), { push: 3 }] },
    { s: 2.8, text: "A hard push: it rolls too far", acts: [rate(1)] },
    { s: 1.1, text: "Back to the line · 2 times as fast", acts: [rate(2), { push: 2 }] },
    { s: 5, text: "In between: it stops in the middle", acts: [rate(1), then(2.4, "Look at the graph: all three lines fall about equally steeply")] },
  ], at(0.4, [27, 10.5, 0], { still: true }), 10.35),
  robot("scale", [
    { s: 2.7, text: "Empty: the arm swings out until the hub is level", label: { tag: "smoothPin@6", text: "The hub hangs here", by: [330, 60] }, acts: [{ readouts: true }, rate(1), run(1, 0), { wait: 2.1, unlabel: true }] },
    { s: 2.1, text: "Now somebody puts a block on the tray" },
    { s: 4.2, text: "The block pulls the tray down", acts: [then(1, "The arm swings the other way until the hub is level"), then(2.4, "It turned back by 20 degrees: that is 8 grams")] },
    { s: 3, text: "The same with a heavier block · 2 times as fast", acts: [rate(2)] },
    { s: 1.35, text: "The arm turned 54 degrees: that is 22 grams", acts: [rate(1)] },
  ], at(1, [0, 0.8, 0]), 7.6, w => [{ k: "Arm", v: PROJECTS.find(p => p.id === "scale")!.readouts!(w).find(r => r.label === "Arm")!.value, c: "in" }, { k: "Lights show", v: w.hub.matrix || "nothing", c: "out" }]),
  robot("seesaw", [
    { s: 3, text: "A motor tips the tray, and the ball rolls down", label: { tag: "motorL@1", hole: [3, 0, 0], text: "Motor", by: [150, -40] }, acts: [{ readouts: true }, run(3, 0.1), { wait: 2.7, unlabel: true }] },
    { s: 3.4, text: "Slanted walls lead it round · half speed", label: { tag: "beam@4#0", hole: [4, 0, 0], text: "Slanted wall", by: [170, 150] }, acts: [rate(0.5), { wait: 3.1, unlabel: true }] },
    { s: 3.4, text: "A sensor sees the ball, and the tray tips back", label: { tag: "colour@6#1", hole: [2, 0, 1], text: "Colour sensor", by: [-215, -60] }, acts: [rate(1), { wait: 3.1, unlabel: true }] },
    { s: 1.9, text: "Somebody lays a second ball on the tray", acts: [{ balls: 2 }] },
    { s: 4, text: "Both go round, and the hub counts" },
  ], at(1.17, [0, -0.3, 0], { el: 10 }), 5.4, w => [{ k: "Rounds", v: w.hub.matrix || "0", c: "out" }]),
  robot("dice", [
    { s: 4.7, text: "The cage turns, and a wooden cube falls · half speed", label: { tag: "block@8", text: "Wooden cube", by: [-170, -20] }, acts: [{ readouts: true }, rate(0.5), run(1, 0.1), { wait: 3.1, unlabel: true }, then(3.1, "It lies still, and the hub counts its colour")] },
    { s: 4.4, text: "A sensor sees the side at the bottom, through a gap", label: { tag: "colour@3", text: "Colour sensor", by: [150, 40] }, acts: [rate(1), { readouts: false, focus: ["colour@3", "block@8", "beam@6", "beam@8#2", "beam@8#3"], look: at(1.5, [0, -2.5, 0], { still: true, az: 35, el: 5, over: 0.8 }) }] },
    { s: 6.6, text: "24 rolls, 8 times as fast", acts: [{ focus: null, look: DICE }, { wait: 0.6, readouts: true }, rate(8, 0.6)] },
    { s: 2.3, text: "Is it fair? More rolls give a better answer", acts: [rate(1), { look: { ...DICE, zoom: 1, over: 2.3 } }] },
  ], { ...DICE, over: 0 }, 15.6, undefined, " and a wooden cube"),
  robot("motorbike", [
    { s: 2.3, text: "On four wheels it rides straight ahead", acts: [{ readouts: true }, { label: { tag: "wheel@5", text: "Training wheel", by: [-60, 95] } }, { wait: 1.4, unlabel: true }, run(`from hub import port
import motor, runloop
async def main():
    motor.run(port.B, 170)
    await runloop.sleep_ms(2100)
    await motor.run_for_degrees(port.F, -40, 250)
    await runloop.sleep_ms(300)
    motor.stop(port.B)
    await runloop.sleep_ms(1900)
    await motor.run_for_degrees(port.F, 40, 50)
runloop.run(main())
`, 0.1)] },
    { s: 2.5, text: "Lift the training wheels, and it falls to one side", acts: [{ look: at(1.02, [23.5, -2.6, 0], { still: true, az: 14, over: 0.8 }) }] },
    { s: 2.8, text: "The motor lowers them and stands it up again" },
  ], at(0.95, [10, -1, 0], { still: true, az: 14 }), 4.4, w => [{ k: "Lean", v: `${Math.round(Math.abs(w.hub.tilt()[2]) / 10)}°`, c: "out" }]),
  robot("rickshaw", [
    { s: 3.6, text: "The rider pedals while the rickshaw rolls", acts: [rate(1), steady(640, 3.3, 0.2)] },
    { s: 3.4, text: "The motor turns the back axle", acts: [again, { step: 4 }, { look: { zoom: 2.2, hole: [0.8, 1.6, -2], az: 100, el: -4, over: 0 } }, steady(720, 3.3, 0), then(1.6, "A belt turns the pedals along with it"), { wait: 1.6, label: { tag: "belt@4", hole: [1.2, 1.4, 0], text: "Belt", by: [120, -150] } }] },
    { s: 3.6, text: "Each foot goes round, each knee up and down", acts: [again, { step: 11 }, { look: { zoom: 1.7, hole: [2, 4.4, 3], az: -30, el: -8, over: 0 } }, steady(720, 3.5, 0)] },
  ], at(0.84, [16.5, 1.2, 0], { still: true, az: -28 }), 1.9),
  robot("rps", [
    { s: 1.3, text: "Paper", acts: [run(`from hub import port, light_matrix
import motor, color_sensor, orientation, runloop
light_matrix.set_orientation(orientation.LEFT)
async def throw(two, others, wait):
    motor.run_to_absolute_position(port.C, two, 800)
    motor.run_to_absolute_position(port.E, others, 800)
    await runloop.sleep_ms(wait)
def there():
    return color_sensor.color(port.A) != -1
def gone():
    return not there()
async def play(two, others, face):
    for count in "321":
        light_matrix.write(count)
        for step in (-40, 40):
            motor.run_for_degrees(port.C, step, 800)
            await motor.run_for_degrees(port.E, -step, 800)
    light_matrix.clear()
    await throw(two, others, 850)
    await runloop.until(there)
    light_matrix.show_image(face)
    await runloop.until(gone)
async def main():
    await runloop.sleep_ms(900)
    await throw(0, -170, 1400)
    await throw(170, -170, 1400)
    await play(0, 0, light_matrix.IMAGE_HAPPY)
    await throw(170, -170, 850)
    await play(0, 0, light_matrix.IMAGE_SAD)
runloop.run(main())
`, 0)] },
    { s: 1.4, text: "Scissors" },
    { s: 1.2, text: "Rock" },
    { s: 3.85, text: "Three knocks, then a sign", label: { tag: "colour@5", hole: [2.4, 0, 0], text: "Colour sensor", by: [120, 110] }, acts: [{ wait: 3.3, unlabel: true }] },
    { s: 1.7, text: "Paper beats your rock" },
    { s: 2.2, text: "Again, at double speed", acts: [rate(2)] },
    { s: 1.75, text: "Your scissors win", acts: [rate(1)] },
  ], at(1.12, [0, 0.5, 5.2]), 2.2),
  robot("door", [
    { s: 3.8, text: "A cat comes", acts: [rate(1), run(1, 0), then(1.5, "The doors slide apart")] },
    { s: 1.9, text: "The cat stops half way. The doors wait" },
    { s: 3.3, text: "The cat walks on", acts: [then(2.1, "The doors shut behind its tail")] },
    { s: 3.3, text: "One gear between two racks", label: { tag: "gear@6", hole: [0, 0, 0.5], text: "Gear", by: [-90, -250] }, acts: [again, { look: { zoom: 2.35, hole: [-2.5, 6.9, 1], az: -22, el: -16, over: 0.7 } }, turn(225, 1.1, 0.8), then(1.4, "It moves both doors"), turn(0, 1.1, 2.1)] },
  ], at(1.32, [-4, 2.3, 3.4], { az: -10 }), 4.6),
  robot("cat", [
    // one touch for each of the first two programs, so that they have ended when the next one starts
    { s: 3.7, text: "Stroke the cat: it purrs and kneads", acts: [{ readouts: true }, run(once("cat", 0), 0), { wait: 0.1, visit: 0 }] },
    { s: 2.6, text: "Poke it hard: its tail lashes", acts: [run(once("cat", 1), 0), { wait: 0.1, visit: 1 }] },
    { s: 10.2, text: "Its mood is a number. A stroke adds 2", acts: [run(2, 0), { wait: 0.3, visit: 0 }, { wait: 4.1, visit: 1 }, then(4.2, "A hard poke takes 3 away"), rate(3, 6.4), then(6.4, "Nobody comes: it drops · 3 times as fast"), rate(1, 9), then(9, "At 0 it meows")] },
  ], at(0.98, [-6.5, 2.9, 0]), 1.7, w => { const t = w.passers?.touches.at(-1); return [{ k: "Last touch", v: t ? `${t.most.toFixed(1)} N, ${t.most < 6 ? "gentle" : "hard"}` : "no touch yet", c: "in" }]; }),
  robot("alarm", [
    { s: 3.75, text: "The lid opens", acts: [rate(1), run(1, 0), then(0.95, "The cat walks past"), then(2.35, "The lid stays open")] },
    { s: 5, text: "A hand comes closer …", acts: [{ look: { zoom: 1.12, hole: [-6.5, -1.2, 7], az: 14, el: -2, over: 1 } }, rate(0.4, 1.7), then(1.7, "… and the lid shuts · slow motion"), rate(1, 3.3), then(3.3, "No biscuit today")] },
    { s: 1.75, text: "A green card opens it again", acts: [{ look: { zoom: 1.22, hole: [-4, 2.4, 3.4], az: 14, el: 0, over: 0.5 } }] },
  ], at(0.92, [-3.5, -2.2, 7.2], { az: 14, el: -4 }), 6.45),
  robot("toaster", [
    { s: 2.4, text: "Press the button, and the bread goes down", acts: [rate(1), run(PROJECTS.find(p => p.id === "toaster")!.programs[0].code.replace("SECONDS = 5", "SECONDS = 4"), 0)] },
    { s: 5.2, text: "The hub counts the seconds", acts: [then(3.7, "Golden: up it comes")] },
    { s: 4.6, text: "Too long, and it burns · 5 times as fast", acts: [again, rate(5), run(PROJECTS.find(p => p.id === "toaster")!.programs[0].code.replace("SECONDS = 5", "SECONDS = 12").replace("IMAGE_HAPPY", "IMAGE_SAD").replace("str(left)", "str(min(left, 9))"), 0), rate(1, 2.88), then(2.88, "Too long, and it burns")] },
  ], at(1.14, [-3.2, 0.9, 0]), 7.1),
  robot("cart", [
    { s: 3, text: "The back wheels point across: it turns on the spot", acts: [run(PROJECTS.find(p => p.id === "cart")!.programs[0].code.replace(/async def main[^]*$/, "async def main():\n    await turn(180)\n\nrunloop.run(main())\n").replace("velocity=250", "velocity=300"), 0.8)] },
    { s: 3.5, text: "To the blue door: find three mistakes", acts: [again, { look: ROAD }, run(withMistakes(0), 0), then(2, "It stops too early: mistake 1")] },
    { s: 3.3, text: "Mistake 1 mended · 2 times as fast", acts: [again, rate(2), run(withMistakes(1), 0), rate(1, 1.45), then(1.5, "But it doesn't turn: mistake 2")] },
    { s: 4.1, text: "Mistake 2 mended · 2 times as fast", acts: [again, rate(2), run(withMistakes(2), 0), rate(1, 1.45), then(1.5, "Now it turns"), then(2.75, "But to the wrong side: mistake 3")] },
    { s: 4.8, text: "All mended · 2 times as fast", acts: [again, rate(2), run(withMistakes(3), 0), { wait: 0.3, look: at(0.74, [57, -2, -12], { still: true, el: 14, az: -46, over: 1.1 }) }, rate(1, 1.45), then(1.45, "All mended"), then(2.3, "The parcel gets to the blue door")] },
  ], at(0.95, [0, 1, 0], { still: true, el: 14, az: -60 }), 18.3),
  robot("car", [
    { s: 1.8, text: "One motor steers, the other drives", acts: [run(`from hub import port, light_matrix
import motor, runloop
async def steer(angle):
    await motor.run_to_absolute_position(port.B, angle, 150)
async def drive(degrees):
    await motor.run_for_degrees(port.A, degrees, 360)
async def main():
    light_matrix.write("P")
    await steer(30)
    await steer(-30)
    await steer(0)
    await runloop.sleep_ms(300)
    await drive(614)
    await steer(-30)
    await drive(-356)
    await steer(30)
    await drive(-356)
    await steer(0)
    await drive(100)
runloop.run(main())
`, 0.3)] },
    { s: 2.2, text: "Past the gap between two parked cars", acts: [{ look: at(0.55, [10, 0, 11], { still: true, el: 14, over: 0.8 }) }] },
    { s: 5.4, text: "Then backwards into it, in two bends" },
  ], at(1.08, [0, -1.6, 0]), 8.8),
  robot("fish", [
    { s: 3.3, text: "The fish has three cranks, a quarter turn apart", acts: [run(`from hub import port
import motor, runloop
async def main():
    await motor.run_for_degrees(port.A, 1440, 240)
    await motor.run_for_degrees(port.A, 720, 600)
runloop.run(main())
`, 0.2)] },
    { s: 3.2, text: "So a wave runs along it, from head to tail" },
    { s: 2.2, text: "Faster, and it is in a hurry" },
  ], at(1.38, [0, 0, -0.4]), 4.6),
  robot("treasure", [
    { s: 5, text: "The sensor in front sees a green tile", acts: [rate(0), rate(1, 0.6), run(0, 0), rate(0, 1.95), { wait: 1.95, label: { tag: "beam@9", text: "Explorer", by: [150, -60] }, big: "Green means right: the explorer looks there" }, rate(1, 3.1), { wait: 3.1, unlabel: true }, then(3.9, "Then the robot turns")] },
    { s: 6.45, text: "Green right, blue left, yellow straight · 3 times as fast", acts: [again, { look: MAZE }, { readouts: true }, rate(3), run(0, 0), rate(1, 4.7), { wait: 4.7, big: "Red: a treasure", look: { zoom: 0.95, hole: [0, 1, 0], over: 0 } }] },
    { s: 7.2, text: "New rules: green left, blue right · 3 times as fast", acts: [again, { look: MAZE }, rate(3), run(PROJECTS.find(p => p.id === "treasure")!.programs[0].code.replace("GREEN: RIGHT", "GREEN: LEFT").replace("BLUE: LEFT", "BLUE: RIGHT"), 0), rate(1, 5.45), { wait: 5.45, big: "Same tiles, another treasure", look: { zoom: 0.95, hole: [0, 1, 0], az: -90, over: 0 } }] },
  ], at(0.9, [9, -2.5, 0], { still: true }), 7.2, w => [{ k: "Stands on", v: PROJECTS.find(p => p.id === "treasure")!.readouts!(w)[0].value, c: "ink" }]),
  robot("bus", [
    { s: 4.5, text: "Two passengers wait at stop 1: the bus lets them on", acts: [rate(0), rate(1, 0.4), run(PROJECTS.find(p => p.id === "bus")!.programs[2].code.replace("3000", "2100").replace("SPEED = 400", "SPEED = 200"), 0)] },
    { s: 2.9, text: "Nobody waits at stop 2, so it drives past", acts: [{ look: { ...STREET, zoom: 0.8, hole: [2, -2.6, 10], az: 2, el: 18, over: 0.8 } }, rate(0.75)] },
    { s: 2.8, text: "Red wants to get off, and leans on the button", acts: [{ look: { ...INSIDE, over: 0.5 } }, rate(0.2), { label: { tag: "BU-08", hole: [3.1, 0.7, 0], text: "Stop button", by: [430, -110] } }, { wait: 1.3, unlabel: true }, { wait: 1.3, label: { tag: "BU-08", hole: [3.1, 0.7, 0], text: "Pressed", by: [430, -110] } }] },
    { s: 4, text: "So the bus stops at stop 3, and red gets off", acts: [{ look: { ...STREET, over: 0.6 } }, rate(1)] },
  ], STREET, 2.4),
  robot("recordplayer", [
    { s: 7.3, text: "Every colour is a note, an empty place is a rest", label: { tag: "colour@5", hole: [1.2, -1.45, 0], text: "Colour sensor", by: [-260, 20] }, acts: [{ readouts: true }, run(disc(0, 430), 0), { wait: 2.8, unlabel: true }] },
    { s: 3.1, text: "Lay other bricks …", acts: [again, ...STAIRS.flatMap((kind, place): Act[] => [{ wait: 0.1 + place * 0.045, lay: [place, null] }, { wait: 1 + place * 0.125, lay: [place, kind] }]).sort((a, b) => a.wait! - b.wait!)] },
    { s: 4.9, text: "… and it plays another tune · faster", acts: [run(disc(0, 260), 0)] },
    { s: 5.1, text: "The arm swings to the inner ring", acts: [run(disc(2, 390).replace(/    await play\(OUTER, 16\)\n/g, "").replace("    await play(INNER, 8)\n", "").replace("ARM, ring, 100", "ARM, ring, 25"), 0.8), then(2.1, "That ring has a tune of its own")] },
  ], at(1.25, [1.4, 4, 0]), 5, undefined, " + 21 bricks"),
  robot("deskclock", [
    { s: 5.6, text: "One motor turns both hands", label: { tag: "motorL@4", hole: [-5, 0, 0], text: "Motor", by: [300, -30] }, acts: [{ readouts: true }, run(oneHour(), 0.5), { wait: 2.7, unlabel: true }, then(2.95, "At four o’clock it beeps four times")] },
    { s: 3.2, text: "Behind the hands, gears slow the turn down", label: [{ tag: "gear@4", hole: [0, 0, 0.5], text: "As fast as the motor", by: [-270, -120] }, { tag: "gear@5#4", hole: [0, 0, 0.5], text: "Nearly 4 times slower", by: [250, 40] }], acts: [{ readouts: false }, again, { step: 5 }, { look: { hole: [1.5, 0.8, 0], zoom: 1.9, az: -2, el: 0, over: 0 } }, steady(600, 3.1, 0.1)] },
    { s: 3.2, text: "The short hand is nearly 12 times slower", acts: [again, { readouts: true }, { step: 12 }, { look: FACE }, steady(360, 2.7, 0.2)] },
    { s: 3.3, text: "From 3:00 to 1:20, backwards is shorter", acts: [again, run(PROJECTS.find(p => p.id === "deskclock")!.programs[0].code.replace("500", "400"), 0.4)] },
  ], FACE, 4.6, w => [{ k: "The clock shows", v: PROJECTS.find(p => p.id === "deskclock")!.readouts!(w)[0].value, c: "ink" }]),
  robot("trombone", [
    { s: 12.3, text: "The slide picks the note", label: [{ tag: "beam@5#1", hole: [10, 0, 0], text: "Slide", by: [40, 120] }, { tag: "distance@1", hole: [0, 0, 0], text: "Distance sensor", by: [-60, 170] }], acts: [{ readouts: true }, run(slides(), 0), { wait: 3.6, unlabel: true }, then(3.7, "Press the mouthpiece, and it sounds"), then(6, "The first line of “Old MacDonald”"), then(8.4, "Now it glides, like a real trombone")] },
  ], at(1.1, [2, 0, 0]), 3.1),
  robot("xylophone", [
    { s: 5.1, text: "One motor turns the hammer, one strikes", label: [{ tag: "motorM@6", hole: [-4, 0, 0], text: "Strikes", by: [-190, 20] }, { tag: "motorM@1", hole: [0.6, 0, -2.4], text: "Turns", by: [-330, -60] }], acts: [{ readouts: true }, run(bells(0).replace("sleep_ms(200)", "sleep_ms(340)"), 0.1), { wait: 2.4, unlabel: true }, then(2.5, "Dot: a strike. Colour: the hub beeps")] },
    { s: 9.8, text: "Now it reads a tune: c4 B3 A1 G6 …", acts: [run(bells(1).replace("COUNT = 180", "COUNT = 165"), 0), then(2.3, "G6: strike bar G, and let it last 6 counts"), then(5.9, "It is the carol “Joy to the World”")] },
  ], at(1.17, [7.6, 1, 0]), 2.64),
  robot("dancer", [
    { s: 2.5, text: "This dancer stands on its head", label: { tag: "gear@4", hole: [0, 0, 0.5], text: "Head", by: [-250, 10] }, acts: [run(dance(1).replace(/    for round[^]*split\(\)\n/, "    await sway()\n    await sway()\n    legs(0, 0)\n").replace(/ {4}light_matrix.*\n/, "").replace("BEAT = 500", "BEAT = 560"), 0.1)] },
    { s: 3.7, text: "One motor for each leg", label: [{ tag: "motorM@6", hole: [-4, 1.1, 0.1], text: "Left motor", by: [-230, 40] }, { tag: "motorM@6#1", hole: [-4, -0.2, 0.1], text: "Right motor", by: [225, 20] }], acts: [run(dance(0), 0), { wait: 2.3, unlabel: true }] },
    { s: 4.4, text: "Now it dances, and the hub counts to eight", acts: [run(dance(1).replace(/    for round[^]*split\(\)\n/, "    for move in (sway, split, kick_left, kick_right):\n        await move()\n"), 0), then(2.2, "One beep, one new pose")] },
    { s: 4.9, text: "A third motor turns it: a headspin", acts: [run(dance(3).replace(/DANCE = .*/, "DANCE = [headspin]").replace("angle, 300", "angle, 240"), 0), then(2.5, "Never more than half a turn from the front")] },
  ], at(1.05, [0, 0, 0]), 7),
  robot("bull", [
    { s: 3.9, text: "One motor turns the bull, one tips it", label: [{ tag: "motorM@4", hole: [-5, 0, -1.5], text: "Tips", by: [-150, -60] }, { tag: "motorM@1", hole: [-4, 0.5, 0], text: "Turns", by: [-210, 20] }], acts: [run(PROJECTS.find(p => p.id === "bull")!.programs[0].code, 0.3), { wait: 2.2, unlabel: true }, then(2.2, "The loose rider stays on")] },
    { s: 7.35, text: "Faster now, and chance picks each move", acts: [again, { readouts: true }, run(bucks(5, 73), 0.2), then(3.2, "The rider falls. The button stops the bull"), then(5.45, "The hub shows the time")] },
    { s: 5.2, text: "Now as wild as it goes", acts: [again, run(bucks(10, 43), 0.1), then(2.55, "This time the rider falls sooner")] },
  ], at(0.98, [0.6, -1.5, 0]), 7.8, w => {
    // the hub's own time as soon as it shows one: its clock starts a moment before the bull moves
    const { began, presses, moved } = w.saddle ?? { began: null, presses: [], moved: 0 };
    return [{ k: "Ride", v: `${w.hub.matrix || (began === null ? 0 : (presses[0] ?? moved) - began).toFixed(1)} s`, c: "ink" }];
  }),
  robot("frog", [
    { s: 1.5, text: "One motor and two gears open both jaws", acts: [run(`from hub import port, light_matrix
import color, color_sensor, motor, runloop
def there():
    return color_sensor.color(port.A) != -1
def gone():
    return not there()
async def main():
    eaten = 0
    light_matrix.write("0")
    for n in range(2):
        await motor.run_to_absolute_position(port.E, -35, 200)
        await runloop.until(there)
        await motor.run_to_absolute_position(port.E, 0, 800)
        await runloop.sleep_ms(300)
        if color_sensor.color(port.A) == color.GREEN:
            eaten = eaten + 1
            light_matrix.write(str(eaten))
        else:
            await motor.run_to_absolute_position(port.E, -35, 800)
        await runloop.until(gone)
    await motor.run_to_absolute_position(port.E, 0, 200)
runloop.run(main())
`, 0.2)] },
    { s: 2.3, text: "A green fly comes. Snap, and the frog eats it" },
    { s: 2.5, text: "It doesn't like the red one, and lets it go" },
  ], at(1.4, [0, 0.6, 0]), 5.1),
  robot("woodpecker", [
    { s: 2.5, text: "The cam pushes the bird back, and it falls forward again", label: { tag: "beam@4#1", hole: [3, 0, 0.5], text: "Cam", by: [330, -40] }, acts: [run(`from hub import port, light_matrix
import color, color_sensor, motor, runloop
def touching():
    return color_sensor.color(port.A) == color.YELLOW
def away():
    return not touching()
async def main():
    light_matrix.write("0")
    motor.run(port.E, 200)
    for peck in range(1, 8):
        await runloop.until(away)
        await runloop.until(touching)
        light_matrix.write(str(peck))
        if peck == 2:
            motor.run(port.E, 420)
    motor.stop(port.E)
runloop.run(main())
`, 0.2)] },
    { s: 2.8, text: "The sensor sees the yellow beak, and the hub counts", label: { tag: "colour@3", hole: [0, 0.8, 1], text: "Sensor", by: [-230, -30] } },
  ], at(1.55, [0, 1.2, 0]), 3.0),
  robot("situp", [
    { s: 1.75, text: "One turn of the motor is one sit-up", label: { tag: "beam@5", hole: [0, 0, 0.5], text: "Goes round", by: [235, 22] }, acts: [run(`from hub import port, light_matrix
import motor, orientation, runloop
light_matrix.set_orientation(orientation.LEFT)
async def main():
    for n in range(1, 4):
        await motor.run_for_degrees(port.A, 360, 260 if n < 2 else 400)
        light_matrix.write(str(n))
runloop.run(main())
`, 0.2)] },
    { s: 3.95, text: "The hub counts the sit-ups" },
  ], at(1.4, [-1.2, -0.5, 0], { el: 15, az: 6 }), 2.5),
  robot("rover", [{ s: 6.6, text: "Sees the box in time, and turns away", acts: [run(1, 0.2)] }], at(0.74, [6, 0, 1], { still: true }), 1.2),
  robot("linefollower", [{ s: 7.6, text: "Follows the line with one colour sensor", acts: [run(2, 0.2)] }], at(0.62, [6, 0, 0])),
  robot("grabber", [{ s: 7, text: "Fetches a ball with two curved claws", acts: [run(0, 0.2)] }], at(1.15, [4, 0.5, 0], { still: true, az: -30, el: 10 }), 2.6),
  robot("barrier", [
    { s: 3.2, text: "A red card: the turnstile lets one person in", label: { tag: "beam@4#1", hole: [5, 0, 0.5], text: "Turnstile, at half speed", by: [15, -235] }, acts: [run(1, 0), rate(0.5, 0.75), rate(2, 2.55)] },
    { s: 3.6, text: "A green card: the barrier opens for a lorry", acts: [rate(1), then(2.4, "Then it shuts again")] },
  ], at(1.5, [0, 1.6, 0]), 3.95),
  robot("sorterbot", [
    { s: 8.2, text: "The sensor looks at the colour of a brick", acts: [run(1, 0.2), rate(0.5, 2), then(2, "Blue goes left · half speed"), rate(1, 3.4), then(3.4, "Then it looks at the next one"), rate(0.5, 5.9), then(5.9, "White goes right · half speed")] },
  ], at(1.6, [0, 3, 0]), 7.4),
  robot("walker", [{ s: 9, text: "Walks on four legs, with only two motors", acts: [run(0, 0.2)] }], at(0.75, [9, 0, 0], { still: true })),
  robot("seaturtle", [
    { s: 4.3, text: "A crank carries two flippers · half speed", acts: [rate(0.5), run("import motor_pair, runloop\nfrom hub import port\nmotor_pair.pair(motor_pair.PAIR_1, port.A, port.B)\nrunloop.run(motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=200))", 0.3), { wait: 1.4, label: { tag: "beam@7#0", hole: [6, 0, 0.5], text: "Crank", by: [-150, -130] } }, { wait: 3.8, unlabel: true }] },
    { s: 2.7, text: "It pushes, and lies down on its belly again", acts: [again, rate(1), { look: { zoom: 0.8, hole: [9, 1, 0], still: true, az: -22, el: -10, over: 0 } }, run(0, 0)] },
    { s: 4.1, text: "Up the beach to the grass · 5 × as fast", acts: [again, rate(5), { readouts: true, look: BEACH }, run(PROJECTS.find(p => p.id === "seaturtle")!.programs[3].code.replace("1500", "3000").replace("360, SPEED, -", "720, SPEED, -"), 0), then(1.7, "It sees green and turns round · 5 × as fast")] },
    { s: 2.3, text: "Left forwards, right backwards: it turns", acts: [rate(1)] },
    { s: 2.7, text: "Turning round · 3 × as fast", acts: [rate(3)] },
    { s: 2.7, text: "Back to the sea · 3 × as fast", acts: [] },
  ], at(1.05, [1, 1.5, 0], { still: true, az: -20, el: -10, over: 0 }), 2.9, w => { const p = PROJECTS.find(p => p.id === "seaturtle")!, under = w.colour("C").colour; return [{ k: "Under its head", v: under === 6 ? "grass" : under === 3 ? "sea" : "sand", c: "in" }, { k: "Turned", v: p.readouts!(w)[1].value, c: "out" }]; }, " and a beach"),
  robot("lift", [
    { s: 4, text: "A crank goes round, and a rod lifts the cabin", label: { tag: "beam@3#0", hole: [6, 0, 0.5], text: "Crank", by: [190, 60] }, acts: [run("import motor, runloop\nfrom hub import port\nrunloop.run(motor.run_for_degrees(port.A, 360, 100))", 0.1), { wait: 2, unlabel: true }] },
    { s: 2.4, text: "Somebody calls from floor 2, and the cabin comes", label: { tag: "force@8", hole: [2.6, 0, 0], text: "Button for floor 2", by: [210, -30] }, acts: [again, { readouts: true }, run(PROJECTS.find(p => p.id === "lift")!.programs[1].code, 0), { wait: 0.25, call: 1 }, { wait: 2.1, unlabel: true }] },
    { s: 1.8, text: "Three people call: floor 3, floor 1, floor 2", acts: [again, run(PROJECTS.find(p => p.id === "lift")!.programs[3].code.replace("CALLS = 5", "CALLS = 3").replace("SPEED = 150", "SPEED = 60"), 0), { wait: 0.3, call: 2 }, { wait: 0.75, call: 0 }, { wait: 1.05, call: 1 }] },
    { s: 2, text: "Floor 2 is on its way up, so it stops there first", acts: [] },
    { s: 5.8, text: "Then floor 3, and then down to floor 1", acts: [] },
  ], at(1.02, [0, -1.2, 0]), 1.5, w => PROJECTS.find(p => p.id === "lift")!.readouts!(w).slice(1).map((r, k) => ({ k: r.label === "Floor" ? "Cabin" : r.label, v: r.value === "between" ? "between floors" : r.value === "none" ? "nobody" : `floor ${r.value}`, c: k ? "in" : "out" }))),
  robot("sleddog", [
    { s: 4, text: "One motor moves the four legs and pulls the sled", label: { tag: "motorL@2", text: "Motor", by: [-20, -225] }, acts: [{ readouts: true }, run(0, 0.1), { wait: 2.8, unlabel: true }] },
    { s: 4, text: "Two parcels of 200 g: the feet begin to slip", acts: [again, { load: 2 }, run(0, 0.1)] },
    { s: 3.4, text: "Three parcels: the feet slip nearly all the time", acts: [again, { load: 3, look: SLED(1) }, run(3, 0.1)] },
    { s: 3, text: "Its eyes measure that it hardly moves: it gives up", label: { tag: "distance@9", text: "Distance sensor", by: [70, 120] }, acts: [{ look: at(1.05, [0.5, 2, 0], { still: true, az: 0, el: 14, over: 2.8 }) }] },
  ], SLED(1), 7, w => [{ k: "Parcels", v: `${w.loaded * 200} g`, c: "in" }, { k: "Walked", v: PROJECTS.find(p => p.id === "sleddog")!.readouts!(w)[0].value, c: "out" }], " and three parcels"),
  robot("skier", [
    { s: 3.5, text: "One motor moves both poles, and they push", label: { tag: "motorL@4", text: "Motor", by: [190, 60] }, acts: [{ readouts: true }, rate(1), run(PROJECTS.find(p => p.id === "skier")!.programs[2].code.replaceAll("300", "500").replace("1000", "200"), 0), { wait: 2.6, unlabel: true }] },
    { s: 2.5, text: "It feels the slope: poles up · quarter speed", label: { tag: "beam@6#1", hole: [13, 0, 0.5], text: "Pole", by: [-150, -90] }, acts: [rate(0.25)] },
    { s: 2.7, text: "It glides by itself · quarter speed", acts: [{ look: HILL(0.62, 1.2, 46) }] },
    { s: 2.9, text: "The ground is level again, so it pushes on", acts: [rate(1), { look: { ...HILL(0.66, 0.9, 74), az: 14 } }] },
    { s: 3, text: "It passes the red flags: that is the finish", acts: [] },
  ], SKI(0.92), 6.8, w => { const e = w.bodyMatrix(w.mech.root).elements; return [{ k: "Leans", v: `${Math.round((Math.acos(Math.min(1, e[5])) * 180) / Math.PI)}°`, c: "in" }, { k: "Skied", v: PROJECTS.find(p => p.id === "skier")!.readouts!(w)[0].value, c: "out" }]; }, " and a ramp"),
  robot("puppy", [
    { s: 2.9, text: "One motor moves the tail and both ears", label: { tag: "motorL@5", hole: [-4, 0, 0], text: "Motor", by: [-190, 120] }, acts: [{ readouts: ["Tail"] }, run(0, 0), { wait: 2.5, unlabel: true }] },
    { s: 3.2, text: "Green card: it wags its tail", label: { tag: "colour@6", hole: [0, 0, 0], text: "Colour sensor", by: [-60, 130] }, acts: [again, { readouts: true, look: PUP(0.92, [1, 0, 0], 0.7) }, run(1, 0)] },
    { s: 3.3, text: "Blue card: it turns round once", acts: [] },
    { s: 2.1, text: "Red card: it rolls back", acts: [] },
    { s: 3.8, text: "It can walk and wag at the same time", acts: [again, { readouts: ["Tail"], look: PUP(0.76, [23, -1, 0], 0) }, run(PROJECTS.find(p => p.id === "puppy")!.programs[2].code.replace("until(red_card)", "sleep_ms(3600)").replace("150", "200"), 0)] },
  ], at(0.98, [2, 0, 0], { el: 50 }), 3.8, w => [{ k: "Card", v: w.card()?.name.toLowerCase() ?? "none", c: "in" }, { k: "Tail", v: `${Math.round(w.hub.angles().C ?? 0)}°`, c: "out" }], " and 3 cards"),
  robot("rabbit", [
    { s: 4.4, text: "Its long leg throws the back up · half speed", label: { tag: "bent@4#0", hole: [3, 0, 0.5], text: "Long leg", by: [-170, -120] }, acts: [{ readouts: true }, rate(0.5), run("import motor_pair, runloop\nfrom hub import port\nmotor_pair.pair(motor_pair.PAIR_1, port.A, port.B)\nrunloop.run(motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=200))", 0.2), { wait: 2.1, unlabel: true }] },
    { s: 7, text: "No wheels: it crouches slowly and leaps fast", acts: [again, rate(1), { look: HOP(0.86, [19, 0, 0], 0) }, run(PROJECTS.find(p => p.id === "rabbit")!.programs[1].code.replace("(500)", "(350)"), 0), rate(0.25, 4.1), then(4.1, "The same leap · quarter speed")] },
    { s: 2.7, text: "It hops up to a hedge", acts: [again, rate(1), { readouts: false, look: { zoom: 0.6, hole: [44, 7, 12], still: true, az: -30, el: 32, over: 0 } }, run(PROJECTS.find(p => p.id === "rabbit")!.programs[2].code.replaceAll("(300)", "(50)").replace("< 250", "< 420").replace("range(2)", "range(1)"), 0)] },
    { s: 4.4, text: "Its eyes see it: now only the left foot turns", acts: [{ look: { zoom: 0.75, hole: [56, 0, 12], still: true, az: -30, el: 32, over: 0.7 } }] },
  ], HOP(1.05, [8, 0, 0], 0), 1.85, w => { const p = PROJECTS.find(p => p.id === "rabbit")!, r = p.readouts!(w); return [{ k: "Feet", v: `${Math.round(w.hub.angles().B ?? 0)}°`, c: "in" }, { k: "Nose", v: r[1].value, c: "out" }]; }, " and a shoe box"),
  robot("hopper", [
    { s: 5, text: "Short legs take short steps", acts: legs("Short legs take short steps") },
    { s: 2.9, show: "robot:hopper+1", text: "Long legs take long steps", acts: legs("Long legs take long steps") },
    { s: 4, show: "robot:hopper+2", text: "One-sided legs push once in a turn", acts: legs("One-sided legs push once in a turn") },
    { s: 4, show: "robot:hopper+3", text: "Feet roll over the floor", acts: [...legs("Feet roll over the floor"), then(2.1, "The long legs win: one metre in 4.4 seconds")] },
    { s: 3.1, show: "robot:hopper+2", text: "One-sided legs, too fast: it falls over · 2× speed", acts: [{ look: RACE }, { readouts: false }, rate(2), run(PROJECTS.find(p => p.id === "hopper")!.programs[0].code.replace("300", "900"), 0)] },
  ], NEAR, 15.6, w => {
    const list = PROJECTS.find(p => p.id === "hopper")!.shapes!.list, now = Math.max(0, list.findIndex(s => s.project === w.project)), t = w.track?.time;
    if (t != null) raced[now] = `${t.toFixed(1)} s`;
    return list.map((s, k) => ({ k: s.name, v: raced[k] ?? (k === now ? "…" : ""), c: k === now ? "in" : "out" }));
  }),
  robot("arm", [{ s: 8.6, text: "Picks up a block, turns and puts it down", acts: [run(2, 0.2)] }], at(1.05, [2, 0, 2]), 4.3),

  // --- mechanisms, in the order of the course ---
  mech("joint", [
    { s: 5, text: "One pin: this beam swings freely", label: { tag: "hinged", text: "One pin" }, acts: [steady(360, 9.6, 0.2)] },
    { s: 5, text: "Two pins: this one is locked to the arm", label: { tag: "locked", text: "Two pins", by: [120, -80] } },
  ], { look: at(1.05, [0, 2.2, 0]) }),
  mech("bearing", [
    { s: 4.5, text: "Cross hole: the arm turns with the axle", label: { tag: "stopR", hole: [0, 0, 0.6], text: "Cross hole", by: [90, 110] }, acts: [steady(720, 8.6, 0.2)] },
    { s: 4.5, text: "Round hole: the short beam stays hanging", label: { tag: "loose", hole: [0, 0, 0.5], text: "Round hole", by: [-60, -170] } },
  ], { look: at(1.3, [1, 0, 0]) }),
  mech("lever", [
    { s: 3.6, text: "Push the long side down, and the load comes up", acts: [turn(49, 3, 0.2)] },
    { s: 3.2, text: "Half the distance, twice the force", acts: [turn(0, 2.6, 0.4)] },
  ], { reads: ["Long side down", "Load up"], look: at(1.3, [0, 0.5, 0]), poster: 3.2 }),
  mech("balance", [
    { s: 8.2, text: "A light weight further out holds up a heavy one", label: [{ tag: "yoke", text: "Pivot", by: [-60, -150] }, { tag: "slider", text: "Light", by: [150, -110] }, { tag: "load", text: "Heavy", by: [-190, 20] }],
      acts: [turn(50, 2, 1.7), then(1.7, "Move the light one out, and its side sinks"), turn(-50, 2.8, 4.5), then(4.5, "Move it in, and the heavy side sinks")] },
  ], { look: frame(1.5, [4, -2.3, 0]), poster: 4 }),
  mech("catapult", [
    { s: 2.5, text: "A fast swing throws the ball · half speed", acts: [rate(0.5), run(0, 0.6)] },
    { s: 2.6, text: "After a slow swing, it stays in its cup", acts: [again, rate(1), run(2, 0.4)] },
  ], { look: at(0.75, [-9, 4.5, 0], { still: true }), poster: 1.4 }),
  mech("wheel", [{ s: 5.6, text: "One turn rolls it 176 mm", acts: [turn(360, 5, 0.2)] }], { reads: ["Wheel turns", "Rolled"], look: at(0.85, [10, 0, 0]), poster: 5.3 }),
  mech("wheels", [{ s: 6, text: "One turn each: the bigger wheel goes further", acts: [turn(-360, 5.2, 0.3), turn(360, 5.2, 0.3, "B")] }], { reads: ["Big wheel rolled", "Small wheel rolled"], look: at(0.8, [8, 0, 0]), poster: 5.6 }),
  mech("diff", [{ s: 10.4, text: "Both wheels forwards: straight on", acts: [{ lines: 1, under: true }, run(1, 0.3), rate(0.5, 1.4), then(1.4, "Opposite ways: it turns on the spot · half speed"), rate(1, 3), then(3, "Four sides and four turns make a square")] }],
    { look: at(0.5, [9, -8, 2]), poster: 10 }),
  mech("belt", [
    { s: 4, text: "The belt takes the turn to the far pulley", acts: [turn(720, 7.4, 0.2)] },
    { s: 4, text: "Same speed, same way round" },
  ], { look: frame(1.8, [5, -1, 0]) }),
  mech("xbelt", [
    { s: 4, text: "Cross the belt", acts: [turn(720, 7.4, 0.2)] },
    { s: 4, text: "…and the far pulley turns the other way" },
  ], { look: frame(1.8, [4.5, -1, 0]) }),
  mech("gear", [
    { s: 4.5, text: "Three turns of the small gear", acts: [turn(1080, 8.4, 0.2)] },
    { s: 4.5, text: "One turn of the big gear: slower and stronger" },
  ], { reads: ["Motor A", "36-tooth gear"], look: frame(2, [5, -0.6, 0]) }),
  mech("gearup", [
    { s: 4, text: "One turn of the big gear", acts: [turn(360, 7.4, 0.2)] },
    { s: 4, text: "Three turns of the small gear: faster and weaker" },
  ], { reads: ["Motor A", "12-tooth gear"], look: frame(2, [4.5, -0.6, 0]) }),
  mech("idler", [
    { s: 4, text: "The first and last gear turn the same way", acts: [turn(720, 7.4, 0.2)] },
    { s: 4, text: "The one in the middle turns the other way" },
  ], { look: frame(1.75, [5.8, -1, 0]) }),
  mech("ladder", [
    { s: 5, text: "One motor turns four gears", acts: [turn(1800, 9.4, 0.2)] },
    { s: 5, text: "The more teeth, the slower the gear" },
  ], { look: frame(1.7, [7, -1, 0]) }),
  mech("gear2", [
    { s: 5, text: "Three times slower, and three times again", acts: [turn(3240, 9.4, 0.2)] },
    { s: 5, text: "Nine motor turns make one turn at the end" },
  ], { reads: ["Motor A", "Middle axle", "Output"], look: frame(1.5, [6.6, -0.6, 0]) }),
  mech("odometer", [
    { s: 10.6, text: "Each dial turns three times slower than the one before", label: ["Motor", "Dial 1", "Dial 2", "Dial 3"].map((text, i): Label => ({ tag: `p${i}`, text, by: [[-90, 130], [-60, 170], [40, 170], [110, 130]][i] as [number, number] })),
      acts: [turn(9720, 9.6, 0.2), then(5.2, "27 motor turns move the last dial round once")] },
  ], { reads: ["Motor", "Dial 1", "Dial 2", "Dial 3"], look: at(1.35, [0.5, 1, 0]), poster: 10.2 }),
  mech("clock", [
    { s: 11, text: "One motor, two hands", label: [{ tag: "minute", hole: [8, 0, 0.6], text: "Long hand", by: [150, 10] }, { tag: "hour", hole: [6, 0, 0.6], text: "Short hand", by: [150, 60] }],
      acts: [turn(4320, 9.4, 1.3), { wait: 1.3, unlabel: true }, then(2.4, "The long hand goes about twelve times as fast")] },
  ], { reads: ["Long hand", "Short hand"], look: at(1.3, [0, 0.6, 0]), poster: 0.9 }),
  mech("clutch", [
    { s: 7, text: "The belt turns the arm, until it hits a stop", label: { tag: "stop", text: "Stop", by: [60, 140] }, acts: [steady(540, 5.4, 1), then(2.1, "Then the belt slips, and the motor can go on")] },
  ], { reads: ["Motor A", "Arm"], look: frame(1.8, [6.3, -1, 0]) }),
  mech("bevel", [
    { s: 3.4, text: "Two gears meet at a corner: 12 teeth drive 20", label: [{ tag: "frame", hole: [1.5, 0.1, 1.3], text: "12 teeth", by: [-190, 130] }, { tag: "out", text: "20 teeth", by: [260, 60] }], acts: [steady(1620, 10.7, 0.1)] },
    { s: 3.3, text: "The turning goes round the corner", acts: [{ look: frame(2.1, [5.6, 0, 2], { az: -14, el: 36, over: 1 }) }, { wait: 0.6, label: [{ tag: "inPtr", text: "Goes in", by: [-150, 60] }, { tag: "outPtr", hole: [0, 0, 0.6], text: "Comes out", by: [130, 90] }] }] },
    { s: 4.2, text: "It comes out slower", acts: [{ look: frame(2.3, [6.6, 0, 2], { az: 35, el: -14, over: 1 }) }, { wait: 0.6, label: [{ tag: "inPtr", text: "Goes in", by: [-120, 100] }, { tag: "outPtr", text: "Comes out", by: [130, 90] }] }] },
  ], { reads: ["Motor A", "Output"], look: frame(3.1, [3, -0.6, 2], { az: -62, el: 5 }), poster: 1.6 }),
  mech("drill", [{ s: 7, text: "One turn of the handle, three turns of the bit", acts: [turn(360, 6.4, 0.2)] }], { reads: ["Handle", "Bit"], look: frame(1.6, [6.5, -0.7, 2]) }),
  mech("turntable", [
    { s: 4.5, text: "A wide ring carries a load far off to one side", label: { tag: "load", text: "Load" }, acts: [turn(1800, 8.4, 0.2)] },
    { s: 4.5, text: "Five motor turns take it round once" },
  ], { look: at(0.95, [0, 1, 0]), poster: 0.5 }),
  mech("differential", [
    { s: 3.7, text: "Like a car going straight: both sides turn together", acts: [run(0, 0.2)] },
    { s: 3.9, text: "One side held still: the other turns twice as fast", acts: [again, run(1, 0.2)] },
  ], { reads: ["Left side", "Right side"], look: at(1.25, [0, 0.8, 0]) }),
  mech("guide", [
    { s: 6.6, text: "The carriage slides up and down its rail", label: [{ tag: "rail", hole: [13, 0, 0.5], text: "Rail", by: [-170, 0] }, { tag: "carriage", text: "Carriage", by: [-200, 30] }],
      acts: [turn(375, 2.9, 0.2), then(3.3, "The rail keeps it straight"), turn(0, 2.9, 3.4)] },
  ], { look: at(1.3, [0, 2.2, 0]) }),
  mech("rack", [
    { s: 3.2, text: "The gear turns", label: { tag: "in", text: "Gear", by: [-120, -130] }, acts: [turn(270, 2.8, 0.2)] },
    { s: 4.8, text: "The toothed bar moves in a straight line", acts: [turn(-270, 4.4, 0.1)] },
  ], { reads: ["Motor A", "Rack"], look: frame(1.7, [7.4, -1, 0]) }),
  mech("slowrack", [
    { s: 7.4, text: "One motor turn moves the rack 13 mm", label: [{ tag: "in", text: "12 teeth", by: [-170, -60] }, { tag: "back", hole: [0, 1.9, 2.4], text: "36 teeth", by: [70, -90] }], acts: [turn(360, 3.2, 0.2), then(3.7, "The big gear makes the rack three times slower"), turn(0, 3.2, 3.8)] },
  ], { reads: ["Motor A", "Rack"], look: at(1.4, [0, 1.8, 0]), poster: 3.4 }),
  mech("twinrack", [
    { s: 7.6, text: "One gear between two racks opens both doors", label: { tag: "in", hole: [0, 0, 0.6], text: "Gear", by: [150, 150] }, acts: [turn(450, 3.4, 0.2), then(3.8, "Both slide the same distance"), turn(0, 3.4, 4)] },
  ], { reads: ["Left door", "Right door"], look: at(1.12, [0.6, 2.6, 0]), poster: 2 }),
  mech("parallel", [
    { s: 3.3, text: "The arm swings up", acts: [turn(-60, 2.9, 0.2)] },
    { s: 4.3, text: "The tray stays level, up or down", acts: [turn(45, 3.8, 0.2)] },
  ], { reads: ["Arm angle", "Tray tilt"], look: at(0.95, [0, 3.2, 0]) }),
  mech("scissor", [
    { s: 3.9, text: "Crossed arms stand up and lift the platform", acts: [turn(20, 0), turn(-20, 3.4, 0.2)] },
    { s: 4.4, text: "It stays level all the way", acts: [turn(20, 2, 0.1), turn(-20, 2, 2.1)] },
  ], { reads: ["Height above axle"], look: at(0.84, [0, 5, 0], { az: -12, el: -10 }), poster: 2.6 }),
  mech("crank", [
    { s: 3.7, text: "The crank goes round and round", label: { tag: "crank", hole: [0, 0, 0.5], text: "Crank", by: [-130, 150] }, acts: [turn(720, 7.2, 0.1)] },
    { s: 3.7, text: "The slider goes back and forth", label: { tag: "slider", hole: [1, 0, 0.6], text: "Slider", by: [40, 150] } },
  ], { look: frame(1.7, [6, -0.5, 0], { az: -9, el: -4 }) }),
  mech("scotch", [
    { s: 3.8, text: "A pin goes round in a slot", label: { tag: "block", hole: [1, 0, 0.6], text: "Pin and block", by: [-200, 10] }, acts: [turn(720, 7.2, 0.1)] },
    { s: 3.6, text: "The slot slides smoothly from side to side", label: { tag: "yoke", hole: [6, 0, 0.6], text: "Slot", by: [120, -70] } },
  ], { look: frame(1.6, [6, -0.5, 0], { az: 8, el: -8 }) }),
  mech("toggle", [
    { s: 7.8, text: "The handle closes the jaw", label: { tag: "jaw", hole: [8, 0, 0.6], text: "Jaw", by: [0, 170] },
      acts: [turn(88, 5.2, 0.2), then(3.1, "Nearly in line, it presses many times harder"), then(6, "Just past the line, it locks"), turn(96, 0.7, 6)] },
  ], { reads: ["Gap", "Force ×"], look: frame(1.55, [6.2, 1.1, 0], { az: -9, el: -5 }), poster: 5 }),
  mech("fourbar", [
    { s: 4, text: "The short bar goes all the way round", label: { tag: "crank", text: "Goes round", by: [-170, -60] }, acts: [turn(720, 7.4, 0.2)] },
    { s: 4, text: "The bar on the right only swings", label: { tag: "rocker", text: "Swings" } },
  ], { look: frame(1.6, [4, 0.8, 0], { az: -9, el: -5 }) }),
  mech("drocker", [
    { s: 4, text: "No bar here is short enough to go round", acts: [turn(180, 3.7, 0.2)] },
    { s: 4.2, text: "So both sides only swing", acts: [turn(-30, 3.9, 0.1)] },
  ], { look: frame(1.5, [7, 1, 0], { az: -9, el: -5 }) }),
  mech("dcrank", [
    { s: 8.4, text: "Both cranks go all the way round", label: CRANKS("Crank 1", "Crank 2"),
      acts: [steady(720, 7.8, 0.4), { wait: 1.2, unlabel: true }, then(4, "One turns evenly, the other speeds up and slows down"), { wait: 3.9, label: CRANKS("Evenly", "Fast and slow") }, { wait: 5.1, unlabel: true }, { wait: 7.9, label: CRANKS("Evenly", "Fast and slow") }] },
  ], { reads: ["Crank 1", "Crank 2"], look: frame(1.6, [7, 0, 1], { az: -12, el: -4 }), poster: 4.3 }),
  mech("pcrank", [
    { s: 4, text: "Two equal cranks, joined by a rod", acts: [turn(720, 7.4, 0.2)] },
    { s: 4, text: "They always point the same way" },
  ], { look: frame(1.55, [6, 0, 0], { az: -9, el: -4 }) }),
  mech("watt", [
    { s: 7.4, text: "Two arms swing on their pins", label: { tag: "bar", hole: [2, 0, 0.6], text: "Middle hole", by: [190, 0] },
      acts: [{ lines: 1, ink: "#FFE100" }, turn(20, 1.6, 0.1), turn(-20, 1.7, 1.8), then(3.5, "The middle hole moves almost straight"), turn(20, 1.8, 3.6), turn(-20, 1.8, 5.5)] },
  ], { reads: ["Middle hole", "Off the line"], look: frame(1.6, [8, 1.4, 0], { az: -12, el: -8 }), poster: 5.2 }),
  mech("cheby", [
    { s: 3.6, text: "Two long arms swing", acts: [turn(13, 1.2, 0.1), turn(-37, 2.1, 1.4)] },
    { s: 3.8, text: "The middle of the bar moves almost straight", acts: [turn(13, 1.8, 0.1), turn(-37, 1.8, 1.9)] },
  ], { look: frame(1.4, [7, 3.6, 0], { az: -12, el: -8 }), poster: 6 }),
  mech("peaucellier", [
    { s: 3.6, text: "Every bar only turns on a pin", acts: [turn(-75, 1.4, 0.1), turn(75, 2, 1.55)] },
    { s: 4, text: "Yet the far pin draws an exactly straight line", acts: [turn(-75, 1.9, 0.05), turn(75, 1.9, 2)] },
  ], { look: frame(1.2, [4.4, -0.2, 0], { az: -10, el: -8 }), poster: 5 }),
  mech("pantograph", [
    { s: 4.2, text: "One pin draws a small circle", acts: [turn(720, 7.9, 0.2)] },
    { s: 4.2, text: "The other copies it, twice as big" },
  ], { look: frame(1.45, [6, 0.8, 0], { az: -9, el: -6 }), poster: 5 }),
  mech("cam", [
    { s: 3.9, text: "The cam turns", label: { tag: "cam", text: "Cam", by: [-120, 60] }, acts: [steady(720, 7.6, 0.1)] },
    { s: 3.9, text: "It lifts the lever once every turn", label: { tag: "lever", text: "Lever", by: [60, -120] } },
  ], { look: frame(1.4, [6, 0.6, 0], { az: -10, el: -6 }) }),
  mech("geneva", [
    { s: 5, text: "The crank turns without a stop", acts: [steady(720, 9.6, 0.2)] },
    { s: 5, text: "The cross moves a quarter turn, then waits" },
  ], { reads: ["Crank", "Cross turned"], look: frame(1.3, [7, 1, 0], { az: -4, el: -8 }), poster: 2.4 }),
  mech("ratchet", [
    { s: 3.8, text: "One way, the wheel turns", acts: [steady(450, 3.6, 0.2)] },
    { s: 2.8, text: "The other way, it locks", label: { tag: "pawl", text: "Pawl" }, acts: [turn(200, 2.4, 0.1)] },
  ], { look: at(1.15, [0, 0, 0], { az: -8 }), poster: 5 }),
  mech("claw", [
    { s: 3.4, text: "The gears close the jaw", acts: [turn(134, 3, 0.2)] },
    { s: 3.6, text: "Three times slower and stronger than the motor", acts: [turn(0, 3, 0.4)] },
  ], { reads: ["Motor A", "Jaw"], look: at(1.35, [0.5, 1, 0]) }),
  mech("linkgrip", [
    { s: 3.6, text: "Two fingers close from both sides", acts: [turn(-56, 3.2, 0.2)] },
    { s: 3.6, text: "They stay parallel all the way", acts: [turn(0, 3.2, 0.3)] },
  ], { look: at(1.1, [0, 2.4, 0], { el: -12 }) }),
  mech("flap", [
    { s: 3.3, text: "Tip the flap right: the ball goes left · half speed", acts: [rate(0.5), run(0, 1)] },
    { s: 3.3, text: "Tip it left: the ball goes right · half speed", acts: [again, run(1, 1)] },
  ], { look: at(1.4, [0, 1, 0]), poster: 1.9 }),
  mech("sorter", [
    { s: 3.2, text: "Tip left: the ball rolls into the left bin · half speed", acts: [rate(0.5), run(0, 1)] },
    { s: 3.2, text: "Tip right: it rolls into the right bin · half speed", acts: [again, run(1, 1)] },
  ], { look: at(1.25, [0, 0, 0]), poster: 1.8 }),
  mech("ackermann", [
    { s: 6.4, text: "One motor steers both front wheels", acts: [turn(-30, 2.3, 0.2), then(2.4, "The wheel on the inside of the bend turns further"), turn(24, 3, 3)] },
  ], { reads: ["Left wheel", "Right wheel"], look: at(1.25, [0, 0, -4], { el: 14, az: -8 }), poster: 2.6 }),
  mech("bogie", [
    { s: 7.6, text: "A bump lifts one wheel", label: [{ tag: "arm", hole: [4.2, 0, 0.6], text: "Bump", by: [-130, 130] }, { tag: "middle", text: "This wheel", by: [150, -170] }],
      acts: [turn(24, 1.7, 0.3), turn(0, 1.6, 2.2), then(3.8, "The other two stay on the ground"), { wait: 3.8, unlabel: true, label: [{ tag: "groundL", text: "Ground", by: [-60, 110] }, { tag: "groundR", text: "Ground", by: [80, 110] }] }, turn(24, 1.7, 3.9), turn(0, 1.6, 5.8)] },
  ], { look: at(1.3, [0.5, 3, 0], { el: -11 }), poster: 2 }),
  mech("lambda", [
    { s: 4.4, text: "The crank goes round", acts: [steady(720, 8.5, 0.2)] },
    { s: 4.4, text: "The foot steps: along the ground, up and back" },
  ], { look: at(1, [0, 0.4, 0], { az: -13 }), poster: 6.5 }),
  mech("arm2", [
    { s: 2.4, text: "Two motors, two joints · double speed", label: [{ tag: "upper", hole: [2, 0, 0.6], text: "Joint 1", by: [160, 40] }, { tag: "fore", hole: [4, 0, 0.6], text: "Joint 2", by: [40, -120] }], acts: [rate(2), run(2, 0.1)] },
    { s: 4.2, text: "Together they move the tip round a square", label: { tag: "tip", text: "Tip" } },
  ], { look: at(0.95, [1, 0.6, 0]), poster: 6.3 }),
]);
