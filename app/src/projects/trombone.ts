import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import { audible } from "../sim/hub";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

// x is forward, the way the slide comes out, z to the right of whoever plays. y = 0 is the table.
/** A beam from left to right with its holes along x, and a pin or a bush along x. */
const ACROSS = orient([0, 0, 1], [0, 1, 0]), LIE: V3 = [0, Math.PI / 2, 0];
/** The rails: how high they are, and how far from the middle. */
const Y = 2.5, SIDE = 5;
/** The middle of the slide when it is in, and of the beam at the far end. */
const IN = 20, FAR = 35;
/** What the sensor reads when the slide is in, how far apart two notes are, and how far the slide can come out, in mm. */
const FIRST = 56, STEP = 24, MOST = 104;

/** From the slide all the way in to the last note out. Without C and F no two of them are only half a tone apart. */
export const NOTES = [
  { name: "B", tone: 494, color: C.magenta }, { name: "A", tone: 440, color: "#f57d20" }, { name: "G", tone: 392, color: C.yellow },
  { name: "E", tone: 330, color: "#1ea896" }, { name: "D", tone: 294, color: C.blue },
];

// --- who plays when nobody at the page does ---------------------------------------------
/** "Old MacDonald had a farm, E-I-E-I-O": the notes, and how many beats each one lasts. */
const SONG: [note: string, beats: number][] = [["G", 1], ["G", 1], ["G", 1], ["D", 1], ["E", 1], ["E", 1], ["D", 2], ["B", 1], ["B", 1], ["A", 1], ["A", 1], ["G", 2]];
const BEAT = 0.5, BLOWN = 0.36, START = 0.9;
const pulls: [number, number][] = [[0, 0]], blowing: [number, number, number][] = [];
{
  let t = START;
  for (const [name, beats] of SONG) {
    const mm = NOTES.findIndex(n => n.name === name) * STEP, to = t + beats * BEAT - (BEAT - BLOWN);
    pulls.push([t - 0.01, mm], [to + 0.01, mm]); blowing.push([t, to, 0]);
    t += beats * BEAT;
  }
  // then one long blow while the slide goes all the way out and half of the way back
  pulls.push([t + 0.4, 0], [t + 0.8, 0], [t + 2.1, 4 * STEP], [t + 2.3, 4 * STEP], [t + 3, 2 * STEP]); blowing.push([t + 0.5, t + 3.3, 0]);
}

// --- what the hub played, and whether it was right ----------------------------------------
interface Tone { from: number; to: number; freq: number }
const heard = (w: World): Tone[] => w.hub.played.filter(audible).map(b => ({ from: b.t, to: b.t + b.ms / 1000, freq: b.freq }));
const at = (tones: Tone[], t: number) => tones.find(x => x.from <= t && x.to > t)?.freq;
/** A tap shorter than this, in seconds, isn't a blow. A program goes on once in every picture, so with slow pictures it may take longer: `late` to begin and to end a tone, `gap` between two beeps, and `off` for a wait. */
const TAP = 0.12;
const late = (w: World) => Math.max(0.125, 0.09 + 2 * w.coarse), gap = (w: World) => 0.03 + 1.5 * w.coarse, off = (w: World, s: number) => Math.max(0.1, 0.07 + 2 * w.coarse, s * 0.15);
const blows = (w: World) => w.slide!.blows(w.workedAt).filter(b => b.to - b.from > TAP);
/** The notes that are right for this place. Halfway between two places both are. */
const right = (mm: number) => [mm - 3, mm + 3].map(x => NOTES[Math.min(4, Math.max(0, Math.round(x / STEP)))]);
const isNote = (freq: number, n: { tone: number }) => Math.abs(Math.log2(freq / n.tone)) < 1 / 30;
const nameOf = (freq: number) => NOTES.find(n => isNote(freq, n))?.name ?? `a tone of ${Math.round(freq)} Hz`;
const times = (n: number) => `${n} time${n === 1 ? "" : "s"}`;
const from = (b: { from: number; to: number }, step = 0.02) => Array.from({ length: Math.max(0, Math.floor((b.to - b.from) / step + 1e-6) + 1) }, (_, i) => b.from + i * step);

/** The longest silence in this time, in seconds. */
const silence = (tones: Tone[], b: { from: number; to: number }) => { let most = 0, since = b.from; for (const t of from(b, 0.005)) if (at(tones, t) === undefined) most = Math.max(most, t - since); else since = t; return most; };
/** The notes that are right for a blow: a program sees it a moment after it began, and the slide may still be on its way. */
const places = (w: World, b: { from: number; to: number }) => from({ from: b.from, to: Math.min(b.to, b.from + late(w)) }).flatMap(t => right(w.slide!.when(t).mm));

/** Whether the hub sounds in every blow, and is quiet between them. `until`: when to stop listening. */
const inTime = (w: World, until = Infinity): string | undefined => {
  const LATE = late(w), GAP = gap(w);
  if (w.slide!.full) return "The program ran for so long that the check can't look back at all of it. Let it end sooner, and run it again.";
  const tones = heard(w), all = blows(w), every = w.slide!.blows(w.workedAt);
  for (const [i, b] of all.entries()) if (!tones.some(x => x.from < b.to + LATE && x.to > b.from) || silence(tones, { from: b.from + LATE, to: b.to - 0.01 }) > GAP) return `The hub was silent for a part of blow ${i + 1}. It should sound as long as the blow lasts.`;
  const loud = tones.find(x => from({ from: x.from, to: Math.min(x.to, until) - 0.001 }, 0.01).some(t => !every.some(b => t >= b.from && t <= b.to + LATE)));
  return loud && "The hub played while nobody blew. It should be quiet then.";
};
/** Whether every blow plays the note of the place where the slide was. */
const inTune = (w: World): string | undefined => {
  const tones = heard(w), LATE = late(w);
  for (const [i, b] of blows(w).entries()) {
    const began = places(w, b);
    for (const t of from({ from: b.from + LATE, to: b.to - 0.01 })) {
      const freq = at(tones, t), now = from({ from: t - Math.max(0.06, 2 * w.coarse), to: t }).flatMap(x => right(w.slide!.when(x).mm));
      if (freq !== undefined && ![...began, ...now].some(n => isNote(freq, n))) return `In blow ${i + 1} the hub played ${nameOf(freq)}. The slide was at ${began[0].name}.`;
    }
  }
  return undefined;
};
const enough = (w: World, least: number) => {
  const all = blows(w), places = new Set(all.map(b => right(w.slide!.when(b.from).mm)[0].name)).size;
  if (all.length < least) return `Somebody blew ${times(all.length)}, not counting very short taps. It takes ${least} blows or more.`;
  return places < 3 ? `The slide was at only ${places} of the five notes. Play three different ones or more.` : undefined;
};

const notes = (w: World) => enough(w, 12) ?? inTime(w) ?? inTune(w);

const glide = (w: World) => {
  const wrong = inTime(w);
  if (wrong) return wrong;
  const tones = heard(w), slide = w.slide!, all = blows(w), LATE = late(w);
  if (!all.length) return "Nobody has blown yet, not counting very short taps.";
  const near = (t: number) => { const mm = from({ from: t - Math.max(0.06, 2 * w.coarse), to: t }).map(x => slide.when(x).mm); return { lo: Math.min(...mm), hi: Math.max(...mm) }; };
  const seen = all.flatMap(b => from({ from: b.from + LATE, to: b.to - 0.01 }).flatMap(t => { const freq = at(tones, t); return freq === undefined ? [] : [{ ...near(t), freq }]; })).sort((a, b) => a.lo - b.lo);
  // each moment against the highest tone of all the places clearly further out
  for (const a of seen) { const b = seen.find(x => x.lo > a.hi + 8 && x.freq >= a.freq); if (b) return `With the slide ${Math.round(a.hi)} mm out the hub played ${Math.round(a.freq)} Hz, and ${Math.round(b.lo)} mm out ${Math.round(b.freq)} Hz. Further out should always sound lower.`; }
  const far = all.map(b => { const ts = from({ from: b.from + LATE, to: b.to - 0.01 }), mm = ts.map(t => slide.when(t).mm); return { gone: Math.max(...mm) - Math.min(...mm), tones: new Set(ts.map(t => at(tones, t)).filter(f => f !== undefined)).size }; }).filter(x => x.gone >= 48);
  if (!far.length) return "The slide hasn't moved by 48 mm or more in one blow. Hold the mouthpiece pressed and pull.";
  const most = Math.max(...far.map(x => x.tones));
  return most < 12 ? `While the slide moved, the hub played only ${most} different tone${most === 1 ? "" : "s"} in one blow. A glide has 12 or more.` : undefined;
};

const again = (w: World) => {
  const all = blows(w), last = all[all.length - 1], few = enough(w, 5), LATE = late(w);
  if (few) return few;
  const wrong = inTime(w, last.to + LATE) ?? inTune(w);
  if (wrong) return wrong;
  const every = w.slide!.blows(w.workedAt), back = heard(w).filter(x => x.from > last.to + LATE && !every.some(b => x.from >= b.from && x.from <= b.to + LATE));
  if (!back.length) return "The hub hasn't played the tune back.";
  if (back.length !== all.length && back.length !== every.length) return `Somebody played ${all.length} notes, and the hub played back ${back.length}.`;
  // a program may play the short taps back too
  const played = back.length === all.length ? all : every;
  for (const [i, b] of played.entries()) {
    const x = back[i], long = b.to - b.from, was = x.to - x.from, n = places(w, b);
    if (!n.some(k => isNote(x.freq, k))) return `Note ${i + 1} was ${n[0].name}. The hub played back ${nameOf(x.freq)}.`;
    if (Math.abs(was - long) > off(w, long)) return `Note ${i + 1} lasted ${long.toFixed(1)} s, and ${was.toFixed(1)} s when the hub played it back.`;
    if (!i) continue;
    const rest = b.from - played[i - 1].to, waited = x.from - back[i - 1].to;
    if (Math.abs(waited - rest) > off(w, rest)) return `Between notes ${i} and ${i + 1} there were ${rest.toFixed(1)} s, and ${waited.toFixed(1)} s when the hub played them back.`;
  }
  return undefined;
};

const PRE = (more = "", lights = "light_matrix, ") => `from hub import ${lights}port, sound
import distance_sensor, force_sensor, runloop${more}

`;
const BLOW = `def blown():
    return force_sensor.pressed(port.C)

`;
const PLACE = `NAMES = "BAGED"                       # slide in ... slide out
TONES = [${NOTES.map(n => n.tone).join(", ")}]     # hertz
FIRST, STEP = ${FIRST}, ${STEP}                  # millimetres

def place():                          # 0, 1, 2, 3 or 4
    mm = distance_sensor.distance(port.A)
    return max(0, min(4, round((mm - FIRST) / STEP)))

`;

export const trombone = robot({
  id: "trombone", name: "Slide trombone", time: "about 25 min", level: "Beginner+",
  blurb: "Pull the slide to pick a note, and press the mouthpiece to play it. A distance sensor measures how far out the slide is. It has five notes, and they all sound good together.",
  build: b => {
    b.step("Distance sensor", "It looks forward from the front of the hub and will measure how far out the slide is.",
      ["Lay the hub flat on the table, light matrix up, the end with the USB socket pointing away from you. That end is the front. Left and right in these steps are yours, as you sit behind the hub.",
        "The front end of the hub has two columns of three holes. Push a black pin into the top hole of each column.",
        "Lay a magenta Beam 11 down with its holes pointing up. Push the short ends of 2 long pins into it, up to the ring: into the 3rd hole from each end. The side where the pins stick out is the front.",
        "Turn the beam over. Push 2 more long pins into the 2nd hole from each end, long ends first, up to the ring. Their long ends come out at the front, and their short ends stay at the back.",
        "Press a yellow Beam 3 onto the two pins at each end: its middle hole onto the longer one, an end hole onto the shorter one. The space between the two Beams 3 is for the cable.",
        "The back of the distance sensor has two holes. Lay its cable between the two Beams 3, so that it leaves downwards, and press the sensor onto the 2 longer pin ends.",
        "Press the beam onto the hub's pins with the 4th hole from each of its ends, the sensor's eyes looking away from you."],
      { check: "The beam sticks out 2 holes past the hub on each side. The cable of the sensor comes out between the two Beams 3 and isn't squeezed." });
    b.add("hub", [0, 2, 0], {}, "hub");
    for (const s of [-1, 1]) { b.pin([5.5, Y, 2 * s], "x"); b.add("longPin", [7, Y, 3 * s], { rot: LIE }).add("longPin", [6, Y, 4 * s], { rot: LIE }).beam(3, [7, Y, s < 0 ? -4 : 2], ACROSS, C.yellow); }
    b.beam(11, [6, Y, -5], ACROSS, C.magenta, "near").add("distance", [10.65, Y, 0], { args: { port: "A" } }, "eyes");

    b.step("Mouthpiece", "A force sensor behind the hub. You press it with your thumb, in place of blowing.",
      ["The back end of the hub has the same two columns of holes. Push a black pin into the middle hole of each.",
        "Press a magenta Beam 5 onto them with its two end holes.",
        "Push 2 black pins into the back of this beam: into the 2nd and the 4th hole.",
        "The force sensor has two holes in its back end, the end with the cable. Lay the cable into the groove there, so that it leaves to the left. Then press the sensor onto the pins, its button pointing towards you, and the side with four holes close together in a square facing down."],
      { check: "Press the button towards the hub. It comes out again by itself, and the sensor doesn't move.", tip: "<b>Why a button?</b> The hub has no sensor for breath. The force sensor feels a press at once, and knows when it ends. That is all the hub has to know from your breath." });
    for (const s of [-1, 1]) { b.pin([-5.5, 1.5, 2 * s], "x"); b.pin([-6.5, 1.5, s], "x"); }
    b.beam(5, [-6, 1.5, -2], ACROSS, undefined, "back").add("force", [-9, 1.5, 0], { rot: orient([-1, 0, 0], [0, 1, 0]), args: { port: "C" } }, "mouth");

    b.step("Bell", "A wheel on a long axle, where a trombone has its tube and its bell. It is only for looks.",
      ["The left end of the distance sensor has two holes, one above the other. Push a black pin into each of them.",
        "Stand an azure Beam 7 up on these pins: the 1st and the 3rd hole from the bottom.",
        "Push 2 black pins into the left side of this beam: into the top hole and the one below it.",
        "A red cross block has two round holes and a cross hole. Press it onto the two pins, its cross hole at the top.",
        "Push an Axle 12 through the cross hole from the front, until 2 holes of it stick out at the front. Press a 56 mm wheel onto this end, until the axle is level with the front of the wheel's cross hole."],
      { check: "Look from the side: the bell is above the sensor and behind its eyes. In front of them it would send the sound back, and the sensor would measure the bell and not the slide." });
    for (const y of [Y - 1, Y + 1]) b.pin([8, y, -3.5]);
    b.beam(7, [8, Y - 1, -4], [0, 0, Math.PI / 2], C.azure, "post");
    for (const y of [Y + 4, Y + 5]) b.pin([8, y, -4.5]);
    b.add("crossBlockP", [8, Y + 5, -5], {}, "clamp").axle(12, [4.5, Y + 6, -5], "x").add("wheel", [10, Y + 6, -5], { rot: LIE, args: { d: 56, w: 14 } }, "bell");

    b.step("Rails", "Two axles, 32 holes long, will carry the slide.",
      ["Two long pins stick out at the back of the Beam 11, beside the hub. An azure Beam 2 has a round hole and a cross hole: press one onto each of these pins with its round hole. The cross hole is on the outside, behind the end hole of the Beam 11.",
        "From the front, push an Axle 32 through the end hole of the Beam 11 and on through the cross hole behind it, until its end is level with the back of the Beam 2. Do the same on the other side.",
        "Slide a bush onto each axle from the front, and hold the axle still with your other hand. Lay another Beam 11 against the axle as a ruler: between the Beam 11 on the hub and the bush there should be exactly its length."],
      { check: "Both bushes are equally far from the hub. The axles hang down a little at the front. The step “Far end” holds them up.", tip: "<b>Two bushes as a stop.</b> The sensor can't measure anything nearer than 5 cm. The bushes keep the slide further away than that." });
    for (const s of [-1, 1]) {
      b.add("beam2", [5, Y, SIDE * s], { rot: orient([0, 0, -s], [0, 1, 0]) }, s < 0 ? "holdL" : "holdR");
      b.add("axle", [20.5, Y, SIDE * s], { rot: LIE, args: { length: 32, rail: 1 } }, s < 0 ? "railL" : "railR").add("bush", [18, Y, SIDE * s], { rot: LIE });
    }

    b.step("Slide", "Three layers and two legs. The legs are your handle. The long beam nearest to the sensor is what the sensor sees.",
      ["Make the slide on the table first. Lay a magenta Beam 11 down with its holes pointing up. Push the short ends of 4 long pins into it, up to the ring: into the 2nd and the 4th hole from each end.",
        "Press two azure L-beams 3×5 onto the pins with the 2nd and the 4th hole of their long legs, counting the corner as the first. Both corners are near the middle, and both short legs point the same way.",
        "Press another magenta Beam 11 on top.",
        "Stand the slide up, short legs pointing up, and push it onto both axles from the front, through the end holes of all its layers."],
      { check: "Push the slide out and in. It should move freely, and stop at the bushes without moving them. Don't pull it off at the front: nothing stops it there yet.", tip: "<b>Thick on purpose.</b> A thin slide on two rails tips and jams, like a drawer pulled at one corner. Three layers keep it straight." });
    b.beam(11, [IN - 1, Y, -5], ACROSS, C.magenta, "slide").beam(11, [IN + 1, Y, -5], ACROSS, C.magenta, "slideF");
    for (const s of [-1, 1]) {
      b.add("lbeam", [IN, Y, s], { rot: orient([0, 1, 0], [0, 0, s]), args: { a: 3, b: 5, color: C.azure } }, s < 0 ? "gripL" : "gripR");
      for (const z of [2, 4]) b.add("longPin", [IN, Y, z * s], { rot: LIE });
    }

    b.step("Far end", "A beam on two feet holds the axles up and keeps the slide from coming off.",
      ["Push 6 black pins into the same side of a magenta Beam 11: into the 2nd, the 3rd and the 5th hole from each end.",
        "Press an azure Beam 2 onto the pin in the 2nd hole at each end. Its cross hole is on the outside, in front of the end hole of the beam.",
        "A black T-beam 3×3 has three holes in a row, and two more that stand out from the middle one. Press one onto the other two pins on each side, with the first and the last hole of the row. The two that stand out point down.",
        "Push the axles through the end holes of the beam and into the cross holes, the feet at the front, until the ends of the axles are level with the front of the Beams 2. If an axle doesn't go into the cross hole, move the beam a little, up or to the side."],
      { check: "The feet and the hub stand on the table, and both rails are level. The slide goes all the way to this beam and back. The back ends of the axles are still level with the Beams 2 beside the hub." });
    b.beam(11, [FAR, Y, -5], ACROSS, C.magenta, "far");
    for (const s of [-1, 1]) {
      for (const z of [1, 3, 4]) b.pin([FAR + 0.5, Y, z * s], "x");
      b.add("beam2", [FAR + 1, Y, SIDE * s], { rot: orient([0, 0, -s], [0, 1, 0]) }, s < 0 ? "endL" : "endR");
      b.add("tbeam", [FAR + 1, Y, 2 * s], { rot: orient([0, -1, 0], [0, 0, 1]) }, s < 0 ? "footL" : "footR");
    }

    b.cable("A", [[7, 1, 0], [7, 0.8, -4], [3.5, 0.9, -5]]);
    b.add("block", [-14.2, 1.5, 0], { rot: orient([0, 1, 0], [-1, 0, 0]), args: { x: 1.9, y: 4, z: 1.7, shape: "finger" }, prop: true }, "thumb");
    b.add("block", [IN + 2.2, 6, 4.2], { rot: orient([0.88, 0, -0.48], [-0.17, 0.94, -0.3]), args: { x: 5, y: 1.8, z: 14, shape: "hand", color: "#e8b48f" }, prop: true }, "hand");
  },
  slide: { on: "slide", hand: "hand", way: [1, 0, 0], ask: "Slide", most: MOST, visitors: pulls },
  cards: { tag: "thumb", ask: "Mouthpiece", from: [-3, 0, 0], list: [{ name: "Blow", color: "#e8b48f" }], visitors: blowing },
  free: ["slide"], // whoever plays moves it
  notes: [...NOTES].reverse(),
  camera: { pos: [-15, 31, 46], target: [11, 1, 0] },
  done: "Every part is in. Lay your left hand over the back end of the hub and press the mouthpiece with your thumb. Pull the slide by its legs with your right hand, and keep your fingers off the side that faces the sensor, or it measures them. Run the first program and look for the five notes: they are 24 mm apart, 3 holes. To charge the hub, unplug the distance sensor and pull the hub off the beam in front of it: the USB socket is behind that beam.",
  controls: [],
  components: [
    { name: "Hub", group: "Body", job: "The computer, the battery and the loudspeaker. Its lights show the name of the note.", tags: ["hub"] },
    { name: "Distance sensor", group: "Sensors", port: "A", job: "Measures how far away the slide is, in millimetres.", tags: ["near"] },
    { name: "Mouthpiece", group: "Sensors", port: "C", job: "A force sensor. The note sounds as long as it is pressed.", tags: ["back"] },
    { name: "Bell", group: "Body", job: "A wheel. A real bell makes a trombone loud. This one is only for looks.", steps: ["Bell"] },
    { name: "Rails", group: "Slide", job: "Two axles, 32 holes long. The slide goes along them.", steps: ["Rails"] },
    { name: "Slide", group: "Slide", job: "You pull it out and push it in. Its two legs are the handle.", steps: ["Slide"] },
    { name: "Far end", group: "Body", job: "Holds up the front ends of the rails.", steps: ["Far end"] },
  ],
  readouts: w => { const tones = heard(w), last = tones[tones.length - 1]; return [{ label: "Slide", value: `${Math.round(w.slide?.mm ?? 0)} mm out` }, { label: "Last note", value: last ? (NOTES.find(n => isNote(last.freq, n))?.name ?? `${Math.round(last.freq)} Hz`) : "none" }]; },
  programs: [
    {
      title: "Five notes", goal: "Somebody blows 12 times or more, with the slide at three different notes or more. Each time the hub plays the note for the place where the slide is, as long as the blow lasts, and it is quiet in between. A tap shorter than about a tenth of a second doesn't count.",
      desc: `The sensor reads ${FIRST} mm when the slide is in, and every 24 mm further out there is another note. So one line of arithmetic turns millimetres into a number from 0 to 4. Then the hub looks up the tone in a list. The tones are B, A, G, E and D: C and F are left out, because they would be only half a tone away from a neighbour, and that can sound sour.`,
      ideas: ["function", "sensor", "list"],
      uses: [{ sig: "distance_sensor.distance(port.A)", desc: "how far away the slide is, in millimetres" }, { sig: "round(x)", desc: "the nearest whole number" }, { sig: "sound.beep(hertz, ms)", desc: "a tone from the hub. Without await the program goes on while it sounds" }, { sig: "sound.stop()", desc: "ends the tone at once" }],
      code: `${PRE()}${PLACE}${BLOW}def let_go():
    return not blown()

async def main():
    for blow in range(12):
        await runloop.until(blown)
        note = place()
        light_matrix.write(NAMES[note])
        sound.beep(TONES[note], 60000)    # a minute, or ...
        await runloop.until(let_go)
        sound.stop()                      # ... until you let go

runloop.run(main())
`,
      check: notes,
    },
    {
      title: "Glide", goal: "The hub sounds as long as somebody blows, and only then. The further out the slide is, the lower the tone. In one blow the slide moves by 48 mm or more, and the hub glides through 12 different tones or more. A tap shorter than about a tenth of a second doesn't count.",
      desc: "A real trombone has no steps. Pulling the slide out makes the tube longer, and a longer tube sounds lower, bit by bit. This program does the same: it works out a tone straight from the millimetres, 50 times a second. After 2 seconds without a blow it ends, at the start as well, so be ready to press.",
      ideas: ["while", "arithmetic", "if / else"],
      uses: [{ sig: "606 - 2 * mm", desc: "with the slide in 494 hertz, and 2 hertz less for every millimetre" }, { sig: "sound.beep(hertz, ms)", desc: "a new beep ends the one before it, so the tone changes without a gap" }],
      code: `${PRE("", "")}${BLOW}async def main():
    quiet = 0                         # milliseconds without a blow
    while quiet < 2000:
        if blown():
            mm = distance_sensor.distance(port.A)
            sound.beep(606 - 2 * mm, 1000)
            quiet = 0
        else:
            sound.stop()
            quiet = quiet + 20
        await runloop.sleep_ms(20)

runloop.run(main())
`,
      check: glide,
    },
    {
      title: "Play it back", type: "Challenge", goal: "Somebody plays 5 notes or more, at three different places or more, and hears them as before. Then the hub plays the same tune by itself: the same notes, as long as they were, with the same rests between them. A tap shorter than about a tenth of a second doesn't count.",
      desc: "For each blow the program puts three numbers into a list: which note it was, how long it lasted, and how long the rest before it was. After 2 seconds without a blow it goes through the list and plays every note again.",
      ideas: ["list", "variable", "for"],
      uses: [{ sig: "tune.append((note, long, rest))", desc: "adds three numbers to the end of the list, as one thing" }, { sig: "for note, long, rest in tune:", desc: "takes them out again, one note after the other" }, { sig: "time.ticks_diff(now, then)", desc: "how many milliseconds have passed from then to now" }],
      code: `${PRE(", time")}${PLACE}${BLOW}def let_go():
    return not blown()

def since(then):
    return time.ticks_diff(time.ticks_ms(), then)

async def listen():
    tune = []
    ended = time.ticks_ms()
    while len(tune) == 0 or since(ended) < 2000:
        if blown():
            rest = since(ended)
            began = time.ticks_ms()
            note = place()
            sound.beep(TONES[note], 60000)
            await runloop.until(let_go)
            sound.stop()
            ended = time.ticks_ms()
            tune.append((note, since(began), rest))
        await runloop.sleep_ms(1)
    return tune

async def main():
    light_matrix.show_image(light_matrix.IMAGE_ASLEEP)
    tune = await listen()
    light_matrix.show_image(light_matrix.IMAGE_HAPPY)
    for note, long, rest in tune:
        await runloop.sleep_ms(min(rest, 2000))
        await sound.beep(TONES[note], long)

runloop.run(main())
`,
      check: again,
    },
  ],
});

export default trombone;
