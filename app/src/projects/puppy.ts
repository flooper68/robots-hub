import { meet, Q, type XY } from "../library/build";
import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import type { V3 } from "./types";
import { robot } from "./build";

/**
 * A long, low puppy on two big wheels. One large motor lies flat behind its nose and turns a crossbar from side to side.
 * Two long links take the crossbar's turn to the tail behind the hub, and two short ones to the ears in front.
 * x points forwards, z to the puppy's right. T is the top of the motor.
 */
const Y = 3.5, SIDES = [1, -1], MX = 7, T = 6, EAR = 13, BACK = -6, REACH = 6;
/** How far the motor may turn each way. Much further, and the links to the ears would come too close to the long ones. */
export const WAG = 20;
const GREEN = "#00852b";
/** So many degrees both wheels turn for one whole turn on the spot, and so many mm they roll for one degree. */
const SPIN = 969, ROLL = (Math.PI * 56) / 360;
/** A flat beam, holes up, that runs this way as seen from above. */
const flat = (dx: number, dz: number): V3 => { const l = Math.hypot(dx, dz); return orient([dx / l, 0, dz / l], [dz / l, 0, -dx / l]); };

type What = "wag" | "round" | "back" | "walk";
const DID: Record<What, string> = { wag: "wagged", round: "turned round", back: "rolled back", walk: "walked forwards" };
/** The trick that belongs to each card, and how the page says it. */
const TRICKS: { what: What; colour: string; should: string }[] = [{ what: "wag", colour: "green", should: "wag" }, { what: "round", colour: "blue", should: "turn round once" }, { what: "back", colour: "red", should: "roll back" }];
/** So much makes a trick: degrees of the tail, degrees of a wheel on the spot, and degrees of a wheel straight on. */
const ENOUGH: Record<What, number> = { wag: 3 * WAG, round: SPIN * 0.85, back: 100, walk: 100 };
/** What the puppy has done, one trick after the other. A short rest ends a trick, and so does the next card, so two of the same kind count as two. */
const tricks = (w: World) => {
  const out: { what: What; from: number; to: number; sum: number }[] = [], s = w.trail!.stands;
  for (let i = 1; i < s.length; i++) {
    const [a, b, c] = s[i].at.map((v, k) => v - s[i - 1].at[k]), wheels = Math.abs(a) + Math.abs(b), last = out[out.length - 1];
    const what: What = wheels < 0.5 ? "wag" : Math.abs(a + b) > Math.abs(b - a) ? "round" : b > a ? "walk" : "back", sum = what === "wag" ? Math.abs(c) : wheels / 2;
    if (last?.what === what && s[i].t - last.to < 0.35 && !w.cardsSeen.some(x => x.t > last.to && x.t <= s[i].t)) { last.to = s[i].t; last.sum += sum; } else out.push({ what, from: s[i].t, to: s[i].t, sum });
  }
  return out.filter(x => x.sum >= ENOUGH[x.what]);
};
/** Whether each card that it has seen brought its trick. `late`: only after the last of them. */
const obeys = (w: World, least: number, late = false) => {
  const seen = w.cardsSeen, did = tricks(w);
  if (seen.length < least) return `The puppy has seen ${seen.length === 1 ? "1 card" : `${seen.length} cards`}. It takes ${least}.`;
  for (const [k, { t, no }] of seen.entries()) {
    const { what, colour, should } = TRICKS[no], now = did[k], from = late ? seen[seen.length - 1].t : t, to = late ? Infinity : seen[k + 1]?.t ?? Infinity;
    if (now && now.from < from) return late ? "It did a trick before it had seen all the cards." : `It ${DID[now.what]} before card ${k + 1} came.`;
    if (!now || now.from >= to) return `Card ${k + 1} was ${colour}. The puppy should ${should}, and it did no whole trick.`;
    if (now.what !== what) return `Card ${k + 1} was ${colour}. The puppy should ${should}, and it ${DID[now.what]}.`;
    if (what === "round" && now.sum > SPIN * 1.3) return `Card ${k + 1} was blue. The puppy should turn round once, and it turned further.`;
  }
  return did.length > seen.length ? `It did ${did.length} tricks for ${seen.length} cards.` : undefined;
};
/** How often the tail has been at least 12° over to one side and then to the other. */
const swings = (w: World) => { let side = 0, n = 0; for (const { at: [, , c] } of w.trail!.stands) if (Math.abs(c) >= 12 && Math.sign(c) !== side) { side = Math.sign(c); n++; } return n; };
const tooFar = (w: World) => (w.trail!.stands.some(s => Math.abs(s.at[2]) > WAG + 2) ? `The motor went further than ${WAG}°. On the real puppy the links to the ears would come too close to the long ones.` : undefined);
/** The walk with a wagging tail: until red, without a rest. */
const strolls = (w: World) => {
  const s = w.trail!.stands, red = w.cardsSeen.find(c => TRICKS[c.no].what === "back"), start = s.findIndex((x, i) => i > 0 && x.at[1] - x.at[0] > 2);
  if (start < 0) return "The puppy hasn't walked forwards.";
  if (!red) return "It hasn't seen the red card yet.";
  const far = (x: { at: number[] }) => ((x.at[1] - x.at[0]) / 2) * ROLL, then = w.trail!.when(red.t), way = far({ at: then }), after = far(s[s.length - 1]) - way;
  if (way < 100) return `It had walked only ${Math.max(0, Math.round(way / 10))} cm when the red card came. Hold it up later.`;
  if (after > 30) return `It walked ${Math.round(after / 10)} cm further after the red card.`;
  if (after < -30) return `It rolled ${Math.round(-after / 10)} cm back after the red card.`;
  let foot = s[start].t, tail = foot, [, footAt, tailAt] = s[start].at;
  for (let i = start; i < s.length && s[i].t <= red.t; i++) {
    if (Math.abs(s[i].at[1] - footAt) >= 0.4) { foot = s[i].t; footAt = s[i].at[1]; }
    if (Math.abs(s[i].at[2] - tailAt) >= 0.4) { tail = s[i].t; tailAt = s[i].at[2]; }
    if (s[i].t - foot > 0.5) return "It stopped walking before the red card came.";
    if (s[i].t - tail > 0.8) return "The tail stood still while the puppy walked.";
  }
  return red.t - foot > 0.5 ? "It stopped walking before the red card came." : red.t - tail > 0.8 ? "The tail stood still while the puppy walked." : undefined;
};

const PRE = `from hub import port
import color, color_sensor, motor, motor_pair, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)

`;
const MOVES = `async def wag():
    for n in range(3):
        await motor.run_to_absolute_position(port.C, ${WAG}, 300)
        await motor.run_to_absolute_position(port.C, -${WAG}, 300)
    await motor.run_to_absolute_position(port.C, 0, 300)

async def turn_round():
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, ${SPIN}, 100, velocity=500)

async def back_off():
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, -200, 0, velocity=300)

TRICKS = {color.GREEN: wag, color.BLUE: turn_round, color.RED: back_off}

card = color.UNKNOWN

def card_there():
    return color_sensor.color(port.D) in TRICKS

def card_gone():
    return color_sensor.color(port.D) != card

`;

export const puppy = robot({
  id: "puppy", name: "Puppy", time: "about 60 min", level: "Intermediate",
  blurb: "One motor wags its tail and flaps its ears. Two more roll it along, and its nose is a colour sensor: every coloured card means a different trick.",
  build: b => {
    const long = (pos: V3, s: number) => b.add("longPin", pos, s < 0 ? { rot: [0, Math.PI, 0] } : {});
    b.base({ front: false });

    b.step("Tail motor", "A large motor lies flat in front of the hub, between the side beams. It will move the tail and the ears.",
      ["On each long side, a large motor has a row of holes near its bottom. Push a black pin into the two outer holes of this row, on both sides.",
        "Press a black Beam 9 onto the two pins on each side: its first and its last hole. The beams are now level with the bottom of the motor.",
        "Turn the rotor until the small mark on it is in line with the one on the motor. That is the motor's zero, and later the hub will hide the marks. Don't turn it again until the crossbar is on.",
        "Check that the hub is charged: its socket will be behind the motor.",
        "Slide the motor between the side beams from the front, rotor up and next to the hub, cable end to the front, until the third hole from the back of each Beam 9 is in line with the front hole of the side beam. It is a snug fit.",
        "From outside, push the long ends of two long pins through the two front holes of each side beam and through the Beam 9, up to the ring.",
        "Press a yellow Beam 3 onto the two short ends on each side, sticking out one hole to the back."],
      { check: "The motor doesn't move, and its rotor looks up, right in front of the hub.", tip: "<b>Long pins</b> have a ring one hole from their short end. The long end reaches through two beams." });
    b.add("motorL", [MX, T, 0], { rot: orient([-1, 0, 0], [0, 0, 1]), args: { port: "C" } }, "wagger");
    for (const s of SIDES) {
      b.beam(9, [MX - 1, Y, s * 3], [0, 0, 0], C.black, s > 0 ? "sideR" : "sideL");
      for (const x of [MX - 1, MX + 7]) b.pin([x, Y, s * 2.5]);
      for (const x of [MX, MX + 1]) long([x, Y, s * 4], s);
      b.beam(3, [MX - 1, Y, s * 5], [0, 0, 0], C.yellow);
    }

    b.step("Nose", "A colour sensor looks forwards from the front of the puppy.",
      ["Hold a yellow Beam 3 upright against each side of the colour sensor. Push the long ends of two long pins through its top and its bottom hole into the sensor, up to the ring.",
        "On each long side of the motor, push a black pin into the upper hole nearest the cable.",
        "Hold the sensor in front of the motor, looking forwards. On the right, press an azure L-beam 3×5 on from outside: its short leg hangs down over both short pin ends of the sensor, and its long leg points back along the motor. The fourth hole of the long leg goes onto the black pin.",
        "Do the same on the left."],
      { check: "The sensor looks forwards. It can still tip up and down; the front legs will hold it.", tip: "Press the L-beams on <b>one after the other, from outside</b>. Once both are on the sensor, they can't be pushed over the pins of the motor any more." });
    b.add("colour", [17, Y + 1, 0], { args: { port: "D" } }, "nose");
    for (const s of SIDES) {
      for (const y of [Y, Y + 2]) long([17, y, s * 2], s);
      b.beam(3, [17, Y, s * 2], [0, 0, Q], C.yellow);
      b.add("lbeam", [17, Y + 2, s * 3], { rot: orient([0, -1, 0], [-1, 0, 0]), args: { a: 3, b: 5, color: C.azure } }, s > 0 ? "jawR" : "jawL").pin([14, Y + 2, s * 2.5]);
    }

    b.step("Front legs", "Two legs with smooth paws carry the front. They have no wheels.",
      ["On each side, push a black pin into the last hole of the azure L-beam's long leg, and one into the second hole from the front of the Beam 9 below it.",
        "Press an azure Beam 7 upright onto both pins: its second and its fourth hole from the top. Three holes hang below."],
      { check: "Both wheels and both paws touch the table. When you push the puppy, the paws slide.", tip: "On the spot, a puppy with wheels in front would have to drag them sideways, and rubber grips. <b>Smooth paws slide</b> in every direction." });
    for (const s of SIDES) { b.beam(7, [EAR, 0.5, s * 4], [0, 0, Q], C.azure, s > 0 ? "legR" : "legL"); for (const y of [Y, Y + 2]) b.pin([EAR, y, s * 3.5]); }

    b.step("Crossbar", "This beam turns with the rotor. The tail and both ears will hang on it.",
      ["Push a black pin into the rotor's left and into its right hole.",
        "Press a magenta Beam 11 across onto the pins: its fifth and its seventh hole. The middle hole lies over the middle of the rotor."],
      { mechanism: "crank", check: "The beam lies straight across and sticks out as far to the left as to the right." });
    b.beam(11, [MX, T + 1.5, -5], flat(0, 1), C.magenta, "bar");
    for (const z of [-1, 1]) b.pin([MX, T + 1, z], "y");

    b.step("Tail", "A second crossbar behind the hub, like the first one. The tail sits on it.",
      ["The back of the hub has two columns of three holes. Push a black pin into the top and the middle hole of each.",
        "Press a grey H-frame 3×5 onto the four pins, so that its top is level with the top of the hub. The crosspiece now has three holes that point up.",
        "Push the long end of a smooth long pin through a black Beam 1 and down into the middle one of them, up to the ring.",
        "Hang the middle hole of a magenta Beam 11 on the short end, across like the first one.",
        "Lay a black T-beam 3×3 on top, its stem pointing back, and pin its two outer holes to the beam with black pins.",
        "Lay a yellow bent beam on top of the stem, its long part along it, the bend at the back and the bent end pointing to the right. Pin its second and its third hole to the stem's two holes."],
      { check: "The tail swings freely from side to side." });
    b.add("hframe", [BACK, 5.5, 0], { rot: orient([0, 1, 0], [0, 0, 1]) }, "rump");
    for (const z of [-2, 2]) for (const y of [4.5, 5.5]) b.pin([-5.5, y, z], "x");
    b.beam(1, [BACK, T + 0.5, 0], [Q, 0, 0]).add("smoothLongPin", [BACK, T + 0.5, 0], { rot: [-Q, 0, 0] });
    b.beam(11, [BACK, T + 1.5, -5], flat(0, 1), C.magenta, "tailBar");
    b.add("tbeam", [BACK, T + 2.5, 0], { rot: orient([-1, 0, 0], [0, 0, 1]) }, "tailT");
    for (const z of [-1, 1]) b.pin([BACK, T + 2, z], "y");
    b.add("bent", [BACK, T + 3.5, 0], { rot: orient([-1, 0, 0], [0, 0, 1]), args: { kind: "7-3" } }, "tail");
    for (const x of [1, 2]) b.pin([BACK - x, T + 3, 0], "y");

    b.step("Long links", "Two beams of the same length join the two crossbars, so the tail turns exactly as far as the motor.",
      ["Push a smooth light grey pin into both end holes of each crossbar, from above. Hold the crossbar from below while you press.",
        "Press a black Beam 15 onto the pins on the right: its first hole in front, its last but one at the back.", "Do the same on the left."],
      { mechanism: "pcrank", check: "Turn the front crossbar by hand. The tail turns the same way, and the two bars stay parallel." });
    const holes = MX - BACK;
    for (const s of SIDES) { b.beam(15, [MX, T + 2.5, s * 5], flat(-1, 0), C.black, s > 0 ? "linkR" : "linkL"); for (const x of [MX, MX - holes]) b.add("smoothPin", [x, T + 2, s * 5], { rot: [Q, 0, 0] }); }

    const ear = (s: number) => {
      // from above: x forwards, z to the right. The ear turns on the motor's own hole and hangs on the crossbar by a link
      const p: XY = [EAR, s * 2], o: XY = [MX, s * 3], k = meet(o, REACH, p, 2, s as 1 | -1), d: XY = [(k[0] - p[0]) / 2, (k[1] - p[1]) / 2], hole = (n: number, y: number): V3 => [p[0] + n * d[0], y, p[1] + n * d[1]];
      return { o, k, d, hole };
    };
    b.step("Ears", "Each ear is a beam that turns on top of the motor. A short link joins it to the crossbar.",
      ["On top of the motor, each side has two free holes in front of the crossbar. Push the long end of a smooth long pin through a black Beam 1 and into the one nearer the nose, up to the ring.",
        "Hang an azure Beam 7 on each short end by its first hole, pointing out to the side.",
        "Push a smooth light grey pin from above into the third hole of each azure beam, counted from the inner end, and into the crossbar's third hole from each end. Hold the beams from below while you press.",
        "Press an azure Beam 7 onto these two pins on each side, with its two end holes."],
      { mechanism: "lever", check: "When you turn the crossbar, one ear swings forwards and the other one back." });
    for (const s of SIDES) {
      const { o, k, d, hole } = ear(s);
      b.add("smoothLongPin", hole(0, T + 0.5), { rot: [-Q, 0, 0] }).beam(1, hole(0, T + 0.5), [Q, 0, 0]);
      b.add("beam", hole(0, T + 1.5), { rot: flat(d[0], d[1]), args: { n: 7, color: C.azure } }, s > 0 ? "earR" : "earL");
      b.beam(7, [o[0], T + 2.5, o[1]], flat(k[0] - o[0], k[1] - o[1]), C.azure, s > 0 ? "earLinkR" : "earLinkL");
      for (const q of [o, k]) b.add("smoothPin", [q[0], T + 2, q[1]], { rot: [Q, 0, 0] });
    }

    b.step("Floppy ears", "An L-beam hangs down from the end of each ear.",
      ["Press a grey cross block with 4 pins onto the outer end of each ear, with two of its pins in the last hole and the last but two.",
        "Press a yellow Beam 3 onto the two pins that stick up.",
        "Push two black pins into the holes in the front of each block, and press the short leg of a white L-beam 3×5 onto them. Its long leg hangs down on the outside."],
      { check: "Turn the crossbar a little to each side, about as far as from 12 to between 3 and 4 minutes on a clock: both ears flap, and nothing touches." });
    for (const s of SIDES) {
      const { d, hole } = ear(s), out = (n: number, by: number): V3 => { const h = hole(n, T + 2.5); return [h[0] + by * s * d[1], h[1], h[2] - by * s * d[0]]; };
      b.add("crossPins", hole(5, T + 2.5), { rot: orient([d[1], 0, -d[0]], [d[0], 0, d[1]]) }).beam(3, hole(4, T + 3.5), flat(d[0], d[1]), C.yellow);
      b.add("lbeam", out(6, 1), { rot: orient([-d[0], 0, -d[1]], [0, -1, 0]), args: { a: 3, b: 5, color: C.white } }, s > 0 ? "flapR" : "flapL");
      for (const n of [4, 6]) b.add("pin", out(n, 0.5), { rot: orient([0, 1, 0], [-d[0], 0, -d[1]]) });
    }
    b.add("block", [21.2, Y + 1, 0], { args: { x: 0.12, y: 6, z: 5, color: GREEN, shape: "card" }, prop: true }, "card");
  },
  still: ["sideR", "sideL", "jawR", "jawL", "legR", "legL", "rump", "wagger", "nose"],
  camera: { pos: [38, 26, 36], target: [3, 5, 0] },
  // lower in the picture than in the middle there is a row of buttons
  programCamera: { pos: [44, 28, 41], target: [3, 0, 0] },
  done: "Every part is in. Cut three cards from stiff paper, about as big as a playing card: a green one, a blue one and a red one. Tuck the cables in, clear of the wheels and the links. Put the puppy on the floor, not on a table, because it rolls about. Hold a card about 1 cm in front of its nose, and take it away when the trick begins. To charge the hub, unplug the nose and the tail motor and lift the long links off the front crossbar. Then pull off the two yellow Beams 3 beside the motor, pull out the four long pins behind them, and slide the whole front out.",
  controls: [{ port: "C", label: "Tail and ears, motor C", min: -WAG, max: WAG, from: "Crossbar" }, { port: "A", label: "Left wheel, motor A", min: -360, max: 360, from: "Drive wheels" }, { port: "B", label: "Right wheel, motor B", min: -360, max: 360, from: "Drive wheels" }],
  demos: [
    { from: "Long links", caption: "The motor turns the front crossbar, and the links turn the back one as far.", code: `await motor.run_to_absolute_position(port.C, ${WAG}, 200)\nawait motor.run_to_absolute_position(port.C, -${WAG}, 200)\nawait motor.run_to_absolute_position(port.C, 0, 200)` },
  ],
  cards: { tag: "card", from: [0, 11, 0], list: [{ name: "Green", color: GREEN }, { name: "Blue", color: C.blue }, { name: "Red", color: C.red }], visitors: [[0.8, 1.6, 0], [3.6, 4.4, 1], [7, 7.8, 2]] },
  stuck: { card: "nose" },
  trail: ["A", "B", "C"],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. It is the puppy's back.", tags: ["hub"] },
    { name: "Side beams", group: "Body", job: "The chassis. The motors, the nose and the front legs hang on them.", steps: ["Side beams"] },
    { name: "Left motor", group: "Legs", port: "A", job: "Turns the left wheel." },
    { name: "Right motor", group: "Legs", port: "B", job: "Turns the right wheel. When the two wheels turn against each other, the puppy turns on the spot." },
    { name: "Front legs", group: "Legs", job: "Two smooth paws carry the front. They slide over the floor, also sideways when the puppy turns.", steps: ["Front legs"] },
    { name: "Tail motor", group: "Tail and ears", port: "C", job: `Turns the crossbar ${WAG}° to each side. It moves the tail and both ears.` },
    { name: "Links", group: "Tail and ears", job: "Two long ones take the turn to the tail, two short ones to the ears.", tags: ["linkR", "linkL", "earLinkR", "earLinkL"] },
    { name: "Tail", group: "Tail and ears", job: "Turns exactly as far as the motor.", tags: ["tailBar", "tailT", "tail"] },
    { name: "Ears", group: "Tail and ears", job: "Each link sits 3 holes from the middle of the crossbar, but only 2 holes from the ear's pivot. So the ears swing further than the tail: about 30° when the tail turns 20°.", tags: ["earR", "earL", "flapR", "flapL"] },
    { name: "Nose", group: "Senses", port: "D", job: "A colour sensor. It sees the colour of a card right in front of it." },
  ],
  readouts: w => [{ label: "Card", value: w.card()?.name.toLowerCase() ?? "none" }, { label: "Tail", value: `${Math.round(w.hub.angles().C ?? 0)}°` }],
  programs: [
    {
      title: "Wag", goal: "The tail swings to the left and to the right five times.",
      desc: `One motor turns a crossbar a little to one side and then to the other. Links take this turn to the tail and to both ears. Watch the ears: when one goes forwards, the other goes back. Try 100 and 600 instead of 300. Don't go further than ${WAG}°, or the links to the ears come too close to the long ones.`,
      ideas: ["motor", "for", "link"],
      uses: [{ sig: "motor.run_to_absolute_position(port.C, 20, 300)", desc: "turns to 20° at 300 degrees a second. 0° is where the crossbar lies straight across" }],
      code: `from hub import port
import motor, runloop

async def main():
    for n in range(5):
        await motor.run_to_absolute_position(port.C, ${WAG}, 300)
        await motor.run_to_absolute_position(port.C, -${WAG}, 300)
    await motor.run_to_absolute_position(port.C, 0, 300)

runloop.run(main())
`,
      check: w => tooFar(w) ?? (swings(w) >= 10 ? undefined : `The tail has been over to one side ${swings(w)} times. Five wags are 10.`),
    },
    {
      title: "A trick for every colour", goal: "The puppy sees at least three cards and does the trick of each: green wags, blue turns round once, red rolls back.",
      desc: "Somebody holds up a green, a blue and a red card. You can also hold them up yourself with the buttons, in any order. The puppy doesn't look while it does a trick, so show the next card when it has finished. If it missed one, it waits: hold that one up yourself. TRICKS is a dictionary: each colour has the function that belongs to it. Change the numbers in the functions. You can also write a new trick, but the goal only knows these three.",
      ideas: ["dictionary", "function", "colour sensor"],
      uses: [{ sig: "TRICKS = {color.GREEN: wag, …}", desc: "a dictionary: look up a colour and you get its trick" }, { sig: "await trick()", desc: "does the trick that was looked up" }, { sig: "await runloop.until(card_there)", desc: "waits until this function says True" }],
      code: `${PRE}${MOVES}async def main():
    global card
    for n in range(3):
        await runloop.until(card_there)
        card = color_sensor.color(port.D)
        trick = TRICKS[card]
        await trick()
        await runloop.until(card_gone)

runloop.run(main())
`,
      check: w => tooFar(w) ?? obeys(w, 3),
    },
    {
      title: "Off for a walk", goal: "The puppy walks at least 10 cm and wags all the way. It stops at the red card and at no other.",
      desc: "Two things at the same time: one function walks, another one wags. runloop.run() starts both, and they take turns so quickly that they seem to run side by side. When the red card comes, walk() sets walking to False, and wag() reads it and stops too.",
      ideas: ["two tasks", "while", "colour sensor"],
      uses: [{ sig: "runloop.run(walk(), wag())", desc: "runs both functions at the same time" }, { sig: "global walking", desc: "walk() changes a variable that wag() reads too" }, { sig: "motor_pair.move(motor_pair.PAIR_1, 0, velocity=150)", desc: "drives straight on until something stops it" }],
      code: `${PRE}walking = True

def red_card():
    return color_sensor.color(port.D) == color.RED

async def walk():
    global walking
    motor_pair.move(motor_pair.PAIR_1, 0, velocity=150)
    await runloop.until(red_card)
    motor_pair.stop(motor_pair.PAIR_1)
    walking = False

async def wag():
    while walking:
        await motor.run_to_absolute_position(port.C, ${WAG}, 200)
        await motor.run_to_absolute_position(port.C, -${WAG}, 200)
    await motor.run_to_absolute_position(port.C, 0, 200)

runloop.run(walk(), wag())
`,
      check: w => tooFar(w) ?? strolls(w),
    },
    {
      title: "It remembers", type: "Challenge", goal: "The puppy first looks at three cards. Then it does their three tricks in the same order.",
      desc: "Now the puppy doesn't act at once. It puts every trick at the end of a list, and wags its way through the list when it has seen all three. Show the cards in another order, or the same card twice. The short rest before each trick has to stay, or two wags in a row look like one. Then change HOW_MANY to 5, and hold up the last two cards yourself. How many can you remember?",
      ideas: ["list", "memory", "for"],
      uses: [{ sig: "to_do.append(trick)", desc: "puts it at the end of the list" }, { sig: "for trick in to_do:", desc: "goes through the list from the start" }],
      code: `${PRE}${MOVES}HOW_MANY = 3

async def main():
    global card
    to_do = []
    while len(to_do) < HOW_MANY:
        await runloop.until(card_there)
        card = color_sensor.color(port.D)
        to_do.append(TRICKS[card])
        print(len(to_do), "cards seen")
        await runloop.until(card_gone)
    for trick in to_do:
        await runloop.sleep_ms(500)
        await trick()

runloop.run(main())
`,
      check: w => tooFar(w) ?? obeys(w, 3, true),
    },
  ],
});
export default puppy;
