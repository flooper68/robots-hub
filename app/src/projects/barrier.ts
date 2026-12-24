import type { Model } from "../library/build";
import { r0, turnOf } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * A way in for lorries and one for people, side by side, with the hub as the gatekeeper's house between them. Whoever
 * comes, comes along z. Both motors are pinned straight to the hub and leave its sockets free:
 *
 * The barrier's motor stands upright against the hub's end. Its axis is only 1.5 holes above the table, as low as a
 * barrier for toy cars should be, and the road beside it stays clear.
 * The turnstile's motor lies beside the hub, held at its far end. So its axis is 5.5 holes from the hub's corner and
 * arms of 3.5 holes pass it, and the reader on its roof, with a hole to spare.
 *
 * The reader looks up from the hub's top. A card is held 1 hole above it.
 */
const BAR = { x: -7, y: 1.5, z: 6 }; // the barrier's pivot, in the layer of its beam
const TURN = { x: 11, z: 5 }; // the turnstile's axis
const READER = 5; // the reader's place along x, on the hub's top
const HOLD = 9.1; // how high a card is held

const barrier = (w: World) => w.hub.angles().E ?? 0;
const turnstile = (w: World) => w.hub.angles().B ?? 0;
const shut = (w: World) => (Math.abs(barrier(w)) > 3 ? `The barrier stopped at ${r0(barrier(w))}°, not at 0°.` : undefined);
const quarters = (w: World, n: number) => (Math.abs(turnstile(w) - n * 90) > 4 ? `The turnstile turned ${r0(turnstile(w))}°, not ${n * 90}°.` : undefined);

const PRE = "from hub import port\nimport color, color_sensor, motor, runloop\n\n";
const CARD = `def card():
    return color_sensor.color(port.A)      # -1 means no card

def card_there():
    return card() != -1

def card_gone():
    return card() == -1

`;

export const barrierRobot = robot({
  id: "barrier", name: "Barrier and turnstile", time: "about 20 min", level: "Beginner",
  blurb: "A red card lets one person through the turnstile, a green one opens the barrier for a lorry.",
  build: b => {
    b.step("Barrier motor", "The hub is the house between the two ways in. A motor stands upright at its left end.",
      ["Lay the hub flat, light matrix up. Turn it so that ports B, D and F face you.", "At the left end of the hub, push a black pin into the top hole and one into the bottom hole of the column nearer to you.", "Hold a medium motor upright, its rotor low down and facing you. Its side has four holes around the rotor's middle. Press the two that are further from the rotor's face onto the pins."],
      { check: "The motor stands on the table and is flat against the hub.", tip: "<b>Two pins</b> lock the motor to the hub. The heavy hub keeps the tall motor from tipping over." });
    b.add("hub", [0, 2, 0], {}, "hub");
    for (const y of [0.5, 2.5]) b.pin([-5.5, y, 2], "x");
    b.add("motorM", [BAR.x, BAR.y, BAR.z - 1.5], { rot: orient([0, -1, 0], [1, 0, 0]), args: { port: "E" } }, "barrierMotor");

    b.step("Barrier", "A long beam closes the road. Its stripes make it easy to see.",
      ["Turn the rotor until the small mark on it points straight down, at the table. That is the motor's zero.", "Push a black pin into the left and the right hole of the rotor.", "Press a black Beam 15 onto the two pins with its first and third holes, level, the long side to the left.", "Push 4 black pins into the front of the beam: in the fourth, sixth, tenth and twelfth holes.", "Press a yellow Beam 3 onto each pair."],
      { check: "Lift the end of the beam: it swings up until it stands beside the motor. Then lay it level again.", tip: "<b>The motor's zero.</b> The motor always knows which way its rotor points. With the barrier shut at 0, a program can say \"go to 90\" and mean open, wherever the barrier is." });
    for (const x of [-1, 1]) b.pin([BAR.x + x, BAR.y, BAR.z - 0.5]);
    b.beam(15, [BAR.x + 1, BAR.y, BAR.z], [0, 0, Math.PI], PLASTIC.black, "bar");
    for (const x of [-9, -15]) {
      for (const k of [0, -2]) b.pin([x + k, BAR.y, BAR.z + 0.5]);
      b.beam(3, [x, BAR.y, BAR.z + 1], [0, 0, Math.PI], PLASTIC.yellow);
    }

    b.step("Turnstile motor", "The second motor lies on the right, its rotor looking up.",
      ["On the side of the hub that faces you, push a black pin into the top hole and one into the bottom hole of the right-hand column.", "Lay a medium motor on the table in front of the hub, its rotor facing up and to the right.", "Press the two holes near its back end onto the pins."],
      { check: "The motor lies flat on the table. The hub's three sockets on this side are free." });
    for (const y of [0.5, 2.5]) b.pin([4, y, 3.5]);
    b.add("motorM", [TURN.x, 3, TURN.z], { rot: orient([1, 0, 0], [0, 0, -1]), args: { port: "B" } }, "turnMotor");

    b.step("Turnstile", "Two beams make four arms. One of them gets a mark.",
      ["Turn this rotor to its zero as well: here the mark on it is in line with the one on the motor.", "Push a black pin into the left and the right hole of the rotor, and a long pin into the other two.", "Press an azure Beam 7 onto the two short pins, with its third and fifth holes.", "Press another Beam 7 across it, onto the two long pins.", "Push a black pin into the first and the second hole of the upper beam, counted from the end that points at you, and press a yellow Beam 3 onto them."],
      { check: "Turn the arms by hand: they pass the corner of the hub without touching it.", tip: "<b>Four arms, four quarters.</b> After every 90° the turnstile looks the same again, only the yellow mark has moved on. So a program doesn't need to know where it is. It turns by 90 for each person." });
    for (const k of [-1, 1]) b.pin([TURN.x + k, 4, TURN.z], "y");
    b.beam(7, [TURN.x - 3, 4.5, TURN.z], orient([1, 0, 0], [0, 0, -1]), PLASTIC.azure, "lower");
    for (const k of [-1, 1]) b.add("longPin", [TURN.x, 4.5, TURN.z + k], { rot: [Math.PI / 2, 0, 0] });
    b.beam(7, [TURN.x, 5.5, TURN.z + 3], orient([0, 0, -1], [-1, 0, 0]), PLASTIC.azure, "upper");
    for (const z of [3, 2]) b.pin([TURN.x, 6, TURN.z + z], "y");
    b.beam(3, [TURN.x, 6.5, TURN.z + 3], orient([0, 0, -1], [-1, 0, 0]), PLASTIC.yellow, "mark");

    b.step("Card reader", "A colour sensor on the roof looks up at the visitors' cards.",
      ["Push a black pin into each of the two holes in the right-hand corners of the hub's top.", "Press an azure Beam 7 onto them, across the hub.", "Push 2 black pins into the top of the beam, one hole to each side of its middle.", "Press the back of the colour sensor onto them, so that it looks up."],
      { check: "Hold something red a finger's width above the sensor. That is how a visitor shows a card.", tip: "<b>A colour is a number.</b> The sensor sends out light, looks at what comes back, and tells the program 9 for red and 6 for green." });
    for (const z of [-3, 3]) b.pin([READER, 4, z], "y");
    b.beam(7, [READER, 4.5, -3], orient([0, 0, 1], [1, 0, 0]), PLASTIC.azure, "roof");
    for (const z of [-1, 1]) b.pin([READER, 5, z], "y");
    b.add("colour", [READER, 5.5, 0], { rot: orient([0, 1, 0], [-1, 0, 0]), args: { port: "A" } }, "reader");

    b.add("block", [READER, HOLD, 0], { args: { x: 5.4, y: 0.12, z: 3.4, color: PLASTIC.red }, prop: true }, "card");
  },
  camera: { pos: [5, 25, 36], target: [-2, 3, 2] },
  done: "Every part is in. Cut two cards from stiff paper, one red and one green, about as big as a bank card. Lift the barrier and turn the turnstile once by hand, back to where they were. Then plug everything in and let the first visitor come.",
  controls: [{ port: "E", label: "Barrier, motor E", min: 0, max: 90, from: "Barrier" }, { port: "B", label: "Turnstile, motor B", min: -360, max: 360, from: "Turnstile" }],
  demos: [
    { from: "Barrier", caption: "The barrier goes to 90°, and back to 0°.", code: "await motor.run_for_degrees(port.E, 90, 120)\nawait runloop.sleep_ms(600)\nawait motor.run_for_degrees(port.E, -90, 120)" },
    { from: "Turnstile", caption: "The turnstile turns by a quarter for each person. Follow the yellow mark.", code: "for person in range(4):\n    await motor.run_for_degrees(port.B, 90, 150)\n    await runloop.sleep_ms(500)" },
  ],
  cards: { tag: "card", list: [{ name: "Red", color: PLASTIC.red }, { name: "Green", color: "#00852b" }], visitors: [[0.8, 2, 0], [3.2, 4.4, 1], [7.6, 8.8, 0], [10, 11.2, 1], [14.4, 15.6, 1]] },
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. It is heavy, so it keeps both motors in place.", tags: ["hub"] },
    { name: "Barrier motor", group: "Lorries", port: "E", job: "Turns the barrier to an angle: 0° is shut, 90° is open." },
    { name: "Barrier", group: "Lorries", job: "A beam 15 holes long, 12 cm, with two yellow stripes.", steps: ["Barrier"] },
    { name: "Turnstile motor", group: "People", port: "B", job: "Turns the four arms by a quarter for each person." },
    { name: "Turnstile", group: "People", job: "Two beams across each other. The yellow mark shows how far they have turned.", steps: ["Turnstile"] },
    { name: "Card reader", group: "Senses", port: "A", job: "A colour sensor that looks up. It sees the colour of the card above it." },
  ],
  readouts: (w: World, m: Model) => [{ label: "Barrier", value: `${r0(Math.abs(turnOf(w, m, "bar")))}°` }, { label: "Turnstile", value: `${r0(Math.abs(turnOf(w, m, "upper")))}°` }],
  programs: [
    {
      title: "To 90, or by 90", goal: "Both motors get their command twice. The barrier ends shut, and the turnstile has made half a turn.", desc: "Two commands that look alike. The first one turns the barrier to 90°. When it is there already, nothing moves. The second one turns the turnstile by 90°, every time.",
      ideas: ["angle", "for"],
      uses: [{ sig: "motor.run_to_absolute_position(port, position, velocity)", desc: "turn to this angle, counted from the motor's zero" }, { sig: "motor.run_for_degrees(port, degrees, velocity)", desc: "turn by this much, from wherever it is" }],
      code: `from hub import port
import motor, runloop

async def main():
    for time in range(2):
        # to 90
        await motor.run_to_absolute_position(port.E, 90, 120)
        # by 90
        await motor.run_for_degrees(port.B, 90, 120)
        print("barrier", motor.relative_position(port.E))
        print("turnstile", motor.relative_position(port.B))
        await runloop.sleep_ms(500)
    await motor.run_to_absolute_position(port.E, 0, 120)

runloop.run(main())
`,
      check: w => shut(w) ?? quarters(w, 2),
    },
    {
      title: "Red or green", goal: "Four visitors get in, two people and two lorries, and the barrier is shut at the end.", desc: "The reader decides which way opens. A red card turns the turnstile by a quarter, a green one opens the barrier. The program waits until the card has gone, so that nobody is counted twice.",
      ideas: ["function", "if", "sensor"],
      uses: [{ sig: "color_sensor.color(port)", desc: "the colour as a number, the same as color.RED or color.GREEN, and -1 when there is nothing" }, { sig: "runloop.until(function)", desc: "wait until the function says True" }],
      code: `${PRE}${CARD}async def main():
    for visitor in range(4):
        await runloop.until(card_there)
        seen = card()
        if seen == color.RED:
            print("a person")
            await motor.run_for_degrees(port.B, 90, 150)
        elif seen == color.GREEN:
            print("a lorry")
            await motor.run_to_absolute_position(port.E, 90, 120)
            await runloop.sleep_ms(1200)
            await motor.run_to_absolute_position(port.E, 0, 120)
        await runloop.until(card_gone)

runloop.run(main())
`,
      check: w => shut(w) ?? quarters(w, 2),
    },
    {
      title: "Two parking places", type: "Challenge", goal: "Five visitors come. Both people and two lorries get in, and the third lorry has to turn round.", desc: "There is room for two lorries. The hub's lights show how many places are free. At 0, a green card gets a low beep and the barrier stays shut.",
      ideas: ["variable", "and", "counting"],
      uses: [{ sig: "light_matrix.write(str(places))", desc: "show a number on the hub's lights" }, { sig: "places -= 1", desc: "one place fewer" }],
      code: `from hub import light_matrix, port, sound
import color, color_sensor, motor, runloop

places = 2

${CARD}async def main():
    global places
    light_matrix.write(str(places))
    for visitor in range(5):
        await runloop.until(card_there)
        seen = card()
        if seen == color.RED:
            await motor.run_for_degrees(port.B, 90, 150)
        elif seen == color.GREEN and places > 0:
            places -= 1
            light_matrix.write(str(places))
            await motor.run_to_absolute_position(port.E, 90, 120)
            await runloop.sleep_ms(1200)
            await motor.run_to_absolute_position(port.E, 0, 120)
        elif seen == color.GREEN:
            print("no room")
            await sound.beep(220, 500)
        await runloop.until(card_gone)

runloop.run(main())
`,
      check: w => shut(w) ?? quarters(w, 2) ?? (w.hub.matrix !== "0" ? `The lights show ${w.hub.matrix || "nothing"}, not 0.` : undefined),
    },
    {
      title: "Your own rules", type: "Sandbox", goal: "No goal. Let two people in with one card, open the turnstile the other way for the way out, or make the barrier close more slowly.", desc: "Press Red or Green below the robot to hold up a card yourself.",
      ideas: ["anything"], uses: [{ sig: "print(text)", desc: "write a number or a word below the program" }],
      code: `${PRE}${CARD}async def main():
    for visitor in range(5):
        await runloop.until(card_there)
        print("card number", card())
        await motor.run_for_degrees(port.B, 90, 150)
        await runloop.until(card_gone)

runloop.run(main())
`,
    },
  ],
});
export default barrierRobot;
