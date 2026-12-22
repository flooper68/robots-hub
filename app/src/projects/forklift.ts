import { orient } from "../library/orient";
export { orient };
import { rackTravelPerTurn } from "../parts/gears";
import { PLASTIC } from "../parts/materials";
import { MOTOR, SENSOR, SPECS } from "../parts/specs";
import type { Placement, Project, V3 } from "./types";
import { assemble } from "../kinematics/assemble";
import { fitGears, phaseGears } from "../kinematics/phase";
import { routeCable } from "./route";

// ---------------------------------------------------------------------------
// The forklift, part by part, on the hole grid (1 = 8 mm).
// x = forward, y = up, z = right. How things move is worked out from which holes
// the pins and axles are in (src/kinematics), driven only by the motors on ports
// A, B (wheels) and C (lift).
//
// The rover uses steps 1–9 and the grabber steps 1–13, parts and words: keep them true for those two as well.
// ---------------------------------------------------------------------------
const Q = Math.PI / 2;
const BASE_Y = 3.5; // hub's lowest side holes, and the side beams
const BEAM_X = -5; // back end of the side beams: they reach to x = 9
// The hub, the heaviest part, is right at the back, and the drive wheels are close to the middle of the weight.
// On a turn the front wheels are dragged sideways: the less weight on them, the better. With the weight more than
// about 3.5 holes ahead of the drive wheels, those slip and the robot no longer turns.
const HUB_X = -3;
const WHEEL_X = -1;
const MAST_X = 8;
const CAR_X = 9; // the carriage's beams slide along the front of the masts
const GEAR_TEETH = 12; // meshes with the rack exactly 1 hole away
const GEAR_Y = 11.5; // mast hole 9
// distance sensor: pinned through its end holes to the right carriage beam, eyes forward
const SENSOR_Y = 9.5;
const SENSOR_X = CAR_X - (SENSOR.back + 0.5); // its end holes line up with the carriage beam
const SENSOR_Z = 2.5 + SENSOR.w / 2;
const EYES_X = SENSOR_X + SENSOR.front;
const EYES_GAP_MM = 10; // how far the eyes stop from the box
const CRATE_FRONT = EYES_X + EYES_GAP_MM / 8;
const PALLET_FRONT = CRATE_FRONT - 1.5; // the box stands on the middle of it

const P: Placement[] = [];
const add = (step: number, part: string, pos: V3, opts: Partial<Placement> = {}) => P.push({ step, part, pos, ...opts });
const pin = (step: number, pos: V3) => add(step, "pin", pos);
const longPin = (step: number, pos: V3) => add(step, "longPin", pos);
const beam = (step: number, n: number, pos: V3, rot: V3 = [0, 0, 0], color: string = PLASTIC.black) => add(step, "beam", pos, { rot, args: { n, color } });
const lbeam = (step: number, a: number, b: number, pos: V3, rot: V3, color: string) => add(step, "lbeam", pos, { rot, args: { a, b, color } });
const axle = (step: number, length: number, pos: V3) => add(step, "axle", pos, { args: { length } });
const bush = (step: number, pos: V3) => add(step, "bush", pos);
const SIDES = [-1, 1];

// hub: three pins a side, in the front three of its four lowest side holes (-4, -2, 2, 4 from its middle) ----
add(1, "hub", [HUB_X, BASE_Y + 1.5, 0]); // those holes are 1.5 below its middle
for (const s of SIDES) for (const x of [-2, 2, 4]) pin(1, [HUB_X + x, BASE_Y, s * 3.5]);
for (const s of SIDES) beam(2, 15, [BEAM_X, BASE_Y, s * 4]);

// drive motors: lying along the side beams, on two pins in their bottom holes. The front one is long and
// sticks out inside the beam too: the mast's foot goes on it -------------------------------------
pin(3, [WHEEL_X - 1, BASE_Y, -4.5]);
longPin(3, [WHEEL_X + 7, BASE_Y, -4]);
add(3, "motorM", [WHEEL_X, BASE_Y, -7.5], { rot: orient([-1, 0, 0], [0, 1, 0]), args: { port: "A" } });
pin(4, [WHEEL_X - 1, BASE_Y, 4.5]);
longPin(4, [WHEEL_X + 7, BASE_Y, 4]);
add(4, "motorM", [WHEEL_X, BASE_Y, 7.5], { rot: orient([-1, 0, 0], [0, -1, 0]), args: { port: "B" } });

// big wheels, on axles three holes deep in the motors ----------------------------------------------
for (const s of SIDES) axle(5, 5, [WHEEL_X, BASE_Y, s * 8]);
for (const s of SIDES) add(6, "wheel", [WHEEL_X, BASE_Y, s * 9.425], { args: { d: 56, w: 14 } });

// front wheels: a T-beam hanging from the end of each side beam, and a beam 2 behind it, so that the axle
// sits in two holes -----------------------------------------------------------------------------
for (const s of SIDES) {
  for (const x of [8, 9]) pin(7, [x, BASE_Y, s * 4.5]);
  add(7, "tbeam", [MAST_X, BASE_Y, s * 5], { rot: orient([0, -1, 0], [1, 0, 0]), args: { color: PLASTIC.black } });
  add(7, "axlePin", [MAST_X, 2.5, s * 4.5], { rot: s > 0 ? [Math.PI, 0, 0] : [0, 0, 0] }); // pin in the T, axle in the beam 2
  add(7, "beam2", [MAST_X, 2.5, s * 4], { rot: [0, 0, -Q] });
  axle(8, 5, [MAST_X, 1.5, s * 5]);
  bush(8, [MAST_X, 1.5, s * 3]);
  add(9, "wheel", [MAST_X, 1.5, s * 6], { args: { d: 24, w: 7 } });
  bush(9, [MAST_X, 1.5, s * 7]);
}

// mast: azure L-beam feet and two tall black beams ---------------------------------------------------
for (const s of SIDES) {
  pin(10, [7, BASE_Y, s * 3.5]); // the other hole goes on the motor's long pin
  lbeam(10, 3, 5, [MAST_X, BASE_Y, s * 3], [0, Math.PI, 0], PLASTIC.azure); // short leg back, long leg up
  for (const y of [5.5, 7.5]) pin(11, [MAST_X, y, s * 2.5]);
  beam(11, 15, [MAST_X, BASE_Y, s * 2], [0, 0, Q]);
}

// lift motor, along the outside of the left mast. Its rotor stands a hole proud of its face: long pins and
// a beam 1 on each bridge the gap --------------------------------------------------------------------
for (const y of [GEAR_Y - 2, GEAR_Y + 2]) { longPin(12, [MAST_X, y, -3]); beam(12, 1, [MAST_X, y, -3]); }
add(12, "motorL", [MAST_X, GEAR_Y, -2.5 - MOTOR.rotorProud], { args: { port: "C" } });
add(13, "gear", [MAST_X, GEAR_Y, 0], { args: { teeth: GEAR_TEETH } });
axle(13, 8, [MAST_X, GEAR_Y, -0.5]); // through the motor's rotor, left mast, gear, right mast
bush(13, [MAST_X, GEAR_Y, 3]);

// fork carriage, in two halves. In each: a beam in front of the mast, a T-beam beside it reaching back, and a
// beam 1 on the T's end behind it, so it can only slide up and down ---------------------------------------
const GUIDE_Y = 4.5;
for (const s of SIDES) {
  beam(14, 15, [CAR_X, 1.5, s * 2], [0, 0, Q]);
  for (const y of [1.5, 2.5]) pin(14, [CAR_X, y, s * 1.5]);
  lbeam(14, 2, 4, [CAR_X, 1.5, s], orient([0, 1, 0], [1, 0, 0]), PLASTIC.yellow); // short leg up the carriage, long leg forward
  for (const x of [10, 11]) pin(14, [x, 1.5, s * 1.5]); // not 12: the last hole of a 2×4 L-beam's long leg is a cross hole
  beam(14, 7, [10, 1.5, s * 2], [0, 0, 0], PLASTIC.azure); // the fork
  for (const y of [GUIDE_Y, GUIDE_Y + 1]) pin(14, [CAR_X, y, s * 1.5]);
  add(14, "tbeam", [CAR_X, GUIDE_Y, s], { rot: orient([-1, 0, 0], [0, 1, 0]), args: { color: PLASTIC.black } });
  pin(14, [MAST_X - 1, GUIDE_Y, s * 1.5]);
  beam(14, 1, [MAST_X - 1, GUIDE_Y, s * 2]);
}
// the rack, locked on two axles that join the halves: its cross holes are 5 either side of its middle
const RACK_MID = 8.5;
add(15, "rack", [CAR_X, RACK_MID, 0], { args: { n: 13 } });
for (const y of [RACK_MID - 5, RACK_MID + 5]) {
  axle(15, 6, [CAR_X, y, 0]);
  for (const s of SIDES) add(15, "halfBush", [CAR_X, y, s * 2.75]);
}
for (const s of SIDES) bush(15, [CAR_X, RACK_MID + 5, s]); // at the lower axle the T-beams fill this space
// the backer: a bush in front of the rack, at its smooth back, right opposite the gear, so under load the rack can't lean away and
// skip teeth. It is on an axle between two L-beams inside the masts, which also keep the rack in the middle.
const backer = new Set<Placement>(), from = P.length;
for (const s of SIDES) {
  lbeam(15, 3, 5, [MAST_X, GEAR_Y, s], [0, 0, 0], PLASTIC.azure);
  for (const y of [GEAR_Y + 3, GEAR_Y + 4]) pin(15, [MAST_X, y, s * 1.5]);
}
axle(15, 3, [MAST_X + 2, GEAR_Y, 0]);
bush(15, [MAST_X + 2, GEAR_Y, 0]);
P.slice(from).forEach(p => backer.add(p));

// distance sensor, pinned to the right carriage beam -------------------------------------------------
for (const y of [SENSOR_Y - 1, SENSOR_Y + 1]) pin(16, [CAR_X, y, 2.5]);
add(16, "distance", [SENSOR_X, SENSOR_Y, SENSOR_Z], { args: { port: "D" } });

// the gear turned with its axle until its teeth sit in the rack's gaps
fitGears(P, assemble(P, p => SPECS[p.part]?.(p.args ?? {}), () => true));
phaseGears(P);

// cables ------------------------------------------------------------------------------------------
// The hub's six sockets (LDraw 45601) sit 1.4 above its middle, at x = 2 (A/B), 0 (C/D)
// and −2 (E/F), in its long sides (z = ±3.5). A plug goes in sideways, half its length
// in the socket, so a cable ends 0.9 out from the side, pointing straight at the hub.
/** The sockets of a hub with its middle at x = 0, y = 5. */
export const PORTS: Record<string, V3> = {
  A: [2, 6.4, -3.5], C: [0, 6.4, -3.5], E: [-2, 6.4, -3.5],
  B: [2, 6.4, 3.5], D: [0, 6.4, 3.5], F: [-2, 6.4, 3.5],
};
/** Where a cable into the forklift's hub ends. */
export const plugEnd = (port: string, out = 0.9, hubY = 5): V3 => { const [x, y, z] = PORTS[port]; return [HUB_X + x, y - 5 + hubY, z + Math.sign(z) * out]; };
/** A straight run into the plug, so the cable meets its back face square on. */
export const into = (port: string) => [plugEnd(port, 2.3), plugEnd(port, 1.6), plugEnd(port)];
/** The cables to A, B, C and D, each found round the parts (route.ts). */
export const CABLES: V3[][] = ["A", "B", "C", "D"].map(port => routeCable(P, P.findIndex(p => p.args?.port === port), port));
CABLES.forEach((pts, k) => add(17, "cable", [0, 0, 0], { args: { to: "ABCD"[k], pts: JSON.stringify(pts) } }));

// scenery: a pallet with a wide box on it -------------------------------------------------
add(18, "pallet", [PALLET_FRONT + 3, 0, 0], { prop: true });
add(18, "crate", [CRATE_FRONT + 1.5, 2.6, 0], { prop: true });

// ---------------------------------------------------------------------------
const WHEEL_MM = 56;
/** Wheel degrees to roll `mm` along the floor. */
export const wheelDeg = (mm: number) => Math.round((mm / (Math.PI * WHEEL_MM)) * 360);
/** Lift motor degrees to raise the forks by `mm` (gear pitch radius × angle). */
const liftDeg = (mm: number) => Math.round((mm / (rackTravelPerTurn(GEAR_TEETH) * 8)) * 360);
const LIFT_MM = 30;
/** As far as the carriage goes up: 5 holes, then its T-beams meet the L-beams of the backer. */
const TOP_MM = 40;
const SEE_MM = 100;
// After the sensor sees the box at SEE_MM, roll until the eyes are EYES_GAP_MM from it.
const CREEP_MM = SEE_MM - EYES_GAP_MM;
/** Wheel degrees that turn the robot by `deg` on the spot (the wheels are 2 × 9.425 holes apart). */
const spinDeg = (deg: number) => wheelDeg((deg * Math.PI / 180) * 9.425 * 8);

const CODE = `from hub import port, light_matrix, sound
import motor, motor_pair, distance_sensor, runloop

# Left wheel motor in A, right wheel motor in B
motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)

LIFT = port.C      # large motor: turns the gear that moves the rack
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

    # 2. The sensor can't see things that are very close, so roll the next
    #    ${CREEP_MM} mm by counting wheel degrees instead
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, ${wheelDeg(CREEP_MM)}, 0, velocity=200)

    # 3. Lift ${LIFT_MM} mm. Forwards is clockwise, seen from the rotor's side:
    #    that moves the rack down, so backwards moves it up.
    await sound.beep(880, 200)
    await motor.run_for_degrees(LIFT, -${liftDeg(LIFT_MM)}, 200)

    # 4. Back up 6 cm, turn around and drive 10 cm away
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, -${wheelDeg(60)}, 0, velocity=300)
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, ${spinDeg(180)}, 100, velocity=200)
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, ${wheelDeg(100)}, 0, velocity=300)

    # 5. Put the load down
    await motor.run_for_degrees(LIFT, ${liftDeg(LIFT_MM)}, 200)
    light_matrix.write("OK")

runloop.run(main())
`;


const LIFT_CODE = `from hub import port, light_matrix
import motor, runloop

async def main():
    light_matrix.write("UP")
    await motor.run_for_degrees(port.C, -${liftDeg(TOP_MM)}, 200)   # backwards = forks up
    await runloop.sleep_ms(500)
    light_matrix.write("DN")
    await motor.run_for_degrees(port.C, ${liftDeg(TOP_MM)}, 200)

runloop.run(main())
`;

const FREE_CODE = `from hub import port, light_matrix
import motor, motor_pair, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)

async def main():
    light_matrix.write("HI")
    # spin a quarter turn, then drive forward one wheel turn
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, ${spinDeg(90)}, 100, velocity=200)
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=300)

runloop.run(main())
`;

/** The parts that reach forward under the pallet (and the pins between them). */
const isFork = (p: Placement) => p.step === 14 && p.pos[1] < 3 && !(p.part === "beam" && p.args?.n === 15);

export const forklift: Project = {
  id: "forklift",
  name: "Forklift",
  blurb: "Finds a box with its distance sensor, slides its forks under the pallet, lifts it and carries it away.",
  time: "about 75 min",
  level: "Beginner+",
  placements: P,
  start: { x: -16 },
  code: CODE,
  controls: [{ port: "C", label: "Lift motor C", min: -liftDeg(TOP_MM), max: 0, fromStep: 15 }],
  mechanics: [
    { fromStep: 6, caption: "Motors A and B drive the two big wheels at the same speed: the robot goes straight.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=360)\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, -360, 0, velocity=360)" },
    { fromStep: 6, caption: "One wheel forwards, one backwards: it turns on the spot. That is how it steers.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 300, 100, velocity=360)\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, 300, -100, velocity=360)" },
    { fromStep: 13, caption: "Motor C turns the gear. With the carriage on, its teeth push the rack and the forks slide straight up the mast.", code: `await motor.run_for_degrees(port.C, -${liftDeg(TOP_MM)}, 200)\nawait motor.run_for_degrees(port.C, ${liftDeg(TOP_MM)}, 200)` },
  ],
  programs: [
    {
      id: "P01", title: "Pick up a pallet", type: "Program", needs: "", goalCheck: "deliver",
      desc: "Drive until the sensor sees the box, slide the forks under the pallet, lift, turn around, drive off and set it down.",
      goal: "Pick up the pallet, carry it away and set it down somewhere else.",
      ideas: ["motor_pair", "distance_sensor", "while", "await"],
      uses: [
        { sig: "motor_pair.move(pair, steering, velocity=…)", desc: "drive both wheels until told to stop" },
        { sig: "distance_sensor.distance(port.D)", desc: "distance to the box in millimetres, or -1 when it sees nothing" },
        { sig: "motor.run_for_degrees(port.C, degrees, velocity)", desc: "turn the lift motor; negative lifts" },
      ],
      code: CODE,
    },
    {
      id: "P02", title: "Lift and lower", type: "Program", needs: "", goalCheck: "lift",
      desc: "Raise the forks 40 mm, as far as they go, wait a moment and lower them again.",
      goal: "Lift the forks at least 30 mm and bring them back down.",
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
    { ref: "RH-01", name: "Hub", group: "Drive base", device: "Hub", job: "The computer and battery. It is also the body: the side beams are pinned to it, and everything else to them.", match: p => p.part === "hub" },
    { ref: "RH-02", name: "Side beams", group: "Drive base", job: "The chassis. The motors, the front legs and whatever the robot carries pin onto them.", match: p => p.step === 2 || (p.step === 1 && p.part !== "hub") },
    { ref: "RH-03", name: "Drive motor L", group: "Drive base", port: "A", device: "Medium motor", job: "Turns the left wheel. Equal speed with B drives straight; a difference steers.", match: p => p.step === 3 },
    { ref: "RH-04", name: "Drive motor R", group: "Drive base", port: "B", device: "Medium motor", job: "Turns the right wheel. Paired with A as one drive base.", match: p => p.step === 4 },
    { ref: "RH-05", name: "Drive wheels", group: "Drive base", job: "Carry most of the weight, move the forklift and steer it.", match: p => p.step === 5 || p.step === 6 },
    { ref: "RH-06", name: "Front wheels", group: "Drive base", job: "They turn freely on T-shaped legs and keep the front up.", match: p => p.step >= 7 && p.step <= 9 },
    { ref: "RH-07", name: "Mast", group: "Lifting mast", job: "Two upright beams on L-shaped feet. They hold the large motor and what it moves.", match: p => p.step === 10 || p.step === 11 },
    { ref: "RH-08", name: "Lift motor", group: "Lifting mast", port: "C", device: "Large motor", job: "Turns the gear that moves the rack. Backwards lifts the forks.", match: p => p.step === 12 },
    { ref: "RH-09", name: "Pinion gear", group: "Lifting mast", job: "A 12-tooth gear on the lift motor's axle, meshed with the rack.", match: p => p.step === 13 },
    { ref: "RH-10", name: "Carriage", group: "Lifting mast", job: "Slides up and down the masts. Two axles lock the gear rack onto it.", match: p => (p.step === 14 && !isFork(p)) || (p.step === 15 && !backer.has(p)) },
    { ref: "RH-13", name: "Rack backer", group: "Lifting mast", job: "A bush against the rack's smooth side, on two L-beams fixed to the masts. It keeps the rack's teeth in the gear.", match: p => backer.has(p) },
    { ref: "RH-11", name: "Forks", group: "Lifting mast", job: "Two arms, each an L-beam with a beam 7 beside it. They reach past the middle of the pallet, so it can't tip off.", match: isFork },
    { ref: "RH-12", name: "Distance sensor", group: "Sensors", port: "D", device: "Distance sensor", job: "Measures how far the box is, so the program knows when to stop.", match: p => p.step === 16 },
  ],
  labels: Object.entries(PORTS).map(([k, pos]) => ({ step: 17, text: k, pos: [HUB_X + pos[0], pos[1] + 1.1, pos[2] + Math.sign(pos[2]) * 0.6] as V3, kind: "port" as const })),
  camera: { pos: [-28, 26, 44], target: [6, 7, 0] },
  done: "Every part is in. Turn motor C by hand and the gear moves the rack up the masts; drive A and B together and it rolls. Now teach it to find and lift a pallet.",
  steps: [
    {
      title: "Find all the parts", tray: true,
      goal: "Everything you need, laid out on the mat. Find each one in your set.",
      do: ["Charge the hub first, so it's ready when you program it.", "Count holes, not studs: a \"Beam 15\" has 15 holes in a row."],
    },
    {
      title: "Pins in the hub", check: "Three pins on each long side, all in the lowest row. The hole nearest the back is empty.",
      goal: "The hub is the body of the forklift. Pins along its sides will hold the frame.",
      do: [
        "Lay the hub flat with the light matrix up and the Bluetooth button end forwards.",
        "Each long side has four holes in its lowest row. Push a black pin into each of the three nearest the front.",
      ],
      tip: "<b>Two pins or more</b> between two parts lock them together. One pin alone would let them swivel.",
    },
    {
      title: "Side beams", check: "Both beams stick out 7 holes past the front of the hub. At the back the hub sticks out 3 holes past them.",
      goal: "A long black beam on each side makes the chassis.", tip: "<b>Weight at the back:</b> the hub is the heaviest part. Back here it balances what comes in front.",
      do: ["Press a black Beam 15 onto the pins on each side: holes 1, 5 and 7, counted from the back."],
    },
    {
      title: "Left drive motor", mechanism: "diff", check: "The rotor faces outwards, level with hole 5 of the beam.",
      goal: "A medium motor that will turn the left big wheel.",
      do: [
        "Push a black pin into the outside of the left beam, hole 4 from the back. Push a long blue pin through hole 12 until it sticks out one hole on both sides.",
        "Lay a medium motor along the outside of the beam, rotor end at the back and rotor facing out. Press its bottom holes onto the two pins.",
      ],
    },
    {
      title: "Right drive motor", mechanism: "diff", check: "Both motors are mirror images.",
      goal: "The same on the right side.",
      do: ["Push a black pin into the outside of the right beam, hole 4 from the back, and a long blue pin through hole 12, one hole out on both sides.", "Press the second medium motor onto the two pins, rotor end at the back, rotor facing out."],
      tip: "<b>Mirror images</b> matter: to drive forwards the left motor turns one way and the right one the other. motor_pair handles that for you.",
    },
    {
      title: "Axles in the rotors", mechanism: "wheel", check: "Two holes of each axle stick out.",
      goal: "A grey axle in each drive motor.",
      do: ["Push a grey Axle 5 into the cross hole in the middle of each rotor, three holes deep."],
      tip: "<b>Cross holes lock, round holes let it turn.</b> The rotor has a cross hole, so the axle turns with it.",
    },
    {
      title: "Big wheels", mechanism: "wheel", check: "Each wheel turns with its rotor and doesn't rub on the motor.",
      goal: "A big wheel on each axle.",
      do: ["Press a big wheel onto each grey axle until it almost touches the rotor. The end of the axle is then about level with the outside of the wheel."],
      tip: "<b>Why near the middle?</b> The front wheels have to slide sideways when the robot turns on the spot. The closer the big wheels are to the middle of the weight, the less presses on the front ones, and the easier they slide.",
    },
    {
      title: "Front legs", check: "The T's foot and the short beam behind it hang straight down, and you can see through their lowest holes.",
      goal: "A leg under the front end of each side beam, two beams thick.",
      do: [
        "Push the pin half of a blue axle-pin into the middle hole of a black T-beam 3×3's foot. Push the cross hole of an azure beam 2 onto the axle half, with its round hole over the T's last hole. Make a second one, mirrored.",
        "Push 2 black pins into the outside of each side beam, in the two holes nearest the front.",
        "Press a T-beam onto each pair of pins with its foot down and the beam 2 on the inside, under the side beam. The T's front end is level with the side beam's.",
      ],
      tip: "<b>Two holes for one axle:</b> a wheel at the side of a single hole would make its axle tilt. Two holes in a row keep it straight.",
    },
    {
      title: "Front axles", check: "Both axles turn easily.",
      goal: "An axle through the bottom of each leg, with a bush on the inside.",
      do: ["Push a grey bush onto one end of each of two grey Axle 5s, level with the end.", "From the inside, push each axle through the lowest hole of the beam 2 and of the T-beam, until the bush touches the beam 2."],
    },
    {
      title: "Front wheels", check: "All four wheels touch the table, and the small ones spin freely.",
      goal: "Small free wheels keep the front up.",
      do: ["Slide a small white wheel onto each axle, then another bush to hold it on. Leave a hair of space so that the axle turns."],
      tip: "<b>Free wheels:</b> their axles sit in round holes, so they turn by themselves as the robot rolls.",
    },
    {
      title: "Mast feet", mechanism: "guide", check: "Both long legs stand straight up, one hole behind the front end of the side beams.",
      goal: "An azure L-beam stands up inside the front end of each side beam.",
      do: ["Push a black pin into the inside of each side beam, third hole from the front.", "Press an azure L-beam 3×5 onto it and onto the blue pin behind it: short leg back along the beam, long leg up."],
    },
    {
      title: "Masts", mechanism: "guide", check: "The masts are parallel, 4 holes from middle to middle, and stand straight up.",
      goal: "Two tall black beams, for the large motor and what it will move.",
      do: ["Push 2 black pins into the inside of each L-beam's long leg: the third hole from the bottom and the top one.", "Press a black Beam 15 onto each pair, standing straight up, its lowest hole next to the L-beam's corner."],
    },
    {
      title: "Lift motor", mechanism: "rack", check: "You can see through the rotor's cross hole from the right, through hole 9 of both masts.",
      goal: "The large motor on the outside of the left mast.",
      do: [
        "Push 2 long blue pins into the holes in the motor's top face, either side of the rotor. Slide a beam 1 onto each: they are as thick as the rotor.",
        "Press the pins into holes 7 and 11 of the left mast, counted from the bottom, with the motor's rotor end forwards. The rotor now sits over hole 9.",
      ],
    },
    {
      title: "Gear and axle", mechanism: "rack", check: "Turning the gear by hand turns the rotor too.",
      goal: "A small 12-tooth gear between the masts, on the motor's axle.",
      do: ["Push a grey bush onto one end of a black Axle 8, level with the end.", "Hold the black 12-tooth gear between the masts. From the right, push the axle through hole 9 of the right mast, the gear and hole 9 of the left mast, into the rotor, until the bush touches the mast."],
      tip: "<b>One piece:</b> rotor and gear both have a cross hole, the masts have round ones. So the motor turns the gear, and the masts only hold the axle.",
    },
    {
      title: "Carriage and forks", check: "Each half slides up and down its mast, and you can't pull it off to the front.",
      goal: "The carriage in two halves, one on each mast, each with a fork.",
      do: [
        "Lay down a black Beam 15 for each half. Hole 1 will be the bottom. On its inner face pin the short leg of a yellow L-beam 2×4 to holes 1 and 2 with 2 black pins, long leg forwards.",
        "Fork: pin an azure Beam 7 to the outside of the L-beam's long leg with 2 black pins, in the Beam 7's holes 1 and 2. It starts right in front of the Beam 15 and reaches 4 holes further than the L-beam. (The last hole of the L-beam is a cross hole: a pin doesn't fit there.)",
        "Guide: put the top of a black T-beam 3×3 along the Beam 15's inner face, over holes 3, 4 and 5, its foot pointing back. Pin it with 2 black pins in holes 4 and 5. Hole 3 stays free for an axle.",
        "Push a black pin outwards through the last hole of the T's foot and put a beam 1 on it. Now the second half, as a mirror image.",
        "Hold a half between the masts, below the gear, so that the beam 1 is behind its mast. Move it outwards until its Beam 15 is right in front of the mast. Do the same with the other half, and let both rest on the table.",
      ],
      tip: "<b>A guide, not glue:</b> each mast is caught between the Beam 15 in front, the T-beam beside it and the beam 1 behind. The only way left is up and down.",
    },
    {
      title: "Gear rack and backer", mechanism: "rack", check: "Turn the gear by hand: the forks go up and down. Push down on the forks: no teeth click.",
      goal: "The rack joins the two halves and meshes with the gear. Two L-beams and a bush keep it there.",
      do: [
        "Pull the black axle out to the right by its bush and take the gear out. Push the axle back in through the right mast, an azure L-beam 3×5, the gear, the second L-beam and the left mast, into the rotor. The axle goes through each L-beam's corner hole, long leg up and short leg forwards.",
        "Pin each L-beam's long leg to its mast with 2 black pins, in the L's top two holes (mast holes 12 and 13).",
        "Lift both halves 2 holes off the table, so that the next axles clear the side beams and the motor. Put the black 13-hole gear rack upright between them from the front, teeth facing back into the gear.",
        "Bottom: push a red Axle 6 through hole 3 of one Beam 15, the T-beam, the rack's lower cross hole, the other T-beam and the other Beam 15. Put a yellow half bush on each end.",
        "Top: push a red Axle 6 through hole 13 of one Beam 15, a grey bush, the rack's upper cross hole, another grey bush and the other Beam 15. Put a yellow half bush on each end.",
        "Push a yellow Axle 3 through the front holes of the two azure L-beams, with a grey bush on it between them. The bush touches the smooth side of the rack.",
      ],
      tip: "<b>Why the bush?</b> A gear pushes a rack away as well as along. The bush pushes back, right where the teeth meet. One turn of the motor moves the rack 12 teeth, 38 mm.",
    },
    {
      title: "Distance sensor", check: "The eyes face forwards and nothing touches the sensor when the forks go up.",
      goal: "The sensor rides on the carriage and looks over the forks.",
      do: ["Push 2 black pins into the outside of the right carriage beam, holes 8 and 10 from the bottom.", "Press the sensor's end holes onto them, eyes forwards."],
      tip: "<b>An echo:</b> the sensor sends out sound too high to hear and times how long it takes to come back, like a bat.",
    },
    {
      title: "Cables", check: "A and B go to the drive motors, C to the lift motor, D to the sensor. With the forks right up, the sensor's cable isn't tight.",
      goal: "Every motor and sensor in its own port.",
      ports: { A: "Left drive motor", B: "Right drive motor", C: "Lift motor", D: "Distance sensor", E: "", F: "" },
      do: ["Plug the left drive motor into A and the lift motor into C, on the left side of the hub.", "Plug the right drive motor into B and the sensor into D, on the right side. Leave the sensor's cable loose so the carriage can rise."],
    },
    {
      title: "Program it", program: true,
      goal: "This is real Python. Press Run to try it on the 3D forklift, change it and run it again.",
      do: [
        "Press Run. The program turns the motors, and the forklift moves as its wheels and gears make it.",
        `Try changing the numbers: the speed, or how far it lifts (${TOP_MM} mm at most).`,
        "For the real robot, make a pallet from stiff card: 12 cm wide and 5 cm deep, its top 2 cm above the table, with a gap at least 45 mm wide in the middle for the forks. Stand an empty box of thin card on it, at least 11 cm wide, its top 9 cm or more above the table. Keep the two under 20 g together: more weight on the forks makes turning harder.",
        "Copy the program into a new Python project in your hub's coding app and run it.",
      ],
      tip: "<b>Starting position:</b> forks about 1 cm above the table, the box straight ahead and about 14 cm from the sensor, as in the 3D view. The sensor sits to the right of the forks, so the box must be wide enough for it to see. Tyres slip a little when it turns: if the real robot doesn't turn far enough, make the number bigger.",
    },
  ],
};

export default forklift;
