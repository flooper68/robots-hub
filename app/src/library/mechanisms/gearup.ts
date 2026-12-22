import { Build, Q, turn, view, Y0 } from "../build";
import { FRAME, handA, keepTurning, MOTOR, motor, r0, r1, turnBy, turnOf, way, type Mechanism } from "../mech/kit";

/** Both gears have a tooth in line with their cross hole, so the small one meshes only half a tooth (15°) round: its axle and pointer lean with it. */
const LEAN = -Math.PI / 12;

const mechanism: Mechanism = {
  id: "gearup", name: "Speed-up gears", cat: "Gears",
  oneLiner: "A big gear driving a small one: faster, but weaker.",
  how: ["The motor turns the 36-tooth gear, and that drives the 12-tooth gear the other way.", "All 36 teeth pass the small gear in one motor turn: it goes round 3 times.", "Speed costs turning force: the small axle has a third of the motor's, less a little friction."],
  formula: "ratio = 12 ÷ 36 = 1/3",
  tryThis: "Turn the motor until the small pointer is back where it began. How far has the big one gone?",
  combines: ["gear", "wheels"],
  hand: handA(-360, 360),
  programs: [
    turnBy(120, 120, "Three for one", "A third of a motor turn: the small gear goes all the way round."),
    { ...keepTurning(2000, 1000), desc: "Two seconds at 1000° a second, close to the motor's top speed. The small gear does 3000° a second." },
  ],
  readouts: (w, m) => { const a = turnOf(w, m, "in"), b = turnOf(w, m, "out"); return [
    { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "12-tooth gear", v: `${r0(Math.abs(b))}°${way(a, b)}`, c: "out" },
    { k: "Speed-up", v: Math.abs(a) < 1 ? "–" : `× ${r1(Math.abs(b / a))}`, c: "ink" }]; },
  anatomy: [MOTOR, { tag: "in", name: "36-tooth gear", job: "Locked on the motor's axle.", whole: true }, { tag: "out", name: "12-tooth gear", job: "Three turns for every turn of the big gear.", whole: true },
    { tag: "bearing", name: "Second bearing", job: "Gives the small gear's axle a second hole to turn in, so the big gear can't push it askew." }, FRAME("The long beam both axles turn in. The motor holds it up and stands on the open frame.")],
  uses: {
    examples: [["Egg beater", "One turn of the big handle wheel spins the small beater gears several times."], ["Wind turbine", "The blades turn slowly; in most turbines a gearbox speeds that up for the generator."], ["Hand drill", "A big crank wheel drives a small gear on the drill's spindle, for speed."]],
  },
  build: () => new Build().frame(3, 9)
    .step("Second bearing", "Pin the short beam behind the free end of the long one, by the last two holes of each. That leaves its first hole open, in line with one in the long beam: the small gear's axle will turn in both.")
    .beam(3, [6, Y0, -1], undefined, undefined, "bearing").pin([7, Y0, -0.5]).pin([8, Y0, -0.5])
    .step("Big gear", "Push the axle through the beam into the motor. The 36-tooth gear and its pointer lock onto it by their cross holes.")
    .driveAxle(3, 2).gear(36, [3, Y0, 1], "in").pointer(3, 2, "inPtr")
    .step("Small gear", "Slide the axle through both beams until one hole's length sticks out behind, and push the bush on there. Add the 12-tooth gear and its pointer in front. While the big pointer is upright, the teeth only fit with the small one leaning half a tooth, 15°. With the motor off, turn the big pointer once by hand: the small one goes round three times, the other way. Then turn the small one: it needs three turns, but about a third of the push.")
    .add("axle", [6, Y0, 0], { rot: turn(LEAN), args: { length: 5 } }).bush([6, Y0, -2]).add("gear", [6, Y0, 1], { rot: turn(LEAN), args: { teeth: 12 } }, "out").add("beam2", [6, Y0, 2], { rot: turn(Q + LEAN) }, "outPtr")
    .done("gearup", "Speed-up gears", view(4.5, 7.5, 24)),
};
export default mechanism;
