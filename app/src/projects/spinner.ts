import type * as THREE from "three";
import { meet, type Model } from "../library/build";
import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

// Seen as its user sees it: x to the right, z towards you. Two motors lie on a plate with their rotors up.
/** The card's middle, the crank's axle, and the post the rocker swings on (x, z). */
const CARD: [number, number] = [1, 0], CRANK: [number, number] = [12, -4], POST: [number, number] = [7, -8];
/** How long the crank and the rocker are, and how far along the arm the rocker and the pen are from the crank's pin. */
const R = 2, ROCKER = 4, HOLD = 5, PEN = 12;
/** The arm at rest: from the crank's pin towards the pen. `on` is a place `u` along it and `v` to its side, towards you. */
const PIN: [number, number] = [CRANK[0] + R, CRANK[1]], H = meet(PIN, HOLD, POST, ROCKER, -1);
const along: V3 = [(H[0] - PIN[0]) / HOLD, 0, (H[1] - PIN[1]) / HOLD], side: V3 = [along[2], 0, -along[0]], back: V3 = [-along[0], 0, -along[2]];
const on = (u: number, v: number, y: number): V3 => [PIN[0] + u * along[0] + v * side[0], y, PIN[1] + u * along[2] + v * side[2]];
/** A pin with its short end down, or up. */
const UP = orient([1, 0, 0], [0, 0, -1]), DOWN = orient([1, 0, 0], [0, 0, 1]);
/** How high the card and the arm's middle are. */
const PAPER = 6.385, ARM = 8.5;

/** Two pieces of line this long (holes), about half a loop, lie on each other when no place of the one is further than `NEAR` from the other. */
const PIECE = 12, NEAR = 0.15;
/**
 * What has come of it: how often the wheel has turned the card, how many loops there are and the widest space between two
 * of them round the card (degrees), how far the end is from the start, and after how many turns the line first went over itself.
 */
export const drawing = (w: World) => {
  const P = w.pen!.points.map(p => p.clone().set(p.x - CARD[0], p.y - CARD[1])), n = P.length, turns = Math.round(Math.abs(w.hub.angles().E ?? 0) / 36) / 10;
  if (n < 3) return { turns, loops: 0, space: 360, gap: 0, again: undefined as number | undefined };
  const far = P.map(p => p.length()), mid = (Math.min(...far) + Math.max(...far)) / 2, out = P.filter((_, i) => i && far[i - 1] < mid && far[i] >= mid);
  const ways = out.map(p => (Math.atan2(p.y, p.x) * 180) / Math.PI).sort((a, b) => a - b), space = Math.max(...ways.map((a, i) => (i ? a - ways[i - 1] : a + 360 - ways[ways.length - 1])));
  return { turns, loops: out.length, space: out.length ? space : 360, gap: P[0].distanceTo(P[n - 1]), again: over(P) };
};
/** The first piece of the line that lies on a later one, drawn the same way or back: how many turns are between them. Lines that only cross or touch don't count. */
function over(P: THREE.Vector2[]): number | undefined {
  // places at equal distances along the line, and how far round the card's middle the pen has gone by then
  const STEP = 0.25, L: THREE.Vector2[] = [P[0]], round = [0];
  for (let i = 1, rest = STEP; i < P.length; i++) {
    const d = P[i].distanceTo(P[i - 1]);
    for (; rest <= d; rest += STEP) { const q = P[i - 1].clone().lerp(P[i], rest / d), o = L[L.length - 1]; round.push(round[round.length - 1] + Math.atan2(o.cross(q), o.dot(q)) / (2 * Math.PI)); L.push(q); }
    rest -= d;
  }
  const size = PIECE / STEP, at = (k: number) => { const i = Math.min(L.length - 2, Math.floor(k)); return L[i].clone().lerp(L[i + 1], k - i); };
  let first: number | undefined;
  for (let a = 0; a + size < L.length; a += size / 2) for (let b = a + size / 2; b < L.length; b++) {
    if (Math.abs(L[b].x - L[a].x) > 0.3 || Math.abs(L[b].y - L[a].y) > 0.3) continue;
    for (const way of [1, -1]) {
      if (way < 0 ? b - size < a + size : b + size >= L.length - 1) continue;
      const ahead = L[Math.min(L.length - 1, b + 1)].clone().sub(L[b - 1]), from = b + L[a].clone().sub(L[b]).dot(ahead.normalize()) / STEP;
      let on = true;
      for (let k = 0; on && k <= size; k += 4) on = at(from + way * k).distanceTo(L[a + k]) < NEAR;
      if (on) first = Math.min(first ?? 99, Math.round(Math.abs(round[b] - round[a])));
    }
  }
  return first;
}
const overSays = (k: number) => (k ? `After ${k} turn${k === 1 ? "" : "s"} of the card the line went over itself.` : "The line went over itself while the card stood still or turned back.");
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
/** Is it a closed line with five loops, drawn in one turn of the card? */
export const five = (w: World) => {
  const d = drawing(w);
  if (d.turns !== 1) return `The card has turned ${times(d.turns)}, not once.`;
  if (d.gap > 0.3) return "The end of the line doesn't meet its start.";
  if (d.loops !== 5) return `It has drawn ${d.loops} loop${d.loops === 1 ? "" : "s"}, not 5.`;
  return d.again !== undefined || d.space > 120 ? "The loops don't lie all round the card. The pen has to draw them evenly while the card turns." : undefined;
};
/** Does the line close, and only after more than one turn of the card? */
export const late = (w: World) => {
  const d = drawing(w);
  if (d.turns < 1.5) return `The card has turned ${times(d.turns)}. Let it turn more often.`;
  if (d.gap > 0.3) return "The end of the line doesn't meet its start.";
  return d.again !== undefined ? overSays(d.again) : undefined;
};
/** Has the card turned eight times without the line coming back to where it began? */
export const never = (w: World) => {
  const d = drawing(w);
  if (d.again !== undefined) return overSays(d.again);
  return d.turns < 8 ? `The card has turned ${times(d.turns)}, not 8 times.` : undefined;
};

const PRE = `from hub import light_matrix, port
import motor, runloop

PEN = port.A
CARD = port.E
`;
const TURN = `
def turn(which, degrees, speed):
    # each motor takes 1/3 second to speed up, so the two stay in step
    return motor.run_for_degrees(which, degrees, speed,
                                 acceleration=3 * abs(speed), deceleration=3 * abs(speed))

`;

export const spinner = robot({
  id: "spinner", name: "Pattern spinner", time: "about 35 min", level: "Beginner+",
  blurb: "One motor turns a round card, and the other moves a pen round and round over it. The two speeds decide which pattern comes out.",
  build: b => {
    b.step("Two motors", "Both motors lie on the yellow plate with their rotors up.", [
      "Lay the yellow base plate on the table with a long side towards you.",
      "Push a black pin into each of the 4 holes in the bottom of both medium motors: one on each side of the rotor, one in front of it, and one at the back end.",
      "Press one motor on along the front edge of the plate, its rotor to the left. Three columns of holes stay free on its left. This motor will turn the card.",
      "Press the other motor on behind it, its rotor to the right. One row of holes stays free between the motors, and two columns on the right. This one will move the pen.",
    ], { check: "One rotor is near the left end of the plate, the other near the right end. Both face up." });
    b.add("frame", [6, 0.5, -4], { rot: [-Math.PI / 2, 0, 0], args: { l: 19, w: 11 } }, "plate");
    for (const [[x, z], front] of [[CARD, -1], [CRANK, 1]] as const) {
      for (const [dx, dz] of [[0, -1], [0, 1], [front, 0], [-7 * front, 0]]) b.pin([x + dx, 1, z + dz], "y");
      b.add("motorM", [x, 4, z], { rot: orient([front, 0, 0], [0, 0, -front]), args: { port: front < 0 ? "E" : "A" } }, front < 0 ? "cardMotor" : "penMotor");
    }

    b.step("Hub", "The hub makes the base longer.", [
      "The right end of the plate has 5 holes in its side. Push a black pin into each of them except the middle one.",
      "Press the hub on with its long side, lights up, its USB socket away from you.",
    ], { check: "The hub lies flat, and ports A, C and E face the motors." });
    for (const z of [-8, -6, -2, 0]) b.pin([15.5, 0.5, z], "x");
    b.add("hub", [19, 2, -4], { rot: [0, Math.PI / 2, 0] }, "hub");

    b.step("Turntable and crank", "A big wheel lies on the left rotor. A short crank sits on the right one.", [
      "Push an Axle 4 into the middle of the big wheel until its end is level with the middle on the other side.",
      "Push the rest of the axle into the cross hole of the left rotor, and press the wheel down onto the rotor.",
      "Push the short ends of 2 long pins into the second and the fourth hole of a magenta Beam 5, up to the ring. Slide a second Beam 5 onto their long ends.",
      "Turn the right rotor by hand until one of its round holes is on the left of its middle and one on the right. Press the pins into these two.",
    ], { check: "Turn the wheel slowly by hand. It lies level and touches nothing.", tip: "<b>Why a wheel?</b> It is round and wide, so the card lies flat on its tyre." });
    b.axle(4, [CARD[0], 4, CARD[1]], "y").add("wheel", [CARD[0], 5.5, CARD[1]], { rot: [Math.PI / 2, 0, 0], args: { d: 88, w: 14 } }, "table");
    for (const s of [-1, 1]) b.add("longPin", [CRANK[0] + s, 5.5, CRANK[1]], { rot: DOWN });
    for (const y of [5.5, 6.5]) b.beam(5, [CRANK[0] - R, y, CRANK[1]], UP, C.magenta, y < 6 ? "crankLow" : "crank");

    b.step("Post", "A frame stands on end behind the right motor.", [
      "Stand the black Frame 5×7 on one of its short sides. Push the short ends of 3 long pins into the holes in the underside of that side, up to the ring.",
      "Slide a yellow Beam 3 onto the three pins.",
      "Press the pins into the second row of the plate from the back. The left pin goes into the middle hole of that row: 8 holes are on its left and 8 on its right.",
    ], { check: "The post stands upright and doesn't rock.", tip: "<b>Three pins</b> hold the post, because the arm will push and pull at its top." });
    for (const x of [-1, 0, 1]) b.add("longPin", [POST[0] + x, 1.5, POST[1]], { rot: DOWN });
    b.beam(3, [POST[0] - 1, 1.5, POST[1]], UP, C.yellow).add("frame", [POST[0], 5.5, POST[1]], { rot: orient([0, 1, 0], [1, 0, 0]), args: { l: 7, w: 5 } }, "post");

    const flat = orient(along, side), across = orient(side, back), corner = orient([-side[0], 0, -side[2]], back);
    b.step("Arm", "The crank moves one end of a long arm, and a rocker on the post guides its middle.", [
      "Push the short end of a smooth long pin into the right end hole of the crank, up to the ring. Put a black Beam 1 on it.",
      "Push 2 black pins into the top of an azure Beam 13: into the hole at one end and the third hole from that end, the end hole included.",
      "Put the arm on the smooth long pin by the second hole from its other end. The end with the two black pins points left, past the front of the post, to the back edge of the wheel.",
      "Push a smooth pin into the middle hole of the arm, and another into the middle hole in the top of the post.",
      "Press a magenta Beam 5 onto them with its two end holes. This is the rocker.",
    ], { check: "Turn the crank once round by hand. The free end of the arm goes round in a loop, partly over the wheel, and the arm doesn't touch the post.", mechanism: "fourbar" });
    b.add("longPin", [PIN[0], 7.5, PIN[1]], { rot: UP }).beam(1, [PIN[0], 7.5, PIN[1]], UP, C.darkGrey);
    b.beam(13, on(-1, 0, ARM), flat, C.azure, "arm");
    for (const u of [9, 11]) b.add("pin", on(u, 0, ARM + 0.5), { rot: UP });
    b.beam(5, [H[0], ARM + 1, H[1]], orient([(POST[0] - H[0]) / ROCKER, 0, (POST[1] - H[1]) / ROCKER], [(POST[1] - H[1]) / ROCKER, 0, -(POST[0] - H[0]) / ROCKER]), C.magenta, "rocker");
    for (const [x, z] of [H, POST]) b.add("pin", [x, ARM + 0.5, z], { rot: UP });

    b.step("Pen holder", "Beams round a small square hole at the end of the arm. A pen will stand in it.", [
      "Lay a yellow L-beam 2×4 on the table with its corner at the front left, the long leg pointing right and the short leg pointing away from you. Push the short ends of 3 long pins into it from below, up to the ring: into the corner, the third hole of the long leg, the corner included, and the end hole of the short leg.",
      "Push the short ends of 2 more into the end holes of a yellow Beam 3, also from below.",
      "Hold the Beam 3 behind the long leg, one hole away from it, with the pins of both pointing down. Its left end is behind the short leg. From below, slide another yellow Beam 3 onto the 3 pins on the left, and the three holes across the black T-beam onto the other 2, with its stem pointing right. The middle hole of the T stays free.",
      "Slide the second L-beam and another Beam 3 onto the pins from below, so that they lie like the ones on top.",
      "Press the T onto the two black pins on the arm: its middle hole on the pin at the end, the end of its stem on the other one. The square now sticks out past the end of the arm, with the L-beams at the front.",
    ], { check: "Look down on the end of the arm. There is a square hole, one hole wide, with a beam on every side.", tip: "<b>Why L-beams?</b> Four straight beams with one pin in each corner fold flat. The corner of an L doesn't bend, so the square stays a square." });
    for (const [u, v] of [[13, 1], [13, 0], [11, 1], [11, -1], [13, -1]]) b.add("longPin", on(u, v, ARM + 1), { rot: DOWN });
    for (const y of [ARM + 2, ARM]) {
      b.add("lbeam", on(13, 1, y), { rot: corner, args: { a: 2, b: 4, color: C.yellow } }, y > ARM ? "cornerHigh" : "cornerLow");
      b.beam(3, on(11, -1, y), flat, C.yellow, y > ARM ? "sideHigh" : "sideLow");
    }
    b.beam(3, on(13, -1, ARM + 1), across, C.yellow).add("tbeam", on(11, 0, ARM + 1), { rot: orient(back, side) }, "holder");

    b.add("tape", [CARD[0], PAPER, CARD[1]], { args: { r: 3.75, w: 7.5, color: "#ffffff" }, prop: true }, "card");
    b.add("pen", on(PEN, 0, PAPER + 0.04), { args: { color: C.blue, length: 13 }, prop: true }, "pen");
  },
  pen: { tag: "pen", on: "arm", width: 0.2, paper: { tag: "card", on: "table" } },
  still: ["cornerLow", "cornerHigh", "sideLow", "sideHigh"],
  camera: { pos: [2, 34, 30], target: [7, 5, -2] },
  done: "Every part is in. Now it needs a round card, 12 cm across: draw round a CD, or set a pair of compasses to 6 cm, and cut it out of thin cardboard. Put two loops of sticky tape on the tyre, slide the card in under the pen holder from the front left, and press it on so that it sticks out equally far all round. Take the cap off a pen a little thinner than 8 mm, such as a fineliner, and let it down into the square hole until it stands on the card. It has to slide by itself. Wind some paper round a pen that wobbles. Tuck the spare cable away from the wheel and the crank, and start with program 1. Use a new card for each drawing, and lift the pen out before you change it.",
  controls: [
    { port: "A", label: "Pen, motor A", min: -360, max: 360, from: "Turntable and crank" },
    { port: "E", label: "Card, motor E", min: -360, max: 360, from: "Turntable and crank" },
  ],
  demos: [
    { from: "Turntable and crank", caption: "The left motor turns the wheel that the card will lie on.", code: "await motor.run_for_degrees(port.E, 360, 180)" },
    { from: "Arm", caption: "The crank goes round, and so does the free end of the arm.", code: "await motor.run_for_degrees(port.A, 720, 240)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery.", tags: ["hub"] },
    { name: "Plate", group: "Body", job: "Holds the two motors and the post at the right distances.", tags: ["plate"] },
    { name: "Post", group: "Body", job: "The fixed point that the rocker swings on.", steps: ["Post"] },
    { name: "Card motor", group: "Card", port: "E", job: "Turns the wheel, and the card on it." },
    { name: "Turntable", group: "Card", job: "An 88 mm wheel on its side. The card lies on its tyre.", tags: ["table"] },
    { name: "Pen motor", group: "Pen", port: "A", job: "Turns the crank. One turn is one loop of the pen." },
    { name: "Crank", group: "Pen", job: "Moves the end of the arm round a circle 32 mm across.", tags: ["crankLow", "crank"] },
    { name: "Arm", group: "Pen", job: "Carries the pen. It is held in two places, by the crank and by the rocker.", tags: ["arm"] },
    { name: "Rocker", group: "Pen", job: "Swings on the post, and lets the middle of the arm move only on an arc.", tags: ["rocker"] },
    { name: "Pen holder", group: "Pen", job: "Keeps the pen upright, and lets it slide down onto the card.", steps: ["Pen holder"] },
  ],
  readouts: (w: World, _m: Model) => {
    const { A = 0, E = 0 } = w.hub.angles();
    return [{ label: "Card", value: `${(Math.abs(E) / 360).toFixed(1)} turns` }, { label: "Pen", value: `${(Math.abs(A) / 360).toFixed(1)} loops` }, { label: "Line", value: `${Math.round(w.pen!.length * 0.8)} cm` }];
  },
  programs: [
    {
      title: "Five loops", goal: "Draw five loops all round the card while it turns once, and end where the line began.",
      desc: "The pen has five times as far to turn as the card, and it turns five times as fast, so both arrive together. Try another number of loops. Then put a minus in front of 360, so that the card turns the other way: the loops become a star.",
      ideas: ["two motors at once", "function", "times as fast"],
      uses: [{ sig: "motor.run_for_degrees(port, degrees, speed)", desc: "without await the program goes straight on to the next line, so the other motor starts at the same moment" }],
      code: `${PRE}LOOPS = 5
SPEED = 60
${TURN}async def main():
    light_matrix.write(str(LOOPS))
    turn(CARD, 360, SPEED)
    await turn(PEN, 360 * LOOPS, SPEED * LOOPS)

runloop.run(main())
`,
      check: five,
    },
    {
      title: "Round again", goal: "Draw a line that closes only after the card has turned more than once.",
      desc: "Seven loops in two turns are three and a half loops in each. After the first turn the pen is in the middle of a loop, so the line runs between the old loops. After the second turn it is back at its start. Try 8 loops in 3 turns. With 8 loops in 2 turns the line closes after the first turn, because 8 can be divided by 2.",
      ideas: ["fractions", "whole turns", "//"],
      uses: [{ sig: "SPEED * LOOPS // TURNS", desc: "// divides and leaves out what comes after the decimal point: a motor's speed is a whole number" }],
      code: `${PRE}LOOPS = 7
TURNS = 2
SPEED = 60
${TURN}async def main():
    light_matrix.write(str(LOOPS))
    turn(CARD, 360 * TURNS, SPEED)
    await turn(PEN, 360 * LOOPS, SPEED * LOOPS // TURNS)

runloop.run(main())
`,
      check: late,
    },
    {
      title: "Always a new line", goal: "Turn the card eight times and never draw the same line twice.",
      desc: "Here the speeds don't fit together: 505 divided by 90 is 5.61 loops in each turn. So the line runs beside the old ones every time, and slowly fills a ring. It would close after 18 turns of the card. With a PEN_SPEED of 450 it closes after the first.",
      ideas: ["while", "speeds that don't fit"],
      uses: [{ sig: "motor.relative_position(port)", desc: "how far the motor has turned since the start, in degrees" }],
      code: `${PRE}PEN_SPEED = 505
CARD_SPEED = 90

def turned():
    return abs(motor.relative_position(CARD))     # either way round

async def main():
    motor.reset_relative_position(CARD, 0)
    motor.run(CARD, CARD_SPEED, acceleration=3 * abs(CARD_SPEED))
    motor.run(PEN, PEN_SPEED, acceleration=3 * abs(PEN_SPEED))
    while turned() < 8 * 360:
        light_matrix.write(str(turned() // 360 + 1))     # which turn it is
        await runloop.sleep_ms(20)
    motor.stop(CARD)
    motor.stop(PEN)

runloop.run(main())
`,
      check: never,
    },
    {
      title: "Stop and go", type: "Sandbox", goal: "No goal. The card stands still while the pen draws, and moves a little after each oval.",
      desc: "The motors take turns here: the pen goes round once, then the card turns by 30°. Twelve ovals make a flower. Change the number, or let the pen go only half the way round.",
      ideas: ["one after the other", "for", "anything"], uses: [{ sig: "360 // OVALS", desc: "the angle between two ovals, so that they are spread evenly over the card" }],
      code: `${PRE}OVALS = 12
${TURN}async def main():
    for n in range(OVALS):
        light_matrix.write(str(n + 1))
        await turn(PEN, 360, 500)
        await turn(CARD, 360 // OVALS, 90)

runloop.run(main())
`,
    },
  ],
});
export default spinner;
