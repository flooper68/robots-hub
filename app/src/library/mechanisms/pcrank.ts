import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0 } from "../build";
import { FRAME, handA, keepTurning, MOTOR, motor, mod360, r0, turnOf, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "pcrank", name: "Parallel cranks", cat: "Linkages",
  oneLiner: "Two equal cranks joined by a rod turn together, like a steam engine's wheels.",
  how: ["Cranks the same length, rod the same length as the gap between them: a parallelogram.", "When everything lines up, a rod alone could let the second crank flip the wrong way.", "Here gears behind (20 → 28 → 20) keep the two cranks in step through that point."],
  formula: "both cranks: same angle, all the time",
  tryThis: "Is the second crank ever even 1° behind the first?",
  combines: ["parallel", "fourbar"],
  hand: handA(),
  programs: [keepTurning(4000, 300)],
  readouts: (w, m) => [{ k: "Crank 1", v: `${r0(mod360(motor(w)))}°`, c: "in" }, { k: "Crank 2", v: `${r0(mod360(-turnOf(w, m, "c2")))}°`, c: "out" }, { k: "Rod tilt", v: "0°", c: "ink" }],
  anatomy: [MOTOR, { tag: "c1", name: "Driving crank", job: "2 holes, on the motor.", whole: true }, { tag: "rod", name: "Coupling rod", job: "6 holes: as long as the gap between the cranks.", whole: true }, { tag: "c2", name: "Following crank", job: "2 holes, on a free axle.", whole: true }, { tag: "g28", name: "Idler gear", job: "28 teeth between two 20s: both cranks turn the same way, at the same speed.", whole: true }, FRAME()],
  uses: {
    examples: [["Steam locomotives", "Coupling rods link the driving wheels so they all turn together. The rods on each side are set a quarter turn apart so the engine never sticks."], ["Drafting machines", "Parallel links keep the ruler at the same angle as it moves across a drawing board."]],
  },
  build: () => {
    // gears in layer 1, cranks in 2–3, the rod in 4: the axles end inside the cranks, so the rod passes over them
    const b = new Build().frame(3, 13).driveAxle(3, 2).gear(20, [3, Y0, 1], "g20a");
    b.freeAxle(6, Y0, 1).gear(28, [6, Y0, 1], "g28");
    b.freeAxle(9, Y0, 2).gear(20, [9, Y0, 1], "g20b");
    const A = b.crank(3, 2, Math.PI / 2, 2, "c1");
    const B = b.crank(9, 2, Math.PI / 2, 2, "c2");
    b.bar(7, A, B, 4, C.black, "rod").join(A, 3, 4).join(B, 3, 4);
    return b.done("pcrank", "Parallel cranks", view(6, 8.5, 28));
  },
};
export default mechanism;
