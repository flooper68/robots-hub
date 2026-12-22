import * as THREE from "three";
import { pitchRadius, rackTravelPerTurn, RACK_HOLE_TO_PITCH } from "../parts/gears";
import { PLASTIC } from "../parts/materials";
import { MOTOR, SENSOR } from "../parts/specs";
import type { Placement, Project, V3 } from "./types";
import { phaseGears } from "../kinematics/phase";

// ---------------------------------------------------------------------------
// The forklift, part by part, on the hole grid (1 = 8 mm).
// x = forward, y = up, z = right. Every pin sits in two holes; how things move
// is worked out from those connections (src/kinematics), driven only by the
// motors on ports A, B (wheels) and C (lift).
// ---------------------------------------------------------------------------
const Q = Math.PI / 2;
const BASE_Y = 3.5; // hub's lowest side holes, and the side beams
const WHEEL_X = -5; // drive motor rotors
const MAST_X = 8;
const CAR_X = 9; // carriage beams slide along the front of the masts
const GEAR_TEETH = 12; // black 12-tooth double-bevel gear: meshes with the rack exactly 1 stud away
const GEAR_Y = 11.5; // mast hole 9
const RACK_X = MAST_X + pitchRadius(GEAR_TEETH) + RACK_HOLE_TO_PITCH; // = 9: the rack sits on the carriage's own axles
// distance sensor: pinned through its end holes to the right carriage beam, eyes forward
const SENSOR_Y = 9.5;
const SENSOR_X = CAR_X - (SENSOR.back + 0.5); // its end holes line up with the carriage beam
const SENSOR_Z = 2.5 + SENSOR.w / 2;
const EYES_X = SENSOR_X + SENSOR.front;
const PALLET_FRONT = 10.5;
const CRATE_FRONT = 13;

/** Euler angles that turn the part's x and y axes into the given directions. */
export function orient(xTo: V3, yTo: V3): V3 {
  const x = new THREE.Vector3(...xTo), y = new THREE.Vector3(...yTo), z = x.clone().cross(y);
  const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  return [e.x, e.y, e.z];
}

const P: Placement[] = [];
const add = (step: number, part: string, pos: V3, opts: Partial<Placement> = {}) => P.push({ step, part, pos, ...opts });
const pin = (step: number, pos: V3) => add(step, "pin", pos);
const beam = (step: number, n: number, pos: V3, rot: V3 = [0, 0, 0], color: string = PLASTIC.black) => add(step, "beam", pos, { rot, args: { n, color } });
const lbeam = (step: number, a: number, b: number, pos: V3, rot: V3, color: string) => add(step, "lbeam", pos, { rot, args: { a, b, color } });
const axle = (step: number, length: number, pos: V3) => add(step, "axle", pos, { args: { length } });
const bush = (step: number, pos: V3) => add(step, "bush", pos);

// 1 · base: hub + a long black beam on each side --------------------------------
add(1, "hub", [0, BASE_Y + 1.5, 0]); // its lowest side holes are 1.5 below its middle
for (const s of [-1, 1]) for (const x of [-4, -2, 2, 4]) pin(1, [x, BASE_Y, s * 3.5]);
for (const s of [-1, 1]) beam(2, 15, [-6, BASE_Y, s * 4]);

// 2 · drive motors: lying along the side beams, pinned through their bottom holes --
for (const x of [WHEEL_X - 1, WHEEL_X + 7]) pin(3, [x, BASE_Y, -4.5]);
add(3, "motorM", [WHEEL_X, BASE_Y, -7.5], { rot: orient([-1, 0, 0], [0, 1, 0]), args: { port: "A" } });
for (const x of [WHEEL_X - 1, WHEEL_X + 7]) pin(4, [x, BASE_Y, 4.5]);
add(4, "motorM", [WHEEL_X, BASE_Y, 7.5], { rot: orient([-1, 0, 0], [0, -1, 0]), args: { port: "B" } });

// 3 · big wheels on short axles in the rotors ------------------------------------
for (const s of [-1, 1]) axle(5, 3, [WHEEL_X, BASE_Y, s * 8.9]);
for (const s of [-1, 1]) add(6, "wheel", [WHEEL_X, BASE_Y, s * 9.425], { args: { d: 56, w: 14 } });

// 4 · front wheels on azure L-beam legs -------------------------------------------
const legRot = orient([0, -1, 0], [-1, 0, 0]); // short leg down, long leg back along the side beam
for (const s of [-1, 1]) {
  for (const x of [5, 4]) pin(7, [x, BASE_Y, s * 4.5]);
  lbeam(7, 3, 5, [MAST_X, BASE_Y, s * 5], legRot, PLASTIC.azure);
  axle(8, 4, [MAST_X, 1.5, s * 6.5]);
  // a bush either side keeps the narrow wheel in place on the axle
  bush(8, [MAST_X, 1.5, s * 5.75]);
  add(9, "wheel", [MAST_X, 1.5, s * 6.5], { args: { d: 24, w: 7 } });
  bush(9, [MAST_X, 1.5, s * 7.25]);
}

// 5 · mast: azure L-beam feet and two tall black beams ------------------------------
for (const s of [-1, 1]) {
  for (const x of [7, 6]) pin(10, [x, BASE_Y, s * 3.5]);
  lbeam(10, 3, 5, [MAST_X, BASE_Y, s * 3], [0, Math.PI, 0], PLASTIC.azure); // short leg back, long leg up
  for (const y of [5.5, 7.5]) pin(11, [MAST_X, y, s * 2.5]);
  beam(11, 15, [MAST_X, BASE_Y, s * 2], [0, 0, Q]);
}

// 6 · lift motor and gear ---------------------------------------------------------
// the large motor lies along the outside of the left mast, rotor facing it, pinned through its top-face holes
for (const y of [GEAR_Y - 2, GEAR_Y + 2]) pin(12, [MAST_X, y, -3]);
add(12, "motorL", [MAST_X, GEAR_Y, -2.5 - MOTOR.rotorProud], { args: { port: "C" } });
add(13, "gear", [MAST_X, GEAR_Y, 0], { args: { teeth: GEAR_TEETH } });
axle(13, 7, [MAST_X, GEAR_Y, -1]); // through the motor, left mast, gear, right mast

// 7 · fork carriage: slides on the masts, rack meshes with the gear ------------------
const forkRot = orient([0, 1, 0], [1, 0, 0]); // short leg up the carriage, long leg forward
for (const s of [-1, 1]) {
  beam(14, 15, [CAR_X, 1.5, s * 2], [0, 0, Q]);
  for (const y of [1.5, 2.5]) pin(14, [CAR_X, y, s * 1.5]);
  lbeam(14, 2, 4, [CAR_X, 1.5, s * 1], forkRot, PLASTIC.yellow); // the forks
}
// the guide that keeps the carriage on the masts: an H-frame on the outside of the right carriage
// beam, wrapping round the right mast, with a pin in its back hole behind the mast. The mast is caught
// between the carriage beam in front and the pin behind, so the carriage can only slide up and down.
// (The left side can't have one: the lift motor sits there.)
const GUIDE_Y = 13.5; // the H-frame's middle: its holes are 2 above and below
add(14, "hframe", [MAST_X, GUIDE_Y, 3]);
for (const y of [GUIDE_Y - 2, GUIDE_Y + 2]) pin(14, [CAR_X, y, 2.5]); // into the right carriage beam
pin(14, [MAST_X - 1, GUIDE_Y - 2, 2.5]); // its free end sits just behind the right mast
// the rack locks onto two axles through its cross holes, 5 studs either side of its middle
const RACK_MID = 8.5;
add(15, "rack", [RACK_X, RACK_MID, 0], { args: { n: 13 } });
for (const y of [RACK_MID - 5, RACK_MID + 5]) axle(15, 4, [RACK_X, y, 0]); // through both carriage beams and the rack
// the backer: a roller pressing the rack's back face, right opposite the gear, so under load the rack
// can't lean away and skip teeth. Two L-beams 3×5 inside the masts, their short legs forward at the
// gear's height (the corner on the gear's axle), pinned to the masts above it; an axle across their
// front ends carries a bush that rolls on the back of the rack.
for (const s of [-1, 1]) {
  lbeam(15, 3, 5, [MAST_X, GEAR_Y, s * 1], [0, 0, 0], PLASTIC.azure);
  for (const y of [GEAR_Y + 3, GEAR_Y + 4]) pin(15, [MAST_X, y, s * 1.5]);
}
axle(15, 3, [MAST_X + 2, GEAR_Y, 0]);
bush(15, [MAST_X + 2, GEAR_Y, 0]);

// 8 · distance sensor, pinned to the right carriage beam ----------------------------
for (const y of [SENSOR_Y - 1, SENSOR_Y + 1]) pin(16, [CAR_X, y, 2.5]);
add(16, "distance", [SENSOR_X, SENSOR_Y, SENSOR_Z], { args: { port: "D" } });

// every gear turned on its axle so its teeth sit in its partner's gaps
phaseGears(P);

// 9 · cables (decoration: they ride on the chassis) ------------------------------------
// The hub's six sockets (LDraw 45601) sit 1.4 above its middle, at x = 2 (A/B), 0 (C/D)
// and −2 (E/F), in its long sides (z = ±3.5). A plug goes in sideways, half its length
// in the socket, so a cable ends 0.9 out from the side, pointing straight at the hub.
export const PORTS: Record<string, V3> = {
  A: [2, 6.4, -3.5], C: [0, 6.4, -3.5], E: [-2, 6.4, -3.5],
  B: [2, 6.4, 3.5], D: [0, 6.4, 3.5], F: [-2, 6.4, 3.5],
};
export const plugEnd = (port: string, out = 0.9, hubY = 5): V3 => { const [x, y, z] = PORTS[port]; return [x, y - 5 + hubY, z + Math.sign(z) * out]; };
// Each cable leaves its motor or sensor from the middle of the back end, the way the real ones do.
// a straight run into the plug, so the cable meets its back face square on
export const into = (port: string) => [plugEnd(port, 2.3), plugEnd(port, 1.6), plugEnd(port)];
export const CABLES: V3[][] = [
  // A, B: the drive motors' back ends are at x = 2.5, z = ∓6 (their bodies span |z| 4.5…7.5); up the outside of the hub
  [[2.5, 3.5, -6], [3.0, 3.8, -6.2], [3.1, 5.0, -6.5], [2.5, 6.1, -6.5], ...into("A")],
  [[2.5, 3.5, 6], [3.0, 3.8, 6.2], [3.1, 5.0, 6.5], [2.5, 6.1, 6.5], ...into("B")],
  // C: the lift motor's back end faces the hub at x = 0.5, z = −5; straight down past drive motor A
  [[0.5, GEAR_Y, -5], [-0.1, 11.0, -5.3], [-0.2, 9.0, -6.1], [-0.1, 7.3, -6.5], ...into("C")],
  // D: from the sensor's back on the carriage, along above the hub's edge, then down into D
  [[SENSOR_X + SENSOR.back, SENSOR_Y, SENSOR_Z], [SENSOR_X + SENSOR.back - 0.8, SENSOR_Y - 0.1, SENSOR_Z], [5.5, 8.9, 6.2], [2.0, 8.4, 6.4], [0.2, 7.3, 6.5], ...into("D")],
];
CABLES.forEach(pts => add(17, "cable", [0, 0, 0], { args: { pts: JSON.stringify(pts) } }));

// scenery: a pallet with a wide box on it ------------------------------------------------
add(18, "pallet", [PALLET_FRONT + 3, 0, 0], { prop: true });
add(18, "crate", [CRATE_FRONT + 1.5, 2.6, 0], { prop: true });

// ---------------------------------------------------------------------------
const WHEEL_MM = 56;
/** Wheel degrees to roll `mm` along the floor. */
export const wheelDeg = (mm: number) => Math.round((mm / (Math.PI * WHEEL_MM)) * 360);
/** Lift motor degrees to raise the forks by `mm` (gear pitch radius × angle). */
const liftDeg = (mm: number) => Math.round((mm / (rackTravelPerTurn(GEAR_TEETH) * 8)) * 360);
const LIFT_MM = 30;
const SEE_MM = 100;
// After the sensor sees the box at SEE_MM, roll until the eyes are 5 mm from it.
const CREEP_MM = SEE_MM - (CRATE_FRONT - EYES_X) * 8;

const CODE = `from hub import port, light_matrix, sound
import motor, motor_pair, distance_sensor, runloop

# Left wheel motor in A, right wheel motor in B
motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)

LIFT = port.C      # large motor: turns the gear that pushes the rack
EYES = port.D      # distance sensor on the fork carriage

async def main():
    light_matrix.write("GO")

    # 1. Drive forward until the box is ${SEE_MM / 10} cm away
    motor_pair.move(motor_pair.PAIR_1, 0, velocity=300)
    while True:
        d = distance_sensor.distance(EYES)   # millimetres, -1 = nothing seen
        if 0 < d < ${SEE_MM}:
            break
        await runloop.sleep_ms(20)
    motor_pair.stop(motor_pair.PAIR_1)

    # 2. The sensor can't see closer than about 4 cm, so roll the last
    #    ${Math.round(CREEP_MM)} mm by counting wheel degrees instead
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, ${wheelDeg(CREEP_MM)}, 0, velocity=200)

    # 3. Lift ${LIFT_MM} mm. The gear is on the left of the rack,
    #    so turning the motor backwards pushes the rack up.
    await sound.beep(880, 200)
    await motor.run_for_degrees(LIFT, -${liftDeg(LIFT_MM)}, 200)

    # 4. Back up and turn around
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, -${wheelDeg(60)}, 0, velocity=300)
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 420, 100, velocity=300)

    # 5. Put the load down
    await motor.run_for_degrees(LIFT, ${liftDeg(LIFT_MM)}, 200)
    light_matrix.write("OK")

runloop.run(main())
`;


const LIFT_CODE = `from hub import port, light_matrix
import motor, runloop

async def main():
    light_matrix.write("UP")
    await motor.run_for_degrees(port.C, -${liftDeg(40)}, 200)   # backwards = forks up
    await runloop.sleep_ms(500)
    light_matrix.write("DN")
    await motor.run_for_degrees(port.C, ${liftDeg(40)}, 200)

runloop.run(main())
`;

const FREE_CODE = `from hub import port, light_matrix
import motor, motor_pair, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)

async def main():
    light_matrix.write("HI")
    # drive forward one wheel turn, then spin a quarter turn
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=300)
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 300, 100, velocity=300)

runloop.run(main())
`;

export const forklift: Project = {
  id: "forklift",
  name: "Forklift",
  blurb: "Finds a box with its distance sensor, slides its forks under the pallet, lifts it and carries it away.",
  time: "about 60 min",
  level: "Beginner+",
  placements: P,
  start: { x: -16 },
  code: CODE,
  controls: [{ port: "C", label: "Lift motor C", min: -liftDeg(48), max: 0, fromStep: 15 }],
  mechanics: [
    { fromStep: 6, caption: "Motors A and B turn the back wheels the same way: the forklift drives straight.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=360)\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, -360, 0, velocity=360)" },
    { fromStep: 6, caption: "One wheel forwards, one backwards: it turns on the spot. That's how it steers.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 300, 100, velocity=360)\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, 300, -100, velocity=360)" },
    { fromStep: 13, caption: "Motor C turns the gear. With the carriage on, its teeth push the rack and the forks slide straight up the mast.", code: `await motor.run_for_degrees(port.C, -${liftDeg(40)}, 200)\nawait motor.run_for_degrees(port.C, ${liftDeg(40)}, 200)` },
  ],
  programs: [
    {
      id: "P01", title: "Pick up a pallet", type: "Program", needs: "", goalCheck: "deliver",
      desc: "Drive until the sensor sees the box, slide under the pallet, lift, back up and set it down.",
      goal: "Pick up the pallet, carry it away and set it down somewhere else.",
      ideas: ["motor_pair", "distance_sensor", "while", "await"],
      uses: [
        { sig: "motor_pair.move(pair, steering, velocity=…)", desc: "drive both wheels until told to stop" },
        { sig: "distance_sensor.distance(port.D)", desc: "distance to the box in millimetres, or -1" },
        { sig: "motor.run_for_degrees(port.C, degrees, velocity)", desc: "turn the lift motor; negative lifts" },
      ],
      code: CODE,
    },
    {
      id: "P02", title: "Lift and lower", type: "Program", needs: "", goalCheck: "lift",
      desc: "Raise the forks, wait a moment, and lower them again.",
      goal: "Lift the forks at least 30 mm and bring them back to the floor.",
      ideas: ["motor", "await", "runloop.sleep_ms"],
      uses: [
        { sig: "motor.run_for_degrees(port.C, degrees, velocity)", desc: "turn the lift motor; negative lifts" },
        { sig: "runloop.sleep_ms(ms)", desc: "wait without blocking the hub" },
      ],
      code: LIFT_CODE,
    },
    {
      id: "P03", title: "Free drive", type: "Sandbox", needs: "",
      desc: "An open floor and a pallet. Try your own ideas.",
      goal: "No goal. Drive around, time yourself, invent a challenge for a friend.",
      ideas: ["anything"],
      uses: [
        { sig: "motor_pair.move_for_degrees(pair, degrees, steering, velocity=…)", desc: "drive a set distance; steering 100 spins" },
        { sig: "light_matrix.write(text)", desc: "show text on the hub" },
      ],
      code: FREE_CODE,
    },
  ],
  components: [
    { ref: "RH-01", name: "Hub", group: "Drive base", device: "Hub", job: "The computer and battery. It is also the body: everything else is pinned to it.", match: p => p.part === "hub" },
    { ref: "RH-02", name: "Side beams", group: "Drive base", job: "The chassis rails. The motors, front legs and mast all pin onto them.", match: p => p.step === 2 || (p.step === 1 && p.part === "pin") },
    { ref: "RH-03", name: "Drive motor L", group: "Drive base", port: "A", device: "Medium motor", job: "Turns the left wheel. Equal speed with B drives straight; a difference steers.", match: p => p.step === 3 },
    { ref: "RH-04", name: "Drive motor R", group: "Drive base", port: "B", device: "Medium motor", job: "Turns the right wheel. Paired with A as one drive base.", match: p => p.step === 4 },
    { ref: "RH-05", name: "Drive wheels", group: "Drive base", job: "Carry most of the weight and push the forklift along.", match: p => p.step === 5 || p.step === 6 },
    { ref: "RH-06", name: "Front wheels", group: "Drive base", job: "Free-spinning wheels on L-shaped legs that keep the front up.", match: p => p.step >= 7 && p.step <= 9 },
    { ref: "RH-07", name: "Mast", group: "Lifting mast", job: "Two upright beams on L-shaped feet. The carriage slides along their front.", match: p => p.step === 10 || p.step === 11 },
    { ref: "RH-08", name: "Lift motor", group: "Lifting mast", port: "C", device: "Large motor", job: "Turns the gear that pushes the rack. Backwards lifts the forks.", match: p => p.step === 12 },
    { ref: "RH-09", name: "Pinion gear", group: "Lifting mast", job: "A 12-tooth gear on the lift motor's axle, meshed with the rack.", match: p => p.step === 13 },
    { ref: "RH-10", name: "Carriage", group: "Lifting mast", job: "Slides up the masts. The gear rack is locked onto it with two axles.", match: p => (p.step === 14 && p.part !== "lbeam") || p.step === 15 },
    { ref: "RH-11", name: "Forks", group: "Lifting mast", job: "Two L-shaped arms that slide under the pallet and lift it.", match: p => p.step === 14 && p.part === "lbeam" },
    { ref: "RH-12", name: "Distance sensor", group: "Sensors", port: "D", device: "Distance sensor", job: "Measures how far the box is, so the program knows when to stop.", match: p => p.step === 16 },
  ],
  labels: Object.entries(PORTS).map(([k, pos]) => ({ step: 17, text: k, pos: [pos[0], pos[1] + 1.1, pos[2] + Math.sign(pos[2]) * 0.6] as V3, kind: "port" as const })),
  camera: { pos: [-28, 26, 44], target: [6, 7, 0] },
  done: "Every part is in. Turn motor C by hand and the gear walks the rack up the masts; drive A and B together and it rolls. Now teach it to find and lift a pallet.",
  steps: [
    {
      title: "Find all the parts", tray: true,
      goal: "Everything you need, laid out on the mat. Find each one in your set.",
      do: ["Charge the hub first, so it's ready when you program it.", "Count holes, not studs: a \"Beam 15\" has 15 holes in a row."],
    },
    {
      title: "Pins in the hub", check: "Eight pins, four on each long side.",
      goal: "The hub is the body of the forklift. Pins along its sides will hold the frame.",
      do: ["Lay the hub flat with the light matrix up and the Bluetooth button end forwards.", "Push 4 black pins into each long side: the lowest hole of each corner column, and the low hole between the column and the middle."],
      tip: "<b>Two pins or more</b> between two parts lock them together. One pin alone would let them swivel.",
    },
    {
      title: "Side beams", check: "Both beams stick out 3 holes past the front of the hub.",
      goal: "A long black beam on each side makes the chassis.",
      do: ["Press a black Beam 15 onto the pins on each side, sticking out 3 holes past the front end of the hub."],
    },
    {
      title: "Left drive motor", mechanism: "diff", check: "The rotor faces outwards.",
      goal: "A medium motor that will turn the left back wheel.",
      do: ["Push 2 black pins into the outside of the left beam: hole 1 and hole 9 from the back.", "Lay a medium motor along the beam, white end at the back, rotor facing out, and press its bottom holes onto the pins."],
    },
    {
      title: "Right drive motor", mechanism: "diff", check: "Both motors are mirror images.",
      goal: "The same on the right side.",
      do: ["Two pins in the right beam, holes 1 and 9 from the back.", "Press the second medium motor onto them, rotor facing out."],
      tip: "<b>Mirror images</b> matter: to drive forwards the left motor turns one way and the right one the other. motor_pair handles that for you.",
    },
    {
      title: "Axles in the rotors", mechanism: "wheel",
      goal: "A short yellow axle sticks out of each motor.",
      do: ["Push a yellow Axle 3 into the cross hole in the middle of each rotor."],
      tip: "<b>Cross holes lock, round holes turn.</b> An axle in a cross hole turns with it.",
    },
    {
      title: "Big wheels", mechanism: "wheel", check: "Each wheel turns with its rotor and doesn't rub the beam.",
      goal: "A big wheel on each axle.",
      do: ["Press a big wheel onto each yellow axle.", "Press \"Show how it moves\" to watch the motors drive and steer."],
    },
    {
      title: "Front legs", check: "The short legs hang straight down at the very front.",
      goal: "Two azure L-beams will carry the small front wheels.",
      do: ["Pin an azure L-beam 3×5 to the outside of each side beam with 2 pins, long leg along the beam, short leg hanging down at the front."],
    },
    {
      title: "Front axles",
      goal: "An axle through the bottom of each leg, with a bush.",
      do: ["Push a black Axle 4 through the bottom hole of each short leg.", "Slide a grey bush onto each axle, against the leg."],
    },
    {
      title: "Front wheels", check: "All four wheels touch the table, and the small ones spin freely.",
      goal: "Small free wheels keep the front up.",
      do: ["Slide a small white wheel onto each axle, then another bush to hold it on."],
      tip: "<b>Free wheels</b> sit on axles in round holes, so they spin by themselves as the forklift rolls.",
    },
    {
      title: "Mast feet", mechanism: "guide",
      goal: "Two more azure L-beams stand up at the front.",
      do: ["Pin an azure L-beam 3×5 inside the front end of each side beam with 2 pins, long leg pointing up."],
    },
    {
      title: "Masts", mechanism: "guide", check: "The masts are parallel, 4 holes apart, and stiff when you push their tops.",
      goal: "Two tall black beams. The fork carriage will slide along them.",
      do: ["Pin a black Beam 15 to the inside of each L-beam's long leg with 2 pins, standing straight up."],
    },
    {
      title: "Lift motor", mechanism: "rack",
      goal: "The large motor on the outside of the left mast.",
      do: ["Two black pins through the motor's top-face holes, either side of the rotor.", "Press it onto the left mast with the rotor centred on mast hole 9, white end forwards."],
    },
    {
      title: "Gear and axle", mechanism: "rack", check: "Turning the gear by hand turns the rotor too.",
      goal: "A small 12-tooth gear between the masts, on the motor's axle.",
      do: ["Hold the black 12-tooth gear between the masts.", "Push a yellow Axle 7 from the right through the right mast, the gear and the left mast, into the rotor."],
      tip: "<b>A small gear lifts slowly but strongly.</b> One turn of the motor raises the forks by 12 teeth, about 38 mm.",
    },
    {
      title: "Carriage and forks",
      goal: "Two beams with a yellow fork at the bottom of each.",
      do: ["Stand two black Beam 15s 4 holes apart.", "Pin a yellow L-beam 2×4 to the inside bottom of each with 2 pins, long leg forwards: the forks.",
        "Set the carriage against the front of the masts.", "Hook a grey H-frame round the outside of the right mast: two pins through its front holes into the right carriage beam (holes 11 and 15), and one pin in its lower back hole, behind the mast."],
      check: "Pull the carriage forwards: the pin behind the right mast stops it. It can still slide up and down.",
      tip: "<b>A guide, not glue:</b> the mast is caught between the carriage in front and the pin behind, so the carriage can't fall off but can still slide.",
    },
    {
      title: "Gear rack and backer", mechanism: "rack",
      goal: "The rack locks the carriage onto the gear.",
      do: ["Put the black gear rack upright between the carriage beams, teeth facing back.", "Push a black Axle 4 through hole 3 of both beams and the rack's lower cross hole, and another through hole 13 and the upper one.",
        "The backer: pull the gear's axle out to the left mast, slip an azure L-beam 3×5 onto it inside each mast (corner hole on the axle, short leg forwards, long leg up) and push the axle back.",
        "Pin each L-beam's long leg to its mast through its top two holes.",
        "Slide a bush onto an Axle 3 and push it through the L-beams' front holes: the bush rolls on the back of the rack."],
      check: "Drag the lift slider, then push down hard on the forks: the bush keeps the rack in the gear and no teeth click.",
      tip: "<b>Why it clicked:</b> the gear pushes the rack away as it lifts. The bush behind the rack pushes back, right where the teeth meet.",
    },
    {
      title: "Distance sensor", check: "The eyes face forwards and nothing touches it when the forks go up.",
      goal: "The sensor rides on the carriage and looks over the forks.",
      do: ["Two black pins into the outside of the right carriage beam, holes 8 and 10 from the bottom.", "Press the sensor's end holes onto them, eyes forwards."],
      tip: "<b>Fun fact:</b> the sensor sends out sound too high to hear and times the echo, like a bat.",
    },
    {
      title: "Cables", check: "A and B go to the wheel motors, C to the lift motor, D to the sensor.",
      goal: "Every motor and sensor in its own port.",
      ports: { A: "Left wheel", B: "Right wheel", C: "Lift motor", D: "Distance sensor", E: "", F: "" },
      do: ["Plug each cable into the port shown on the model.", "Leave the sensor cable a little loose so the carriage can rise."],
    },
    {
      title: "Program it", program: true,
      goal: "This is real Python. Press Run to try it on the 3D forklift, change it and run it again.",
      do: [
        "Press Run. The program drives the motors, and the forklift moves exactly as the motors and gears make it.",
        "Try changing the numbers: the speed, or how far it lifts.",
        "When you're happy, copy it into a new Python project in your hub's coding app and run it on the real robot.",
      ],
      tip: "<b>Starting position:</b> put the forks down and a wide box on a pallet about 15 cm in front, like in the 3D view. The sensor sits to the right of the forks, so the box must be wide enough for it to see.",
    },
  ],
};
