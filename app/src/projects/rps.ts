import { Q } from "../library/build";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * A hand that plays rock, paper, scissors. It faces the player, who sits in front (x > 0).
 *
 * The palm is an open frame that stands on the table against the hub's back. A medium motor stands upright on each of
 * its sides, their rotors towards each other, and turns two fingers on one axle: a Beam 2 between the two fingers has
 * the cross hole, and one long pin through all three makes them turn along. Fingers up is 0°. Folded, they hang in
 * front of the palm at 170°, 10 degrees short of straight down, so that the shorter way back up is the way they came.
 * There is no room for the second pair to slide on between the motors, so each motor gets its fingers on the table.
 *
 * The hub is one hole off the middle: that puts its two columns of pin holes in line with holes of the frame.
 */
const K = 13.5; // the knuckles, the axis of all four fingers
const HUB_Z = 1, READER = { x: 4, y: 1.5, z: HUB_Z - 7 };
const GREEN = "#00852b";
const ROUND = 5.6; // seconds from one card to the next: the hand needs them to knock and throw

/** Where the fingers are: both pairs folded is rock, both up is paper, only the first two up is scissors. */
const NAMES: Record<string, string> = { R: "rock", P: "paper", S: "scissors" };
function signOf(w: World): "R" | "P" | "S" | null {
  const { C = 0, E = 0 } = w.hub.angles(), up = (a: number) => Math.abs(a) < 6, down = (a: number) => Math.abs(a - 170) < 6;
  return down(C) && down(-E) ? "R" : up(C) && up(E) ? "P" : up(C) && down(-E) ? "S" : null;
}
const aSign = (w: World) => (signOf(w) ? undefined : "The fingers stopped halfway, so nobody can tell which sign it is.");
const wins = (w: World, least: number, rounds: number) => (/^\d$/.test(w.hub.matrix) && +w.hub.matrix >= least && +w.hub.matrix <= rounds ? undefined
  : `The lights show ${w.hub.matrix || "nothing"}, not a number from ${least} to ${rounds}.`);

const UPRIGHT = "light_matrix.set_orientation(orientation.LEFT)     # upright when you sit in front\n";
const PLAY = (random: boolean) => `from hub import light_matrix, port
import color, color_sensor, motor, orientation, ${random ? "random, " : ""}runloop

BEATEN_BY = {"R": "P", "P": "S", "S": "R"}         # rock is beaten by paper, and so on
CARDS = {color.RED: "R", color.BLUE: "P", color.GREEN: "S"}

${UPRIGHT}
async def next_card():
    while True:                                    # look until there is one
        seen = color_sensor.color(port.A)
        if seen in CARDS:
            return CARDS[seen]
        await runloop.sleep_ms(20)

def card_gone():
    return color_sensor.color(port.A) not in CARDS

async def throw(sign):
    motor.run_to_absolute_position(port.C, 170 if sign == "R" else 0, 800)
    motor.run_to_absolute_position(port.E, 0 if sign == "P" else -170, 800)
    await runloop.sleep_ms(900)

`;
const KNOCK = `async def knock():
    await throw("R")
    for count in (3, 2, 1):
        light_matrix.write(str(count))
        for step in (-40, 40):
            motor.run_for_degrees(port.C, step, 800)
            await motor.run_for_degrees(port.E, -step, 800)

`;

export const rpsRobot = robot({
  id: "rps", name: "Rock, paper, scissors", time: "about 30 min", level: "Beginner+",
  blurb: "Two motors move four fingers, which is enough for all three signs. The hand throws its sign, you show a card, and the hub says who has won.",
  build: b => {
    b.step("Palm", "An open frame stands against the back of the hub. It is the palm of the hand.",
      ["Lay the hub flat, light matrix up. Turn it so that ports A, C and E face you: this is its back.", "Look at the two columns of three holes in this side. Push a black pin into the lowest hole of the left column, and into the lowest and the top hole of the right one.", "Stand an azure frame 11×15 upright on the table, a short side down, and press it onto the pins. Its lower right corner hole goes onto the lowest pin on the right."],
      { check: "The frame stands on the table and is flat against the hub. It ends 1 hole before the right end of the hub and sticks out 1 hole past the left end.", tip: "<b>Three pins</b>, and not all in one line, keep the tall frame from leaning." });
    b.add("hub", [2, 2, HUB_Z], { rot: orient([0, 0, -1], [0, 1, 0]) }, "hub");
    for (const [y, z] of [[0.5, -3], [0.5, 5], [2.5, 5]]) b.pin([-1.5, y, z], "x");
    b.add("frame", [-2, 7.5, 0], { rot: orient([0, 1, 0], [0, 0, 1]), args: { l: 15, w: 11 } }, "palm");

    const hand = (s: number, inner: number, outer: number, name: string) => {
      for (const y of [K + 1, K - 1, K - 7]) if (s < 0 && y < K - 1) b.add("longPin", [-2, y, -5], { rot: [0, -Q, 0] }); else b.pin([-1.5, y, 5 * s], "x");
      b.add("motorM", [0, K, 4.5 * s], { rot: orient([0, 1, 0], [s, 0, 0]), args: { port: s < 0 ? "C" : "E" } }, s < 0 ? "motorTwo" : "motorOthers");
      b.axle(5, [0, K, 3 * s]).beam(outer, [0, K, 3 * s], [0, 0, Q], PLASTIC.azure, name);
      b.add("beam2", [0, K, 2 * s], { rot: [0, 0, Q] }, name + "Crank").beam(inner, [0, K, s], [0, 0, Q], PLASTIC.black, name + "In");
      b.add("longPin", [0, K + 1, 2 * s], s < 0 ? { rot: [0, Math.PI, 0] } : {});
    };
    b.step("Two fingers", "The first motor turns the index finger and the middle finger. Together they make the scissors.",
      ["Push the short end of a long pin into the second hole of a black Beam 9. Put the round hole of a Beam 2 onto the pin, and then the second hole of an azure Beam 7.", "Now the first holes of both long beams and the cross hole of the Beam 2 are in line. Push a grey Axle 5 through all three from the black side, until it is level with the black beam. 2 holes of it stick out behind the azure one.",
        "Turn the rotor of a medium motor until the mark on it is in line with the one on the motor. That is the motor's zero.", "Push the axle into the cross hole of the rotor, so that the fingers point away from the cable.",
        "Turn the hub so that ports B, D and F face you: this is the front. On the right side of the frame, push a black pin into the corner hole at the top and one into the next hole below it.", "Into the fifth hole from the top, push the long end of a long pin, up to its ring. It comes out at the back.", "Hold the motor upright, cable down, its rotor facing the middle, and press its side onto the pins: the three holes in the column nearer to the rotor."],
      { check: "Fold the two fingers down towards you: they move together and hang in front of the palm. Then turn them up again.", tip: "<b>A cross hole locks, a round hole turns.</b> The holes at the ends of the fingers are round, so on the axle alone the fingers would stay where they are. The Beam 2 turns with the axle, and the pin takes both fingers along." });
    hand(-1, 9, 7, "index");

    b.step("The other two", "The second motor turns the ring finger and the little finger.",
      ["Make the second pair in the same way, now from an azure Beam 7 on the inside, a Beam 2, and a magenta Beam 5 on the outside. Push the long pin into the azure beam first.", "Push an Axle 5 through from the azure side, until it is level with that beam. 2 holes of it stick out behind the magenta one.", "Set the second medium motor to its zero as well and push the axle into its rotor, the fingers pointing away from the cable.",
        "On the left side of the frame, push black pins into the same three holes as before: the first, the second and the fifth from the top.", "Press the motor onto them, its rotor facing the other one."],
      { check: "All four fingers stand up side by side, and each pair folds without touching the other.", tip: "<b>Mirror images.</b> The rotors look at each other. So when both pairs fold forwards, one motor turns clockwise and the other one anticlockwise." });
    hand(1, 7, 5, "little");

    b.step("Thumb", "The thumb doesn't move. It makes the hand easier to recognise.",
      ["Look at the hand from the back. On the left, the end of the long pin sticks out of the frame. At the same height, the motor has a free hole to the left of the frame.", "Push the short end of another long pin into that hole and put a Beam 1 on it.", "Take a white bent beam 6-4. Press the hole at its bend onto the new pin. Leave the next hole of the short arm free, and press the one after it onto the old pin."],
      { check: "The long arm points up and away from the hand.", tip: "<b>The Beam 1 fills a gap.</b> The frame is one hole thick, and beside the frame there is nothing. With the Beam 1 the thumb lies flat on both." });
    b.add("longPin", [-2, K - 7, -7], { rot: [0, -Q, 0] }).beam(1, [-2, K - 7, -7], orient([0, 0, 1], [0, 1, 0]), PLASTIC.black);
    b.add("bent", [-3, K - 3, -10], { rot: orient([0, -0.8, 0.6], [0, 0.6, 0.8]), args: { kind: "6-4" } }, "thumb");

    b.step("Eye", "A colour sensor beside the hub reads your card.",
      ["Turn the front to you again. The right end of the hub has two columns of holes. In the column nearer to you, push a black pin into the lowest and the top hole.", "Press the side of the colour sensor onto them, its eye looking at you."],
      { check: "The sensor lies on the table and looks straight ahead.", tip: "<b>No peeking.</b> The sensor sees a card only when it is about 1 cm away. In a fair game the program chooses its sign before it looks." });
    for (const y of [0.5, 2.5]) b.pin([READER.x, y, HUB_Z - 5.5]);
    b.add("colour", [READER.x, READER.y, READER.z], { args: { port: "A" } }, "reader");

    b.add("block", [7.7, 4.4, READER.z], { args: { x: 0.12, y: 8, z: 5.4, color: PLASTIC.red, shape: "card" }, prop: true }, "card");
  },
  camera: { pos: [45, 22, -14], target: [1, 10.2, -1.6] },
  done: "Every part is in. Cut three cards from stiff paper, about 4 cm wide and 6 cm high: a red one for rock, a blue one for paper and a green one for scissors. Draw the sign on one side and leave the other side plain, because that is the side the sensor sees. Hold a card upright, about 1 cm in front of the sensor. Before each start, turn all four fingers up, or a motor may take the shorter way round, backwards into the frame.",
  controls: [{ port: "C", label: "Two fingers, motor C", min: 0, max: 170, from: "Two fingers" }, { port: "E", label: "The other two, motor E", min: -170, max: 0, from: "The other two" }],
  demos: [
    { from: "Two fingers", caption: "Both fingers fold together, 170° forwards, and go up again.", code: "await motor.run_to_absolute_position(port.C, 170, 400)\nawait runloop.sleep_ms(500)\nawait motor.run_to_absolute_position(port.C, 0, 400)" },
    { from: "The other two", caption: "This motor faces the other way, so it folds its fingers with a turn of -170°.", code: "await motor.run_for_degrees(port.E, -170, 400)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.E, 170, 400)" },
  ],
  cards: { tag: "card", from: [14, 0, 0], list: [{ name: "Rock", color: PLASTIC.red, sign: "rock" }, { name: "Paper", color: PLASTIC.blue, sign: "paper" }, { name: "Scissors", color: GREEN, sign: "scissors" }],
    visitors: [0, 2, 0, 0, 0].map((card, k): [number, number, number] => [0.6 + k * ROUND, 2.2 + k * ROUND, card]) },
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. It is heavy, so the tall hand stands firmly. Its lights count down and say who has won.", tags: ["hub"] },
    { name: "Palm", group: "Body", job: "An open frame that holds both motors.", tags: ["palm"] },
    { name: "Thumb", group: "Body", job: "Stays still. It makes the hand easier to recognise.", steps: ["Thumb"] },
    { name: "Two-finger motor", group: "Fingers", port: "C", job: "Turns the index and the middle finger: 0° is up, 170° is folded." },
    { name: "Index and middle finger", group: "Fingers", job: "Up for paper and for scissors, folded for rock.", tags: ["index", "indexCrank", "indexIn"] },
    { name: "Other motor", group: "Fingers", port: "E", job: "Turns the ring and the little finger, the other way round." },
    { name: "Ring and little finger", group: "Fingers", job: "Up only for paper.", tags: ["little", "littleCrank", "littleIn"] },
    { name: "Eye", group: "Senses", port: "A", job: "A colour sensor. It sees the colour of the card you hold in front of it." },
  ],
  readouts: (w: World) => [{ label: "The hand", value: NAMES[signOf(w) ?? ""] ?? "moving" }, { label: "Your card", value: w.card()?.name.toLowerCase() ?? "none" }],
  programs: [
    {
      title: "Three signs", goal: "The hand shows rock, paper and scissors, one after the other.", desc: "Rock has all fingers folded, paper all fingers up, and scissors two up and two folded. So two motors are enough. The two numbers are the angles for motor C and motor E. Motor E faces the other way, so its angle for folded is -170.",
      ideas: ["angle", "function"],
      uses: [{ sig: "motor.run_to_absolute_position(port, position, velocity)", desc: "turn to this angle, the shorter way round" }, { sig: "light_matrix.write(text)", desc: "show a letter or a number on the hub's lights" }],
      code: `from hub import light_matrix, port
import motor, orientation, runloop

${UPRIGHT}
async def hand(two, others):
    # without await, both motors turn at the same time
    motor.run_to_absolute_position(port.C, two, 500)
    motor.run_to_absolute_position(port.E, others, 500)
    await runloop.sleep_ms(1800)

async def main():
    light_matrix.write("R")
    await hand(170, -170)   # rock
    light_matrix.write("P")
    await hand(0, 0)        # paper
    light_matrix.write("S")
    await hand(0, -170)     # scissors

runloop.run(main())
`,
      check: w => (signOf(w) === "S" ? undefined : `The hand ends with ${NAMES[signOf(w) ?? ""] ?? "no clear sign"}, not with scissors.`),
    },
    {
      title: "A fair game", goal: "Play three rounds. At the end the lights show how many of them the robot has won.", desc: "The hand knocks three times and throws a sign by chance. Only then does it look at your card, so it can't cheat. The face on the lights is the robot's: it smiles when it has won, looks sad when you have, and a line means a draw.",
      ideas: ["chance", "dictionary", "if"],
      uses: [{ sig: 'random.choice("RPS")', desc: "one of the three letters, by chance" }, { sig: "BEATEN_BY[yours]", desc: "looks up the sign that beats yours" }, { sig: "color_sensor.color(port)", desc: "the colour as a number, and -1 when there is nothing" }],
      code: `${PLAY(true)}${KNOCK}async def main():
    won = 0
    for round in range(3):
        await knock()
        mine = random.choice("RPS")
        await throw(mine)
        yours = await next_card()
        print("robot", mine, "you", yours)
        if mine == BEATEN_BY[yours]:
            won += 1
            light_matrix.show_image(light_matrix.IMAGE_HAPPY)
        elif yours == BEATEN_BY[mine]:
            light_matrix.show_image(light_matrix.IMAGE_SAD)
        else:
            light_matrix.write("-")
        await runloop.until(card_gone)
    light_matrix.write(str(won))
    await runloop.sleep_ms(2000)

runloop.run(main())
`,
      check: w => aSign(w) ?? wins(w, 0, 3),
    },
    {
      title: "It remembers", type: "Challenge", goal: "The robot wins at least three of five rounds against somebody who likes rock too much.", desc: "The program counts how often you have played each sign, and expects the one you like best. The first round is chance, because it doesn't know you yet. Hold up the cards yourself: can you find a way to beat it?",
      ideas: ["counting", "memory", "guessing"],
      uses: [{ sig: "seen[yours] += 1", desc: "one more for this sign" }, { sig: "max(\"RPS\", key=seen.get)", desc: "the letter with the highest number, and the first of them when two are equal" }],
      code: `${PLAY(true)}${KNOCK}async def main():
    won = 0
    seen = {"R": 0, "P": 0, "S": 0}                # how often you played each
    for round in range(5):
        await knock()
        if round == 0:
            mine = random.choice("RPS")
        else:
            guess = max("RPS", key=seen.get)       # what you play most
            mine = BEATEN_BY[guess]
        await throw(mine)
        yours = await next_card()
        seen[yours] += 1
        print("robot", mine, "you", yours, seen)
        if mine == BEATEN_BY[yours]:
            won += 1
        light_matrix.write(str(won))
        await runloop.until(card_gone)
    await runloop.sleep_ms(2000)

runloop.run(main())
`,
      check: w => aSign(w) ?? wins(w, 3, 5),
    },
    {
      title: "It cheats", type: "Sandbox", goal: "No goal. This robot looks at your card first, and wins every time.", desc: "Change one line so that it always loses, or always throws the same as you. Its face has to change too. Then try a robot that cheats only sometimes: how long does it take a friend to notice?",
      ideas: ["anything"], uses: [{ sig: "await throw(BEATEN_BY[yours])", desc: "looks up what beats your card, and throws that" }],
      code: `${PLAY(false)}async def main():
    for round in range(5):
        light_matrix.write("?")
        await throw("R")
        yours = await next_card()
        await throw(BEATEN_BY[yours])
        light_matrix.show_image(light_matrix.IMAGE_HAPPY)
        await runloop.until(card_gone)

runloop.run(main())
`,
    },
  ],
});
export default rpsRobot;
