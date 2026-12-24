import { at, meet, turn, type Model, type XY } from "../library/build";
import { deg, pointOf, r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { V3 } from "./types";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * A figure that lies on the front edge of the hub and does sit-ups. A medium motor stands at the hub's left end, and
 * the link is pinned straight into its rotor, 1 hole from the middle: the rotor is the crank. Layer by layer:
 *   4 the post and the link, 5 the back and the legs, 6 the arms and the neck, 7 the head.
 *
 * Crank 1, link 4, and the link takes hold of the back 2 holes from the hip. With the motor at its zero the pin is at
 * the bottom of the rotor, and the back lies 4° below level. Half a turn on, it is up at 55°.
 */
const M: XY = [-7, 1.5], HIP: XY = [-4, 4.5], LINK = 4, HOLD = 2;
const PIN: XY = [M[0], M[1] - 1];
const J = meet(PIN, LINK, HIP, HOLD, 1); // where the link takes hold of the back
const LIE = Math.atan2(J[1] - HIP[1], J[0] - HIP[0]);
/** On the figure's back, `k` holes from its hip, in layer z. */
const on = (k: number, z: number): V3 => [...at(HIP, k, LIE), z];
// the short leg of the arms lies on the back, towards the hip, and the long one points up
const ARMS = orient([-Math.cos(LIE), -Math.sin(LIE), 0], [Math.sin(LIE), -Math.cos(LIE), 0]);

/** How far the back is up from level, in degrees. */
const up = (w: World, m: Model) => { const a = pointOf(w, m, "back", [0, 0, 0]), b = pointOf(w, m, "back", [4, 0, 0]); return deg(Math.atan2(b[1] - a[1], a[0] - b[0])); };
const turns = (w: World) => Math.abs(w.hub.angles().A ?? 0) / 360;
/** Did it do n whole sit-ups, and does the figure lie down again? */
const did = (w: World, n: number) => (Math.round(turns(w)) !== n ? `It did ${turns(w).toFixed(1)} sit-ups, not ${n}.` : Math.abs(turns(w) - n) > 0.03 ? "The figure isn't lying down at the end." : undefined);
const shows = (w: World, n: number) => (w.hub.matrix !== String(n) ? `The hub's lights show “${w.hub.matrix}”, not ${n}.` : undefined);

const PRE = `from hub import port, light_matrix
import motor, orientation, runloop

light_matrix.set_orientation(orientation.LEFT)      # so that you can read it from the front

`;

export const situp = robot({
  id: "situp", name: "Sit-up trainer", time: "about 15 min", level: "Beginner",
  blurb: "A figure does sit-ups on the edge of the hub. One turn of the motor is one sit-up, and the program counts them.",
  build: b => {
    b.step("Post", "It holds the figure at the front of the hub.",
      ["Lay the hub flat, light matrix up. Turn it so that ports B, D and F face you.", "The side that faces you has a column of three holes near its left end. Push a black pin into the top one and the bottom one.", "Press the long leg of an azure L-beam 3×5 onto them, with its last hole on the lower pin. The corner is at the top, and the short leg points right."],
      { check: "The short leg is level, a little higher than the top of the hub.", tip: "<b>The corner hole</b> stays free. It will be the figure's hip." });
    b.add("hub", [0, 2, 0], {}, "hub");
    for (const y of [0.5, 2.5]) b.pin([HIP[0], y, 3.5]);
    b.add("lbeam", [HIP[0], HIP[1], 4], { rot: orient([1, 0, 0], [0, -1, 0]), args: { a: 3, b: 5, color: PLASTIC.azure } }, "post");

    b.step("Motor", "The motor stands upright at the left end of the hub.",
      ["At the left end of the hub, push a black pin into the top hole and one into the bottom hole of the column nearer to you.", "Hold a medium motor upright, its rotor low down and facing you.", "Low down on its side are four holes in a square. Press the two that are nearer to the rotor's face onto the pins."],
      { check: "The motor stands on the table, flat against the hub. The rotor's face is level with the side of the hub that faces you." });
    for (const y of [0.5, 2.5]) b.pin([-5.5, y, 2], "x");
    b.add("motorM", [M[0], M[1], 2.5], { rot: orient([0, -1, 0], [1, 0, 0]), args: { port: "A" } }, "motor");

    b.step("Legs", "They lie still, with the feet up.",
      ["Push a black pin into each of the two holes to the right of the post's corner, from the front. Leave the corner hole empty.", "Press the second azure L-beam 3×5 onto them with the last two holes of its long leg. The short leg is on the right and points up: those are the feet."],
      { check: "The legs are level and don't move. The corner hole of the post is still free." });
    for (const k of [1, 2]) b.pin([HIP[0] + k, HIP[1], 4.5]);
    b.add("lbeam", [HIP[0] + 5, HIP[1], 5], { rot: orient([0, 1, 0], [-1, 0, 0]), args: { a: 3, b: 5, color: PLASTIC.azure } }, "legs");

    b.step("Back and head", "The part that moves, with a wheel for a head.",
      ["Push 2 black pins into a magenta Beam 5, into the last two holes. Press a yellow Beam 3 onto them, so that one of its holes sticks out past the end.", "Push the round end of a blue axle-pin into that hole, so that its cross-shaped end points away from the magenta beam. Press the small wheel onto that end.", "Push a smooth pin into the corner hole of the post. Press the free end of the magenta beam onto it, with the head on the left and in front."],
      { check: "The back swings up and down easily.", tip: "<b>One pin</b> is a hinge. The legs have two pins, so they stay where they are." });
    b.pin([...HIP, 4.5]).bar(5, HIP, at(HIP, 4, LIE), 5, PLASTIC.magenta, "back");
    for (const k of [3, 4]) b.pin(on(k, 5.5));
    b.beam(3, on(3, 6), turn(LIE), PLASTIC.yellow, "neck");
    b.add("axlePin", on(5, 6.5));
    b.add("wheel", on(5, 7), { args: { d: 24, w: 7 } }, "head");

    b.step("Arms and link", "The link ties the back to the motor's rotor.",
      ["Turn the rotor until the small mark on it points straight down, at the table. That is the motor's zero.", "Push a smooth pin into the bottom hole of the rotor. Press a magenta Beam 5 onto it by its end hole. That is the link.", "Lay a yellow L-beam 2×4 on the table, its long leg pointing away from you and its short leg to the left. From above, push the short end of a smooth long pin into the corner hole, up to the ring on the pin. Push a black pin into the end hole of the short leg.", "Hold the free end of the link behind the third hole of the back, counted from the hip. Turn the yellow beam over and press it onto the back from the front, its long leg pointing up: the black pin goes into the second hole, the long pin through the third hole and into the link."],
      { mechanism: "drocker", check: "Turn the rotor all the way round by hand. It never has to turn back, but the figure comes up and lies down again. Then turn it until the figure lies flat and the link's lower pin is at the bottom.", tip: "<b>The rotor is a crank.</b> The pin is 1 hole from its middle, so it goes round in a small circle and pushes the link up and down." });
    b.pin([...PIN, 3.5]).bar(LINK + 1, PIN, J, 4, PLASTIC.magenta, "link");
    b.pin(on(1, 5.5));
    b.add("lbeam", on(2, 6), { rot: ARMS, args: { a: 2, b: 4, color: PLASTIC.yellow } }, "arms");
    b.add("longPin", [...J, 5], { rot: [0, Math.PI, 0] }); // its short end, up to the collar, is in the arms
  },
  free: ["head"], // a wheel: it looks the same however it turns
  camera: { pos: [-9, 14, 34], target: [-3.5, 4.5, 2] },
  done: "Every part is in. Turn the rotor once by hand and watch the figure sit up and lie down. Stop when it lies flat and the link's lower pin is at the bottom, then run the first program.",
  controls: [{ port: "A", label: "Rotor, motor A", min: 0, max: 360, from: "Arms and link" }],
  demos: [{ caption: "One turn of the rotor: the figure comes up and lies down again.", code: "await motor.run_for_degrees(port.A, 360, 150)", from: "Arms and link" }],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. Its lights show the number of sit-ups.", tags: ["hub"] },
    { name: "Post", group: "Body", job: "Holds the figure. The corner is its hip.", tags: ["post"] },
    { name: "Motor", group: "Drive", port: "A", job: "Turns all the time the same way. One turn is one sit-up." },
    { name: "Link", group: "Drive", job: "Carries the push from the rotor to the back. It takes hold 2 holes from the hip.", tags: ["link"] },
    { name: "Back and head", group: "Figure", job: "Swing on one pin at the hip, by about 60°.", tags: ["back", "neck", "head"] },
    { name: "Arms", group: "Figure", job: "They go along with the back.", tags: ["arms"] },
    { name: "Legs", group: "Figure", job: "Two pins hold them still.", tags: ["legs"] },
  ],
  readouts: (w: World, m: Model) => [{ label: "Sit-ups", value: turns(w).toFixed(1) }, { label: "Back", value: `${r0(up(w, m))}°` }],
  programs: [
    {
      title: "One sit-up", goal: "The figure comes up once and lies down again.", desc: "The motor turns once, always the same way. The pin on its rotor goes up and comes down, and so does the figure.",
      ideas: ["motor", "angle"],
      uses: [{ sig: "motor.run_for_degrees(port, degrees, velocity)", desc: "turn this far, at this many degrees a second" }],
      code: `from hub import port
import motor, runloop

async def main():
    # one turn, one sit-up
    await motor.run_for_degrees(port.A, 360, 180)

runloop.run(main())
`,
      check: w => did(w, 1),
    },
    {
      title: "Keep count", goal: "Five sit-ups, and the hub shows the number after each one.", desc: "The loop counts by itself: n is 1 the first time, 2 the second. The hub's lights can show it, once it is made into text.",
      ideas: ["for", "range", "str"],
      uses: [{ sig: "range(1, 6)", desc: "the numbers 1, 2, 3, 4, 5. The last one, 6, is left out" }, { sig: "light_matrix.write(str(n))", desc: "show the number on the hub's lights. str makes a text of it" }],
      code: `${PRE}async def main():
    for n in range(1, 6):
        await motor.run_for_degrees(port.A, 360, 300)
        light_matrix.write(str(n))

runloop.run(main())
`,
      check: w => did(w, 5) ?? shows(w, 5),
    },
    {
      title: "Until it's tired", type: "Challenge", goal: "Every sit-up is slower than the one before. Below 150 degrees a second, the figure is too tired to go on.", desc: "Nobody tells the figure how many to do. The loop goes on as long as there is enough speed left, and the count says how many that was. Work out the number before you run it.",
      ideas: ["while", "variables", "counting"],
      uses: [{ sig: "while speed >= 150:", desc: "do it again and again, as long as this is true" }, { sig: "speed = speed * 85 // 100", desc: "keep 85 of every 100, and leave out what comes after the point" }],
      code: `${PRE}async def main():
    speed = 500
    count = 0
    while speed >= 150:
        await motor.run_for_degrees(port.A, 360, speed)
        count = count + 1
        light_matrix.write(str(count))
        speed = speed * 85 // 100
    print("tired after", count)

runloop.run(main())
`,
      check: w => did(w, 8) ?? shows(w, 8),
    },
    {
      title: "Your own training", type: "Sandbox", goal: "No goal. Change the plan: more sets, longer rests, or slower sit-ups at the end.", desc: "Each number in the list is one set. The figure rests after every set. A real hub shows a number with two digits by letting it run past.",
      ideas: ["list", "for", "waiting"],
      uses: [{ sig: "for sit_ups in [3, 5, 3]:", desc: "take the numbers of the list one after the other" }, { sig: "runloop.sleep_ms(ms)", desc: "wait this many thousandths of a second" }],
      code: `${PRE}async def main():
    total = 0
    for sit_ups in [3, 5, 3]:
        for n in range(sit_ups):
            await motor.run_for_degrees(port.A, 360, 400)
            total = total + 1
            light_matrix.write(str(total))
        await runloop.sleep_ms(1500)
    print("total", total)

runloop.run(main())
`,
    },
  ],
});
export default situp;
