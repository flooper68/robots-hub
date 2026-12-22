import { PLASTIC as C } from "../../parts/materials";
import { orient } from "../orient";
import { Build, Y0 } from "../build";
import { FRAME, handA, keepTurning, MOTOR, motor, r0, turnBy, turnOf, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "bevel", name: "Right-angle drive", cat: "Gears",
  oneLiner: "Two gears meeting at a corner turn the motion through 90°.",
  how: ["The gears' teeth are bevelled, so they can mesh with their axles at right angles.", "The motor's axle points out of the frame; the output axle runs along it, held by an H-frame's side holes.", "12 teeth drive 20: a little slower, a little stronger."],
  formula: "ratio = 20 ÷ 12 ≈ 1.7, around the corner",
  tryThis: "Look at the pointer from the side: which way does it turn when the motor turns clockwise?",
  combines: ["gear", "gearup"],
  hand: handA(),
  programs: [turnBy(360, 180, "One motor turn", "Watch the output turn round the corner."), keepTurning(3000, 300)],
  readouts: (w, m) => { const a = motor(w), b = turnOf(w, m, "out"); return [{ k: "Motor A", v: `${r0(a)}°`, c: "in" }, { k: "Output", v: `${r0(Math.abs(b))}°`, c: "out" }, { k: "Ratio", v: `12 : 20`, c: "ink" }]; },
  anatomy: [MOTOR, { tag: "in", name: `12-tooth gear`, job: "On the motor's axle, pointing out of the frame.", whole: true }, { tag: "out", name: `20-tooth gear`, job: "On an axle at right angles, through the H-frame's middle holes.", whole: true }, { tag: "hf", name: "H-frame", job: "Pinned to the frame by its face holes; its middle bar's holes point sideways.", whole: true }, FRAME()],
  build: () => {
    const Q = Math.PI / 2, M = Y0 + 2; // the motor sits on a second frame row two holes up
    const b = new Build().beam(15, [0, Y0, 0], [0, 0, 0], C.black, "frame").board(15, [2], [0, 14]).motor(7, M).driveAxle(7, 3, M);
    b.gear(12, [7, M, 3], "in");
    // the H-frame, standing two layers in front of the frame (clear of the output gear), long-pinned through its lower face holes
    b.add("hframe", [4, M, 2], {}, "hf");
    for (const x of [3, 4, 5]) b.join([x, Y0], 0, 2);
    // the output axle along x through its middle hole, with the gear one hole from the motor's axle
    b.add("axle", [4, M, 2], { args: { length: 5 }, rot: [0, Q, 0] });
    b.add("gear", [6, M, 2], { args: { teeth: 20 }, rot: [0, Q, 0] }, "out");
    b.add("beam2", [2, M, 2], { rot: orient([0, 1, 0], [0, 0, 1]) }, "ptr"); // a pointer: holes along the axle, pointing up
    return b.done("bevel", "Right-angle drive", { pos: [13, M + 11, 22], target: [6.5, M - 1, 1] });
  },
};
export default mechanism;
