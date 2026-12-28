import { orient } from "../library/orient";
import { pointAt } from "../library/mech/kit";
import type { Model } from "../library/build";
import { PLASTIC as C } from "../parts/materials";
import { audible } from "../sim/hub";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

// Seen from the front: x to the right, y up, z towards you. Both hands turn round x = 0, y = Y, and the dial has a radius of R.
const Q = Math.PI / 2, Y = 15.5, R = 10;
/** The layers from back to front: posts, board, three layers of gears, the front half of the turntable, the short hand, the long hand and its lock. */
const POST = -4, BOARD = -3, IN = -2, MID = -1, TEETH = 0, TOP = 1, SHORT = 2, LONG = 3, LOCK = 4;
const roll = (a: number): V3 => [0, 0, a];
/** Where an hour is on the dial, and the turn that makes a part's own y point outwards there. */
const hour = (h: number): [number, number] => [R * Math.sin((h * Math.PI) / 6), Y + R * Math.cos((h * Math.PI) / 6)];
const outwards = (h: number) => { const a = (h * Math.PI) / 6, s = Math.sin(a), c = Math.cos(a); return orient([c, -s, 0], [s, c, 0]); };

/** Degrees between two directions, at most half a turn, above 0 when `a` is further clockwise. */
const apart = (a: number, b: number) => ((((a - b + 180) % 360) + 360) % 360) - 180;
/** Where a hand points, clockwise from 12 o'clock, taken from the hand itself. */
const points = (w: World, m: Model, hand: "long" | "short") => { const a = pointAt(w, m, hand, [0, 0, 0]), b = pointAt(w, m, hand, [6, 0, 0]); return ((Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI + 360) % 360; };
/** The time somebody reads: the minute from the long hand, and the hour that puts the short hand nearest to where it is. */
const reads = (long: number, short: number) => {
  const minute = Math.round(long / 6) % 60, off = (h: number) => Math.abs(apart(short, h * 30 + minute / 2));
  return `${Array.from({ length: 12 }, (_, h) => h).reduce((best, h) => (off(h) < off(best) ? h : best)) || 12}:${String(minute).padStart(2, "0")}`;
};

/** The first program: both hands stand where they should for this time. */
const showsTime = (h: number, minute: number) => (w: World, m: Model) => {
  const long = points(w, m, "long"), short = points(w, m, "short"), off = apart(short, h * 30 + minute / 2), time = `${h}:${String(minute).padStart(2, "0")}`, now = reads(long, short);
  if (Math.abs(apart(long, minute * 6)) > 6 || Math.abs(off) > 15) return `The clock shows ${now}. It should show ${time}.`;
  if (Math.abs(off) > 5) return `The long hand is right, but the short hand is ${Math.abs(off).toFixed(0)}° ${off > 0 ? "ahead of" : "behind"} its place for ${time}. There is a shorter way to that time.`;
};
/** How far the long hand has gone at a moment, in degrees, forwards from three o'clock. */
const gone = (w: World, t: number) => w.trail!.when(t)[0];
const LAP = 15, LATE = 12;
/** The second program: one lap in fifteen seconds, all the way at the same pace. */
const keepsTime = (w: World) => {
  const stands = w.trail!.stands, first = stands.find(s => Math.abs(s.at[0]) >= 1), last = stands[stands.length - 1];
  if (!first) return "The long hand hasn't moved.";
  if (first.at[0] < 0) return "The long hand set off backwards.";
  for (let s = 0; s <= LAP; s += 0.25) {
    const at = gone(w, first.t + s), due = (360 * s) / LAP, off = at - due;
    if (first.t + s > w.hub.time + 1e-6 && last.at[0] < 360 - LATE) return `The clock stopped after ${(w.hub.time - first.t).toFixed(1)} s. The long hand had gone ${last.at[0].toFixed(0)}°, and a whole hour is 360°.`;
    if (Math.abs(off) > LATE) return `After ${s.toFixed(1)} s the long hand had gone ${at.toFixed(0)}°. It should have been at ${due.toFixed(0)}°, so the clock is ${off > 0 ? "fast" : "slow"}.`;
  }
};
const WORDS = ["twelve", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven"];
const times = (n: number) => `${n} time${n === 1 ? "" : "s"}`;
/** The third program: at each full hour in turn as many beeps as the hour, none in between, and then it stops. */
const strikes = (w: World, m: Model) => {
  if (w.trail!.full) return "The program ran for so long that the check can't look back at all of it. Let it end sooner, and run it again.";
  const beeps = w.hub.played.filter(audible).map(b => ({ from: b.t, to: b.t + b.ms / 1000, at: gone(w, b.t) })), struck = new Map<number, number>();
  let before = 0;
  for (const [i, b] of beeps.entries()) {
    const laps = Math.round(b.at / 360), off = b.at - laps * 360;
    if (Math.abs(off) > 6) return `The hub beeped while the long hand was ${Math.abs(off).toFixed(0)}° ${off > 0 ? "past" : "before"} the full hour.`;
    if (laps < 1 || laps > 3) return `The hub beeped at ${WORDS[(((laps + 3) % 12) + 12) % 12]} o'clock. It should strike only at four, five and six.`;
    if (laps < before) return `The hub beeped at ${WORDS[laps + 3]} o'clock after it had beeped at ${WORDS[before + 3]}. A clock only goes forwards.`;
    before = laps;
    const next = beeps[i + 1];
    if (next && next.from < b.to + 0.03) return `At ${WORDS[laps + 3]} o'clock two beeps ran into each other, and sounded like one. Leave a short silence after each.`;
    struck.set(laps, (struck.get(laps) ?? 0) + 1);
  }
  for (const laps of [1, 2, 3]) { const n = struck.get(laps) ?? 0; if (n !== laps + 3) return `At ${WORDS[laps + 3]} o'clock the hub beeped ${times(n)}. It should beep ${times(laps + 3)}.`; }
  const now = reads(points(w, m, "long"), points(w, m, "short"));
  if (now !== "6:00") return `At the end the clock shows ${now}. It should stop at 6:00.`;
  const laps = Math.round(gone(w, w.hub.time) / 360);
  if (laps !== 3) return `The long hand went round ${times(laps)}. From three o'clock to six it is 3 times.`;
};

const START = "It starts at three o'clock.";
const LIGHTS = "light_matrix.set_orientation(orientation.LEFT)      # upright for you, not for the hub\n";

export const deskclock = robot({
  id: "deskclock", name: "One-motor clock", time: "about 60 min", level: "Intermediate",
  blurb: "One motor turns both hands, and gears make the short one almost twelve times slower. The program sets it, keeps its time and strikes the hours.",
  build: b => {
    b.step("Hub and posts", "The hub is the foot, and two tall beams stand at its back.",
      ["Lay the hub flat, light matrix up. Turn it so that ports B, D and F face you. This side is the front of the clock. Left and right in these steps are yours, as you look at it from there.",
        "The back of the hub has a column of three holes near each end. Push 2 black pins into each column: into the top hole and the middle one.",
        "Hold a black Beam 15 upright and press its two lowest holes onto the pins on the left. Do the same on the right."],
      { check: "Both posts stand straight, and are equally high.", tip: "<b>Two pins</b> in each post keep it from tipping over like the hand of a clock." });
    b.add("hub", [0, 2, 0], {}, "hub");
    for (const x of [-4, 4]) { for (const y of [1.5, 2.5]) b.pin([x, y, -3.5]); b.beam(15, [x, 1.5, POST], roll(Q), C.black, x < 0 ? "postL" : "postR"); }

    b.step("Board", "Three beams across the posts carry the motor and all the gears.",
      ["Count the holes of each post from the top. Push a black pin into the front of the 1st, the 3rd and the 5th, on the left and on the right.",
        "Press a magenta Beam 11 onto each pair of pins, with its 2nd hole from the left and its 2nd from the right."],
      { check: "The three beams are level. They stick out one hole past each post, and there is a gap one hole high between them." });
    for (const y of [Y, Y - 2, Y - 4]) { for (const x of [-4, 4]) b.pin([x, y, -3.5]); b.beam(11, [-5, y, BOARD], roll(0), C.magenta, y === Y ? "board" : y === Y - 2 ? "row2" : "row3"); }

    b.step("Corners", "An L-beam at each end makes the board stiff. Four long pins stick out for the turntable.",
      ["On the left, push the short end of a blue long pin into the front of the 1st and the 3rd hole of the top beam, up to its ring. Push a black pin into the front of the 1st hole of each of the other two beams.",
        "Press an azure L-beam 3×5 onto these four pins: its corner on the 1st hole of the top beam, its short leg pointing right along that beam, and its long leg pointing down. The blue pins stick out one hole at the front.",
        "Do the same at the right end, as a mirror image."],
      { check: "Four blue pins stick out of the front in one row: two on the left and two on the right." });
    for (const s of [-1, 1]) {
      b.add("lbeam", [5 * s, Y, IN], { rot: s > 0 ? [0, 0, Math.PI] : [Math.PI, 0, 0], args: { a: 3, b: 5, color: C.azure } }, s < 0 ? "cornerL" : "cornerR");
      b.longPin([3 * s, Y, IN]).longPin([5 * s, Y, IN]).pin([5 * s, Y - 2, -2.5]).pin([5 * s, Y - 4, -2.5]);
    }

    b.step("Motor and long axle", "The motor turns a long axle that will carry the long hand.",
      ["Push 2 black pins into the back of the middle beam, into the holes left and right of its middle one. Press a yellow Beam 3 onto them.",
        "Push 2 black pins into the front of the lowest beam: one into the hole left of its middle one, the other into the 2nd hole right of it. Press the 1st and the 4th hole of a magenta Beam 5 onto them.",
        "Turn the rotor of the large motor until its two small marks are in line: one on the edge of the rotor, the other on the end of the motor next to it. This is the zero of the motor.",
        "Push the short end of a blue long pin into the hole on each side of the rotor, up to its ring. Two holes of each pin stick out. Hold the motor behind the board with its cable end up, and press the two pins into the top beam, so that the rotor is behind the middle hole.",
        "Push a yellow Axle 11 from the front through this hole and 3 holes deep into the rotor, until 7 holes of it stick out in front of the beam. Slide a black 12-tooth gear onto it, up to the beam."],
      { check: "The axle turns with the rotor, and the marks are in line again when you stop.", tip: "<b>Two beams for each axle.</b> The extra beams give the next axles a second hole to turn in, so they can't lean." });
    b.beam(3, [-1, Y - 2, POST], roll(0), C.yellow, "bearing2").pin([-1, Y - 2, -3.5]).pin([1, Y - 2, -3.5]);
    b.beam(5, [-1, Y - 4, IN], roll(0), C.magenta, "bearing3").pin([-1, Y - 4, -2.5]).pin([2, Y - 4, -2.5]);
    b.add("motorL", [0, Y, -4.5], { rot: roll(-Q), args: { port: "A" } }, "motor").longPin([-2, Y, POST]).longPin([2, Y, POST]);
    b.axle(11, [0, Y, -1]).gear(12, [0, Y, IN], "in");

    b.step("Slow gears", "Three axles take the turn of the long axle and make it slower.",
      ["Push a grey Axle 5 through the middle hole of the second beam. Put a bush on its back end, up to the yellow beam. Slide a tan 20-tooth gear onto its front, up to the beam, and a black 12-tooth gear in front of it.",
        "Push a black Axle 4 through the middle hole of the lowest beam and the hole of the Beam 5 in front of it. Put a bush on its back end. Slide a tan 20-tooth gear onto its front.",
        "Push a grey Axle 5 through the 3rd hole to the right of that one, through both beams. Put a bush on its back end. Slide a grey 28-tooth gear onto its front, and a tan 20-tooth gear in front of it."],
      { mechanism: "clock", check: "Turn the long axle by hand: all the gears turn. Stop with the marks of the motor in line.", tip: "<b>The gear in between</b> doesn't change the speed. It changes the direction, so that both hands go the same way round." });
    b.axle(5, [0, Y - 2, -3]).bush([0, Y - 2, -5]).gear(20, [0, Y - 2, IN], "first").gear(12, [0, Y - 2, MID]);
    b.axle(4, [0, Y - 4, -2.5]).bush([0, Y - 4, POST]).gear(20, [0, Y - 4, MID], "between");
    b.axle(5, [3, Y - 4, -2]).bush([3, Y - 4, POST]).gear(28, [3, Y - 4, MID], "last").gear(20, [3, Y - 4, TEETH]);

    b.step("Turntable", "Its toothed half will carry the short hand, and the long axle runs through its open middle.",
      ["Lay the turntable with 60 teeth on the table, teeth up. The half below, without teeth, has a bar with three holes on two sides. Push 2 black pins into the outer holes of each bar, and press a magenta block 3×3 onto each pair.",
        "Turn the toothed half until its own two bars lie above the bars below.",
        "Hold the turntable in front of the board, a block on the left and one on the right. Slide it over the long axle, and press the blocks onto the four blue pins. The teeth have to slip in between the teeth of the gear at the front: turn the toothed half a little until they do."],
      { check: "The marks of the motor are still in line, and the two front bars stand left and right. Turn the long axle by hand: the toothed half follows slowly, the same way round. Turn it back." });
    b.add("turntable", [0, Y, TEETH], { rot: roll(Q), args: { teeth: 60 } }, "table");
    for (const s of [-1, 1]) { b.add("block3", [4 * s, Y, MID], { rot: roll(Q) }, s < 0 ? "holdL" : "holdR"); for (const y of [-1, 1]) b.pin([2.5 * s, Y + y, MID], "x"); }

    b.step("Lower half of the dial", "Two curved racks hang on a beam across the posts.",
      ["Push a black pin into the front of the 9th hole of each post, counted from the top. Press the 3rd hole from each end of an azure Beam 13 onto them.",
        "Each curved rack has 11 holes. The 1st, the middle one and the last are crosses. Push a black pin into the last hole of the beam on the right. Hold a rack so that it curves from below the middle of the clock out to the right, and press its 5th hole, counted from the lower end, onto the pin.",
        "On the left, push the short end of a blue long pin into the front of the last hole of the beam, up to its ring, and slide a black Beam 1 onto it. Hold a second rack as the mirror image of the first, one layer nearer to you, and press its 5th hole from the lower end onto the pin.",
        "At the bottom the cross holes of the two racks lie one behind the other. Push a yellow Axle 3 through both until it is level at the back. Press the cross hole of an azure Beam 2 onto its front, pointing up."],
      { check: "The two racks make half a circle, and the hands' axle is in the middle of it.", tip: "<b>The Beam 1</b> fills the gap behind the left rack, because the right one lies one layer further back." });
    b.beam(13, [-6, Y - 8, BOARD], roll(0), C.azure, "rail").pin([-4, Y - 8, -3.5]).pin([4, Y - 8, -3.5]);
    b.add("qrack", [0, Y, IN], { rot: roll(Math.PI), args: { color: C.black } }, "dial4").pin([6, Y - 8, -2.5]);
    b.add("qrack", [0, Y, MID], { rot: roll(Q), args: { color: C.black } }, "dial7").add("beam", [-6, Y - 8, IN], { args: { n: 1, color: C.black } }).longPin([-6, Y - 8, IN]);
    const quarter = (h: number) => { const [x, y] = hour(h); b.axle(3, [x, y, -1]); if (h === 12) b.gear(20, [x, y, TEETH], "mark12"); else b.add("beam2", [x, y, TEETH], { rot: roll(h === 9 ? 0 : h === 6 ? Q : Math.PI), args: { color: C.azure } }, `mark${h}`); };
    quarter(6);

    b.step("Upper half of the dial", "Two more racks close the circle.",
      ["Hold a rack at the top left, behind the end of the lower left one. Hold another at the top right, in front of the end of the lower right one. At the top the right one lies in front of the left one.",
        "Push a yellow Axle 3 through the two cross holes on the left, one on the right, and one at the top. Each is level at the back and sticks out one hole at the front.",
        "On the left and on the right, press the cross hole of an azure Beam 2 onto the axle. It points to the middle of the clock.", "At the top, put a tan 20-tooth gear on the axle. It marks twelve o'clock."],
      { check: "The dial is a whole circle and doesn't wobble.", tip: "<b>Axles in cross holes</b> can't turn, so four quarter circles become one stiff ring." });
    b.add("qrack", [0, Y, IN], { args: { color: C.black } }, "dial10").add("qrack", [0, Y, MID], { rot: roll(-Q), args: { color: C.black } }, "dial1");
    for (const h of [9, 3, 12]) quarter(h);

    const marks = (list: number[]) => { for (const h of list) { const [x, y] = hour(h), z = h < 3 || (h > 6 && h < 9) ? MID : IN; b.pin([x, y, z + 0.5]).add("crossBlockP", [x, y, z + 1], { rot: outwards(h) }, `mark${h}`); } };
    b.step("Marks on the right", "Red blocks stand for one, two, four and five o'clock.",
      ["Count the holes of a rack from either end. Push a black pin into the front of the 4th and the 8th hole of both racks on the right.",
        "Press the middle hole of a red cross block 1×3 with two pin holes onto each pin. Its cross hole points away from the middle of the clock."],
      { check: "Between twelve and six there are five marks, all equally far apart." });
    marks([1, 2, 4, 5]);
    b.step("Marks on the left", "The same for seven, eight, ten and eleven.",
      ["Push a black pin into the front of the 4th and the 8th hole of both racks on the left.", "Press a red cross block onto each pin, as on the right."],
      { check: "Count the marks all the way round: the gear, three azure beams and eight red blocks make twelve." });
    marks([7, 8, 10, 11]);

    b.step("Hands", "The short hand sits on the turntable, and the long one on the motor's axle.",
      ["Push 2 black pins into the outer holes of the turntable's front bar on the right, and press a magenta block 3×3 onto them.",
        "Push 2 black pins into the front of the block: into the middle of its left side and the middle of its right side. Slide a black Beam 9 over the long axle with its 2nd hole, and press its 5th and 7th hole onto the pins. It points to three o'clock.",
        "Pin an azure Beam 2 to the front of a magenta Beam 11 on the table: its round hole on the 3rd hole of the long beam, its cross hole over the 2nd.",
        "Check that the marks of the motor are in line. Push both onto the end of the long axle, with the long end pointing straight up, until the end of the axle is level with the front of the Beam 2."],
      { check: "It is three o'clock: the long hand points at the gear, and the short hand at the beam on the right, to within about 3 degrees. How exact it is depends on which teeth met. Turn the long hand once round by hand. The short hand moves on by one hour. Turn it back.", tip: "<b>One centre, two speeds.</b> The long axle is locked in the cross hole of the Beam 2. In the round hole of the short hand it turns freely." });
    b.add("block3", [4, Y, TOP], { rot: roll(Q) }, "carrier").pin([2.5, Y - 1, TOP], "x").pin([2.5, Y + 1, TOP], "x");
    b.beam(9, [-1, Y, SHORT], roll(0), C.black, "short").pin([3, Y, 1.5]).pin([5, Y, 1.5]);
    b.beam(11, [0, Y - 1, LONG], roll(Q), C.magenta, "long").add("beam2", [0, Y, LOCK], { rot: roll(Q), args: { color: C.azure } }, "lock").pin([0, Y + 1, 3.5]);
  },
  upright: ["long"],
  still: [1, 2, 4, 5, 7, 8, 10, 11].map(h => `mark${h}`),
  trail: ["A"],
  camera: { pos: [8, 20, 47], target: [0, 13, -1] },
  done: "Every part is in. Before every run turn the long hand by hand until it is three o'clock: the short hand points to the right, and the long hand straight up. The motor can't feel which hour it is, so every program begins by calling this place three o'clock.",
  demos: [
    { from: "Slow gears", caption: "The motor turns the long axle, and the gears make it slower.", code: "await motor.run_for_degrees(port.A, 720, 240)" },
    { from: "Hands", caption: "One lap of the long hand moves the short one on by an hour.", code: "for hour in range(3):\n    await motor.run_for_degrees(port.A, 360, 240)\n    await runloop.sleep_ms(600)" },
  ],
  controls: [{ port: "A", label: "Long hand, motor A", min: -2160, max: 2160, from: "Motor and long axle" }],
  components: [
    { name: "Hub", group: "Stand", job: "The computer, the battery and the foot. It counts the time and beeps the hours.", tags: ["hub"] },
    { name: "Posts and board", group: "Stand", job: "Hold the motor, the gears and the dial. The two L-beams keep them square.", tags: ["postL", "postR", "board", "row2", "row3", "cornerL", "cornerR", "bearing2", "bearing3", "rail"] },
    { name: "Motor", group: "Works", port: "A", job: "Turns the long hand directly, and the short one through the gears." },
    { name: "Slow gears", group: "Works", job: "Three pairs of gears make the turn slower: 12 to 20 teeth, 12 to 28, and 20 to 60. Together that is 11⅔ to 1.", steps: ["Slow gears"] },
    { name: "Turntable", group: "Works", job: "Carries the short hand round the long axle. Its back half is pinned to the board.", tags: ["table", "holdL", "holdR"] },
    { name: "Dial", group: "Face", job: "Four curved racks in a circle, with a mark for every hour. The gear is at twelve.", steps: ["Lower half of the dial", "Upper half of the dial", "Marks on the right", "Marks on the left"] },
    { name: "Short hand", group: "Face", job: "Shows the hour. It is pinned to the turntable.", tags: ["short", "carrier"] },
    { name: "Long hand", group: "Face", job: "Shows the minutes. It is locked to the motor's axle.", tags: ["long", "lock"] },
  ],
  readouts: (w, m) => { const long = points(w, m, "long"), short = points(w, m, "short"); return [{ label: "The clock shows", value: reads(long, short) }, { label: "Long hand", value: `${long.toFixed(0) === "360" ? 0 : long.toFixed(0)}°` }, { label: "Short hand", value: `${short.toFixed(0)}°` }]; },
  programs: [
    {
      title: "Set the time", goal: `Set the clock to 1:20. ${START} At the end the long hand is within 6 degrees of its place, and the short hand within 5.`,
      desc: "The program works out how many minutes it is from three o'clock to the time you want. The dial begins again after twelve hours, so there is always a second way, backwards. The shorter one is quicker, and also more exact: the gears make 11⅔ to 1 and not 12 to 1, so the short hand goes almost one degree too far for every hour, whichever way it turns. Try your own time in HOUR and MINUTE. The check only knows 1:20.",
      ideas: ["hours and minutes", "remainder", "the shorter way"],
      uses: [{ sig: "motor.reset_relative_position(port, 0)", desc: "from now on the motor counts its degrees from here" }, { sig: "(minutes + 360) % 720 - 360", desc: "takes away whole rounds of 720 minutes, until what is left lies between 6 hours back and 6 hours on" }, { sig: "motor.run_to_relative_position(port, position, speed)", desc: "turns to this many degrees, over more than one lap if it has to" }],
      code: `from hub import port
import motor, runloop

HOUR, MINUTE = 1, 20

async def main():
    motor.reset_relative_position(port.A, 0)    # here it is three o'clock
    minutes = (HOUR - 3) * 60 + MINUTE          # from three o'clock to the new time
    minutes = (minutes + 360) % 720 - 360       # the shorter way round
    print(minutes, "minutes from three o'clock")
    await motor.run_to_relative_position(port.A, minutes * 6, 500)

runloop.run(main())
`,
      check: showsTime(1, 20),
    },
    {
      title: "Keep time", goal: `The first hour goes by in 15 seconds: the long hand goes once round, at the same pace all the way. It is never more than 12 degrees fast or slow, which is two minutes. ${START}`,
      desc: "The hub has a clock of its own that counts thousandths of a second. The program looks at it again and again, and moves the long hand on when the next minute is due. If it only waited a quarter of a second after each step, the time for the step itself would come on top, and the clock would soon be slow. With FASTER = 1 it runs like a real clock, for one hour.",
      ideas: ["real time", "while", "errors that add up"],
      uses: [{ sig: "time.ticks_ms()", desc: "the hub's own clock, in thousandths of a second" }, { sig: "time.ticks_diff(end, start)", desc: "how much time has gone by between two of these" }, { sig: "while passed(start) < minute * 60000:", desc: "a minute has 60000 thousandths of a second" }],
      code: `from hub import port
import motor, runloop, time

FASTER = 240      # how many times faster than a real clock

def passed(start):
    return time.ticks_diff(time.ticks_ms(), start) * FASTER

async def main():
    motor.reset_relative_position(port.A, 0)
    start = time.ticks_ms()
    for minute in range(1, 61):
        while passed(start) < minute * 60000:
            await runloop.sleep_ms(10)
        await motor.run_to_relative_position(port.A, minute * 6, 300)
    print("One hour took", time.ticks_diff(time.ticks_ms(), start), "ms")

runloop.run(main())
`,
      check: keepsTime,
    },
    {
      title: "Strike the hours", goal: `The clock goes from three o'clock to six. At four, five and six the hub beeps as many times as the hour, with a short silence between the beeps, and it doesn't beep at any other time. The clock stops at six.`,
      desc: "Many clocks ring a bell every hour, so that you can hear the time from another room. The function strike does that with beeps, and counts them on the lights of the hub. After twelve o'clock comes one o'clock: the sign % gives the remainder of a division and takes care of it. Change the 3 in range(3) to 12 and listen to half a day. From ten on, the lights of a real hub only have time for the first figure.",
      ideas: ["function", "loop in a loop", "remainder"],
      uses: [{ sig: "async def strike(times):", desc: "a function that is told how often to beep, and may wait" }, { sig: "hour = hour % 12 + 1", desc: "4 after 3, and 1 after 12" }, { sig: "sound.beep(tone, ms)", desc: "beeps without waiting for the end, so the wait after it has to be longer than the beep" }],
      code: `from hub import light_matrix, port, sound
import motor, orientation, runloop

${LIGHTS}
async def strike(times):
    for beep in range(times):
        light_matrix.write(str(beep + 1))       # count along
        sound.beep(523, 200)
        await runloop.sleep_ms(450)

async def main():
    hour = 3
    motor.reset_relative_position(port.A, 0)
    for lap in range(3):
        await motor.run_to_relative_position(port.A, (lap + 1) * 360, 200)
        hour = hour % 12 + 1
        await strike(hour)

runloop.run(main())
`,
      check: strikes,
    },
    {
      title: "Your own clock", type: "Sandbox", goal: "No goal. Type in the time it is now, set FASTER to 1, and it is a clock for your desk.",
      desc: "This one never ends: press Stop when you have seen enough. It takes the shorter way at every step, so every twelve hours, at nine o'clock, it turns back twelve laps. The short hand is then about 5 degrees behind instead of 5 ahead, and it never gets worse than that. Make it beep at bedtime, or count down to your birthday.",
      ideas: ["anything"], uses: [{ sig: "passed // 60000", desc: "whole minutes: a division without the rest" }],
      code: `from hub import port
import motor, runloop, time

HOUR, MINUTE = 10, 8      # the time now
FASTER = 60               # 1 is a real clock

def degrees(minutes):     # from three o'clock, the shorter way round
    return ((minutes + 360) % 720 - 360) * 6

async def main():
    motor.reset_relative_position(port.A, 0)
    begin = (HOUR - 3) * 60 + MINUTE
    await motor.run_to_relative_position(port.A, degrees(begin), 700)
    start = time.ticks_ms()
    while True:
        passed = time.ticks_diff(time.ticks_ms(), start) * FASTER
        await motor.run_to_relative_position(port.A, degrees(begin + passed // 60000), 700)
        await runloop.sleep_ms(50)

runloop.run(main())
`,
    },
  ],
});
export default deskclock;
