import { PLASTIC as C } from "../../parts/materials";
import { Build, Y0 } from "../build";
import { FRAME, handA, keepTurning, MOTOR, motor, r0, turnBy, turnOf, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "drill", name: "Hand drill", cat: "Gears",
  oneLiner: "A big bevel gear turning a small one round a corner: a faster spinning bit.",
  how: ["Like a hand drill: you turn the big wheel, the bit spins faster at right angles.", "20 teeth drive 12: the bit turns 1.7 times for each turn of the handle."],
  formula: "bit turns = handle turns × 20 ÷ 12",
  tryThis: "How many motor degrees for 3 turns of the bit?",
  combines: ["gear", "gearup"],
  hand: handA(),
  programs: [turnBy(360, 180, "One motor turn", "Watch the output turn round the corner."), keepTurning(3000, 300)],
  readouts: (w, m) => { const a = motor(w), b = turnOf(w, m, "out"); return [{ k: "Motor A", v: `${r0(a)}°`, c: "in" }, { k: "Bit", v: `${r0(Math.abs(b))}°`, c: "out" }, { k: "Ratio", v: `20 : 12`, c: "ink" }]; },
  anatomy: [MOTOR, { tag: "in", name: `20-tooth gear`, job: "On the motor's axle, pointing out of the frame.", whole: true }, { tag: "out", name: `12-tooth gear`, job: "On an axle at right angles, through the H-frame's middle holes.", whole: true }, { tag: "hf", name: "H-frame", job: "Pinned to the frame by its face holes; its middle bar's holes point sideways.", whole: true }, FRAME()],
  build: () => {
    const Q = Math.PI / 2, M = Y0 + 2; // the motor sits on a second frame row two holes up
    const b = new Build().beam(15, [0, Y0, 0], [0, 0, 0], C.black, "frame").board(15, [2], [0, 14]).motor(7, M).driveAxle(7, 3, M);
    b.gear(20, [7, M, 3], "in");
    // the H-frame, standing two layers in front of the frame (clear of the output gear), long-pinned through its lower face holes
    b.add("hframe", [4, M, 2], {}, "hf");
    for (const x of [3, 4, 5]) b.join([x, Y0], 0, 2);
    // the output axle along x through its middle hole, with the gear one hole from the motor's axle
    b.add("axle", [2.5, M, 2], { args: { length: 8 }, rot: [0, Q, 0] });
    b.add("gear", [6, M, 2], { args: { teeth: 12 }, rot: [0, Q, 0] }, "out");
    return b.done("drill", "Hand drill", { pos: [13, M + 11, 22], target: [6.5, M - 1, 1] });
  },
};
export default mechanism;
