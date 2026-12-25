import { orient } from "../library/orient";
import { r0 } from "../library/mech/kit";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * A safe on a yellow plate, its front looking along z. Two motors lie on the plate with their rotors up: the right one
 * turns the door, the left one the bolt in front of the door's free end. Four columns carry the hub, which is the roof.
 * The third motor stands on the left with a dial on it. Nothing drives that one: a hand turns it, and the program reads it.
 *
 * Seen from above: columns x ±4, z ±4; door x −3…7, z 5, with its hinge at x 6; bolt round x −6, z 5, in the layer y 5.5.
 */
const C = PLASTIC, UP: V3 = [0, 1, 0], HUB = 15, HINGE = 6, FRONT = 5, BOLT = -6, FLOOR = 4.5, DOOR = 8.5, DIAL: V3 = [-7, 9.5, 4.5];


const door = (w: World) => -(w.hub.angles().B ?? 0), bolt = (w: World) => w.hub.angles().A ?? 0;
const opened = (w: World) => w.dial?.opened ?? [], dialled = (w: World) => w.dial?.was ?? [];
/** The door has opened, and now it is shut and the bolt is in front of it. */
const locked = (w: World) => (!opened(w).length ? "The door hasn't opened all the way." : door(w) > 5 ? `The door is still ${r0(door(w))}° open.` : bolt(w) > 2 ? "The bolt isn't in front of the door." : undefined);
/** It has opened after a whole number of codes, each with three numbers. Before that at least `wrong` were refused. */
const code = (w: World, wrong: number) => {
  const n = opened(w)[0] ?? 0;
  if (!opened(w).length) return "The door hasn't opened all the way.";
  if (n % 3 || !n) return `The door opened after ${n} number${n === 1 ? "" : "s"}, not after a whole code of three.`;
  return n / 3 <= wrong ? `The door opened at code number ${n / 3}. Dial ${wrong === 1 ? "a wrong code" : `${wrong} wrong codes`} first.` : undefined;
};

const PRE = `from hub import light_matrix, port, sound
import motor, runloop, time

DIAL = port.C
BOLT = port.A
DOOR = port.B
`, NUMBER = `
def number():              # where the dial points, 0 to 9
    return round(motor.absolute_position(DIAL) / 36) % 10
`, DIALLED = `
async def dialled():       # wait for the next number
    now = number()
    while number() == now:
        await runloop.sleep_ms(50)
    start = time.ticks_ms()
    # until it has stood still for a second
    while time.ticks_diff(time.ticks_ms(), start) < 1000:
        if number() != now:
            now = number()
            light_matrix.write(str(now))
            start = time.ticks_ms()
        await runloop.sleep_ms(50)
    return now
`, OPEN = `
async def open_door():
    await motor.run_for_degrees(BOLT, 90, 300)
    await motor.run_for_degrees(DOOR, -90, 150)
`, CLOSE = `
async def close_door():
    await motor.run_for_degrees(DOOR, 90, 150)
    await motor.run_for_degrees(BOLT, -90, 300)
`, THREE = `
async def three():         # a whole code
    numbers = []
    for n in range(3):
        numbers.append(await dialled())
        await sound.beep(440, 100)
    return numbers
`, SHOW = `    light_matrix.show_image(light_matrix.IMAGE_HAPPY)
    await open_door()
    await runloop.sleep_ms(2000)
    await close_door()
    light_matrix.clear()

runloop.run(main())
`;

export const safe = robot({
  id: "safe", name: "Safe", time: "about 45 min", level: "Beginner+",
  blurb: "A safe with a dial. Turn it to the right numbers, and the bolt swings away and the door opens. Then find out how long a code keeps a thief busy.",
  build: b => {
    const column = (x: number, z: number, tag?: string) => b.beam(15, [x, 1.5, z], orient(UP, [0, 0, 1]), C.black, tag);
    const pins = (s: number) => { for (const z of [-4, 4]) { for (const y of [-1.5, 0.5]) b.pin([3.5 * s, HUB + y, z], "x"); b.pin([3.5 * s, FLOOR, z], "x"); } };

    b.step("Roof, floor and two columns", "The hub is the roof of the safe. A frame below it is the floor.",
      ["Hold the hub flat, its lights up and its USB socket pointing away from you. On its left side, find the two upright rows of three holes, one near each end. Push a black pin into the lowest and the highest hole of each.",
        "Hold a magenta frame 7×11 level, a short side facing you. Its left side has five holes. Push a black pin into the first and the last.",
        "Take two black Beam 15s. Hold each upright against the left side of the hub and press its top hole and its third hole from the top onto the two pins of one row.",
        "Press the pins of the frame into the same two beams, into the fourth hole from the bottom of each."],
      { check: "The frame is straight below the hub. Between them, 8 holes of each beam are empty." });
    b.add("hub", [0, HUB, 0], { rot: [0, Math.PI / 2, 0] }, "hub"); pins(-1);
    b.add("frame", [0, FLOOR, 0], { rot: orient([0, 0, 1], [1, 0, 0]), args: { l: 11, w: 7 } }, "floor");
    column(-4, 4, "columnL"); column(-4, -4);

    b.step("Two more columns", "The other side is the same.",
      ["Push six black pins into the right side of the hub and of the frame, in the same places.", "Press a black Beam 15 onto the pins at the front and another one onto the pins at the back."],
      { check: "It stands on its four columns and doesn't wobble.", tip: "<b>Two pins</b> hold each column to the hub, so it can't swing. The floor keeps the lower ends the right distance apart." });
    pins(1); column(4, 4, "columnR"); column(4, -4);

    b.step("Bolt motor and door motor", "One motor on each side, at the foot of the front columns.",
      ["Push a black pin from outside into the lowest hole and the third hole from the bottom of each front column.",
        "Hold a medium motor level, its rotor facing up and its cable end pointing away from you. In its right side there are four holes near the rotor. Press the two that are further from you onto the pins on the left.",
        "Do the same on the right with the other medium motor and the holes in its left side. The left one is the bolt motor, the right one the door motor."],
      { check: "The undersides of both motors are level with the lower ends of the columns. Both rotors face up, and their middles are one hole in front of the columns." });
    for (const [x, tag] of [[BOLT, "boltMotor"], [HINGE, "doorMotor"]] as const) {
      const s = Math.sign(x);
      for (const y of [1.5, 3.5]) b.pin([4.5 * s, y, 4], "x");
      b.add("motorM", [x, 4, FRONT], { rot: orient([0, 0, 1], [1, 0, 0]), args: { port: s < 0 ? "A" : "B" } }, tag);
    }

    b.step("Base plate and bolt", "The plate ties the two motors together and gives the safe a wide, flat foot. The bolt goes on now, while you can still reach its motor from above.",
      ["Lay the yellow base plate 11×19 in front of you, a long side facing you.", "The second row from the front has 17 holes. Push a black pin from above into its 2nd and 4th hole from the left, and into its 2nd and 4th from the right.",
        "The third row from the back has 19 holes. Push a black pin into its 4th hole from the left and into its 4th from the right.", "Lower the safe onto the plate and press the motors down onto the six pins. They go into the undersides of the motors: two below each rotor, one near each cable.",
        "Turn the left rotor until two of its four round holes are in front of and behind its middle. Push a black pin into each of these two. Press an azure L-beam 3×5 onto them with the two end holes of its short leg, the corner at the front. Its long leg points to the right."],
      { check: "The four columns stand on the plate. Lift the safe by the plate: everything comes with it. The bolt turns with its motor and touches nothing." });
    for (const x of [BOLT, HINGE]) for (const [dx, dz] of [[-1, 0], [1, 0], [0, -7]]) b.pin([x + dx, 1, FRONT + dz], "y");
    b.add("frame", [0, 0.5, 1], { rot: [-Math.PI / 2, 0, 0], args: { l: 19, w: 11 } }, "plate");
    for (const s of [-1, 1]) b.pin([BOLT, 5, FRONT + s], "y");
    b.add("lbeam", [BOLT, 5.5, FRONT + 1], { rot: orient([0, 0, -1], [1, 0, 0]), args: { a: 3, b: 5, color: C.azure } }, "bolt");

    b.step("Dial", "You turn the third motor by hand, and the hub feels how far.",
      ["Push a black pin from outside into the 8th and the 10th hole from the bottom of the left front column.",
        "Hold a large motor upright, its rotor facing you and its cable end at the top. In its right side there are four holes near the rotor. Press the two nearer to you onto the pins.",
        "At the lower edge of the rotor there is a small mark, and another one on the motor beside it. Turn the rotor until the two are in line. That is the motor's zero.",
        "Push a black pin into the top hole and the bottom hole of the rotor. Press a magenta Beam 5 onto them, upright, with its second and fourth holes.",
        "Push a black pin into the middle hole and the top hole of the beam, from the front. Press a yellow Beam 3 onto them with its end holes. That is the pointer."],
      { check: "The yellow end points straight up: that is number 0. Look from below: the two marks are still in line. Turn the dial all the way round. It touches nothing.", tip: "<b>A motor is a sensor too.</b> It knows its own angle, also when your hand turns it. Ten numbers on a circle are 36° apart." });
    for (const s of [-1, 1]) b.pin([-4.5, DIAL[1] + s, 4], "x");
    b.add("motorL", DIAL, { rot: orient([0, -1, 0], [1, 0, 0]), args: { port: "C" } }, "dialMotor");
    for (const s of [-1, 1]) b.pin([DIAL[0], DIAL[1] + s, DIAL[2] + 1]);
    b.beam(5, [DIAL[0], DIAL[1] - 2, DIAL[2] + 1.5], orient(UP, [1, 0, 0]), C.magenta, "dial");
    for (const y of [0, 2]) b.pin([DIAL[0], DIAL[1] + y, DIAL[2] + 2]);
    b.beam(3, [DIAL[0], DIAL[1], DIAL[2] + 2.5], orient(UP, [1, 0, 0]), C.yellow, "pointer");

    b.step("Door", "The door turns on an axle in the right motor. The bolt keeps it shut.",
      ["Hold the second magenta frame 7×11 upright, a long side at the top. In its top edge there are five holes. Push a black pin into the fourth from the left.",
        "Press the yellow L-beam 2×4 onto this pin with the second hole of its long leg, counted from the corner. Its long leg lies along the edge, the cross hole above the fifth hole of the frame. Its short leg points to the back.",
        "The left side of the door has four holes facing you, the corners included. Push a black pin into the two in the middle, and press a yellow Beam 3 onto them with its end holes. That is the handle.",
        "Turn the bolt until its long leg points at you. Turn the right rotor until two of its four round holes are in front of and behind its middle.",
        "Stand the door on the right rotor, against the right column, with the last hole of its lower edge above the middle of the rotor. Push an Axle 9 from above through the cross hole and both edges of the frame into the rotor, until its top is level with the L-beam. If it stops early, turn the rotor a little."],
      { check: "Close the door and turn the bolt in front of its lower edge. Pull the handle gently: the door stays shut. A hard pull would turn the bolt's motor. Turn the bolt towards you again: now the door swings out.", tip: "<b>The cross hole does the work.</b> The axle turns freely in the round holes of the frame and grips only the L-beam. The pin of the L-beam then takes the door along." });
    b.add("frame", [HINGE - 4, DOOR, FRONT], { args: { l: 11, w: 7 } }, "door");
    b.pin([HINGE - 2, DOOR + 3.5, FRONT], "y").add("lbeam", [HINGE - 3, DOOR + 4, FRONT], { rot: orient([0, 0, -1], [1, 0, 0]), args: { a: 2, b: 4 } }, "lock").axle(9, [HINGE, 8.3, FRONT], "y");
    for (const s of [-1, 1]) b.pin([HINGE - 9, DOOR + s, FRONT + 0.5]);
    b.beam(3, [HINGE - 9, DOOR - 1, FRONT + 1], orient(UP, [1, 0, 0]), C.yellow, "handle");

    b.step("Bars", "Three bars make a door out of the frame, and you can still see what is inside.",
      ["Turn the bolt towards you and open the door a little. The upper and the lower side of the door have six holes each that face you, the corners included. Push a black pin into the 3rd, 4th and 5th from the left of both sides.", "Hold the door from behind and press an azure Beam 7 upright onto each pair of pins, with its end holes."],
      { check: "Close the door and turn the bolt in front of it. Its long leg ends to the left of the first bar." });
    for (const x of [1, 3, 5]) { for (const s of [-1, 1]) b.pin([x, DOOR + 3 * s, FRONT + 0.5]); b.beam(7, [x, DOOR - 3, FRONT + 1], orient(UP, [1, 0, 0]), C.azure, x === 3 ? "bar" : undefined); }

    b.add("block", [DIAL[0], DIAL[1], DIAL[2] + 0.04], { args: { x: 6.5, y: 6.5, z: 0.02, shape: "numbers", n: 10, hole: 1.6 }, prop: true }, "numbers");
    b.add("block", [0, 7, 0], { args: { x: 5.6, y: 4, z: 3.6, shape: "chest" }, prop: true }, "chest");
  },
  solid: ["door", "bolt", "columnL", "columnR"],
  dial: { ask: "Turn the dial to", port: "C", numbers: 10, visitors: [8, 5, 3, 5, 8, 3, 2, 0, 7, 4, 1, 6, 9], wait: 1.6, first: 2, door: { port: "B", open: -90 } },
  camera: { pos: [-11, 18, 43], target: [-1, 8.5, 2] },
  done: "Every part is in. Tuck the cables in behind the columns, away from the door and the dial. Now make the ring of numbers. Cut a circle 5.2 cm across out of white card, and a hole 2.6 cm across in its middle. Write the numbers 0 to 9 close to its outer edge, about 5 mm high, clockwise and evenly spread, with 0 at the top. Cut the ring open in one place, slip it behind the dial with its hole round the rotor, and tape it to the motor. If it touches the door or the bolt, trim it. Then turn the dial by hand, once all the way round, and stop at a few numbers. Before each run, turn the dial back to 0, close the door and put the bolt in front of it. The floor is open in the middle, so lay a piece of card on it before you put your treasure in. The back and the sides are open too. This safe shows how a lock works, but it won't stop a real thief.",
  controls: [{ port: "C", label: "Dial, motor C", min: 0, max: 324, from: "Dial" }, { port: "A", label: "Bolt, motor A", min: 0, max: 90, from: "Base plate and bolt" }],
  demos: [
    { caption: "The bolt swings away and the door opens. Then the door shuts and the bolt goes back. The door motor can't open the door while the bolt is in front of it.", code: "await motor.run_for_degrees(port.A, 90, 200)\nawait motor.run_for_degrees(port.B, -90, 120)\nawait runloop.sleep_ms(800)\nawait motor.run_for_degrees(port.B, 90, 120)\nawait motor.run_for_degrees(port.A, -90, 200)", from: "Door" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The roof. Its lights show the number the dial points at.", tags: ["hub"] },
    { name: "Dial motor", group: "Lock", port: "C", job: "Used as a sensor. Your hand turns it, and the program reads its angle." },
    { name: "Dial", group: "Lock", job: "The yellow end points at a number. From one number to the next it turns by 36°.", tags: ["dial", "pointer"] },
    { name: "Bolt motor", group: "Lock", port: "A", job: "Turns the bolt by 90°, away from the door and back." },
    { name: "Bolt", group: "Lock", job: "Stands in front of the door's lower edge and keeps the door shut. Only a hard pull can push it aside.", tags: ["bolt"] },
    { name: "Door motor", group: "Door", port: "B", job: "Turns the door on its axle, 90° out and back." },
    { name: "Door", group: "Door", job: "A frame with three bars and a handle.", tags: ["door", "handle"], steps: ["Bars"] },
  ],
  readouts: w => [
    { label: "Dial", value: String(w.dial?.number(w.hub.angles().C ?? 0) ?? "between two") },
    { label: "Dialled", value: dialled(w).slice(-6).map(x => x.no).join(" ") || "nothing yet" },
    { label: "Bolt", value: bolt(w) < 10 ? "shut" : "open" }, { label: "Door", value: door(w) < 1 ? "shut" : `${r0(door(w))}° open` },
  ],
  programs: [
    {
      title: "One number", goal: "A wrong number leaves the door shut. The right one opens it, and then it locks again.",
      desc: "The program turns the angle of the dial into a number from 0 to 9. A number counts when the dial has stood still for a second. On screen somebody turns the dial for you. You can also do it yourself: press Run, and within two seconds choose a number under the picture. The hand on the screen rests about a second and a half at each number, so a safe that waits longer than that gets only the last one. Then change CODE.",
      ideas: ["function", "while", "if"],
      uses: [{ sig: "motor.absolute_position(DIAL)", desc: "the angle of the motor from its zero, also when a hand has turned it" }, { sig: "round(angle / 36) % 10", desc: "how many steps of 36° that is, as a number from 0 to 9" }, { sig: "motor.run_for_degrees(DOOR, -90, 150)", desc: "a quarter of a turn, anticlockwise seen from above" }],
      code: `${PRE}CODE = 3
${NUMBER}${DIALLED}${OPEN}${CLOSE}
async def main():
    while await dialled() != CODE:
        await sound.beep(150, 300)
${SHOW}`,
      check: w => (opened(w)[0] ?? 2) < 2 ? "The door opened before a wrong number was tried. Dial a wrong one first." : locked(w),
    },
    {
      title: "Three numbers", goal: "The door opens only when three right numbers come one after the other, and then it locks again.",
      desc: "One number is quickly guessed: there are only ten. With three numbers in the right order there are 10 × 10 × 10 = 1000 codes. Somebody dials 8, 5, 3 first: the right numbers, but in the wrong order. The safe says nothing until all three are in. If it buzzed at each wrong number, a thief could find them one by one, with at most 10 tries for each: 30 instead of 1000. A number counts only after the dial has moved. To dial the same number twice, or a 0 at the start, turn the dial away and straight back. The hand on the screen can't do that, so choose a code without them there. If you join in after somebody has dialled a number, that number counts too.",
      ideas: ["list", "for", "=="],
      uses: [{ sig: "numbers.append(await dialled())", desc: "wait for a number and put it at the end of the list" }, { sig: "await three() != CODE", desc: "two lists are equal when they have the same numbers in the same order" }],
      code: `${PRE}CODE = [5, 8, 3]
${NUMBER}${DIALLED}${THREE}${OPEN}${CLOSE}
async def main():
    while await three() != CODE:
        light_matrix.write("X")
        await sound.beep(150, 500)
${SHOW}`,
      check: w => code(w, 1) ?? locked(w),
    },
    {
      title: "Three wrong codes", goal: "After three wrong codes the safe takes no numbers for 10 seconds. Then the right code still opens it.",
      desc: "A code only helps if a thief can't try them all. After the 3rd wrong code this safe rests for 10 seconds and counts them down. After the 6th it rests for 20, after the 9th for 40, and so on: each rest is twice as long. By the 30th wrong code the rests add up to almost 3 hours, and by the 60th to 121 days. The owner has to wait too, so three tries are free.",
      ideas: ["counting", "%", "times two"],
      uses: [{ sig: "wrong % 3 == 0", desc: "true at the 3rd, 6th, 9th wrong code and so on" }, { sig: "range(pause, 0, -1)", desc: "count down from pause to 1" }, { sig: "pause = pause * 2", desc: "10, 20, 40, 80 seconds" }],
      code: `${PRE}CODE = [4, 1, 6]
${NUMBER}${DIALLED}${THREE}${OPEN}${CLOSE}
async def main():
    wrong = 0
    pause = 10             # seconds
    while await three() != CODE:
        light_matrix.write("X")
        await sound.beep(150, 500)
        wrong += 1
        if wrong % 3 == 0:
            for left in range(pause, 0, -1):
                light_matrix.write(str(left))
                await runloop.sleep_ms(1000)
            pause = pause * 2
            light_matrix.clear()
${SHOW}`,
      check: w => {
        const bad = code(w, 3); if (bad) return bad;
        const rests = w.dial!.away.filter(x => x.s >= 5), early = rests.find(x => x.after < 9), rest = w.dial!.away.find(x => x.after === 9);
        if (early) return `The safe rested after ${early.after} numbers. Three wrong codes are 9.`;
        return !rest || rest.s < 10 ? `After the third wrong code the safe took no numbers for ${rest ? Math.floor(rest.s * 10) / 10 : 0} seconds. It has to be 10.` : locked(w);
      },
    },
    {
      title: "The motor as a thief", type: "Challenge", goal: "The motor tries each number at most once until the door opens. The lights show how many numbers it tried.",
      desc: "Here the motor of the dial plays the thief. The safe has one secret number, a new one in every run, and the motor tries 1, 2, 3 and so on. At the end the program works out how long 1000 codes with three numbers would take: under an hour, because this safe never rests. With the rests from Three wrong codes it would be more than 2700 years by the 99th wrong code. Can you make the thief faster? The dial has to stand still for a quarter of a second at each number.",
      ideas: ["random", "break", "time"],
      uses: [{ sig: "random.randint(0, 9)", desc: "a number from 0 to 9, a different one each time" }, { sig: "break", desc: "leave the loop" }, { sig: "time.ticks_diff(now, start)", desc: "how many milliseconds have gone by" }],
      code: `from hub import light_matrix, port
import motor, random, runloop, time

DIAL = port.C
BOLT = port.A
DOOR = port.B
secret = random.randint(0, 9)
${NUMBER}${OPEN}
async def main():
    start = time.ticks_ms()
    tries = 0
    for n in range(10):
        await motor.run_for_degrees(DIAL, 36, 300)
        await runloop.sleep_ms(600)       # let it stand
        tries += 1
        light_matrix.write(str(tries))
        if number() == secret:
            break
    seconds = time.ticks_diff(time.ticks_ms(), start) / 1000
    await open_door()
    each = seconds / tries
    print("One number took", round(each, 1), "seconds")
    print("1000 codes with 3 numbers:", round(3000 * each / 60), "minutes")

runloop.run(main())
`,
      check: w => {
        const n = dialled(w).length, twice = dialled(w).find((x, i, all) => all.findIndex(y => y.no === x.no) < i), shown = w.hub.matrix;
        if (door(w) < 80) return "The door isn't open.";
        if (twice) return `The dial stood still at ${twice.no} twice. A number that was wrong once needs no second try.`;
        if (w.dial?.zero && shown === String(n + 1) && !dialled(w).some(x => x.hand)) return undefined; // it tried the 0 where the dial starts as well
        if (!n || dialled(w).some(x => x.hand)) return n ? "A hand turned the dial. The motor has to do it." : "The dial didn't stand still at any number for a quarter of a second.";
        return shown !== String(n) ? `The lights show ${shown || "nothing"}, but the dial stood still at ${n} number${n === 1 ? "" : "s"} for a quarter of a second.` : undefined;
      },
    },
  ],
});
export default safe;
