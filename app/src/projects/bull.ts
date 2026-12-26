import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { V3 } from "./types";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * A bull on a post. The motor on the plate turns it to the left and to the right, the motor on top of that one tips it.
 * The rider is built of parts too, but sits loose on the bull's back: only its weight, two legs and friction keep it
 * there. So this one needs the physics engine, and somebody who presses the button when the rider has fallen off.
 *
 * The bull looks to the right (+x). Layers from the back: z −5 … −3 the tipping motor, −1 the post, 0 the bull and the
 * middle of the rider, ±1 the bull's neck and the rider's legs, ±2 the horns.
 */
const X0 = -2, Z0 = -1, TIP_AT = 7.5, BODY = TIP_AT + 6, SEAT = BODY + 3;
const UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], RIGHT: V3 = [1, 0, 0], LEFT: V3 = [-1, 0, 0], BACK: V3 = [0, 0, -1], FRONT: V3 = [0, 0, 1];
/** A long pin along z with its ring, and the shorter end, towards you. */
const FROM_FRONT: V3 = [Math.PI, 0, 0];

const START = `TURN = port.A
TIP = port.C
`;
const RIDE = `riding = True

async def ride():
    side = 1
    while riding:
        turn = random.randint(-60, 60)
        tip = side * random.randint(5, 8 + 2 * WILD)
        motor.run_to_absolute_position(TURN, turn, 100 + 40 * WILD)
        await motor.run_to_absolute_position(TIP, tip, 60 + 20 * WILD)
        side = -side
    await motor.run_to_absolute_position(TIP, 0, 100)
    await motor.run_to_absolute_position(TURN, 0, 200)

def pressed():
    return force_sensor.pressed(port.E)
`;
const wild = (n: number, hub: string, more: string, rest: string) => `from hub import ${hub}
import force_sensor, motor, random, runloop${more}

WILD = ${n}        # from 1, a calm bull, to 10
${START}${RIDE}
${rest}`;

const ride = (w: World) => w.saddle!, deg = (x: number) => `${Math.abs(x).toFixed(0)}°`, sec = (x: number) => `${x.toFixed(1)} seconds`;
/** Whether it stands level and as it stood at the start. */
const home = (w: World) => {
  const { now, turned } = ride(w);
  return Math.max(turned.left, -turned.right) > 185 ? `The bull turned ${deg(Math.max(turned.left, -turned.right))} away from where it started. More than half a turn winds up the cable of the upper motor.` : Math.abs(now.tip) > 2 ? `At the end the bull's nose points ${deg(now.tip)} ${now.tip < 0 ? "down" : "up"}. It should be level.` : Math.abs(now.turn) > 4 ? `At the end the bull is turned ${deg(now.turn)} away from where it started.` : undefined;
};
/** Whether it tipped to and fro all the time from the first move until `end`. */
const toAndFro = (w: World, end: number) => {
  const s = ride(w), side = s.onOneSide(end), rest = s.paused(end);
  return rest > 1 ? `During the ride the bull stood still for ${sec(rest)}.` : side > 3 ? `For ${sec(side)} the bull didn't tip over to the other side by 5° or more.` : undefined;
};
/** Whether the bull tipped until somebody pressed the button, and came home after that. */
const untilPressed = (w: World) => {
  const s = ride(w), press = s.presses[0];
  if (s.began === null) return "The bull hasn't moved.";
  if (press === undefined) return "The ride ended before anybody pressed the button.";
  if (press < s.began) return "Somebody pressed the button before the ride began.";
  if (!s.swings.some(t => t < press)) return "The bull didn't tip by 5° or more before the button was pressed.";
  const calm = toAndFro(w, press);
  if (calm) return calm;
  if (s.moved - press > 3) return `The bull stopped ${sec(s.moved - press)} after the button was pressed. It should take 3 at most.`;
  return home(w);
};

export const bull = robot({
  id: "bull", name: "Rodeo bull", time: "about 40 min", level: "Beginner+", engine: "dynamic",
  blurb: "It tips and turns by chance until somebody presses the button. How long does the rider stay on?",
  build: b => {
    b.step("Turning motor", "It lies on the base plate with its rotor up, and will turn everything above it.",
      ["Lay the base plate 11×19 on the table with a long side towards you.",
        "Push a black pin into each of the 4 holes in the bottom of a medium motor: three round the rotor and one at the cable end.",
        "Press the motor onto the plate, its rotor up and its cable end pointing left. Its cable end is level with the left edge of the plate, and three rows of holes stay free behind it."],
      { check: "The motor lies flat, and five rows of holes are free in front of it." });
    b.plate(0, 0);
    for (const [x, z] of [[0, -1], [0, 1], [1, 0], [-7, 0]]) b.pin([X0 + x, 1, Z0 + z], "y");
    b.add("motorM", [X0, 4, Z0], { rot: orient(RIGHT, BACK), args: { port: "A" } }, "turnMotor");

    b.step("Hub", "The hub lies on the right end of the plate, its lights up. Two magenta blocks hold it.",
      ["Count the rows of holes from the front: the row along the edge is the first. In the third row, count from the right and push a black pin into the 8th and the 10th hole. Do the same in the third row from the back.",
        "Each magenta connector block 3×3 has two holes in two of its narrow sides. Press a block flat onto each pair of pins, these sides pointing left and right.",
        "Push a black pin into each of the two holes on the right side of each block.",
        "Lay the hub down flat, its lights up and its USB socket pointing away from you. Its left side has a row of holes near the bottom. Push the hub to the left onto the four pins."],
      { check: "The hub covers the right end of the plate, its lights face up, and the sockets A, C and E are on the left." });
    for (const z of [-3, 3]) {
      for (const x of [0, 2]) b.pin([x, 1, z], "y");
      b.add("block3", [1, 1.5, z], { rot: orient(FRONT, RIGHT), args: { color: PLASTIC.magenta } });
      for (const d of [-1, 1]) b.pin([2.5, 1.5, z + d], "x");
    }
    b.add("hub", [6, 3, 0], { rot: orient(BACK, UP) }, "hub");

    b.step("Button", "A force sensor in the left front corner is the button that stops the bull.",
      ["In the second row from the front, count from the left and push a black pin into the 2nd and the 4th hole. Do the same in the fourth row.",
        "The force sensor has four holes in its bottom. Press it onto the pins with its button pointing left."],
      { check: "Press the button. It goes in and comes out again, and the sensor stays where it is." });
    for (const [x, z] of [[-7, 2], [-5, 2], [-7, 4], [-5, 4]]) b.pin([x, 1, z], "y");
    b.add("force", [-6, 2.5, 3], { rot: orient(LEFT, UP), args: { port: "E" } }, "button");

    b.step("Tipping motor", "A second motor rides on the first one, and will tip the bull.",
      ["Turn the rotor of the motor on the plate until its two small marks are in line: one is on the edge of the rotor, the other on the motor next to it. That is the motor's zero.",
        "Push a black pin into the left and one into the right hole of this rotor.",
        "A grey H-frame 3×5 has a row of three holes at each end. Lay it flat and press the end holes of one row onto the pins. The other row is behind it.",
        "Push a black pin into each end hole of the row at the back.",
        "Hold the other medium motor level, its rotor towards you and its cable end pointing left. In its underside, near the rotor, are four holes. Press the two at the back onto the pins, with a finger under the H-frame so that it stays on."],
      { check: "The back of the upper motor is level with the back of the H-frame. Turn the motor a little by hand and back: the lower rotor turns with it." });
    for (const d of [-1, 1]) b.pin([X0 + d, 5, Z0], "y");
    b.add("hframe", [X0, 5.5, Z0 - 2], { rot: orient(RIGHT, BACK) }, "turner");
    for (const d of [-1, 1]) b.pin([X0 + d, 6, Z0 - 4], "y");
    b.add("motorM", [X0, TIP_AT, Z0 - 1.5], { rot: orient(RIGHT, UP), args: { port: "C" } }, "tipMotor");

    b.step("Post", "A second H-frame stands upright on the rotor. The bull will sit on it.",
      ["Turn the rotor of the upper motor until its two small marks are in line.",
        "Push a black pin into the left and one into the right hole of the rotor.",
        "Hold a grey H-frame 3×5 upright. Press the end holes of its lower row onto the pins.",
        "Push a black pin into each end hole of its upper row, from the front."],
      { check: "The post stands straight up. Tip it to the left and to the right, then put it back." });
    for (const d of [-1, 1]) b.pin([X0 + d, TIP_AT, Z0 - 0.5]);
    b.add("hframe", [X0, TIP_AT + 2, Z0], {}, "post");
    for (const d of [-1, 1]) b.pin([X0 + d, TIP_AT + 4, Z0 + 0.5]);

    b.step("Body and tail", "A black frame is the bull's body. Its upper side is the back the rider will sit on.",
      ["Hold the black frame 5×7 upright, a long side at the bottom. From the front, press the two middle holes of this side onto the pins in the post.",
        "The left end of the frame has three holes between its corners. Push a black pin into the upper two.",
        "Hold a magenta Beam 5 upright and count its holes from the top. Press the 3rd and the 4th onto the pins."],
      { check: "The tail sticks up one hole above the back of the bull.", tip: "<b>The tail</b> is also a stop. The rider can't slide off backwards. To fall off there, it has to tip over the tail." });
    b.add("frame", [X0, BODY, 0], { args: { l: 7, w: 5 } }, "bull");
    for (const y of [1, 0]) b.pin([X0 - 3.5, BODY + y, 0], "x");
    b.beam(5, [X0 - 4, BODY + 3, 0], orient(DOWN, BACK), PLASTIC.magenta, "tail");

    b.step("Head and horns", "Two azure beams are the neck. Between them they hold a black head with white horns.",
      ["Push the long end of a long pin from the front through the upper right corner hole of the black frame, up to its ring. Do the same in the lower right corner.",
        "Press an azure L-beam 3×5 onto the two pins from behind: its corner hole on the upper pin, the end hole of its long leg on the lower one. Its short leg points right.",
        "Hold a black Bent beam 4-4 in front of this short leg: one half points right, the other half slants down. The cross hole at its left end is in front of the middle hole of the short leg, and its next hole in front of the end hole. Push the long end of a long pin from the front through that next hole and the end hole, up to its ring.",
        "Press the other azure L-beam onto the three pins from the front, the same way round as the first.",
        "Push an Axle 5 through the middle holes of the short legs and the cross hole between them. The same length sticks out at the front and at the back.",
        "Push a white tooth onto each end of the axle, its tip pointing up."],
      { check: "The head doesn't swing, and both horns point up." });
    for (const y of [-2, 2]) b.add("longPin", [X0 + 3, BODY + y, 0], { rot: FROM_FRONT });
    for (const s of [1, -1]) b.add("lbeam", [X0 + 3, BODY + 2, s], { rot: orient(RIGHT, DOWN), args: { a: 3, b: 5, color: PLASTIC.azure } }, s > 0 ? "neck" : "neckBack");
    b.add("bent", [X0 + 4, BODY + 2, 0], { rot: orient(RIGHT, DOWN), args: { kind: "4-4" } }, "face");
    b.add("longPin", [X0 + 5, BODY + 2, 0], { rot: FROM_FRONT });
    b.axle(5, [X0 + 4, BODY + 2, 0]);
    for (const s of [1, -1]) b.add("tooth", [X0 + 4, BODY + 2, 2 * s], { rot: orient(UP, LEFT) }, s > 0 ? "horn" : "hornBack");

    b.step("Rider's legs", "The rider is not joined to the bull. Build it on the table first.",
      ["Hold a yellow T-beam 3×3 like an upside-down T: three holes in a row at the bottom, two more above the middle one.",
        "Push a long pin through the middle and one through the right hole of the bottom row. The same length sticks out at the front and at the back.",
        "Press a yellow L-beam 2×4 onto the two pins from the front: its corner hole on the right pin, its long leg pointing down. Press another one on from behind in the same way."],
      { check: "Between the two legs is a gap of one hole." });
    b.add("tbeam", [X0, SEAT, 0], { rot: orient(UP, LEFT), args: { color: PLASTIC.yellow } }, "rider");
    for (const d of [0, 1]) b.add("longPin", [X0 + d, SEAT, 0], { rot: FROM_FRONT });
    for (const s of [1, -1]) b.add("lbeam", [X0 + 1, SEAT, s], { rot: orient(LEFT, DOWN), args: { a: 2, b: 4, color: PLASTIC.yellow } }, s > 0 ? "leg" : "legBack");

    b.step("Rider's head", "Two more L-beams are the shoulders and arms. They hold a gear, and that is the head.",
      ["Push a long pin through each of the two upper holes of the T-beam.",
        "Press a yellow L-beam 2×4 onto them from the front: its corner hole on the lower pin, its long leg pointing up, its short leg to the right. Press another one on from behind in the same way.",
        "Hold a gear with 20 teeth between the two upper ends, where the cross holes are. Push an Axle 3 through all three.",
        "Set the rider on the bull's back, one leg on each side, its arms towards the head of the bull. Slide it along until there is a gap of one hole between its legs and the neck."],
      { check: "The rider sits upright, and you can lift it off without pulling.", tip: "<b>Nothing holds the rider</b> but its weight, its legs and the friction on the bull's back." });
    for (const d of [1, 2]) b.add("longPin", [X0, SEAT + d, 0], { rot: FROM_FRONT });
    for (const s of [1, -1]) b.add("lbeam", [X0, SEAT + 1, s], { rot: orient(RIGHT, UP), args: { a: 2, b: 4, color: PLASTIC.yellow } }, s > 0 ? "arm" : "armBack");
    b.axle(3, [X0, SEAT + 4, 0]).gear(20, [X0, SEAT + 4, 0], "head");

    b.add("block", [-11.2, 2.5, 3], { rot: orient(FRONT, LEFT), args: { x: 1.9, y: 4, z: 1.7, color: "#e8b48f", shape: "finger" }, prop: true }, "finger");
  },
  loose: ["rider"],
  saddle: { rider: "rider", on: "bull" },
  cards: { tag: "finger", ask: "Press", tap: 0.4, from: [-3, 0, 0], list: [{ name: "The button", color: "#e8b48f" }], visitors: [[30, 30.4, 0]], afterFall: 0.5 },
  camera: { pos: [14, 24, 46], target: [0, 10, 0] },
  done: "Every part is in. The upper motor swings round with the bull, so give its cable plenty of slack and tuck away the rest. Then set the rider on the bull's back and start with the gentle ride.",
  controls: [{ port: "A", label: "Turn, motor A", min: -60, max: 60, from: "Tipping motor" }, { port: "C", label: "Tip, motor C", min: -30, max: 30, from: "Post" }],
  demos: [
    { caption: "The lower motor turns the upper one and everything on it.", code: "await motor.run_for_degrees(port.A, 60, 200)\nawait motor.run_for_degrees(port.A, -120, 200)\nawait motor.run_for_degrees(port.A, 60, 200)", from: "Tipping motor" },
    { caption: "The upper motor tips the bull, nose down and nose up.", code: "await motor.run_for_degrees(port.C, 25, 100)\nawait motor.run_for_degrees(port.C, -50, 100)\nawait motor.run_for_degrees(port.C, 25, 100)", from: "Head and horns" },
  ],
  components: [
    { name: "Hub", group: "Stand", job: "The computer and battery. It weighs more than all the other parts above the plate together, and keeps the plate on the table.", tags: ["hub"] },
    { name: "Button", group: "Stand", port: "E", job: "A force sensor. Press it to stop the bull.", steps: ["Button"] },
    { name: "Turning motor", group: "Bull", port: "A", job: "Turns the upper motor, the post and the bull to the left and to the right.", tags: ["turnMotor", "turner"] },
    { name: "Tipping motor", group: "Bull", port: "C", job: "Tips the post with the bull on it.", tags: ["tipMotor", "post"] },
    { name: "Bull", group: "Bull", job: "Its back is flat. The neck and the tail keep the rider from sliding off.", steps: ["Body and tail", "Head and horns"] },
    { name: "Rider", group: "Rider", job: "Sits loose on the bull's back and weighs about 9 grams.", steps: ["Rider's legs", "Rider's head"] },
  ],
  readouts: w => {
    const s = w.saddle, t = s ? Math.round(s.now.tip) : 0;
    return s ? [{ label: "Bull", value: t ? `${Math.abs(t)}° nose ${t < 0 ? "down" : "up"}` : "level" }, { label: "Rider", value: s.fell === null ? "on the bull" : s.began === null ? "fell off" : `fell off after ${s.stayed(0).toFixed(1)} s` }] : [];
  },
  programs: [
    {
      title: "Gentle ride", goal: "The bull tips at least 8 degrees both ways and turns at least 25 degrees both ways, but never more than half a turn. At the end it is back where it started, and the rider is still on.",
      desc: "Two motors work at the same time: one turns the bull, the other one tips it. The bull tips by only 10 degrees and slowly, so friction can hold the rider. Try bigger angles in the list, up to 25, or a higher speed, and find out when the rider falls off. The bull turns three times as far as it tips. With 30 or more it could turn right round and wind up the cable.",
      ideas: ["for", "list", "friction"],
      uses: [{ sig: "for angle in [10, -10, 10, -10]:", desc: "take the angles from the list one after the other. Above 0 the nose goes down, below 0 it goes up" }, { sig: "await motor.run_to_absolute_position(TIP, angle, 30)", desc: "tip the bull and wait until it is there. The line above has no await, so both motors run at the same time" }],
      code: `from hub import port
import motor, runloop

${START}
async def main():
    for angle in [10, -10, 10, -10]:
        motor.run_to_absolute_position(TURN, angle * 3, 150)
        await motor.run_to_absolute_position(TIP, angle, 30)
    await motor.run_to_absolute_position(TIP, 0, 30)
    await motor.run_to_absolute_position(TURN, 0, 100)

runloop.run(main())
`,
      check: w => {
        const s = ride(w);
        if (s.began === null) return "The bull hasn't moved.";
        if (s.fell !== null) return `The rider fell off after ${sec(s.stayed(0))}.`;
        const moves: [string, number, number][] = [["tipped its nose down", -s.tipped.down, 8], ["tipped its nose up", s.tipped.up, 8], ["turned to the right", -s.turned.right, 25], ["turned to the left", s.turned.left, 25]];
        const low = moves.find(([, is, want]) => is < want - 0.5);
        return low ? `The bull has only ${low[0]} by ${deg(low[1])}. It should be at least ${low[2]}°.` : home(w);
      },
    },
    {
      title: "Wild ride", goal: "The bull tips to and fro until somebody presses the button, at least 5 degrees each way. It goes over to the other side at least every 3 seconds, never rests for more than 1 second and never turns more than half a turn from its start. Then it goes back to where it started and stops, all within 3 seconds.",
      desc: "Nobody knows what the bull will do next, not even the program: it picks each angle by chance. Somebody watches the ride and presses the button when the rider has fallen off, or after 30 seconds. You can also press it yourself. WILD sets how far the bull may tip, and how fast it tips and turns. Try 1, then 10.",
      ideas: ["random", "two tasks at once", "while"],
      uses: [{ sig: "random.randint(-60, 60)", desc: "a whole number from -60 to 60, picked by chance" }, { sig: "side = -side", desc: "from above 0 to below 0 and back: nose down, nose up, nose down …" }, { sig: "runloop.run(ride(), button())", desc: "two tasks at once: one is the ride, the other one waits for the button" }, { sig: "global riding", desc: "button() changes a variable that ride() reads too. That is how it tells the ride to stop" }],
      code: wild(5, "port", "", `async def button():
    global riding
    await runloop.until(pressed)
    riding = False

runloop.run(ride(), button())
`),
      check: untilPressed,
    },
    {
      title: "Stopwatch", goal: "The same ride as in “Wild ride”, with the same rules. At the end the hub shows how many seconds it lasted, from the first move until the button was pressed. It may be wrong by 1 second at most.",
      desc: "Now the hub measures the time. With the same WILD, one ride can last one second and the next one ten, because the angles are picked by chance. So run it five times and write the numbers down. Then change WILD and do it again. Whoever presses the button needs a moment to see the fall, so each time is about half a second too long.",
      ideas: ["measuring time", "random", "comparing"],
      uses: [{ sig: "time.ticks_ms()", desc: "a clock in the hub that counts thousandths of a second" }, { sig: "time.ticks_diff(time.ticks_ms(), start)", desc: "how much time has gone by since start" }, { sig: "round(ms / 1000, 1)", desc: "from thousandths to whole seconds and tenths: 4236 becomes 4.2" }],
      code: wild(5, "light_matrix, port", ", time", `async def stopwatch():
    global riding
    start = time.ticks_ms()
    await runloop.until(pressed)
    ms = time.ticks_diff(time.ticks_ms(), start)
    riding = False
    await light_matrix.write(str(round(ms / 1000, 1)))

runloop.run(ride(), stopwatch())
`),
      check: w => {
        const s = ride(w), bad = untilPressed(w);
        if (bad) return bad;
        const text = w.hub.matrix.trim(), numbers = text.match(/-?\d+(\.\d+)?/g) ?? [], shown = Number(numbers[0]), was = s.presses[0] - s.began!;
        return numbers.length !== 1 ? (text ? `The hub shows "${text}". It should show one number, the seconds.` : "The hub doesn't show a number.") : Math.abs(shown - was) > 1 ? `The hub shows ${text}, but the ride lasted ${sec(was)}.` : undefined;
      },
    },
    {
      title: "Eight seconds", type: "Challenge", goal: "The bull tips to and fro for at least 8 seconds, at least 10 degrees each way. It goes over to the other side at least every 3 seconds, never rests for more than 1 second and never turns more than half a turn from its start. The rider is still on at the end, and the bull is back where it started.",
      desc: "At a rodeo a bull rider has to stay on for eight seconds. This program stops the bull by itself when the eight seconds are over. The hub then shows a happy face, or a sad one if somebody had to press the button. Make WILD bigger, one step at a time. What is the wildest ride your rider gets through? Luck counts too: the same WILD can throw the rider off the next time.",
      ideas: ["random", "timeout", "if"],
      uses: [{ sig: "await runloop.until(pressed, 8000)", desc: "wait until the button is pressed, but only for 8000 thousandths of a second" }, { sig: "thrown = pressed()", desc: "True when the button is pressed at this moment, so the rider has fallen off" }],
      code: wild(2, "light_matrix, port", "", `async def clock():
    global riding
    await runloop.until(pressed, 8000)
    thrown = pressed()
    riding = False
    if thrown:
        light_matrix.show_image(light_matrix.IMAGE_SAD)
    else:
        light_matrix.show_image(light_matrix.IMAGE_HAPPY)

runloop.run(ride(), clock())
`),
      check: w => {
        const s = ride(w);
        if (s.began === null) return "The bull hasn't moved.";
        if (s.fell !== null) return `The rider fell off after ${sec(s.stayed(0))}.`;
        if (s.moved - s.began < 7.9) return `The bull moved for only ${sec(s.moved - s.began)}.`;
        const calm = toAndFro(w, s.began + 8);
        if (calm) return calm;
        if (Math.min(s.tipped.up, -s.tipped.down) < 9.5) return `The bull has only tipped ${deg(Math.min(s.tipped.up, -s.tipped.down))} ${s.tipped.up < -s.tipped.down ? "nose up" : "nose down"}. It should be at least 10° both ways.`;
        return home(w);
      },
    },
  ],
});
export default bull;
