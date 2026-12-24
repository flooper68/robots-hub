import { type Model } from "../library/build";
import { r0, turnOf } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * A car from the side, front on the right. The two motors lie one above the other, and heights are layers:
 *   3.5 the four wheels, the drive motor and the front axle, 4.5 the beams that hold that axle to the rotor above it,
 *   5.5 the black beams the drive motor hangs on, 6.5 the side beams and the lower half of the steering motor, 9 and up the hub.
 *
 * The whole front axle turns on the steering motor's rotor, as on a hand cart, so both its wheels always point square
 * to the same line. The back wheels share the drive motor's axle. They would have to turn unequally in a bend, so they
 * skid a little: they are close together to keep that small.
 */
const FRONT = 3, BACK = -10, AXLE = 3.5, SIDES = [-1, 1];
/** Upright, for pins and beams with their holes up. */
const UPR = orient([1, 0, 0], [0, 0, -1]);
/** A long pin whose long end points to the right (1) or to the left (−1). */
const out = (s: number): V3 => (s > 0 ? [0, 0, 0] : [Math.PI, 0, 0]);
const WHEEL = { d: 56, w: 14 };
/** The gap at the kerb: where the car behind ends and the one in front begins, and how far to the right they stand. */
const GAP = [-17, 21.5], PARKED = { x: 14, y: 6, z: 11 }, LANE = 18.5;

/** How far it has come from where it started, forwards and to the right, in mm, and how far it has turned to the left, in degrees. */
const went = (w: World) => { const e = w.bodyMatrix(w.mech.root).elements, a = Math.atan2(-e[2], e[0]); return { x: (e[12] + BACK * (Math.cos(a) - 1)) * 8, z: (e[14] - BACK * Math.sin(a)) * 8, yaw: (a * 180) / Math.PI }; };
const cm = (mm: number) => (Math.abs(mm) / 10).toFixed(1);
const PRE = "from hub import port, light_matrix\nimport motor, runloop\n\n";

export const car = robot({
  id: "car", name: "Steering car", time: "about 40 min", level: "Intermediate",
  blurb: "One motor drives the back wheels, the other turns the front axle. It can park between two cars.",
  build: b => {
    b.step("Steering motor", "A motor between two side beams, its rotor facing down. A connector block holds the beams together at the back.",
      ["Hold a medium motor with its rotor facing down and its cable to the back. Both sides have two rows of holes. Use the lower one. On each side, push a black pin into the hole nearest the cable and one into the hole just behind the rotor.", "Take a connector block 3×3. Two of its edges have holes. Push a black pin into one hole of each of these edges, and the short end of a long pin into the other. The two black pins are opposite each other, and so are the two long ones.", "Press a magenta Beam 11 onto the right side of the motor: its fourth hole from the back goes onto the pin near the cable, its second hole from the front onto the pin near the rotor.", "Press the block into the same beam from the inside, behind the motor: the black pin into the last hole at the back, the long pin into the third hole from the back.", "Press a second magenta Beam 11 onto the other side, onto all four pins."],
      { check: "The rotor turns freely, below the front ends of the beams. A long pin sticks out on each side." });
    b.add("motorM", [FRONT, 6, 0], { rot: orient([1, 0, 0], [0, 0, 1]), args: { port: "B" } }, "steer");
    b.add("block3", [-6, 6.5, 0], { rot: UPR }, "block");
    for (const s of SIDES) {
      for (const x of [-7, -4, 2]) b.pin([x, 6.5, s * 1.5]);
      b.add("longPin", [-5, 6.5, s * 2], { rot: out(s) });
      b.beam(11, [-7, 6.5, s * 2], [0, 0, 0], PLASTIC.magenta, s < 0 ? "sideL" : "sideR");
    }

    b.step("Drive motor", "The second motor hangs lower down, behind the first one, on two black beams.",
      ["Lay the other medium motor on the table, its rotor facing right and its cable to the front.", "Push 4 black pins into the top of it: two into the holes near the cable, two into the holes just in front of the rotor.", "Press two black Beam 9s onto them, one on the left and one on the right, with a gap between them: the first hole at the back and the third hole from the front go onto the pins.", "Push a black pin into the fourth hole from the back of each beam, from above.", "Set the steering motor on top. The two pins go into the bottom of the connector block, to the left and to the right of its middle hole."],
      { check: "The steering motor rests on the front ends of the black beams. Its rotor is at the front, the rotor of the drive motor at the back." });
    for (const s of SIDES) {
      b.pin([-6, 6, s], "y").beam(9, [-9, 5.5, s], UPR, PLASTIC.black, s < 0 ? "railL" : "railR");
      for (const x of [-9, -3]) b.pin([x, 5, s], "y");
    }
    b.add("motorM", [BACK, AXLE, 1.5], { rot: orient([-1, 0, 0], [0, -1, 0]), args: { port: "A" } }, "drive");

    b.step("Back wheels", "Both back wheels sit on one axle, right through the drive motor.",
      ["Push an axle 9 through the rotor of the drive motor until 2 holes of it stick out of the rotor and 3 out of the other side.", "Slide a bush onto the longer end, up to the motor.", "Press a wheel with an azure tyre onto each end. The left one goes up to the bush."],
      { mechanism: "wheel", check: "Turn one back wheel: the other one and the rotor turn with it.", tip: "<b>One axle, two wheels:</b> in a bend the outer wheel has further to go, but these two always turn equally far. So they skid a little. They are close together, which keeps it small." });
    b.axle(9, [BACK, AXLE, 0]).bush([BACK, AXLE, -2]);
    for (const s of SIDES) b.add("wheel", [BACK, AXLE, s * 3.425], { args: WHEEL }, s < 0 ? "backL" : "backR");

    b.step("Front axle", "A frame that turns with the steering motor.",
      ["Lay a black frame 5×7 on the table, its short sides to the left and right. Each short side has three holes on the outside. Push a black pin into the front one and one into the back one, on both sides.", "Press a yellow Beam 3 onto the two pins of each side.", "Each long side of the frame has four holes on top. Push a black pin into each of the middle two, on both long sides.", "Press two magenta Beam 5s onto these pins. They lie across the frame, from front to back.", "Push a black pin into the middle hole of each magenta beam, from above.", "Turn the rotor of the steering motor until its mark is in line with the one on the motor. That is its zero. Lift the front of the car and press the frame on from below: the two pins go into the rotor, to the left and to the right of its middle."],
      { check: "With the rotor at zero the frame lies straight across the car.", tip: "<b>The whole axle turns,</b> as on a hand cart. In a real car each front wheel turns on a pivot of its own, which leaves more room for the engine." });
    for (const s of SIDES) {
      b.pin([FRONT, 5, s], "y").beam(5, [FRONT - 2, 4.5, s], UPR, PLASTIC.magenta);
      for (const x of [-2, 2]) b.pin([FRONT + x, 4, s], "y");
      for (const x of [-1, 1]) b.pin([FRONT + x, AXLE, s * 3.5]);
      b.beam(3, [FRONT - 1, AXLE, s * 4], [0, 0, 0], PLASTIC.yellow);
    }
    b.add("frame", [FRONT, AXLE, 0], { rot: orient([0, 0, 1], [1, 0, 0]), args: { l: 7, w: 5 } }, "axle");

    b.step("Front wheels", "Each front wheel has an axle of its own.",
      ["Push an axle 6 from outside through the middle hole of a yellow beam and the frame behind it, until 1 hole of it sticks out inside.", "Push a bush onto the inner end.", "Slide another bush onto the outer end, up to the yellow beam, and then a wheel with an azure tyre.", "Do the same on the other side."],
      { check: "All four wheels stand on the table. The front ones turn freely, each by itself.", tip: "<b>Two holes</b> hold each axle, one in the beam and one in the frame, so it can't lean." });
    for (const s of SIDES) {
      b.axle(6, [FRONT, AXLE, s * 4.5]).bush([FRONT, AXLE, s * 2]).bush([FRONT, AXLE, s * 5]);
      b.add("wheel", [FRONT, AXLE, s * 6.425], { args: WHEEL }, s < 0 ? "frontL" : "frontR");
    }

    b.step("Hub", "The hub lies on the steering motor. An azure L-beam on each side holds it.",
      ["Put the back hole of a yellow Beam 3 onto the long pin on each side, and turn the beam so that it lies along the side beam, to the front. Push a long pin, long end first, through its front hole into the side beam, up to the ring. Push a black pin into its middle hole.", "Each long side of the hub has a column of three holes near the front. The front is the end with the USB socket. Push a black pin into the lowest hole and one into the middle hole, on both sides.", "Hold the hub level, its lights up, with its front end on the steering motor. The pins at its front are above the front ends of the yellow beams. Keep hold of it until both L-beams are on: its back end hangs free.", "Hold an azure L-beam 3×5 upright beside the hub, its short leg at the bottom and pointing back. Press it onto all four pins: its top two holes onto the pins of the hub, its corner onto the long pin, and the middle hole of its short leg onto the black pin.", "Do the same with the other L-beam."],
      { check: "The hub lies level and can't tip. Turn the front axle by hand, about 30° each way: the wheels touch nothing. A little further, and a wheel meets an L-beam." });
    for (const s of SIDES) {
      b.beam(3, [-5, 6.5, s * 3], [0, 0, 0], PLASTIC.yellow).add("longPin", [-3, 6.5, s * 3], { rot: out(-s) });
      b.pin([-4, 6.5, s * 3.5]);
      for (const y of [9.5, 10.5]) b.pin([-3, y, s * 3.5]);
    }
    b.add("hub", [-7, 11, 0], {}, "hub");
    for (const s of SIDES) {
      b.add("lbeam", [-3, 6.5, s * 4], { rot: orient([-1, 0, 0], [0, 1, 0]), args: { a: 3, b: 5, color: PLASTIC.azure } }, s < 0 ? "postL" : "postR");
    }

    b.cable("A", [[-5, 3, -2.1], [-5.6, 4.4, -5], [-5, 7.4, -5.4]], true); // behind the front wheels, also when they are turned
    // two parked cars, and the kerb
    b.add("block", [GAP[0] - PARKED.x / 2, PARKED.y / 2, LANE], { args: { ...PARKED, color: PLASTIC.red }, prop: true }, "behind");
    b.add("block", [GAP[1] + PARKED.x / 2, PARKED.y / 2, LANE], { args: { ...PARKED, color: PLASTIC.wood }, prop: true }, "ahead");
    b.add("tape", [(GAP[0] + GAP[1]) / 2, 0, 28], { args: { x: GAP[1] - GAP[0] + 2 * PARKED.x, z: 1, color: PLASTIC.black }, prop: true });
  },
  camera: { pos: [24, 26, 34], target: [-3, 5, 0] },
  done: "Every part is in. Turn the front axle by hand, first to one side, then to the other, and push the car over the table: it follows its front wheels. Then let it drive a circle.",
  controls: [{ port: "A", label: "Back wheels, motor A", min: -360, max: 360, from: "Back wheels" }, { port: "B", label: "Steering, motor B", min: -32, max: 32, from: "Front axle" }],
  demos: [
    { from: "Front wheels", caption: "The steering motor turns the whole front axle: plus is to the left, minus to the right.", code: "await motor.run_for_degrees(port.B, 30, 90)\nawait motor.run_for_degrees(port.B, -60, 90)\nawait motor.run_for_degrees(port.B, 30, 90)" },
    { from: "Front wheels", caption: "The drive motor turns both back wheels. One turn is 176 mm of table.", code: "await motor.run_for_degrees(port.A, 360, 360)\nawait motor.run_for_degrees(port.A, -360, 360)" },
    { from: "Front wheels", caption: "Steer first, then drive: the car goes round part of a circle.", code: "await motor.run_for_degrees(port.B, 30, 90)\nawait motor.run_for_degrees(port.A, 540, 360)\nawait motor.run_for_degrees(port.A, -540, 360)\nawait motor.run_for_degrees(port.B, -30, 90)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. It also knows which way the car points.", tags: ["hub"] },
    { name: "Side beams and block", group: "Body", job: "The middle of the car. They hold both motors and the hub together.", tags: ["sideL", "sideR", "block", "railL", "railR"] },
    { name: "Drive motor", group: "Drive", port: "A", job: "Turns both back wheels. Plus is forwards." },
    { name: "Back wheels", group: "Drive", job: "Push the car. They are 56 mm across, so one turn is 176 mm.", tags: ["backL", "backR"] },
    { name: "Steering motor", group: "Steering", port: "B", job: "Turns the front axle. Plus is to the left, 0 is straight ahead." },
    { name: "Front axle", group: "Steering", job: "Turns with the rotor above it and points both front wheels the same way.", steps: ["Front axle"] },
    { name: "Front wheels", group: "Steering", job: "Roll freely, each at its own speed: in a bend the outer one turns further.", tags: ["frontL", "frontR"] },
  ],
  readouts: (w: World, m: Model) => {
    const { yaw } = went(w), st = w.hub.angles().B ?? 0, way = (a: number) => (Math.abs(a) < 0.5 ? "straight ahead" : `${r0(Math.abs(a))}° to the ${a > 0 ? "left" : "right"}`), roll = (t: string) => `${r0(Math.abs(turnOf(w, m, t)))}°`;
    return [{ label: "Steering", value: way(st) }, { label: "The car points", value: way(yaw) }, { label: "Left front wheel turned", value: roll("frontL") }, { label: "Right front wheel turned", value: roll("frontR") }];
  },
  programs: [
    {
      title: "Once round", goal: "Drive one full circle and stop where it started.",
      desc: "Steer to the left, then drive. As long as the front wheels stay turned, the car goes round a circle, about 38 cm across, measured at the middle of the back axle. It needs about 60 cm by 60 cm of floor: most of it to the left, and as much behind the back wheels as in front. On a real floor the wheels grip differently: change CIRCLE until it stops where it began.",
      ideas: ["steering angle", "await"],
      uses: [{ sig: "motor.run_to_absolute_position(port, position, velocity)", desc: "turn to a place on the motor's own scale; 0 is where the two marks are in line" }],
      code: `${PRE}STEER = 30         # degrees to the left
CIRCLE = 2464      # how far the back wheels turn for one circle

async def main():
    await motor.run_to_absolute_position(port.B, STEER, 90)
    light_matrix.write("O")
    await motor.run_for_degrees(port.A, CIRCLE, 500)
    await motor.run_to_absolute_position(port.B, 0, 90)

runloop.run(main())
`,
      check: w => { const { x, z, yaw } = went(w), d = Math.hypot(x, z), a = w.hub.angles().A ?? 0; return Math.abs(a) < 1000 ? "It hasn't driven a whole circle." : d < 15 && Math.abs(yaw) < 5 ? undefined : `It stopped ${cm(d)} cm from where it started, turned by ${r0(Math.abs(yaw))}°.`; },
    },
    {
      title: "Park", goal: "Stand between the two parked cars, straight, without touching them.",
      desc: "Drive past the gap, then come back into it in two bends: the first with the wheels to the right, the second with the wheels to the left. Both bends are equally long, so the car ends up straight again. For a real one, use two boxes with 31 cm between them. Start with the back wheels 3 cm ahead of the box behind, and the right front wheel 5 cm out from the sides of the boxes.",
      ideas: ["function", "reverse", "opposite bends"],
      uses: [{ sig: "async def steer(angle)", desc: "a function of our own: await steer(-30) turns the wheels and waits until they are there" }],
      code: `${PRE}BEND = 356     # how far the back wheels turn in each bend

async def steer(angle):
    await motor.run_to_absolute_position(port.B, angle, 120)

async def drive(degrees):
    await motor.run_for_degrees(port.A, degrees, 360)

async def main():
    light_matrix.write("P")
    await steer(0)
    await drive(614)       # past the gap
    await steer(-30)
    await drive(-BEND)     # the back swings in
    await steer(30)
    await drive(-BEND)     # the front follows
    await steer(0)
    await drive(100)       # to the middle

runloop.run(main())
`,
      check: w => {
        const { x, z, yaw } = went(w), back = (BACK - 3.5) * 8 + x, front = (FRONT + 3.5) * 8 + x;
        if (Math.abs(yaw) > 4) return `It stands ${r0(Math.abs(yaw))}° askew.`;
        if (back < GAP[0] * 8 || front > GAP[1] * 8) return "It touches one of the parked cars.";
        return Math.abs(z - 144) < 16 ? undefined : z < 144 ? `It is still ${cm(144 - z)} cm too far from the kerb.` : `It is ${cm(z - 144)} cm too close to the kerb.`;
      },
    },
    {
      title: "Turn in the road", goal: "Turn round in three moves and end up facing the other way.",
      desc: "Forwards to the left, backwards to the right, forwards to the left. The car keeps turning the same way, because it changes both the steering and the direction. The hub measures how far the car has turned, so this works on different floors.",
      ideas: ["while", "yaw", "sensor in place of counting"],
      uses: [{ sig: "motion_sensor.tilt_angles()[0]", desc: "how far the hub has turned since reset_yaw, in tenths of a degree; to the left is plus" }],
      code: `from hub import port, light_matrix, motion_sensor
import motor, runloop

async def turn(steering, speed, until):
    await motor.run_to_absolute_position(port.B, steering, 120)
    motor.run(port.A, speed)
    while motion_sensor.tilt_angles()[0] < until * 10:
        await runloop.sleep_ms(10)
    motor.stop(port.A)
    await runloop.sleep_ms(200)

async def main():
    motion_sensor.reset_yaw(0)
    light_matrix.write("U")
    await turn(30, 300, 65)
    await turn(-30, -300, 115)
    await turn(30, 300, 179)
    await motor.run_to_absolute_position(port.B, 0, 120)

runloop.run(main())
`,
      check: w => { const { yaw } = went(w), off = 180 - Math.abs(yaw); return Math.abs(off) < 6 ? undefined : `It has turned ${r0(Math.abs(yaw))}°, not 180°.`; },
    },
    {
      title: "Your own drive", type: "Sandbox", goal: "No goal. It winds its way forwards, left and right.",
      desc: "Left, right, left, right: each bend is as long as the numbers in the list say. Change the list, or make it longer: the first number of each pair is the steering, the second how far the back wheels turn.",
      ideas: ["list", "for"], uses: [{ sig: "for angle, degrees in ROUTE", desc: "take the pairs of the list one after the other" }],
      code: `${PRE}ROUTE = [(25, 300), (-25, 600), (25, 600), (-25, 300)]

async def main():
    for angle, degrees in ROUTE:
        await motor.run_to_absolute_position(port.B, angle, 200)
        await motor.run_for_degrees(port.A, degrees, 400)
    await motor.run_to_absolute_position(port.B, 0, 200)

runloop.run(main())
`,
    },
  ],
});
export default car;
