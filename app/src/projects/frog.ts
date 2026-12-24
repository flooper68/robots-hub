import type { Model } from "../library/build";
import { r0, turnOf } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * The hub stands on its end as the frog's body, on a base plate. A medium motor hangs beside it on two beams, rotor up.
 * Its axle turns the upper jaw, and a gear on it turns another below, with the lower jaw: so one motor opens both. The
 * gears have 20 and 28 teeth, so the lower jaw opens by 5 degrees for every 7 of the upper one.
 *
 * The colour sensor sits on the motor's side, between the jaws, and looks out of the mouth. A fly is held in front of
 * it, behind the plane of the jaws, so they close past it.
 *
 * Layers from the front of the hub (z 2) on: 2.5 the gears, 3.5 the bracket and the upper jaw, 4.5 the lower jaw,
 * 5.5 the cheek, which keeps the two axles 3 holes apart. Then the eye.
 */
const HUB_Y = 6.5, X = 6, TOP = HUB_Y + 5, LOW = TOP - 3, OPEN = -35;
const UP = orient([0, 1, 0], [0, 0, 1]);

const mouth = (w: World) => w.hub.angles().E ?? 0;
const shut = (w: World) => (Math.abs(mouth(w)) > 3 ? `The motor stopped at ${r0(mouth(w))}°, not at 0°. The mouth isn't shut.` : undefined);
const shows = (w: World, want: string) => (w.hub.matrix !== want ? `The hub's lights don't show ${want} at the end.` : undefined);

const MOVE = (move: string) => `from hub import port, light_matrix
import color, color_sensor, motor, runloop

OPEN = ${OPEN}
SHUT = 0

def fly():
    return color_sensor.color(port.A)      # -1 means no fly

def fly_there():
    return fly() != -1

def fly_gone():
    return fly() == -1

${move}`;

export const frog = robot({
  id: "frog", name: "Hungry frog", time: "about 35 min", level: "Beginner",
  blurb: "Its mouth snaps shut when a fly comes near. It eats the green ones and lets the red ones go.",
  build: b => {
    b.step("Body", "The hub is the frog's body. It sits upright on a wide foot.",
      ["Lay the base plate 11×19 on the table, a long side towards you.", "Count the rows of holes from the back: the row along the edge is the first. Push a black pin into the third row, into the fifth hole from the left. Push another one into the ninth hole of that row.", "Do the same in the fifth row from the back.", "Hold the hub upright, its lights facing you and the end with the USB socket at the top. Its lower end has six holes. Press the four in the corners onto the pins."],
      { check: "The hub stands straight and doesn't rock." });
    b.plate(3, 1.5);
    for (const z of [-1.5, 0.5]) for (const x of [-2, 2]) b.pin([x, 1, z], "y");
    b.add("hub", [0, HUB_Y, 0], { rot: UP }, "hub");

    b.step("Motor", "The motor hangs beside the hub, its rotor at the top.",
      ["The right side of the hub has a row of three holes near the top and another near the bottom, each running from front to back. Push a black pin into the front and the back hole of each row.", "Hold a magenta Beam 11 upright. Press its lowest hole and its ninth hole from the bottom onto the two front pins. Press another one onto the two back pins in the same way.", "Push a black pin into the top hole of each beam, from the right. Push another one into the third hole from the bottom of each.", "Hold a medium motor upright, the rotor at the top and facing you, the cable at the bottom.", "Press its left side onto the four pins: with the two highest holes and the two lowest.", "Lead the cable round the back of the hub to port E, the lowest one on the left side."],
      { check: "The rotor's face is level with the front of the hub." });
    for (const z of [0.5, -1.5]) {
      for (const y of [HUB_Y + 4, HUB_Y - 4]) b.pin([3.5, y, z], "x");
      b.beam(11, [4, HUB_Y - 4, z], UP, PLASTIC.magenta);
    }
    for (const y of [TOP + 1, TOP - 7]) for (const z of [-1.5, 0.5]) b.pin([4.5, y, z], "x");
    b.add("motorM", [X, TOP, 1], { rot: orient([0, 1, 0], [-1, 0, 0]), args: { port: "E" } }, "motor");
    b.cable("E", [[5, 3, -3], [0, 3, -3.6], [-5.5, 3, -2]]);

    b.step("Throat", "A colour sensor looks out of the mouth.",
      ["The right side of the motor has the same holes as the left one. Push a black pin into both holes of the top row, and the short end of a long pin into both holes of the second row.", "Hold a yellow Beam 3 upright. Press its top hole onto a black pin and its lowest hole onto the long pin below it. Do the same with another one on the other two pins. There is a gap between the two beams.", "Hold a colour sensor with its eye to the right. Its cable comes out at the back: lead it down through the gap. Press the two holes in the sensor's back onto the pins.", "Lead the cable round the back of the hub to port A, the highest one on the left side."],
      { check: "The sensor's eye looks to the right, away from the hub. The flies will come about 1 cm in front of it, a finger's width." });
    for (const z of [-1.5, 0.5]) b.add("longPin", [8, TOP - 1, z], { rot: [0, Math.PI / 2, 0] }).beam(3, [8, TOP - 1, z], UP, PLASTIC.yellow).pin([7.5, TOP + 1, z], "x");
    b.add("colour", [9, TOP - 1, -0.5], { args: { port: "A" } }, "sensor");
    b.cable("A", [[8, 8.4, -0.5], [7.6, 8, -3], [0, 9.6, -3.6], [-5.5, 9.6, -2]]);

    b.step("Gears", "Two gears that touch turn opposite ways, so one motor can open two jaws.",
      ["The front of the hub has a hole in each corner. Push a black pin into the two on the right. Press a magenta Beam 11 onto them, upright, with its end holes.", "Push a black pin into the sixth and the eighth hole of this beam from the bottom.", "Take an azure L-beam 3×5. Its long arm has five holes. Push an axle 5 from the front through the fourth of them; the corner hole is the first. Slide a gear with 28 teeth onto its back end, until the two are level.", "Hold the L-beam with its corner at the top left, its long arm to the right and its short arm down. Press the corner and the end of the short arm onto the two pins.", "Turn the rotor until the mark on it is in line with the one on the motor, at the top. That is the motor's zero.", "Turn the big gear until the cross at the front end of its axle stands almost upright, turned clockwise by half a tooth.", "Slide a gear with 20 teeth onto an axle 7, until the length of two holes sticks out behind it. Push that end into the rotor, until the gear touches the motor. Its teeth go between those of the big gear, and the length of four holes sticks out in front."],
      { check: "Turn the small gear a little by hand: the big one turns the other way. Then turn it back to zero.", mechanism: "claw" });
    for (const y of [HUB_Y - 5, HUB_Y + 5]) b.pin([3, y, 2]);
    b.beam(11, [3, HUB_Y - 5, 2.5], [0, 0, Math.PI / 2], PLASTIC.magenta);
    for (const y of [LOW, LOW - 2]) b.pin([3, y, 3]);
    b.add("lbeam", [3, LOW, 3.5], { rot: orient([0, -1, 0], [1, 0, 0]), args: { a: 3, b: 5, color: PLASTIC.azure } }, "bracket");
    b.add("axle", [X, LOW, 4.5], { args: { length: 5 } }).gear(28, [X, LOW, 2.5], "gearLow");
    b.add("axle", [X, TOP, 3.5], { args: { length: 7 } }).gear(20, [X, TOP, 2.5], "gearTop");

    b.step("Jaws", "Each jaw is locked onto its axle by a cross hole.",
      ["Take a yellow bent beam 7-3. The end hole of its longer part is a cross. Slide it onto the upper axle, level, pointing to the right, with the bent end down. That is the upper jaw.", "Slide a bush onto the same axle.", "Slide another yellow bent beam onto the lower axle in the same way, but with the bent end up. It points a little down, by half a tooth: the teeth of the gears don't let it stand quite level. If it points up, or much further down, take both jaws and the bush off. Pull the upper axle with its gear one hole to the front, turn the big gear by one tooth, clockwise if the jaw pointed up and anticlockwise if it pointed too far down, push the axle back and put the jaws on again."],
      { check: "The mouth is shut, and the tips of the jaws cross. Turn the upper jaw up by hand: the lower one goes down. Then shut the mouth again.", tip: "<b>A bit less.</b> The lower gear has 28 teeth and the upper one 20, so the lower jaw opens less: 5 degrees for every 7 of the upper one." });
    b.add("bent", [X, TOP, 3.5], { rot: orient([1, 0, 0], [0, -1, 0]), args: { kind: "7-3" } }, "upper");
    b.add("bush", [X, TOP, 4.5]);
    b.add("bent", [X, LOW, 4.5], { rot: orient([1, 0, 0], [0, 1, 0]), args: { kind: "7-3" } }, "lower");

    b.step("Eye", "A beam holds both axles in place and carries the eye.",
      ["The length of two holes of each axle should stick out in front of its jaw or bush. If one slid back, pull it out again.", "Hold an azure Beam 7 upright. Slide its lowest hole onto the lower axle and its fourth hole onto the upper one.", "Push a bush onto the end of each axle.", "Push the round end of a long axle-pin into the top hole of the beam, from the front. Slide a half bush onto it, and then a small wheel."],
      { check: "Open and shut the mouth by hand. Nothing rubs.", tip: "<b>Two places.</b> Each axle is now held in two places: the upper one by the rotor and the beam, the lower one by the L-beam and the beam. So it can't tilt when a jaw bites on something." });
    b.beam(7, [X, LOW, 5.5], [0, 0, Math.PI / 2], PLASTIC.azure, "cheek");
    b.add("bush", [X, TOP, 6.5]).add("bush", [X, LOW, 6.5]);
    b.add("axlePin3", [X, LOW + 6, 6.5]).add("halfBush", [X, LOW + 6, 6.27]).add("wheel", [X, LOW + 6, 7.42], { args: { d: 24, w: 14 } }, "eye");

    b.add("block", [13, TOP - 1.5, 0.7], { args: { x: 1.6, y: 1.6, z: 4.4, color: PLASTIC.red }, prop: true }, "fly");
  },
  camera: { pos: [2, 14, 46], target: [5, 8, 0] },
  free: ["eye"],
  done: "Every part is in. Cut two flies from stiff paper, one green and one red, about as big as a stamp, and tape each to a straw. Shut the mouth by hand, start the second program, and hold a fly about 1 cm in front of the sensor's eye. Keep it behind the jaws, so that they close past it. Take it away when the frog has it.",
  controls: [{ port: "E", label: "Mouth, motor E", min: OPEN, max: 0, from: "Gears" }],
  demos: [{ from: "Jaws", caption: "One motor opens both jaws. Minus is anticlockwise.", code: `await motor.run_for_degrees(port.E, ${OPEN}, 100)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.E, ${-OPEN}, 400)` }],
  cards: { tag: "fly", ask: "Hold up a fly", from: [11, 3.5, 0], list: [{ name: "Green fly", color: "#00852b", kept: true }, { name: "Red fly", color: PLASTIC.red }], visitors: [[0.9, 2.3, 0], [3.4, 4.8, 1], [6.2, 7.6, 0]] },
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. Its lights count the flies.", tags: ["hub"] },
    { name: "Colour sensor", group: "Mouth", port: "A", job: "Sees a fly in front of the mouth, and whether it is green or red.", tags: ["sensor"] },
    { name: "Motor", group: "Mouth", port: "E", job: "Turns the upper jaw. At 0° the mouth is shut." },
    { name: "Gears", group: "Mouth", job: "Pass the turn on to the lower jaw, the other way round.", tags: ["gearTop", "gearLow"] },
    { name: "Upper jaw", group: "Mouth", job: "Goes up by as much as the motor turns.", tags: ["upper"] },
    { name: "Lower jaw", group: "Mouth", job: "Goes down at the same time, a bit less far.", tags: ["lower"] },
    { name: "Eye", group: "Body", job: "A small wheel. The beam it sits on keeps both axles in place.", steps: ["Eye"] },
  ],
  readouts: (w: World, m: Model) => [{ label: "Upper jaw", value: `${r0(Math.abs(turnOf(w, m, "upper")))}°` }, { label: "Lower jaw", value: `${r0(Math.abs(turnOf(w, m, "lower")))}°` }],
  programs: [
    {
      title: "Say aah", goal: "The mouth opens and shuts three times, and ends shut.", desc: "At 0 degrees the mouth is shut. Minus turns the motor anticlockwise, so the upper jaw goes up. The gears take the lower jaw down at the same time.",
      ideas: ["for", "angle", "negative numbers"],
      uses: [{ sig: "motor.run_to_absolute_position(port, position, velocity)", desc: "turn to this angle, counted from the motor's zero" }, { sig: "runloop.sleep_ms(ms)", desc: "wait this many thousandths of a second" }],
      code: `from hub import port
import motor, runloop

OPEN = ${OPEN}
SHUT = 0

async def main():
    for n in range(3):
        await motor.run_to_absolute_position(port.E, OPEN, 150)
        await runloop.sleep_ms(500)
        await motor.run_to_absolute_position(port.E, SHUT, 600)
        await runloop.sleep_ms(500)

runloop.run(main())
`,
      check: shut,
    },
    {
      title: "Catch", goal: "The frog waits with its mouth open and catches three flies. The hub counts them.", desc: "The sensor looks out of the mouth. As soon as it sees any colour, the mouth snaps shut. It opens again when the fly is gone. After the third fly it stays shut.",
      ideas: ["function", "sensor", "counting"],
      uses: [{ sig: "color_sensor.color(port)", desc: "the number of the colour in front of the sensor, or -1 for none" }, { sig: "runloop.until(fly_there)", desc: "wait until this function says True. Write its name without brackets" }],
      code: MOVE(`async def main():
    for n in range(1, 4):
        await motor.run_to_absolute_position(port.E, OPEN, 200)
        await runloop.until(fly_there)
        await motor.run_to_absolute_position(port.E, SHUT, 800)
        light_matrix.write(str(n))
        await runloop.until(fly_gone)

runloop.run(main())
`),
      check: w => shut(w) ?? shows(w, "3"),
    },
    {
      title: "A fussy eater", type: "Challenge", goal: "Three flies come. The frog eats the two green ones and lets the red one go. At the end the hub shows 2.", desc: "The frog snaps at every fly, and then it decides. A green one counts. For any other colour the mouth opens again. Make a frog that likes only red ones, and see what the hub shows then.",
      ideas: ["if / else", "variable", "counting"],
      uses: [{ sig: "if fly() == color.GREEN:", desc: "do the next lines only when the fly is green" }, { sig: "else:", desc: "do these for every other colour" }],
      code: MOVE(`async def main():
    eaten = 0
    light_matrix.write("0")
    for n in range(3):
        await motor.run_to_absolute_position(port.E, OPEN, 200)
        await runloop.until(fly_there)
        await motor.run_to_absolute_position(port.E, SHUT, 800)
        await runloop.sleep_ms(300)
        if fly() == color.GREEN:
            eaten = eaten + 1
            light_matrix.write(str(eaten))
        else:
            await motor.run_to_absolute_position(port.E, OPEN, 800)
        await runloop.until(fly_gone)
    await motor.run_to_absolute_position(port.E, SHUT, 200)

runloop.run(main())
`),
      check: w => shut(w) ?? shows(w, "2"),
    },
    {
      title: "Your own frog", type: "Sandbox", goal: "No goal. Let the frog chew longer, change its croak, or give it other table manners.", desc: "This frog chews each fly three times and then croaks. The mouth opens only a little when it chews.",
      ideas: ["function", "for", "sound"],
      uses: [{ sig: "sound.beep(frequency, duration)", desc: "a tone: how high it is, and for how many thousandths of a second" }, { sig: "async def chew(times):", desc: "your own command, with a number you choose each time" }],
      code: MOVE(`async def chew(times):
    for bite in range(times):
        await motor.run_to_absolute_position(port.E, -10, 200)
        await motor.run_to_absolute_position(port.E, SHUT, 200)

async def main():
    for n in range(2):
        await motor.run_to_absolute_position(port.E, OPEN, 200)
        await runloop.until(fly_there)
        await motor.run_to_absolute_position(port.E, SHUT, 800)
        await chew(3)
        await sound.beep(110, 300)
        await runloop.until(fly_gone)

runloop.run(main())
`).replace("port, light_matrix", "port, sound"),
    },
  ],
});
export default frog;
