import * as THREE from "three";
import { r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/** The large motor behind the hub: where its rotor is, and how high the rotor ends. The explorer stands on it. */
const NECK = -5, H = 8;
/** The colour sensor's middle, in front of the hub, and the point between the drive wheels, round which the robot turns. */
const EYE = 10, AXLE = -4;
const UP: V3 = orient([1, 0, 0], [0, 0, -1]), BACK: V3 = orient([0, 0, 1], [0, 1, 0]);
/** A pin with its short end on the outside, on the left (-1) or on the right (1). */
const out = (s: number): V3 => (s > 0 ? orient([-1, 0, 0], [0, 1, 0]) : orient([1, 0, 0], [0, 1, 0]));

/** The maze: places `STEP` apart, each with a square tile of `TILE`. The robot starts one step before the middle of the nearest row. */
const STEP = 22, TILE = 9, ACROSS = 3, ROWS = 4, FIRST = AXLE + STEP;
const KINDS = [{ name: "green", color: "#00852b" }, { name: "blue", color: C.blue }, { name: "yellow", color: C.yellow }, { name: "magenta", color: C.magenta }, { name: "red", color: C.red }];
const G = 0, B = 1, Y = 2, R = 4;
/** As the robot sees it, the farthest row first. With green to the right and blue to the left it gets to the red tile on the left, the other way round to the one on the right. */
const MAZE = [
  R, B, R,
  G, Y, B,
  B, G, null,
  B, G, B,
];
const place = (i: number): [number, number] => [FIRST + STEP * (ROWS - 1 - Math.floor(i / ACROSS)), STEP * ((i % ACROSS) - 1)];

/** Where the robot is: the point between its drive wheels, and how far it has turned to the right since the start. */
const pose = (w: World) => { const m = w.bodyMatrix(w.mech.root), p = new THREE.Vector3(AXLE, 0, 0).applyMatrix4(m), e = m.elements; return { x: p.x, z: p.z, right: (Math.atan2(e[2], e[0]) * 180) / Math.PI }; };
/** How far it has driven, in cm: the average of the two wheels, so turning on the spot doesn't count. */
const driven = (w: World) => { const { A = 0, B = 0 } = w.hub.angles(); return ((B - A) / 720) * 17.6; };
/** The tile it stands on: its colour and how far the robot is from its middle, in cm. */
const under = (w: World) => {
  const p = pose(w), i = MAZE.findIndex((_, k) => { const [x, z] = place(k); return Math.max(Math.abs(p.x - x), Math.abs(p.z - z)) < TILE / 2; }), k = i < 0 ? null : w.tiles!.now[i];
  return k === null ? null : { name: KINDS[k].name, off: Math.hypot(p.x - place(i)[0], p.z - place(i)[1]) * 0.8 };
};
export const found = (w: World) => { const t = under(w); return !t ? "The robot doesn't stand on a tile." : t.name !== "red" ? `The robot stands on a ${t.name} tile, not on a red one.` : t.off > 2 ? `The robot stands ${t.off.toFixed(1)} cm from the middle of the red tile.` : undefined; };
const red = (w: World) => w.tiles!.was.findIndex(t => t.kind === R);
const NONE = "The robot hasn't stood on a red tile.";
/** Has it been at a treasure, and is it back where it started? */
export const home = (w: World) => {
  const p = pose(w), off = Math.hypot(p.x - AXLE, p.z) * 0.8;
  if (red(w) < 0) return NONE;
  if (off > 5) return `The robot stands ${r0(off)} cm from where it started.`;
  return Math.abs(p.right) < 8 ? undefined : `The robot is back, but it is turned by ${r0(Math.abs(p.right))}°.`;
};
/** Has it been at one treasure, then at the start, and does it stand at another one? */
export const bothFound = (w: World) => {
  const { was, now } = w.tiles!, first = red(w);
  if (now.filter(k => k === R).length < 2) return "Only one red tile lies on the floor, or none. This program needs two.";
  if (first < 0) return NONE;
  if (!was.some((t, i) => i > first && t.place < 0)) return "The robot hasn't gone back to the start after the first red tile.";
  return found(w) ?? (was[was.length - 1].place === was[first].place ? "The robot has been at the same red tile twice, and not at the other one." : undefined);
};

const PRE = `from hub import light_matrix, port, sound
import color, color_sensor, motor, motor_pair, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)
LEFT, STRAIGHT, RIGHT = -90, 0, 90

`;
const RULES = `RULES = {
    color.GREEN: RIGHT,
    color.BLUE: LEFT,
    color.YELLOW: STRAIGHT,
}
`;
const next = (rules = "RULES", arg = "") => `async def next_tile(${arg}):
    motor.reset_relative_position(port.B, 0)
    motor_pair.move(motor_pair.PAIR_1, 0, velocity=700)
    tile = color_sensor.color(port.D)
    while tile not in ${rules} and tile != color.RED:
        if motor.relative_position(port.B) > 1200:
            return None                   # no tile for 60 cm: lost
        await runloop.sleep_ms(10)
        tile = color_sensor.color(port.D)
    # the sensor is in front: 15 cm more, and the tile is between the wheels
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 303, 0, velocity=700)
    return tile

`;
const TURN = `async def turn(angle):
    await motor.run_to_absolute_position(port.C, angle, 500)    # look there
    motor.run_to_absolute_position(port.C, 0, 140)              # look ahead again during the turn
    degrees = round(angle * 2.7)                                # 2.7° of the wheels turn the robot by 1°
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, degrees, 100, velocity=400)

`;
const END = `async def treasure():
    light_matrix.show_image(light_matrix.IMAGE_HAPPY)
    for angle in (50, -50, 0):
        await motor.run_to_absolute_position(port.C, angle, 500)
    await sound.beep(660, 300)

`;
const LOST = `            motor_pair.stop(motor_pair.PAIR_1)
            light_matrix.show_image(light_matrix.IMAGE_SAD)
`;
const HUNT = `async def hunt(rules):
    trip, angle = [], 0
    while True:
        tile = await next_tile(rules)
        trip.append((angle, motor.relative_position(port.B)))    # turned, then drove
        if tile not in rules:
            motor_pair.stop(motor_pair.PAIR_1)
            if tile is None:
                light_matrix.show_image(light_matrix.IMAGE_SAD)
            else:
                await treasure()
            return trip
        angle = rules[tile]
        await turn(angle)

async def go_home(trip):
    await turn(RIGHT)
    await turn(RIGHT)
    for angle, degrees in reversed(trip):                        # the last one first
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, degrees, 0, velocity=700)
        await turn(-angle)
    await turn(RIGHT)
    await turn(RIGHT)

`;

export const treasure = robot({
  id: "treasure", name: "Treasure hunter", time: "about 55 min", level: "Intermediate",
  blurb: "Coloured tiles on the floor tell it where to turn. What each colour means is up to your program, and with other rules it finds another treasure.",
  build: b => {
    const y = b.base({ hub: 2 });
    b.step("Nose", "The colour sensor in front of the hub looks straight down at the floor.",
      ["The front of the hub has two columns of three holes. Push a black pin into the lowest hole of each.", "Push 2 black pins into one side of a magenta Beam 5: into the second and the fourth hole.", "Press the Beam 5 by its end holes onto the two pins in the hub, its own pins to the front.", "Hold the colour sensor with its eye down and its cable up. Two opposite sides have two holes each: press one of them onto the pins."],
      { check: "There is a gap of about 8 mm under the sensor.", tip: "<b>The sensor sees a tile before the wheels get there.</b> So the robot has to drive on for 15 cm until the middle of the tile is between its big wheels. Only then does it turn." });
    for (const s of [-1, 1]) b.pin([7.5, y, s * 2], "x").pin([8.5, y, s], "x");
    b.beam(5, [8, y, -2], orient([0, 0, 1], [0, 1, 0]), C.magenta, "noseBeam");
    b.add("colour", [EYE, y, 0], { rot: orient([0, -1, 0], [0, 0, 1]), args: { port: "D" } }, "eye");

    b.step("Neck motor", "A large motor behind the hub, its rotor up.",
      ["The back of the hub has two columns of three holes. Push a black pin into the highest hole of each.", "Push a black pin from the inside into the last hole at the back of each long black beam. Press a yellow Beam 3 onto each pin by its end hole and stand it upright.", "Hold the large motor with its rotor up and its cable to the back. Lower it between the two yellow beams, one hole behind its place, and push it forwards onto the pins in the hub.", "Push a long pin from the outside, long end first, through the middle hole of each yellow beam into the motor, up to the ring. Reach in from behind, between the wheel and the beam."],
      { check: "Take hold of the motor and shake it a little: the whole robot shakes with it." });
    for (const s of [-1, 1]) {
      b.pin([-3.5, y + 2, s * 2], "x").pin([-6, y, s * 3.5]).add("longPin", [-6, y + 1, s * 3], { rot: out(s) });
      b.beam(3, [-6, y, s * 3], [0, 0, Math.PI / 2], C.yellow, s < 0 ? "postA" : "postB");
    }
    b.add("motorL", [NECK, H - 1, 0], { rot: UP, args: { port: "C" } }, "neck");

    b.step("Explorer", "The body stands on the motor and turns with its rotor.",
      ["Turn the large motor's rotor until the mark on it is in line with the one on the motor. This is its zero.", "Four round holes go round the middle of the rotor. Push a black pin into the one at the front and the one at the back.", "Press a magenta connector block 3×3 flat onto them. The two sides with holes face the front and the back.", "Push a black pin into the top of the block on the left and on the right of its middle hole. Press a second block onto them, turned the same way.", "Push 2 black pins into the front of each block.", "Press 2 magenta Beam 5s upright onto these four pins, each by its two lowest holes."],
      { check: "Turn the rotor by hand a quarter to the left and to the right. The explorer doesn't touch the hub.", tip: "<b>Two blocks, one on the other,</b> hold each upright beam with two pins. With one pin each, the two beams could lean over together." });
    const flat: V3 = orient([0, 0, 1], [1, 0, 0]);
    for (const s of [-1, 1]) b.add("pin", [NECK + s, H, 0], { rot: UP }).add("pin", [NECK, H + 1, s], { rot: UP });
    b.add("block3", [NECK, H + 0.5, 0], { rot: flat }, "belly").add("block3", [NECK, H + 1.5, 0], { rot: flat }, "chest");
    for (const z of [-1, 1]) b.pin([NECK + 1.5, H + 0.5, z], "x").pin([NECK + 1.5, H + 1.5, z], "x").beam(5, [NECK + 2, H + 0.5, z], orient([0, 1, 0], [0, 0, 1]), C.magenta, z < 0 ? "sideA" : "sideB");

    b.step("Face", "Three yellow beams and two blue eyes.",
      ["Push a black pin into the front of each upright beam, into the highest and into the third hole from the top.", "Press a yellow Beam 3 across the two upper pins and another across the two lower ones.", "Hold a third Beam 3 between them. Push a long pin, long end first, through each of its end holes into the upright beam, up to the ring."],
      { check: "The two blue ends stick out by one hole. They are the eyes." });
    for (const z of [-1, 1]) { for (const r of [2.5, 4.5]) b.pin([NECK + 2.5, H + r, z], "x"); b.add("longPin", [NECK + 3, H + 3.5, z], { rot: BACK }); }
    for (const [r, tag] of [[2.5, "chin"], [3.5, "nose"], [4.5, "brow"]] as const) b.beam(3, [NECK + 3, H + r, -1], orient([0, 0, 1], [0, 1, 0]), C.yellow, tag);

    b.step("Hat", "A wheel against the sun.",
      ["Slide a 20-tooth gear onto one end of a grey Axle 9. The end of the axle stays 2 mm below the top of the gear. Then slide on a 56 mm wheel and a bush from the other end, up to the gear.", "Push the long free end down through the middle holes of the two magenta blocks. Turn it a little until it goes into the cross hole of the rotor. Push on until the wheel is 1 to 2 mm above the face."],
      { check: "Turn the hat: the explorer turns with it, and so does the rotor." });
    b.add("axle", [NECK, H + 3, 0], { rot: UP, args: { length: 9 } }).add("bush", [NECK, H + 5, 0], { rot: UP });
    b.add("wheel", [NECK, H + 6, 0], { rot: UP, args: { d: 56, w: 14 } }, "brim").add("gear", [NECK, H + 7.25, 0], { rot: UP, args: { teeth: 20 } }, "crown");

    MAZE.forEach((k, i) => { const [x, z] = place(i); b.add("tape", [x, 0, z], { args: { x: TILE, z: TILE, color: KINDS[k ?? 0].color }, prop: true }, `tile${i}`); });
  },
  tiles: { ask: "Lay the tiles", kinds: KINDS, across: ACROSS, point: [AXLE, 0, 0], tags: MAZE.map((_, i) => `tile${i}`), lie: MAZE },
  camera: { pos: [26, 22, 32], target: [0, 6, 0] },
  programCamera: { pos: [-60, 106, 0], target: [30, 0, 0], middle: [46, 0, 0] },
  done: "Every part is in. Tuck the spare cable away, clear of the wheels and of the explorer. For the maze, cut squares of 7 cm from paper: 5 blue, 3 green, 2 red and 1 yellow. Lay them on a pale floor in four straight rows of three, 18 cm from middle to middle. From left to right, the row nearest the robot is blue, green, blue. The second is blue, green and an empty place, the third green, yellow, blue, and the last red, blue, red. The program page shows the same maze. Put the robot in front of the green tile in the nearest row, pointing at it. The point between its big wheels is 18 cm from the middle of that tile.",
  controls: [{ port: "A", label: "Left wheel, motor A", min: -360, max: 360, from: "Drive wheels" }, { port: "B", label: "Right wheel, motor B", min: -360, max: 360, from: "Drive wheels" }, { port: "C", label: "Explorer, motor C", min: -90, max: 90, from: "Explorer" }],
  demos: [
    { from: "Drive wheels", caption: "Both wheels turn by the same amount, so it drives straight: out and back.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 180, 0, velocity=360)\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, -180, 0, velocity=360)" },
    { from: "Explorer", caption: "The explorer looks to the right, to the left and ahead.", code: "for angle in (90, -90, 0):\n    await motor.run_to_absolute_position(port.C, angle, 300)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. The nose and the neck motor are pinned to it.", tags: ["hub"] },
    { name: "Side beams", group: "Body", job: "The chassis. The drive motors and the front legs hang on them.", steps: ["Side beams"] },
    { name: "Left motor", group: "Drive", port: "A", job: "Turns the left wheel." },
    { name: "Right motor", group: "Drive", port: "B", job: "Turns the right wheel, and counts how far the robot has driven." },
    { name: "Drive wheels", group: "Drive", job: "56 mm across, so one turn rolls 176 mm.", steps: ["Drive wheels"] },
    { name: "Front wheels", group: "Drive", job: "They carry the front and turn freely.", steps: ["Front wheels"] },
    { name: "Colour sensor", group: "Sensors", port: "D", job: "Tells the program which colour lies under the nose.", tags: ["noseBeam"] },
    { name: "Neck motor", group: "Explorer", port: "C", job: "Turns the explorer to where the robot will go next.", tags: ["postA", "postB"] },
    { name: "Explorer", group: "Explorer", job: "Shows what the program has decided, before the robot does it.", steps: ["Explorer", "Face", "Hat"] },
  ],
  readouts: w => { const t = under(w), c = w.hub.angles().C ?? 0; return [{ label: "Stands on", value: t?.name ?? "bare floor" }, { label: "Driven", value: `${r0(driven(w))} cm` }, { label: "Explorer", value: Math.abs(c) < 3 ? "looks ahead" : `looks ${r0(Math.abs(c))}° to the ${c > 0 ? "right" : "left"}` }]; },
  programs: [
    {
      title: "Follow the colours", goal: "The robot stops on a red tile.",
      desc: "RULES is a dictionary: for each colour it holds an order. The robot drives until its sensor sees a tile, looks up the colour, and turns. Red is a treasure, and there are two. Change green to LEFT and blue to RIGHT, and see where it goes.",
      ideas: ["dictionary", "while", "function that returns something"],
      uses: [{ sig: "RULES[tile]", desc: "looks up what belongs to this colour: LEFT, STRAIGHT or RIGHT" }, { sig: "tile not in RULES", desc: "True when the dictionary has nothing for this colour" }],
      code: `${PRE}${RULES}
${next()}${TURN}${END}async def main():
    while True:
        tile = await next_tile()
        if tile is None:
${LOST}            break
        if tile == color.RED:
            await treasure()
            break
        await turn(RULES[tile])

runloop.run(main())
`,
      check: found,
    },
    {
      title: "There and back", goal: "The robot finds the treasure, and comes back to where it started.",
      desc: "On the way there the robot writes a list: how far it turned, and how far it drove after that. For the way back it reads the list from the end, and turns the other way each time.",
      ideas: ["list", "reversed", "pairs of numbers"],
      uses: [{ sig: "trip.append((a, b))", desc: "puts a pair of numbers at the end of the list" }, { sig: "for angle, degrees in reversed(trip):", desc: "takes the pairs one by one, the last one first" }],
      code: `${PRE}${RULES}
${next("rules", "rules")}${TURN}${END}${HUNT}async def main():
    trip = await hunt(RULES)
    await go_home(trip)

runloop.run(main())
`,
      check: home,
    },
    {
      title: "Both treasures", type: "Challenge", goal: "The robot finds one treasure, goes back to the start, and then stops at the other one.",
      desc: "The same tiles, read with two sets of rules. The functions don't know which rules they get: main() hands them over. Can you find rules that lead to no treasure at all?",
      ideas: ["a function that gets a dictionary", "reuse"],
      uses: [{ sig: "trip = await hunt(FIRST)", desc: "hunts with the first dictionary. Inside the function it is called rules" }],
      code: `${PRE}FIRST = {color.GREEN: RIGHT, color.BLUE: LEFT, color.YELLOW: STRAIGHT}
SECOND = {color.GREEN: LEFT, color.BLUE: RIGHT, color.YELLOW: STRAIGHT}

${next("rules", "rules")}${TURN}${END}${HUNT}async def main():
    trip = await hunt(FIRST)
    await go_home(trip)
    await hunt(SECOND)

runloop.run(main())
`,
      check: bothFound,
    },
    {
      title: "Your own maze", type: "Sandbox", goal: "No goal. Lay your own tiles with the buttons under the robot, and write the rules for them.",
      desc: "Press a place on the small map to lay another colour there. Magenta tiles are gems: the robot counts them and drives on. How many can it collect on its way to a treasure? One thing can't be done on this map with these rules: a maze in which it drives round for ever. Try it, and find out why.",
      ideas: ["counting", "if and else"], uses: [{ sig: "gems += 1", desc: "makes the number in gems one bigger" }, { sig: "light_matrix.write(text)", desc: "shows text on the hub's lights. str() turns a number into text" }],
      code: `${PRE}${RULES.replace("}\n", "    color.MAGENTA: STRAIGHT,\n}\n")}
${next()}${TURN}${END}async def main():
    gems = 0
    while True:
        tile = await next_tile()
        if tile is None:
${LOST}            break
        if tile == color.RED:
            await treasure()
            break
        if tile == color.MAGENTA:
            gems += 1
            light_matrix.write(str(gems))
            await sound.beep(880, 200)
        await turn(RULES[tile])
    print("Gems:", gems)

runloop.run(main())
`,
    },
  ],
});
export default treasure;
