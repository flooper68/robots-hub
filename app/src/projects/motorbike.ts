import { Q } from "../library/build";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * A motorbike that really falls over when its training wheels are up. Its frame is two motors and two rails: the left
 * motor turns the rear wheel, the right one the axle with both training wheels. The hub is the tank, standing on its long edge.
 *
 * x is forwards, the right side (+z) faces the camera. The wheels stand 15 holes apart, about 7 holes below the bike's
 * centre of mass, and nothing steers, so it can't catch itself: with the arms 40 degrees up it leans over until it lies
 * on one training wheel, at 15 degrees. From there the motor pushes it upright again.
 */
const R = 3.5, SIDES = [1, -1], RAIL = R + 2, LIFT = 10, FRONT = 15, HUB = 8, ARM = 3, SMALL = 1.5;
const FLAT = orient([1, 0, 0], [0, 0, -1]);
/** How far the arms point below level when the small wheels stand on the floor. */
const DROP = Math.asin((R - SMALL) / ARM);

const lean = (w: World) => Math.abs(w.hub.tilt()[2]) / 10;
const ridden = (w: World) => (w.bodyMatrix(w.mech.root).elements[12] * 8) / 10;
const number = (w: World) => (/^\d+$/.test(w.hub.matrix ?? "") ? +w.hub.matrix! : undefined);
const upright = (w: World) => (lean(w) < 3 ? undefined : `It still leans ${lean(w).toFixed(0)}°.`);

const START = `from hub import light_matrix, motion_sensor, port
import motor, orientation, runloop

light_matrix.set_orientation(orientation.LEFT)     # upright for you
`;
const WHEELS = `
async def training_wheels(degrees):                # plus is down, minus is up
    await motor.run_for_degrees(port.F, degrees, 400, stop=motor.HOLD)
`;
const LEAN = `
upright = motion_sensor.tilt_angles()[2]           # now it stands straight

def lean():
    return abs(motion_sensor.tilt_angles()[2] - upright) / 10
`;

export const motorbike = robot({
  id: "motorbike", name: "Motorbike", time: "about 40 min", level: "Beginner+", engine: "dynamic",
  blurb: "A motorbike with a driven rear wheel. One motor drives it, the other lifts the training wheels, so you can see what happens without them. The hub measures how far the bike leans.",
  build: b => {
    b.step("Drive motor", "The front of the motorbike always points to the right, so you look at its right side. This motor is on the far side, the left one.",
      ["Lay the medium motor in front of you, with the turning part, the rotor, facing you at the left end and the cable at the right.",
        "The top has two rows of three holes. In the row nearer to you, push a black pin into the middle hole and the right one.",
        "Press a black Beam 15 onto them, with its left end hole on the left pin and its seventh hole on the right one. About half of the beam sticks out to the right.",
        "Counted from the left, push a black pin into the 4th and the 12th hole of the beam, from above. Press an azure Beam 7 onto each, with its end hole. Point both towards you."],
      { check: "The two azure beams lie across the black one. They can still turn on their pins." });
    b.add("motorM", [0, R, -2.5], { rot: orient([-1, 0, 0], [0, -1, 0]), args: { port: "B" } }, "drive");
    for (const x of [1, 7]) b.pin([x, R + 1.5, -3], "y");
    b.beam(15, [1, RAIL, -3], FLAT, PLASTIC.black, "railL");
    for (const x of [HUB - 4, HUB + 4]) b.pin([x, RAIL + 0.5, -3], "y").beam(7, [x, RAIL + 1, -3], orient([0, 0, 1], [1, 0, 0]), PLASTIC.azure);

    b.step("Lifting motor", "The second motor makes the other half of the frame. It lies the other way round.",
      ["Lay the other medium motor in front of you, with the rotor facing away from you at the right end and the cable at the left.",
        "In the top row further from you, push a black pin into the left hole and the middle one.",
        "Press a black Beam 15 onto them, with its 3rd hole from the left on the left pin and its 9th hole on the right one.",
        "Push a black pin into the 4th and the 12th hole of this beam too, from above.",
        "Slide this half under the free ends of the azure beams, and press their end holes onto the two pins."],
      { check: "The two black beams lie side by side and end at the same place. Between the motors is a long gap, with a rotor looking into it from each side." });
    b.add("motorM", [LIFT, R, 2.5], { rot: orient([1, 0, 0], [0, -1, 0]), args: { port: "F" } }, "lift");
    for (const x of [LIFT - 7, LIFT - 1]) b.pin([x, R + 1.5, 3], "y");
    b.beam(15, [1, RAIL, 3], FLAT, PLASTIC.black, "railR");
    for (const x of [HUB - 4, HUB + 4]) b.pin([x, RAIL + 0.5, 3], "y");

    b.step("Rear wheel", "It sits right on the drive motor's rotor.",
      ["Push an Axle 4 through a 56 mm wheel, until it sticks out half a hole from the wheel's centre on one side. Slide a grey bush onto the long end, up to the wheel's centre.",
        "Hold the wheel in the gap at the left end of the frame. Push the long end into the rotor of the far motor, until the bush touches the rotor."],
      { mechanism: "wheel", check: "The wheel stands in the middle of the gap, in line with the frame, and rubs on nothing." });
    b.axle(4, [0, R, -1]).bush([0, R, -1]).add("wheel", [0, R, 0], { args: { d: 56, w: 14 } }, "rear");

    b.step("Fork and front wheel", "Two legs hold the front wheel between them.",
      ["Take two grey cross blocks with 4 pins. Push the two lower pins of each into a black beam: into its last hole on the right and the third hole from the right.",
        "Each block has two holes from side to side. From the gap, push a black pin into both holes of each block.",
        "Press an azure L-beam 3×5 onto the two pins of each block. The corner goes in front, the short leg points back, and the long leg hangs down.",
        "Put a grey bush on each side of the second 56 mm wheel, and hold the three between the legs. From the far side, push an Axle 6 through the second hole from the bottom of the far leg, the wheel and the near leg, until it is level with the near leg."],
      { check: "The front wheel turns freely. On the far side the axle sticks out one hole.", tip: "<b>No steering.</b> The fork can't turn, so this motorbike rides only straight ahead. Remember that when you lift the training wheels." });
    for (const s of [-1, 1]) {
      b.add("crossPins", [FRONT - 1, RAIL + 1, 3 * s], { rot: orient([0, 0, 1], [1, 0, 0]) });
      for (const x of [FRONT - 2, FRONT]) b.pin([x, RAIL + 1, 2.5 * s]);
      b.add("lbeam", [FRONT, RAIL + 1, 2 * s], { rot: orient([-1, 0, 0], [0, -1, 0]), args: { a: 3, b: 5, color: PLASTIC.azure } }, s > 0 ? "forkR" : "forkL");
    }
    b.axle(6, [FRONT, R, -0.5]).add("wheel", [FRONT, R, 0], { args: { d: 56, w: 14 } }, "front");
    for (const s of SIDES) b.bush([FRONT, R, s]);

    /** An arm with its axle, on one side: the small wheel is outside. */
    const arm = (s: number) => {
      const x = LIFT - ARM * Math.cos(DROP), up = [Math.cos(DROP), Math.sin(DROP)];
      b.axle(7, [LIFT, R, 3.5 * s]).add("halfBush", [LIFT, R, 6.75 * s]);
      b.add("lbeam", [x, SMALL, 6 * s], { rot: orient([-up[1], up[0], 0], [up[0], up[1], 0]), args: { a: 2, b: 4, color: PLASTIC.yellow } }, s > 0 ? "armR" : "armL");
      b.add("smoothAxlePin", [x, SMALL, 6.5 * s], { rot: s > 0 ? [0, 0, 0] : [Math.PI, 0, 0] }).add("wheel", [x, SMALL, 7 * s], { args: { d: 24, w: 7 } }, s > 0 ? "smallR" : "smallL");
    };
    b.step("First training wheel", "An arm on the near side, turned by the lifting motor.",
      ["Lay a yellow L-beam 2×4 in front of you like the letter J: the long leg points away from you, the short one to the left.",
        "Push the round end of a pale smooth axle-pin into its corner hole, from above. Press a small wheel onto it.",
        "Also from above, push an Axle 7 through the cross hole at the end of the long leg. Slide a yellow half bush onto its upper end, level with the end of the axle, and push the arm up to it.",
        "From your side, push the long end of the axle through the rotor of the near motor, until the arm touches the motor. In the gap, push an axle joiner halfway onto its end.",
        "Turn the arm until the long leg points back and down, and the small wheel touches the table."],
      { check: "The short leg points back and up. When you turn the arm, the axle joiner turns with it." });
    arm(1); b.add("joiner", [LIFT, R, 0]);

    b.step("Second training wheel", "The same arm on the far side. One axle now carries both, so the motor moves them together.",
      ["Make a second arm like the first one, also lying like a J. But push the pin with its small wheel and the axle with its half bush in from below.",
        "Slide two grey bushes onto the long end of the axle, up to the arm. Then slide on an azure Beam 7 with its end hole, and point it to the front.",
        "Hold the azure beam level, with its second hole from the front lined up with the end of the front axle. Hold the near arm against its motor. From the far side, push the long axle into the joiner and the beam onto the front axle at the same time. Both arms have to point the same way."],
      { check: "Four wheels stand on the table. Turn one arm a little: the other one goes with it.", tip: "<b>Two holes for the axle.</b> The motor holds the axle on one side, and the azure beam holds it on the other. The front axle keeps the beam in its place." });
    arm(-1); b.beam(7, [LIFT, R, -3], [0, 0, 0], PLASTIC.azure, "holder").bush([LIFT, R, -4]).bush([LIFT, R, -5]);

    b.step("Tank", "The hub stands on its long edge, where a motorbike has its tank. Its motion sensor feels when the bike leans.",
      ["In each azure cross beam, push a black pin into the third and the fifth hole, from above.",
        "Stand the hub on its long edge, with the light matrix facing you and ports B, D and F at the bottom.",
        "The bottom edge has a short row of three holes near each end. Press the two outer holes of each row onto the pins."],
      { check: "The hub stands upright in the middle of the frame. You can reach the ports below it through the gap." });
    for (const x of [HUB - 4, HUB + 4]) for (const z of SIDES) b.pin([x, RAIL + 1.5, z], "y");
    b.add("hub", [HUB, RAIL + 5, 0.5], { rot: orient([1, 0, 0], [0, 0, 1]) }, "hub");

    b.step("Handlebars and headlight", "The headlight sits in the middle of the handlebars, well above the front wheel.",
      ["The front end of the hub has two short rows of three holes, one above the other. Push a black pin into the two outer holes of the upper row.",
        "Press a magenta Beam 11 across onto them. Its middle hole stays free, between the two pins.",
        "From the front, push the round end of a blue axle-pin into the middle hole of the beam. Press a small wheel onto it."],
      { check: "The headlight is in line with the front wheel. The handlebars stick out 3 holes past the hub on your side and 4 on the far side." });
    for (const z of SIDES) b.pin([HUB + 5.5, RAIL + 7, z], "x");
    b.beam(11, [HUB + 6, RAIL + 7, -5], [0, -Q, 0], PLASTIC.magenta, "bars");
    b.add("axlePin", [HUB + 6.5, RAIL + 7, 0], { rot: [0, Q, 0] }).add("wheel", [HUB + 7, RAIL + 7, 0], { rot: [0, Q, 0], args: { d: 24, w: 7 } }, "light");
  },
  free: ["light", "smallR", "smallL", "front"],
  camera: { pos: [30, 17, 34], target: [8, 6.2, 0] },
  programCamera: { pos: [62, 38, 90], target: [35, 3, 0] },
  done: "Every part is in. Tuck the cables into the gap, so that they don't touch the wheels. Clear a metre of floor in front of the motorbike. Before each start, turn the small wheels down to the floor, so that it stands straight.",
  controls: [{ port: "B", label: "Rear wheel, motor B", min: -720, max: 720, from: "Rear wheel" }, { port: "F", label: "Training wheels, motor F", min: -40, max: 0, from: "Second training wheel" }],
  demos: [
    { from: "Rear wheel", caption: "One turn of the rear wheel is 176 mm of floor.", code: "await motor.run_for_degrees(port.B, 360, 250)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.B, -360, 250)" },
    { from: "Second training wheel", caption: "The training wheels go up, and the bike leans over. The motor brings them down and stands it up again.", code: "await motor.run_for_degrees(port.F, -40, 200)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.F, 40, 100)" },
  ],
  components: [
    { name: "Tank", group: "Motorbike", job: "The hub: computer, battery, and the motion sensor that feels the lean.", tags: ["hub"] },
    { name: "Drive motor", group: "Motorbike", port: "B", job: "Turns the rear wheel. Its housing is the left half of the frame.", tags: ["drive"] },
    { name: "Rear wheel", group: "Motorbike", job: "56 mm across, so one turn rolls 176 mm.", tags: ["rear"] },
    { name: "Fork", group: "Motorbike", job: "Holds the front wheel, which turns freely.", steps: ["Fork and front wheel"] },
    { name: "Handlebars and headlight", group: "Motorbike", job: "They make it look like a motorbike. They don't steer.", steps: ["Handlebars and headlight"] },
    { name: "Lifting motor", group: "Training wheels", port: "F", job: "Swings both arms up and down. Its housing is the right half of the frame.", tags: ["lift"] },
    { name: "Training wheels", group: "Training wheels", job: "Two small wheels, 14 holes apart. With them the bike stands on four wheels, and can't fall over.", steps: ["First training wheel", "Second training wheel"] },
  ],
  readouts: w => [{ label: "Lean", value: `${lean(w).toFixed(0)}°` }, { label: "Ridden", value: `${ridden(w).toFixed(0)} cm` }],
  programs: [
    {
      title: "With training wheels", goal: "The motorbike rides 35 cm and stops, and the lights show how far it leans.",
      desc: "Two turns of a 56 mm wheel are 35 cm. The training wheels stay down, so the bike stands on four wheels and stays straight. The lights show 0: it doesn't lean.",
      ideas: ["async", "motion_sensor"],
      uses: [{ sig: "motor.run_for_degrees(port, degrees, velocity)", desc: "turn the motor this far; 360 is one whole turn" }, { sig: "motion_sensor.tilt_angles()[2]", desc: "how far the hub is turned about its long side, in tenths of a degree" }],
      code: `${START}${LEAN}
async def main():
    await motor.run_for_degrees(port.B, 720, 500)
    light_matrix.write(str(round(lean())))
    await runloop.sleep_ms(2000)                   # time to read the lights

runloop.run(main())
`,
      check: w => (Math.abs(ridden(w) - 35.2) > 2 ? `It rode ${ridden(w).toFixed(0)} cm, not 35.` : upright(w) ?? (number(w) === undefined ? "The lights show no number." : undefined)),
    },
    {
      title: "Without them", goal: "Lift the training wheels, show how far the bike leans, and stand it up again.",
      desc: "A bike on two wheels is like a pencil on its tip: as soon as it leans a little, its weight pulls it further. Here it falls until it lies on one of the lifted small wheels. Lowering them pushes it upright again.",
      ideas: ["function", "motion_sensor"],
      uses: [{ sig: "stop=motor.HOLD", desc: "keep pushing against anything that turns the motor away" }, { sig: "abs(number)", desc: "the number without its minus: it can fall to the left or to the right" }],
      code: `${START}${WHEELS}${LEAN}
async def main():
    await training_wheels(-40)
    await runloop.sleep_ms(1000)
    light_matrix.write(str(round(lean())))
    await runloop.sleep_ms(2000)                   # time to read the lights
    await training_wheels(40)

runloop.run(main())
`,
      check: w => ((number(w) ?? 0) < 8 ? "It has not leaned over." : upright(w)),
    },
    {
      title: "How far?", type: "Challenge", goal: "Lift the training wheels while it rides. How many centimetres does it get before it leans 10 degrees?",
      desc: "Does it get further when SPEED is 1000? Does it also stay up for longer? The console shows both the distance and the time. A real rider steers a little to the side the motorbike falls to, and that brings the wheels back under it. This one can't steer.",
      ideas: ["while", "measuring", "motion_sensor"],
      uses: [{ sig: "motor.run(port, velocity)", desc: "keep turning until you stop it" }, { sig: "time.ticks_diff(b, a)", desc: "milliseconds from a to b" }],
      code: `${START.replace("import motor, orientation, runloop", "import motor, orientation, runloop, time")}
SPEED = 500
${WHEELS}${LEAN}
async def main():
    motor.run(port.B, SPEED)
    await runloop.sleep_ms(1000)
    place = motor.relative_position(port.B)
    start = time.ticks_ms()
    motor.run_for_degrees(port.F, -40, 1000, acceleration=10000, stop=motor.HOLD)      # no await: measure meanwhile
    while lean() < 10:
        await runloop.sleep_ms(10)
    turned = motor.relative_position(port.B) - place
    ms = time.ticks_diff(time.ticks_ms(), start)
    motor.stop(port.B)
    await runloop.sleep_ms(500)
    await training_wheels(40)
    cm = turned / 360 * 17.6                       # one turn is 17.6 cm
    print(round(cm, 1), "cm in", ms, "ms")
    light_matrix.write(str(round(cm)))
    await runloop.sleep_ms(2000)                   # time to read the lights

runloop.run(main())
`,
      check: w => (ridden(w) < 20 ? "It has not ridden far enough." : number(w) ? upright(w) : "The lights show no distance."),
    },
    {
      title: "Your own ride", type: "Sandbox", goal: "No goal. Ride back, lift the training wheels only a little, or beep when it leans too far.",
      desc: "This one lifts the training wheels by 10, 20 and 30 degrees, and the console says how far it leans each time. Try other numbers.",
      ideas: ["anything"], uses: [{ sig: "await training_wheels(-10)", desc: "lift them by 10 degrees" }],
      code: `${START}${WHEELS}${LEAN}
async def main():
    for degrees in (10, 20, 30):
        await training_wheels(-degrees)
        await runloop.sleep_ms(1000)
        print("lifted", degrees, "leans", round(lean()))
        await training_wheels(degrees)
        await motor.run_for_degrees(port.B, 240, 400)

runloop.run(main())
`,
    },
  ],
});
export default motorbike;
