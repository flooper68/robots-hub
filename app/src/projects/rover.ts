import { SENSOR } from "../parts/specs";
import type { World } from "../sim/World";
import { forklift, orient, wheelDeg } from "./forklift";
import { routeCable } from "./route";
import type { Placement, Project, Step, V3 } from "./types";

// ---------------------------------------------------------------------------
// The rover: the forklift's drive base (steps 1–9, the same parts in the same
// holes) with the distance sensor in front, looking ahead. It drives until it
// sees something, then stops or turns away.
// ---------------------------------------------------------------------------
const BASE_Y = 3.5; // the side beams; their front holes are at x = 7, 8 and 9
// A connector block inside each side beam: its middle hole on the end of the motor's long pin (x = 6), a pin in the
// hole in front of it. The two side holes in its front edge look forward, 1 above and 1 below its middle.
const BLOCK_X = 6;
const SENSOR_Y = BASE_Y + 1;
const SENSOR_X = BLOCK_X + 1.5 - SENSOR.back; // its back lies against the blocks
const WALL_X = 26;
const START_X = -20;

const base = forklift.placements.filter(p => p.step <= 9 && !p.prop).map(p => ({ ...p, args: p.args && { ...p.args } }));
const P: Placement[] = [...base];
const add = (step: number, part: string, pos: V3, opts: Partial<Placement> = {}) => P.push({ step, part, pos, ...opts });

// 10 · the sensor on two pins in its back, one in each connector block. It goes on from the front, so the side
// beams needn't be bent apart
for (const s of [-1, 1]) {
  add(10, "pin", [BLOCK_X + 1, BASE_Y, s * 3.5]);
  add(10, "block3", [BLOCK_X, BASE_Y, s * 3], { rot: orient([0, 1, 0], [1, 0, 0]) });
  add(10, "pin", [BLOCK_X + 1.5, SENSOR_Y, s * 3], { rot: [0, Math.PI / 2, 0] });
}
add(10, "distance", [SENSOR_X, SENSOR_Y, 0], { args: { port: "D" } });

// 11 · cables, found round the parts
const cables = ["A", "B", "D"].map(port => ({ port, pts: routeCable(P, P.findIndex(p => p.args?.port === port), port) }));
for (const { port, pts } of cables) add(11, "cable", [0, 0, 0], { args: { to: port, pts: JSON.stringify(pts) } });

// scenery: a big box to drive at
add(12, "crate", [WALL_X + 1.5, 0, 0], { prop: true });

const DRIVE = "from hub import port, light_matrix\nimport motor_pair, distance_sensor, runloop\n\nmotor_pair.pair(motor_pair.PAIR_1, port.A, port.B)\n\n";
const TURN = `async def turn_right(degrees):
    motion_sensor.reset_yaw(0)
    await runloop.sleep_ms(100)          # give the hub a moment to reset
    motor_pair.move(motor_pair.PAIR_1, 100, velocity=150)
    # yaw is in tenths of a degree, and negative to the right
    while motion_sensor.tilt_angles()[0] > -degrees * 10:
        await runloop.sleep_ms(10)
    motor_pair.stop(motor_pair.PAIR_1)

`;
const STOP_CODE = `${DRIVE}async def main():
    light_matrix.write("GO")
    motor_pair.move(motor_pair.PAIR_1, 0, velocity=400)
    while True:
        d = distance_sensor.distance(port.D)   # mm, -1 = nothing seen
        if 0 < d < 120:
            break
        await runloop.sleep_ms(20)
    motor_pair.stop(motor_pair.PAIR_1)
    light_matrix.write("STOP")
    print("stopped", distance_sensor.distance(port.D), "mm from the box")

runloop.run(main())
`;
const BACK_MM = 80, AWAY_MM = 250, SEE_MM = 150, SIDE_MM = 150;
const BOUNCE_CODE = `from hub import port, motion_sensor
import motor_pair, distance_sensor, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)

async def drive_to_box():
    motor_pair.move(motor_pair.PAIR_1, 0, velocity=450)
    while not (0 < distance_sensor.distance(port.D) < ${SEE_MM}):
        await runloop.sleep_ms(20)
    motor_pair.stop(motor_pair.PAIR_1)

${TURN}async def turn_round():
    await turn_right(90)
    await turn_right(90)

async def main():
    for trip in range(2):
        await drive_to_box()
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, -${wheelDeg(BACK_MM)}, 0, velocity=300)   # back off ${BACK_MM / 10} cm
        await turn_round()
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, ${wheelDeg(AWAY_MM)}, 0, velocity=450)    # drive ${AWAY_MM / 10} cm away
        await turn_round()

runloop.run(main())
`;
const SQUARE_CODE = `from hub import port, motion_sensor
import motor_pair, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)

${TURN}async def main():
    for side in range(4):
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, ${wheelDeg(SIDE_MM)}, 0, velocity=400)   # ${SIDE_MM / 10} cm
        await turn_right(90)

runloop.run(main())
`;

const rename = (t?: string) => t?.replace(/forklift/g, "rover").replace(/Forklift/g, "Rover");
const steps: Step[] = forklift.steps.slice(0, 10).map(s => ({ ...s, goal: rename(s.goal)!, tip: rename(s.tip), do: s.do.map(d => rename(d)!) }));
steps.push(
  {
    title: "Distance sensor", check: "The eyes look straight ahead, in front of everything else, and the sensor doesn't swing up or down.",
    goal: "The rover's eyes: the sensor sits across the front, on a connector block inside each side beam.",
    do: [
      "Push a black pin into the inside of each side beam, third hole from the front. Right behind it the end of the motor's long blue pin sticks out.",
      "Take 2 connector blocks 3×3. Hold each one upright, with two of the holes in its edge facing forwards. Press its middle hole onto the blue pin and the hole in front of that onto the black pin.",
      "Push a black pin into the upper of the two front holes of each block.",
      "Press the sensor onto these two pins from the front, with the holes in its back, eyes facing forwards.",
    ],
    tip: "<b>Sound, not light:</b> the sensor times an echo, so it finds glass and dark boxes as well as white ones. Nearer than about 5 cm it can't measure, and a soft cushion may send no echo back.",
  },
  {
    title: "Cables", check: "A and B go to the wheel motors, D to the sensor. No cable touches a wheel.",
    goal: "Each motor and the sensor in its own port.",
    ports: { A: "Left drive motor", B: "Right drive motor", C: "", D: "Distance sensor", E: "", F: "" },
    do: ["Plug the left drive motor into A, the front socket on the left side of the hub.", "Plug the right drive motor into B, the front socket on the right side.", "Plug the sensor into D, the middle socket on the right side.", "The cables are longer than they have to be. Tuck what is left over between the side beams, in front of the hub, where no wheel can catch it."],
  },
  {
    title: "Program it", program: true,
    goal: "Drive at the box and stop before you hit it.",
    do: [
      "Press Run.",
      "Change the 120 in the program, the distance in millimetres at which it stops, and run it again.",
      "For the real robot, stand a box about 30 cm in front of the sensor. It should be at least 10 cm wide and 6 cm high: the eyes are 36 mm above the table.",
      "Copy the program into a new Python project in your hub's coding app and run it.",
    ],
    tip: "<b>Try it on the floor first:</b> the sensor looks ahead, not down, so it doesn't see the edge of a table.",
  },
);

/** How far from its starting place it is, in mm. */
const fromStart = (w: World) => { const e = w.bodyMatrix(w.mech.root).elements; return Math.hypot(e[12] - START_X, e[14]) * 8; };

export const rover: Project = {
  id: "rover",
  name: "Rover",
  blurb: "Drives until its distance sensor sees something ahead, then stops or turns away.",
  time: "about 35 min",
  level: "Beginner",
  placements: P,
  start: { x: START_X },
  code: STOP_CODE,
  controls: [{ port: "A", label: "Left wheel, motor A", min: -360, max: 360, fromStep: 6 }, { port: "B", label: "Right wheel, motor B", min: -360, max: 360, fromStep: 6 }],
  mechanics: forklift.mechanics?.filter(m => m.fromStep <= 9),
  camera: { pos: [-24, 22, 34], target: [2, 3, 0] },
  done: "Every part is in. Push it over the table by hand: the small wheels roll, and the big ones turn the motors. Now teach it to stop before the box.",
  steps,
  labels: forklift.labels?.filter(l => ["A", "B", "D"].includes(l.text)).map(l => ({ ...l, step: 11 })),
  programs: [
    {
      id: "R01", title: "Stop at the box", type: "Program", needs: "",
      desc: "Drive forwards until the sensor sees the box less than 12 cm away, then stop.",
      goal: "Stop before touching the box.",
      ideas: ["while", "distance_sensor", "if"],
      uses: [
        { sig: "motor_pair.move(pair, steering, velocity=…)", desc: "drive until told to stop" },
        { sig: "distance_sensor.distance(port.D)", desc: "distance ahead in mm, or -1 when it sees nothing" },
      ],
      code: STOP_CODE,
      check: w => { const d = w.distance("D"); return d >= 50 && d < 250 ? undefined : d < 0 ? "The sensor doesn't see the box." : `It stopped ${d} mm from the box.`; },
    },
    {
      id: "R02", title: "Bounce", type: "Challenge", needs: "",
      desc: "Drive to the box, back off, turn round, drive away and turn to face it again. Twice.",
      goal: "Never touch the box, and end facing it.",
      ideas: ["def", "for", "while not", "motion_sensor"],
      uses: [
        { sig: "async def drive_to_box():", desc: "your own command, used twice" },
        { sig: "motion_sensor.tilt_angles()[0]", desc: "how far the hub has turned since reset_yaw, in tenths of a degree" },
      ],
      code: BOUNCE_CODE,
      check: w => { const d = w.distance("D"), want = SEE_MM + BACK_MM + AWAY_MM; return Math.abs(d - want) < 30 ? undefined : d < 0 ? "It doesn't face the box at the end." : `It ended ${d} mm from the box, not about ${want}.`; },
    },
    {
      id: "R03", title: "Drive a square", type: "Sandbox", needs: "",
      desc: "Four sides of 15 cm and four quarter turns, measured by the motion sensor in the hub.",
      goal: "Come back to within 3 cm of where it started.",
      ideas: ["for", "steering", "motion_sensor"],
      uses: [
        { sig: "motor_pair.move(pair, 100, velocity=…)", desc: "steering 100 turns on the spot, to the right" },
        { sig: "motion_sensor.tilt_angles()[0]", desc: "the turn so far, in tenths of a degree. It stays right when the tyres slip" },
      ],
      code: SQUARE_CODE,
      check: w => { const d = fromStart(w); return d < 30 ? undefined : `It ended ${Math.round(d)} mm from where it started.`; },
    },
  ],
  components: [
    ...forklift.components.filter(c => ["RH-01", "RH-02", "RH-03", "RH-04", "RH-05", "RH-06"].includes(c.ref)).map(c => ({ ...c, job: rename(c.job)! })),
    { ref: "RH-07", name: "Distance sensor", group: "Sensors", port: "D", device: "Distance sensor", job: "Looks straight ahead from the front of the side beams, on two connector blocks. The program reads how close the box is and stops in time.", match: p => p.step === 10 },
  ],
};

export default rover;
