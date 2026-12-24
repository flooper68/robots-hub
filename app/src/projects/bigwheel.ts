import type { Model } from "../library/build";
import { deg, pointOf, r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * The hub stands on its end, its lights to the front, on a base plate. Two beams on its right side carry a medium motor,
 * rotor up, higher than the hub: so the cabins stop above and beside the lights, not in front of them. Two beams cross
 * on the rotor, and a cabin hangs on one pin at each of their ends. Gravity keeps the cabins level, so this one needs
 * the physics engine.
 *
 * Layers from the rotor's face (z 2) to the front: 2.5 the level arm, 3.5 the upright arm, 4.5 the cabins, 5.5 their
 * fronts. The motor turns the wheel clockwise, so the next cabin at the bottom is the one on the right.
 */
const HUB_Y = 6.5, W = { x: 6, y: HUB_Y + 7 }, R = 7, FACE = 2;
/** Where each cabin hangs at the start: 1 at the bottom, 2 on the right, 3 at the top, 4 on the left. */
const ENDS = [[0, -R], [R, 0], [0, R], [-R, 0]];

/** How far a cabin leans, in degrees. Its stem is 2 holes long. */
const lean = (w: World, m: Model, k: number) => { const low = pointOf(w, m, `cabin${k + 1}`, [0, 0, 0]), top = pointOf(w, m, `cabin${k + 1}`, [2, 0, 0]); return deg(Math.atan2(low[0] - top[0], top[1] - low[1])); };
const sway = (w: World, m: Model) => Math.max(...ENDS.map((_, k) => Math.abs(lean(w, m, k))));
const angle = (w: World) => w.hub.angles().E ?? 0;
const turned = (w: World, want: number) => (Math.abs(angle(w) - want) > 4 ? `The wheel turned ${r0(angle(w))}°, not ${want}°.` : undefined);
/** The cabin that is at the bottom now. */
const below = (w: World) => (((Math.round(angle(w) / 90) % 4) + 4) % 4) + 1;

const PRE = "from hub import port, light_matrix\nimport motor, runloop\n\n";

export const bigwheel = robot({
  id: "bigwheel", name: "Big wheel", time: "about 25 min", level: "Beginner", engine: "dynamic",
  blurb: "Four cabins go round and hang level all the way. The hub shows which one is at the bottom.",
  build: b => {
    b.step("Hub", "The hub stands upright on a wide foot, so that nothing tips over.",
      ["Lay the base plate 11×19 on the table, a long side towards you.", "Count the rows of holes from the back: the row along the edge is the first. Push a black pin into the third row, into the fifth hole from the left. Push another one into the ninth hole of that row.", "Do the same in the fifth row from the back.", "Hold the hub upright, its lights facing you and the end with the USB socket at the top. Its lower end has six holes. Press the four in the corners onto the pins."],
      { check: "The hub stands straight and doesn't rock." });
    b.plate(3, 1.5);
    for (const z of [-1.5, 0.5]) for (const x of [-2, 2]) b.pin([x, 1, z], "y");
    b.add("hub", [0, HUB_Y, 0], { rot: orient([0, 1, 0], [0, 0, 1]) }, "hub");

    b.step("Tower", "Two long beams make the tower higher than the hub.",
      ["The right side of the hub has a row of three holes near the top and another near the bottom, each running from front to back. Push a black pin into the front and the back hole of each row.", "Hold an azure Beam 13 upright. Press its lowest hole and its ninth hole from the bottom onto the two front pins.", "Press another azure Beam 13 onto the two back pins in the same way."],
      { check: "Both beams stick out above the hub by the same amount." });
    for (const y of [HUB_Y + 4, HUB_Y - 4]) for (const z of [-1.5, 0.5]) b.pin([3.5, y, z], "x");
    for (const z of [0.5, -1.5]) b.beam(13, [4, HUB_Y - 4, z], orient([0, 1, 0], [0, 0, 1]), PLASTIC.azure);

    b.step("Motor", "The motor hangs on the tower, its rotor at the top.",
      ["Push a black pin into the top hole of each long beam, from the right. Push another one into the fifth hole from the bottom of each.", "Hold a medium motor upright, the rotor at the top and facing you, the cable at the bottom.", "Press its left side onto the four pins: with the two highest holes and the two lowest.", "Lead the cable round the back of the hub to port E, the lowest one on the left side."],
      { check: "The rotor's face is level with the front of the hub.", tip: "<b>Four pins</b> far apart hold the motor much better than two close together." });
    for (const y of [HUB_Y + 8, HUB_Y]) for (const z of [-1.5, 0.5]) b.pin([4.5, y, z], "x");
    b.add("motorM", [W.x, W.y, FACE - 1], { rot: orient([0, 1, 0], [-1, 0, 0]), args: { port: "E" } }, "motor");
    b.cable("E", [[5, 4.5, -3], [0, 3, -3.6], [-5.5, 3, -2]]);

    b.step("Wheel", "Two beams that cross on the rotor.",
      ["Turn the rotor until the mark on it is in line with the one on the motor, at the top. That is the motor's zero.", "Push a black pin into the left hole and one into the right hole of the rotor. Push the short end of a long pin into the top hole and one into the bottom hole.", "Press a black Beam 15 onto the two black pins, level, with its seventh and ninth holes. It goes between the long pins.", "Press another black Beam 15 onto the two long pins, upright, with its seventh and ninth holes."],
      { check: "All four arms are equally long. Turn the wheel once round by hand, and stop where you began: it touches nothing." });
    for (const k of [-1, 1]) b.pin([W.x + k, W.y, FACE]).longPin([W.x, W.y + k, FACE + 0.5]);
    b.beam(2 * R + 1, [W.x - R, W.y, FACE + 0.5], [0, 0, 0], PLASTIC.black, "armLevel");
    b.beam(2 * R + 1, [W.x, W.y - R, FACE + 1.5], [0, 0, Math.PI / 2], PLASTIC.black, "armUpright");

    b.step("Cabins", "Four cabins, each on one pin. One is magenta, so that you can tell them apart.",
      ["Push 2 black pins into the ends of the crossbar of a T-beam. Press a yellow Beam 3 onto them. Make three of these.", "Make the fourth one with a magenta connector block 3×3 in place of the yellow beam: press its left and right holes onto the pins.", "Push a smooth pin into each end of the upright arm, from the front. Push the short end of a smooth long pin into each end of the level arm.", "Hang a cabin on each of these pins by the end hole of its stem, the crossbar at the bottom and the yellow beam or magenta block in front. Slide it to the front end of the pin.", "The magenta cabin goes at the bottom of the wheel. It is number 1. Number 2 is on the right, 3 at the top and 4 on the left."],
      { check: "Turn the wheel slowly by hand. Every cabin stays level and passes the others without touching.", tip: "<b>Heavy side down.</b> A cabin hangs from a point above its weight, so gravity turns it upright again and again. If one hangs askew, check that it hangs on a smooth pin. Then push a spare black pin into the middle hole of its crossbar, from the front." });
    ENDS.forEach(([dx, dy], k) => {
      const x = W.x + dx, y = W.y + dy;
      if (k % 2) b.longPin([x, y, FACE + 1.5]); else b.pin([x, y, FACE + 2]);
      b.add("tbeam", [x, y - 2, FACE + 2.5], { rot: [0, 0, Math.PI / 2] }, `cabin${k + 1}`);
      for (const s of [-1, 1]) b.pin([x + s, y - 2, FACE + 3]);
      if (k) b.beam(3, [x - 1, y - 2, FACE + 3.5], [0, 0, 0], PLASTIC.yellow); else b.add("block3", [x, y - 2, FACE + 3.5]);
    });
  },
  camera: { pos: [9, 18, 46], target: [4, 10.5, 0] },
  done: "Every part is in. Turn the wheel once by hand and watch the cabins. Stop with the magenta one at the bottom, then run the first program.",
  controls: [{ port: "E", label: "Wheel, motor E", min: 0, max: 360, from: "Wheel" }],
  demos: [{ caption: "A quarter turn brings the next cabin to the bottom.", code: "await motor.run_for_degrees(port.E, 90, 60)", from: "Cabins" }],
  components: [
    { name: "Hub", group: "Stand", job: "The computer and battery. Its lights show the number of a cabin.", tags: ["hub"] },
    { name: "Tower", group: "Stand", job: "Two long beams hold the motor up, so that the cabins never stop in front of the lights.", steps: ["Tower"] },
    { name: "Motor", group: "Wheel", port: "E", job: "Turns the wheel. It always knows how far, so it can stop with any cabin at the bottom." },
    { name: "Arms", group: "Wheel", job: "Two beams that cross on the rotor. Their ends are a quarter turn apart.", tags: ["armLevel", "armUpright"] },
    { name: "Cabins", group: "Cabins", job: "Each hangs on one smooth pin. Gravity keeps it level.", steps: ["Cabins"] },
  ],
  readouts: (w: World, m: Model) => [{ label: "Wheel", value: `${r0(angle(w))}°` }, { label: "At the bottom", value: `cabin ${below(w)}` }, { label: "Most askew", value: `${r0(sway(w, m))}°` }],
  programs: [
    {
      title: "Once round", goal: "The wheel turns once and stops with cabin 1 at the bottom again.", desc: "The motor turns the arms, and nothing turns the cabins. They hang on their pins, so they stay level by themselves.",
      ideas: ["motor", "angle"],
      uses: [{ sig: "motor.run_for_degrees(port, degrees, velocity)", desc: "turn this far, at this many degrees a second" }],
      code: `${PRE}async def main():
    light_matrix.write("GO")
    await motor.run_for_degrees(port.E, 360, 60)
    light_matrix.write("1")

runloop.run(main())
`,
      check: w => turned(w, 360),
    },
    {
      title: "Everybody out", goal: "Each cabin waits at the bottom once, and the hub shows its number. At the end cabin 1 is back.", desc: "Four cabins share a full turn, so they are 90° apart. After every quarter turn the next one is at the bottom.",
      ideas: ["for", "range", "waiting"],
      uses: [{ sig: "range(1, 5)", desc: "the numbers 1, 2, 3, 4. The last one, 5, is left out" }, { sig: "runloop.sleep_ms(ms)", desc: "wait this many thousandths of a second" }],
      code: `${PRE}async def main():
    for cabin in range(1, 5):
        light_matrix.write(str(cabin))
        await runloop.sleep_ms(1500)
        await motor.run_for_degrees(port.E, 90, 60)
    light_matrix.write("1")

runloop.run(main())
`,
      check: w => turned(w, 360) ?? (w.hub.matrix !== "1" ? "The hub's lights don't show 1 at the end." : undefined),
    },
    {
      title: "Nobody spills their tea", type: "Challenge", goal: "One turn at up to 180 degrees a second. When the wheel stops, no cabin leans by more than 3 degrees.", desc: "Stop the wheel suddenly, and the cabins swing on. So start and stop it slowly. Take the two extra numbers out, run it again, and compare.",
      ideas: ["acceleration", "forces"],
      uses: [{ sig: "acceleration=100", desc: "how quickly it gets faster: by 100 degrees a second, every second. Without it, it's 1000" }, { sig: "deceleration=100", desc: "how quickly it gets slower before it stops" }],
      code: `${PRE}async def main():
    light_matrix.write("GO")
    await motor.run_for_degrees(
        port.E, 360, 180, acceleration=100, deceleration=100)
    light_matrix.write("1")

runloop.run(main())
`,
      check: (w, m) => turned(w, 360) ?? (sway(w, m) > 3 ? `A cabin leans by ${r0(sway(w, m))}°. The tea is on the floor.` : undefined),
    },
    {
      title: "Your own fair", type: "Sandbox", goal: "No goal. Change the order in the list, let the guests wait longer, or add a fast ride at the end.", desc: "Every number in the list calls one cabin down. Cabin 1 is at the bottom at 0 degrees, cabin 2 at 90, and so on. The motor takes the shorter way.",
      ideas: ["list", "for", "calculating"],
      uses: [{ sig: "motor.run_to_absolute_position(port, position, velocity)", desc: "turn to an angle counted from the motor's zero, the shorter way round" }, { sig: "for cabin in [3, 4, 2, 1]:", desc: "take the numbers of the list one after the other" }],
      code: `${PRE}async def main():
    for cabin in [3, 4, 2, 1]:
        light_matrix.write(str(cabin))
        await motor.run_to_absolute_position(
            port.E, (cabin - 1) * 90, 90)
        await runloop.sleep_ms(1500)

runloop.run(main())
`,
    },
  ],
});
export default bigwheel;
