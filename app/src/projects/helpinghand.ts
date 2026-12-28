import { turn, type Model } from "../library/build";
import { r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import { HIGH, needs, type Stay } from "../sim/hold";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * A hand on two equal links, so that it stays upright while the arm goes up and down. Below, a force sensor lies in it with its
 * button to the left, and above, a medium motor turns a finger that closes against the button.
 *
 * From back to front: the hub, the large motor (z −3 to 0), the links (1 to 2), the frame of the hand with the sensor and the
 * finger's motor (2 to 3, both a little thicker), the finger (5 to 6). Its two rubber wheels sit on an axle that reaches back, to z 1 to 4.
 *
 * The hand with a bottle of 100 g pulls with about 11 N·cm at the large motor, which holds 18. The medium motor holds 8, and
 * the wheels are 8 holes from it: that makes about 1.5 N on the button.
 */
const E = 9.5, L = 8, HAND = 2.5, FRONT = 5.5, REACH = 8;
const XC = -L - 3, YC = E + 1, ROTOR = XC - 12, YR = YC + 3, CELL = XC - 7, YS = YC - 3, TIP = YR - REACH;
/** Here the finger, hanging straight down, touches the table. The programs stop a little higher, and as far above the middle. */
const LIES = -29, LOW = -25, HIGHEST = 25, OPEN = 60;
/** The side of a thing next to the sensor stands here, so that the hand comes down beside it. */
const PLACE = -21.65;
/** `y`: all of its height, with a cap but without a straw. Nothing may be higher than 8 holes: when the hand is down, the finger's motor lies right above. */
const THINGS = [
  { tag: "bottle", name: "Bottle", color: "#3f8fc4", width: 4.6, y: 8, tall: 5.3, grams: 100, stiff: 4, breaks: 10 },
  { tag: "cup", name: "Paper cup", color: "#f08c2e", width: 5.6, y: 8, tall: 8, grams: 10, stiff: 2, breaks: 0.5 },
  { tag: "carton", name: "Juice carton", color: "#6ab04a", width: 3.6, y: 6.4, tall: 6.4, grams: 60, stiff: 3, breaks: 1.1 },
];

const the = (s: Stay) => `the ${THINGS[s.who].name.toLowerCase()}`, The = (s: Stay) => `The ${THINGS[s.who].name.toLowerCase()}`;
const N = (n: number) => `${n.toFixed(1)} newtons`;
/** Rounded away from the limit that a number is compared with. */
const under = (n: number) => N(Math.floor(n * 10 + 1e-6) / 10);
/** How much further the finger closes until a program that looks once in a picture stops it, in newtons: 10 degrees a second, 8 holes from the motor, on the bottle. */
const late = (w: World) => 10 * (Math.PI / 180) * REACH * THINGS[0].stiff * w.coarse;
/** The things that the finger has touched, each with its last squeeze. */
const gripped = (w: World) => (w.things?.stays ?? []).filter(s => s.tries.length);
const NOTHING = (w: World) => (w.things?.stays.length ? "The finger hasn't closed on anything. Lower the open hand first, then close the finger." : "Nothing stands on the table. Somebody puts a thing there when the hand is up and the finger is open: raise the arm, then turn motor C to 60.");
/** What went wrong with this thing. Undefined: it was picked up, held for so many seconds and put down again, and it is whole. */
const wrong = (w: World, s: Stay, seconds: number): string | undefined => {
  const t = THINGS[s.who], last = s.tries.at(-1)!, most = Math.max(...s.tries.map(x => x.most)), now = w.things!, still = now.thing?.name === t.name && s === now.stays.at(-1);
  if (s.crushed) return `${The(s)} is squashed. It gives way at ${N(t.breaks)}, and the finger pressed ${most - t.breaks < 0.06 ? "harder than that" : `with ${N(most)}`}.`;
  if (last.fell > 12) return `The finger opened while ${the(s)} was in the air, and it fell. Lower the arm first.`;
  if (last.high < 3) return last.slid > 3 ? `${The(s)} slipped and stayed on the table. The finger pressed with only ${under(last.most)}: that is too little for something this heavy.` : `The finger held ${the(s)}, but the arm didn't lift it.`;
  if (last.high < HIGH) return `${The(s)} came up by only ${r0(last.high)} mm. Lift it higher, to at least ${HIGH} mm.`;
  if (last.held < seconds * 0.95) return `The hand held ${the(s)} up for only ${last.held.toFixed(1)} seconds. Hold it for ${seconds === 1 ? "a second" : `${seconds} seconds`}.`;
  if (still && now.mm > 0) return `${The(s)} is still up in the air. Put it down again before the program ends.`;
  if (still && now.newtons > 0) return `${The(s)} is back on the table, but the finger still holds it. Open the finger at the end.`;
  return undefined;
};

const HEAD = `UP = 25
DOWN = -25
OPEN = 60      # degrees of the finger`;
const CLOSE = `async def close(grip):
    motor.run(port.C, -10)
    for i in range(500):       # it gives up after a while
        if force_sensor.force(port.E) >= grip:
            break
        await runloop.sleep_ms(10)
    motor.run(port.C, 0)`;
const MOVES = `async def arm(angle):
    await motor.run_to_absolute_position(port.A, angle, 80)

async def finger(angle):
    await motor.run_to_absolute_position(port.C, angle, 100)`;
const GRIP_FOR = `def grip_for(angle):
    if angle > 40:
        return 2       # wide: the paper cup
    if angle > 31:
        return 12      # the bottle
    return 7           # narrow: the juice carton`;

export const helpinghand = robot({
  id: "helpinghand", name: "Helping hand", time: "about 35 min", level: "Beginner+",
  blurb: "A hand that picks things up from the table. It feels how hard it grips: a bottle must not slip, and a paper cup must not get squashed.",
  build: b => {
    b.step("Plate", "Everything stands on this plate. Build with the robot in front of you: front, back, left and right are always as you see them from there.",
      ["Lay the base plate 11×19 down, a long side towards you.",
        "Push the long end of a blue long pin through an end hole of a yellow Beam 3, up to its ring. On the side where the long end comes out, push a black pin into the hole at the other end of the beam, as far as it goes. Make two of these.",
        "Count the rows of the plate from the front: the row along the edge, with a hole only at every second place, is the first. Count the holes in a row from the right.",
        "Hold each beam with its black pin towards you and press it into the plate from above: the long pin into the 4th row, the black pin into the 2nd row. One beam goes into the 2nd holes, the other one into the 6th."],
      { check: "Two short pin ends look up. The two yellow beams point towards you, with three holes free between them, and don't turn." });
    b.plate(-5, -3.5);
    for (const x of [-2, 2]) b.add("longPin", [x, 1.5, -1.5], { rot: [Math.PI / 2, 0, 0] }).add("beam", [x, 1.5, -1.5], { rot: orient([0, 0, 1], [1, 0, 0]), args: { n: 3, color: PLASTIC.yellow } }).pin([x, 1, 0.5], "y");

    b.step("Hub and lifting motor", "The large motor lifts the arm. Join it to the hub first, then press both onto the plate together.",
      ["Lay the hub down with its lights up and its USB socket to the right. Push two grey corners with 4 pins into its left end and two into its right end, one at each column of holes, its pins in the lowest and the highest hole. Their other pins point down.",
        "Turn the rotor of the large motor until the mark on it is in line with the one on the motor. That is the motor's zero.",
        "Hold the motor upright, its rotor at the top and facing you. Push a black pin into the single hole near the foot of its back.",
        "Hold the motor in front of the hub and press this pin into the hub: near the right end of its front side there are 3 holes one above the other, and it goes into the middle one.",
        "Hold the hub and the motor together over the plate, and lead the motor's cable out to the front, between the two yellow beams.",
        "Press them straight down. The motor goes onto the two long pins, and the two corners at the back stand in the row along the back edge of the plate.",
        "Lead the cable round the right side of the motor to the back of the hub."],
      { check: "Push the motor to and fro at the top. It stands firm. The back of the hub sticks out one hole over the plate, and to the left of the motor the front of the plate is free." });
    b.add("hub", [-4, 3, -6.5], {}, "hub");
    for (const z of [-8.5, -4.5]) { b.add("cornerPins", [-10, 1.5, z], { rot: [0, Math.PI / 2, 0] }); b.add("cornerPins", [2, 1.5, z], { rot: [0, -Math.PI / 2, 0] }); }
    b.pin([0, 2.5, -3]);
    b.add("motorL", [0, E, 0], { rot: orient([0, 1, 0], [-1, 0, 0]), args: { port: "A" } }, "lifter").cable("A", [[0, 1.5, 1.6], [3.4, 1.5, 1.6], [3.6, 1.7, -2]], true);

    b.step("Two links", "The arm is made of two links, one above the other. The motor turns the upper one, and the lower one follows.",
      ["Check that the two marks on the motor are still in line.",
        "Push a black pin into the hole on the left and the one on the right of the middle of the rotor.",
        "Hold a magenta Beam 11 level in front of the motor, so that most of it points to the left. Press its 2nd and its 4th hole from the right onto the two pins.",
        "Below the rotor, the front of the motor has two pairs of holes, one pair above the other. Push a black pin into the lower hole on the left. Press the lowest hole of a yellow Beam 3 onto it, and stand the beam upright.",
        "Push the long end of a tan smooth long pin through the highest hole of this beam and on into the motor, up to its ring. It sticks out by one hole in front.",
        "Hang an end hole of a black Beam 9 on this pin. Let it point to the left too."],
      { check: "The black beam swings freely. The magenta one turns with the rotor." });
    for (const x of [-1, 1]) b.pin([x, E, 1]);
    b.beam(11, [2, E, 1.5], turn(Math.PI), PLASTIC.magenta, "upper");
    b.pin([-2, E - 6, 0]).beam(3, [-2, E - 6, 0.5], turn(Math.PI / 2), PLASTIC.yellow).add("smoothLongPin", [-2, E - 4, 0.5]);
    b.beam(9, [-2, E - 4, 1.5], turn(Math.PI), PLASTIC.black, "lower");

    b.step("Palm", "A magenta frame joins the ends of both links. The two links and the frame always make a parallelogram, so the frame stays upright at every height.",
      ["Push a light grey smooth pin into the last hole of each link, from the front.",
        "Hold a magenta frame 7×11 in front of them, its long sides upright. Count only the holes that you can look through from the front, with the ones in the corners.",
        "Press the 3rd hole from below of its right side onto the upper pin, and the 2nd hole from the right of its bottom side onto the lower one."],
      { check: "Move the frame up and down by hand. It never tilts.", tip: "<b>A parallelogram</b> has two pairs of equal sides, and opposite sides stay parallel while it folds. From turning point to turning point, both links are 8 holes long. The motor and the frame are the other pair, and the motor stands upright." });
    b.add("smoothPin", [-L, E, 2]).add("smoothPin", [-L - 2, E - 4, 2]);
    b.add("frame", [XC, YC, HAND], { rot: orient([0, 1, 0], [-1, 0, 0]), args: { l: 11, w: 7 } }, "palm");

    // their cables come out in the middle of their back ends, so these stay one hole away from the frame
    const spacer = (y: number) => b.add("longPin", [XC - 4, y, HAND], { rot: [0, Math.PI / 2, 0] }).add("beam", [XC - 4, y, HAND], { rot: [0, Math.PI / 2, 0], args: { n: 1, color: PLASTIC.black } });
    b.step("Force sensor", "Its button is one side of the grip, and it feels how hard the hand holds something.",
      ["Push the long end of a blue long pin through a black Beam 1, up to its ring. Make two of them.",
        "Look at the left side of the frame, from the left. It has 5 holes. Push the two pins into the two lowest ones, up to the Beam 1s.",
        "The back of the force sensor, opposite its button, has two holes. Press them onto the pins, so that the button points to the left. Its cable comes out between the two Beam 1s, in the gap next to the frame."],
      { check: "Press the button with a finger. It moves, and the sensor stays where it is." });
    for (const y of [-1, 1]) spacer(YS + y);
    b.add("force", [CELL, YS, HAND], { rot: orient([-1, 0, 0], [0, 0, 1]), args: { port: "E" } }, "feel");

    b.step("Finger motor", "A medium motor above the sensor will close and open the finger.",
      ["Turn the rotor of the medium motor until its two marks are in line.",
        "Put a black Beam 1 on each of two more long pins, as before, and push them into the two highest holes in the left side of the frame.",
        "Press the two holes in the back end of the motor onto them. The rotor faces you, and the cable comes out in the gap next to the frame.",
        "Lead both cables behind the arm to the back of the hub. Leave them loose, so that the arm can go up and down."],
      { check: "The motor lies level above the sensor. Its rotor is a little further left than the button." });
    for (const y of [-1, 1]) spacer(YR + y);
    b.add("motorM", [ROTOR, YR, HAND + 1.5], { rot: orient([-1, 0, 0], [0, -1, 0]), args: { port: "C" } }, "closer");
    for (const [port, y] of [["C", YR], ["E", YS]] as const) b.cable(port, [[XC - 4, y, 1.2], [XC - 2, y, 0.3]], true);

    b.step("Finger", "A long finger with two rubber wheels at its tip. They reach back until they are in front of the button.",
      ["Lay a magenta Beam 11 on the table. Push a black pin into its 9th hole and one into its last one.",
        "Press a yellow Beam 3 onto these two pins.",
        "Push a bush onto one end of a yellow axle 7. Push the axle through the middle hole of the yellow beam and on through the magenta one, up to the bush.",
        "Slide these onto its long end: a bush, a small 24 mm wheel, a bush, and another small wheel. Now the axle ends where the last wheel ends.",
        "Push a black pin into the highest and the lowest of the 4 round holes in the medium motor's rotor.",
        "Let the finger hang down in front of the motor, its wheels at the bottom and pointing away from you. Press its 1st and its 3rd hole from above onto the pins."],
      { check: "Turn the finger to the left and back by hand. The wheels stop against the sensor, right below its button.", tip: "<b>Rubber</b> grips better than smooth plastic. That is why the finger touches things with its tyres." });
    for (const y of [-1, 1]) b.pin([ROTOR, YR + y, FRONT - 0.5]);
    b.beam(11, [ROTOR, YR + 1, FRONT], turn(-Math.PI / 2), PLASTIC.magenta, "finger");
    for (const k of [-1, 1]) b.pin([ROTOR, TIP + k, FRONT + 0.5]);
    b.beam(3, [ROTOR, TIP + 1, FRONT + 1], turn(-Math.PI / 2), PLASTIC.yellow);
    b.axle(7, [ROTOR, TIP, 4.5]);
    for (const z of [7.5, 4.5, 2.5]) b.bush([ROTOR, TIP, z]);
    for (const z of [3.5, 1.5]) b.add("wheel", [ROTOR, TIP, z], { args: { d: 24, w: 7 } }, z > 2 ? "tip" : "tip2");
    for (const t of THINGS) b.add("block", [PLACE - t.width / 2, t.y / 2, HAND], { args: { x: t.width, y: t.y, z: t.width, color: t.color, shape: t.tag }, prop: true }, t.tag);
  },
  free: ["tip", "tip2"],
  hold: { port: "E", tip: "tip", radius: 1.5, finger: "C", shut: -5, arm: "A", table: [LIES, 75], ask: "On the table", list: THINGS.map(({ y: _, ...t }) => t) },
  camera: { pos: [-24, 19, 46], target: [-11.5, 7, -1] },
  done: "Every part is in. Lift the frame by hand, open the finger and put something light between the wheels and the button, up to 5 cm wide. Then run a program, and choose under the picture what stands on the table.",
  controls: [{ port: "A", label: "Arm, motor A", min: LOW, max: HIGHEST, from: "Two links" }, { port: "C", label: "Finger, motor C", min: 0, max: OPEN, from: "Finger" }],
  demos: [{ caption: "The hand goes up and down and stays upright. The finger opens and closes.", code: "await motor.run_to_absolute_position(port.A, 25, 60)\n    await motor.run_to_absolute_position(port.C, 60, 100)\n    await motor.run_to_absolute_position(port.C, 0, 60)\n    await motor.run_to_absolute_position(port.A, -25, 60)", from: "Finger" }],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. It is heavy, and it keeps the robot from tipping over.", tags: ["hub"] },
    { name: "Lifting motor", group: "Arm", port: "A", job: "Turns the upper link. At 0 the arm is level.", tags: ["lifter"] },
    { name: "Links", group: "Arm", job: "From turning point to turning point both are 8 holes long. That keeps the hand upright.", tags: ["upper", "lower"] },
    { name: "Palm", group: "Hand", job: "The frame that carries the sensor and the finger.", tags: ["palm"] },
    { name: "Force sensor", group: "Hand", port: "E", job: "One side of the grip. It feels how hard the hand holds something, in tenths of a newton.", tags: ["feel"] },
    { name: "Finger motor", group: "Hand", port: "C", job: "Closes and opens the finger. At 0 the finger hangs straight down.", tags: ["closer"] },
    { name: "Finger", group: "Hand", job: "The other side of the grip, with two rubber wheels.", tags: ["finger", "tip", "tip2"] },
  ],
  readouts: (w: World, _m: Model) => [{ label: "Grip", value: `${(w.things?.newtons ?? 0).toFixed(1)} N` }, { label: "Lifted", value: `${r0(w.things?.mm ?? 0)} mm` }, { label: "Finger", value: `${r0(w.hub.angles().C ?? 0)}°` }],
  programs: [
    {
      title: "Pick it up", goal: "The hand picks the bottle up, holds it for two seconds and puts it down again.",
      desc: "Between two fingers, a thing hangs on friction alone. The harder you press, the more weight the friction holds. This hand presses with GRIP, in tenths of a newton. Make it 5, and the bottle slips. Then put GRIP back to 12 and choose the paper cup under the picture: what happens to it? The finger's motor can press with about 1.5 newtons, not more.",
      ideas: ["sensor", "variable", "function"],
      uses: [{ sig: "force_sensor.force(port.E)", desc: "how hard the thing presses on the button, in tenths of a newton" }, { sig: "motor.run(port.C, 0)", desc: "a speed of 0: the motor stays there and goes on pressing" }, { sig: "await close(GRIP)", desc: "our own function: closes the finger until the sensor feels that much" }],
      code: `from hub import port
import force_sensor, motor, runloop

GRIP = 12      # tenths of a newton
${HEAD}

${CLOSE}

async def main():
    await motor.run_to_absolute_position(port.A, UP, 50)
    await motor.run_to_absolute_position(port.C, OPEN, 100)
    await runloop.sleep_ms(500)    # somebody puts it on the table
    await motor.run_to_absolute_position(port.A, DOWN, 50)
    await close(GRIP)
    await motor.run_to_absolute_position(port.A, UP, 50)
    await runloop.sleep_ms(2000)
    await motor.run_to_absolute_position(port.A, DOWN, 50)
    await motor.run_to_absolute_position(port.C, OPEN, 100)
    await motor.run_to_absolute_position(port.A, UP, 50)

runloop.run(main())
`,
      check: w => { const s = gripped(w).at(-1); return s ? wrong(w, s, 2) : NOTHING(w); },
    },
    {
      title: "Firmer until it holds", goal: "The hand finds out by itself how firmly it has to hold the bottle: it starts too gently, and grips a little harder each time.",
      desc: "You don't know how heavy a thing is before you lift it. So the hand tries. When it is up, the sensor tells whether there is still something between the finger and the button. If not, the thing has slipped out, and the hand tries again with 3 tenths of a newton more. Try the other two things as well.",
      ideas: ["sensor", "while", "variable"],
      uses: [{ sig: "holds = force > 0", desc: "True when something still presses on the button" }, { sig: "while not holds and grip < 16", desc: "tries again until it holds, but no harder than the motor can press" }],
      code: `from hub import light_matrix, port
import force_sensor, motor, runloop

${HEAD}

${CLOSE}

${MOVES}

async def main():
    await arm(UP)
    await finger(OPEN)
    await runloop.sleep_ms(500)
    grip = 2
    holds = False
    while not holds and grip < 16:
        await arm(DOWN)
        await close(grip)
        await arm(UP)
        await runloop.sleep_ms(200)
        force = force_sensor.force(port.E)
        holds = force > 0
        if not holds:
            await finger(OPEN)
            grip = grip + 3
    if holds:
        light_matrix.write(str(force))
        print("It holds with", force)
        await runloop.sleep_ms(1500)
        await arm(DOWN)
        await finger(OPEN)
        await arm(UP)

runloop.run(main())
`,
      check: w => {
        const s = gripped(w).at(-1); if (!s) return NOTHING(w);
        const bad = wrong(w, s, 1); if (bad) return bad;
        const need = needs(THINGS[s.who].grams), first = s.tries[0], last = s.tries.at(-1)!;
        if (last.most > need + 0.35 + late(w)) return `The hand held ${the(s)} with ${N(last.most)}, and ${N(Math.ceil(need * 10) / 10)} would do. Get firmer in smaller steps, or close the finger more slowly.`;
        return need > 0.3 && first.high >= 3 ? `${The(s)} didn't slip at the first try, when the finger pressed with ${N(first.most)}. Start with a gentler grip or close the finger more slowly, so that the hand has something to find out.` : undefined;
      },
    },
    {
      title: "The right grip for each", goal: "One after the other, the bottle, the paper cup and the juice carton are picked up, held for a second and put down. Nothing slips and nothing is squashed.",
      desc: "No single grip is right for all three: what holds the bottle squashes the cup. But the hand can tell them apart. It touches a thing gently and reads how far the finger has closed. A wide thing stops it early, a narrow one late. Then it grips as firmly as this thing needs. Somebody puts the next thing on the table while the hand is up.",
      ideas: ["sensor", "if / else", "function"],
      uses: [{ sig: "motor.absolute_position(port.C)", desc: "the finger's angle: the narrower the thing, the smaller it is" }, { sig: "grip_for(angle)", desc: "our own function: gives back the grip for a thing that stops the finger at this angle" }],
      code: `from hub import port
import force_sensor, motor, runloop

${HEAD}

${CLOSE}

${MOVES}

${GRIP_FOR}

async def main():
    await arm(UP)
    await finger(OPEN)
    for n in range(3):
        await runloop.sleep_ms(800)    # the next thing comes
        await arm(DOWN)
        await close(2)
        angle = motor.absolute_position(port.C)
        print("The finger stopped at", angle)
        await close(grip_for(angle))
        await arm(UP)
        await runloop.sleep_ms(1000)
        await arm(DOWN)
        await finger(OPEN)
        await arm(UP)

runloop.run(main())
`,
      check: w => {
        const all = gripped(w); if (!all.length) return NOTHING(w);
        for (const s of all) { const bad = wrong(w, s, 1); if (bad) return bad; }
        for (const s of all) if (s.tries.slice(0, -1).some(x => x.slid > 3 || x.fell > 12)) return `${The(s)} slipped before the hand held it. Look at grip_for: it has to be right at the first try.`;
        const left = THINGS.filter((_, k) => !all.some(s => s.who === k)).map(t => `the ${t.name.toLowerCase()}`);
        if (!left.length) return undefined;
        return w.things!.wants !== null ? `Still missing: ${left.join(" and ")}. Press In turn under the picture, so that all three come.` : `Still missing: ${left.join(" and ")}. ${all.length + left.length > THINGS.length ? "Another one came twice. Run the program again and leave the buttons on In turn." : "The next thing comes while the hand is up and the finger is open: turn motor C to 60 and wait there a moment."}`;
      },
    },
    {
      title: "A hand for your job", type: "Sandbox", goal: "No goal. Choose one job and one person, and change the hand until it fits.",
      desc: "An artificial hand doesn't have to do everything. A good one does one job well for one person. Here it lifts a drink, holds it for a while and puts it back, again and again, and the hub counts. How high is right for you, and how long? Would you like it slower, or a different beep?",
      ideas: ["variable", "function", "counting"],
      uses: [{ sig: "sound.beep(440, 200)", desc: "a short beep: now it goes down" }],
      code: `from hub import light_matrix, port, sound
import force_sensor, motor, runloop

HEIGHT = 15    # degrees of the arm
SECONDS = 3
${HEAD}

${CLOSE}

${MOVES}

${GRIP_FOR}

async def main():
    count = 0
    await arm(UP)
    await finger(OPEN)
    while True:
        await runloop.sleep_ms(800)
        await arm(DOWN)
        await close(2)
        await close(grip_for(motor.absolute_position(port.C)))
        await arm(HEIGHT)
        count = count + 1
        light_matrix.write(str(count))
        await runloop.sleep_ms(1000 * SECONDS)
        sound.beep(440, 200)
        await arm(DOWN)
        await finger(OPEN)
        await arm(UP)

runloop.run(main())
`,
    },
  ],
});
export default helpinghand;
