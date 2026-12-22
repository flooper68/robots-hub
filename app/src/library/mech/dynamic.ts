import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0, type XY } from "../models";
import { deg, FRAME, handA, MOTOR, motor, pointAt, r0, run, turnOf, type Mechanism } from "./kit";

/**
 * Mechanisms that only work because of gravity, contact and friction: they run on
 * the physics engine instead of exact kinematics (engine "dynamic").
 */
export const DYNAMIC: Mechanism[] = [
  {
    id: "catapult", name: "Catapult", cat: "Robot tools", engine: "dynamic",
    oneLiner: "A fast flick of an arm throws a ball.",
    how: ["The ball rests in a channel along the arm, against a backstop.", "The motor whips the arm up and stops it: the ball keeps going.", "Faster flick, longer throw."],
    formula: "throw ≈ (tip speed)² ÷ g",
    tryThis: "Change the speed in the program from 1000 to 600. How much shorter is the throw?",
    hand: handA(-120, 10, "Motor A (arm)"),
    programs: [
      { title: "Throw", desc: "Flick the arm at full speed, then bring it back.", code: run(`await motor.run_for_degrees(port.A, -110, 1100)\nawait runloop.sleep_ms(1500)\nawait motor.run_for_degrees(port.A, 110, 150)`) },
      { title: "Gentle lob", desc: "The same flick, slower.", code: run(`await motor.run_for_degrees(port.A, -110, 600)\nawait runloop.sleep_ms(1500)\nawait motor.run_for_degrees(port.A, 110, 150)`) },
    ],
    readouts: (w, m) => {
      const b = pointAt(w, m, "ball", [0, 0, 0]), s = m.project.placements[m.tags.ball].pos;
      return [{ k: "Arm", v: `${r0(-motor(w))}°`, c: "in" }, { k: "Ball height", v: `${r0((b.y - 19 / 16) * 8)} mm`, c: "out" }, { k: "Ball moved", v: `${r0(Math.hypot(b.x - s[0], b.z - s[2]) * 8)} mm`, c: "ink" }];
    },
    anatomy: [MOTOR, { tag: "arm", name: "Arm", job: "Two long beams with a gap between them, and an L-beam backstop: the ball's channel.", whole: true }, { tag: "ball", name: "Ball", job: "Loose: only gravity, the arm and the floor move it." }, FRAME()],
    dynamics: { contact: ["armArm", "wall", "stop", "ball"] },
    build: () => {
      const tilt = (12 * Math.PI) / 180;
      const b = new Build().frame(3, 11).driveAxle(3, 2);
      b.crank(3, 8, tilt, 1, "arm", Y0, C.azure);
      // the channel: a second wall two layers out, and an L-beam between them as the backstop,
      // all held to the arm by two long pins
      const along = (d: number): XY => [3 + Math.cos(tilt) * d, Y0 + Math.sin(tilt) * d];
      b.add("lbeam", [...along(2), 3] as [number, number, number], { rot: [0, 0, tilt], args: { a: 2, b: 4, color: C.yellow } }, "stop");
      b.beam(9, [3, Y0, 4], [0, 0, tilt], C.azure, "wall").join(along(2), 2, 4).join(along(3), 2, 4);
      // the ball sits on the walls' top edges, against the backstop
      const c = along(4), n: XY = [-Math.sin(tilt), Math.cos(tilt)];
      b.add("ball", [c[0] + n[0] * 1.6, c[1] + n[1] * 1.6, 3], {}, "ball");
      return b.done("catapult", "Catapult", { pos: [-2, 16, 40], target: [-4, 6, 0] });
    },
  },
  {
    id: "ratchet", name: "Ratchet and pawl", cat: "Turn & time", engine: "dynamic",
    oneLiner: "A gear that turns one way only.",
    how: ["A beam (the pawl) rests on the gear's teeth by its own weight.", "One way, the teeth push it up and it clicks over them.", "The other way, a tooth pushes straight into its end: locked."],
    formula: "free one way · locked the other",
    tryThis: "Turn it backwards by hand. How far does it go before it locks?",
    hand: handA(-720, 90, "Motor A (gear)"),
    programs: [
      { title: "Wind it up", desc: "Two turns the free way: listen to the clicks.", code: run(`await motor.run_for_degrees(port.A, -720, 240)`) },
      { title: "Try backwards", desc: "Ask for a quarter turn the locked way.", code: run(`await motor.run_for_degrees(port.A, 90, 120)\nprint("asked for 90, got", motor.relative_position(port.A))`) },
    ],
    readouts: (w, m) => {
      const g = -turnOf(w, m, "gear"), lift = turnOf(w, m, "pawl");
      return [{ k: "Gear", v: `${r0(g)}°`, c: "in" }, { k: "Pawl lift", v: `${r0(lift)}°`, c: "out" }, { k: "Motor A", v: `${r0(motor(w))}°`, c: "ink" }];
    },
    anatomy: [MOTOR, { tag: "gear", name: "Ratchet gear", job: "36 teeth, on the motor.", whole: true }, { tag: "pawl", name: "Pawl", job: "A Beam 5 on a pin: gravity keeps it on the teeth.", whole: true }, FRAME()],
    dynamics: { contact: ["gear", "pawl"] },
    build: () => {
      const b = new Build().frame(3, 13).board(13, [3], [9, 12]).driveAxle(3, 1);
      b.add("gear", [3, Y0, 1], { args: { teeth: 36, ratchet: 1 } }, "gear");
      // the pawl hangs from a pin two holes up and right, its end just above the teeth
      // lying level, its end on top of the gear: a backwards push goes straight down its length into the pin
      const P: XY = [8, Y0 + 3];
      b.add("beam", [P[0], P[1], 1], { rot: [0, 0, Math.PI], args: { n: 5, color: C.yellow, density: 6 } }, "pawl").join(P, 0, 1);
      return b.done("ratchet", "Ratchet and pawl", view(4.5, 9, 26));
    },
  },
  {
    id: "cam", name: "Cam and follower", cat: "Turn & time", engine: "dynamic",
    oneLiner: "A turning bump lifts a lever once every turn.",
    how: ["A short arm on the motor is the cam.", "A long lever rests on it by its own weight.", "The cam's shape decides how the lever moves."],
    formula: "lift = how far the cam reaches past its axle",
    tryThis: "Run it slowly. When does the lever drop: suddenly or smoothly?",
    hand: handA(-720, 720, "Motor A (cam)"),
    programs: [
      { title: "Keep turning", desc: "Four seconds of lifts.", code: run(`motor.run(port.A, 180)\nawait runloop.sleep_ms(4000)\nmotor.stop(port.A)`) },
    ],
    readouts: (w, m) => {
      const t = pointAt(w, m, "lever", [10, 0, 0]), rest = m.project.placements[m.tags.lever];
      return [{ k: "Cam", v: `${r0(((-motor(w) % 360) + 360) % 360)}°`, c: "in" }, { k: "Lever end", v: `${r0((t.y - rest.pos[1]) * 8)} mm`, c: "out" }, { k: "Lever", v: `${r0(turnOf(w, m, "lever"))}°`, c: "ink" }];
    },
    anatomy: [MOTOR, { tag: "camArm", name: "Cam", job: "A Beam 3 on the motor's axle.", whole: true }, { tag: "lever", name: "Follower lever", job: "A Beam 11 on a pin, lying on the cam.", whole: true }, FRAME()],
    dynamics: { contact: ["camArm", "lever"] },
    build: () => {
      const b = new Build().frame(3, 15).board(15, [3], [7, 14]).driveAxle(3, 2);
      b.crank(3, 2, Math.PI / 2, 1, "cam", Y0, C.yellow);
      const P: XY = [11, Y0 + 3];
      b.beam(11, [P[0], P[1], 2], [0, 0, Math.PI], C.azure, "lever").join(P, 0, 2);
      return b.done("cam", "Cam and follower", view(6, 9, 30));
    },
  },
  {
    id: "clutch", name: "Slipping clutch", cat: "Gears", engine: "dynamic",
    oneLiner: "A gear that lets go when something jams, so nothing breaks.",
    how: ["The blue gear has a clutch inside: it grips its axle, but only so hard.", "When the arm hits the stop, the clutch slips and the motor keeps turning."],
    formula: "grip: about 2.5–5 N·cm, then it slips",
    tryThis: "Watch the numbers when the arm hits: which one keeps going?",
    hand: handA(-720, 120, "Motor A"),
    programs: [{ title: "Drive into the stop", desc: "Two turns: the arm hits the stop after a third of one.", code: run(`await motor.run_for_degrees(port.A, -720, 240)\nprint("motor turned", motor.relative_position(port.A))`) }],
    readouts: (w, m) => {
      const slip = w.dyn?.slipped()[0] ?? 0;
      return [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Arm", v: `${r0(turnOf(w, m, "arm"))}°`, c: "out" }, { k: "Clutch slipped", v: `${r0(deg(slip))}°`, c: slip > 0.05 ? "warn" : "ink" }];
    },
    anatomy: [MOTOR, { tag: "g20", name: "Clutch gear", job: "20 teeth, on the motor: it slips above a small force.", whole: true }, { tag: "g28", name: "28-tooth gear", job: "Carries the arm.", whole: true }, { tag: "stop", name: "Stop", job: "A beam pinned to the frame: the arm can't pass it.", whole: true }, FRAME()],
    dynamics: { contact: ["armArm", "stop"], clutch: ["g20"] },
    build: () => {
      const b = new Build().frame(3, 13).driveAxle(3, 1);
      b.add("gear", [3, Y0, 1], { args: { teeth: 20, clutch: 1 } }, "g20");
      b.freeAxle(6, Y0, 3).gear(28, [6, Y0, 1], "g28");
      b.crank(6, 3, Math.PI / 2, 3, "arm", Y0, C.azure, true);
      b.beam(3, [9, Y0, 2], [0, 0, 0], C.magenta, "stop").join([9, Y0], 0, 2).join([10, Y0], 0, 2);
      return b.done("clutch", "Slipping clutch", view(6, 8, 28));
    },
  },
  {
    id: "sorter", name: "Ball sorter", cat: "Robot tools", engine: "dynamic",
    oneLiner: "A ball rests on a flap; tip the flap and the ball rolls off to one side.",
    how: ["The flap is a channel of two beams on the motor's axle, level: the ball rests in it.", "Tip it: gravity rolls the ball down the slope and off the end.", "The program picks the side, like a sorting machine choosing a bin."],
    formula: "side = which way the flap tips",
    tryThis: "How small a tip still makes the ball roll off?",
    hand: handA(-40, 40, "Motor A (flap)"),
    programs: [
      { title: "Send it left", desc: "Tip the flap left.", code: run(`await motor.run_for_degrees(port.A, -25, 120)`) },
      { title: "Send it right", desc: "Tip the flap right.", code: run(`await motor.run_for_degrees(port.A, 25, 120)`) },
    ],
    readouts: (w, m) => {
      const b = pointAt(w, m, "ball", [0, 0, 0]), x0 = m.project.placements[m.tags.ball].pos[0];
      const lane = b.y > 6 ? "on the flap" : b.x < x0 ? "left" : "right";
      return [{ k: "Flap", v: `${r0(-motor(w))}°`, c: "in" }, { k: "Ball", v: lane, c: "out" }, { k: "Ball height", v: `${r0((b.y - 19 / 16) * 8)} mm`, c: "ink" }];
    },
    anatomy: [MOTOR, { tag: "flap", name: "Flap", job: "A channel of two Beam 7s on the motor's axle: the ball sits between them.", whole: true }, { tag: "ball", name: "Ball", job: "Loose: it rolls wherever gravity takes it." }, FRAME()],
    build: () => {
      // the flap: a channel of two level Beam 7s, each centred on the motor's axle and locked to it by a
      // Beam 2 underneath; the ball rests in the channel, on the inner Beam 2
      const b = new Build().frame(6, 13).driveAxle(6, 4);
      for (const z of [1, 3]) {
        b.add("beam2", [6, Y0, z], {}, z === 1 ? "flapHub" : "flapHub2");
        b.beam(7, [3, Y0, z + 1], [0, 0, 0], C.yellow, z === 1 ? "flap" : "flapB").pin([7, Y0, z + 0.5]);
      }
      b.add("ball", [6.5, Y0 + 0.45 + 19 / 16 + 0.04, 3], {}, "ball");
      return b.done("sorter", "Ball sorter", view(6, 6, 34));
    },
  },
];
