import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import { audible } from "../sim/hub";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

// Seen as its user sees it: x to the right, z towards you. The record turns round x = 0, z = 0, and the eye looks down behind that point.
/** How long the arm is from its motor to the eye, and how far behind the record's middle the eye is when the arm points straight to the left. */
const LONG = 9, MIDDLE = 6;
/** Where the arm's motor and the hub's middle are (x, z). */
const ARM: [number, number] = [LONG, -MIDDLE], HUB: [number, number] = [ARM[0] + 5, ARM[1] + 0.5];
/** A pin with its short end up, or down. */
const UP: V3 = orient([1, 0, 0], [0, 0, -1]), DOWN: V3 = orient([1, 0, 0], [0, 0, 1]);
const UPRIGHT: V3 = orient([0, 1, 0], [0, 0, 1]);

/** The notes, from low to high, and the brick for each. */
const NOTES = [
  { name: "C", tone: 262, colour: "red", color: C.red }, { name: "D", tone: 294, colour: "yellow", color: C.yellow }, { name: "E", tone: 330, colour: "green", color: "#00852b" },
  { name: "F", tone: 349, colour: "azure", color: C.azure }, { name: "G", tone: 392, colour: "blue", color: C.blue }, { name: "A", tone: 440, colour: "magenta", color: C.magenta },
];
/** The two rings: how far from the middle, how many places, and the tune that lies there at first. The arm has to turn by `SWING` to either side to look at them. */
const SWING = 10;
const OUTER = { r: 7.5, n: 16, name: "outer", tune: "CCGGAAG-FFEEDDC-" }, INNER = { r: 4.5, n: 8, name: "inner", tune: "GGFFEED-" };
const RINGS = [OUTER, INNER];
/** Every place on the record: place 1 of a ring is under the eye at the start, and the next ones follow when the record turns clockwise. */
const PLACES = RINGS.flatMap(ring => [...ring.tune].map((note, k) => ({ ring, k, note: note === "-" ? null : NOTES.findIndex(n => n.name === note) })));
const CARD = 6.44;

/** What lies on a ring now, place by place: the number of the note, or null. */
const ring = (w: World, of: typeof OUTER) => w.tiles!.now.filter((_, i) => PLACES[i].ring === of);
/** Has the hub played these rings one after the other, a note for each brick, and a rest where none lies? */
const played = (w: World, rings: (typeof OUTER)[]) => {
  const heard = w.hub.played.filter(audible), want = rings.flatMap((of, part) => ring(w, of).flatMap((kind, place) => (kind === null ? [] : [{ kind, place, part }])));
  if (!want.length) return "No brick lies there. Lay some with the buttons under the robot.";
  if (!heard.length) return "The hub hasn't played a note.";
  // without await each beep ends the one before it at once, and only the last can be heard
  const asked = w.hub.played.filter(b => b.freq > 0 && b.volume > 0), cut = asked.filter((b, i) => i && b.t - asked[i - 1].t < 0.05).length;
  if (heard.length !== want.length && cut > asked.length / 2) return "The notes start all at once. Each brick needs its own time.";
  if (heard.length !== want.length) return `The hub has played ${heard.length} note${heard.length === 1 ? "" : "s"}. The bricks make ${want.length}.`;
  const tone = new Map<number, number>();
  for (const [i, b] of heard.entries()) {
    const { kind } = want[i], { colour } = NOTES[kind], before = tone.get(kind), other = [...tone].find(([k, f]) => k !== kind && f === b.freq);
    if (before !== undefined && before !== b.freq) return `Note ${i + 1} belongs to a ${colour} brick. It had ${b.freq} hertz, and the ${colour} brick before it ${before}.`;
    if (other) return `Note ${i + 1} belongs to a ${colour} brick, and it sounded like a ${NOTES[other[0]].colour} one.`;
    tone.set(kind, b.freq);
  }
  // how long one place lasts, from each note to the next one: the same all through a ring. Two bricks side by side say it best.
  // Every wait of a program ends a little late, so many empty places in a row may be a little more off
  for (const [part, of] of rings.entries()) {
    const lie = ring(w, of), notes = want.flatMap((q, i) => (q.part === part ? [{ ...q, i, t: heard[i].t, long: heard[i].ms / 1000 }] : []));
    const gaps = notes.slice(1).map((q, k) => ({ i: q.i, places: q.place - notes[k].place, long: q.t - notes[k].t })), near = gaps.filter(g => g.places === 1);
    const each = (near.length ? near : gaps).map(g => g.long / g.places).sort((a, b) => a - b), usual = each[Math.floor(each.length / 2)];
    if (usual < 0.05) return "The notes start all at once. Each brick needs its own time.";
    const odd = gaps.find(g => Math.abs(g.long - g.places * usual) > usual * (0.25 + 0.1 * Math.max(0, g.places - 2))), early = odd && odd.long < odd.places * usual;
    if (odd) return odd.places > 1 ? `The rest before note ${odd.i + 1} is too ${early ? "short" : "long"}. An empty place lasts as long as a brick.` : `Note ${odd.i + 1} came too ${early ? "early" : "late"}. Every brick lasts equally long.`;
    const over = notes.find(q => lie[q.place + 1] === null && q.long > usual * 1.75);
    if (over) return `Note ${over.i + 1} goes on through the empty place after it. There should be a rest.`;
  }
  return undefined;
};
/** How many turns the record has made, and how many there have to be at least: the eye doesn't need the way back from the last place to the first. */
const turns = (w: World) => w.hub.gone().E / 360, ONE = 0.9;
const enough = (w: World) => (turns(w) < ONE ? `The record has made ${turns(w).toFixed(1)} turns. The eye needs one to see a whole ring.` : undefined);
/** What is wrong, unless somebody has laid other bricks in the meantime: then nobody can tell. */
const fair = (w: World, wrong?: string) => (wrong && w.tiles!.changed ? "Somebody changed the bricks while the program ran. Run it again, and they stay as they are now." : wrong);
/** The outer ring's tune. */
export const once = (w: World) => fair(w, played(w, [OUTER]) ?? enough(w));
/** The same tune, but only after the whole turn. */
export const later = (w: World) => {
  const early = w.hub.played.find(b => audible(b) && b.gone.E / 360 < ONE);
  return fair(w, early ? `The hub played a note after ${(early.gone.E / 360).toFixed(1)} turns of the record. First it should read the whole ring.` : played(w, [OUTER]));
};
/** The whole song. */
export const song = (w: World) => fair(w, played(w, [OUTER, INNER, INNER, OUTER]) ?? enough(w));

/** What every goal asks for. */
const RULES = "Each colour has a note of its own. All places of a ring last equally long, and an empty one is a rest.";

const PRE = `from hub import light_matrix, port, sound
import color, color_sensor, motor, runloop

RECORD, ARM, EYE = port.E, port.D, port.B
OUTER, INNER = ${SWING}, ${-SWING}               # where the arm looks

NOTES = {
${NOTES.map(n => `    color.${n.colour.toUpperCase()}: "${n.name}",`).join("\n")}
}
TONES = {${NOTES.map(n => `"${n.name}": ${n.tone}`).join(", ")}}   # hertz
`;
const START = `    await motor.run_to_absolute_position(RECORD, 0, 200)    # place 1 is under the eye
    motor.reset_relative_position(RECORD, 0)
`;
const TURN = "motor.run_to_relative_position(RECORD, place * 360 // places, 300)";
const READ = `async def read(ring, places):
    await motor.run_to_absolute_position(ARM, ring, 100)
${START}    tune = []
    for place in range(1, places + 1):
        tune.append(NOTES.get(color_sensor.color(EYE), "-"))
        await ${TURN}
    print(tune)
    return tune

`;

export const recordplayer = robot({
  id: "recordplayer", name: "Brick record player", time: "about 40 min", level: "Beginner+",
  blurb: "Its records are made of coloured bricks, and each colour is a note. Change a brick, and you change the tune.",
  build: b => {
    b.step("Record motor", "It lies on the base plate with its rotor up, and will turn the record.",
      ["Lay the base plate 11×19 on the table with a long side towards you.",
        "Push a black pin into each of the 4 holes in the bottom of a medium motor: three round the rotor and one at the cable end.",
        "Press the motor onto the plate at the front left, its rotor up and its cable end pointing right. Its left end is level with the left edge of the plate, and one row of holes stays free between the motor and you."],
      { check: "The motor lies flat. Its rotor is near the left edge." });
    b.plate(HUB[0] - 6, HUB[1] + 2.5);
    for (const [x, z] of [[0, -1], [0, 1], [-1, 0], [7, 0]]) b.pin([x, 1, z], "y");
    b.add("motorM", [0, 4, 0], { rot: orient([-1, 0, 0], [0, 0, 1]), args: { port: "E" } }, "recordMotor");

    b.step("Hub", "The hub stands upright behind the motor, at the other end of the plate.",
      ["The end of the hub without the USB socket has two columns of three holes. Push a black pin into the first and the last hole of each.",
        "Hold the hub upright, these pins down and its lights towards you. Press it onto the right end of the plate: its right side is level with the edge of the plate, and one row of holes stays free behind it."],
      { check: "The hub stands straight, and its lights face you.", tip: "<b>The loudspeaker is in the hub.</b> The notes will come from there." });
    for (const x of [-2, 2]) for (const z of [-1.5, 0.5]) b.pin([HUB[0] + x, 1, HUB[1] + z], "y");
    b.add("hub", [HUB[0], 6.5, HUB[1]], { rot: UPRIGHT }, "hub");

    b.step("Arm motor", "A second motor hangs on the hub, high up. It will swing the arm.",
      ["Near the top of the hub's left side are three holes in a row, from front to back. Push a black pin into the front one and the back one.",
        "Turn the rotor of the other medium motor until its two small marks are in line: one is on the edge of the rotor, the other on the end of the motor next to it. That is the motor's zero.",
        "Hold the motor with its rotor up and its cable end pointing away from you. On each side it has four holes round the place where the rotor is. Press the upper two on its right side onto the pins in the hub."],
      { check: "The top of the rotor is level with the top of the hub." });
    for (const z of [-1, 1]) b.pin([ARM[0] + 1.5, 10.5, ARM[1] + z], "x");
    b.add("motorM", [ARM[0], 11, ARM[1]], { rot: orient([0, 0, 1], [1, 0, 0]), args: { port: "D" } }, "armMotor");

    b.step("Arm", "Two beams side by side, with a gap between them for the sensor's cable.",
      ["Check that the two marks on the arm motor are still in line. Push a black pin into the front and the back hole of its rotor.",
        "Press a magenta Beam 11 onto each pin by its right end hole. Both beams point straight to the left. The motor below them is nearer to you.",
        "Push two black pins into the top of the front beam, into the 4th and the 8th hole from the right, and one into the 4th hole of the back beam. Hold the beams from below while you press.",
        "Press an azure L-beam 3×5 onto the three pins: its corner on the 4th hole of the front beam, its long leg pointing left and its short leg reaching over to the back beam."],
      { check: "Push the left ends of the two beams to and fro: they move together, and the gap between them stays one hole wide.", tip: "<b>The L-beam</b> keeps the two beams side by side. With only a pin at each end, they could slide past each other like the sides of a folding ruler." });
    for (const s of [-1, 1]) b.add("pin", [ARM[0], 12, ARM[1] + s], { rot: UP }).beam(11, [ARM[0], 12.5, ARM[1] + s], orient([-1, 0, 0], [0, 0, 1]), C.magenta, s < 0 ? "armBack" : "arm");
    for (const [x, s] of [[6, 1], [2, 1], [6, -1]]) b.add("pin", [x, 13, ARM[1] + s], { rot: DOWN });
    b.add("lbeam", [6, 13.5, ARM[1] + 1], { rot: orient([0, 0, -1], [-1, 0, 0]), args: { a: 3, b: 5, color: C.azure } }, "brace");

    b.step("Eye", "A colour sensor at the end of the arm looks straight down.",
      ["Push a black pin into each magenta beam from below, into the second hole from its left end.",
        "The back of the colour sensor has a hole on each side of its cable. Slide the cable into the gap between the beams from the left, and press the sensor onto the two pins, its eye down.",
        "Lay the cable over the top of the L-beam, not under it: the plug doesn't fit through there. Then lead it over the top of the hub to the right side."],
      { check: "Swing the arm a little by hand, then put it back until its two marks are in line. The cable goes with it and isn't pulled tight." });
    for (const s of [-1, 1]) b.add("pin", [0, 12, ARM[1] + s], { rot: UP });
    b.add("colour", [0, 11.5, ARM[1]], { rot: orient([0, -1, 0], [1, 0, 0]), args: { port: "B" } }, "eye");

    b.step("Record", "A big wheel lies on its side under the eye, and a round card on it is the record.",
      ["Swing the arm to the back, out of the way. Turn the record motor's rotor until its two small marks are in line. They are on the left.",
        "Push an Axle 4 into the middle of the big wheel until its end is level with the middle on the other side. Push the rest of the axle into the cross hole of the rotor, and press the wheel down onto the rotor. Look through the wheel: the marks should still be in line.",
        "Now make the record. You need paper, thin cardboard, a pair of compasses, scissors, glue and sticky tape. Draw three circles round the same point, with radii of 7 cm, 6 cm and 3.6 cm, and cut out the biggest. Fold it in half four times and open it. The 16 folds cross the 6 cm circle at 16 places. On the smallest circle use only every second fold: 8 places.",
        "Glue the paper onto the cardboard and cut it out. Put two loops of sticky tape on the tyre, sticky side out. Hold the card so that it sticks out 2.6 cm past the tyre all the way round, and turn it until a fold with two places points straight to the back. Press it on, and mark this fold at the edge.",
        "Swing the arm back until its two marks are in line."],
      { check: "The marked fold runs from the middle of the card to a point under the eye. Turn the wheel once round by hand: the card stays level.", tip: "<b>One turn of the motor is one turn of the record,</b> so 16 places are 22.5° apart, and 8 places 45°." });
    b.axle(4, [0, 4, 0], "y").add("wheel", [0, 5.5, 0], { rot: [Math.PI / 2, 0, 0], args: { d: 88, w: 14 } }, "record");
    b.add("block", [0, CARD - 0.03, 0], { rot: UP, args: { x: 17.5, y: 17.5, z: 0.06, shape: "disc", color: "#ffffff" }, prop: true }, "card");
    PLACES.forEach(({ ring: { r, n }, k, note }, i) => {
      const a = (k / n) * 2 * Math.PI;
      b.add("block", [-r * Math.sin(a), CARD + 0.6, -r * Math.cos(a)], { rot: [0, a, 0], args: { x: 1.98, y: 1.2, z: 1.98, shape: "brick", color: NOTES[note ?? 0].color }, prop: true }, `brick${i}`);
    });

    // in the gap of the arm, over the L-beam and the top of the hub to its right side; and round the back of the hub
    b.cable("B", [[2, 12.7, -6], [4.3, 13.7, -6], [6, 14.4, -6], [8, 13.6, -6], [11, 12.8, -6], [15, 12.6, -6.4]]);
  },
  // the rotor, the two beams and the L-beam close a triangle: nothing in the arm can swing on its own
  still: ["arm", "armBack", "brace", "eye"],
  stuck: Object.fromEntries(["card", ...PLACES.map((_, i) => `brick${i}`)].map(t => [t, "record"])),
  tiles: { ask: "Lay the bricks", kinds: NOTES.map(n => ({ name: `${n.colour}, ${n.name}`, color: n.color })), names: PLACES.map(p => `${p.ring === OUTER ? "Outer" : "Inner"} ring, place ${p.k + 1}`), tags: PLACES.map((_, i) => `brick${i}`), lie: PLACES.map(p => p.note) },
  notes: NOTES.map(({ name, tone, color }) => ({ name, tone, color })),
  camera: { pos: [-2, 31, 29], target: [4.5, 6, -1] },
  // the map of the bricks and the notes stand on the left
  programCamera: { pos: [-5.5, 35, 32], target: [0.5, 5.5, -0.5] },
  done: "Every part is in. Tuck the spare cable of the record motor down beside the hub, away from the card, and leave the sensor's cable loose enough for the arm to swing. The record needs 21 bricks with 2 by 2 studs from your own brick box: 3 red, 3 yellow, 4 green, 4 azure, 5 blue and 2 magenta. They are not in the two sets. Put the middle of each brick where a fold crosses the circle, one side facing the middle of the card, and turn the record as you go. For the song on this page start on the outer circle at the marked fold and go anticlockwise: 2 red, 2 blue, 2 magenta, 1 blue, an empty place, 2 azure, 2 green, 2 yellow, 1 red, and another empty place. On the inner circle, also from the marked fold: 2 blue, 2 azure, 2 green, 1 yellow, and an empty place. Then start the first program. Are some of these colours not in your box? Take others, but not white like the card, and change them in the program too.",
  controls: [{ port: "E", label: "Record, motor E", min: -360, max: 360, from: "Record" }, { port: "D", label: "Arm, motor D", min: -SWING, max: SWING, from: "Arm" }],
  demos: [
    { from: "Arm", caption: "The arm swings a little to each side of its middle.", code: `for angle in (${SWING}, ${-SWING}, 0):\n    await motor.run_to_absolute_position(port.D, angle, 60)` },
    { from: "Record", caption: "The record turns clockwise, and brick after brick comes under the eye.", code: `await motor.run_to_absolute_position(port.D, ${SWING}, 60)\nawait motor.run_for_degrees(port.E, 360, 120)` },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer, the battery and the loudspeaker. Its lights show the name of the note.", tags: ["hub"] },
    { name: "Plate", group: "Body", job: "Holds the record motor and the hub at the right distance.", tags: ["plate"] },
    { name: "Record motor", group: "Record", port: "E", job: "Turns the record from place to place.", tags: ["recordMotor"] },
    { name: "Turntable", group: "Record", job: "An 88 mm wheel on its side. The card with the bricks lies on its tyre.", tags: ["record"] },
    { name: "Arm motor", group: "Arm", port: "D", job: "Swings the arm from the outer ring to the inner one.", tags: ["armMotor"] },
    { name: "Arm", group: "Arm", job: "Two beams that hold the eye above the record.", steps: ["Arm"] },
    { name: "Colour sensor", group: "Arm", port: "B", job: "The eye. It tells the program the colour of the brick below it.", tags: ["eye"] },
  ],
  readouts: w => {
    const last = w.hub.played.at(-1), seen = w.hub.colour("B").colour, k = NOTES.findIndex(n => ({ red: 9, yellow: 7, green: 6, azure: 4, blue: 3, magenta: 1 })[n.colour] === seen);
    return [{ label: "Record", value: `${turns(w).toFixed(1)} turns` }, { label: "Under the eye", value: k < 0 ? "no brick" : NOTES[k].colour }, { label: "Last note", value: last ? NOTES.find(n => n.tone === last.freq)?.name ?? `${last.freq} Hz` : "none" }];
  },
  programs: [
    {
      title: "Play the record", goal: `The record turns at least once, and the hub plays a note for each brick on the outer ring. ${RULES}`,
      desc: "One dictionary says which note each colour is, and another how high each note sounds. The beep and the motor start without await, so the record keeps turning while the note sounds. Swap two colours in NOTES, and the same bricks play another tune.",
      ideas: ["dictionary", "for", "doing two things at once"],
      uses: [{ sig: "NOTES.get(colour)", desc: "looks up what belongs to this colour. None when it isn't in the dictionary: no brick" }, { sig: "sound.beep(tone, ms)", desc: "a tone, so many hertz high. Without await the program goes on while it sounds" }],
      code: `${PRE}BEAT = 450                          # ms for each place

async def main():
    places = 16
    await motor.run_to_absolute_position(ARM, OUTER, 100)
${START}    for place in range(1, places + 1):
        note = NOTES.get(color_sensor.color(EYE))
        if note:
            light_matrix.write(note)
            sound.beep(TONES[note], BEAT - 50)
        else:
            light_matrix.clear()
        ${TURN}
        await runloop.sleep_ms(BEAT)
    light_matrix.clear()

runloop.run(main())
`,
      check: once,
    },
    {
      title: "Learn it by heart", goal: `The record turns once, and the hub makes no sound. Then it plays the outer ring from memory. ${RULES}`,
      desc: "First the program reads all the bricks into a list. After that it doesn't need the record any more, and can play faster than the record turns. Try a BEAT of 150, and one of 800.",
      ideas: ["list", "append", "function that returns something"],
      uses: [{ sig: "tune.append(note)", desc: "puts one more thing at the end of the list" }, { sig: "NOTES.get(colour, \"-\")", desc: "gives \"-\" when the colour isn't in the dictionary" }],
      code: `${PRE}BEAT = 250                          # ms for each place

${READ}async def play(tune):
    for note in tune:
        if note in TONES:
            light_matrix.write(note)
            sound.beep(TONES[note], BEAT - 50)
        await runloop.sleep_ms(BEAT)
    light_matrix.clear()

async def main():
    tune = await read(OUTER, 16)
    await play(tune)

runloop.run(main())
`,
      check: later,
    },
    {
      title: "The whole song", type: "Challenge", goal: `The record turns at least once. The hub plays the outer ring, the inner ring twice, and the outer ring again. ${RULES}`,
      desc: "The song has 48 beats, and only 21 bricks. Its beginning and its end are the same, so they need only one ring. The inner ring has 8 places instead of 16, and its bricks are twice as far apart in degrees. Can you write the four play lines of main() as one loop?",
      ideas: ["function with parameters", "reuse", "parts of a song"],
      uses: [{ sig: "await play(INNER, 8)", desc: "swings the arm to the inner ring and plays its 8 places" }],
      code: `${PRE}BEAT = 450                          # ms for each place

async def play(ring, places):
    await motor.run_to_absolute_position(ARM, ring, 100)
${START}    for place in range(1, places + 1):
        note = NOTES.get(color_sensor.color(EYE))
        if note:
            light_matrix.write(note)
            sound.beep(TONES[note], BEAT - 50)
        else:
            light_matrix.clear()
        ${TURN}
        await runloop.sleep_ms(BEAT)

async def main():
    await play(OUTER, 16)
    await play(INNER, 8)
    await play(INNER, 8)
    await play(OUTER, 16)
    light_matrix.clear()

runloop.run(main())
`,
      check: song,
    },
    {
      title: "Your own tune", type: "Sandbox", goal: "No goal. Lay your own tune with the buttons under the robot, and play with it.",
      desc: "Press a place on the small map to lay another brick there, or none. The program reads both rings. Then it plays the outer one, the inner one an octave higher, and the outer one backwards. An octave higher is twice as many hertz.",
      ideas: ["reversed", "octave", "composing"], uses: [{ sig: "reversed(tune)", desc: "goes through the list from its end to its start" }, { sig: "play(tune, beat, 2)", desc: "the last number multiplies the hertz: 2 is an octave higher" }],
      code: `${PRE}
${READ}async def play(tune, beat, times=1):
    for note in tune:
        if note in TONES:
            light_matrix.write(note)
            sound.beep(TONES[note] * times, beat - 50)
        await runloop.sleep_ms(beat)
    light_matrix.clear()

async def main():
    first = await read(OUTER, 16)
    second = await read(INNER, 8)
    await play(first, 300)
    await play(second, 300, 2)
    await play(reversed(first), 200)

runloop.run(main())
`,
    },
  ],
});
export default recordplayer;
