import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, pointAt, r0, run, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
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
};
export default mechanism;
