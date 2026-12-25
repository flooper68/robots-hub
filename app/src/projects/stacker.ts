import * as THREE from "three";
import type { Model } from "../library/build";
import { bodyOf, r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { V3 } from "./types";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * A tray hangs on two equal arms and swings to and fro, level all the way. Above it two fingers hold a block. They open,
 * the block falls, and it lands where the tray is by then. Blocks lie loose on each other, so this one needs the physics
 * engine, and somebody to put the next block between the fingers.
 *
 * Layers from the tall frame (z −5) to the front: −4 the beams that hold the large motor and the bracket, −3 the arms,
 * −2 … 2 the tray, 0 the fingers and the blocks. The two motors of the fingers hang in front of its top bar.
 */
const F = -5, PIVOT = 11.5, R = 9, TRAY = PIVOT - R, FLOOR = TRAY + 2.5, HEAD = 15.5, FEET = HEAD - 3, GRIP = FEET + 1;
const UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], RIGHT: V3 = [1, 0, 0], LEFT: V3 = [-1, 0, 0];
/** A block is a little thinner than a hole. */
const THICK = 0.92;
const BLOCKS = ["block1", "block2", "block3", "block4", "block5"];

/** Where the middle of every block is, seen from the middle of the tray's floor (to the right, up, towards you), and whether it lies flat. */
const onTray = (w: World, m: Model) => {
  const T = w.bodyMatrix(bodyOf(w, m, "tray")!).clone().invert();
  return BLOCKS.map(t => {
    const i = m.tags[t], M = T.clone().multiply(w.propMatrix(i) ?? new THREE.Matrix4());
    return { at: new THREE.Vector3(...m.project.placements[i].pos).applyMatrix4(M).sub(new THREE.Vector3(0, FLOOR, 0)), flat: Math.abs(M.elements[5]) > 0.97 };
  });
};
/** The tower on the tray, from the bottom up: how far to the right of the tray's middle each block lies. It ends at the first level that has no block lying flat. */
const tower = (w: World, m: Model) => {
  const blocks = onTray(w, m), out: number[] = [];
  for (let k = 0; k < blocks.length; k++) { const b = blocks.find(({ at: p, flat }) => flat && Math.abs(p.y - (k + 0.5) * THICK) < 0.3 && Math.abs(p.x) < 4); if (!b) break; out.push(b.at.x); }
  return out;
};

const program = (names: string, body: string, { hub = "light_matrix, port", imports = "motor, runloop" } = {}) => `from hub import ${hub}
import ${imports}

${names}

async def fingers(angle, speed):
    motor.run_to_absolute_position(port.C, angle, speed,
        acceleration=10000, deceleration=10000)
    await motor.run_to_absolute_position(port.E, -angle, speed,
        acceleration=10000, deceleration=10000)

${body}`;
const SPEED = "SPEED = 40      # of the tray, in degrees a second";
const EARLY = "EARLY = 5       # let go this many degrees before the place";
const swinging = (play: string) => `async def swing():
    side = 20
    while playing:
        await motor.run_to_absolute_position(port.A, side, SPEED)
        side = -side
    await motor.run_to_absolute_position(port.A, 0, SPEED)

def tray():     # how far to the side, in holes: 6 degrees are one hole
    return motor.absolute_position(port.A) / 6

def draw(row, place):     # a block is three holes wide: three lights
    for x in range(5):
        on = abs(x - 2 - round(place)) <= 1
        light_matrix.set_pixel(x, row, 100 if on else 0)

async def play():
    global playing
${play}    playing = False

runloop.run(swing(), play())
`;
const robotPlays = (loop: string, place: string) => `async def reach(angle):     # wait for the tray to swing past, going left
    while motor.absolute_position(port.A) >= angle:
        await runloop.sleep_ms(10)
    while motor.absolute_position(port.A) < angle:
        await runloop.sleep_ms(10)

` + swinging(`    for ${loop}:
        await reach(${place})
        await fingers(35, 1000)          # let go
        await runloop.sleep_ms(40)       # the block falls
        draw(row, tray())
        await runloop.sleep_ms(2000)     # put in the next block
        await fingers(0, 200)            # hold it
`);
const high = (w: World, m: Model, n: number) => { const t = tower(w, m).length; return t < n ? `The tower is only ${t === 1 ? "1 block" : `${t} blocks`} high.` : undefined; };
const lean = (t: number[]) => t[t.length - 1] - t[0];

export const stacker = robot({
  id: "stacker", name: "Stacking game", time: "about 45 min", level: "Beginner+", engine: "dynamic",
  blurb: "A tray swings to and fro. Press the button at the right moment, and the block lands on the tower.",
  build: b => {
    b.step("Frame and hub", "A tall frame and the hub stand side by side on a wide plate.",
      ["Lay the base plate 11×19 on the table, a long side towards you.", "Count the rows of holes from the back: the row along the edge is the first. In the second row, push a black pin into the first hole from the left, one into the ninth and one into the fourteenth.", "The row along the back edge has fewer holes. Push a black pin into its last hole on the right, in the corner, and one into the third hole from the right, the corner included.", "Hold the azure frame 11×15 upright. It has five holes in its lower edge. Press the first and the last of them onto the two pins on the left.", "Hold the hub upright, its USB socket at the top and its lights facing you. Press the holes in its lower end onto the other three pins."],
      { check: "Frame and hub stand upright, with a gap of two holes between them." });
    b.plate(4, -1);
    for (const x of [-4, 4]) b.pin([x, 1, F], "y");
    b.add("frame", [0, 8.5, F], { rot: orient(UP, LEFT), args: { l: 15, w: 11 } }, "tall");
    for (const [x, z] of [[9, -6], [9, -5], [13, -6]]) b.pin([x, 1, z], "y");
    b.add("hub", [11, 6.5, -5.5], { rot: orient(UP, [0, 0, 1]) }, "hub");

    b.step("Button", "A force sensor on the right side of the hub, with its button on top.",
      ["On the right side of the hub, near its lower end, three holes lie side by side from back to front. Push a black pin into the back one and one into the front one.", "Push another black pin into the hole two places above the back one.", "Hold the force sensor upright, its button on top. One of its long sides has four holes in a square. Press three of them onto the pins."],
      { check: "Press the button. It goes down and comes up again, and the sensor stays where it is." });
    for (const [y, z] of [[2.5, -7], [2.5, -5], [4.5, -7]]) b.pin([14.5, y, z], "x");
    b.add("force", [16, 3.5, -6], { rot: orient(UP, RIGHT), args: { port: "B" } }, "button");

    b.step("Tray motor", "The large motor hangs in the frame. It will swing the tray.",
      ["Count the holes on the front of the frame's left side from below, the corner included. Push a black pin into the third and one into the fourth. Do the same on the right side.", "Press a magenta Beam 11 across onto the two lower pins, and another one onto the two upper pins, with their end holes.", "From behind, push a black pin into the second and the sixth hole of each magenta beam, counted from the left when you look from the front.", "Hold the large motor upright, its rotor at the top and facing you, its cable at the bottom. From behind, press the four lowest holes of its front onto the four pins."],
      { check: "The rotor looks out above the magenta beams, a little to the left of the middle." });
    for (const y of [PIVOT - 6, PIVOT - 4]) { for (const x of [-5, 5]) b.pin([x, y, F + 0.5]); b.beam(11, [-5, y, F + 1], [0, 0, 0], PLASTIC.magenta); for (const x of [-4, 0]) b.pin([x, y, F + 0.5]); }
    b.add("motorL", [-2, PIVOT, F + 0.5], { rot: orient(UP, LEFT), args: { port: "A" } }, "motor");

    b.step("Two arms", "The motor turns one arm. The other one hangs beside it and swings along.",
      ["Count the holes on the front of the frame's right side from below again. Push a black pin into the fifth and one into the sixth.", "Press an azure L-beam 3×5 onto these two pins: its corner hole on the upper pin, its short leg pointing down, its long leg to the left.", "Push a smooth pin into the long leg from the front, into the fourth hole, the corner hole counted as the first.", "Turn the rotor until the mark on it is in line with the one on the motor. That is the motor's zero. Push a black pin into the top hole and one into the bottom hole of the rotor.", "Take two magenta Beams 11. Press the first and the third hole of one beam onto the pins of the rotor, so that it hangs down. Press the second hole of the other beam onto the smooth pin."],
      { check: "Both arms hang straight down, and their lower ends are level." });
    for (const y of [PIVOT, PIVOT - 2]) b.pin([5, y, F + 0.5]);
    b.add("lbeam", [5, PIVOT, F + 1], { rot: orient(DOWN, LEFT), args: { a: 3, b: 5, color: PLASTIC.azure } }, "bracket");
    for (const y of [-1, 1]) b.pin([-2, PIVOT + y, F + 1.5]);
    b.pin([2, PIVOT, F + 1.5]);
    for (const x of [-2, 2]) b.beam(11, [x, PIVOT + 1, F + 2], orient(DOWN, RIGHT), PLASTIC.magenta, x < 0 ? "arm" : "arm2");

    b.step("Tray", "A flat frame with a beam on each side. The floor comes next.",
      ["Make the tray on the table. It goes onto the arms in the next step. The picture shows where it will hang.", "Lay the black frame 5×7 down, a long side towards you. Push a black pin into each of its four corner holes, from above.", "Press a magenta Beam 5 onto the two pins on the left with its end holes, and another one onto the two pins on the right."],
      { check: "The two magenta beams lie along the short sides of the frame." });
    b.add("frame", [0, TRAY, 0], { rot: orient(RIGHT, [0, 0, -1]), args: { l: 7, w: 5 } }, "tray");
    for (const x of [-3, 3]) { for (const z of [-2, 2]) b.pin([x, TRAY + 0.5, z], "y"); b.beam(5, [x, TRAY + 1, -2], orient([0, 0, 1], RIGHT), PLASTIC.magenta); }

    b.step("Floor of the tray", "Two beams across are the floor the blocks land on. Then the tray goes onto the arms.",
      ["Push a black pin into the second and the fourth hole of each magenta Beam 5, from above.", "Press an azure Beam 7 across onto the two front pins, and another one onto the two back pins, with their end holes.", "The back side of the black frame has three holes. Push a smooth pin into the left one and one into the right one.", "Hold the tray in front of the tall azure frame, its azure beams on top. Press the smooth pins into the lowest holes of the two arms."],
      { check: "Move the tray gently to the left and to the right. It swings to and fro and stays level.", tip: "<b>Always level.</b> The two arms are equally long, and they are as far apart at the top as at the bottom. Four joints like these make a parallelogram. It lets the tray swing to the side but not tip over." });
    for (const x of [-3, 3]) for (const z of [-1, 1]) b.pin([x, TRAY + 1.5, z], "y");
    for (const z of [-1, 1]) b.beam(7, [-3, TRAY + 2, z], orient(RIGHT, [0, 0, -1]), PLASTIC.azure);
    for (const x of [-2, 2]) b.pin([x, TRAY, F + 2.5]);

    b.step("Fingers", "Two motors side by side, each with a yellow finger. Together they hold a block.",
      ["The top bar of the frame has six holes on its front, the corners included. Push a black pin into each of the four in the middle.", "Hold a medium motor with its rotor at the bottom, facing you, and its cable at the top. On its back, level with the rotor, are two holes side by side. Press them onto the two pins on the left. Hang the other medium motor onto the two pins on the right in the same way.", "Turn both rotors until their marks are in line with the ones on the motors.", "Push an Axle 3 into the cross hole of each rotor, from the front, until two holes of it stick out.", "Slide a yellow L-beam 2×4 onto each axle, with the cross hole at the end of its long leg. The long legs hang down, and the short legs point at each other. Push a grey bush onto each axle.", "Take five connector blocks 3×3 out of the box, black or magenta. They are the blocks you play with, so they are not in the list of parts."],
      { check: "Between the tips of the short legs is a gap of one hole. A connector block 3×3 lies flat on both of them, between the long legs.", tip: "<b>From below.</b> The fingers don't squeeze the block. It lies on their short legs, so the motors hardly have to work. When the legs swing out, nothing holds the block any more." });
    for (const x of [-2, 2]) {
      for (const d of [-1, 1]) b.pin([x + d, HEAD, F + 0.5]);
      b.add("motorM", [x, HEAD, -1.5], { rot: orient(DOWN, RIGHT), args: { port: x < 0 ? "C" : "E" } }, x < 0 ? "left" : "right");
      b.add("lbeam", [x, FEET, 0], { rot: x < 0 ? undefined : orient(LEFT, UP), args: { a: 2, b: 4 } }, x < 0 ? "fingerL" : "fingerR");
      b.axle(3, [x, HEAD, 0]).bush([x, HEAD, 1]);
    }
    b.cable("E", [[4, 24.5, -4.5], [6.7, 17, -5.5]]);   // behind the arms
    BLOCKS.forEach((t, k) => b.add("block3", k ? [-12, 4.5 - k, 0] : [0, GRIP, 0], { rot: orient(RIGHT, [0, 0, -1]), args: { loose: 1, color: PLASTIC.black }, prop: true }, t));
    b.add("block", [16, 8.7, -6], { args: { x: 1.9, y: 4, z: 1.7, color: "#e8b48f", shape: "finger" }, prop: true }, "finger");
  },
  loader: { tags: BLOCKS, first: 1, place: [0, GRIP + 0.02, 0], from: [0, 0, 7], closed: { C: [-5, 5], E: [-5, 5] } },
  cards: { tag: "finger", ask: "Press", tap: 0.25, from: [0, 3, 0], list: [{ name: "The button", color: "#e8b48f" }], visitors: [1.93, 5.03, 8.19, 11.28, 14.42].map(t => [t, t + 0.25, 0]) },
  camera: { pos: [10, 19, 44], target: [2, 9, 0] },
  done: "Every part is in. Lay one connector block 3×3 flat on the two short yellow legs and put the other four beside the base plate. When the fingers have opened, lay the next block between them and hold it until they have closed under it.",
  controls: [{ port: "A", label: "Tray, motor A", min: -25, max: 25, from: "Two arms" }, { port: "C", label: "Left finger, motor C", min: 0, max: 40, from: "Fingers" }, { port: "E", label: "Right finger, motor E", min: -40, max: 0, from: "Fingers" }],
  demos: [
    { caption: "One motor swings both arms and the tray. The tray stays level.", code: "await motor.run_for_degrees(port.A, 20, 60)\nawait motor.run_for_degrees(port.A, -40, 60)\nawait motor.run_for_degrees(port.A, 20, 60)", from: "Floor of the tray" },
    { caption: "The fingers swing out at the same time, and then in again.", code: "motor.run_for_degrees(port.C, 35, 300)\nawait motor.run_for_degrees(port.E, -35, 300)\nmotor.run_for_degrees(port.C, -35, 200)\nawait motor.run_for_degrees(port.E, 35, 200)", from: "Fingers" },
  ],
  components: [
    { name: "Hub", group: "Stand", job: "The computer and battery. Its lights count the blocks or draw the tower of blocks.", tags: ["hub"] },
    { name: "Tall frame", group: "Stand", job: "Stiff, because it is all one piece. Three motors hang in it.", tags: ["tall"] },
    { name: "Button", group: "Game", port: "B", job: "A force sensor. When you press it, the fingers let go.", steps: ["Button"] },
    { name: "Tray motor", group: "Tray", port: "A", job: "Turns 20 degrees to one side, then 20 degrees to the other.", tags: ["motor"] },
    { name: "Arms", group: "Tray", job: "Carry the tray and keep it level. The motor turns the left one, and the right one swings along.", tags: ["arm", "arm2", "bracket"] },
    { name: "Tray", group: "Tray", job: "Carries the blocks. It moves about 3 holes to each side.", steps: ["Tray", "Floor of the tray"] },
    { name: "Left finger motor", group: "Fingers", port: "C", job: "Swings the left finger out, 35 degrees in about a tenth of a second.", tags: ["left"] },
    { name: "Right finger motor", group: "Fingers", port: "E", job: "Does the same on the right, the other way round.", tags: ["right"] },
    { name: "Fingers", group: "Fingers", job: "Hold the block from below until the motors swing them out.", tags: ["fingerL", "fingerR"] },
  ],
  readouts: (w, m) => {
    const t = tower(w, m), top = t[t.length - 1];
    return [{ label: "Tray", value: `${r0(w.hub.angles().A ?? 0)}°` }, { label: "Tower of blocks", value: t.length === 1 ? "1 block" : `${t.length} blocks` }, { label: "Top block", value: top === undefined ? "–" : Math.abs(top) < 0.05 ? "in the middle" : `${Math.abs(top).toFixed(1)} holes to the ${top < 0 ? "left" : "right"} of the middle` }];
  },
  programs: [
    {
      title: "Straight tower", goal: "The tray stands still. Five blocks land on top of each other.",
      desc: "First without the swing. The fingers let go of a block and wait two seconds. In that time a hand lays the next block between them. Then they close and hold it. The lights count the blocks.",
      ideas: ["for", "function", "falling"],
      uses: [{ sig: "await fingers(35, 1000)", desc: "swing both fingers 35 degrees out, as fast as they can. The function moves two motors at once: only the second call has await" }, { sig: "acceleration=10000", desc: "speed up as hard as the motor can, so that both fingers are out of the way before the block tips" }],
      code: program("BLOCKS = 5", `async def main():
    for n in range(BLOCKS):
        await fingers(35, 1000)          # let go
        light_matrix.write(str(n + 1))
        await runloop.sleep_ms(2000)     # put in the next block
        await fingers(0, 200)            # hold it
        await runloop.sleep_ms(500)

runloop.run(main())
`),
      check: (w, m) => high(w, m, 5),
    },
    {
      title: "Stacking game", goal: "Press the button when the tray is in the right place. Build a tower of at least 3 blocks.",
      desc: "Now the tray swings to and fro. Up to three lights in the bottom row show where on the tray the block would land. When the tray is far to the side, some of them are off the edge. When you press, the block falls and the lights stop. The next block has the next row. The hub can't see the blocks: it works out from the angle of the motor where they land. A block takes a moment to fall, so press a little early. If it lands too far to the side, the game is over.",
      ideas: ["two tasks at once", "while", "if"],
      uses: [{ sig: "force_sensor.pressed(port.B)", desc: "True while somebody presses the button" }, { sig: "light_matrix.set_pixel(x, y, 100)", desc: "one light: x counts from the left, y from the top, both from 0. 100 is bright, 0 is off" }, { sig: "runloop.run(swing(), play())", desc: "two tasks at once: one swings the tray, the other one plays" }, { sig: "abs(place - last) > 1.4", desc: "a block is 3 holes wide. When its middle is about one and a half holes to the side of the one below, it tips over the edge" }],
      code: program(`${SPEED}\nplaying = True`, swinging(`    last = 0
    for row in [4, 3, 2, 1, 0]:          # from the bottom up
        while not force_sensor.pressed(port.B):
            draw(row, tray())
            await runloop.sleep_ms(20)
        await fingers(35, 1000)          # let go
        await runloop.sleep_ms(40)       # the block falls
        place = tray()
        draw(row, place)
        if row < 4 and abs(place - last) > 1.4:
            sound.beep(200, 500)         # missed
            break
        last = place
        await runloop.sleep_ms(2000)     # put in the next block
        await fingers(0, 200)            # hold it
`), { hub: "light_matrix, port, sound", imports: "force_sensor, motor, runloop" }),
      check: (w, m) => high(w, m, 3),
    },
    {
      title: "The robot plays", goal: "The robot plays alone. All five blocks land in a straight tower in the middle of the tray.",
      desc: "The motor always knows where the tray is, so the robot can choose the moment. It lets go 5 degrees before the tray gets to the middle. While the block falls, the tray moves on, and the two meet. Try EARLY = 0 and see where the blocks land. Then make the tray faster and find the right number again.",
      ideas: ["timing", "while", "comparing"],
      uses: [{ sig: "await reach(-EARLY)", desc: "wait until the tray is to the right of that angle, and then until it swings past it to the left. So it always comes from the same side" }, { sig: "motor.absolute_position(port.A)", desc: "the angle of the motor, counted from its zero. To the left it is above 0, to the right below 0" }],
      code: program(`${SPEED}\n${EARLY}\nplaying = True`, robotPlays("row in [4, 3, 2, 1, 0]", "-EARLY")),
      check: (w, m) => high(w, m, 5) ?? (Math.max(...tower(w, m).map(x => Math.abs(x))) > 0.5 ? "A block lies more than half a hole from the middle of the tray." : undefined),
    },
    {
      title: "Leaning tower", type: "Challenge", goal: "Five blocks, each a little further to the right. The top one is at least one hole further than the bottom one.",
      desc: "Each number in the list is a place for one block, in holes from the middle of the tray. Every step is a little less than half a hole, and the tower stands. Make the steps bigger and see how far it can lean before it falls.",
      ideas: ["list", "balance", "enumerate"],
      uses: [{ sig: "for n, place in enumerate(PLACES):", desc: "take the numbers of the list one after the other, and count them: n is 0, 1, 2 …" }, { sig: "place * 6", desc: "from holes to degrees: 6 degrees move the tray by about one hole" }],
      code: program(`PLACES = [-0.8, -0.4, 0, 0.4, 0.8]     # in holes from the middle\n${SPEED}\n${EARLY}\nplaying = True`, robotPlays("n, place in enumerate(PLACES)", "place * 6 - EARLY").replace("draw(row, tray", "draw(4 - n, tray")),
      check: (w, m) => high(w, m, 5) ?? (lean(tower(w, m)) < 1 ? `The top block is only ${lean(tower(w, m)).toFixed(1)} holes further to the right than the bottom one.` : undefined),
    },
  ],
});
export default stacker;
