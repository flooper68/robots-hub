import * as THREE from "three";
import type { Model } from "../library/build";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { grams } from "../verify/weights";
import { robot } from "./build";

/**
 * A barrier across a small ramp. The hub lies on the table with a frame on it and the motor on the frame. The arm
 * turns on the motor's rotor beside the hub (layer z = 5): the long side points forwards, the short one carries two
 * wheels as its counterweight. A ball on the ramp comes from the left, past the sensor at the front of the hub, and
 * leans on the arm's stop until the arm goes up.
 *
 * The sensor must see who comes and nothing else. So the stop is on the outside of the arm, 4.5 holes to the side of
 * the nearer eye, and the board begins at the sensor's foot: an edge further out would throw the sound straight back.
 *
 * Balance, in grams × holes from the pivot: Beam 15 3.6 × 4, Beam 13 3.12 × 15, stop 2.4 × 16, their pins 13.6,
 * together 113; two wheels with their axle and bushes 37.5 × 3 and the Beam 3 with its pin 1.8, together 114. Without
 * the counterweight the motor would hold 0.89 N·cm.
 * The pivot is 7.5 up: the wheels reach 3 + 3.5 holes below it when the arm is up, so 1 hole stays free.
 */
const X = 4, Y = 7.5; // the pivot
const ARM = 5, FAR = 6, STOP = 7; // the layers of the arm, its far half and the stop, along z
const WEIGHT = -3, STOP_X = 16; // where the wheels and the stop are, in holes from the pivot
const RAMP = { x: 16.8, z: -1.8, long: 40, wide: 12.4, thick: 0.6, lean: (4.5 * Math.PI) / 180 };
const RAMP_Y = (RAMP.long / 2) * Math.sin(RAMP.lean) + (RAMP.thick / 2) * Math.cos(RAMP.lean); // its lower edge lies on the table
/** Height of the ramp's surface at z. */
const surface = (z: number) => RAMP_Y + RAMP.thick / 2 / Math.cos(RAMP.lean) - (z - RAMP.z) * Math.tan(RAMP.lean);
const BALL = 19 / 16, BALL_Z = -19;

/** How far the arm is up, in degrees. The motor's own angle goes down when the arm goes up. */
const up = (w: World) => -(w.hub.angles().A ?? 0);
/** What the arm's parts weigh together, and how far from the pivot they act, in mm, measured level with the table. */
const side = (w: World, m: Model, title: string[]) => {
  const { placements: P, steps } = m.project; let g = 0, gx = 0;
  for (const p of P) {
    if (!title.includes(steps[p.step].title) || (p.pos[0] === X && p.part !== "beam")) continue; // the axle and its bush sit in the pivot
    const g1 = grams(p), x = p.pos[0] + (p.part === "beam" ? (+p.args!.n - 1) / 2 : 0) - X;
    g += g1; gx += g1 * x;
  }
  const mm = Math.abs((gx / g) * 8 * Math.cos((up(w) * Math.PI) / 180));
  return `${g.toFixed(1)} g × ${mm.toFixed(1)} mm = ${(g * mm).toFixed(0)}`;
};
const ballZ = (w: World, m: Model) => new THREE.Vector3(...m.project.placements[m.tags.ball].pos).applyMatrix4(w.propMatrix(m.tags.ball) ?? new THREE.Matrix4()).z;
/** Every program lets the ball through and leaves the gate shut. */
const passed = (w: World, m: Model) => (ballZ(w, m) < STOP + 2 ? "The ball is still behind the gate." : Math.abs(up(w)) > 3 ? `The arm stopped ${Math.round(up(w))}° up.` : undefined);
/** A ball that was held rolls off from standstill and gets to z = 69 at most; one that never stopped has rolled past 90 by the end. */
const held = (w: World, m: Model) => passed(w, m) ?? (ballZ(w, m) > 80 ? "The ball rolled through without waiting at the gate." : undefined);

const PRE = "from hub import port, sound\nimport distance_sensor, motor, runloop\n\nUP = -85      # degrees: this way the arm goes up\n\n";
const SEES = `def someone_there():
    mm = distance_sensor.distance(port.C)
    return 0 < mm < 150      # -1 means it sees nothing

`;
const EMPTY = `async def until_empty():
    empty = 0                        # how long the road has been empty
    while empty < 1000:
        await runloop.sleep_ms(100)
        empty = 0 if someone_there() else empty + 100

`;

export const gate = robot({
  id: "gate", name: "Level-crossing gate", time: "about 30 min", level: "Beginner", engine: "dynamic",
  blurb: "A 20 cm barrier that two wheels hold in balance, and a sensor that opens it for whoever comes.",
  build: b => {
    b.step("Frame on the hub", "The hub is the foot. A frame on top of it will carry the motor.",
      ["Lay the hub flat, light matrix up, the Bluetooth button to the front.", "Push a black pin into each of the four holes in the corners of its top.", "Press the magenta frame 7×11 onto the four pins."],
      { check: "The frame lies flat on the hub, with its edges in line.", tip: "<b>The heaviest part at the bottom.</b> The hub weighs more than everything else together, so the gate stands firmly without a floor plate." });
    b.add("hub", [0, 2, 0], {}, "hub");
    for (const x of [-5, 5]) for (const z of [-3, 3]) b.pin([x, 4, z], "y");
    b.add("frame", [0, 4.5, 0], { rot: [-Math.PI / 2, 0, 0], args: { l: 11, w: 7 } }, "deck");

    b.step("Motor", "The motor lies along the right side, its rotor facing out.",
      ["Push a long pin through each end hole of the azure Beam 7, so that 1 hole sticks out on both sides.", "Lay the beam on the right side of the frame and press its pins into the second hole from the front and the second from the back.", "Press the medium motor down onto the two pins: white end to the front, rotor facing out to the right. The pins go into the row of holes nearest the rotor."],
      { check: "The motor sits tight, and the rotor turns without touching the frame.", tip: "<b>One hole higher.</b> The beam under the motor is there for the counterweight. When the arm is up, the wheels hang below the rotor, and without the beam they would scrape the table." });
    b.beam(7, [-3, 5.5, 3], [-Math.PI / 2, 0, 0], PLASTIC.azure, "riser");
    for (const x of [-3, 3]) b.add("longPin", [x, 5.5, 3], { rot: [Math.PI / 2, 0, 0] });
    b.add("motorM", [X, Y, 3.5], { args: { port: "A" } }, "motor");

    b.step("Distance sensor", "The gate's eyes, at the front of the hub.",
      ["At the front end of the hub, push 2 black pins into each of its two columns of holes: the top hole and the middle one.", "Press the stem of a black T-beam onto each pair of pins, with the crossbar on top. It ends level with the top of the hub.", "Push a black pin into the outer hole of each crossbar.", "Press the back of the distance sensor onto these two pins."],
      { check: "The sensor looks straight ahead and is about 2 holes off the table, high enough to look over the edge of a board. Its cable has room between the two T-beams.", tip: "<b>Two eyes.</b> One sends out a sound too high to hear, the other listens for the echo. The time in between tells how far away something is. It can't measure anything closer than 5 cm." });
    for (const s of [-1, 1]) {
      b.pin([5.5, 2.5, s * 2], "x").pin([5.5, 1.5, s * 2], "x");
      b.add("tbeam", [6, 3.5, s * 2], { rot: orient([0, -1, 0], [0, 0, 1]) }, s < 0 ? "teeA" : "teeB");
      b.pin([6.5, 3.5, s * 3], "x");
    }
    b.add("distance", [9.65, 3.5, 0], { args: { port: "C" } }, "sensor");

    b.step("Arm on its pivot", "The first half of the arm swings on the motor's axle.",
      ["Push an Axle 5 into the cross hole in the middle of the rotor, until 2 holes of it stick out.", "Hang a black Beam 15 on the axle by its fourth hole, the long side to the front.", "Slide a bush onto the end of the axle, so that the beam can't fall off. Leave it loose enough to swing."],
      { mechanism: "lever", check: "Let go of the beam: the long side drops. Nothing locks it to the motor yet, and that is right for now.", tip: "<b>A round hole on a cross axle</b> turns freely. That makes this the place to feel the balance, before the motor takes over." });
    b.axle(5, [X, Y, 4]).bush([X, Y, 6]);
    b.beam(15, [X + WEIGHT, Y, ARM], [0, 0, 0], PLASTIC.black, "arm");

    b.step("Long side", "The arm gets its full length, and a stop that hangs down from it.",
      ["Push 2 black pins into the outside of the Beam 15, at its front end: in the last hole and the last but two.", "Press the azure Beam 13 onto them with its first and third holes. It carries on to the front.", "Push 3 black pins into the outside of the Beam 13, in its seventh, eighth and ninth holes.", "Press the grey H-frame onto them with the three holes of its top row, so that it hangs down on the outside."],
      { check: "The two beams are in one line. Lift the end of the arm with one finger and feel what it weighs there, then lift it close to the motor.", tip: "<b>Weight times distance.</b> The arm weighs only 10 grams, but they act 90 mm from the pivot on average: 10 × 90 is about 900. It is this number that has to be matched on the other side." });
    for (const x of [9, 11]) b.pin([X + x, Y, 5.5]);
    b.beam(13, [X + 9, Y, FAR], [0, 0, 0], PLASTIC.azure, "far");
    for (const x of [-1, 0, 1]) b.pin([X + STOP_X + x, Y, 6.5]);
    b.add("hframe", [X + STOP_X, Y - 2, STOP], {}, "stop");

    b.step("Counterweight", "Two wheels on the short side hold up the whole long side.",
      ["Push a black pin into the outside of the Beam 15, in the second hole from the back end. Press a yellow Beam 3 onto it by its middle hole, in line with the long beam.", "Push an Axle 6 through the last holes of both beams, so that half a hole sticks out on the inside, towards the motor. Put a half bush on that end.", "From the outside, slide on a half bush, a 56 mm wheel, a bush and the second wheel."],
      { mechanism: "balance", check: "Hold the arm level and let go: it stays about where you leave it.", tip: "<b>Less distance, more weight.</b> The wheels sit only 24 mm from the pivot, so they have to weigh more: 38 g with everything that holds them. 38 × 24 is about 910, nearly the 900 of the long side. The Beam 3 makes the hole for the axle twice as deep, so the wheels don't droop." });
    b.pin([X + WEIGHT + 1, Y, 5.5]).beam(3, [X + WEIGHT, Y, ARM + 1], [0, 0, 0], PLASTIC.yellow, "sleeve");
    b.axle(6, [X + WEIGHT, Y, 7]).add("halfBush", [X + WEIGHT, Y, 4.25]).add("halfBush", [X + WEIGHT, Y, 6.75]);
    b.add("wheel", [X + WEIGHT, Y, 7.5], { args: { d: 56, w: 14 } }, "weightA").bush([X + WEIGHT, Y, 8.5]);
    b.add("wheel", [X + WEIGHT, Y, 9.5], { args: { d: 56, w: 14 } }, "weightB");

    b.step("Lock the arm to the motor", "Now the arm turns with the rotor.",
      ["Take the bush off and pull the arm off its axle.", "Turn the rotor until two of its four round holes are level with the axle, one in front of it and one behind. Push a black pin into each of these two.", "Hold the arm level and press it back on: its fourth hole on the axle, the third and the fifth on the pins.", "Push the bush back on, up to the beam."],
      { check: "Turn the arm up by hand until it is nearly upright: the wheels pass beside the hub and don't touch the table.", tip: "<b>What the motor is spared.</b> Without the wheels it would have to hold 0.9 N·cm all the time the gate is shut, about a tenth of all it can. With them almost nothing is left, and its strength is free for moving the arm." });
    for (const x of [-1, 1]) b.pin([X + x, Y, 4.5]);

    b.add("block", [RAMP.x, RAMP_Y, RAMP.z], { rot: [RAMP.lean, 0, 0], args: { x: RAMP.wide, y: RAMP.thick, z: RAMP.long, color: PLASTIC.wood }, prop: true }, "ramp");
    b.add("ball", [X + STOP_X, surface(BALL_Z) + BALL / Math.cos(RAMP.lean) + 0.02, BALL_Z], { prop: true }, "ball");
  },
  camera: { pos: [40, 36, 62], target: [12, 7, 2] },
  done: "Every part is in. For the road, take a flat board or stiff cardboard, about 32 cm long, 10 cm wide and 5 mm thick. Push its long edge up against the sensor, with the right end on the table about 10 cm past the arm and the left end on a book 2.5 cm thick. Roll a ball down it, 7 cm from the sensor: it passes the sensor and stops at the gate. A ball is small for the sensor: if it misses it, use your hand. Set the arm level by hand before you press Run, because the programs count from where it is. To feel what the wheels do, pull the arm off the motor, take the two pins out and one wheel off, and hang the arm on its axle again.",
  controls: [{ port: "A", label: "Arm, motor A", min: -85, max: 0, from: "Lock the arm to the motor" }],
  demos: [
    { from: "Lock the arm to the motor", caption: "The motor turns 85° and the arm goes up. It doesn't have to lift the arm's weight: the wheels go down as the long side goes up.", code: "await motor.run_for_degrees(port.A, -85, 170)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, 85, 170)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery, and the heavy foot everything stands on.", tags: ["hub"] },
    { name: "Frame", group: "Body", job: "Carries the motor on top of the hub. The beam between them lifts the motor by one more hole.", tags: ["deck", "riser"] },
    { name: "Arm motor", group: "Gate", port: "A", job: "Turns the arm up and down, and holds it where it stops." },
    { name: "Arm", group: "Gate", job: "25 holes long, 20 cm. It turns about its fourth hole.", tags: ["arm", "far"] },
    { name: "Stop", group: "Gate", job: "Hangs down from the arm to where a ball can't roll under it.", tags: ["stop"] },
    { name: "Counterweight", group: "Gate", job: "Two wheels on the short side. Their weight times their distance is the same as on the long side.", steps: ["Counterweight"] },
    { name: "Distance sensor", group: "Senses", port: "C", job: "Looks across the road a little before the gate and sees who is coming." },
  ],
  free: ["weightA"],
  readouts: (w, m) => [
    { label: "Arm up", value: `${Math.max(0, Math.round(up(w)))}°` },
    { label: "Long side", value: side(w, m, ["Arm on its pivot", "Long side"]) },
    { label: "Wheels", value: side(w, m, ["Counterweight"]) },
  ],
  programs: [
    {
      title: "Up and down", goal: "The ball gets through, and the gate is shut again.", desc: "Open, wait two seconds, close. The gate doesn't look yet: it opens whether somebody is there or not.",
      ideas: ["await", "negative numbers"],
      uses: [{ sig: "motor.run_for_degrees(port, degrees, velocity)", desc: "turn by this much; minus is the other way, here up" }],
      code: `${PRE}async def main():
    await runloop.sleep_ms(1500)                       # the ball rolls to the gate
    await motor.run_for_degrees(port.A, UP, 170)
    await runloop.sleep_ms(2000)
    await motor.run_for_degrees(port.A, -UP, 170)
    print("shut again")

runloop.run(main())
`,
      check: passed,
    },
    {
      title: "Open for whoever comes", goal: "Open when something comes, and shut only when it has gone.", desc: "The sensor decides. The gate waits until it sees something closer than 15 cm, opens, and closes when it has seen nothing for a whole second.",
      ideas: ["function", "while", "sensor"],
      uses: [{ sig: "distance_sensor.distance(port)", desc: "millimetres to what is in front, -1 when it sees nothing" }, { sig: "runloop.until(function)", desc: "wait until the function says True" }],
      code: `${PRE}${SEES}${EMPTY}async def main():
    await runloop.until(someone_there)
    print("someone is", distance_sensor.distance(port.C), "mm away")
    await motor.run_for_degrees(port.A, UP, 170)
    await until_empty()
    await motor.run_for_degrees(port.A, -UP, 170)
    print("shut again")

runloop.run(main())
`,
      check: passed,
    },
    {
      title: "Let the train pass", goal: "Hold the ball at the gate until the train has gone, then let it through and shut the gate again.", desc: "At a level crossing the train goes first. When the ball comes, the hub beeps for four seconds while a train passes, and the ball has to wait. Then the gate goes up gently and comes down when the road is empty.",
      ideas: ["for", "range", "acceleration"],
      uses: [{ sig: "sound.beep(tone, milliseconds)", desc: "a tone; 440 is the A of a tuning fork" }, { sig: "run_for_degrees(…, acceleration=200)", desc: "a small number gets the arm going slowly" }],
      code: `${PRE}${SEES}${EMPTY}async def main():
    await runloop.until(someone_there)
    for k in range(8):               # the train
        sound.beep(880 if k % 2 == 0 else 660, 200)
        await runloop.sleep_ms(500)

    print("the train has gone")
    await motor.run_for_degrees(port.A, UP, 120, acceleration=200, deceleration=200)
    await until_empty()
    await motor.run_for_degrees(port.A, -UP, 120, acceleration=200, deceleration=200)

runloop.run(main())
`,
      check: held,
    },
    {
      title: "Your own rules", type: "Sandbox", goal: "No goal. Count the visitors, open only halfway, or let nobody through until they have waited five seconds.", desc: "The gate and the sensor, for a rule of your own.",
      ideas: ["anything"], uses: [{ sig: "print(text)", desc: "write a number or a word below the program" }],
      code: `${PRE}${SEES}async def main():
    await runloop.until(someone_there)
    for seconds in range(5, 0, -1):
        print(seconds)
        sound.beep(440, 100)
        await runloop.sleep_ms(1000)
    await motor.run_for_degrees(port.A, UP, 300)
    await runloop.sleep_ms(1500)
    await motor.run_for_degrees(port.A, -UP, 100)

runloop.run(main())
`,
    },
  ],
});
export default gate;
