import { phaseGears } from "../kinematics/phase";
import { SENSOR } from "../parts/specs";
import { CABLES, forklift, into, wheelDeg } from "./forklift";
import type { Placement, Project, Step, V3 } from "./types";

// ---------------------------------------------------------------------------
// The rover: the forklift's drive base (steps 1–9, the same parts in the same
// holes) with the distance sensor between the side beams at the front, looking
// ahead. It drives until it sees something, then turns away.
// ---------------------------------------------------------------------------
const BASE_Y = 3.5;
// the sensor's lower end holes go onto pins in the side beams' hole 14 (x = 7)
const HOLE_X = 7;
const SENSOR_X = HOLE_X - (SENSOR.back + 0.5);
const SENSOR_Y = BASE_Y + 1;
const WALL_X = 26;

const base = forklift.placements.filter(p => p.step <= 9 && !p.prop).map(p => ({ ...p, args: p.args && { ...p.args } }));
const P: Placement[] = [...base];
const add = (step: number, part: string, pos: V3, opts: Partial<Placement> = {}) => P.push({ step, part, pos, ...opts });

// 10 · distance sensor, between the side beams, eyes forward
for (const s of [-1, 1]) add(10, "pin", [HOLE_X, BASE_Y, s * 3.5]);
add(10, "distance", [SENSOR_X, SENSOR_Y, 0], { args: { port: "D" } });

// 11 · cables: the drive motors as on the forklift; the sensor's from its back, under the hub's edge
add(11, "cable", [0, 0, 0], { args: { pts: JSON.stringify(CABLES[0]) } });
add(11, "cable", [0, 0, 0], { args: { pts: JSON.stringify(CABLES[1]) } });
add(11, "cable", [0, 0, 0], { args: { pts: JSON.stringify([[SENSOR_X + SENSOR.back, SENSOR_Y, 0], [SENSOR_X + SENSOR.back - 0.5, SENSOR_Y + 0.4, 0.6], [6.2, 5.8, 2.2], [5.0, 6.6, 4.6], [2.0, 6.5, 6.0], ...into("D")]) } });

// scenery: a big box to drive at
add(12, "crate", [WALL_X + 1.5, 0, 0], { prop: true });
phaseGears(P);

const DRIVE = "from hub import port, light_matrix\nimport motor_pair, distance_sensor, runloop\n\nmotor_pair.pair(motor_pair.PAIR_1, port.A, port.B)\n\n";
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
const BOUNCE_CODE = `${DRIVE}async def drive_to_wall():
    motor_pair.move(motor_pair.PAIR_1, 0, velocity=450)
    while not (0 < distance_sensor.distance(port.D) < 150):
        await runloop.sleep_ms(20)
    motor_pair.stop(motor_pair.PAIR_1)

async def main():
    for trip in range(2):
        await drive_to_wall()
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, -${wheelDeg(80)}, 0, velocity=300)   # back off 8 cm
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, 484, 100, velocity=300)   # about-turn
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, ${wheelDeg(250)}, 0, velocity=450)
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, 484, 100, velocity=300)

runloop.run(main())
`;
const SQUARE_CODE = `${DRIVE}async def main():
    for side in range(4):
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, ${wheelDeg(150)}, 0, velocity=400)
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, 242, 100, velocity=300)   # a quarter turn

runloop.run(main())
`;

const rename = (t?: string) => t?.replace(/forklift/g, "rover").replace(/Forklift/g, "Rover");
const steps: Step[] = forklift.steps.slice(0, 10).map(s => ({ ...s, goal: rename(s.goal)!, tip: rename(s.tip), do: s.do.map(d => rename(d)!) }));
steps.push(
  {
    title: "Distance sensor", check: "The eyes look straight ahead, just in front of the side beams.",
    goal: "The rover's eyes: the sensor sits between the side beams at the front.",
    do: ["Push a black pin into the inside of each side beam, second hole from the front.", "Press the sensor's lower end holes onto the pins, eyes facing forwards."],
    tip: "<b>Sound, not light:</b> the sensor times an echo, so it sees glass and dark boxes as well as white ones. It can't see closer than 4 cm.",
  },
  {
    title: "Cables", check: "A and B go to the wheel motors, D to the sensor.",
    goal: "Each motor and the sensor in its own port.",
    ports: { A: "Left wheel", B: "Right wheel", C: "", D: "Distance sensor", E: "", F: "" },
    do: ["Plug the wheel motors into A and B, as on the forklift.", "Plug the sensor into D, on the right side of the hub."],
  },
  {
    title: "Program it", program: true,
    goal: "Drive at the box and stop before you hit it.",
    do: ["Press Run.", "Change the stopping distance and run it again."],
  },
);

export const rover: Project = {
  id: "rover",
  name: "Rover",
  blurb: "Drives until its distance sensor sees something ahead, then stops or turns away.",
  time: "about 35 min",
  level: "Beginner",
  placements: P,
  start: { x: -8 },
  code: STOP_CODE,
  controls: [],
  mechanics: forklift.mechanics?.filter(m => m.fromStep <= 9),
  camera: { pos: [-24, 22, 34], target: [2, 3, 0] },
  done: "Every part is in. Motors A and B drive and steer, and the sensor on D looks ahead. Now teach it to stop before the box.",
  steps,
  labels: forklift.labels?.filter(l => ["A", "B", "D"].includes(l.text)).map(l => ({ ...l, step: 11 })),
  programs: [
    {
      id: "R01", title: "Stop at the box", type: "Program", needs: "",
      desc: "Drive forwards until the sensor sees the box, then stop.",
      goal: "Stop before touching the box.",
      ideas: ["while", "distance_sensor", "if"],
      uses: [
        { sig: "motor_pair.move(pair, steering, velocity=…)", desc: "drive until told to stop" },
        { sig: "distance_sensor.distance(port.D)", desc: "distance ahead in mm, or -1" },
      ],
      code: STOP_CODE,
    },
    {
      id: "R02", title: "Bounce", type: "Challenge", needs: "",
      desc: "Drive to the box, back off, turn round, drive away and come back. Twice.",
      goal: "Never touch the box.",
      ideas: ["def", "for", "while not"],
      uses: [
        { sig: "async def drive_to_wall():", desc: "your own command, used twice" },
        { sig: "motor_pair.move_for_degrees(pair, 484, 100, …)", desc: "about-turn on the spot" },
      ],
      code: BOUNCE_CODE,
    },
    {
      id: "R03", title: "Drive a square", type: "Sandbox", needs: "",
      desc: "Four sides and four quarter turns.",
      goal: "Come back to where you started.",
      ideas: ["for", "steering"],
      uses: [{ sig: "motor_pair.move_for_degrees(pair, degrees, steering, …)", desc: "steering 100 spins on the spot" }],
      code: SQUARE_CODE,
    },
  ],
  components: [
    ...forklift.components.filter(c => ["RH-01", "RH-02", "RH-03", "RH-04", "RH-05", "RH-06"].includes(c.ref)).map(c => ({ ...c, job: rename(c.job)! })),
    { ref: "RH-07", name: "Distance sensor", group: "Sensors", port: "D", device: "Distance sensor", job: "Looks straight ahead between the side beams. The program reads how close the box is and stops in time.", match: p => p.step === 10 },
  ],
};
