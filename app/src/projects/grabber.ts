import { phaseGears } from "../kinematics/phase";
import { CABLES, forklift, orient, wheelDeg } from "./forklift";
import type { Placement, Project, Step, V3 } from "./types";

// ---------------------------------------------------------------------------
// The grabber, after the robot on the expansion set's box: two curved
// quarter-circle racks as claws at the front, swung down by the large motor
// through a 12 → 36 gear, on the forklift's drive base and mast (steps 1–13,
// the same parts in the same holes).
//
// Not a copy of the box model: there are no building instructions for it here,
// so this is our own version with the same idea and the same key parts.
// ---------------------------------------------------------------------------
const MAST_X = 8;
const ARM_Y = 8.5; // mast hole 6: three below the 12-tooth gear, so 12 + 36 teeth mesh
const UP = (62 * Math.PI) / 180; // the claws at rest: raised
const BALL_X = 17.5;

const base = forklift.placements.filter(p => p.step <= 13 && !p.prop).map(p => ({ ...p, args: p.args && { ...p.args } }));
const P: Placement[] = [...base];
const add = (step: number, part: string, pos: V3, opts: Partial<Placement> = {}) => P.push({ step, part, pos, ...opts });

// 14 · a 36-tooth gear under the motor's 12-tooth one, on its own axle through both masts
add(14, "axle", [MAST_X, ARM_Y, 0], { args: { length: 5 } });
add(14, "gear", [MAST_X, ARM_Y, 0], { args: { teeth: 36 } });

// 15 · the claws: a quarter-circle rack either side of the gear, locked on the axle by an end axle hole.
// Each arc starts level and curves forward and down; at rest they're raised UP.
for (const z of [-1, 1]) {
  const x: V3 = [-Math.cos(UP), -Math.sin(UP), 0], y: V3 = [-Math.sin(UP), Math.cos(UP), 0];
  // the end hole (0, 10) of the part sits on the axle
  add(15, "qrack", [MAST_X - 10 * y[0], ARM_Y - 10 * y[1], z], { rot: orient(x, y) });
}

// 16 · cables: A, B and C as on the forklift
for (const k of [0, 1, 2]) add(16, "cable", [0, 0, 0], { args: { pts: JSON.stringify(CABLES[k]) } });

// scenery: a ball to catch
add(17, "ball", [BALL_X, 19 / 16, 0], { prop: true });
phaseGears(P);

/** Motor C degrees to swing the claws down by `deg` (36 ÷ 12 = 3 motor turns per claw turn; backwards is down). */
const clawDeg = (deg: number) => -deg * 3;

const PRE = "from hub import port, light_matrix\nimport motor, motor_pair, runloop\n\nmotor_pair.pair(motor_pair.PAIR_1, port.A, port.B)\nCLAWS = port.C\n\n";
const CATCH = `${PRE}async def main():
    light_matrix.write("GO")
    # drive up to the ball
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, ${wheelDeg(60)}, 0, velocity=300)
    # swing the claws down over it
    await motor.run_for_degrees(CLAWS, ${clawDeg(46)}, 300)
    # back away with it, then let go
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, -${wheelDeg(80)}, 0, velocity=250)
    await motor.run_for_degrees(CLAWS, ${-clawDeg(46)}, 300)
    light_matrix.write("OK")

runloop.run(main())
`;
const WAVE = `${PRE}async def main():
    for i in range(3):
        await motor.run_for_degrees(CLAWS, ${clawDeg(46)}, 600)
        await motor.run_for_degrees(CLAWS, ${-clawDeg(46)}, 600)

runloop.run(main())
`;
const SWEEP = `${PRE}async def main():
    # claws down, then sweep a half circle
    await motor.run_for_degrees(CLAWS, ${clawDeg(46)}, 300)
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 600, 40, velocity=300)
    await motor.run_for_degrees(CLAWS, ${-clawDeg(46)}, 300)

runloop.run(main())
`;

const rename = (t?: string) => t?.replace(/forklift/g, "grabber").replace(/Forklift/g, "Grabber");
const steps: Step[] = forklift.steps.slice(0, 14).map(s => ({ ...s, goal: rename(s.goal)!, tip: rename(s.tip), do: s.do.map(d => rename(d)!) }));
steps[12] = { ...steps[12], title: "Claw motor", goal: "The large motor along the outside of the left mast: it swings the claws.", mechanism: "gear" };
steps[13] = { ...steps[13], title: "Small gear and axle", mechanism: "gear", check: "Turning the gear by hand turns the rotor too." };
steps.push(
  {
    title: "Big gear", mechanism: "gear", check: "The two gears mesh and turn each other.",
    goal: "A 36-tooth gear three holes under the small one: three motor turns for one turn of the claws.",
    do: ["Push an Axle 5 through the left mast, three holes below the small gear.", "Slide a 36-tooth gear onto it between the masts, then through the right mast."],
    tip: "<b>Slower but stronger:</b> the claws need force to hold on, not speed.",
  },
  {
    title: "Curved claws", check: "Both claws point forwards and swing together.",
    goal: "A quarter-circle rack either side of the big gear, on the same axle.",
    do: ["Slide a quarter-circle rack onto the axle by its end cross hole, either side of the 36-tooth gear.", "Point both forwards and up, the same way."],
    tip: "<b>Locked by a cross hole:</b> the claws turn with the axle, so the gear swings them.",
  },
  {
    title: "Cables", check: "A and B go to the wheels, C to the claw motor.",
    goal: "Each motor in its own port.",
    ports: { A: "Left wheel", B: "Right wheel", C: "Claws", D: "", E: "", F: "" },
    do: ["Plug the wheel motors into A and B.", "Plug the large motor into C."],
  },
  {
    title: "Program it", program: true,
    goal: "Drive to the ball and catch it under the claws.",
    do: ["Press Run.", "Change how far the claws swing and run it again."],
  },
);

export const grabber: Project = {
  id: "grabber",
  name: "Grabber",
  blurb: "Drives up to a ball and swings two curved claws down over it, the robot from the expansion set's box.",
  time: "about 50 min",
  level: "Beginner+",
  placements: P,
  start: { x: -6 },
  engine: "dynamic",
  code: CATCH,
  controls: [{ port: "C", label: "Claw motor C", min: clawDeg(46), max: 45, fromStep: 15 }],
  camera: { pos: [-22, 24, 40], target: [8, 6, 0] },
  done: "Every part is in. Turn motor C and both claws swing down together; drive A and B and it rolls. Now teach it to catch the ball.",
  steps,
  labels: forklift.labels?.filter(l => ["A", "B", "C"].includes(l.text)).map(l => ({ ...l, step: 16 })),
  programs: [
    {
      id: "G01", title: "Catch the ball", type: "Program", needs: "",
      desc: "Drive up to the ball, swing the claws down over it, back away and let go.",
      goal: "End with the claws up again.",
      ideas: ["await", "motor"],
      uses: [
        { sig: "motor.run_for_degrees(port.C, degrees, speed)", desc: "swing the claws: 3 motor degrees per claw degree, backwards is down" },
        { sig: "motor_pair.move_for_degrees(pair, degrees, 0, …)", desc: "drive straight" },
      ],
      code: CATCH,
    },
    {
      id: "G02", title: "Wave", type: "Sandbox", needs: "",
      desc: "Claws down and up, three times, fast.",
      goal: "Change the speed and the swing.",
      ideas: ["for"],
      uses: [{ sig: "for i in range(3):", desc: "do it three times" }],
      code: WAVE,
    },
    {
      id: "G03", title: "Sweep", type: "Challenge", needs: "",
      desc: "Claws down, then drive round in a curve.",
      goal: "Sweep a half circle and lift the claws again.",
      ideas: ["steering"],
      uses: [{ sig: "motor_pair.move_for_degrees(pair, degrees, steering, …)", desc: "steering 40: a curve" }],
      code: SWEEP,
    },
  ],
  components: [
    ...forklift.components.filter(c => ["RH-01", "RH-02", "RH-03", "RH-04", "RH-05", "RH-06", "RH-07"].includes(c.ref)).map(c => ({ ...c, job: rename(c.job)! })),
    { ref: "RH-08", name: "Claw motor", group: "Claws", port: "C", device: "Large motor", job: "Turns the small gear. 3 motor turns swing the claws once round.", match: p => p.part === "motorL" },
    { ref: "RH-09", name: "Gears", group: "Claws", job: "12 teeth on the motor drive 36 on the claws' axle: a third of the speed, three times the force.", match: p => p.part === "gear" },
    { ref: "RH-10", name: "Curved claws", group: "Claws", job: "Two quarter-circle racks locked on the big gear's axle: they swing down over the ball.", match: p => p.part === "qrack" },
  ],
};
