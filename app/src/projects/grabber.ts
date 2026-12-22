import * as THREE from "three";
import { assemble, placementMatrix } from "../kinematics/assemble";
import { fitGears, phaseGears } from "../kinematics/phase";
import { PLASTIC } from "../parts/materials";
import { MOTOR, SPECS } from "../parts/specs";
import type { World } from "../sim/World";
import { forklift, orient, wheelDeg } from "./forklift";
import { routeCable } from "./route";
import type { Placement, Project, Step, V3 } from "./types";

// ---------------------------------------------------------------------------
// The grabber: two quarter-circle racks as claws, swung down in front of a ball
// by the large motor through a 12 → 36 gear; then it backs up and pulls the ball along. It stands on the forklift's drive
// base (steps 1–9, the same parts in the same holes) and has masts of its own.
//
// How high the claws' axle is matters. The ball is dragged by the teeth at the very end of each claw, and those must
// stand upright, or lean back, where they touch it. Where they lean over the ball, claw and table pinch it: it rolls,
// climbs, and lifts the front of the robot. At 11.5 holes the end of the quarter circle is upright just above the table.
// ---------------------------------------------------------------------------
const Q = Math.PI / 2, SIDES = [-1, 1];
const BASE_Y = 3.5; // the side beams
const MAST_X = 8;
const ROLLER_Y = 1.5; // mast hole 1
const GEAR_Y = 8.5; // mast hole 8
const ARM_Y = 11.5; // mast hole 11, the top one: three above the small gear, so 12 + 36 teeth mesh
const R = 10; // a quarter rack's holes are on a circle of this radius
const UP = Math.PI / 4; // built with the tips level with the claws' axle
const SWING = 48; // degrees down from there: the claws' ends are then 4 mm above the table
const START_X = -14;
const BALL_X = 13.5, LINE_X = 1;

const base = forklift.placements.filter(p => p.step <= 9 && !p.prop).map(p => ({ ...p, args: p.args && { ...p.args } }));
const P: Placement[] = [...base];
const add = (step: number, part: string, pos: V3, opts: Partial<Placement> = {}) => P.push({ step, part, pos, ...opts });

// 10, 11 · masts: L-beams with the long leg back along the side beams, and two upright beams
for (const s of SIDES) {
  add(10, "pin", [7, BASE_Y, s * 3.5]); // the next hole of the leg goes on the drive motor's long pin
  add(10, "lbeam", [MAST_X, BASE_Y, s * 3], { rot: orient([0, 1, 0], [-1, 0, 0]), args: { a: 3, b: 5, color: PLASTIC.azure } });
  for (const y of [BASE_Y, BASE_Y + 2]) add(11, "pin", [MAST_X, y, s * 2.5]);
  add(11, "beam", [MAST_X, ROLLER_Y, s * 2], { rot: [0, 0, Q], args: { n: 11, color: PLASTIC.magenta } });
  // a roller inside each mast's lowest hole keeps the ball from running on under the robot
  add(11, "smoothAxlePin", [MAST_X, ROLLER_Y, s * 1.5], { rot: s > 0 ? [Math.PI, 0, 0] : [0, 0, 0] });
  add(11, "bush", [MAST_X, ROLLER_Y, s]);
}

// 12 · claw motor, outside the left mast. Its rotor stands a hole proud of its face: long pins and a beam 1 on each bridge the gap
for (const y of [GEAR_Y - 2, GEAR_Y + 2]) { add(12, "longPin", [MAST_X, y, -3]); add(12, "beam", [MAST_X, y, -3], { args: { n: 1, color: PLASTIC.black } }); }
add(12, "motorL", [MAST_X, GEAR_Y, -2.5 - MOTOR.rotorProud], { args: { port: "C" } });

// 13 · the small gear on the motor's axle. It stands so that one of its gaps points straight up, at a tooth of the big gear
add(13, "gear", [MAST_X, GEAR_Y, 0], { args: { teeth: 12 } });
add(13, "axle", [MAST_X, GEAR_Y, -0.5], { args: { length: 8 } });
add(13, "bush", [MAST_X, GEAR_Y, 3]);

// 14 · the claws either side of a 36-tooth gear, all three locked on one axle through both masts.
// Each arc starts at the axle and curves forward and down. A rack's position is the middle of its circle; its hole (0, 10) is on the axle.
const turnUp: V3 = [0, 0, UP], x: V3 = [-Math.cos(UP), -Math.sin(UP), 0], y: V3 = [-Math.sin(UP), Math.cos(UP), 0];
const claw = (u: number, v: number, z: number): V3 => [MAST_X + u * x[0] + (v - R) * y[0], ARM_Y + u * x[1] + (v - R) * y[1], z];
add(14, "gear", [MAST_X, ARM_Y, 0], { rot: turnUp, args: { teeth: 36 } });
for (const z of SIDES) add(14, "qrack", claw(0, 0, z), { rot: orient(x, y) });
add(14, "axle", [MAST_X, ARM_Y, 0.5], { rot: turnUp, args: { length: 6 } });
add(14, "bush", [MAST_X, ARM_Y, 3], { rot: turnUp });

// 15 · a long pin through both claws near their ends, with a beam 1 between them, so the ball can't push them apart
const TIE: [number, number] = [-9.659, 2.588];
add(15, "longPin", claw(...TIE, 0));
add(15, "beam", claw(...TIE, 0), { args: { n: 1, color: PLASTIC.black } });

fitGears(P, assemble(P, p => SPECS[p.part]?.(p.args ?? {}), () => true));
phaseGears(P);

// 16 · cables, found round the parts
for (const port of ["A", "B", "C"]) add(16, "cable", [0, 0, 0], { args: { to: port, pts: JSON.stringify(routeCable(P, P.findIndex(p => p.args?.port === port), port)) } });

// scenery: a ball to fetch, and a line to bring it over
add(17, "ball", [BALL_X, 19 / 16, 0], { prop: true });
add(17, "tape", [LINE_X, 0, 0], { prop: true, args: { x: 1, z: 24, color: PLASTIC.magenta } });

const RACK = P.findIndex(p => p.part === "qrack"), BALL = P.findIndex(p => p.part === "ball");
/** How far the bottom of the claws' tips is above the table, in mm. */
const tips = (w: World) => (new THREE.Vector3(-R, 0, 0).applyMatrix4(placementMatrix(P[RACK])).applyMatrix4(w.bodyMatrix(w.mech.bodyOf.get(`${RACK}:main`)!)).y - 0.45) * 8;
/** Where the ball's middle is now. It is only loose once the physics runs. */
const ballAt = (w: World) => { const v = new THREE.Vector3(...P[BALL].pos), m = w.propMatrix(BALL); return m ? v.applyMatrix4(m) : v; };
/** The tips' height as built, with the claws up. */
const tipsUp = (ARM_Y - 0.45) * 8;
const isRoller = (p: Placement) => p.step === 11 && (p.part === "bush" || p.part === "smoothAxlePin");
const fetched = (w: World) => {
  const short = (ballAt(w).x + 19 / 16 - (LINE_X - 0.5)) * 8;
  if (short > 0) return `The ball is still ${Math.ceil(short)} mm short of being over the line.`;
  return tips(w) < 60 ? "The claws are still down." : undefined;
};

/** Motor C degrees to swing the claws down by `deg` (36 ÷ 12 = 3 motor turns for one of the claws; backwards is down). */
const clawDeg = (deg: number) => -deg * 3;
const OUT_MM = 125, BACK_MM = 200, OFF_MM = 50;

const PRE = "from hub import port, light_matrix\nimport motor, motor_pair, runloop\n\n# Left wheel motor in A, right wheel motor in B\nmotor_pair.pair(motor_pair.PAIR_1, port.A, port.B)\nCLAWS = port.C\n\n";
const CATCH = `${PRE}async def main():
    light_matrix.write("GO")
    # drive 12.5 cm, until the ball is under the claws
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, ${wheelDeg(OUT_MM)}, 0, velocity=300)
    # swing the claws down in front of it: ${-clawDeg(SWING)} degrees of the motor, ${SWING} of the claws
    await motor.run_for_degrees(CLAWS, ${clawDeg(SWING)}, 300)
    # back up 20 cm and pull the ball along, then let it come to rest
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, -${wheelDeg(BACK_MM)}, 0, velocity=200)
    await runloop.sleep_ms(500)
    # claws up, and back away from it
    await motor.run_for_degrees(CLAWS, ${-clawDeg(SWING)}, 300)
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, -${wheelDeg(OFF_MM)}, 0, velocity=200)
    light_matrix.write("OK")

runloop.run(main())
`;
const WAVE = `${PRE}async def main():
    for i in range(3):
        await motor.run_for_degrees(CLAWS, ${clawDeg(SWING)}, 600)
        await motor.run_for_degrees(CLAWS, ${-clawDeg(SWING)}, 600)

runloop.run(main())
`;
const QUICK = `${PRE}async def main():
    # no await: the wheels start, and the program goes straight on
    motor_pair.move_for_degrees(motor_pair.PAIR_1, ${wheelDeg(OUT_MM)}, 0, velocity=300)
    await runloop.sleep_ms(600)
    # the claws come down while the wheels still roll
    await motor.run_for_degrees(CLAWS, ${clawDeg(SWING)}, 300)
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, -${wheelDeg(BACK_MM)}, 0, velocity=200)
    await runloop.sleep_ms(500)
    # and they go up while it backs away
    motor.run_for_degrees(CLAWS, ${-clawDeg(SWING)}, 300)
    await runloop.sleep_ms(400)
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, -${wheelDeg(OFF_MM)}, 0, velocity=200)
    light_matrix.write("OK")

runloop.run(main())
`;

const rename = (t?: string) => t?.replace(/forklift/g, "grabber").replace(/Forklift/g, "Grabber");
const steps: Step[] = forklift.steps.slice(0, 10).map(s => ({ ...s, goal: rename(s.goal)!, tip: rename(s.tip), do: s.do.map(d => rename(d)!) }));
steps.push(
  {
    title: "Mast feet", check: "Both short legs stand straight up, one hole behind the front end of the side beams.",
    goal: "An azure L-beam stands up inside the front end of each side beam.",
    do: ["Push a black pin into the inside of each side beam, third hole from the front.", "Press an azure L-beam 3×5 onto it and onto the blue pin behind it: long leg back along the beam, short leg up."],
  },
  {
    title: "Masts and rollers", check: "The masts stand straight up, 4 holes from middle to middle. Between the two bushes at the bottom is a gap of 1 hole.",
    goal: "Two upright beams for the motor and the claws, with a small roller at the bottom of each.",
    do: [
      "Slide a grey bush onto the axle half of each of 2 smooth axle-pins. Push the pin half into the lowest hole of a magenta Beam 11: one for each beam.",
      "Push 2 black pins into the inside of each L-beam: the corner hole and the top hole of the short leg.",
      "Press a Beam 11 onto each pair, holes 3 and 5 from the bottom. The bushes point at each other.",
    ],
    tip: "<b>A stop for the ball:</b> when the robot stops, the ball rolls on towards it. The two bushes hold it in front of the masts, so it doesn't end up under the robot. The pins are smooth, so the bushes can turn as the ball rubs along them.",
  },
  {
    title: "Claw motor", mechanism: "claw", check: "You can see through the rotor's cross hole from the right, through hole 8 of both masts.",
    goal: "The large motor on the outside of the left mast. It will swing the claws.",
    do: [
      "Push 2 long blue pins into the holes in the motor's top face, either side of the rotor. Slide a beam 1 onto each: they are as thick as the rotor.",
      "Press the pins into holes 6 and 10 of the left mast, counted from the bottom, with the motor's rotor end forwards. The rotor now sits over hole 8.",
    ],
  },
  {
    title: "Small gear and axle", mechanism: "gear", check: "Turning the gear by hand turns the rotor too.",
    goal: "A small 12-tooth gear between the masts, on the motor's axle.",
    do: ["Push a grey bush onto one end of a black Axle 8, level with the end.", "Hold the black 12-tooth gear between the masts. From the right, push the axle through hole 8 of the right mast, the gear and hole 8 of the left mast, into the rotor, until the bush touches the mast."],
    tip: "<b>One piece:</b> rotor and gear both have a cross hole, the masts have round ones. So the motor turns the gear, and the masts only hold the axle.",
  },
  {
    title: "Big gear and claws", mechanism: "claw", check: "Swing the claws by hand: both move together, and the small gear turns three times as far.",
    goal: "A 36-tooth gear with a claw on each side, all three locked on one axle.",
    do: [
      "Push a grey bush onto one end of a red Axle 6, level with the end.",
      "Put a black quarter-circle rack on each side of the black 36-tooth gear, with the cross hole at one end of each rack over the hole in the middle of the gear. Both racks curve the same way.",
      "Hold the three between the tops of the masts, the claws pointing forwards with their teeth underneath, and the teeth of the two gears in each other.",
      "From the right, push the axle through the top hole of the right mast, claw, gear, claw and the top hole of the left mast, until the bush touches the mast.",
    ],
    tip: "<b>Slower but stronger:</b> 12 teeth drive 36, so the claws turn a third as far as the motor, with three times the turning force.",
  },
  {
    title: "Tie the claws together", check: "You can't pull the tips apart. Turn the claws down: their ends stand almost upright just above the table.",
    goal: "A pin near the tips keeps the two claws 1 hole apart.",
    do: [
      "Hold a beam 1 between the claws at the third hole from their tips. The cross hole at the very end counts as the first.",
      "Push a long blue pin through the first claw, the beam 1 and the second claw, until it is level on both sides.",
    ],
    tip: "<b>Why the axle is up at the top:</b> at this height the end of the quarter circle is upright where it meets the ball. Were the axle lower, the claws would lean over the ball and pinch it against the table. It could then roll out under them and lift the front of the robot.",
  },
  {
    title: "Cables", check: "A and B go to the wheels, C to the claw motor. No cable is near the gears.",
    goal: "Each motor in its own port.",
    ports: { A: "Left drive motor", B: "Right drive motor", C: "Claw motor", D: "", E: "", F: "" },
    do: ["Plug the left drive motor into A and the claw motor into C, on the left side of the hub.", "Plug the right drive motor into B, on the right side."],
  },
  {
    title: "Program it", program: true,
    goal: "Drive to the ball, swing the claws down in front of it and pull it back over the line.",
    do: [
      "Press Run. Then change one number, such as how far it backs up, and run it again.",
      "For the real robot, choose a level table. Lay one of the sets' white balls straight in front of the claws, 3 cm from their tips. Stick a strip of tape across, 10 cm from the ball on the robot's side.",
      "Turn the claws by hand until their tips are as high as their axle. The program starts from there.",
      "Copy the program into a new Python project in your hub's coding app and run it.",
    ],
    tip: "<b>Pull, don't push:</b> the claws hold the ball only while the robot backs up, straight or in a very wide curve. The ball may lie 2 cm nearer or further away, but only 1 cm to the side. If the tips touch the table, start with the claws a little higher.",
  },
);

export const grabber: Project = {
  id: "grabber",
  name: "Grabber",
  blurb: "Drives up to a ball, swings two curved claws down in front of it and pulls it back.",
  time: "about 50 min",
  level: "Beginner+",
  placements: P,
  start: { x: START_X },
  engine: "dynamic",
  code: CATCH,
  controls: [{ port: "C", label: "Claw motor C", min: clawDeg(SWING), max: 45, fromStep: 14 }],
  mechanics: [
    ...(forklift.mechanics ?? []).filter(m => m.fromStep <= 9),
    { fromStep: 14, caption: `Motor C turns ${-clawDeg(SWING)}°, the claws a third of that: ${SWING}°. Their tips stop 4 mm above the table.`, code: `await motor.run_for_degrees(port.C, ${clawDeg(SWING)}, 200)\nawait motor.run_for_degrees(port.C, ${-clawDeg(SWING)}, 200)` },
  ],
  camera: { pos: [32, 24, 46], target: [7, 5, 0] },
  done: "Every part is in. Swing the claws by hand and feel the motor turn with them. Roll the ball in under them: it stops at the two bushes. Now teach it to fetch.",
  steps,
  labels: forklift.labels?.filter(l => ["A", "B", "C"].includes(l.text)).map(l => ({ ...l, step: 16 })),
  readouts: w => !w.mech.bodyOf.has(`${RACK}:main`) ? [] : [
    { label: "Claw tips above the table", value: `${Math.round(tips(w))} mm` },
    { label: "Ball pulled back", value: `${Math.round((BALL_X - ballAt(w).x) * 8) || 0} mm` },
  ],
  programs: [
    {
      id: "G01", title: "Fetch the ball", type: "Program", needs: "",
      desc: "Drive until the ball is under the claws, swing them down in front of it, back up, let go and leave.",
      goal: "Pull the whole ball over the line and lift the claws off it.",
      ideas: ["await", "motor", "motor_pair"],
      uses: [
        { sig: "motor.run_for_degrees(port.C, degrees, velocity)", desc: "swing the claws: 3 motor degrees for 1 claw degree, backwards is down" },
        { sig: "motor_pair.move_for_degrees(pair, degrees, 0, velocity=…)", desc: "drive straight; negative backs up" },
        { sig: "runloop.sleep_ms(500)", desc: "wait half a second, until the ball lies against the bushes" },
      ],
      code: CATCH,
      check: fetched,
    },
    {
      id: "G02", title: "Wave", type: "Sandbox", needs: "",
      desc: "Claws down and up, three times, fast. The wheels stand still.",
      goal: "End with the claws up, where they began.",
      ideas: ["for"],
      uses: [{ sig: "for i in range(3):", desc: "do it three times" }],
      code: WAVE,
      check: w => (Math.abs(tips(w) - tipsUp) > 5 ? `The tips are ${Math.round(tips(w))} mm above the table; they began at ${Math.round(tipsUp)} mm.` : undefined),
    },
    {
      id: "G03", title: "Two things at once", type: "Challenge", needs: "",
      desc: "Leave out an await, and the claws swing while the wheels still roll. The same job in about 5 seconds instead of 6.",
      goal: "Pull the whole ball over the line and lift the claws off it.",
      ideas: ["await", "timing"],
      uses: [
        { sig: "motor_pair.move_for_degrees(…) without await", desc: "start the wheels and go on with the next line" },
        { sig: "runloop.sleep_ms(600)", desc: "leave this out, and the claws land on top of the ball" },
      ],
      code: QUICK,
      check: fetched,
    },
  ],
  components: [
    ...forklift.components.filter(c => ["RH-01", "RH-02", "RH-03", "RH-04", "RH-05", "RH-06"].includes(c.ref)).map(c => ({ ...c, job: rename(c.job)! })),
    { ref: "RH-07", name: "Masts", group: "Claws", job: "Two upright beams on L-shaped feet. They hold the large motor and both axles.", match: p => (p.step === 10 || p.step === 11) && !isRoller(p) },
    { ref: "RH-08", name: "Claw motor", group: "Claws", port: "C", device: "Large motor", job: `Turns the small gear. ${-clawDeg(SWING)}° backwards swings the claws down.`, match: p => p.step === 12 },
    { ref: "RH-09", name: "Gears", group: "Claws", job: "12 teeth on the motor's axle drive 36 on the claws' axle: a third of the speed, three times the turning force.", match: p => p.step === 13 || (p.step === 14 && p.part !== "qrack") },
    { ref: "RH-10", name: "Curved claws", group: "Claws", job: "Two quarter-circle racks, locked on the big gear's axle and pinned together near the tips. The ball is too wide for the gap between them and rests against both, so it stays in the middle while the robot backs up.", match: p => p.part === "qrack" || p.step === 15 },
    { ref: "RH-11", name: "Rollers", group: "Claws", job: "A bush at the foot of each mast. They stop the ball before it rolls under the robot.", match: isRoller },
  ],
};

export default grabber;
