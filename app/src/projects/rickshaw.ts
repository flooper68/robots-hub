import { at, meet, Q, turn, type XY } from "../library/build";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * A rickshaw with the passenger's bench in front. The motor lies between the back wheels and turns their axle; a belt
 * on its left side takes the turn up to the pedals, so the rider's legs are moved by the pedals, not the other way round.
 * Layer by layer, on both sides: 1 the rails, the blocks and the saddle, 2.25 the belt (left), 3 the cranks, the
 * thighs and the arms, 4 the shins.
 *
 * Each leg is a crank and rocker: crank 1, shin 4, thigh 4, and 5.8 holes from the pedal axle to the hip. The hip is
 * 4.8 to 6.8 holes from the foot, always less than 8, so no leg is ever stretched out straight.
 */
const R = 3.5, SIDES = [1, -1], UPR = orient([1, 0, 0], [0, 0, -1]);
const PEDALS: XY = [3, R + 3], HIP: XY = [0, 11.5], SHOULDER: XY = [0, HIP[1] + 2], BONE = 4, BENCH = 13, FRONT = BENCH + 4;
/** Where a side's foot and knee are at the start. The right pedal points forwards, the left one backwards. */
const leg = (s: number) => { const foot = at(PEDALS, 1, s > 0 ? 0 : Math.PI); return { foot, knee: meet(foot, BONE, HIP, BONE, -1) }; };

/** How far it has ridden, in mm, and how often the pedals have gone round. */
const ridden = (w: World) => w.bodyMatrix(w.mech.root).elements[12] * 8;
const pedalled = (w: World) => (w.hub.angles().A ?? 0) / 360;
const TURN = 56 * Math.PI;
/** Has it ridden n turns of the wheels, and does it stand there? */
const rode = (w: World, n: number) => (Math.abs(ridden(w) - n * TURN) < 6 ? undefined : `It rode ${(ridden(w) / 10).toFixed(1)} cm, not ${((n * TURN) / 10).toFixed(1)}.`);
const shows = (w: World, n: number) => (w.hub.matrix === String(n) ? undefined : `The lights show ${w.hub.matrix || "nothing"}, not ${n}.`);

const LIGHTS = `from hub import port, light_matrix
import motor, orientation, runloop

light_matrix.set_orientation(orientation.LEFT)     # upright when you stand in front

`;
const BELL = `from hub import light_matrix, port, sound
import motor, orientation, runloop

light_matrix.set_orientation(orientation.LEFT)     # upright when you stand in front

`;
const RIDE = `async def ride(turns):
    await motor.run_for_degrees(port.A, turns * 360, 500, acceleration=GENTLE, deceleration=GENTLE)

`;

export const rickshaw = robot({
  id: "rickshaw", name: "Rickshaw", time: "about 45 min", level: "Beginner+",
  blurb: "A rider pedals while the rickshaw rolls. One motor turns the back wheels, and a belt turns the pedals along with them. The hub in front is the bench for a small passenger.",
  build: b => {
    b.step("Motor", "The motor is the middle of the frame.",
      ["Lay the medium motor in front of you, with the turning part, the rotor, facing you at the left end and the cable at the right.",
        "The top has two rows of three holes. Push a black pin into the first and the last hole of each row.",
        "Press a black Beam 9 onto the two pins of each row, with its end holes."],
      { check: "Two black beams lie side by side along the motor, with a gap between them." });
    b.add("motorM", [0, R, 1.5], { rot: orient([-1, 0, 0], [0, -1, 0]), args: { port: "A" } }, "motor");
    for (const s of SIDES) {
      for (const x of [-1, 7]) b.pin([x, R + 1.5, s], "y");
      b.beam(9, [-1, R + 2, s], UPR, PLASTIC.black, s > 0 ? "railR" : "railL");
    }

    b.step("Saddle", "Two grey blocks carry the saddle, and later the pedals.",
      ["Take two grey cross blocks with 4 pins. Push the two lower pins of each into a black beam: into its third and its fifth hole from the left.",
        "Press a magenta Beam 5 onto the two upper pins of each block, with its second and its fourth hole."],
      { check: "The two magenta beams are level. Below them you can look through both blocks from side to side." });
    for (const s of SIDES) {
      b.add("crossPins", [PEDALS[0] - 1, PEDALS[1], s], { rot: orient([0, 0, 1], [1, 0, 0]) });
      b.beam(5, [0, PEDALS[1] + 1, s], UPR, PLASTIC.magenta);
    }

    b.step("Pedals", "An axle through both blocks, with a crank at each end.",
      ["Each block has two holes from side to side. Push an Axle 7 through the right-hand holes of both blocks, until 2 holes of it stick out on each side.",
        "On the side that faces you, slide on a bush. On the far side, slide on a yellow half bush and then a pulley.",
        "Press the cross hole of an azure Beam 2 onto each end. Let the one near you point to the right and the other one to the left."],
      { check: "Turn one crank: the other one turns with it, always on the opposite side.", tip: "<b>Half a turn apart.</b> While one foot is in front, the other one is behind. That is how pedals on a bicycle are made." });
    b.axle(7, [...PEDALS, 0]).bush([...PEDALS, 2]).add("halfBush", [...PEDALS, -1.75]).add("pulley", [...PEDALS, -2.25], {}, "small");
    for (const s of SIDES) b.add("beam2", [...PEDALS, 3 * s], { rot: turn(s > 0 ? 0 : Math.PI) }, s > 0 ? "crankR" : "crankL");

    b.step("Belt", "The belt does the work of a bicycle's chain.",
      ["Push an Axle 12 through the cross hole of the rotor and out at the back of the motor, until three and a half holes of it stick out of the rotor and four and a half out of the back.",
        "On the far side, slide on a yellow half bush and then the second pulley, up to the motor.",
        "Lay the large yellow belt into the groove of this pulley. Stretch it over the crank and into the groove of the upper pulley."],
      { mechanism: "belt", check: "Turn the long axle by hand: the pedals turn too, the same way round and equally fast.", tip: "<b>A belt can slip.</b> If a leg gets stuck, the belt slides in its groove and nothing breaks." });
    b.axle(12, [0, R, 0]).add("halfBush", [0, R, -1.75]).add("pulley", [0, R, -2.25], {}, "big");
    b.add("belt", [0, R, -2.25], { rot: turn(Math.atan2(PEDALS[1] - R, PEDALS[0])), args: { len: Math.hypot(PEDALS[0], PEDALS[1] - R), r: 1.47, color: PLASTIC.yellow } }, "belt");

    b.step("Rider", "The body is a frame, and the face is a small wheel.",
      ["Push a black pin into the left end hole of each magenta beam, from above.",
        "Stand a black frame 7×5 upright on them. The pins go into the two outer holes of its lower short side.",
        "Push a black pin into each of the two outer holes of its upper short side. Press a magenta block 3×3 onto them, standing upright.",
        "Push the round end of a blue axle-pin into the middle hole of the block, from the right. Press a small wheel onto it."],
      { check: "The rider stands square on the saddle and looks to the right. That is the front." });
    for (const s of SIDES) b.pin([0, PEDALS[1] + 1.5, s], "y");
    b.add("frame", [0, HIP[1], 0], { rot: orient([0, 1, 0], [0, 0, 1]), args: { l: 7, w: 5 } }, "body");
    const top = HIP[1] + 3;
    for (const s of SIDES) b.pin([0, top + 0.5, s], "y");
    b.add("block3", [0, top + 2, 0], { rot: [0, Q, 0] }, "neck").add("axlePin", [0.5, top + 2, 0], { rot: [0, Q, 0] }).add("wheel", [1, top + 2, 0], { rot: [0, Q, 0], args: { d: 24, w: 7 } }, "head");

    b.step("Legs", "A thigh and a shin on each side, with the foot on the pedal.",
      ["Join two magenta Beams 5 at their end holes with a smooth pin. Make two of these legs.",
        "Push a smooth pin into the middle hole on each side of the rider's frame, and one into the round hole of each crank, from the outside.",
        "Press one end of each leg onto the pin in the frame. That is the thigh, and it lies next to the frame. Press the other end, the foot, onto the crank. The knees point to the front."],
      { mechanism: "drocker", check: "Turn the long axle slowly, one whole turn. The knees go up and down in turn, and nothing gets stuck.", tip: "<b>Who moves whom?</b> On a bicycle the legs turn the pedals. Here the pedals move the legs." });
    for (const s of SIDES) {
      const { foot, knee } = leg(s), side = s > 0 ? "R" : "L";
      b.pin([...HIP, 2.5 * s]).bar(5, HIP, knee, 3 * s, PLASTIC.magenta, "thigh" + side).pin([...knee, 3.5 * s]).pin([...foot, 3.5 * s]).bar(5, foot, knee, 4 * s, PLASTIC.magenta, "shin" + side);
    }

    b.step("Arms", "Each hangs on one stiff pin and stays where you put it.",
      ["Push a black pin into the upper hole on each side of the frame.", "Press a magenta Beam 5 onto each, with its end hole. Point both arms to the front and a little up."],
      { check: "The arms stay up. When the pedals turn, no knee touches them." });
    for (const s of SIDES) b.pin([...SHOULDER, 2.5 * s]).bar(5, SHOULDER, at(SHOULDER, 4, 0.3), 3 * s, PLASTIC.magenta, s > 0 ? "armR" : "armL");

    b.step("Back wheels", "The motor's own axle carries both of them.",
      ["Slide two bushes onto each end of the long axle.", "Press a 56 mm wheel onto each end, up to the bushes. If a shin rubs on a tyre, pull that wheel out a little."],
      { mechanism: "wheel", check: "Both wheels turn together with the pedals, and the shins pass them freely." });
    for (const s of SIDES) { for (const z of [3, 4]) b.bush([0, R, z * s]); b.add("wheel", [0, R, 5.425 * s], { args: { d: 56, w: 14 } }, s > 0 ? "backR" : "backL"); }

    b.step("Bench", "The hub is the bench. A frame of four beams joins it to the motor, with the cable coming out through the middle.",
      ["The end of the motor with the cable has two holes, one above the cable and one below it. Push a black pin into each.",
        "Press a black Beam 9 across onto each pin, with its middle hole. The cable comes out between the two beams: let it hang out to the far side.",
        "From the front, push a black pin into each end hole of the lower beam, and the short end of a long pin into each end hole of the upper one, up to the ring.",
        "Press a yellow Beam 3 upright onto the two pins on each side, with its end holes. The long pins stick out in front. Push a black pin into the middle hole of each yellow beam, from the front.",
        "Hold the hub flat, light matrix up, with ports A, C and E towards the motor. On that side it has a column of three holes near each end. Press the middle and the bottom hole of each column onto the pins."],
      { check: "The hub is in line with the motor, and the cable is free. The front leans down to the table: it has no wheels yet." });
    for (const y of [R - 1, R + 1]) {
      b.pin([7.5, y, 0], "x").beam(9, [8, y, -4], [0, -Q, 0], PLASTIC.black);
      for (const s of SIDES) if (y < R) b.pin([8.5, y, 4 * s], "x"); else b.add("longPin", [9, y, 4 * s], { rot: [0, Q, 0] });
    }
    for (const s of SIDES) b.beam(3, [9, R - 1, 4 * s], orient([0, 1, 0], [0, 0, 1]), PLASTIC.yellow).pin([9.5, R, 4 * s], "x");
    b.add("hub", [BENCH, R + 1.5, 0], { rot: orient([0, 0, -1], [0, 1, 0]) }, "hub");

    b.step("Front wheels", "They turn freely on one long axle in front of the bench.",
      ["The front of the hub has a column of three holes near each end too. Take two grey cross blocks with 4 pins. Push two pins of each into the top and the bottom hole of a column.",
        "From the outside, push an Axle 7 through the lower side hole of each cross block. Between the blocks, push both axles into an axle joiner until they meet in its middle.",
        "Slide a bush onto each end, and then a 56 mm wheel. If a tyre rubs on the hub, pull that wheel out a little."],
      { check: "Push the rickshaw over the table: all four wheels turn, and the rider pedals.", tip: "<b>No steering.</b> The front wheels can't turn to the side, so it rides straight ahead." });
    for (const s of SIDES) b.add("crossPins", [FRONT, R + 1, 4 * s], { rot: orient([0, 0, 1], [0, 1, 0]) });
    b.add("joiner", [FRONT, R, 0]);
    for (const s of SIDES) b.axle(7, [FRONT, R, 3.5 * s]).bush([FRONT, R, 5 * s]).add("wheel", [FRONT, R, 6.425 * s], { args: { d: 56, w: 14 } }, s > 0 ? "frontR" : "frontL");
  },
  free: ["head"], still: ["armR", "armL"],
  camera: { pos: [32, 21, 32], target: [6.5, 7.5, 0] },
  programCamera: { pos: [138, 61, 47], target: [56, 2, 0] },
  done: "Every part is in. Sit a small toy on the hub, but leave the lights free. Then clear 60 cm of table or floor in front of the rickshaw.",
  controls: [{ port: "A", label: "Back wheels, motor A", min: -720, max: 720, from: "Back wheels" }],
  demos: [
    { from: "Back wheels", caption: "One turn of the wheels is one turn of the pedals, and 176 mm of floor.", code: "await motor.run_for_degrees(port.A, 360, 250)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, -360, 250)" },
    { from: "Legs", caption: "The belt turns the pedals, and the pedals move the legs, one half a turn after the other.", code: "await motor.run_for_degrees(port.A, 720, 200)\nawait motor.run_for_degrees(port.A, -720, 200)" },
  ],
  components: [
    { name: "Bench", group: "Rickshaw", job: "The hub: computer, battery and seat for the passenger.", tags: ["hub"] },
    { name: "Motor", group: "Rickshaw", port: "A", job: "Turns the back axle, which goes right through it. The rest of the rickshaw is built onto its housing.", tags: ["motor"] },
    { name: "Back wheels", group: "Rickshaw", job: "56 mm across, so one turn rolls 176 mm.", tags: ["backR", "backL"] },
    { name: "Front wheels", group: "Rickshaw", job: "They carry the bench and turn freely.", steps: ["Front wheels"] },
    { name: "Belt", group: "Rider", job: "Takes the turn of the back axle to the pedals. Both pulleys are the same size, so the pedals turn as fast as the wheels.", tags: ["big", "belt", "small"] },
    { name: "Pedals", group: "Rider", job: "Two cranks, half a turn apart.", tags: ["crankR", "crankL"] },
    { name: "Legs", group: "Rider", job: "The foot goes round in a circle, and the thigh swings up and down.", steps: ["Legs"] },
  ],
  readouts: w => [{ label: "Ridden", value: `${(ridden(w) / 10).toFixed(0)} cm` }, { label: "Pedal turns", value: pedalled(w).toFixed(1) }],
  programs: [
    {
      title: "Three turns", goal: "The rider pedals three times round, the lights count along, and the rickshaw stops after 53 cm.",
      desc: "One turn of the wheels rolls as far as the distance round a wheel: 5.6 cm × 3.14 is 17.6 cm. Three turns are 53 cm. The rickshaw stops for a moment after each turn, because the motor brakes at the end of every command.",
      ideas: ["for", "counting"],
      uses: [{ sig: "motor.run_for_degrees(port, degrees, velocity)", desc: "turn the motor this far; 360 is one whole turn" }, { sig: "light_matrix.write(text)", desc: "show a text on the hub's lights. str() turns a number into text" }],
      code: `${LIGHTS}async def main():
    for turn in range(3):
        await motor.run_for_degrees(port.A, 360, 500)
        light_matrix.write(str(turn + 1))
    await runloop.sleep_ms(2000)                   # time to read the lights

runloop.run(main())
`,
      check: w => rode(w, 3) ?? shows(w, 3),
    },
    {
      title: "Without stopping", goal: "The same three turns in one go, and the lights still count each one.",
      desc: "Two functions run side by side. One rides, the other keeps looking at how far the motor has turned. The motor may stop a degree or two early, so the counter adds 10 degrees before it divides.",
      ideas: ["two at once", "while", "counting"],
      uses: [{ sig: "runloop.run(ride(), count())", desc: "run both at the same time" }, { sig: "a // 360", desc: "divide and leave out the rest: 800 // 360 is 2" }],
      code: `${LIGHTS}async def ride():
    await motor.run_for_degrees(port.A, 3 * 360, 500)

async def count():
    turns = 0
    while turns < 3:
        turns = (motor.relative_position(port.A) + 10) // 360
        light_matrix.write(str(turns))
        await runloop.sleep_ms(50)
    await runloop.sleep_ms(2000)                   # time to read the lights

motor.reset_relative_position(port.A, 0)
runloop.run(ride(), count())
`,
      check: w => rode(w, 3) ?? shows(w, 3),
    },
    {
      title: "A passenger", type: "Challenge", goal: "Ride one turn, ring twice, wait for the passenger, and take them two turns further.",
      desc: "GENTLE is how quickly the speed changes. A passenger on a bench without a backrest needs a slow start and a slow stop. On the real one, sit a small toy on the hub and try 5000: does it stay there?",
      ideas: ["function", "acceleration"],
      uses: [{ sig: "acceleration=…, deceleration=…", desc: "how quickly the motor gets faster and slower; 1000 when you leave them out" }, { sig: "sound.beep(freq, duration)", desc: "a tone: how high, and for how many milliseconds" }],
      code: `${BELL}GENTLE = 200

${RIDE}async def main():
    await ride(1)
    for ring in range(2):
        await sound.beep(1200, 150)
        await runloop.sleep_ms(150)
    await runloop.sleep_ms(2000)                   # somebody sits down
    light_matrix.show_image(light_matrix.IMAGE_HAPPY)
    await ride(2)

runloop.run(main())
`,
      check: w => rode(w, 3),
    },
    {
      title: "Your own trip", type: "Sandbox", goal: "No goal. Ride home again, stop at more places, or show the price of the trip.",
      desc: "A negative number of turns rides backwards, and the rider pedals backwards too.",
      ideas: ["anything"], uses: [{ sig: "await ride(-2)", desc: "two turns backwards" }],
      code: `${BELL}GENTLE = 400

${RIDE}async def main():
    await ride(3)
    await sound.beep(1200, 150)
    light_matrix.show_image(light_matrix.IMAGE_HAPPY)
    await runloop.sleep_ms(1000)
    await ride(-3)

runloop.run(main())
`,
    },
  ],
});
export default rickshaw;
