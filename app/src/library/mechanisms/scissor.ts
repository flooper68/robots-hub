import { PLASTIC as C } from "../../parts/materials";
import { Build, turn, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, pointOf, r0, r1, run, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "scissor", name: "Scissor lift", cat: "Lift & slide",
  oneLiner: "Crossed beams: a small push makes a big rise.",
  how: ["Each X is two beams pinned at their middles.", "Stack two X's and every bit of opening is doubled.", "The flatter it starts, the faster it rises."],
  formula: "height = stages × beam × sin(angle)",
  tryThis: "Open it 20° by hand. How much higher is the top?",
  combines: ["parallel", "rack"],
  hand: handA(-25, 22, "Motor A (bottom arm)"),
  programs: [{ title: "Raise and lower", desc: "Open the scissor and close it again.", code: run(`await motor.run_for_degrees(port.A, -20, 30)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, 20, 30)`) }],
  readouts: (w, m) => { const top = pointOf(w, m, "a2", [10, 0, 0]); return [{ k: "Arm angle", v: `${r0(36.87 - motor(w))}°`, c: "in" }, { k: "Top height", v: `${r1((top[1] - Y0) * 8)} mm`, c: "out" }, { k: "Stages", v: "2", c: "ink" }]; },
  anatomy: [MOTOR, { tag: "a1", name: "Driven arm", job: "Turned by the motor at its bottom end.", whole: true }, { tag: "b1", name: "Cross arm", job: "Pinned to the driven arm at the middle; its foot slides.", whole: true }, { tag: "slider", name: "Sliding foot", job: "Lets the bottom open and close.", whole: true }, { tag: "a2", name: "Second stage", job: "Doubles the rise.", whole: true }, FRAME()],
  uses: {
    examples: [["Scissor lifts", "Platforms that lift workers to ceilings fold flat for driving and open up to many metres high."], ["Car jacks", "A screw pulls the bottom of a diamond together, and the top rises."], ["Lazy tongs", "The grabbing toy and extending mirror arms use the same crossed bars."]],
  },
  build: () => {
    // 6-8-10 triangles: Beam 11s from hole to hole sit exactly on the grid, crossing at their middle holes
    const b = new Build().frame(2, 15).driveAxle(2, 2);
    b.bar(11, [2, Y0], [10, Y0 + 6], 1, C.azure, "a1");
    b.add("beam2", [2, Y0, 2], { rot: turn(Math.atan2(6, 8)) }).pin([2.8, Y0 + 0.6, 1.5]); // locks the arm to the motor's axle
    b.bar(11, [10, Y0], [2, Y0 + 6], 2, C.magenta, "b1");
    b.join([6, Y0 + 3], 1, 2);
    b.beam(7, [8, Y0, 1], [0, 0, 0], C.black, "slider").join([10, Y0], 1, 2);
    b.bar(11, [2, Y0 + 6], [10, Y0 + 12], 1, C.azure, "a2").join([2, Y0 + 6], 1, 2);
    b.bar(11, [10, Y0 + 6], [2, Y0 + 12], 2, C.magenta, "b2").join([10, Y0 + 6], 1, 2);
    b.join([6, Y0 + 9], 1, 2);
    return b.done("scissor", "Scissor lift", view(7, 13, 36));
  },
};
export default mechanism;
