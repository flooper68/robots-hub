import * as THREE from "three";
import type { Model } from "../library/build";
import { turnOf } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

// Seen as its user sees it: x to the right, z towards you.
/**
 * The board leans back by a 3-4-5 triangle, 53° from the table. `on` gives a place on it: x across from its middle,
 * k holes up along it from the bend of the bent beams, n layers out from it. The plate is layer 0, its rows are k = 3 … 21.
 */
const Q = Math.PI / 2, LEAN = -Math.asin(0.6), UP: V3 = [0, 0.8, -0.6], DOWN: V3 = [0, -0.8, 0.6], OUT: V3 = [0, 0.6, 0.8], IN: V3 = [0, -0.6, -0.8];
const on = (x: number, k: number, n: number): V3 => [x, 0.5 + 0.8 * k + 0.6 * n, -0.6 * k + 0.8 * n], flat = (t = 0): V3 => [LEAN, 0, t];

/** The axles of the flap and of the star are this far up the board. */
const FLAP = 5, STAR = 16;
/** Places on the star, which stands as a plus: a runs to the right, d up the board. */
const star = (a: number, d: number, n: number) => on(a, STAR + d, n);
/** A 2 × 2 brick on its side: 16 × 16 × 9.6 mm, 1.2 g. Its studs are left out. */
const BRICK = { x: 1.98, y: 1.2, z: 1.98, loose: 1, density: 0.46 };
/** As they lie when they were loaded: x and k from the star's axle. The first came round from the right with a quarter turn, so it stands on end. */
const QUEUE = [{ color: C.azure, x: -2.6, k: 1.46, turn: Q }, { color: C.white, x: 1.6, k: 1.07, turn: 0 }];

/** Where the bricks are now: in a lane, on the star, or (null) somewhere else. A lane ends where the flap's tip swings. */
const bricks = (w: World, m: Model) => QUEUE.map(({ color }, i) => {
  const p = new THREE.Vector3(...m.project.placements[m.tags[`brick${i}`]].pos).applyMatrix4(w.propMatrix(m.tags[`brick${i}`]) ?? new THREE.Matrix4());
  const k = 0.8 * (p.y - 0.5) - 0.6 * p.z, n = 0.6 * (p.y - 0.5) + 0.8 * p.z, onBoard = n > 0.5 && n < 2.5;
  const at = onBoard && k > 3 && k < FLAP + 5 && Math.abs(p.x) < 4.6 ? (p.x < 0 ? "left" : "right") : onBoard && k > STAR && Math.hypot(p.x, k - STAR) < 3.6 ? "star" : null;
  return { azure: color === C.azure, at };
});
/** Are the first `n` bricks in their lanes, the others still on the star, and have both motors done their turns and no more? */
const sorted = (w: World, m: Model, n: number) => {
  for (const [i, { azure, at }] of bricks(w, m).entries()) {
    const want = i >= n ? "star" : azure ? "left" : "right", place = (x: string | null) => (x === "star" ? "on the star" : x ? `in the ${x} lane` : "neither on the star nor in a lane");
    if (at !== want) return `Brick ${i + 1}, ${azure ? "azure" : "white"}, should be ${place(want)}, but it is ${place(at)}.`;
  }
  const flap = turnOf(w, m, "flap"), star = turnOf(w, m, "star");
  if (Math.abs(flap) > 4) return `The flap leans by ${Math.round(flap)}°. It should end upright.`;
  return Math.abs(Math.abs(star) - 90 * n) < 4 ? undefined : `The star has turned by ${Math.round(Math.abs(star))}°, not by ${90 * n}°.`;
};

const PRE = `from hub import port, light_matrix
import color, color_sensor, motor, runloop

LEFT = 38      # the flap leans to the right and opens the left lane
RIGHT = -38

async def flap_to(angle):
    await motor.run_to_relative_position(port.A, angle, 200)

async def show_next():
    await motor.run_for_degrees(port.B, -47, 100)    # the left arm dips: the brick slides to the wall
    await runloop.sleep_ms(300)
    await motor.run_for_degrees(port.B, 27, 100)     # and comes up under the sensor

async def drop():
    await motor.run_for_degrees(port.B, -70, 100)    # the rest of the quarter turn
    await runloop.sleep_ms(500)                      # let the brick slide down

`;

export const sorterbot = robot({
  id: "sorterbot", name: "Colour sorter", time: "about 60 min", level: "Intermediate", engine: "dynamic",
  blurb: "A star with four pockets carries small bricks past a colour sensor and drops them one at a time. A flap below sends each one to the left or to the right.",
  build: b => {
    const across = (x: number, k: number, n: number) => b.add("pin", on(x, k, n), { rot: [0, Q, 0] });
    const pin = (x: number, k: number, n: number) => b.add("pin", on(x, k, n), { rot: flat() }), long = (x: number, k: number, n: number) => b.add("longPin", on(x, k, n), { rot: flat() });

    b.step("Hub and foot", "The hub lies in front of a flat frame.", [
      "Lay the azure 11 × 15 frame on the table with a short side towards you.",
      "That side has holes in its front face. Put a black pin on each side of the middle one.",
      "Press the hub on, lights up, with its USB socket towards the frame.",
    ], { check: "Ports A, C and E are on the left, B, D and F on the right. The hub and the frame lie flat." });
    b.add("hub", [0, 2, 9], { rot: [0, Q, 0] }, "hub").add("frame", [0, 0.5, -4], { rot: orient([0, 0, 1], [1, 0, 0]), args: { l: 15, w: 11 } }, "foot");
    for (const x of [-2, 2]) b.pin([x, 0.5, 3.5]);

    b.step("Leaning board", "A yellow board leans back on two bent beams.", [
      "In each long side of the azure frame, put an axle-pin, round end first, into the front hole and a black pin into the next.",
      "In each long edge of the yellow plate, put a black pin into the lowest hole and an axle-pin, round end first, into the next.",
      "Press a bent beam 7-3 on from each side. Its short arm lies along the frame, with the bend on the black pin and the end on the axle-pin.",
      "Its long arm goes up the edge of the plate, with the end on the axle-pin.",
    ], { check: "The lower edge of the plate is just behind the front of the frame. The board leans away from you.", tip: "<b>53° from the table:</b> steep enough for bricks to slide down, and they still lie against the board." });
    // the simulated sensor takes an uncoloured plate for light grey
    b.add("frame", on(0, 12, 0), { rot: flat(Q), args: { l: 19, w: 11, color: C.yellow } }, "board");
    for (const s of [-1, 1]) {
      b.add("bent", on(6 * s, 6, 0), { rot: orient(DOWN, OUT), args: { kind: "7-3" } });
      b.pin([5.5 * s, 0.5, 0], "x").add("axlePin", [5.5 * s, 0.5, 2], { rot: orient([0, 0, 1], [0, -s, 0]) });
      across(5.5 * s, 4, 0).add("axlePin", on(5.5 * s, 6, 0), { rot: orient(DOWN, s > 0 ? IN : OUT) });
    }

    b.step("Braces", "Two beams hold the board up from behind.", [
      "Put a black pin into the last hole of each long side of the azure frame.",
      "Put a black pin into the fifth hole from below in each long edge of the plate.",
      "Press a magenta Beam 11 onto these two pins on each side, by its end holes.",
    ], { check: "Push the top of the board. It doesn't move.", tip: "<b>A triangle can't fold.</b> The frame, the board and the brace make one on each side." });
    for (const s of [-1, 1]) { b.beam(11, [6 * s, 0.5, -10], orient([0, 0.96, 0.28], [0, -0.28, 0.96]), C.magenta); b.pin([5.5 * s, 0.5, -10], "x"); across(5.5 * s, 12, 0); }

    b.step("Lanes", "Walls two beams high go round the board, below and on both sides.", [
      "Put 2 long pins, 1 hole deep, into the lowest row of the board, in the third hole from each side. Press 2 magenta Beam 11s onto them, one on the other.",
      "Put 2 long pins, also 1 hole deep, into the outermost column on each side: in the third and the 11th row from below.",
      "On each side, press 2 magenta Beam 11s onto these pins, one on the other, with their second and tenth holes. They start in the second row.",
    ], { check: "The walls are two beams high all the way.", tip: "<b>Why two high?</b> A brick lies 16 mm deep on the board. Over a single beam it can tumble out." });
    for (const n of [1, 2]) b.beam(11, on(-5, 3, n), flat(), C.magenta, n === 2 ? "lanes" : undefined);
    for (const x of [-3, 3]) long(x, 3, 1);
    for (const s of [-1, 1]) { for (const n of [1, 2]) b.beam(11, on(5 * s, 4, n), flat(Q), C.magenta); for (const k of [5, 13]) long(5 * s, k, 1); }

    b.step("Motors", "Two large motors sit behind the board.", [
      "Put 4 long pins into the rotor side of each large motor, 1 hole deep: one on each side of the rotor, and 2 in the next pair of holes.",
      "Lift the robot off the table. First motor: bring it up behind the board through the open foot, rotor end down, with the rotor behind the third hole from below in the middle column. Press it on. It gets port A.",
      "Second motor: lay it across, its cable end to the right (seen from the front), with the rotor behind the 14th hole from below in the same column. Press it on. It gets port B.",
    ], { check: "Look from the front through the third and the 14th hole of the middle column: there is a cross hole behind each. The lowest hole is under the wall, but it counts." });
    b.add("motorL", on(0, FLAP, -1.5), { rot: flat(-Q), args: { port: "A" } }, "flapMotor").add("motorL", on(0, STAR, -1.5), { rot: flat(Math.PI), args: { port: "B" } }, "starMotor");
    for (const x of [-2, 2]) for (const k of [0, 4]) long(x, FLAP + k, -1);
    for (const x of [0, 4]) for (const k of [-2, 2]) long(x, STAR + k, -1);

    b.step("Flap", "A flap on the lower motor opens one lane and shuts the other.", [
      "Join 2 azure Beam 7s, one on the other, with a black pin through their last holes.",
      "Push a long pin from the front through their second holes, until 1 hole of it sticks out. Press a Beam 2 onto it, its cross hole over the first holes of the beams.",
      "Push an Axle 6 through the cross hole, both beams and the board into the lower motor. The Beam 2 is in front. Turn the flap so that it points straight up.",
    ], { mechanism: "flap", check: "The flap swings 38° to each side. There its tip is close to the side wall, and no brick fits between them.", tip: "<b>Lean right, go left.</b> The flap is a slide: when it leans to the right, a brick rolls off it into the left lane." });
    for (const n of [1, 2]) b.beam(7, on(0, FLAP, n), flat(Q), C.azure, n === 2 ? "flap" : undefined);
    b.add("beam2", on(0, FLAP, 3), { rot: flat(Q) }); long(0, FLAP + 1, 2); pin(0, FLAP + 6, 1.5);
    b.add("axle", on(0, FLAP, 0.5), { rot: flat(), args: { length: 6 } });

    b.step("Upper walls", "The star gets a wall on each side, and the left one gets two posts.", [
      "Right: lay a magenta Beam 5 along the second column from the right, from row 14 to row 18. Fix it with 2 black pins through its second and fourth holes.",
      "Left: press 2 grey cross blocks with their own pins into the second column from the left, one right above the other. The lower one goes into rows 13 and 15, the upper one into rows 16 and 18.",
      "Put 2 black pins into the left side of each cross block.",
      "Press an azure L-beam 3 × 5 onto each pair by the end holes of its short leg, with the corner at the lower end. The long legs stand up from the board. They are the posts.",
    ], { check: "Between the two posts there is room for 2 more. The cross blocks make a wall without a gap." });
    b.beam(5, on(4, 16, 1), flat(Q), C.magenta, "wall"); for (const k of [17, 19]) pin(4, k, 0.5);
    for (const k of [15, 18]) {
      b.add("crossPins", on(-4, k + 1, 1), { rot: flat() }).add("lbeam", on(-5, k, 1), { rot: orient(UP, OUT), args: { a: 3, b: 5, color: C.azure } });
      for (const f of [0, 2]) across(-4.5, k + f, 1);
    }

    b.step("Arms", "Two crossed beams with a longer tip at each end make four arms.", [
      "Each arm is half of a magenta Beam 5 with a yellow Beam 3 at its end. 2 holes of the Beam 3 lie on the Beam 5, 1 sticks out.",
      "First Beam 5: lay a Beam 3 on top of each end. Join the left one with 2 black pins. Join the right one with only 1, in the fourth hole of the Beam 5. Its fifth hole stays free.",
      "Second Beam 5: lay a Beam 3 under each end. Join each with 1 black pin, in the end hole of the Beam 5.",
      "Lay the second Beam 5 across the first, middle hole on middle hole. The two fit into each other.",
      "Push an Axle 7 through both middle holes and through the board into the upper motor, until 2 holes of the axle stick out in front of the arms.",
    ], { check: "All four arms are equally long. They still turn loosely on the axle.", tip: "<b>No azure and no white here:</b> the arms pass close to what the sensor looks at. If they had the colour of a brick, it could take an arm for one." });
    b.beam(5, star(-2, 0, 1), flat(), C.magenta, "star").beam(5, star(0, -2, 2), flat(Q), C.magenta);
    for (const a of [-3, 1]) b.beam(3, star(a, 0, 2), flat(), C.yellow).beam(3, star(0, a, 1), flat(Q), C.yellow);
    for (const [a, d] of [[-2, 0], [-1, 0], [1, 0], [0, -2], [0, 2]]) pin(a, STAR + d, 1.5);
    b.add("axle", on(0, STAR, 1), { rot: flat(), args: { length: 7 } });

    b.step("Star", "A T-beam holds the arms square, and a Beam 2 locks them to the axle.", [
      "Turn the arms until they stand as a plus, with the free hole on the right.",
      "Push 3 long pins in from the front until their collars stop them, so that 1 hole of each sticks out: one into the free hole, and one into the other Beam 5 on each side of the axle, next to it.",
      "Press a black T-beam onto the axle and the 3 pins, its stem to the right.",
      "Put a black pin into the middle hole of the stem. Press a Beam 2 onto it and onto the end of the axle, its cross hole on the axle.",
    ], { mechanism: "sorter", check: "The star turns only with the motor. Turn it by hand: its arms pass close to both walls and don't touch them. Leave it as a plus.", tip: "<b>One at a time:</b> each brick has a pocket of its own, so the next one can't push into its way." });
    b.add("tbeam", star(0, 0, 3), { rot: flat() });
    for (const [a, d] of [[2, 0], [0, -1], [0, 1]]) long(a, STAR + d, 2);
    pin(1, STAR, 3.5).add("beam2", star(0, 0, 4), { rot: flat() });

    b.step("Colour sensor", "The sensor looks down into the upper left pocket.", [
      "Put 2 black pins into the left side of each post, in its third and fifth holes from the board.",
      "Press a magenta Beam 5 onto each post, so that it reaches 2 holes further out.",
      "On the right side of these two beams, in their last holes: put a long pin into the upper one, so that 2 holes of it stick out, and a black pin into the lower one.",
      "Press a third magenta Beam 5 onto both pins: its upper end hole on the long pin, its second hole from below on the black pin. Put a black pin into its middle hole, from the right.",
      "Press the colour sensor onto the long pin and this black pin, looking at the board. It gets port C.",
    ], { check: "Turn the star by hand: it doesn't touch the sensor.", tip: "<b>17 mm</b> are left between the sensor and a brick. That is close to the 16 mm at which it sees colours best." });
    for (const k of [15, 18]) { b.beam(5, on(-6, k, 3), orient(OUT, UP), C.magenta); for (const n of [3, 5]) across(-5.5, k, n); }
    across(-5.5, 15, 7).add("longPin", on(-5, 18, 7), { rot: [0, Q, 0] }).beam(5, on(-5, 14, 7), orient(UP, IN), C.magenta);
    across(-4.5, 16, 7).add("colour", on(-3, 17, 7), { rot: orient(IN, UP), args: { port: "C" } }, "eye");
    b.cable("C", [[-8, 14, 1]]); // beside the lanes, not in front of them

    QUEUE.forEach(({ color, x, k, turn }, i) => b.add("block", on(x, STAR + k, 0.45 + BRICK.z / 2 + 0.01), { rot: flat(turn), args: { ...BRICK, color }, prop: true }, `brick${i}`));
  },
  camera: { pos: [18, 27, 36], target: [0, 7.6, 0.5] },
  done: "Every part is in. Now it needs bricks: 2 × 2, azure and white. The expansion set has two of each. Point the flap straight up and turn the star until it stands as a plus. Lay a brick on the right arm, one of its sides on the board and its studs pointing up the board. Turn the star a quarter turn anticlockwise by hand: now this brick is under the sensor. Push a spare Axle 5 through the end hole of the top arm into the board, so that the star stands straight, and take it out again. Then lay a second brick on the right arm in the same way. If a brick lies differently, the sensor can miss it.",
  controls: [{ port: "A", label: "Flap, motor A", min: -38, max: 38, from: "Flap" }, { port: "B", label: "Star, motor B", min: -360, max: 360, from: "Star" }],
  demos: [
    { from: "Flap", caption: "The flap leans to the right and opens the left lane. Then the other way round.", code: "await motor.run_for_degrees(port.A, 38, 200)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, -76, 200)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, 38, 200)" },
    { from: "Star", caption: "On by 47°, back by 27°: here the program looks. Then 70° on: the brick drops, and the next one takes its place.", code: "await motor.run_for_degrees(port.A, 38, 200)\nawait motor.run_for_degrees(port.B, -47, 100)\nawait runloop.sleep_ms(300)\nawait motor.run_for_degrees(port.B, 27, 100)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.B, -70, 100)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. It lies in front, so its lights are easy to read.", tags: ["hub"] },
    { name: "Foot", group: "Body", job: "A frame in one piece. Everything stands on it.", tags: ["foot"] },
    { name: "Board", group: "Body", job: "Leans back at 53°. The bricks slide down it.", tags: ["board"] },
    { name: "Braces", group: "Body", job: "Hold the board and both motors up from behind.", steps: ["Braces"] },
    { name: "Lanes", group: "Sorting", job: "Azure bricks end up on the left, white ones on the right.", steps: ["Lanes"] },
    { name: "Flap motor", group: "Sorting", port: "A", job: "Leans the flap 38° to one side or the other." },
    { name: "Flap", group: "Sorting", job: "A slide that shuts one lane and leads into the other.", steps: ["Flap"] },
    { name: "Star motor", group: "Feeding", port: "B", job: "Turns the star by a quarter for each brick, with a short step back on the way." },
    { name: "Star", group: "Feeding", job: "Four pockets. The upper two hold a brick each. It lets go of one at a time.", steps: ["Arms", "Star"] },
    { name: "Colour sensor", group: "Sensors", port: "C", job: "Sees the colour of the brick that falls next, or yellow, the board, when there is none." },
  ],
  readouts: (w, m) => {
    const all = bricks(w, m), seen = w.colour("C")?.colour, at = (lane: string) => String(all.filter(b => b.at === lane).length);
    return [{ label: "Sensor sees", value: seen === 4 ? "azure" : seen === 10 ? "white" : seen === 7 ? "yellow: the board" : "something else" }, { label: "In the left lane", value: at("left") }, { label: "In the right lane", value: at("right") }];
  },
  programs: [
    {
      title: "One brick", goal: "Send the first brick into the lane for its colour. The other one stays on the star.", desc: "Bring the brick under the sensor, look, set the flap, then let go. The flap has to be in place before the brick slides down.",
      ideas: ["if / else", "functions", "order of actions"],
      uses: [{ sig: "color_sensor.color(port.C)", desc: "the colour as a number, the same as color.AZURE or color.WHITE" }, { sig: "motor.run_to_relative_position(port, angle, velocity)", desc: "turn to an angle, counted from where the position was reset to 0" }],
      code: `${PRE}async def main():
    motor.reset_relative_position(port.A, 0)    # start with the flap upright
    await show_next()
    if color_sensor.color(port.C) == color.AZURE:
        await flap_to(LEFT)
    else:
        await flap_to(RIGHT)
    await drop()
    await flap_to(0)

runloop.run(main())
`,
      check: (w, m) => sorted(w, m, 1),
    },
    {
      title: "Until it is empty", goal: "Azure bricks on the left, white ones on the right, and stop when no brick is left.", desc: "The same actions, over and over. When the sensor sees neither azure nor white, no brick is left and the loop ends.",
      ideas: ["while", "elif", "break"],
      uses: [{ sig: "break", desc: "leave the loop at once" }],
      code: `${PRE}async def main():
    motor.reset_relative_position(port.A, 0)    # start with the flap upright
    while True:
        await show_next()
        seen = color_sensor.color(port.C)
        if seen == color.AZURE:
            await flap_to(LEFT)
        elif seen == color.WHITE:
            await flap_to(RIGHT)
        else:
            break
        await drop()
    await motor.run_for_degrees(port.B, 20, 100)     # make the star a plus again
    await flap_to(0)

runloop.run(main())
`,
      check: (w, m) => sorted(w, m, 2),
    },
    {
      title: "Sort and count", type: "Challenge", goal: "Sort all the bricks and show how many went left and how many went right.", desc: "Two variables count along. At the end the hub shows both numbers, the left lane first. Only two bricks fit on the star. Change the program so that it waits 5 seconds and looks once more before it stops: then you can load the next two.",
      ideas: ["variables", "counting", "str"],
      uses: [{ sig: "light_matrix.write(text)", desc: "run a text across the hub's lights" }],
      code: `${PRE}async def main():
    motor.reset_relative_position(port.A, 0)    # start with the flap upright
    left, right = 0, 0
    while True:
        await show_next()
        seen = color_sensor.color(port.C)
        if seen == color.AZURE:
            left += 1
            await flap_to(LEFT)
        elif seen == color.WHITE:
            right += 1
            await flap_to(RIGHT)
        else:
            break
        await drop()
    await motor.run_for_degrees(port.B, 20, 100)     # make the star a plus again
    await flap_to(0)
    print("left", left, "right", right)
    light_matrix.write(str(left) + " " + str(right))
    await runloop.sleep_ms(2000)                     # time to read it

runloop.run(main())
`,
      check: (w, m) => {
        const all = bricks(w, m), want = `${all.filter(b => b.at === "left").length} ${all.filter(b => b.at === "right").length}`;
        return sorted(w, m, 2) ?? (w.hub.matrix === want ? undefined : `The hub shows "${w.hub.matrix}", but the lanes hold ${want}.`);
      },
    },
  ],
});
export default sorterbot;
