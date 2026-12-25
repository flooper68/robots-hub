import { orient } from "../library/orient";
import { r0, r1 } from "../library/mech/kit";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * A cart that somebody pushes and lets go. Its motor doesn't drive it: it is turned by the back wheels, counts how far
 * they have gone, and brakes a little with its own drag. A small gear on the axle and a big one on the motor make the
 * motor turn at a third of the speed of the wheels, so it brakes three times less than on the axle itself.
 *
 * From side to side: 2 the gears (left), 3 the two long beams, 4 the legs that carry the hub, 5.5 the wheels. The half bushes
 * keep the tyres, which are wider than the wheels' middles, away from the legs.
 */
const Y = 3.5, HUB = 8, AXLE = 7, ROTOR = -4, UP: V3 = [0, 1, 0], SIDES = [1, -1];
/** The pushes: how fast the stone goes when the hand lets go, in cm a second. */
export const PUSHES = [{ name: "Soft", color: "#30a46c", speed: 25 }, { name: "Medium", color: "#3e63dd", speed: 40 }, { name: "Firm", color: "#f5a524", speed: 50 }, { name: "Hard", color: "#e5484d", speed: 60 }];
/** The middle of the target, in cm from the start, and how far out each ring goes. */
export const TARGET = 40, RINGS = [5, 10, 15];

const rolled = (w: World) => w.pusher?.rolled ?? [];
const last = (w: World) => rolled(w)[rolled(w).length - 1] ?? 0;
export const points = (cm: number) => 3 - RINGS.filter(r => Math.abs(cm - TARGET) > r).length;
const speed = (w: World) => ((w.hub.motors.B?.v ?? 0) * 3 * 17.6) / 360;
const thrice = (w: World) => (rolled(w).length === 3 ? undefined : `It was pushed ${rolled(w).length} times, not 3.`);
const shows = (w: World, want: number, within = 0) => (/^\d+$/.test(w.hub.matrix) && Math.abs(+w.hub.matrix - want) <= within ? undefined : `The lights show ${w.hub.matrix || "nothing"}, not ${r0(want)}.`);

const PRE = `from hub import light_matrix, port
import motor, orientation, runloop

light_matrix.set_orientation(orientation.LEFT)   # upright for you
CM = 3 * 17.6 / 360   # cm for each degree of the motor
`, ROLL = `
async def roll():     # one push, until the stone stops
    motor.reset_relative_position(port.B, 0)
    while motor.velocity(port.B) < 20:
        await runloop.sleep_ms(20)
    light_matrix.clear()
    while motor.velocity(port.B) > 5:
        await runloop.sleep_ms(20)
    return motor.relative_position(port.B) * CM
`;

export const curling = robot({
  id: "curling", name: "Curling stone", time: "about 35 min", level: "Beginner+", engine: "dynamic",
  blurb: "A cart that you push and let go, like a stone in curling. Its motor measures how far the wheels roll and how fast. Try to stop it in the middle of a target.",
  build: b => {
    const legs = (s: number) => { for (const e of [1, -1]) b.add("lbeam", [4 * e, Y, 4 * s], { rot: orient([e, 0, 0], UP), args: { a: 3, b: 5 } }); };
    const hubPins = (s: number) => { for (const x of [-4, 4]) for (const y of [-1.5, -0.5]) b.pin([x, HUB + y, 3.5 * s]); };
    const beamPins = (s: number) => { for (const x of s > 0 ? [-6, -4, 4, 6] : [-6, -5, 5, 6]) b.pin([x, Y, 3.5 * s]); };

    b.step("Right side", "A long beam with two legs. The legs will carry the hub.",
      ["Lay a black Beam 15 on the table in front of you, from left to right. Count its holes from the left. Push a black pin from above into the 2nd, 4th, 12th and 14th.",
        "Lay two azure L-beams 3×5 on the table, their long legs pointing away from you. The short leg of the left one points to the left, the short leg of the right one to the right.",
        "Turn the beam over, so that the pins point down, and hold it over the short legs. Press the two pins at each end into a short leg: into its end hole and the corner hole."],
      { check: "Both long legs point away from you, side by side, with 7 empty holes of the beam between them. The beam lies on top of the short legs." });
    b.beam(15, [-7, Y, 3], [0, 0, 0], PLASTIC.black, "right"); beamPins(1); legs(1);

    b.step("Motor", "The motor lies on the long beam. In most programs it doesn't drive the stone, it measures.",
      ["Count the holes of the beam from the left. Push a black pin from above into the 5th and the 13th.",
        "Hold the medium motor over the beam, its rotor facing up and its cable on the left. Press it onto the two pins.",
        "Slide the biggest gear, with 36 teeth, onto the end of an Axle 4 so that 1 hole of the axle sticks out. Push the long end into the rotor, until the gear lies on it."],
      { check: "Turn the big gear by hand. It turns with a little drag: that is the motor. The axle sticks out 1 hole above the gear.", tip: "<b>A motor can also be a sensor.</b> The hub always knows the angle of a motor, even when something else turns it." });
    for (const x of [-5, 3]) b.pin([x, Y, 2.5]);
    b.add("motorM", [ROTOR, Y, -0.5], { rot: orient([-1, 0, 0], UP), args: { port: "B" } }, "motor");
    b.axle(4, [ROTOR, Y, -1.5]).add("gear", [ROTOR, Y, -2], { args: { teeth: 36 } }, "bigGear");

    b.step("Hub", "The hub goes onto the legs, above the motor.",
      ["Hold the hub flat, its lights up and its USB socket pointing away from you. The side on your right is the right side of the stone.", "On that side, push a black pin into the lowest hole and the one above it, in both columns.",
        "Turn the hub so that this side faces the table, its lights point away from you and its USB socket is on the left. Press the four pins into the long legs, into the end hole and the next one of each."],
      { check: "The hub is fixed to both legs. Between the hub and the motor there is a gap about 1 hole high, and the big gear still turns." });
    hubPins(1); b.add("hub", [0, HUB, 0], {}, "hub");

    b.step("Left side", "The second beam and two more legs close the frame.",
      ["Push four black pins into the side of the hub that faces up, in the same places as on the other side.",
        "Take the other black Beam 15. Count its holes from the left and push a black pin from above into the 2nd, 3rd, 13th and 14th.",
        "Hold the beam level over the motor, the pins on top. Slide its 12th hole over the axle in the big gear, down to the gear.",
        "Press an azure L-beam 3×5 onto the pins at each end: the middle hole and the end hole of the short leg onto the beam, the end hole of the long leg and the next one onto the hub."],
      { check: "The legs on this side stand just like the ones on the other side. The big gear turns between the motor and the beam." });
    hubPins(-1); b.beam(15, [-7, Y, -3], [0, 0, 0], PLASTIC.black, "left"); beamPins(-1); legs(-1);

    b.step("Axles", "Two long axles. The back one turns the motor, through the gears.",
      ["Hold the stone with its lights up. The end with the gear is the back.", "Hold the smallest gear, with 12 teeth, against the back of the big one, so that their teeth mesh. Push an Axle 12 through the last hole of one long beam, through the small gear and through the last hole of the other beam.",
        "Push the other Axle 12 through the first holes of both beams, at the front.", "Slide a grey bush onto each end of both axles, up to the beam, and a yellow half bush after it."],
      { mechanism: "gears", check: "Turn the back axle by hand: the big gear turns the other way, three times slower. The same length of axle sticks out on both sides.", tip: "<b>Three to one.</b> The axle turns three times while the motor turns once. So the motor brakes the stone only a third as much as it would on the axle itself." });
    b.axle(12, [-AXLE, Y, 0]).add("gear", [-AXLE, Y, -2], { args: { teeth: 12 } }, "smallGear");
    b.axle(12, [AXLE, Y, 0]);
    for (const s of SIDES) for (const x of [-AXLE, AXLE]) b.bush([x, Y, 4 * s]).add("halfBush", [x, Y, 4.75 * s]);

    b.step("Wheels", "One on each end of the axles.",
      ["Push a 56 mm wheel onto each end, up to the half bush. The axle now ends level with the black middle of the wheel, and there is a small gap between the tyre and the azure leg."],
      { check: "Spin the wheels. No tyre touches a leg. Then put the stone on the table and give it a push: it rolls on and gradually slows down. When you roll it by hand, the big gear turns." });
    for (const s of SIDES) for (const x of [-AXLE, AXLE]) b.add("wheel", [x, Y, 5.5 * s], { args: { d: 56, w: 14 } }, s > 0 ? (x > 0 ? "wheel" : "backWheel") : undefined);

    b.step("Push bar", "A frame at the back, for your hand.",
      ["The back end of the hub has two columns of holes. Push a black pin into the lowest hole and the third one from below, in both columns.", "Take a black frame 5×7 and hold it upright, a short side at the bottom. On each of its long sides, press the two lowest holes onto the pins, the corner included."],
      { check: "The bar stands upright and doesn't wobble when you push it.", tip: "<b>Push at the height of the hub.</b> About half of the weight is there, so the stone doesn't tip." });
    for (const z of [-2, 2]) for (const y of [-1.5, 0.5]) b.pin([-5.5, HUB + y, z], "x");
    b.add("frame", [-6, HUB + 1.5, 0], { rot: orient(UP, [0, 0, 1]), args: { l: 7, w: 5 } }, "bar");

    b.add("block", [-14, HUB + 1.5, 0], { args: { x: 6, y: 3, z: 14, shape: "hand", color: "#e8b48f" }, rot: [0, -Math.PI / 2, 0], prop: true }, "hand");
    const cm = (n: number) => n / 0.8, ring = (from: number, to: number, color: string) => b.add("tape", [cm(TARGET), 0, 0], { args: { r: cm(from + to) / 2, w: cm(to - from), color }, prop: true });
    ring(RINGS[1], RINGS[2], PLASTIC.azure); ring(RINGS[0], RINGS[1], "#ffffff"); ring(0, RINGS[0], "#e5484d");
    b.add("tape", [0, 0, 0], { args: { x: 0.8, z: 22, color: PLASTIC.black }, prop: true });
  },
  coasts: ["B"],
  push: { ask: "Push", hand: "hand", port: "B", by: PUSHES, visitors: [0, 3, 2], wait: 0.4, first: 2 },
  camera: { pos: [17, 24, 38], target: [0, 5, 0] },
  programCamera: { pos: [141, 72, 55], target: [37, 0, -2] },
  done: "Every part is in. Tuck the cable in so that it touches neither the wheels nor the gears. Then find a smooth floor. Lay a strip of tape as the start line. Draw a target on two sheets of paper taped together: a red circle out to 5 cm from the middle, a white ring to 10 cm and a blue one to 15 cm. Tape it down flat, so that its middle is 40 cm from the line. Before a push, put the stone so that the line is halfway between its front and back axles. Wait until the program has shown the result, then lift the stone and carry it back without turning its wheels: the motor counts every turn. On a rough floor or a carpet your stone stops sooner than the one on screen. If your stones always stop too soon, lay the target nearer and make TARGET in the programs smaller. If they always roll too far, lay it further away and make TARGET bigger.",
  controls: [{ port: "B", label: "Motor B", min: -360, max: 360, from: "Wheels" }],
  demos: [
    { caption: "The motor turns once, and the wheels turn three times: the stone rolls about 53 cm. In the first three programs it is the other way round: the wheels turn the motor.", code: "await motor.run_for_degrees(port.B, 360, 360)\nawait runloop.sleep_ms(800)\nawait motor.run_for_degrees(port.B, -360, 360)", from: "Wheels" },
  ],
  components: [
    { name: "Hub", group: "Stone", job: "About half of the weight. Its lights show how far the stone rolled.", tags: ["hub"] },
    { name: "Motor", group: "Stone", port: "B", job: "Measures how far the wheels have turned and how fast. Its drag is what slows the stone down.", tags: ["motor"] },
    { name: "Gears", group: "Stone", job: "12 teeth on the axle, 36 on the motor. The motor turns once for three turns of the wheels.", tags: ["smallGear", "bigGear"] },
    { name: "Wheels", group: "Stone", job: "One turn takes the stone 17.6 cm further.", steps: ["Wheels"] },
    { name: "Push bar", group: "Stone", job: "Your hand pushes here, and lets go.", steps: ["Push bar"] },
  ],
  readouts: w => [{ label: "Rolled", value: `${r1(last(w))} cm` }, { label: "Speed", value: `${r0(Math.abs(speed(w)))} cm/s` }, { label: "Pushes", value: String(rolled(w).length) }],
  programs: [
    {
      title: "How far did it roll?", goal: "After each of three pushes, the lights show how many centimetres the stone rolled.",
      desc: "The program doesn't turn the motor at all. It waits until the motor is turned, then until it stands still, and works out the distance from its angle. On screen a hand gives three pushes, a soft one, a hard one and one in between, and takes the stone back to the line each time. You can also choose a push yourself with the buttons under the picture.",
      ideas: ["function", "while", "measure"],
      uses: [{ sig: "motor.velocity(port.B)", desc: "how fast the motor turns now, in degrees a second" }, { sig: "motor.relative_position(port.B) * CM", desc: "how far it has turned, in degrees, times the distance for each degree" }, { sig: "motor.reset_relative_position(port.B, 0)", desc: "start to count from 0 again" }],
      code: `${PRE}${ROLL}
async def main():
    for push in range(3):
        cm = round(await roll())
        light_matrix.write(cm)
        print("It rolled", cm, "cm")
        await runloop.sleep_ms(2500)

runloop.run(main())
`,
      check: w => thrice(w) ?? shows(w, last(w), 1),
    },
    {
      title: "The speed curve", goal: "The line graph shows how fast the stone went, from each push until it stopped.",
      desc: "Many times a second the program puts a point on the graph: to the right the seconds, upwards the speed. Look at the lines after the peak. They all fall about equally steeply, because the drag takes away the same bit of speed each second. After the hand lets go, a stone that is twice as fast rolls for twice as long, and on average it is twice as fast. So it gets about four times as far, and it has four times as much energy. The lights in the first program count the 5 cm of the push too. So there, twice the speed gives less than four times the number: 15 and 40, for example.",
      ideas: ["graph", "list", "while"],
      uses: [{ sig: "linegraph.plot(line, x, y)", desc: "a point on the line of this colour, in the graph of the app" }, { sig: "time.ticks_diff(now, start)", desc: "how many milliseconds have gone by" }, { sig: "KG * top * top / 20", desc: "the energy in millijoules: half the mass times the speed times the speed, with cm turned into m. Weigh your stone and change KG" }],
      code: `from app import linegraph
from hub import port
import color, motor, runloop, time

CM = 3 * 17.6 / 360   # cm for each degree of the motor
KG = 0.31             # how heavy the stone is

async def curve(line):          # one push
    while motor.velocity(port.B) < 20:
        await runloop.sleep_ms(20)
    start = time.ticks_ms()
    top = 0
    while motor.velocity(port.B) > 5:
        seconds = time.ticks_diff(time.ticks_ms(), start) / 1000
        speed = motor.velocity(port.B) * CM
        linegraph.plot(line, seconds, speed)
        top = max(top, speed)
        await runloop.sleep_ms(20)
    return top

async def main():
    linegraph.clear_all()
    linegraph.show(False)
    for line in [color.GREEN, color.RED, color.ORANGE]:
        top = await curve(line)
        energy = KG * top * top / 20
        print(round(top), "cm/s,", round(energy), "millijoules")
        await runloop.sleep_ms(1500)

runloop.run(main())
`,
      check: w => {
        const lines = [...(w.hub.graph?.values() ?? [])];
        if (lines.length !== 3) return `The graph shows ${lines.length} lines, not 3.`;
        const wrong = (w.pusher?.was ?? []).findIndex((k, i) => Math.abs(Math.max(...lines[i].map(p => p[1])) - PUSHES[k].speed) > 4);
        return wrong < 0 ? undefined : `Line ${wrong + 1} doesn't go up to ${PUSHES[w.pusher!.was[wrong]].speed} cm/s.`;
      },
    },
    {
      title: "Points in the target", goal: "Three pushes, and points for how near the stone stops to the middle: 3 on red, 2 on white, 1 on blue. The lights show the sum.",
      desc: "The middle of the target is 40 cm from the line. The program works out how far off the stone is and gives points for it. Play it yourself: press Run, then choose a push with the buttons under the picture. Nobody else pushes after that, so the next two are yours as well. If you haven't chosen within about 2 seconds, somebody else begins. What is the most you can get?",
      ideas: ["if", "list", "function"],
      uses: [{ sig: "abs(cm - TARGET)", desc: "how far off the middle, too short or too far" }, { sig: "scores.append(points)", desc: "put the points at the end of the list" }, { sig: "sum(scores)", desc: "all the points together" }],
      code: `${PRE}TARGET = 40           # cm from the line to the middle
${ROLL}
async def main():
    scores = []
    for push in range(3):
        off = abs(await roll() - TARGET)
        if off <= 5:
            points = 3
        elif off <= 10:
            points = 2
        elif off <= 15:
            points = 1
        else:
            points = 0
        scores.append(points)
        light_matrix.write(sum(scores))
        print(round(off), "cm off, points:", points)
        await runloop.sleep_ms(2500)

runloop.run(main())
`,
      check: w => thrice(w) ?? shows(w, rolled(w).reduce((s, cm) => s + points(cm), 0)),
    },
    {
      title: "The motor helps", type: "Challenge", goal: "Soft or hard, after every push the stone stops in the middle of the target.",
      desc: "In curling, players sweep the ice in front of the stone to make it glide further. Here the motor helps. The stone rolls freely for the first 10 cm, and a push has to take it at least that far. Then the motor takes over and turns to the angle where the middle of the target is: it drives a slow stone on, and it holds a fast one back. At the end it lets go, so that the next push can move the wheels.",
      ideas: ["feedback", "function", "gears"],
      uses: [{ sig: "motor.run_to_relative_position(port.B, angle, 250)", desc: "turn until the counted angle is this one" }, { sig: "motor.stop(port.B, stop=motor.COAST)", desc: "let go of the motor, so that it can be turned" }, { sig: "int(TARGET / CM)", desc: "the angle of the motor for this many cm, as a whole number" }],
      code: `${PRE}TARGET = 40           # cm from the line to the middle

async def main():
    for push in range(3):
        motor.reset_relative_position(port.B, 0)
        while motor.relative_position(port.B) * CM < 10:
            await runloop.sleep_ms(20)
        # now the motor takes over
        angle = int(TARGET / CM)
        await motor.run_to_relative_position(port.B, angle, 250)
        light_matrix.show_image(light_matrix.IMAGE_HAPPY)
        await runloop.sleep_ms(1500)
        light_matrix.clear()
        motor.stop(port.B, stop=motor.COAST)

runloop.run(main())
`,
      check: w => { const k = rolled(w).findIndex(cm => Math.abs(cm - TARGET) > 2); return thrice(w) ?? (k < 0 ? undefined : `After push ${k + 1} the stone stopped ${r1(Math.abs(rolled(w)[k] - TARGET))} cm off the middle.`); },
    },
  ],
});
export default curling;
