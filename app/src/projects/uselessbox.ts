import { orient } from "../library/orient";
import { r0 } from "../library/mech/kit";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * A box that wants to be off. The hub is the box. A lever stands on a motor on its roof, and nobody drives that motor:
 * a hand turns it, and the program reads its angle. The other motor stands at the hub's left end, and its arm comes
 * over from the side and pushes the lever back.
 *
 * The lever and the arm turn in the same layer, z 6. The arm lies out to the left at its zero. At 117° its tip has
 * pushed the lever upright, to the lever's zero, and stops there.
 */
const LEVER = { x: -2, y: 7.5 }, ARM = { x: -7, y: 1.5 }, Z = 6;

const lever = (w: World) => w.hub.angles().C ?? 0;
const arm = (w: World) => w.hub.angles().A ?? 0;
/** The lever was flipped n times, is off again, and the arm is home. */
const off = (w: World, n: number) => w.leverOn.length < n ? `The lever was flipped ${w.leverOn.length} times, not ${n}.`
  : Math.abs(lever(w)) > 12 ? `The lever leans by ${r0(Math.abs(lever(w)))}°. It isn't off.`
  : Math.abs(arm(w)) > 4 ? `The arm stopped at ${r0(arm(w))}°, not at 0°.` : undefined;

const PRE = `from hub import port
import motor, runloop

def is_on():
    # upright is 0, and minus is to the left
    return motor.absolute_position(port.C) < -25

`;

export const uselessbox = robot({
  id: "uselessbox", name: "Useless box", time: "about 20 min", level: "Beginner", engine: "dynamic",
  blurb: "Its only job is to be off. Flip the lever, and an arm comes over and flips it back.",
  build: b => {
    b.step("Roof", "The hub is the box. Three beams on top of it carry the lever's motor.",
      ["Lay the hub flat, light matrix up. Turn it so that ports B, D and F face you.", "Push a black pin into each of the four holes in the corners of the hub's top.", "Press a magenta Beam 11 onto the two pins nearer to you, holes up, and another one onto the two at the back.", "Push a black pin into the top of each beam, into the fifth hole from the left.", "Press a black Beam 9 across, onto the two pins, holes up: its first hole at the back, its seventh hole at the front."],
      { check: "The black beam sticks out past the front magenta beam by two holes.", tip: "<b>A beam across two others</b> can go wherever they have holes. So the motor doesn't have to sit where the hub has its holes." });
    b.add("hub", [0, 2, 0], {}, "hub");
    for (const z of [-3, 3]) for (const x of [-5, 5]) b.pin([x, 4, z], "y");
    for (const z of [-3, 3]) b.beam(11, [-5, 4.5, z], orient([1, 0, 0], [0, 0, -1]), PLASTIC.magenta);
    for (const z of [-3, 3]) b.pin([LEVER.x + 1, 5, z], "y");
    b.beam(9, [LEVER.x + 1, 5.5, -3], orient([0, 0, 1], [1, 0, 0]), PLASTIC.black, "across");

    b.step("Lever motor", "This motor never drives anything. It is there to feel where the lever is.",
      ["Push a black pin into the top of the black beam, into its sixth and its eighth hole from the back.", "Hold a medium motor level, its rotor facing you and on the left.", "Press the two holes in its lower side, one hole right of the rotor's middle, onto the pins."],
      { check: "The rotor's face looks at you. Turn it with a finger: it turns, and stays where you leave it.", tip: "<b>A motor is a sensor too.</b> It always knows its own angle, also when a hand turns it." });
    for (const z of [2, 4]) b.pin([LEVER.x + 1, 6, z], "y");
    b.add("motorM", [LEVER.x, LEVER.y, Z - 1.5], { rot: [0, 0, Math.PI], args: { port: "C" } }, "leverMotor");

    b.step("Lever", "Upright is off. Leaning to the left is on.",
      ["Turn the rotor until the mark on it is in line with the one on the motor. That is the motor's zero.", "Push a black pin into each of two holes of the rotor, the top one and the bottom one.", "Press a black Beam 9 onto them with its first and third holes, upright.", "Push 2 black pins into the lever from the front, into the top hole and the third hole from the top.", "Press a yellow Beam 3 onto them."],
      { check: "Lean the lever to the left and let go: it stays. Then put it upright again." });
    for (const k of [-1, 1]) b.pin([LEVER.x, LEVER.y + k, Z - 0.5]);
    b.beam(9, [LEVER.x, LEVER.y - 1, Z], [0, 0, Math.PI / 2], PLASTIC.black, "lever");
    for (const k of [5, 7]) b.pin([LEVER.x, LEVER.y + k, Z + 0.5]);
    b.beam(3, [LEVER.x, LEVER.y + 5, Z + 1], [0, 0, Math.PI / 2], PLASTIC.yellow, "knob");

    b.step("Arm motor", "The second motor stands upright at the left end of the box.",
      ["At the left end of the hub, push a black pin into the top hole and one into the bottom hole of the column nearer to you.", "Hold a medium motor upright, its rotor low down and facing you.", "Its side has four holes around the rotor's middle. Press the two that are further from the rotor's face onto the pins."],
      { check: "The motor stands on the table, flat against the hub, and both rotors stick out equally far to the front." });
    for (const y of [0.5, 2.5]) b.pin([-5.5, y, 2], "x");
    b.add("motorM", [ARM.x, ARM.y, Z - 1.5], { rot: orient([0, -1, 0], [1, 0, 0]), args: { port: "A" } }, "armMotor");

    b.step("Arm", "It reaches up and over to the lever.",
      ["Turn this rotor to its zero as well: its small mark points straight down, at the table.", "Push a black pin into each of two holes of the rotor, the left one and the right one.", "Press a magenta Beam 11 onto them with its first and third holes, level, the long part pointing left.", "Push 2 black pins into the beam from the front, into the last hole and the third from the end.", "Press a yellow Beam 3 onto them. That is the hand."],
      { check: "Lean the lever to the left. Swing the arm up and over by hand: it pushes the lever upright. Then lay the arm down again.", tip: "<b>Why 117°?</b> There the lever is upright. Three degrees more, and the arm pushes it too far. On your box another number can fit better: try it." });
    for (const k of [-1, 1]) b.pin([ARM.x + k, ARM.y, Z - 0.5]);
    b.beam(11, [ARM.x + 1, ARM.y, Z], [0, 0, Math.PI], PLASTIC.magenta, "arm");
    for (const k of [7, 9]) b.pin([ARM.x - k, ARM.y, Z + 0.5]);
    b.beam(3, [ARM.x - 7, ARM.y, Z + 1], [0, 0, Math.PI], PLASTIC.yellow, "hand");
  },
  camera: { pos: [-6, 16, 40], target: [-5, 6, 2] },
  done: "Every part is in. Flip the lever and push it back with the arm, by hand. Leave the lever upright and the arm lying on the left, then run the first program and flip the lever again.",
  lever: { port: "C", label: "Flip the lever", on: -45, visitors: [0.8, 1.2, 1.2, 1.2, 1.2, 1.2] },
  controls: [{ port: "C", label: "Lever, motor C", min: -45, max: 0, from: "Lever" }, { port: "A", label: "Arm, motor A", min: 0, max: 115 /* further round it has to push the lever */, from: "Arm" }],
  demos: [{ from: "Arm", caption: "The arm goes up and over to 117°, and back to 0°.", code: "await motor.run_to_absolute_position(port.A, 117, 300)\nawait motor.run_to_absolute_position(port.A, 0, 300)" }],
  components: [
    { name: "Hub", group: "Box", job: "The box itself, with the computer and battery inside. It is heavy, so nothing tips over when the arm swings.", tags: ["hub"] },
    { name: "Lever motor", group: "Lever", port: "C", job: "Used as a sensor. The program reads its angle and never turns it." },
    { name: "Lever", group: "Lever", job: "Upright is off, leaning to the left is on. The motor's own friction holds it.", steps: ["Lever"] },
    { name: "Arm motor", group: "Arm", port: "A", job: "Swings the arm: 0° lies on the left, 117° is over at the lever." },
    { name: "Arm", group: "Arm", job: "Reaches 9 holes from its axis, with a yellow hand at the end.", steps: ["Arm"] },
  ],
  readouts: (w: World) => [{ label: "Lever", value: lever(w) < -22.5 ? "on" : "off" }, { label: "Times flipped", value: String(w.leverOn.length) }],
  programs: [
    {
      title: "Off again", goal: "Somebody flips the lever three times. Each time the arm pushes it back and goes home.", desc: "The program waits until the lever's motor says it has been turned. Then the arm goes to 117° and back to 0°. Press Flip the lever to do it yourself, three times in all.",
      ideas: ["function", "sensor", "waiting"],
      uses: [{ sig: "motor.absolute_position(port)", desc: "the motor's angle, counted from its zero, also when a hand has turned it" }, { sig: "runloop.until(function)", desc: "wait until the function says True" }],
      code: `${PRE}async def main():
    for time in range(3):
        await runloop.until(is_on)
        await motor.run_to_absolute_position(port.A, 117, 400)
        await motor.run_to_absolute_position(port.A, 0, 400)

runloop.run(main())
`,
      check: w => off(w, 3),
    },
    {
      title: "Losing patience", goal: "Five flips. The box is slow at first, then quick, and in the end it grumbles.", desc: "The box counts how often you have teased it. The first time it waits a moment. After that, the higher the number, the faster it moves. From the fourth time on it shakes its arm at you before it goes home.",
      ideas: ["variable", "if", "counting"],
      uses: [{ sig: "teased += 1", desc: "one more than before" }, { sig: "sound.beep(freq, ms)", desc: "a note: a low number sounds grumpy" }],
      code: `from hub import port, sound
import motor, runloop

def is_on():
    return motor.absolute_position(port.C) < -25

async def shake():
    for time in range(2):
        await sound.beep(150, 150)
        await motor.run_to_absolute_position(port.A, 80, 600)
        await motor.run_to_absolute_position(port.A, 60, 600)

async def main():
    teased = 0
    while teased < 5:
        await runloop.until(is_on)
        teased += 1
        speed = 200 * teased
        if teased == 1:
            await runloop.sleep_ms(1500)
        await motor.run_to_absolute_position(port.A, 117, speed)
        if teased > 3:
            await shake()
        await motor.run_to_absolute_position(port.A, 0, speed)

runloop.run(main())
`,
      check: w => off(w, 5),
    },
    {
      title: "Lying in wait", type: "Challenge", goal: "From the third flip on, the lever is never on for longer than half a second.", desc: "After two flips the box has learned what you are up to. The arm no longer goes home, until the last flip. It waits next to the lever, where it has only a short way to go.",
      ideas: ["list", "for"],
      uses: [{ sig: "for wait_at in [0, 85, 85, 85, 0]:", desc: "do this once for each number in the list" }],
      code: `${PRE}async def main():
    # where the arm waits after each flip
    for wait_at in [0, 85, 85, 85, 0]:
        await runloop.until(is_on)
        await motor.run_to_absolute_position(port.A, 117, 1000)
        await motor.run_to_absolute_position(port.A, wait_at, 300)

runloop.run(main())
`,
      check: w => { const slow = w.leverOn.slice(2).find(s => s > 0.5); return off(w, 5) ?? (slow ? `The lever was on for ${slow.toFixed(1)} s.` : undefined); },
    },
    {
      title: "Your own mood", type: "Sandbox", goal: "No goal. Make the box shy, sleepy or cross: change how long it waits, how fast it moves and what it does before it goes home.", desc: "Here chance decides how long the box waits. The program ends after six flips. Change the 6 if you want more.",
      ideas: ["anything", "random"], uses: [{ sig: "random.randint(0, 2000)", desc: "a whole number between these two, a different one each time" }],
      code: `from hub import port
import motor, random, runloop

def is_on():
    return motor.absolute_position(port.C) < -25

async def main():
    for time in range(6):
        await runloop.until(is_on)
        await runloop.sleep_ms(random.randint(0, 2000))
        await motor.run_to_absolute_position(port.A, 117, 500)
        await motor.run_to_absolute_position(port.A, 0, 300)

runloop.run(main())
`,
    },
  ],
});
export default uselessbox;
