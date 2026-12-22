import { PLASTIC as C } from "../../parts/materials";
import { Build, Y0, type XY } from "../build";
import { FRAME, handA, MOTOR, motor, pointAt, r0, run, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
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
  uses: {
    examples: [["Clay target throwers", "A spring-loaded arm flings clay discs for shooting practice."], ["Ball throwers for dogs", "Arm launchers and spinning-wheel launchers."], ["Aircraft carriers", "Catapults launch planes along the deck to flying speed in about two seconds."]],
    history: "The first catapults were built about 2,400 years ago for Dionysius the Elder of Syracuse, in Sicily.",
  },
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
};
export default mechanism;
