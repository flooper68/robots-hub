import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import { audible } from "../sim/hub";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

// Seen from the front: x to the right, z towards you, the turning motor's rotor at x = 0, z = 0. The bars lie in front of it.
/** How far the head of the hammer is from the point it turns round, and where the middle of the bars is. */
const REACH = 12, ROW = 10;
/** The top of the bars, and the hammer's shaft, which is level when the head touches them. */
const TOP = 3, SHAFT = TOP + 4.5;
/** Where a bar is, in holes from the middle. On a circle of 12 holes 10 degrees are 2.1 holes, so every 10 degrees there is a bar. */
const place = (i: number) => 2 * i - 7;

/** The notes from low to high, each with the length of its bar. The lowest is on the left. */
const NOTES = [
  { name: "C", tone: 262, color: "#e5484d", n: 15 }, { name: "D", tone: 294, color: "#e07a1f", n: 15 }, { name: "E", tone: 330, color: "#c9a30a", n: 13 }, { name: "F", tone: 349, color: "#3a9a4b", n: 13 },
  { name: "G", tone: 392, color: "#1a9bb8", n: 11 }, { name: "A", tone: 440, color: "#3b6fd4", n: 11 }, { name: "B", tone: 494, color: "#7d55c7", n: 9 }, { name: "c", tone: 523, color: "#c74a9c", n: 9 },
];
const FLAT: V3 = orient([1, 0, 0], [0, 0, 1]), ALONG: V3 = orient([0, 0, 1], [1, 0, 0]);


/** What every goal asks for. */
const RULES = "At every strike the hub beeps once, at the same moment. Each bar has a note of its own: the further right, the higher.";
/** The tune of the second program: the letter of each note, and how long it lasts. */
export const CAROL = "c4 B3 A1 G6 F2 E4 D4 C6 G2 A6 A2 B6 B2 c8";
const listen = (tune: string) => tune.split(" ").map(w => ({ bar: NOTES.findIndex(n => n.name === w[0]), long: +w.slice(1) }));

const times = (n: number) => `${n} time${n === 1 ? "" : "s"}`;

/** The strikes, each with the beep that goes with it: or what is wrong with them. */
const strikes = (w: World) => {
  const knocks = w.drums!.knocks, heard = w.hub.played.filter(audible), name = (i: number) => NOTES[i].name;
  if (!knocks.length) return "The hammer hasn't struck a bar.";
  if (heard.length > knocks.length) return `The hub beeped ${heard.length} times, and the hammer met a bar only ${times(knocks.length)}. Does it point at every bar, and is it lifted high enough each time?`;
  if (heard.length < knocks.length) return `The hammer struck a bar ${times(knocks.length)}, and the hub beeped ${times(heard.length)}.`;
  const tones: (number | undefined)[] = NOTES.map(() => undefined);
  for (const [i, k] of knocks.entries()) {
    const b = heard[i], before = tones[k.drum];
    if (Math.abs(b.t - k.t) > 0.25) return `Beep ${i + 1} came ${Math.abs(b.t - k.t).toFixed(1)} s ${b.t > k.t ? "after" : "before"} its strike. They belong together.`;
    if (before !== undefined && before !== b.freq) return `Bar ${name(k.drum)} had ${before} hertz at first, and ${b.freq} at strike ${i + 1}. A bar keeps its note.`;
    tones[k.drum] = b.freq;
  }
  const used = tones.flatMap((t, i) => (t === undefined ? [] : [{ t, i }])), odd = used.findIndex((u, k) => k > 0 && u.t <= used[k - 1].t);
  if (odd > 0) return `Bar ${name(used[odd].i)} is further right than bar ${name(used[odd - 1].i)}, but it doesn't sound higher.`;
  return knocks.map((k, i) => ({ bar: k.drum, t: heard[i].t }));
};
/** Has it played these notes and no others, in this order? With `beat` each as long as it should be, next to the others. */
const played = (w: World, want: { bar: number; long: number }[], beat = false) => {
  const got = strikes(w);
  if (typeof got === "string") return got;
  const wrong = want.findIndex((n, i) => got[i] && got[i].bar !== n.bar);
  if (wrong >= 0) return `Strike ${wrong + 1} was on bar ${NOTES[got[wrong].bar].name}. It should be ${NOTES[want[wrong].bar].name}.`;
  if (got.length !== want.length) return `The hammer struck ${times(got.length)}. The tune has ${want.length} notes.`;
  if (!beat) return undefined;
  const gaps = got.slice(1).map((n, i) => n.t - got[i].t), one = (got[got.length - 1].t - got[0].t) / want.slice(0, -1).reduce((sum, n) => sum + n.long, 0);
  const odd = gaps.findIndex((g, i) => Math.abs(g - want[i].long * one) > one * 0.45);
  return odd < 0 ? undefined : `Note ${odd + 1}, ${NOTES[want[odd].bar].name}, was too ${gaps[odd] > want[odd].long * one ? "long" : "short"}: ${(gaps[odd] / one).toFixed(1)} counts. It should last ${want[odd].long}.`;
};
export const scale = (w: World) => played(w, NOTES.map((_, bar) => ({ bar, long: 1 })));
export const carol = (w: World) => played(w, listen(CAROL), true);
/** The bars that never sound wrong next to each other: without F and B no two are only half a tone apart. */
const NICE = "CDEGAc", LEAST = 12;
export const madeUp = (w: World) => {
  const got = strikes(w);
  if (typeof got === "string") return got;
  const names = got.map(n => NOTES[n.bar].name), odd = names.findIndex(n => !NICE.includes(n));
  if (odd >= 0) return `Strike ${odd + 1} was on bar ${names[odd]}. Leave out F and B.`;
  if (names.length < LEAST) return `The tune has ${names.length} notes. It needs ${LEAST} or more.`;
  if (names[0] !== "C") return `The tune begins on ${names[0]}. It should begin on C, the first bar.`;
  if (names[names.length - 1] !== "C") return `The tune ends on ${names[names.length - 1]}. It should end on C, the first bar.`;
  return new Set(names).size < 2 ? "The tune uses only bar C. Use two bars or more." : undefined;
};

const PRE = (more = "") => `from hub import light_matrix, port, sound
import motor, ${more}runloop${more ? "" : ", time"}

TURN, STRIKE = port.A, port.C
BARS = "CDEFGABc"                      # from left to right
TONES = [${NOTES.map(n => n.tone).join(", ")}]     # hertz
UP, DOWN = 12, 0                       # the hammer, in degrees

def go(which, angle):
    return motor.run_to_absolute_position(which, angle, 1000,
        acceleration=10000, deceleration=10000)

`;
const PLAY = `async def until(due):
    while time.ticks_diff(due, time.ticks_ms()) > 0:
        await runloop.sleep_ms(1)

async def play(tune):
    await go(STRIKE, UP)
    due = time.ticks_ms() + 500
    for note in tune.split():
        name, ms = note[0], int(note[1:]) * COUNT
        if name in BARS:
            bar = BARS.index(name)
            await go(TURN, 35 - 10 * bar)          # get there early ...
            await until(due)                       # ... and wait
            await go(STRIKE, DOWN)
            sound.beep(TONES[bar], ms - 50)
            light_matrix.write(name)
            go(STRIKE, UP)
        due = due + ms
    await until(due + 100)                         # let the last note end

`;

export const xylophone = robot({
  id: "xylophone", name: "Xylophone player", time: "about 30 min", level: "Beginner+",
  blurb: "One motor turns the hammer to a bar, the other one strikes, and the hub beeps the note. Write a tune as a line of letters, and it plays it.",
  build: b => {
    b.step("Turning motor", "It lies on a big plate with its rotor up, and will turn the hammer from bar to bar.",
      ["Lay the base plate 11×19 on the table with a short side towards you. That side is the front. Left and right in these steps are yours, as you look at it from there.",
        "Turn the rotor of a medium motor until its two small marks are in line: one is on the edge of the rotor, the other on the end of the motor next to it. That is the motor's zero.",
        "The bottom of the motor has three holes round the place where the rotor is, and one at the cable end. Push a black pin into each of the three.",
        "Hold the motor with its rotor up and its cable end pointing away from you. Press it onto the plate at the middle of the back edge, so that the cable end sticks out 2 holes past it."],
      { check: "On each side of the motor the plate is free, 4 holes wide." });
    b.add("frame", [0, 0.5, 4], { rot: ALONG, args: { l: 19, w: 11 } }, "plate");
    for (const [x, z] of [[-1, 0], [1, 0], [0, 1]]) b.pin([x, 1, z], "y");
    b.add("motorM", [0, 4, 0], { rot: ALONG, args: { port: "A" } }, "turner");

    b.step("Hub", "The hub lies beside the plate, to the right of the motor.",
      ["The long right side of the plate has 9 holes. Push a black pin into the 1st, the 3rd and the 4th from the back.",
        "Lay the hub flat on the table, light matrix up, the end with the USB socket pointing away from you. Its left side has four holes in the bottom row. Press the 2nd, the 3rd and the 4th of them, counted from the back, onto the pins."],
      { check: "The back of the hub is level with the cable end of the motor. Ports A, C and E look at the motor.", tip: "<b>The loudspeaker is in the hub.</b> Real xylophone bars ring when you hit them. Beams only click, so the hub will beep the notes." });
    for (const z of [-4, 0, 2]) b.pin([5.5, 0.5, z], "x");
    b.add("hub", [9, 2, -2], { rot: orient([0, 0, -1], [0, 1, 0]) }, "hub");

    b.step("Rails", "Two beams from left to right will carry the bars.",
      ["Push the short ends of 4 long pins into the plate from above, up to the ring: into the two front corner holes, and into the 4th hole from the front on the left and on the right edge, counting the corner as the first.",
        "Press a black Beam 15 onto the two front pins, with the 3rd hole from each of its ends.",
        "Press another black Beam 15 onto the other two pins in the same way."],
      { check: "Both beams stick out 2 holes on each side of the plate, and all 4 pins stick out of their tops." });
    for (const z of [ROW + 3, ROW - 3]) {
      for (const x of [-5, 5]) b.add("longPin", [x, 1.5, z], { rot: orient([1, 0, 0], [0, 0, -1]) });
      b.beam(15, [-7, 1.5, z], FLAT, C.black, z > ROW ? "railF" : "railB");
    }
    const bars = (from: number, to: number) => {
      for (let i = from; i < to; i++) {
        const { n } = NOTES[i], x = place(i);
        if (Math.abs(x) !== 5) for (const z of [ROW + 3, ROW - 3]) b.pin([x, 2, z], "y");
        b.beam(n, [x, 2.5, ROW - (n - 1) / 2], ALONG, undefined, `bar${i + 1}`);
      }
    };
    b.step("Long bars", "Four bars for the low notes, on the left.",
      ["Count the holes of each rail from the left. From above, push a black pin into the 1st, the 5th and the 7th. A long pin is already in the 3rd.",
        "Press a black Beam 15 across the two rails, onto the first pin of each, with the 5th hole from each of its ends. Press another one onto the long pins next to it.",
        "Press an azure Beam 13 onto the next two pins, with the 4th hole from each of its ends, and another one onto the last two."],
      { check: "Between two bars there is always a gap one hole wide.", tip: "<b>Long bars sound low</b> on a real xylophone, and short ones high. That is why its bars get shorter from one side to the other." });
    bars(0, 4);
    b.step("Short bars", "Four more for the high notes, on the right.",
      ["From above, push a black pin into the 9th, the 11th and the 15th hole of each rail, counted from the left. A long pin is already in the 13th.",
        "Press two magenta Beams 11 across the rails next to the azure ones, with the 3rd hole from each of their ends.",
        "Press two black Beams 9 onto the last four pins, with the 2nd hole from each of their ends."],
      { check: "Eight bars lie side by side, from the longest on the left to the shortest on the right. Their names are C, D, E, F, G, A, B, and c: the next C, higher than the first." });
    bars(4, 8);

    b.step("Striking motor", "It rides on the turning motor and will lift the hammer.",
      ["Push 2 black pins into each of two azure Beams 7: into the 2nd and the 4th hole from one end.",
        "Check that the marks on the turning motor are in line. Push a black pin into the front and the back hole of its rotor.",
        "Press the beams onto these two pins by the end hole that is further from their own pins, which point up. Both beams lie straight to the left.",
        "Turn the rotor of the other medium motor until its two marks are in line.",
        "Lay this motor on its side on the two beams, its rotor facing right and its cable end pointing away from you. The side that faces down has four holes in a square near the rotor. Press them onto the four pins, and hold the beams from below with your other hand."],
      { check: "Turn the upper motor a little to each side by hand: the two beams and the lower rotor go with it. Then put it back until the lower marks are in line. Look for them from the front, under the beams." });
    for (const z of [-1, 1]) {
      b.pin([0, 5, z], "y").beam(7, [-6, 5.5, z], FLAT, C.azure, z > 0 ? "armF" : "armB");
      for (const x of [-5, -3]) b.pin([x, 6, z], "y");
    }
    b.add("motorM", [-2.5, SHAFT, 0], { rot: orient([0, 0, 1], [0, -1, 0]), args: { port: "C" } }, "striker");

    b.step("Hammer", "A long shaft, and a head that hangs down from its end.",
      ["Make the hammer on the table first. Push 2 black pins into the same side of a black Beam 15: into the 2nd and the 4th hole from one end. This end will be the front.",
        "Press an azure L-beam 3×5 onto them: its corner onto the pin nearer to the end, and the end of its short leg onto the other one. The long leg stands out at a right angle to the beam. It is the head of the hammer.",
        "Push a black pin into the front and the back hole of the upper motor's rotor.",
        "Hold the hammer over the bars, its front towards you and the L-beam on its right side, the head pointing down. Press the 1st and the 3rd hole from the back onto the two pins. Hold the upper motor from the left as you press, so that nothing turns."],
      { mechanism: "lever", check: "With both pairs of marks in line, the long beam is level, and the head hangs over the gap between the two bars in the middle. The end of the head is as high as the tops of the bars.", tip: "<b>10 degrees for each bar.</b> The head is 12 holes from the point it turns round. There, 10 degrees are about 2 holes, which is how far the bars are apart." });
    for (const z of [-1, 1]) b.pin([-1.5, SHAFT, z], "x");
    b.beam(15, [-1, SHAFT, -1], orient([0, 0, 1], [0, 1, 0]), C.black, "shaft");
    for (const z of [REACH - 2, REACH]) b.pin([-0.5, SHAFT, z], "x");
    b.add("lbeam", [0, SHAFT, REACH], { rot: orient([0, 0, -1], [0, -1, 0]), args: { a: 3, b: 5, color: C.azure } }, "head");
  },
  drums: NOTES.map(({ name, color }, i) => ({ name, color, on: `bar${i + 1}`, by: "head", tip: [0, 4.5, 0], at: [place(i), TOP, Math.sqrt(REACH ** 2 - place(i) ** 2)], tone: 620 })),
  notes: NOTES.map(({ name, tone, color }) => ({ name, tone, color })),
  camera: { pos: [8, 27, 40], target: [1, 3, 4] },
  done: "Every part is in. Leave the cable of the upper motor loose enough for it to turn, and tuck the rest down behind the hub. Lift the hammer by hand, turn it to a bar and push it down: it clicks. Then run the first program, and watch whether every strike meets the middle of its bar.",
  controls: [{ port: "A", label: "Turn, motor A", min: -35, max: 35, from: "Striking motor" }, { port: "C", label: "Strike, motor C", min: 0, max: 40, from: "Hammer" }],
  demos: [
    { from: "Striking motor", caption: "The lower motor turns the upper one to both sides.", code: "for angle in (35, -35, 0):\n    await motor.run_to_absolute_position(port.A, angle, 150)" },
    { from: "Hammer", caption: "The hammer goes up, turns to the first bar, and strikes.", code: "await motor.run_to_absolute_position(port.C, 12, 200)\nawait motor.run_to_absolute_position(port.A, 35, 150)\nawait motor.run_to_absolute_position(port.C, 0, 400)\nawait motor.run_to_absolute_position(port.C, 12, 200)\nawait motor.run_to_absolute_position(port.A, 0, 150)\nawait motor.run_to_absolute_position(port.C, 0, 200)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer, the battery and the loudspeaker. Its lights show the name of the note.", tags: ["hub"] },
    { name: "Plate", group: "Body", job: "Holds the lower motor, the hub and the bars at the right distance from each other.", tags: ["plate"] },
    { name: "Turning motor", group: "Hammer", port: "A", job: "Turns the hammer to a bar, 10 degrees for each one.", tags: ["turner"] },
    { name: "Striking motor", group: "Hammer", port: "C", job: "Lifts the hammer and brings it down. It rides on the turning motor.", tags: ["striker"] },
    { name: "Hammer", group: "Hammer", job: "A beam with an L-beam at its end, so that only the tip touches a bar.", steps: ["Hammer"] },
    { name: "Bars", group: "Bars", job: "Eight beams, one for each note from C to the next c. They only click. The hub beeps the notes.", tags: NOTES.map((_, i) => `bar${i + 1}`) },
    { name: "Rails", group: "Bars", job: "Two beams that carry the bars.", tags: ["railF", "railB"] },
  ],
  readouts: w => {
    const { knocks } = w.drums!, last = knocks[knocks.length - 1], first = Math.max(0, knocks.length - 8);
    return [{ label: "Strikes", value: `${knocks.length}` }, { label: "Last bar", value: last ? NOTES[last.drum].name : "none" }, { label: "Tune", value: knocks.slice(first).map(k => NOTES[k.drum].name).join(" ") || "none" }];
  },
  programs: [
    {
      title: "Up the scale", goal: `The hammer strikes all eight bars once, from left to right. ${RULES}`,
      desc: "At 0 the head is straight ahead, over the gap between the two bars in the middle. The first bar is 35 degrees to the left, and each bar after it is 10 degrees further right. So one line of arithmetic finds every bar. Does your hammer miss by a little? Change 35. Does it stop above the bars? Make DOWN -1 or -2.",
      ideas: ["for", "function", "arithmetic"],
      uses: [{ sig: "for bar in range(8):", desc: "does what follows eight times. bar is 0, then 1, and so on up to 7" }, { sig: "TONES[bar]", desc: "one thing from the list. The first one has number 0" }, { sig: "sound.beep(hertz, ms)", desc: "a tone from the hub: how high, and how many milliseconds long" }],
      code: `${PRE().replace(", time", "")}async def main():
    await go(STRIKE, UP)
    for bar in range(8):
        await go(TURN, 35 - 10 * bar)
        await go(STRIKE, DOWN)
        sound.beep(TONES[bar], 250)
        light_matrix.write(BARS[bar])
        await go(STRIKE, UP)
        await runloop.sleep_ms(200)

runloop.run(main())
`,
      check: scale,
    },
    {
      title: "A carol", goal: `It plays the first 14 notes of the carol “Joy to the World”: ${CAROL}. The number after each letter says for how many counts the note lasts, until the next one begins. ${RULES}`,
      desc: "The first eight notes are the scale from top to bottom, and only their lengths make a tune of it. The way to a far bar takes longer than the way to a near one. So the program goes there early and waits for the right moment. That keeps the rhythm. If your robot can't keep up with the short notes, make COUNT bigger.",
      ideas: ["text", "rhythm", "clock"],
      uses: [{ sig: "tune.split()", desc: "cuts a text at its spaces, into a list of words" }, { sig: "note[0], int(note[1:])", desc: "from \"B3\" the letter B, and the rest as a number, 3" }, { sig: "BARS.index(name)", desc: "at which place this letter is, counted from 0" }, { sig: "time.ticks_ms()", desc: "the hub's clock, in milliseconds" }],
      code: `${PRE()}COUNT = 180                            # ms for one count
TUNE = "${CAROL}"

${PLAY}async def main():
    await play(TUNE)

runloop.run(main())
`,
      check: carol,
    },
    {
      title: "Make up a tune", type: "Challenge", goal: `A tune of ${LEAST} notes or more, on two bars or more, but not on F or B. It begins and ends on C, the first bar. ${RULES}`,
      desc: "Chance picks the notes, and two rules make them sound like a tune. E and F are only half a tone apart, and so are B and the high c. The program leaves out F and B, so such a pair never sounds. And each step goes at most two places along the list NICE, except the last one, back to C. Every run plays another tune. What happens to it when you take away the second rule?",
      ideas: ["chance", "rules", "list"],
      uses: [{ sig: "random.choice(list)", desc: "picks one thing from a list" }, { sig: "max(0, min(5, x))", desc: "keeps x between 0 and 5" }, { sig: "for place in places + [0]:", desc: "goes through the list, and then to the first bar" }],
      code: `${PRE("random, ")}NICE = "CDEGAc"                        # no F and no B

async def main():
    await go(STRIKE, UP)
    places = [0]
    for number in range(14):
        step = random.choice([-2, -1, 1, 2])
        places.append(max(0, min(5, places[-1] + step)))
    for place in places + [0]:
        name = NICE[place]
        bar = BARS.index(name)
        await go(TURN, 35 - 10 * bar)
        await go(STRIKE, DOWN)
        sound.beep(TONES[bar], 250)
        light_matrix.write(name)
        await go(STRIKE, UP)
        await runloop.sleep_ms(random.choice([200, 200, 500]))

runloop.run(main())
`,
      check: madeUp,
    },
    {
      title: "Write your own", type: "Sandbox", goal: "No goal. Write a tune, and listen.",
      desc: "Each word is a letter from BARS and a number of counts. A minus is a rest: -4 is quiet for 4 counts. The one here is the old song “Hot Cross Buns”, which needs only three bars.",
      ideas: ["composing", "text", "rests"],
      uses: [{ sig: "if name in BARS:", desc: "only for a letter that has a bar. For all others the program waits" }],
      code: `${PRE()}COUNT = 180                            # ms for one count
TUNE = "E4 D4 C4 -4 E4 D4 C4 -4 C2 C2 C2 C2 D2 D2 D2 D2 E4 D4 C4 -4"

${PLAY}async def main():
    await play(TUNE)

runloop.run(main())
`,
    },
  ],
});
export default xylophone;
