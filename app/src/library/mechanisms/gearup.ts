import { Build, view, Y0 } from "../build";
import { FRAME, handA, keepTurning, MOTOR, motor, r0, turnBy, turnOf, way, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "gearup", name: "Speed-up gears", cat: "Gears",
  oneLiner: "A big gear driving a small one: faster, but weaker.",
  how: ["The same two gears, swapped: the 36 is on the motor now.", "36 teeth pass the small gear per motor turn: it goes round 3 times.", "Speed costs force: it pushes a third as hard."],
  formula: "ratio = 12 ÷ 36 = 1/3",
  tryThis: "Run it at 1000°/s. How fast is the small gear going?",
  combines: ["gear"],
  hand: handA(-360, 360),
  programs: [turnBy(120, 120, "Three for one", "A third of a motor turn: the small gear goes all the way round."), keepTurning(2000, 1000)],
  readouts: (w, m) => { const a = turnOf(w, m, "in"), b = turnOf(w, m, "out"); return [
    { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "12-tooth gear", v: `${r0(Math.abs(b))}°${way(a, b)}`, c: "out" }, { k: "Speed", v: "× 3", c: "ink" }]; },
  anatomy: [MOTOR, { tag: "in", name: "36-tooth gear", job: "On the motor's axle.", whole: true }, { tag: "out", name: "12-tooth gear", job: "Three turns for every turn of the big gear.", whole: true }, FRAME()],
  uses: {
    examples: [["Egg beater", "Turning the big handle wheel once spins the small beater gears several times."], ["Wind turbine", "The blades turn slowly; a gearbox speeds that up for the generator."], ["Hand drill", "A big crank wheel drives a small gear on the drill bit, for speed."]],
  },
  build: () => new Build().frame(3, 9)
    .driveAxle(3, 2).gear(36, [3, Y0, 1], "in").pointer(3, 2, "inPtr")
    .freeAxle(6, Y0, 2).gear(12, [6, Y0, 1], "out").pointer(6, 2, "outPtr")
    .done("gearup", "Speed-up gears", view(4.5, 7.5, 24)),
};
export default mechanism;
