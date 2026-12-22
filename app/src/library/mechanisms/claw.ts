import type { V3 } from "../../projects/types";
import type { World } from "../../sim/World";
import { PLASTIC as C } from "../../parts/materials";
import { Build, turn, view, Y0, type Model } from "../build";
import { FRAME, handA, MOTOR, motor, pointOf, r0, run, turnOf, type Mechanism } from "../mech/kit";
import { orient } from "../orient";

/** The jaw's axle, the fixed jaw's upright, and the end hole of a bent beam 7-3, counted from its other end. */
const X = 6, FIX = 9, TIP: V3 = [7.2, 1.6, 0];
/** Which way the jaw's straight part points when open. The big gear's teeth allow 35° and every 10° from there; at this one the bent end hangs straight down. */
const OPEN = (-145 * Math.PI) / 180;

/** The space between the two tips, in mm: a beam's end is round and one hole wide. */
function gap(w: World, m: Model) {
  const [ax, ay] = pointOf(w, m, "jaw", TIP), [bx, by] = pointOf(w, m, "finger", TIP);
  return Math.max(0, Math.hypot(bx - ax, by - ay) - 1) * 8;
}

const mechanism: Mechanism = {
  id: "claw", name: "Claw", cat: "Robot tools",
  oneLiner: "One jaw swings shut against a fixed one. Gears make it slower than the motor, and three times as strong.",
  how: [
    "The motor's 12-tooth gear turns a 36-tooth gear, and the jaw is locked to the same axle as the big gear.",
    "The jaw turns a third as far as the motor, with three times the turning force.",
    "The tips are 59 mm from the axle. The motor alone could press there with about 3 newtons. Through the gears it is up to 9, close to the weight of a litre of water.",
  ],
  formula: "jaw angle = motor angle ÷ 3 · turning force × 3",
  tryThis: "Turn the motor 90° and read the jaw: 30°. On the table, hold a folded sheet of paper between the tips, run \"Measure what it holds\" and pull at the paper.",
  note: "The simulation stops the jaws only when the tips are about 2 mm into each other, where real ones stop as they touch. It doesn't work out how hard they press. The forces given here come from what the motor can hold, and leave out rubbing.",
  combines: ["gear", "parallel", "toggle"],
  hand: handA(0, 136, "Motor A (jaw)"),
  programs: [
    { title: "Close and open", desc: "Shut the jaws, wait a second, open them again.", code: run(`await motor.run_for_degrees(port.A, 136, 120)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, -136, 120)`) },
    { title: "One tooth at a time", desc: "30° of the motor is one tooth of the small gear. It moves the big gear on by one tooth too, but that is only 10°. The tips come about 1 cm closer each time, and after four teeth about 6 mm are left.", code: run(`for tooth in range(4):\n    await motor.run_for_degrees(port.A, 30, 90)\n    await runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, -120, 90)`) },
    { title: "Measure what it holds", desc: "Start with the jaw open and put something between the tips. The motor tries to turn too far, so it stops only when the jaws can't close any more. Every 3° it is short of 137° is about 1 mm of what is in between.", code: run(`motor.reset_relative_position(port.A, 0)\nawait motor.run_for_degrees(port.A, 180, 60)\nangle = motor.relative_position(port.A)\nprint("Stopped at", angle, "degrees")\nprint("Between the tips: about", max(0, round((137 - angle) / 3)), "mm")\nawait runloop.sleep_ms(2000)\nawait motor.run_to_relative_position(port.A, 0, 120)`) },
  ],
  readouts: (w, m) => [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Jaw", v: `${r0(turnOf(w, m, "jaw"))}°`, c: "out" }, { k: "Between the tips", v: `${r0(gap(w, m))} mm`, c: "ink" }],
  anatomy: [
    MOTOR,
    { tag: "g12", name: "12-tooth gear", job: "On the motor's axle.", whole: true },
    { tag: "g36", name: "36-tooth gear", job: "Turns a third as far as the small one, the other way.", whole: true },
    { tag: "jaw", name: "Moving jaw", job: "A bent beam. The cross hole at its end locks it to the big gear's axle.", whole: true },
    { tag: "finger", name: "Fixed jaw", job: "The same bent beam the other way round. It stays still, so the moving jaw has something to press against.", whole: true },
    { tag: "arm", name: "Arm", job: "An L-beam that holds the fixed jaw, with two pins into the frame and two into the jaw. Two pins at each end keep it from swinging away.", whole: true },
    FRAME("Holds the two axles 3 holes apart, so the teeth mesh. The jaw's axle runs through two beams, which keeps it straight when the jaw presses."),
  ],
  uses: {
    examples: [["Small robot arms", "Many low-cost arms have a gripper like this: one jaw is fixed, and a motor with gears inside turns the other."], ["Litter pickers", "On many of them only one jaw moves. A lever in the handle pulls it against the fixed one."], ["Bench vices", "One jaw is fixed to the bench. A screw pushes the other against it, slowly and very hard."]],
    history: "Unimate is usually called the first industrial robot. In 1961 it started work at a General Motors factory in New Jersey. Its gripper lifted hot metal castings out of the machine that made them.",
  },
  build: () => new Build().frame(3, 13, 6)
    .step("A second hole for the jaw's axle", "Pin the short beam behind the long one, through holes 8 and 9 counted from the left. Its first hole, right beside the motor, stays open and lines up with the hole in front of it: an axle through both can't tilt.")
    .beam(3, [X, Y0, -1], [0, 0, 0], C.yellow).pin([X + 1, Y0, -0.5]).pin([X + 2, Y0, -0.5])
    .step("Fixed jaw", "Pin the short side of the L-beam to the front of the long beam, through holes 10 and 12, so that its long side hangs down. Pin a bent beam in front of that, its bent end at the bottom and pointing left, with pins in its second and fifth holes from the top. Try to wobble it: with two pins at each joint it can't swing.")
    .add("lbeam", [FIX, Y0, 1], { rot: [Math.PI, 0, 0], args: { a: 3, b: 5, color: C.azure } }, "arm").pin([FIX, Y0, 0.5]).pin([FIX + 2, Y0, 0.5])
    .add("bent", [FIX, Y0, 2], { rot: orient([0, -1, 0], [-1, 0, 0]), args: { kind: "7-3" } }, "finger").pin([FIX, Y0 - 1, 1.5]).pin([FIX, Y0 - 4, 1.5])
    .step("Small gear", "Turn the motor until the marks on its rotor and body meet: that is 0. Push the axle through the long beam into the rotor and slide the small gear on.")
    .driveAxle(3, 1).gear(12, [3, Y0, 1], "g12")
    .step("Big gear and moving jaw", "Push the axle through both beams from the front and put the bush on behind, so it can't slide out. Slide on the big gear, then the second bent beam by the end hole of its longer part. Choose the tooth where the jaw's bent end hangs straight down: that is open. Turn the small gear by hand, clockwise: a little more than a third of a turn, and the tips meet.")
    .add("axle", [X, Y0, 0], { rot: turn(OPEN), args: { length: 5 } }).bush([X, Y0, -2])
    .add("gear", [X, Y0, 1], { rot: turn(OPEN), args: { teeth: 36 } }, "g36")
    .add("bent", [X, Y0, 2], { rot: turn(OPEN), args: { kind: "7-3" } }, "jaw")
    .done("claw", "Claw", view(6, 5.5, 30)),
};
export default mechanism;
