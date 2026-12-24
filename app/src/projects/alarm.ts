import { r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * A box of biscuits in front of the hub, with a lid that a motor shuts. A frame 7×5 lies between the hub and the box. It is
 * just as deep as the gap, 5 holes, and leaves room beside it for the motor, which lies flat against the hub.
 *
 * The motor's axis is the lid's hinge: x = 4, half a hole below the top of the box, 1.5 holes above the table. The lid lies level at 0 and
 * swings up to the right. The distance sensor looks out over the shut lid, 4.5 holes up. It hangs at its left end, so that
 * nothing covers the hub's lights, and its front stays 1 hole behind the lid's edge.
 */
const HINGE = { x: 4, y: 1.5, z: 6.5 }, ARM = 8, BOX = { x: -2, z: 12 }, EYE = { x: -3, y: 4.5, z: 6.65 }, READER = 5;
const OPEN = 95, HAND = "#e8b48f", CAT = "#e08a3c";

const lid = (w: World) => Math.abs(w.hub.angles().A ?? 0);
/** What went wrong, if anything: a biscuit taken, or a cat that met a shut lid. */
const guarded = (w: World) => {
  const { took, turned, left } = w.passers!, cat = left.find(l => l.who === 0);
  if (took.size) return "A biscuit is gone.";
  if (cat && Math.abs(cat.angles.A ?? 0) < 45) return "The lid was shut before the cat had gone.";
  return cat && turned.has(1) ? undefined : "The program ended before everybody had come past.";
};

const PRE = `from hub import port, light_matrix, sound
import color, color_sensor, distance_sensor, motor, orientation, runloop

light_matrix.set_orientation(orientation.LEFT)      # upright for you, not for the hub

`;
const LID = `async def lid(angle):
    await motor.run_to_absolute_position(port.A, angle, 1000)

`;
const NEAR = `NEAR = 120                             # mm

def near():
    mm = distance_sensor.distance(port.E)
    return 0 < mm < NEAR               # -1 means nothing there

`;
const ALARM = `    await lid(${OPEN})
    light_matrix.show_image(light_matrix.IMAGE_HAPPY)
    await runloop.until(near)
    await lid(0)
    light_matrix.show_image(light_matrix.IMAGE_NO)
    await sound.beep(880, 500)
`;
const CARD = `def card():
    return color_sensor.color(port.C)

`;

export const alarm = robot({
  id: "alarm", name: "Burglar alarm", time: "about 20 min", level: "Beginner",
  blurb: "It guards a box of biscuits. The cat may walk past, but when a hand comes close, the lid shuts.",
  build: b => {
    b.step("Lid motor", "The motor lies in front of the hub. Its axis will be the hinge of the lid.",
      ["Lay the hub flat, light matrix up. Turn it so that ports B, D and F face you.",
        "On the side that faces you, push a black pin into the top hole and one into the bottom hole of the right-hand column.",
        "Turn the rotor of a medium motor until the two small marks are in line. That is the motor's zero.",
        "Lay the motor on the table in front of the hub, its rotor facing you and its long end pointing right. On its back are three holes round the middle. Press the two that are one above the other onto the pins."],
      { check: "The motor lies flat on the table and against the hub.", tip: "<b>Two pins</b> hold the motor. On one it would swing instead of the lid." });
    b.add("hub", [0, 2, 0], {}, "hub");
    for (const y of [0.5, 2.5]) b.pin([HINGE.x, y, 3.5]);
    b.add("motorM", [HINGE.x, HINGE.y, HINGE.z], { rot: orient([-1, 0, 0], [0, -1, 0]), args: { port: "A" } }, "motor");

    b.step("Biscuit box", "Two frames, one on the other, make a box. A third one joins it to the hub.",
      ["Lay a magenta frame 11×7 flat on the table and push a black pin into the hole in each corner, from above: 4 pins.",
        "Press a second frame 11×7 on top.",
        "Push 2 black pins into the side of the hub that faces you: into the bottom hole of the left-hand column, and into the low hole to its right.",
        "Lay a black frame 7×5 flat on the table and press one of its long sides onto the two pins: its left and its middle hole.",
        "Push a black pin into the left and the right hole of its other long side.",
        "Press the box onto these two pins. On the long side of the lower frame they go into the second and the fourth hole from the left."],
      { check: "Lift the hub a little: the box comes up with it.", tip: "<b>A frame as a floor.</b> It is 5 holes deep, just as deep as the gap between the hub and the box, so all three lie flat in one piece." });
    for (const x of [-5, 5]) for (const z of [-3, 3]) b.pin([BOX.x + x, 1, BOX.z + z], "y");
    for (const y of [0.5, 1.5]) b.add("frame", [BOX.x, y, BOX.z], { rot: [-Math.PI / 2, 0, 0], args: { l: 11, w: 7 } }, y < 1 ? "box" : "rim");
    for (const x of [-4, -2]) b.pin([x, 0.5, 3.5]);
    b.add("frame", [-2, 0.5, 6], { rot: [-Math.PI / 2, 0, 0], args: { l: 7, w: 5 } }, "floor");
    for (const x of [-4, 0]) b.pin([x, 0.5, 8.5]);

    b.step("Lid", "A barred frame shuts the box. An L-beam joins it to the motor.",
      ["Lay the last frame 11×7 flat. Each short side has two holes in its top, next to the middle. Push a black pin into each: 4 pins. Press a magenta Beam 11 onto each pair, across the opening.",
        "Push a black pin into the top hole and one into the bottom hole of the rotor.",
        "Hold an azure L-beam 3×5 in front of the rotor, its short leg pointing down and its long leg pointing left. Press the corner hole onto the upper pin and the end of the short leg onto the lower one.",
        "Push a black pin into the front of the long leg: into its end hole and into the third hole from the end.",
        "Lay the lid on the box, bars up, and press its long side onto these two pins. They go into the fourth and the fifth hole from the left."],
      { mechanism: "lever", check: "Lift the left end of the lid: it swings up to the right until it stands upright. Then lay it down again.", tip: "<b>The motor's zero.</b> The motor always knows which way its rotor points. With the lid shut at 0, a program can say \"go to 95\" and mean open." });
    for (const y of [-1, 1]) b.pin([HINGE.x, HINGE.y + y, HINGE.z + 1]);
    b.add("lbeam", [HINGE.x, HINGE.y + 1, ARM], { rot: orient([0, -1, 0], [-1, 0, 0]), args: { a: 3, b: 5, color: PLASTIC.azure } }, "arm");
    for (const x of [0, 2]) b.pin([x, HINGE.y + 1, ARM + 0.5]);
    b.add("frame", [BOX.x, HINGE.y + 1, BOX.z], { rot: [-Math.PI / 2, 0, 0], args: { l: 11, w: 7 } }, "lid");
    for (const z of [-1, 1]) {
      for (const x of [-5, 5]) b.pin([BOX.x + x, HINGE.y + 1.5, BOX.z + z], "y");
      b.beam(11, [BOX.x - 5, HINGE.y + 2, BOX.z + z], orient([1, 0, 0], [0, 0, -1]), PLASTIC.magenta);
    }

    b.step("Eyes", "The distance sensor looks out over the box.",
      ["Each end of the hub has two columns of three holes. At the left end, push a black pin into the top hole of each column.",
        "Press an azure Beam 7 onto the two pins, level: its first and its fifth hole, counted from the back. Its last two holes stay free, at the end nearest to you.",
        "Push 2 black pins into the left side of the beam: into the two holes nearest to you.",
        "Press an azure L-beam 3×5 onto them, its long leg pointing up and its short leg pointing away from you, with the corner at the front.",
        "Push a black pin into the right side of the long leg: into its second and its fourth hole, counting the corner as the first.",
        "Hold the distance sensor with its eyes towards you. At its left end are two holes, one above the other. Press them onto the pins."],
      { check: "Look from the front, along the table: the eyes can see over the shut lid.", tip: "<b>Two eyes.</b> One sends out a sound far too high for us to hear, the other listens for the echo. The longer it takes, the further away something is." });
    for (const z of [-2, 2]) b.pin([-5.5, 2.5, z], "x");
    b.beam(7, [-6, 2.5, -2], orient([0, 0, 1], [0, 1, 0]), PLASTIC.azure, "shelf");
    for (const z of [3, 4]) b.pin([-6.5, 2.5, z], "x");
    b.add("lbeam", [-7, 2.5, 4], { rot: orient([0, 0, -1], [0, 1, 0]), args: { a: 3, b: 5, color: PLASTIC.azure } }, "post");
    for (const y of [3.5, 5.5]) b.pin([-6.5, y, 4], "x");
    b.add("distance", [EYE.x, EYE.y, EYE.z], { rot: orient([0, 0, 1], [0, 1, 0]), args: { port: "E" } }, "eyes");

    b.step("Card reader", "A colour sensor on the roof looks up at the cards.",
      ["Push a black pin into each of the two holes in the right-hand corners of the hub's top.", "Press an azure Beam 7 onto them, across the hub.", "Push 2 black pins into the top of the beam, one hole to each side of its middle.", "Press the back of the colour sensor onto them, so that it looks up."],
      { check: "Open the lid once more: it doesn't touch the reader." });
    for (const z of [-3, 3]) b.pin([READER, 4, z], "y");
    b.beam(7, [READER, 4.5, -3], orient([0, 0, 1], [1, 0, 0]), PLASTIC.azure, "roof");
    for (const z of [-1, 1]) b.pin([READER, 5, z], "y");
    b.add("colour", [READER, 5.5, 0], { rot: orient([0, 1, 0], [-1, 0, 0]), args: { port: "C" } }, "reader");

    const biscuit = (x: number, y: number, z: number, tag?: string) => b.add("block", [x, y, z], { args: { x: 2.7, y: 0.7, z: 2.7, shape: "biscuit" }, prop: true }, tag);
    biscuit(-5, 0.35, 11); biscuit(-4.9, 0.35, 13.1); biscuit(0.9, 0.35, 11); biscuit(0.8, 0.35, 13.1); biscuit(-2, 0.35, 13); biscuit(-3.4, 1.1, 12); biscuit(-0.6, 1.1, 11.6, "biscuit");
    b.add("block", [READER, 9.1, 0], { args: { x: 5.4, y: 0.12, z: 3.4, color: PLASTIC.red }, prop: true }, "card");
    b.add("block", [0, 3.5, 28], { args: { x: 10, y: 7, z: 3, shape: "cat", color: CAT }, prop: true }, "cat");
    b.add("block", [-2.5, 3.6, 17.8], { args: { x: 6, y: 3, z: 14, shape: "hand", color: HAND }, prop: true }, "hand");
  },
  passers: {
    list: [
      { tag: "cat", name: "The cat", color: CAT, path: [[0, -26, 0, 0], [3.4, 26, 0, 0]] },
      { tag: "hand", name: "A hand", color: HAND, path: [[0, 0, 1.5, 34], [2.65, 0, 1.5, 5], [3.2, 0, 0, 0]], stay: 0.3, back: true, takes: "biscuit" },
    ],
    visits: [[0.4, 0], [2.7, 1]],
  },
  cards: { tag: "card", from: [0, 0, -9], list: [{ name: "Red", color: PLASTIC.red }, { name: "Green", color: "#00852b" }], visitors: [[1.2, 2, 1], [3.2, 4, 0], [4.7, 5.5, 1]] },
  camera: { pos: [-9, 37, 42], target: [0, 3, 9] },
  done: "Every part is in. Put something into the box that is worth guarding, up to 16 mm high. The box has no floor, so leave it on the table. Then ask somebody to steal it, and do the cat yourself with a soft toy.",
  controls: [{ port: "A", label: "Lid, motor A", min: 0, max: OPEN, from: "Lid" }],
  demos: [{ from: "Lid", caption: "The lid opens slowly, and shuts fast.", code: `await motor.run_to_absolute_position(port.A, ${OPEN}, 200)\nawait runloop.sleep_ms(600)\nawait motor.run_to_absolute_position(port.A, 0, 1000)` }],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. Its lights show whether all is well.", tags: ["hub"] },
    { name: "Biscuit box", group: "Body", job: "Two frames on top of each other, 16 mm deep.", steps: ["Biscuit box"] },
    { name: "Lid motor", group: "Lid", port: "A", job: "Opens and shuts the lid. Its axis is the hinge." },
    { name: "Lid", group: "Lid", job: "A frame on an arm. Its two bars keep fingers out.", steps: ["Lid"] },
    { name: "Distance sensor", group: "Senses", port: "E", job: "Looks out over the box and measures how far away the next thing is." },
    { name: "Card reader", group: "Senses", port: "C", job: "A colour sensor that looks up. It sees the colour of the card above it." },
  ],
  readouts: w => [{ label: "Lid", value: `${r0(lid(w))}°` }, { label: "Biscuits", value: String(7 - (w.passers?.took.size ?? 0)) }],
  programs: [
    {
      title: "Too close", goal: "The cat walks past and the lid stays open. A hand comes, and the lid shuts before it gets a biscuit.",
      desc: "The sensor measures the distance again and again. The cat walks past 15 cm away, the hand comes closer. The lid shuts at 120 mm. Try 200, and then 50, the least this sensor can measure.",
      ideas: ["sensor", "function", "and"],
      uses: [{ sig: "distance_sensor.distance(port)", desc: "how far away the next thing is, in millimetres, and -1 when there is nothing" }, { sig: "0 < mm < NEAR", desc: "both have to be true: more than 0, and less than NEAR" }],
      code: `${PRE}${LID}${NEAR}async def main():
${ALARM}    await runloop.sleep_ms(2000)

runloop.run(main())
`,
      check: w => guarded(w) ?? (lid(w) > 5 ? "The lid is still open." : undefined),
    },
    {
      title: "Green opens it", goal: "The alarm goes off for the hand. Then a green card opens the lid again, and no biscuit is gone.",
      desc: "After the alarm the lid stays shut until somebody holds a green card above the reader.",
      ideas: ["sensor", "function"],
      uses: [{ sig: "color_sensor.color(port)", desc: "the colour as a number, the same as color.RED or color.GREEN" }, { sig: "runloop.until(function)", desc: "wait until the function says True" }],
      code: `${PRE}${LID}${NEAR}def green():
    return color_sensor.color(port.C) == color.GREEN

async def main():
${ALARM}    await runloop.until(green)
    await lid(${OPEN})
    light_matrix.show_image(light_matrix.IMAGE_HAPPY)

runloop.run(main())
`,
      check: w => guarded(w) ?? (lid(w) < 80 ? "The lid is still shut." : undefined),
    },
    {
      title: "A secret code", type: "Challenge", goal: "Somebody shows green, red, green. The code is red, green, so the lid opens at the third card, not before.",
      desc: "One colour is soon guessed. Now it takes two, in the right order. The hub's lights show how many were right, and a wrong card takes it back to 0.",
      ideas: ["list", "while", "counting"],
      uses: [{ sig: "CODE[right]", desc: "the next colour in the list. The first one is CODE[0]" }, { sig: "len(CODE)", desc: "how many colours the code has" }],
      code: `${PRE}CODE = [color.RED, color.GREEN]

${LID}${NEAR}${CARD}def card_there():
    return card() != -1

def card_gone():
    return card() == -1

async def main():
${ALARM}    right = 0
    while right < len(CODE):
        await runloop.until(card_there)
        if card() == CODE[right]:
            right += 1
        else:
            right = 0
        light_matrix.write(str(right))
        await runloop.until(card_gone)
    await lid(${OPEN})

runloop.run(main())
`,
      check: w => guarded(w) ?? (lid(w) < 80 ? "The lid is still shut." : w.hub.matrix !== "2" ? `The lights show ${w.hub.matrix || "nothing"}, not 2.` : undefined),
    },
    {
      title: "Your own alarm", type: "Sandbox", goal: "No goal. Let it growl first when something is 200 mm away, count the thieves, or shut the lid more slowly and see who wins.",
      desc: "Send the cat or a hand past with the buttons below the robot. The cards do nothing until your program looks at the colour sensor.",
      ideas: ["anything"], uses: [{ sig: "sound.beep(110, 300)", desc: "a low tone, 0.3 seconds long" }],
      code: `${PRE}${LID}${NEAR}async def main():
  ${ALARM.slice(2)}    await runloop.sleep_ms(3000)

runloop.run(main())
`,
    },
  ],
});
export default alarm;
