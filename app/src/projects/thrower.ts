import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { Thrown } from "../sim/throws";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * Two wheels lie flat, side by side, 2 holes apart, and turn opposite ways. An arm pushes a ball along two rails into the
 * gap. The ball is a little thicker than the gap, so the tyres grip it and throw it forward. It leaves level with the floor,
 * so it always falls for the same time, and the distance grows evenly with the speed.
 *
 * Both plates lie with their long side across (z). The wheels stand at z −4 and 5, so the ball flies along z 0.5.
 */
const UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], RIGHT: V3 = [1, 0, 0], LEFT: V3 = [-1, 0, 0], BACK: V3 = [0, 0, -1], FRONT: V3 = [0, 0, 1];
/** The upper plate, and the middle of the ball where the ends of the rails meet. */
const DECK = 14.5, BALL: V3 = [1.5, DECK + 1.75, 0.5];
/** The wheels and their motors: x of both, z of the wheel, z of the motor. */
const FORE = 4, SIDES: [z: number, m: number, port: string][] = [[-4, -7, "A"], [5, 8, "B"]];
const ALONG = orient(RIGHT, BACK), PLATE = orient(FRONT, RIGHT), HANG = orient(RIGHT, FRONT), UPRIGHT: V3 = [Math.PI / 2, 0, 0];
/** The face of the sensor: all distances count from here. */
const ZERO = 6.45, BOX = { x: 10, y: 4, z: 8 };
const PLACES = [65, 95, 130].map(mm => ({ name: `${mm / 10} cm`, mm }));
const FOUR = [1, -1].flatMap(s => [-4, 4].map((x): [number, 1 | -1] => [x, s as 1 | -1]));
/** A long pin along z with its ring on the outside. */
const FROM_OUTSIDE = (s: number): V3 => (s > 0 ? [Math.PI, 0, 0] : [0, 0, 0]);

/** Where a ball came down, in words. */
const where = (t: Thrown) => t.in ? "in the box" : t.mm < t.box[0] ? `${Math.max(1, Math.round(t.box[0] - t.mm))} mm in front of the box` : t.mm > t.box[1] ? `${Math.max(1, Math.round(t.mm - t.box[1]))} mm behind the box` : "beside the box";
const thrown = (w: World) => w.throws!.list;
const NONE = "No ball has come down yet. The wheels have to turn opposite ways before the arm pushes the ball, and the program has to wait until it has landed.";
/** The hand comes only while the arm is out of the way. */
const HAND = "The hand brings the ball back once the arm is at 0 again.";
/** A ball that the arm has flung away backwards: faster wheels don't help. One that only drops off the rails is still this near to the line, in mm. */
const astray = (w: World) => thrown(w).some(t => t.mm < -10) ? "A ball didn't fly towards the box. The arm should go to 65 to push it between the wheels, and then back to 0." : undefined;
/** What is wrong, but first of all whether the arm has pushed without a ball: then nobody can say which throw is missing. */
const orEmpty = (w: World, wrong: string | undefined) => {
  const { list, pushes } = w.throws!;
  return astray(w) ?? (wrong && list.length && list.length < pushes ? `The arm pushed ${pushes} times, but only ${list.length === 1 ? "1 ball" : `${list.length} balls`} came down. The wheels have to be fast enough to throw it. Wait after each throw until the ball has landed and the hand has brought it back.` : wrong);
};

const THROW = `async def throw(speed):
    motor.run(port.A, -speed)
    motor.run(port.B, speed)
    await runloop.sleep_ms(1500)  # the wheels get up to speed
    await motor.run_to_absolute_position(port.C, 65, 500)
    await motor.run_to_absolute_position(port.C, 0, 500)
    motor.stop(port.A)
    motor.stop(port.B)
    await runloop.sleep_ms(2000)  # arm at 0: the ball comes back
`;

export const thrower = robot({
  id: "thrower", name: "Ball thrower", time: "about 50 min", level: "Beginner+", engine: "dynamic",
  blurb: "Two wheels grip a ball and throw it into a box. How fast do they have to turn?",
  build: b => {
    b.step("Foot, hub and sensor", "The hub and the distance sensor stand on a wide plate.",
      ["Lay a base plate 11×19 down, a short side towards you. The robot will throw to the right. Left and right are always as you see it from this side.",
        "Hold the hub with its lights up and its USB socket to the back. Push a grey corner with 4 pins into its front end and another one into its back end: into the lowest and the highest hole of the right-hand column. Their other pins point down.",
        "Press the hub with its corners onto the plate, the corners in the 4th row of holes from the left edge. 4 rows stay free in front of the hub and 4 behind it.",
        "Push the other two corners into the ends of the distance sensor, their other pins pointing down.",
        "Press the sensor onto the plate, its eyes to the right and the corners in the 3rd row from the right edge. 6 rows stay free in front of it and 6 behind it."],
      { check: "The sensor looks out over the right edge of the plate. The hub sticks out 2 holes on the left." });
    b.add("frame", [0, 0.5, 0], { rot: PLATE, args: { l: 19, w: 11 } }, "foot");
    for (const s of [1, -1]) b.add("cornerPins", [-2, 1.5, 6 * s], { rot: orient(s > 0 ? LEFT : RIGHT, UP) });
    b.add("hub", [-4, 3, 0], { rot: orient(BACK, UP) }, "hub");
    for (const s of [1, -1]) b.add("cornerPins", [3, 1.5, 4 * s], { rot: orient(s > 0 ? LEFT : RIGHT, UP) });
    b.add("distance", [5.65, 2.5, 0], { args: { port: "D" } }, "eyes");

    b.step("Upper plate", "The ball will start from the second plate, 12 cm above the floor. Build it on the table beside the lower one. The picture shows where it will go.",
      ["Push a black pin into the 2nd and the 4th hole of both short edges of the other base plate 11×19.",
        "Push the long end of a long pin through the corner hole of each azure L-beam 3×5, up to its ring. Two of them are mirror images of the other two: lay them down in pairs, short sides pointing towards each other, and push all the pins in from above.",
        "Press the L-beams onto the short edges of the plate: the long pin goes into the first or the last hole, and the end of the short side goes onto the black pin. All long sides point down."],
      { check: "The plate stands on the table like a low bench. The short end of a long pin looks out at each corner." });
    b.add("frame", [0, DECK, 0], { rot: PLATE, args: { l: 19, w: 11 } }, "deck");
    for (const [x, s] of FOUR) b.pin([x / 2, DECK, 9.5 * s]).add("longPin", [x, DECK, 10 * s], { rot: FROM_OUTSIDE(s) }).add("lbeam", [x, DECK, 10 * s], { rot: orient(x > 0 ? LEFT : RIGHT, DOWN), args: { a: 3, b: 5, color: C.azure } }, x > 0 && s > 0 ? "corner" : undefined);

    const legs = (s: 1 | -1) => {
      for (const x of [-4, 4]) {
        b.add("longPin", [x, 0.5, 10 * s], { rot: FROM_OUTSIDE(s) }).beam(1, [x, 0.5, 10 * s]).beam(15, [x, 0.5, 11 * s], orient(UP, LEFT), C.black, `leg${s > 0 ? "Front" : "Back"}${x > 0 ? "Right" : "Left"}`);
        for (const y of [2, 4]) b.pin([x, DECK - y, 10.5 * s]);
      }
    };
    b.step("Back legs", "Two long beams join the plates at the back.",
      ["Push the long end of a long pin through a black Beam 1, up to its ring. Push it into the first of the five holes in the back edge of the lower plate. Push another one with a Beam 1 into the last hole.",
        "From outside, push a black pin into the 3rd and the 5th hole of the long side of both back L-beams. The corner hole is the 1st.",
        "Hold the upper plate over the lower one. Press a black Beam 15 onto the pins at each back corner: the top hole onto the long pin of the upper plate, and the lowest hole onto the long pin of the lower one."],
      { check: "Each leg sits on four pins. Lay everything on its back legs until the front legs are on." });
    legs(-1);
    b.step("Front legs", "The same at the front.",
      ["Put the long pins with a Beam 1 into the first and the last hole of the front edge of the lower plate, and the black pins into the front L-beams, from outside.",
        "Press the two other black Beams 15 onto the pins from the front."],
      { check: "Stand the robot on the table and push gently against the upper plate. Nothing folds or swings.", tip: "<b>More than one pin at each corner.</b> On one pin each, the legs would lean over together like a folding chair. Each L-beam has two pins in the plate and three in the leg, and that makes the corner stiff." });
    legs(1);

    b.step("Wheel motors", "A medium motor hangs under the front and one under the back of the upper plate, their rotors down.",
      ["Both motors have their cables to the left, and their rotors go under the 2nd row of holes from the right edge. Count only the holes that go straight down: the front rotor goes under the first one from the front, the back rotor under the second one from the back.",
        "Back motor: from below, push four black pins into the plate. One goes behind the hole for the rotor, one in front of it, one to the right of it and one 7 holes to the left of it.",
        "Front motor: only two pins, one behind the hole for the rotor and one 7 holes to the left of it.",
        "Hold the upper plate from above and press the motors onto the pins."],
      { check: "From above you can see through the plate into the cross hole of each motor." });
    for (const [, m, port] of SIDES) {
      for (const [x, z] of m < 0 ? [[FORE, m - 1], [FORE, m + 1], [FORE + 1, m], [FORE - 7, m]] : [[FORE, m - 1], [FORE - 7, m]]) b.pin([x, DECK - 0.5, z], "y");
      b.add("motorM", [FORE, DECK - 3.5, m], { rot: HANG, args: { port } }, `motor${port}`);
    }

    b.step("Large gears", "A gear with 36 teeth on each motor, and a place for each wheel.",
      ["From above, push a grey Axle 5 through the plate into each motor, until 1 hole of it stays above the plate. Press a gear with 36 teeth onto it.",
        "The wheels will stand 3 holes further in than the motors. Under each of these two places, a yellow Beam 3 gives the wheel's axle a second hole.",
        "Push two black pins up into the plate, 1 and 2 holes to the left of the place. Press a yellow Beam 3 onto them, its last hole under the place for the wheel."],
      { check: "Each gear turns with its motor and doesn't rub on the plate. If it rubs, pull it up a little." });
    for (const [z, m, port] of SIDES) {
      b.axle(5, [FORE, DECK - 1, m], "y").add("gear", [FORE, DECK + 1, m], { rot: UPRIGHT, args: { teeth: 36 } }, `large${port}`);
      for (const x of [FORE - 2, FORE - 1]) b.pin([x, DECK - 0.5, z], "y");
      b.beam(3, [FORE - 2, DECK - 1, z], ALONG, C.yellow, `under${port}`);
    }

    b.step("Rails", "Two rails will lead the ball between the wheels.",
      ["The back rail lies on the row of holes just behind the middle row. Push black pins into the 1st and the last hole of a magenta Beam 5, and into the 1st and the 3rd hole of another one.",
        "Press the first beam onto the plate, its left end in the 3rd row from the left edge and its holes up. Press the second one on to the right of it, end to end. It sticks out 1 hole over the right edge.",
        "Do the same for the front rail. 2 rows stay free between the rails."],
      { check: "Put a white ball from the set on the rails, where the ends of the beams meet. The ends are round, so there is a small dip, and the ball lies still in it. Then take it off again." });
    for (const z of [-1, 2]) {
      b.beam(5, [-3, DECK + 1, z], ALONG, C.magenta, z < 0 ? "railBack" : "railFront").beam(5, [2, DECK + 1, z], ALONG, C.magenta, z < 0 ? "railBackEnd" : "railFrontEnd");
      for (const x of [-3, 1, 2, 4]) b.pin([x, DECK + 0.5, z], "y");
    }

    b.step("Wheels", "Two wheels lie flat above the plate, with a gap of 16 mm between them.",
      ["Push a grey Axle 5 into each 56 mm wheel, so that it ends level with the hub of the wheel. Slide a gear with 12 teeth onto it, up to the wheel.",
        "Put the axles through the plate and the yellow beams, so that the teeth of the small gears go between the teeth of the large ones.",
        "Push a half bush onto each axle from below."],
      { mechanism: "gearup", check: "Turn a large gear once. Its wheel turns three times.", tip: "<b>A narrow gap and a fast tyre.</b> The ball is 19 mm thick, so the soft tyres press on it from both sides and pull it along. 36 teeth drive 12: the wheels turn three times as fast as the motors." });
    for (const [z, , port] of SIDES) {
      b.axle(5, [FORE, DECK + 0.5, z], "y").add("halfBush", [FORE, DECK - 1.75, z], { rot: UPRIGHT });
      b.add("gear", [FORE, DECK + 1, z], { rot: UPRIGHT, args: { teeth: 12 } }, `small${port}`);
      b.add("wheel", [FORE, DECK + 2.45, z], { rot: UPRIGHT, args: { d: 56, w: 14 } }, `wheel${port}`);
    }

    b.step("Arm", "A large motor turns an arm that pushes the ball.",
      ["Find the 3rd hole of the back rail from the left. The rotor of the large motor goes under it, the cable to the left.",
        "From below, push three black pins into the plate: one 2 holes in front of that place, one 2 holes behind it and one just to the right of it. Press the large motor onto them.",
        "Turn the rotor until the mark on it is in line with the one on the motor. That is the motor's zero.",
        "Push a red Axle 6 from above through the rail and the plate into the motor, until 1 hole of it stays above the rail.",
        "Press the cross hole of a yellow L-beam 2×4 onto it. The long side lies across both rails, and the short side points to the left."],
      { check: "Put the ball back and turn the arm slowly by hand. The arm pushes the ball to the right until the wheels take hold of it." });
    b.add("motorL", [-1, DECK - 3.5, -1], { rot: HANG, args: { port: "C" } }, "motorC");
    for (const [x, z] of [[-1, 1], [-1, -3], [0, -1]]) b.pin([x, DECK - 0.5, z], "y");
    b.axle(6, [-1, DECK - 0.5, -1], "y");
    b.add("lbeam", [-1, DECK + 2, 2], { rot: orient(LEFT, BACK), args: { a: 2, b: 4, color: C.yellow } }, "arm");

    b.add("ball", BALL, { prop: true }, "ball");
    b.add("box", [ZERO + PLACES[0].mm / 8 + BOX.x / 2, BOX.y / 2, 0.5], { args: BOX, prop: true }, "box");
    b.add("ruler", [ZERO, 0, 7], { args: { cm: 25 }, prop: true }, "ruler");
  },
  throws: { ask: "Box at", ball: "ball", box: "box", zero: ZERO, places: PLACES, back: { C: [-15, 15] } },
  camera: { pos: [36, 40, 42], target: [2, 9, 0] },
  programCamera: { pos: [36, 52, 53], target: [15, 5, 1] },
  done: "Every part is in. Put the ball on the rails and turn the arm by hand, to see how the ball gets to the wheels. For the real robot you need a small box without a lid, about 8 cm long and 3 cm high, and a ruler. Lay the ruler with its 0 under the front of the sensor and stand the box 6.5 cm away. Somebody has to bring the ball back between two throws: change 2000 in the programs to 8000, and wait until the wheels stand still. Keep fingers and hair away from the turning wheels, and never aim at a face.",
  controls: [
    { port: "A", label: "Back wheel, motor A", min: -360, max: 0, from: "Wheels" }, { port: "B", label: "Front wheel, motor B", min: 0, max: 360, from: "Wheels" },
    { port: "C", label: "Arm, motor C", min: 0, max: 65, from: "Arm" },
  ],
  demos: [
    { caption: "Both wheels pull the ball to the right. For that, one turns clockwise and the other one anticlockwise.", code: "motor.run(port.A, -300)\n    motor.run(port.B, 300)\n    await runloop.sleep_ms(3000)\n    motor.stop(port.A)\n    motor.stop(port.B)", from: "Wheels" },
  ],
  components: [
    { name: "Hub", group: "Stand", job: "The computer and battery. It is heavy and stands low, so the robot doesn't tip over.", tags: ["hub"] },
    { name: "Upper plate", group: "Stand", job: "Holds the wheels and the rails 12 cm above the floor. The higher it is, the longer the ball falls and the further it gets.", tags: ["deck"] },
    { name: "Back motor", group: "Wheels", port: "A", job: "Turns the back wheel. It runs backwards.", tags: ["motorA"] },
    { name: "Front motor", group: "Wheels", port: "B", job: "Turns the front wheel. It runs forwards.", tags: ["motorB"] },
    { name: "Wheels", group: "Wheels", job: "Their tyres grip the ball and throw it. Three turns for each turn of the motors.", tags: ["wheelA", "wheelB"] },
    { name: "Rails", group: "Arm", job: "Lead the ball between the wheels. It waits in the dip where the beams meet.", tags: ["railBack", "railFront", "railBackEnd", "railFrontEnd"] },
    { name: "Arm motor", group: "Arm", port: "C", job: "Swings the arm to the right and back again.", tags: ["motorC"] },
    { name: "Arm", group: "Arm", job: "Pushes the ball into the gap between the wheels.", tags: ["arm"] },
    { name: "Distance sensor", group: "Stand", port: "D", job: "Measures how far away the box is.", tags: ["eyes"] },
  ],
  readouts: w => { const t = w.throws?.list, last = t?.[t.length - 1]; return [{ label: "Last throw", value: last ? `${Math.round(last.mm)} mm, ${where(last)}` : "none yet" }]; },
  programs: [
    {
      title: "One throw", goal: "The ball lands in the box.",
      desc: "First the two wheels get up to speed, one forwards and one backwards. Then the arm pushes the ball between them. They grip it, and it leaves a little slower than the tyres move. Try SPEED = 400 and SPEED = 900. A ball that misses leaves a spot with its number on the floor, and one beside the ruler, where you can read how far it got.",
      ideas: ["motor speed", "waiting", "one after the other"],
      uses: [{ sig: "motor.run(port.A, -SPEED)", desc: "turn backwards until the program says something else. SPEED is in degrees a second" }, { sig: "motor.run_to_absolute_position(port.C, 65, 500)", desc: "swing the arm to 65 degrees. With 0 it goes back" }],
      code: `from hub import port
import motor, runloop

SPEED = 650

async def main():
    motor.run(port.A, -SPEED)
    motor.run(port.B, SPEED)
    await runloop.sleep_ms(1500)  # the wheels get up to speed
    await motor.run_to_absolute_position(port.C, 65, 500)
    await motor.run_to_absolute_position(port.C, 0, 500)
    motor.stop(port.A)
    motor.stop(port.B)
    await runloop.sleep_ms(1000)  # the ball lands

runloop.run(main())
`,
      check: w => { const last = thrown(w).at(-1); return !last ? NONE : last.mm < 0 && astray(w) ? astray(w) : last.in ? undefined : `The ball came down ${where(last)}. ${last.mm < last.box[0] ? "The wheels should turn faster." : last.mm > last.box[1] ? "The wheels should turn more slowly." : ""}`.trim(); },
    },
    {
      title: "Too short, too far", goal: "The first ball lands in front of the box, the second one behind it, and the third one in it.",
      desc: "How do you find the right speed? Throw once too short and once too far. The right speed must be somewhere between the two, so the third throw uses the middle. If that misses too, you know which half to try next. After the run, the spots 1 and 2 beside the ruler show where the first two balls landed. You need these numbers for the next program.",
      ideas: ["function", "average", "trying out"],
      uses: [{ sig: "await throw(SHORT)", desc: "one whole throw with this speed. It is written once, under def, and used three times" }, { sig: "(SHORT + FAR) // 2", desc: "the number in the middle between the two. // divides and leaves off what is after the point" }],
      code: `from hub import port
import motor, runloop

SHORT = 400     # degrees a second
FAR = 900

${THROW}
async def main():
    await throw(SHORT)
    await throw(FAR)
    await throw((SHORT + FAR) // 2)

runloop.run(main())
`,
      check: w => orEmpty(w, (() => {
        const [a, b, c] = thrown(w);
        if (!a) return NONE;
        if (a.in || a.mm >= a.box[0]) return `The first ball came down ${where(a)}. It should be too short, so throw it more slowly.`;
        if (!b) return `There was only one throw. The second one should go too far. ${HAND}`;
        // the box at the last place is too far away for the fastest wheels
        if (b.mm <= b.box[1] && b.box[0] > PLACES[1].mm + 10) return `The wheels can't throw over the box when it is this far away. Choose “${PLACES[0].name}” or “${PLACES[1].name}” under the picture.`;
        if (b.in || b.mm <= b.box[1]) return `The second ball came down ${where(b)}. It should go too far, so throw it faster.`;
        if (!c) return `There were only two throws. The third one should land in the box. ${HAND}`;
        return c.in ? undefined : `The third ball came down ${where(c)}. Try a speed between that one and the throw on the other side of the box.`;
      })()),
    },
    {
      title: "Measure and throw", goal: "Three throws and three hits. After each hit the box stands somewhere else.",
      desc: "The ball always falls for the same time, about a sixth of a second, however fast it flies. In that time a faster ball gets further. So the distance grows evenly with the speed: from 400 to 900 degrees a second, each millimetre further needs about 4 degrees a second more. The program works this out from the two throws of the last program, and the sensor tells it how far away the box is. Your real robot throws a little differently, so put your own two measurements into SHORT and FAR.",
      ideas: ["sensor", "calculating", "function"],
      uses: [{ sig: "distance_sensor.distance(port.D)", desc: "millimetres to the front of the box" }, { sig: "SHORT[0], SHORT[1]", desc: "the first number of the pair is the speed, and the second one is the distance" }, { sig: "return round(…)", desc: "give back a whole number, because motors want one" }],
      code: `from hub import port
import distance_sensor, motor, runloop

SHORT = (400, 56)      # the speed, and where the ball landed in mm
FAR = (900, 179)
MIDDLE = 40            # from the front of the box to its middle

def speed_for(mm):
    more = (FAR[0] - SHORT[0]) / (FAR[1] - SHORT[1])     # for each mm
    return round(SHORT[0] + (mm - SHORT[1]) * more)

${THROW}
async def main():
    for n in range(3):
        mm = distance_sensor.distance(port.D)
        speed = speed_for(mm + MIDDLE)
        print("The box is", mm, "mm away. Speed:", speed)
        await throw(speed)

runloop.run(main())
`,
      check: w => orEmpty(w, (() => {
        const all = thrown(w), miss = all.findIndex(t => !t.in);
        if (!all.length) return NONE;
        if (miss >= 0) return `Ball ${miss + 1} came down ${where(all[miss])}. All of them should be in it.`;
        if (all.length < 3) return `${all.length === 1 ? "There was only one hit" : "There were only two hits"}. It should be three. ${HAND}`;
        const places = new Set(all.map(t => Math.round(t.box[0] / 10))).size;
        return places < 3 ? "The box stood in the same place more than once. Choose “moves after a hit” under the picture." : undefined;
      })()),
    },
    {
      title: "Your own game", type: "Sandbox", goal: "No goal. Stand the box where you like and hit it.",
      desc: "Choose a place for the box with the buttons under the picture and guess the speed. The box stays there until you choose something else. How many balls do you need? With the real robot you can stand several cups at different distances and give each one its own points.",
      ideas: ["list", "for", "trying out"],
      uses: [{ sig: "for speed in SPEEDS:", desc: "take the numbers of the list one after the other" }],
      code: `from hub import light_matrix, port
import motor, runloop

SPEEDS = [500, 600, 700]     # one throw for each number

${THROW}
async def main():
    n = 0
    for speed in SPEEDS:
        n = n + 1
        light_matrix.write(str(n))
        await throw(speed)

runloop.run(main())
`,
    },
  ],
});
export default thrower;
