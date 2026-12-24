import { PLASTIC as C } from "../../parts/materials";
import { orient } from "../orient";
import { Build, Q, turn, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, r0, r1, run, turnBy, turnOf, type Mechanism } from "../mech/kit";

/** Both gears have a tooth in line with their cross hole. For a tooth to meet a gap, the big one stands half a tooth round, and its axle and pointer with it. */
const HALF_TOOTH = Math.PI / 20;
/** Along x, a part's own x pointing up but for that half tooth. */
const ACROSS = orient([0, Math.cos(HALF_TOOTH), Math.sin(HALF_TOOTH)], [0, -Math.sin(HALF_TOOTH), Math.cos(HALF_TOOTH)]);

const mechanism: Mechanism = {
  id: "bevel", name: "Right-angle drive", cat: "Gears",
  oneLiner: "Two gears meeting at a corner turn the motion through 90°.",
  how: ["The motor's axle points straight out of the long beam. The output axle runs along it. The two lines cross at a right angle, and the gears meet in that corner.", "Both gears have bevelled teeth: the edges slope at 45°. Two slopes of 45° fit together at 90°.", "Each tooth of the small gear still pushes one tooth of the big one along. 12 teeth drive 20, so the output is slower and stronger."],
  formula: "ratio = 20 ÷ 12 ≈ 1.7",
  tryThis: "Swap the two gears: they fit the other way round too. How far does the output go now for three turns of the motor?",
  combines: ["gear", "gearup"],
  hand: handA(),
  programs: [
    turnBy(360, 180, "One motor turn", "The front pointer goes once round. The side pointer goes 216°, three fifths of a turn."),
    { title: "Quarter turns", desc: "The motor turns 150° at a time, and the output a quarter turn. After four the side pointer is back where it began.", code: run(`for i in range(4):\n    await motor.run_for_degrees(port.A, 150, 180)\n    await runloop.sleep_ms(500)`) },
    turnBy(1800, 720, "Five for three", "Five turns of the motor are three of the output: 5 × 12 = 3 × 20 teeth. Both pointers end where they began."),
  ],
  readouts: (w, m) => { const a = turnOf(w, m, "in"), b = turnOf(w, m, "out"); return [
    { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Output", v: `${r0(Math.abs(b))}°`, c: "out" }, { k: "Motor ÷ output", v: Math.abs(b) < 1 ? "–" : r1(Math.abs(a / b)), c: "ink" }]; },
  anatomy: [MOTOR,
    { tag: "in", name: "12-tooth gear", job: "Locked on the motor's axle, close to the beam. Bevel gears push each other away as they turn, and the beam behind this one takes that push.", whole: true },
    { tag: "out", name: "20-tooth gear", job: "On the output axle, which runs along the beam. The end of the open frame beside it takes the push from the teeth.", whole: true },
    { tag: "bearing", name: "Open frame 5×7", job: "The holes in its two ends run at right angles to those in the beam. The output axle turns in one at each end, six holes apart, so it can't tilt.", whole: true },
    FRAME("The beam the motor's axle turns in. The motor holds it up and stands on the big open frame.")],
  uses: {
    examples: [["Outboard motor", "The engine turns an upright shaft. Under water, bevel gears turn that into the spin of the level propeller shaft."], ["Angle grinder", "The motor lies along the handle, and a pair of bevel gears turns its spin across to the disc."], ["Hand drill", "The big wheel you crank has teeth on its side. They drive a small bevel gear on the drill's spindle."]],
    history: "About 2,000 years ago the Roman writer Vitruvius described a water mill with this corner in it: a toothed wheel on the water wheel's level axle turned another one lying flat, and that turned the millstone.",
  },
  build: () => new Build().frame(2, 9, 5)
    .step("Small gear", "Push the long axle through the beam into the motor. Slide the 12-tooth gear up to the beam and leave a hair of space, so it doesn't rub. The short beam goes on the front end as a pointer: turn the motor until it stands straight up.")
    .add("axle", [2, Y0, 1], { args: { length: 7 } }, "inAxle").gear(12, [2, Y0, 1], "in").pointer(2, 4, "inPtr")
    .step("Two uprights", "Pin two 5-hole beams upright in front of the long beam, each by its middle hole. They still swing on their pins; the next step stops that.")
    .beam(5, [6, Y0 - 2, 1], turn(Q), C.magenta).pin([6, Y0, 0.5]).beam(5, [8, Y0 - 2, 1], turn(Q), C.magenta).pin([8, Y0, 0.5])
    .step("Open frame", "Pin the small open frame to the ends of both uprights, four pins in all. Now nothing swings. The uprights hold it far enough forward for the big gear to clear the long beam, and the middle holes in its two ends line up with the middle of the small gear.")
    .add("frame", [7, Y0, 2], { args: { l: 7, w: 5 } }, "bearing").pin([6, Y0 - 2, 1.5]).pin([6, Y0 + 2, 1.5]).pin([8, Y0 - 2, 1.5]).pin([8, Y0 + 2, 1.5])
    .step("Big gear", "Hold the 20-tooth gear against the left end of the open frame, its teeth in those of the small gear. Push the axle through the frame from the right and on into the gear, until it is level with the gear's face and still clear of the motor's axle. The second pointer goes on the right end; between it and the gear, the axle can't slide out. When the front pointer stands upright this one leans half a tooth, 9°: that is how the teeth fit.")
    .add("axle", [7, Y0, 2], { rot: ACROSS, args: { length: 9 } }, "outAxle").add("gear", [3, Y0, 2], { rot: ACROSS, args: { teeth: 20 } }, "out")
    .add("beam2", [11, Y0, 2], { rot: ACROSS }, "outPtr")
    .done("bevel", "Right-angle drive", { pos: [11, 25, 20], target: [5.5, 5.5, 2] }),
};
export default mechanism;
