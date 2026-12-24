import { r0, r1 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * A box as long and as tall as the hub, 11 × 7: the hub stands on its long side as the front wall, a frame 11×7 is the
 * back wall, and two Beam 9s on each side join them. Inside, layer by layer from the back wall (z = 0):
 *   1 the two arms, 2 the short beam on the motor's axle and an L-beam, 3 the floor and the slice on it, 4 another L-beam.
 * The arms, the wall and the L-beam are a parallelogram, so the floor stays level. The arms lie level when the motor is at 0.
 */
const X = 5, ARM = 6, LOW = 2.5, HIGH = 4.5, FLOOR = 1.5, END = X - ARM, FRONT = 7.5;
/** How far the motor turns to lift the slice. */
const UP = 45;
const side = orient([0, 0, 1], [0, 1, 0]);

const state = (w: World) => w.toast!.name;
/** What is wrong with the toast at the end, if anything. */
const golden = (w: World) => (w.toast!.seconds < 0.5 ? "The bread was hardly in the heat." : w.toast!.down ? "The toast is still down." : state(w) !== "golden" ? `The toast is ${state(w)}, not golden.` : undefined);

const PRE = `from hub import port, light_matrix, sound
import force_sensor, motor, orientation, runloop

light_matrix.set_orientation(orientation.LEFT)      # upright, because the hub stands on its side

`;
const LIFT = `async def up():
    await motor.run_to_absolute_position(port.A, ${UP}, 1000)

async def down():
    await motor.run_to_absolute_position(port.A, 0, 300)

`;
const PRESSED = `def pressed():
    return force_sensor.pressed(port.E)

`;

export const toaster = robot({
  id: "toaster", name: "Toaster", time: "about 25 min", level: "Beginner",
  blurb: "Press the button and the bread goes down. The hub counts the seconds, and the toast pops up golden, or burnt.",
  build: b => {
    b.step("Back wall and motor", "The motor stands behind the wall, and its rotor looks through a hole in it.",
      ["Turn the rotor of a medium motor until the two small marks are in line. That is the motor's zero.",
        "Stand a magenta frame 11×7 on the table on one of its long sides. Its right end has three holes that face right. Push a black pin into the lowest and into the highest one, and press the end hole of a black Beam 9 onto each. The beams point towards you.",
        "Push a black pin into each of these holes of a third Beam 9, all from the same side: the first, the third, the seventh and the ninth.",
        "Press this beam onto the right side of the lower one, with the pins in its seventh and ninth hole. They go into the third and the fifth hole of the lower beam, counted from the frame. The other end sticks out behind the frame.",
        "Hold the motor upright behind the frame, its rotor low down and facing the frame. On its right side, low down, are four holes in a square. Press the two lowest onto the last two pins."],
      { check: "Look from the front: the cross hole of the rotor is right behind the second hole from the bottom, at the right end of the frame. The wall leans back on the motor until the hub is on.", tip: "<b>Two pins</b> hold the motor. On one it would turn itself instead of the arm." });
    b.add("frame", [0, 3.5, 0], { args: { l: 11, w: 7 } }, "back");
    for (const y of [1.5, 5.5]) { b.pin([5.5, y, 0], "x"); b.beam(9, [6, y, 0], side, PLASTIC.black, y < 3 ? "wall" : undefined); }
    for (const z of [2, 4]) b.pin([6.5, 1.5, z], "x");
    b.beam(9, [7, 1.5, -4], side, PLASTIC.black, "strut");
    for (const z of [-4, -2]) b.pin([6.5, 1.5, z], "x");
    b.add("motorM", [X, LOW, -1.5], { rot: orient([0, -1, 0], [1, 0, 0]), args: { port: "A" } }, "motor");

    b.step("Arms", "Two arms of the same length, one above the other. The motor turns the lower one.",
      ["From the front, push a grey Axle 5 through the second hole from the bottom, at the right end of the frame, and into the motor. The last 2 holes of its length stick out.",
        "Push a black pin into the second hole of an azure Beam 7. Slide the end hole next to it onto the axle, with the pin towards you and the beam pointing left.",
        "The azure Beam 2 has a cross hole and a round hole. Slide the cross hole onto the axle and press the round hole onto the pin.",
        "Push a smooth pin into the hole of the frame above the axle, and press another azure Beam 7 onto it by its end hole."],
      { mechanism: "parallel", check: "Lift the lower arm: the motor turns with it. The upper arm swings freely.", tip: "<b>Why the Beam 2?</b> An axle turns in a round hole without moving the beam. The cross hole can't slip, and the pin passes the turn on to the arm." });
    b.axle(5, [X, LOW, 0]);
    b.beam(7, [X, LOW, 1], [0, 0, Math.PI], PLASTIC.azure, "arm").beam(7, [X, HIGH, 1], [0, 0, Math.PI], PLASTIC.azure, "arm2");
    b.add("beam2", [X, LOW, 2], { rot: [0, 0, Math.PI] }, "crank").pin([X - 1, LOW, 1.5]);
    b.pin([X, HIGH, 0.5]);

    b.step("Slot for the bread", "A floor between two uprights. It hangs on both arms, so it stays level as it rises.",
      ["Lay an azure L-beam 3×5 on the table, its long leg pointing away from you and its short leg to the left. From above, push the short end of a long pin into the corner hole and of another into the end hole of the short leg, up to the ring.",
        "Press an azure Beam 7 onto the two pins: its middle hole at the corner, its second hole from the left at the end of the short leg.",
        "Press a second L-beam 3×5 on top, lying exactly like the first.",
        "Turn the slot over. Push a smooth pin into the long leg that now faces up: into its second and its fourth hole, counting the corner as the first.",
        "Hold the slot in front of the arms, its long legs pointing up and its short legs to the left. Press the lower pin into the free end of the lower arm and the upper pin into the upper arm."],
      { check: "Lift the slot by hand and let it down. Its floor stays level all the way.", tip: "<b>Equal and parallel:</b> the arms are equally long, and their pins are 2 holes apart at both ends. So the uprights always stand as straight as the wall." });
    for (const z of [2, 4]) b.add("lbeam", [END, FLOOR, z], { rot: orient([-1, 0, 0], [0, 1, 0]), args: { a: 3, b: 5, color: PLASTIC.azure } }, z === 2 ? "holder" : "lip");
    b.beam(7, [END - 3, FLOOR, 3], [0, 0, 0], PLASTIC.azure, "floor");
    for (const x of [END, END - 2]) b.longPin([x, FLOOR, 3]);
    for (const y of [LOW, HIGH]) b.pin([END, y, 1.5]);

    b.step("Front wall", "The hub is the front of the toaster, with its lights towards you.",
      ["Lay the hub flat, light matrix up. Each end has two columns of three holes. Push a black pin into the lowest and into the highest hole of every column: 8 pins.",
        "Stand the hub on its long side in front of the slot, light matrix towards you, ports B, D and F at the bottom. Press the two beams on the right onto the pins of its right end: the pins go into the last hole and the third from the front.",
        "Push a black pin into the lowest and into the highest hole at the left end of the frame.",
        "Press a Beam 9 onto the upper pins on the left, frame and hub at the same time, and another onto the lower ones."],
      { check: "Lift the slot once more: it doesn't rub against the hub.", tip: "<b>A box holds itself.</b> Every side beam sits on at least three pins, so the walls can't lean." });
    for (const y of [1.5, 5.5]) { b.pin([-5.5, y, 0], "x"); b.beam(9, [-6, y, 0], side, PLASTIC.black); }
    b.add("hub", [0, 3.5, FRONT], { rot: orient([1, 0, 0], [0, 0, 1]) }, "hub");
    for (const s of [-1, 1]) for (const y of [1.5, 5.5]) for (const z of [6, 8]) b.pin([s * 5.5, y, z], "x");

    b.step("Button", "A force sensor on the left side, with its button on top.",
      ["Push a black pin into the upper beam on the left, from outside, into each of these holes, counted from the back: the fourth and the sixth.",
        "Hold the force sensor upright, button on top. One of its long sides has four holes in a square. Press the upper two onto the pins."],
      { check: "Press the button gently: it goes down and comes back up, and the sensor stays where it is." });
    for (const z of [3, 5]) b.pin([-6.5, 5.5, z], "x");
    b.add("force", [-8, 4.5, 4], { rot: orient([0, 1, 0], [-1, 0, 0]), args: { port: "E" } }, "button");

    // round the right side, where the toast doesn't come by
    b.cable("A", [[7.5, 9.5, 1], [6.5, 9, 7]]).cable("E", [[-8, 1.3, 6.6], [-7.5, 5, 7.6], [-6, 8.6, 8.9]], true);
    b.add("toast", [END, FLOOR + 0.5, 3], { args: { x: 7, y: 6 }, prop: true }, "toast");
    b.add("block", [-8, 8 + 2 - 0.3, 4], { args: { x: 1.9, y: 4, z: 1.7, shape: "finger" }, prop: true }, "finger");
  },
  toast: { tag: "toast", on: "floor" },
  cards: { tag: "finger", ask: "Press", tap: 0.25, from: [0, 3, 0], list: [{ name: "The button", color: "#e8b48f" }], visitors: [[1.2, 1.6, 0], [6.4, 6.8, 0]] },
  camera: { pos: [9, 19, 34], target: [-0.5, 5.5, 2] },
  done: "Every part is in. Now it needs a slice of bread. Cut two pieces out of thick corrugated cardboard, 55 mm wide and 48 mm high, and glue them together. The slice has to slide into the slot, which is 8 mm wide, without being pushed. Colour one side pale and the other brown. Nothing here gets warm: cardboard doesn't brown by itself, so turn the slice round when nobody is looking.",
  controls: [{ port: "A", label: "Lift, motor A", min: 0, max: UP, from: "Arms" }],
  demos: [{ from: "Slot for the bread", caption: "The motor turns 45° and the slot rises 34 mm. It stays level.", code: "await motor.run_to_absolute_position(port.A, 45, 100)\nawait motor.run_to_absolute_position(port.A, 0, 100)" }],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. It is also the front wall, and shows how many seconds are left.", tags: ["hub"] },
    { name: "Back wall", group: "Body", job: "The arms turn on it, and the side beams start at it.", tags: ["back"] },
    { name: "Lift motor", group: "Lift", port: "A", job: "Turns the lower arm by 45°." },
    { name: "Arms", group: "Lift", job: "Two equal arms, one above the other. They keep the slot level.", steps: ["Arms"] },
    { name: "Slot", group: "Lift", job: "Holds the slice between two uprights.", steps: ["Slot for the bread"] },
    { name: "Force sensor", group: "Button", port: "E", job: "Feels the press that starts the toaster." },
  ],
  readouts: w => [{ label: "Toast", value: state(w) }, { label: "In the heat", value: `${r1(w.toast!.seconds)} s` }, { label: "Raised", value: `${r0(w.toast!.raised * 8)} mm` }],
  programs: [
    {
      title: "Golden toast", goal: "Toast the bread until it is golden, and pop it up.",
      desc: "Press the button, and the bread goes down for as many seconds as you choose at the top. In the simulator the bread comes up golden with 3 to 6 seconds, dark from 7 and burnt from 10. It browns a little on its way down and up too. Try 2, and then 12.",
      ideas: ["a number you choose", "waiting", "counting down"],
      uses: [{ sig: "runloop.until(pressed)", desc: "waits until the function pressed says True" }, { sig: "range(SECONDS, 0, -1)", desc: "counts down to 1" }],
      code: `${PRE}${LIFT}${PRESSED}SECONDS = 5

async def main():
    await up()                       # put the bread in
    await runloop.until(pressed)
    await down()
    for left in range(SECONDS, 0, -1):
        light_matrix.write(str(left))
        await runloop.sleep_ms(1000)
    await up()
    await sound.beep(1050, 300)
    light_matrix.show_image(light_matrix.IMAGE_HAPPY)

runloop.run(main())
`,
      check: golden,
    },
    {
      title: "Press to choose", goal: "Toast the bread until it is golden. This time the number of presses decides.",
      desc: "One press toasts for 4 seconds, two for 8, three for 12. The toaster can't know which press is your last, so it waits: when no other press comes for a second and a half, it starts.",
      ideas: ["counting presses", "waiting with a limit", "return"],
      uses: [{ sig: "runloop.until(pressed, 1500)", desc: "waits for a press, but no longer than 1500 thousandths of a second" }],
      code: `${PRE}${LIFT}${PRESSED}def released():
    return not pressed()

async def choose():
    presses = 1
    await runloop.until(pressed)
    while True:
        light_matrix.write(str(presses))
        await runloop.until(released)
        await runloop.until(pressed, 1500)
        if released():               # nobody pressed again
            return presses
        presses += 1

async def main():
    await up()
    presses = await choose()
    await down()
    for left in range(presses * 4, 0, -1):
        light_matrix.write(str(left))
        await runloop.sleep_ms(1000)
    await up()
    await sound.beep(1050, 300)
    light_matrix.show_image(light_matrix.IMAGE_HAPPY)

runloop.run(main())
`,
      check: golden,
    },
    {
      title: "Stop it in time", type: "Challenge", goal: "Press a second time while the toast is golden.",
      desc: "Now you are the timer. The first press lets the bread down, the second brings it up. Watch the top edge of the slice, which looks out of the slot. If you forget it, the toaster brings it up by itself after 9 seconds, before it burns.",
      ideas: ["two things that can end the wait", "keeping it safe"],
      uses: [{ sig: "runloop.until(pressed, 9000)", desc: "goes on at the second press, or after 9 seconds, whichever comes first" }],
      code: `${PRE}${LIFT}${PRESSED}def released():
    return not pressed()

async def main():
    await up()
    await runloop.until(pressed)
    await down()
    light_matrix.write("?")
    await runloop.until(released)
    await runloop.until(pressed, 9000)
    await up()
    await sound.beep(1050, 300)
    light_matrix.show_image(light_matrix.IMAGE_HAPPY)

runloop.run(main())
`,
      check: golden,
    },
    {
      title: "Your own toaster", type: "Sandbox", goal: "No goal. Here 25 lights go out one by one.",
      desc: "There are 25 lights and 5 seconds, so each stays on for a fifth of a second longer than the one before. Change the picture, the time, or the tune at the end.",
      ideas: ["// and %", "anything"],
      uses: [{ sig: "light_matrix.set_pixel(x, y, 100)", desc: "one light: its place across, its place down, and how bright" }, { sig: "n % 5, n // 5", desc: "what is left over after dividing by 5, and how often 5 fits in: column and row" }],
      code: `${PRE}${LIFT}${PRESSED}async def main():
    await up()
    await runloop.until(pressed)
    for n in range(25):
        light_matrix.set_pixel(n % 5, n // 5, 100)
    await down()
    for n in range(25):
        await runloop.sleep_ms(200)
        light_matrix.set_pixel(n % 5, n // 5, 0)
    await up()
    for note in (660, 880, 1320):
        await sound.beep(note, 120)

runloop.run(main())
`,
    },
  ],
});
export default toaster;
