import { Q } from "../library/build";
import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * A sea turtle: a flat box between two frames, with a crank and a rocker on each side. The oar, a long beam, hangs on the back
 * end of the crank and on the lower end of the rocker, and both flippers of that side are pinned to it. The crank turns about
 * its middle: its other end is a short leg that reaches one hole below the belly.
 *
 * Lengths in holes: crank 3 on both sides, rocker 6, crank pin to knee 11, crank axle to rocker pivot 11 along and 4 up. They
 * came out of a search over about a hundred others: with most of them the belly gets stuck where the beach begins to rise.
 *
 * Layers, from the middle outwards: side beams 4, frames up to 5, motors 6, posts 6 and 7, cranks and rockers 9, oars 10,
 * flippers from 10.5 on.
 */
const Y = 2.5, AX = -4, ARM = 3, POST = 7, PIVOT = Y + 4, ROCKER = 6, OAR = 11, SIDES = [1, -1];
/** The beach: where it begins to rise, how steeply, how long it is, and where the grass begins and ends on it. */
const FOOT = 16, STEEP = (5 * Math.PI) / 180, LONG = 90, GRASS = [38, 54], SEA = -22;
const GREEN = "#00852b", SAND = "#e6d3a3";
/** The knee: where the oar hangs on the rocker while the crank lies level, its pin at the back. */
const KNEE = (() => {
  let best = { q: 0, miss: 9 };
  for (let q = -1; q <= 1; q += 1e-4) { const miss = Math.abs(Math.hypot(POST + ROCKER * Math.sin(q) - (AX - ARM), PIVOT - ROCKER * Math.cos(q) - Y) - OAR); if (miss < best.miss) best = { q, miss }; }
  return best.q;
})();

const pose = (w: World) => { const e = w.bodyMatrix(w.mech.root).elements, d = 180 / Math.PI; return { x: e[12] * 8, z: e[14] * 8, up: e[5], left: Math.atan2(-e[2], e[0]) * d }; };
/** How far the crank of each side has turned forwards at a moment: left and right, in degrees. */
const cranks = (at: number[]) => [-at[0], at[1]];
const now = (w: World) => cranks(["A", "B"].map(p => w.hub.angles()[p] ?? 0));
const strokes = (w: World) => Math.max(0, Math.floor(Math.min(...now(w)) / 360 + 0.03));
const fell = (w: World) => (pose(w).up < 0.7 ? "The turtle has fallen over the edge of the beach. Press Reset world." : undefined);
/** Both cranks lie level again, so that nothing holds the belly up. */
const lies = (w: World) => (now(w).every(a => Math.abs(a - 180 * Math.round(a / 180)) <= 15) ? undefined : "At the end the cranks aren't level, so the turtle doesn't lie on its belly. A whole stroke is 360°.");
const sees = (w: World) => w.colour("C").colour;
const ON_GRASS = 6, ON_SEA = 3;

const HEAD_CODE = `from hub import port
import motor_pair, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)
`;
const STROKE = `async def stroke():
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=SPEED)
`;
const LOOK = `from hub import port, motion_sensor
import color, color_sensor, motor_pair, runloop

SPEED = 600
motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)

`;
const TURN = `async def turn_round():
    # a quarter first, so that both sides are down at the same time
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 90, 0, velocity=SPEED)
    motion_sensor.reset_yaw(0)
    while abs(motion_sensor.tilt_angles()[0]) < 1700:
        await motor_pair.move_tank_for_degrees(motor_pair.PAIR_1, 360, SPEED, -SPEED)
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 270, 0, velocity=SPEED)
`;

export const seaturtle = robot({
  id: "seaturtle", name: "Sea turtle", time: "about 50 min", level: "Intermediate", engine: "dynamic",
  blurb: "Two motors move four flippers. The turtle pushes itself up the beach on its belly, one stroke at a time, and finds its way back to the sea.",
  still: ["postR", "postL"],
  build: b => {
    const flat: V3 = [Q, 0, 0], rim = { l: 15, w: 11 };
    const long = (pos: V3, s: number) => b.add("longPin", pos, s > 0 ? { rot: [0, Math.PI, 0] } : {});

    b.step("Hub and side beams", "The hub is the turtle's body, with a beam along each side for the motors.",
      ["Lay the hub down with its lights up. Each long side has a row of four holes at the bottom. Push a black pin into each of the four.",
        "Press a magenta Beam 11 onto the four pins on each side, with its 2nd, 4th, 8th and 10th hole."],
      { check: "Each beam reaches equally far to the front and to the back." });
    b.add("hub", [0, Y + 1.5, 0], {}, "hub");
    for (const s of SIDES) { b.beam(11, [-5, Y, s * 4], [0, 0, 0], C.magenta, s > 0 ? "sideR" : "sideL"); for (const x of [-4, -2, 2, 4]) b.pin([x, Y, s * 3.5]); }

    b.step("Motors", "A medium motor on each side. Each one moves the two flippers of its side.",
      ["The end of the hub with the USB socket is the front. Push a black pin into the 1st and the 9th hole of each side beam, counted from the back, from the outer side.",
        "Press a medium motor onto the two pins on each side. The turning part, the rotor, is at the back and looks outwards. The end with the cable points to the front."],
      { check: "The two motors are mirror images." });
    for (const s of SIDES) {
      b.add("motorM", [AX, Y, s * 7.5], { rot: s > 0 ? [0, 0, Math.PI] : orient([-1, 0, 0], [0, 1, 0]), args: { port: s > 0 ? "B" : "A" } }, s > 0 ? "motorR" : "motorL");
      for (const x of [AX - 1, AX + 7]) b.pin([x, Y, s * 4.5]);
    }

    b.step("Belly", "A big frame under the motors. The turtle slides on it.",
      ["Turn the model over. On the side that looks up now, each motor has a row of three holes next to the hub. Push a black pin into the first and the last hole of that row.",
        "Press an azure frame 11×15 onto the four pins, with the 2nd and the 6th of the eight holes that look up in each long side, counted from the back."],
      { check: "Turn it back over. It lies flat on the table and doesn't rock." });
    b.add("frame", [0, 0.5, 0], { rot: flat, args: rim }, "belly");
    for (const s of SIDES) for (const x of [AX - 1, AX + 7]) b.pin([x, Y - 1.5, s * 5], "y");

    b.step("Rim of the shell", "The same frame on top. Now the motors sit firmly between two frames.",
      ["Do the same on top of each motor: a black pin into the first and the last hole of the row next to the hub.", "Lay an azure frame 11×15 round the hub and press it onto the four pins, with the same holes as below."],
      { check: "The upper frame lies exactly above the lower one, and the hub looks out of it." });
    b.add("frame", [0, Y + 2, 0], { rot: flat, args: rim }, "rim");
    for (const s of SIDES) for (const x of [AX - 1, AX + 7]) b.pin([x, Y + 1.5, s * 5], "y");

    b.step("Head", "The colour sensor is the head. It looks down at the sand, the grass or the sea.",
      ["Hold the colour sensor with its eye down and its cable up. One of its sides has two holes next to each other, near the top. Push a black pin into each.", "Press the sensor onto a magenta Beam 5, with the 2nd and the 4th hole of the beam.",
        "Push a black pin into the 2nd and the 4th of the five holes in the front edge of the upper frame.", "Press the beam onto the two pins with its end holes. The eye of the sensor looks down, and its cable goes up."],
      { check: "Under the sensor there are about two holes of room to the table." });
    for (const z of [-2, 2]) b.pin([7.5, Y + 2, z], "x");
    b.beam(5, [8, Y + 2, -2], orient([0, 0, 1], [0, 1, 0]), C.magenta, "neck");
    for (const z of [-1, 1]) b.pin([8.5, Y + 2, z], "x");
    b.add("colour", [10, Y + 2, 0], { rot: orient([0, -1, 0], [0, 0, 1]), args: { port: "C" } }, "head");

    b.step("Shoulders", "Two posts on each side, at the front. The front flippers will hang on them.",
      ["From outside, push the short end of a blue long pin into the two front holes in each long edge of the upper frame, up to the ring.",
        "Press two azure L-beams 3×5 onto the two long pins on each side, one after the other. The corner is at the front, the short leg points up and the long leg back. The pins go into the 2nd and the 4th hole of the long leg, counting the corner as the 1st."],
      { check: "The end holes of the two short legs are in line." });
    for (const s of SIDES) {
      for (const x of [POST - 1, POST - 3]) long([x, Y + 2, s * 6], s);
      for (const z of [6, 7]) b.add("lbeam", [POST, Y + 2, s * z], { rot: orient([0, 1, 0], [-1, 0, 0]), args: { a: 3, b: 5 } }, s > 0 ? "postR" : "postL");
    }

    b.step("Cranks", "A crank has two ends here: one will move the flippers, and the other is a short leg.",
      ["Turn each rotor until the small mark on it is in line with the one on the motor. That is the motor's zero.",
        "The rotor has four holes round its middle. Push a black pin into the front one and the back one.",
        "Press an azure Beam 7 onto the two pins, with its 3rd and its 5th hole."],
      { mechanism: "fourbar", check: "Both beams lie level. Lift the turtle and turn one once round by hand: its ends reach a little below the belly." });
    for (const s of SIDES) { b.beam(7, [AX - ARM, Y, s * 9], [0, 0, 0], C.azure, s > 0 ? "crankR" : "crankL"); for (const d of [-1, 1]) b.pin([AX + d, Y, s * 8.5]); }

    b.step("Rockers", "A rocker hangs on each shoulder and swings to and fro.",
      ["Push a grey Axle 5 through the end holes of the two short legs, from outside, so that half a hole of it sticks out on the inside. Push a half bush onto that end.",
        "Push a grey bush onto its outer end, up to the post.",
        "Hang an azure Beam 7 on it by its end hole, and hold it with a half bush. Leave the beam a little room."],
      { check: "The beam swings by itself when you tilt the turtle." });
    for (const s of SIDES) {
      b.axle(5, [POST, PIVOT, s * 7.5]); b.add("halfBush", [POST, PIVOT, s * 5.25]); b.add("bush", [POST, PIVOT, s * 8]); b.add("halfBush", [POST, PIVOT, s * 9.75]);
      b.beam(7, [POST, PIVOT, s * 9], [0, 0, KNEE - Q], C.azure, s > 0 ? "rockerR" : "rockerL");
    }

    b.step("Flippers", "One long beam, the oar, carries both flippers of a side.",
      ["Push a black pin into the 1st, 3rd, 10th and 12th hole of a black Beam 15, all from the same side.",
        "Lay a black frame 5×7 flat, its short edge at the first two pins, and press it on with the two outer ones of the three holes in that edge. Press a second one onto the other two pins. Build another oar like that for the other side.",
        "Push a smooth pin into the lowest hole of each rocker and into the back end hole of each crank, from outside.",
        "Press the oar onto them: the rocker's pin goes into its 2nd hole, the crank's into its 13th. The flippers point outwards. Hold the rocker and the crank from behind with a finger."],
      { check: "Lift the turtle and turn a crank once round by hand, first up and to the front. The flippers go up and forwards, and then down and back.", tip: "The crank goes round, but the flippers go in a <b>flat loop</b>: forwards up in the air, and back down on the ground. That is how the turtle gets on." });
    for (const s of SIDES) {
      const n = s > 0 ? "R" : "L", k: V3 = [POST + ROCKER * Math.sin(KNEE), PIVOT - ROCKER * Math.cos(KNEE), 0], pin: V3 = [AX - ARM, Y, 0], dir = Math.atan2(pin[1] - k[1], pin[0] - k[0]);
      const on = (d: number, z: number): V3 => [k[0] + d * Math.cos(dir), k[1] + d * Math.sin(dir), s * z];
      b.beam(15, on(-1, 10), [0, 0, dir], C.black, `oar${n}`);
      for (const at of [0, 9]) {
        b.add("frame", on(at, 14), { rot: orient([0, 0, 1], [Math.cos(dir), Math.sin(dir), 0]), args: { l: 7, w: 5 } }, `${at ? "hind" : "front"}${n}`);
        for (const d of [-1, 1]) b.pin(on(at + d, 10.5));
      }
      for (const d of [0, OAR]) b.add("smoothPin", on(d, 9.5));
    }

    b.step("Shell", "A smaller frame on top finishes the shell. You can still see the lights and press the button.",
      ["The top of the hub has a hole near each corner. Push a black pin into each of the four.", "Press a magenta frame 7×11 onto them, with the corner holes."],
      { check: "Lift the turtle and turn both cranks by hand. Nothing touches the shell." });
    b.add("frame", [0, Y + 4, 0], { rot: flat, args: { l: 11, w: 7 } }, "shell");
    for (const x of [-5, 5]) for (const z of [-3, 3]) b.pin([x, Y + 3.5, z], "y");
    // round the hub's front corners, inside the frames: outside there are the rockers
    for (const s of SIDES) b.cable(s > 0 ? "B" : "A", [[4.8, 2.5, s * 5.4], [5.9, 3.4, s * 4.2], [5.6, 5.6, s * 4.2], [3.6, 6, s * 4.7]]);

    /** So far up the slope, and so high above it. */
    const beach = (d: number, h: number): V3 => [FOOT + d * Math.cos(STEEP) - h * Math.sin(STEEP), d * Math.sin(STEEP) + h * Math.cos(STEEP), 0];
    b.add("tape", [(FOOT + SEA) / 2, 0, 0], { args: { x: FOOT - SEA, z: 80, color: SAND }, prop: true });
    b.add("tape", [SEA - 25, 0, 0], { args: { x: 50, z: 80, color: C.blue }, prop: true }, "sea");
    b.add("block", beach(LONG / 2, -0.5), { rot: [0, 0, STEEP], args: { x: LONG, y: 1, z: 80, color: SAND }, prop: true }, "beach");
    b.add("tape", beach((GRASS[0] + GRASS[1]) / 2, 0.03), { rot: [0, 0, STEEP], args: { x: GRASS[1] - GRASS[0], z: 80, color: GREEN }, prop: true }, "grass");
  },
  camera: { pos: [27, 22, 42], target: [-0.5, 3, 3] },
  programCamera: { pos: [42, 62, 100], target: [22, 0, 0] },
  trail: ["A", "B"],
  done: "Every part is in. Fold up the spare cable of the motors and of the head and tuck it in between the motors and the hub. No cable may hang outside, where the rockers swing: lift the turtle and turn both cranks once round by hand to see that. Before every start, turn both cranks until they lie level and the end with the oar points to the back. To charge the hub, pull the head off with its beam. The USB socket is behind it, just above the frame, so for a thick plug the shell and the upper frame have to come off too. For the beach, put a board on the table, about 60 cm wide and at least 60 cm long, with something 5 cm high under its far end. A thin, stiff one is best, like strong cardboard. If its lower edge makes a step, cover it with paper. Lay a green sheet of paper across the board, its lower edge 30 cm from the bottom, and tape it down. Put the turtle on the table with its head 4 cm in front of the board. Tape blue paper to the table 10 cm behind it, as wide as you can. The board and the table mustn't be green or blue.",
  controls: [{ port: "A", label: "Left flippers, motor A", min: -360, max: 360, from: "Cranks" }, { port: "B", label: "Right flippers, motor B", min: -360, max: 360, from: "Cranks" }],
  demos: [
    { caption: "One stroke of all four flippers.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=200)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. It feels which way the turtle points.", tags: ["hub"] },
    { name: "Belly", group: "Body", job: "A flat frame. The turtle lies on it between two strokes and slides on it.", tags: ["belly"] },
    { name: "Shell", group: "Body", job: "The upper frame holds the motors, the head and the shoulders. The small one on top only looks like a shell.", tags: ["rim", "shell"] },
    { name: "Left motor", group: "Flippers", port: "A", job: "Turns the left crank." },
    { name: "Right motor", group: "Flippers", port: "B", job: "Turns the right crank." },
    { name: "Cranks", group: "Flippers", job: "One end of each carries an oar round in a circle. The other end is a short leg: it pushes while the flippers are in the air.", tags: ["crankR", "crankL"] },
    { name: "Rockers", group: "Flippers", job: "They hold the front ends of the oars and let them swing only to and fro.", tags: ["rockerR", "rockerL", "postR", "postL"] },
    { name: "Flippers", group: "Flippers", job: "Four flat frames on two oars. They go forwards in the air and back on the ground.", tags: ["oarR", "oarL", "frontR", "frontL", "hindR", "hindL"] },
    { name: "Head", group: "Head", port: "C", job: "The colour sensor sees whether there is sand, grass or water under it.", steps: ["Head"] },
  ],
  readouts: w => { const p = pose(w); return [{ label: "Strokes", value: `${strokes(w)}` }, { label: "Turned", value: `${Math.abs(Math.round(p.left))}°` }]; },
  programs: [
    {
      title: "Crawl", goal: "The turtle makes at least four strokes up the beach and lies on its belly at the end.",
      desc: "One turn of the cranks is one stroke, and in each stroke the turtle gets two pushes: first from the short legs, while the flippers swing forwards through the air, and then from the flippers. After that it lies on its belly again, as a real sea turtle does. Try 180 instead of 360, and then -360. Some kinds of turtles move their flippers in turns, left and right. To try that, write import motor at the top and await motor.run_for_degrees(port.B, 180, 300) before the loop. Now each side works against the other, and the turtle gets much less far.",
      ideas: ["motor pair", "for", "crank"],
      uses: [{ sig: "motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=300)", desc: "turns both cranks once, straight on" }],
      code: `${HEAD_CODE}
async def main():
    for n in range(4):
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=300)
        await runloop.sleep_ms(500)

runloop.run(main())
`,
      check: w => { const n = strokes(w); return fell(w) ?? (n < 4 ? `Both cranks have made ${n} whole ${n === 1 ? "turn" : "turns"} forwards. It takes 4.` : undefined) ?? (pose(w).x < 20 ? "It isn't further up the beach than at the start." : undefined) ?? lies(w); },
    },
    {
      title: "Up to the grass", goal: "The turtle crawls up the beach and stops with its head over the grass.",
      desc: "After every stroke the turtle looks down with its colour sensor. As long as it sees no green, it goes on. For the sensor, sand is white. How many strokes does the turtle need? What happens if it looks only after every sixth stroke? Try 360 * 6. On a real beach, be ready to catch it.",
      ideas: ["while", "colour sensor", "until it is there"],
      uses: [{ sig: "color_sensor.color(port.C)", desc: "the colour under the head" }],
      code: `${LOOK}${STROKE}
async def main():
    while color_sensor.color(port.C) != color.GREEN:
        await stroke()

runloop.run(main())
`,
      check: w => fell(w) ?? (sees(w) !== ON_GRASS ? "At the end there is no grass under its head." : undefined) ?? lies(w),
    },
    {
      title: "Back to the sea", goal: "The turtle turns round and crawls until its head is over the water.",
      desc: "When one crank turns forwards and the other one backwards, the turtle turns on the spot, by about 10° with every stroke. Both sides have to push at the same moment for that, so both cranks first make a quarter turn together. Take the two parts of 90° and 270° away, and turning takes more than three times as long. The turtle also drifts so far to the side that it can miss the sea: then press Stop. The hub measures how far the turtle has turned.",
      ideas: ["function", "yaw", "two motors against each other"],
      uses: [{ sig: "motion_sensor.tilt_angles()[0]", desc: "how far the hub has turned, in tenths of a degree" }],
      code: `${LOOK}${STROKE}
${TURN}
async def main():
    await turn_round()
    while color_sensor.color(port.C) != color.BLUE:
        await stroke()

runloop.run(main())
`,
      check: w => fell(w) ?? (Math.abs(pose(w).left) < 120 ? `It has turned by only ${Math.round(Math.abs(pose(w).left))}°.` : undefined) ?? (sees(w) !== ON_SEA ? "At the end there is no water under its head." : undefined) ?? lies(w),
    },
    {
      title: "A nest in the grass", type: "Challenge", goal: "The turtle crawls up to the grass, rests there for at least a second, and comes back to the sea.",
      desc: "Sea turtles leave the water only to lay their eggs. They crawl up to a place that the waves don't reach, and afterwards back into the sea. This program does both, so it takes nearly a minute; with 2× it is faster. A real model never goes quite straight. How could it steer back? An extra stroke on one side turns it by a few degrees.",
      ideas: ["function", "sequence", "steering"],
      uses: [{ sig: "await crawl_to(color.GREEN)", desc: "one function for both ways, with the colour to look for" }],
      code: `${LOOK}${STROKE}
async def crawl_to(place):
    while color_sensor.color(port.C) != place:
        await stroke()

${TURN}
async def main():
    await crawl_to(color.GREEN)
    await runloop.sleep_ms(1500)
    await turn_round()
    await crawl_to(color.BLUE)

runloop.run(main())
`,
      check: w => {
        const bad = fell(w); if (bad) return bad;
        const seen = w.coloursSeen, s = w.trail!.stands, grass = seen.find(x => x.colour === ON_GRASS);
        if (!grass) return "The program hasn't seen any green with the colour sensor.";
        // the head stays over the grass for up to two more strokes. A rest counts when it lasts until the program has seen the grass, or comes after that
        const there = cranks(w.trail!.when(grass.t)), near = (at: number[]) => cranks(at).every((a, i) => a - there[i] > -40 && a - there[i] < 760);
        const rest = s.reduce((most, x, i) => { const end = s[i + 1]?.t ?? w.hub.time; return end >= grass.t - 0.1 && near(x.at) ? Math.max(most, end - x.t) : most; }, 0);
        if (rest < 0.95) return "It hasn't rested for a second with its head over the grass.";
        return (sees(w) !== ON_SEA ? "At the end there is no water under its head." : undefined) ?? lies(w);
      },
    },
  ],
});
export default seaturtle;
