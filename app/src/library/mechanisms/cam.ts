import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0, type XY } from "../build";
import { FRAME, handA, MOTOR, motor, pointAt, r0, run, turnOf, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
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
  uses: {
    examples: [["Car engines", "The camshaft's bumps open each valve at exactly the right moment."], ["Music boxes", "Pins on a turning drum lift the comb's teeth one by one."], ["Automata and toys", "Shaped cams make figures nod, wave and walk."]],
    history: "The engineer Ismail al-Jazari described camshafts in water-raising machines and automata in his book of 1206.",
  },
  build: () => {
    const b = new Build().frame(3, 15).board(15, [3], [7, 14]).driveAxle(3, 2);
    b.crank(3, 2, Math.PI / 2, 1, "cam", Y0, C.yellow);
    const P: XY = [11, Y0 + 3];
    b.beam(11, [P[0], P[1], 2], [0, 0, Math.PI], C.azure, "lever").join(P, 0, 2);
    return b.done("cam", "Cam and follower", view(6, 9, 30));
  },
};
export default mechanism;
