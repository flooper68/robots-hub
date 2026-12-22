import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0 } from "../build";
import { FRAME, handA, keepTurning, MOTOR, motor, mod360, pointOf, r0, r1, run, slideOf, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "crank", name: "Crank and slider", cat: "Linkages",
  oneLiner: "Round and round becomes back and forth.",
  how: ["A pin on the turning crank pulls a rod one way, then pushes it back.", "The rod's other end is pinned to a slider, which can only move along its channel.", "Each turn: in and out once. The stroke is twice the crank."],
  formula: "stroke = 2 × crank = 2 × 8 mm = 16 mm",
  tryThis: "Turn the crank slowly. Near each end of the stroke it turns a long way and the slider hardly moves; in between, the slider is quick.",
  combines: ["fourbar", "toggle"],
  hand: handA(),
  programs: [
    keepTurning(4000, 360),
    { title: "One stroke at a time", desc: "Half a turn takes the slider from one end to the other. Another half brings it back.", code: run(`await motor.run_for_degrees(port.A, 180, 90)\nawait runloop.sleep_ms(800)\nawait motor.run_for_degrees(port.A, 180, 90)`) },
    { title: "Quarter turns", desc: "The first quarter moves the slider 9 mm, the second only 7: the rod tilts, and a tilted rod reaches less far.", code: run(`for q in range(4):\n    await motor.run_for_degrees(port.A, 90, 90)\n    await runloop.sleep_ms(800)`) },
  ],
  readouts: (w, m) => {
    const [ax, ay] = pointOf(w, m, "crank", [0, 0, 0]), [px, py] = pointOf(w, m, "crank", [1, 0, 0]), crank = Math.hypot(px - ax, py - ay) * 8;
    return [{ k: "Crank", v: `${r0(mod360(motor(w)))}°`, c: "in" }, { k: "Slider moved", v: `${r1(Math.abs(slideOf(w, m, "slider")))} mm`, c: "out" }, { k: "Stroke", v: `2 × ${r0(crank)} = ${r0(2 * crank)} mm`, c: "ink" }];
  },
  anatomy: [MOTOR, { tag: "crank", name: "Crank", job: "Turns with the motor. Its pin is 1 hole, 8 mm, from the axle.", whole: true }, { tag: "rod", name: "Connecting rod", job: "Joins the crank pin to the slider. It swings on a smooth pin at each end.", whole: true }, { tag: "slider", name: "Slider", job: "Can only go left and right: the board is behind it, the yellow beams are above, below and in front.", whole: true }, FRAME()],
  trace: [{ tag: "rod", hole: [0, 0, 0.6] }, { tag: "rod", hole: [4, 0, 0.6] }],
  uses: {
    examples: [["Car engines", "The same linkage run backwards: pistons push connecting rods, which turn the crankshaft."], ["Sewing machines", "A crank turns the motor's rotation into the needle's up-and-down."], ["Air compressors", "A motor turns the crank, and the rod drives a piston that squeezes the air."]],
    history: "A stone carving from Hierapolis, in what is now Turkey, shows a water wheel driving saws through cranks and connecting rods. It was made in the 3rd century, to cut stone.",
  },
  build: () => new Build().frame(3, 15, 6)
    .step("Two more rows", "Put a long beam above the first one and another below it. Pin all three together from behind with two T-beams, one beside the motor and one at the far end. They are now one stiff board.").board(15, [-1, 1], [7, 14])
    .step("Channel", "Lay one short beam along the top row and one along the bottom row, and stand two more across them. Four long pins go through both layers into the board. The slot left in the middle is one hole high.").keepers([10, 12], Y0, 1, 3, C.yellow)
    .step("Crank", "Push the axle through the middle row into the motor. The Beam 2 locks onto it by its cross hole; the smooth pin goes into its round hole. That is the crank pin: turn the crank until it points at the channel.")
    .driveAxle(3, 1).add("beam2", [3, Y0, 1], {}, "crank").pin([4, Y0, 1.5])
    .step("Slider and rod", "Slide the Beam 7 into the channel from the right, then push a smooth pin into its left hole from the front. Press the rod onto both pins. Turn the crank by hand: the slider should run freely all the way.")
    .beam(7, [8, Y0, 1], [0, 0, 0], C.azure, "slider").pin([8, Y0, 1.5]).beam(5, [4, Y0, 2], [0, 0, 0], C.magenta, "rod")
    .done("crank", "Crank and slider", view(7, 7.5, 30)),
};
export default mechanism;
