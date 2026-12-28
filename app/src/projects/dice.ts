import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * A cage on a motor's rotor that turns about the z axis, with a wooden cube in it. Both ends of the cage have the same
 * floor with a gap in the middle, so after any number of half-turns the cube lies above the colour sensor, which looks
 * up through the gap. A pin sticks into the cage on each side of the axis, one from the front and one from the back.
 * Without them the cube mostly slides from end to end and shows some sides far more often than others.
 */
const Q = Math.PI / 2;
const UP: V3 = [0, 1, 0], RIGHT: V3 = [1, 0, 0], LEFT: V3 = [-1, 0, 0], BACK: V3 = [0, 0, -1], FRONT: V3 = [0, 0, 1];
/** How high the cage's axis is, where the tower stands, and how wide the cube is: 25 mm. */
const Y = 11.5, F = -5, CUBE = 25 / 8;
/** The sides of the cube: +x, -x, +y, -y, +z, -z. Opposite sides add up to seven. The number is the hub's own for the colour. */
const SIDES = [
  { name: "White", hub: 10, points: 1, ink: "#ffffff" }, { name: "Black", hub: 0, points: 6, ink: C.black },
  { name: "Yellow", hub: 7, points: 2, ink: C.yellow }, { name: "Red", hub: 9, points: 5, ink: C.red },
  { name: "Green", hub: 6, points: 3, ink: "#00852b" }, { name: "Blue", hub: 3, points: 4, ink: C.blue },
];
/** The rows of the cage's front and back, and the ones that go right round it. */
const ROWS = [-5, -2, 0, 2, 5];

/** Why there is nothing to read from the cube, if so. */
const unread = (w: World) => {
  const d = w.die!;
  if (!d.landed.length && !d.away) return "The cube hasn't rolled. Does the cage turn?";
  if (!d.landed.length || !d.lies) return "The cube is still rolling. Wait a little longer before the sensor looks.";
  if (d.side === null) return "The cube leans on an edge, so no side lies at the bottom. That happens about once in fifty rolls. Run the program again.";
};
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

const HEAD = `POINTS = {color.WHITE: 1, color.YELLOW: 2, color.GREEN: 3,
          color.BLUE: 4, color.RED: 5, color.BLACK: 6}`;
const ROLL = `async def roll():
    await motor.run_for_degrees(port.A, 540, 500)
    await runloop.sleep_ms(400)     # the cube comes to rest
    return color_sensor.color(port.C)`;

export const dice = robot({
  id: "dice", name: "Dice roller", time: "about 60 min", level: "Beginner+", engine: "dynamic",
  blurb: "A cage turns over, and a wooden cube tumbles about in it. A colour sensor reads the side it lands on.",
  build: b => {
    b.step("Plate and tower", "A tall frame at the back of a plate. It will hold the motor.",
      ["Lay a base plate 11×19 down, a short side towards you.",
        "Count the rows of holes from the back, the row along the edge first. The second row has nine holes. Push a black pin into the 1st, the 5th and the last.",
        "Stand an azure frame 15×11 in front of you, a short side down. Take two grey corners with 4 pins. Hold each so that two of its pins point down and two point at the frame. Push one into the two lowest holes of the frame's left side, from the front, and the other one into the two lowest holes of the right side.",
        "Press the frame down onto the three black pins, with the grey corners in front of it. At the same time the pins of the corners go into the plate: into the first and the last hole of the third and of the fifth row."],
      { check: "Push against the top of the frame with a finger. It stands firm." });
    b.add("frame", [0, 0.5, 3], { rot: orient(BACK, RIGHT), args: { l: 19, w: 11 } }, "base");
    for (const x of [-4, 0, 4]) b.pin([x, 1, F], "y");
    b.add("frame", [0, 8.5, F], { rot: orient(UP, LEFT), args: { l: 15, w: 11 } }, "tower");
    for (const x of [-5, 5]) b.add("cornerPins", [x, 1.5, F + 1], { rot: [0, Math.PI, 0] });

    b.step("Motor", "A large motor hangs in the frame, its rotor towards you.",
      ["Count the holes on the front of the frame's left side from below, the corner included. Push a black pin into the third and one into the fourth. Do the same on the right side.",
        "Press a magenta Beam 11 across onto the two lower pins, and another one onto the two upper pins, with their end holes.",
        "From behind, push a black pin into the 4th and the 8th hole of each magenta beam.",
        "Hold the large motor upright, its rotor at the top and facing you, its cable at the bottom. From behind, press the four lowest holes of its front onto the four pins."],
      { check: "The rotor looks out above the magenta beams, halfway between the two sides of the frame." });
    for (const y of [Y - 6, Y - 4]) { for (const x of [-5, 5, -2, 2]) b.pin([x, y, F + 0.5]); b.beam(11, [-5, y, F + 1], [0, 0, 0], C.magenta); }
    b.add("motorL", [0, Y, F + 0.5], { rot: orient(UP, LEFT), args: { port: "A" } }, "motor");

    b.step("Colour sensor", "The sensor looks up, to where the bottom of the cage will be.",
      ["Count the rows of the plate from the back again. The sixth and the eighth have nine holes each. Push the short end of a blue long pin into the middle hole of both rows, up to the ring, and a black pin into the hole on each side of it.",
        "Press a yellow Beam 3 onto the three pins of each row.",
        "Lay the cable of a colour sensor out to the left between the two beams. Then press the back of the sensor onto the two long pins, so that it looks up."],
      { check: "The sensor is level and doesn't wobble. It stands in front of the middle of the motor." });
    for (const z of [-1, 1]) { for (const x of [-1, 1]) b.pin([x, 1, z], "y"); b.add("longPin", [0, 1.5, z], { rot: [Q, 0, 0] }).beam(3, [-1, 1.5, z], [Q, 0, 0], C.yellow); }
    b.add("colour", [0, 2.5, 0], { rot: orient(UP, LEFT), args: { port: "C" } }, "eye");

    b.step("Hub", "The hub lies at the front. Its weight keeps the plate still when the cage turns.",
      ["Take two more grey corners with 4 pins. Hold each so that two pins point down and two point towards you.",
        "In the ninth and the eleventh row from the back, count the holes from the left. Push one corner into the 2nd hole of both rows. Push the other one into the 10th.",
        "Lay the hub on the plate, its lights up and ports A, C and E at the back. Press its back side onto the four pins."],
      { check: "The hub lies flat, and the sensor stands free behind it." });
    for (const x of [-4, 4]) b.add("cornerPins", [x, 1.5, 4]);
    b.add("hub", [0, 3, 8], {}, "hub");

    b.step("Back of the cage", "Five beams across and two upright ones. The motor turns this wall, and the rest of the cage is built onto it.",
      ["Take two magenta Beams 11. Push a black pin into the 1st, the 4th, the 6th, the 8th and the 11th hole of each.",
        "Press five azure Beams 7 across onto the pins, with their end holes. Turn the wall over, so that the magenta beams are on your side.",
        "Turn the rotor until its mark is in line with the one on the motor. That is the motor's zero. Push a black pin into the left and the right hole of the rotor.",
        "Press the middle azure beam onto the two pins, with its 3rd and its 5th hole. Hold the motor from behind while you press, here and in the steps that follow."],
      { check: "The wall is upright. Turn it once round by hand: it touches neither the sensor nor the hub." });
    for (const y of ROWS) b.beam(7, [-3, Y + y, -3], [0, 0, 0], C.azure, y ? undefined : "backBar");
    for (const x of [-3, 3]) { b.beam(11, [x, Y - 5, -2], [0, 0, Q], C.magenta); for (const y of ROWS) b.pin([x, Y + y, -2.5]); }
    for (const x of [-1, 1]) b.pin([x, Y, -3.5]);

    b.step("Two floors", "The cage has a floor at the bottom and the same one at the top. When it stands on its head, the top is the bottom. This is the back half of both.",
      ["Push the short end of a blue long pin into the 3rd and the 5th hole of the lowest azure beam, from the front and up to the ring.",
        "Press the 2nd and the 4th hole of a magenta Beam 5 onto them, and then a second Beam 5.",
        "Push the short end of a long pin into the first and the last hole of the second magenta beam, up to the ring. Slide a black Beam 1 onto each.",
        "Do the same at the top."],
      { check: "Between the two black beams there is a gap, three holes wide. Look down through both gaps: you see the sensor." });
    for (const t of [-1, 1]) {
      for (const z of [-2, -1]) b.beam(5, [-2, Y + 5 * t, z], [0, 0, 0], C.magenta, z === -1 ? (t < 0 ? "floor" : "roof") : undefined);
      for (const x of [-1, 1]) b.add("longPin", [x, Y + 5 * t, -2], { rot: [0, Math.PI, 0] });
      for (const x of [-2, 2]) b.beam(1, [x, Y + 5 * t, 0], [0, 0, 0], C.black, `spacer${x}${t}`).add("longPin", [x, Y + 5 * t, 0], { rot: [0, Math.PI, 0] });
    }

    b.step("Sides", "Four connector blocks hold the front of the cage and close its sides.",
      ["Push a black pin into the 3rd, the 5th, the 7th and the 9th hole of each upright magenta beam of the cage, from the front.",
        "Take four magenta connector blocks 3×3. Two of the edges of a block have two holes each: these edges face the front and the back. Stand two blocks on each side, one above the other, and press each onto two of the pins.",
        "Push a black pin into the front edge of each block: into the lowest hole of the two lower blocks and into the highest hole of the two upper ones.",
        "One more black pin goes into the middle azure beam, from the front, into its 6th hole from the left. It holds nothing. It sticks out into the cage, and the cube will bump into it."],
      { check: "The wall now has two arms on each side that point towards you.", tip: "<b>What the bump is for.</b> In an empty cage the cube often slides from one end to the other without tipping over. Then some sides come up much more often than others. The bump gets in its way." });
    for (const x of [-3, 3]) {
      for (const t of [-1, 1]) { b.add("block3", [x, Y + 2 * t, 0], { rot: orient(UP, FRONT) }, `side${x}${t}`); b.pin([x, Y + 3 * t, 1.5]); }
      for (const y of [-3, -1, 1, 3]) b.pin([x, Y + y, -1.5]);
    }
    b.add("pin", [2, Y, -2.5], {}, "backPeg");

    b.step("The cube", "The dice is a wooden cube, 2.5 cm wide, with a colour on each side. It goes in before the cage is shut.",
      ["Stick coloured paper on the six sides of the cube, or paint them. White goes opposite black, yellow opposite red, and green opposite blue.",
        "White counts 1, yellow 2, green 3, blue 4, red 5 and black 6. So two opposite sides always add up to seven, as on other dice.",
        "Press the 1st and the last hole of a magenta Beam 5 onto the two long pins of the lower floor. Press another one onto those at the top.",
        "Press two magenta Beams 11 onto the pins of the blocks, upright, with their 3rd and their 9th hole.",
        "Lay the cube on the lower floor."],
      { check: "The cube lies flat above the gap. It is wider than the gap, so it can't fall through." });
    for (const x of [-3, 3]) b.beam(11, [x, Y - 5, 2], [0, 0, Q], C.magenta);
    for (const t of [-1, 1]) b.beam(5, [-2, Y + 5 * t, 1], [0, 0, 0], C.magenta);
    b.add("block", [0, Y - 4.5 + CUBE / 2 + 0.01, 0], { args: { x: CUBE, y: CUBE, z: CUBE, loose: 1, grams: 10.6, sides: SIDES.map(s => s.ink).join(",") }, prop: true }, "cube");

    b.step("Front of the cage", "Five more azure beams shut the cage. You can still see the cube between them.",
      ["Take an azure Beam 7 and push the short end of a long pin into its 3rd and its 5th hole, up to the ring. Press the 2nd and the 4th hole of a magenta Beam 5 onto them. Make a second one like it.",
        "Push the short end of a long pin into the 1st, the 4th, the 8th and the 11th hole of both upright magenta beams, from the front and up to the ring. Push a black pin into the 6th hole of both.",
        "Press the two azure beams with the long pins onto the top and the bottom of the uprights, with their end holes. Their long pins go into the floors.",
        "Hold another azure Beam 7 in front of the cage, the way it will sit. From behind, push a black pin into its 2nd hole from the left. That is the second bump. Press the beam onto the two black pins in the middle.",
        "Press the last two azure beams onto the long pins that are left."],
      { check: "One bump is on the left, the other one on the right. The cube can't get out. Turn the cage slowly by hand and listen to it tumble." });
    for (const y of ROWS) b.beam(7, [-3, Y + y, 3], [0, 0, 0], C.azure, y ? undefined : "frontBar");
    for (const x of [-3, 3]) for (const y of ROWS) if (y) b.add("longPin", [x, Y + y, 3], { rot: [0, Math.PI, 0] }); else b.pin([x, Y, 2.5]);
    for (const t of [-1, 1]) { b.beam(5, [-2, Y + 5 * t, 2], [0, 0, 0], C.magenta); for (const x of [-1, 1]) b.add("longPin", [x, Y + 5 * t, 2]); }
    b.add("pin", [-2, Y, 2.5], {}, "frontPeg");

    b.step("Corners", "The cage gets a corner brace at each of its four corners. Without them it could lean over sideways, like a cardboard box without its lid.",
      ["Push a black pin into the 2nd and the 6th hole of the top and of the bottom azure beam, from the front.",
        "Take four azure L-beams 3×5. Press one onto each corner: the long leg upright, onto the two long pins, and the short leg onto the black pin."],
      { check: "Turn the cage once round by hand. It touches nothing, and it doesn't wobble." });
    for (const t of [1, -1]) for (const u of [1, -1]) { b.pin([2 * u, Y + 5 * t, 3.5]); b.add("lbeam", [3 * u, Y + 5 * t, 4], { rot: orient([-u, 0, 0], [0, -t, 0]), args: { a: 3, b: 5 } }, `brace${t}${u}`); }
  },
  still: ["spacer-2-1", "spacer2-1", "spacer-21", "spacer21"],
  die: { tag: "cube", ends: ["floor", "roof"], points: SIDES.map(s => s.points), room: 0.7 },
  camera: { pos: [17, 25, 41], target: [0, 8, 1] },
  done: "Every part is in. Turn the cage once round by hand and watch the cube fall. Then let the hub do it.",
  controls: [{ port: "A", label: "Cage, motor A", min: -180, max: 180, from: "Back of the cage" }],
  readouts: w => { const d = w.die, s = d && d.lies && d.side !== null ? SIDES[d.side] : null; return d ? [{ label: "At the bottom", value: s ? `${s.name.toLowerCase()}, ${s.points}` : d.lies ? "an edge" : "rolling" }, { label: "Rolls", value: String(d.landed.length) }] : []; },
  components: [
    { name: "Hub", group: "Stand", job: "The computer and battery. Its weight keeps the plate still.", tags: ["hub"] },
    { name: "Motor", group: "Stand", port: "A", job: "Turns the cage. It ends upright or on its head, and the floor is the same both ways.", tags: ["motor"] },
    { name: "Colour sensor", group: "Stand", port: "C", job: "Looks up through the gap in the floor and sees the side that lies at the bottom.", tags: ["eye"] },
    { name: "Floors", group: "Cage", job: "One at each end, with a gap that the sensor looks through.", tags: ["floor", "roof"] },
    { name: "Bumps", group: "Cage", job: "Two pins that stick into the cage, one at the back and one at the front. They make the cube tumble.", tags: ["backPeg", "frontPeg"] },
    { name: "Corner braces", group: "Cage", job: "They keep the cage square.", tags: ["brace11", "brace1-1", "brace-11", "brace-1-1"] },
  ],
  programs: [
    {
      title: "One roll", goal: "The cage rolls the cube, and the hub shows how much the side at the bottom counts.",
      desc: "The cage turns one and a half times, and the cube falls from end to end. When it lies still, the sensor looks at it from below. It sees a colour, and the list POINTS says how much that colour counts. Run it a few times. Can you tell which number comes next?",
      ideas: ["sensor", "list"],
      uses: [{ sig: "await motor.run_for_degrees(port.A, 540, 500)", desc: "turns the cage by 540 degrees, at 500 degrees a second" }, { sig: "POINTS.get(side, \"?\")", desc: "looks the colour up in POINTS. A colour that isn't there gives a question mark" }],
      code: `from hub import light_matrix, port
import color, color_sensor, motor, runloop

${HEAD}

async def main():
    await motor.run_for_degrees(port.A, 540, 500)
    await runloop.sleep_ms(400)     # the cube comes to rest
    side = color_sensor.color(port.C)
    light_matrix.write(str(POINTS.get(side, "?")))

runloop.run(main())
`,
      check: w => {
        const bad = unread(w); if (bad) return bad;
        const s = SIDES[w.die!.side!], shown = w.hub.matrix;
        return shown === String(s.points) ? undefined : `${s.name} is at the bottom and counts ${s.points}, but the hub shows ${shown || "nothing"}.`;
      },
    },
    {
      title: "Is it fair?", goal: "The cage rolls the cube 24 times, and the bars show how often each colour was at the bottom. Each bar may be 2 out.",
      desc: "One roll says nothing about a dice. After many rolls you can see whether some side comes up more often. The hub rolls 24 times and counts in a bar graph. If the cube is fair, each colour comes about 4 times, but hardly ever do all six come exactly 4 times. Run it again: is the same bar the highest? Then make ROLLS 100 and press 2× to save time. Do the bars get more alike? Try a lazy roll too, half a turn at 150 degrees a second. In a long run the cube can get stuck between the walls for a while. Then stop and start again. If your own cube does that, turn the cage by hand until it falls.",
      ideas: ["loop", "function", "counting"],
      uses: [{ sig: "bargraph.set_value(side, 0)", desc: "makes the bar of this colour 0 high" }, { sig: "bargraph.change(side, 1)", desc: "makes the bar of this colour higher by 1" }, { sig: "if side in POINTS:", desc: "only if the sensor saw one of the six colours. When the cube leans on an edge, it may see none" }],
      code: `from app import bargraph
from hub import port
import color, color_sensor, motor, runloop

ROLLS = 24
${HEAD}

${ROLL}

async def main():
    for side in POINTS:
        bargraph.set_value(side, 0)
    bargraph.show(False)
    for n in range(ROLLS):
        side = await roll()
        if side in POINTS:
            bargraph.change(side, 1)

runloop.run(main())
`,
      check: w => {
        const n = w.die!.landed.length, bars = w.hub.bars;
        if (n < 24) return `The cube came to rest ${n ? `only ${times(n)}` : "not once"}, not 24 times. Roll 24 times, and wait after each roll until the cube lies still.`;
        if (!bars) return "There is no bar graph to see. Show it with bargraph.show(False).";
        const leant = w.die!.landed.filter(l => l.side === null).length;
        for (const [k, s] of SIDES.entries()) {
          const real = w.die!.landed.filter(l => l.side === k).length, bar = bars.get(s.hub) ?? 0;
          if (Math.abs(real - bar) > 2) return leant > 2 && Math.abs(real - bar) <= leant + 2 ? `The cube got stuck and leaned on an edge ${times(leant)}, so the bars show what the sensor happened to see. Run the program again.` : `${s.name} was at the bottom ${times(real)}, but its bar says ${Math.round(bar * 10) / 10}.`;
        }
      },
    },
    {
      title: "Until all six are there", goal: "Every colour has been at the bottom, and the hub shows how many rolls that took.",
      desc: "The hub writes down each new colour and rolls on until it has all six. That takes at least 6 rolls. With luck it takes 8, and sometimes it takes 30. Guess before you press Run: on average it takes about 15. The first colours come quickly. Why does the last one take so long? About once in fifty rolls the cube leans on an edge. Then the hub counts the side that the sensor happens to see.",
      ideas: ["list", "while", "counting"],
      uses: [{ sig: "while len(seen) < 6:", desc: "goes on until there are six colours in the list" }, { sig: "if side in POINTS and side not in seen:", desc: "only if it is one of the six colours, and a new one" }, { sig: "seen.append(side)", desc: "writes the colour down at the end of the list" }],
      code: `from hub import light_matrix, port
import color, color_sensor, motor, runloop

${HEAD}

${ROLL}

async def main():
    seen = []
    rolls = 0
    while len(seen) < 6:
        side = await roll()
        rolls = rolls + 1
        light_matrix.write(str(rolls))
        if side in POINTS and side not in seen:
            seen.append(side)
            print("Roll", rolls, "is new:", POINTS[side])

runloop.run(main())
`,
      check: w => {
        // a cube that leans shows the sensor one of its sides too, though none lies at the bottom
        const l = w.die!.landed, leant = l.filter(x => x.side === null).length, never = SIDES.filter((_, k) => !l.some(x => x.side === k)), shown = w.hub.matrix;
        if (!l.length) return unread(w);
        if (never.length > leant) return `${never.map(s => s.name).join(" and ").replace(/ and (?=.* and )/g, ", ")} ${never.length > 1 ? "haven't" : "hasn't"} been at the bottom yet. Roll on.`;
        return shown === String(l.length) ? undefined : `The cube rolled ${times(l.length)}, but the hub shows ${shown || "nothing"}.`;
      },
    },
    {
      title: "Race of the colours", type: "Sandbox", goal: "No goal. Choose a colour and see whether it wins.",
      desc: "Six colours race, and each roll moves one of them on by a step. The first with five steps wins. Let everybody choose a colour before you press Run. Make STEPS larger for a longer race. Does the winner of one race have a better chance in the next one?",
      ideas: ["while", "counting", "sound"],
      uses: [{ sig: "await bargraph.get_value(side)", desc: "how high the bar of this colour is" }, { sig: "sound.beep(880, 500)", desc: "a beep for the winner" }],
      code: `from app import bargraph
from hub import light_matrix, port, sound
import color, color_sensor, motor, runloop

STEPS = 5
${HEAD}

${ROLL}

async def main():
    for side in POINTS:
        bargraph.set_value(side, 0)
    bargraph.show(False)
    most = 0
    while most < STEPS:
        side = await roll()
        if side in POINTS:
            light_matrix.write(str(POINTS[side]))
            bargraph.change(side, 1)
            most = max(most, await bargraph.get_value(side))
    print("The winner is number", POINTS[side])
    sound.beep(880, 500)

runloop.run(main())
`,
    },
  ],
});
export default dice;
