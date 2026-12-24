import { type Model } from "../library/build";
import { r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * The buggy's base with its hub 2 holes further forward, so that a pen can stand behind it, exactly between the two drive wheels:
 * when the turtle turns on the spot, that point stays where it is. Beams on the hub's back leave a hole of 1 × 1 for the pen, at
 * two heights: the hub in front of it, a Beam 3 on each side, a Beam 5 behind.
 */
const Y = 3.5, HUB = 2, PEN = -4, LEVELS = [Y, Y + 2], SIDES = [-1, 1];
/** A sheet of paper, A2: 594 × 420 mm. */
const PAPER = { x: 9, z: 4, w: 74, d: 52 };

/** The straight lines of the drawing: how long each is (cm), and how far it turns to the right after it (degrees). */
const lines = (w: World) => {
  const P = w.pen!.corners(), d = P.slice(1).map((p, i) => p.clone().sub(P[i]));
  return { n: d.length, long: d.map(v => v.length() * 0.8), turns: d.slice(1).map((v, i) => ((Math.atan2(d[i].cross(v), d[i].dot(v)) * 180) / Math.PI)), gap: P.length > 1 ? P[0].distanceTo(P[P.length - 1]) * 0.8 : 0 };
};
/** What is wrong with the corners: they all go the same way round, each by `turn` degrees. */
const bent = (turns: number[], turn: number) => (turns.some(t => Math.abs(Math.abs(t) - turn) > 4) ? `A corner isn't ${turn}°.` : turns.some(t => t * turns[0] < 0) ? "The corners don't all go the same way round." : undefined);
/** Is the drawing a closed row of `n` equal lines with this turn at every corner? */
const closed = (w: World, n: number, turn: number) => {
  const l = lines(w), most = Math.max(...l.long);
  if (l.n !== n) return `It has drawn ${l.n} straight line${l.n === 1 ? "" : "s"}, not ${n}.`;
  return bent(l.turns, turn) ?? (Math.min(...l.long) < 0.95 * most ? "The lines aren't all the same length." : l.gap > 0.05 * most ? "The end of the line doesn't meet its start." : undefined);
};

const PRE = `from hub import port, light_matrix
import motor_pair, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)

`;
const FORWARD = `async def forward(cm):
    degrees = round(cm / 17.6 * 360)     # one turn of the wheels is 17.6 cm
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, degrees, 0, velocity=400)

`;
const RIGHT = `async def right(angle):
    degrees = round(angle * 2.7)         # the wheels turn 2.7 times as far as the turtle
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, degrees, 100, velocity=250)

`;

export const turtle = robot({
  id: "turtle", name: "Turtle", time: "about 30 min", level: "Beginner",
  blurb: "It drives over a sheet of paper with a pen between its wheels, and leaves a line. Four lines and four corners make a square.",
  build: b => {
    b.base({ hub: HUB });
    b.step("Pen holder", "Beams behind the hub leave a small square hole, exactly between the two big wheels. A pen stands in it.",
      ["The back of the hub has two columns of three holes. Push the short end of a long pin into the lowest and into the highest hole of each column, up to the ring.",
        "Put a yellow Beam 3 on each long pin by its middle hole, up to the hub, and turn it level.",
        "Push a black pin into each of these holes of 2 magenta Beam 5s: the second and the fourth.",
        "Press one Beam 5 onto the two lower long pins, its black pins into the inner end holes of the Beam 3s. Press the other onto the two upper ones in the same way."],
      { check: "Look down behind the hub: you see the table through a square hole, one hole wide.", tip: "<b>Why between the wheels?</b> When one wheel goes forwards and the other goes back, the robot turns round the point in the middle between them. A pen that stands there stays on its spot, so the corners are sharp." });
    for (const y of LEVELS) {
      for (const s of SIDES) {
        b.add("longPin", [PEN, y, s * 2], { rot: orient([0, 0, 1], [0, 1, 0]) });
        b.beam(3, [PEN, y, s], orient([0, 0, s], [0, 1, 0]), PLASTIC.yellow);
      }
      for (const s of SIDES) b.pin([PEN - 0.5, y, s], "x");
      b.beam(5, [PEN - 1, y, -2], orient([0, 0, 1], [0, 1, 0]), PLASTIC.magenta, y === Y ? "low" : "high");
    }

    b.add("tape", [PAPER.x, 0, PAPER.z], { args: { x: PAPER.w, z: PAPER.d, color: "#ffffff" }, prop: true });
    b.add("pen", [PEN, 0, 0], { args: { color: PLASTIC.blue }, prop: true }, "pen");
  },
  pen: { tag: "pen", on: "low", width: 0.35 },
  camera: { pos: [-26, 24, 34], target: [0, 4.5, 0] },
  programCamera: { pos: [-22, 84, 74], target: [9, 0, 5] },
  done: "Every part is in. Now it needs a pen a little thinner than 8 mm, such as a fineliner or a thin felt-tip pen. Take the cap off and let the pen down into the square hole until it stands on the paper. It has to slide by itself, because its own weight presses it down. Wind some paper round a pen that wobbles. Keep the cables off the paper and away from the pen. Use a large sheet, or tape a few together.",
  controls: [{ port: "A", label: "Left wheel, motor A", min: -360, max: 360, from: "Drive wheels" }, { port: "B", label: "Right wheel, motor B", min: -360, max: 360, from: "Drive wheels" }],
  demos: [
    { from: "Drive wheels", caption: "Both wheels turn by the same amount, so it drives straight: out and back.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=360)\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, -360, 0, velocity=360)" },
    { from: "Pen holder", caption: "One wheel forwards, the other back: it turns round the pen.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 972, 100, velocity=360)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. Its back is one side of the pen's hole.", tags: ["hub"] },
    { name: "Side beams", group: "Body", job: "The chassis. The motors and the front legs hang on them.", steps: ["Side beams"] },
    { name: "Left motor", group: "Drive", port: "A", job: "Turns the left wheel." },
    { name: "Right motor", group: "Drive", port: "B", job: "Turns the right wheel." },
    { name: "Drive wheels", group: "Drive", job: "56 mm across, so one turn rolls 176 mm.", steps: ["Drive wheels"] },
    { name: "Front wheels", group: "Drive", job: "They carry the front and turn freely.", steps: ["Front wheels"] },
    { name: "Pen holder", group: "Drawing", job: "Keeps a pen upright, exactly between the drive wheels, and lets it slide down onto the paper.", steps: ["Pen holder"] },
  ],
  readouts: (w: World, _m: Model) => {
    // both wheels on a circle 150.8 mm across, each 56 mm; the motors are mirror images
    const { A = 0, B = 0 } = w.hub.angles(), right = ((-A - B) / 2) * (56 / 150.8);
    return [{ label: "Line", value: `${r0(w.pen!.length * 0.8)} cm` }, { label: "Turned", value: `${r0(Math.abs(right))}°${Math.abs(right) < 0.5 ? "" : right > 0 ? " to the right" : " to the left"}` }];
  },
  programs: [
    {
      title: "A square", goal: "Draw a square: four lines of the same length, and the end meets the start.",
      desc: "Two functions do all the work: forward and right. A square is the same two orders, four times. If the corners of your real square don't close, change the 2.7 a little: larger when it turns too little, smaller when it turns too much.",
      ideas: ["function", "for", "turning on the spot"],
      uses: [{ sig: "motor_pair.move_for_degrees(pair, degrees, 100)", desc: "steering 100: the left wheel goes forwards, the right one back, and the robot turns to the right on the spot" }],
      code: `${PRE}${FORWARD}${RIGHT}async def main():
    for side in range(4):
        light_matrix.write(str(side + 1))
        await forward(20)
        await right(90)

runloop.run(main())
`,
      check: w => closed(w, 4, 90),
    },
    {
      title: "A star", goal: "Draw a star with five points in one line.",
      desc: "After four corners of 90° the turtle has turned 360°, once round. In a star it goes round twice before it is back: 720° in five corners, so 144° at each. With three corners of 120° it draws a triangle. Which corner makes a shape with six sides?",
      ideas: ["angles", "for", "going all the way round"],
      uses: [{ sig: "right(720 / 5)", desc: "Python works out the angle: 144" }],
      code: `${PRE}${FORWARD}${RIGHT}async def main():
    for line in range(5):
        light_matrix.write(str(line + 1))
        await forward(28)
        await right(720 / 5)

runloop.run(main())
`,
      check: w => closed(w, 5, 144),
    },
    {
      title: "A spiral", goal: "Draw a square spiral, from the inside out: at least 12 lines, growing all the way.",
      desc: "The corners are those of a square, but every line is a little longer than the last. So the end never meets the start, and the line goes round and round, further out each time.",
      ideas: ["a number that grows", "for"],
      uses: [{ sig: "range(1, 17)", desc: "counts from 1 to 16: the last number isn't used" }],
      code: `${PRE}${FORWARD}${RIGHT}async def main():
    for n in range(1, 17):
        light_matrix.write(str(n))
        await forward(n * 2)             # 2 cm, 4 cm, 6 cm ...
        await right(90)

runloop.run(main())
`,
      check: w => { const l = lines(w); return l.n < 12 ? `It has drawn ${l.n} lines, not 12.` : l.long.some((x, i) => i && x < l.long[i - 1] - 0.3) ? "A line is shorter than the one before." : l.long.some((x, i) => i > 1 && x < l.long[i - 2] + 0.3) ? "The lines don't grow, so it goes round in the same place." : bent(l.turns, 90); },
    },
    {
      title: "Your own drawing", type: "Sandbox", goal: "No goal. Six squares, each turned a little, make a flower.",
      desc: "A function can use another one: square() calls forward() and right(). Change the number of squares, the angle between them, or draw something else in their place.",
      ideas: ["function in a function", "anything"], uses: [{ sig: "await square(10)", desc: "one square with sides of 10 cm" }],
      code: `${PRE}${FORWARD}${RIGHT}async def square(cm):
    for side in range(4):
        await forward(cm)
        await right(90)

async def main():
    for petal in range(6):
        light_matrix.write(str(petal + 1))
        await square(10)
        await right(360 / 6)

runloop.run(main())
`,
    },
  ],
});
export default turtle;
