import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0, type XY } from "../build";
import { FRAME, handA, MOTOR, motor, r0, run, turnOf, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "ratchet", name: "Ratchet and pawl", cat: "Turn & time", engine: "dynamic",
  oneLiner: "A gear that turns one way only.",
  how: ["A beam (the pawl) rests on the gear's teeth by its own weight.", "One way, the teeth push it up and it clicks over them.", "The other way, a tooth pushes straight into its end: locked."],
  formula: "free one way · locked the other",
  tryThis: "Turn it backwards by hand. How far does it go before it locks?",
  hand: handA(-720, 90, "Motor A (gear)"),
  programs: [
    { title: "Wind it up", desc: "Two turns the free way: listen to the clicks.", code: run(`await motor.run_for_degrees(port.A, -720, 240)`) },
    { title: "Try backwards", desc: "Ask for a quarter turn the locked way.", code: run(`await motor.run_for_degrees(port.A, 90, 120)\nprint("asked for 90, got", motor.relative_position(port.A))`) },
  ],
  readouts: (w, m) => {
    const g = -turnOf(w, m, "gear"), lift = turnOf(w, m, "pawl");
    return [{ k: "Gear", v: `${r0(g)}°`, c: "in" }, { k: "Pawl lift", v: `${r0(lift)}°`, c: "out" }, { k: "Motor A", v: `${r0(motor(w))}°`, c: "ink" }];
  },
  anatomy: [MOTOR, { tag: "gear", name: "Ratchet gear", job: "36 teeth, on the motor.", whole: true }, { tag: "pawl", name: "Pawl", job: "A Beam 5 on a pin: gravity keeps it on the teeth.", whole: true }, FRAME()],
  dynamics: { contact: ["gear", "pawl"] },
  uses: {
    examples: [["Socket wrenches", "Turn one way and the bolt turns; swing back and it clicks freely."], ["Roller coasters", "The 'clack-clack' on the way up is a safety ratchet stopping the train from rolling back."], ["Cable ties and winches", "Teeth let the tie or rope go one way only."]],
  },
  build: () => {
    const b = new Build().frame(3, 13).board(13, [3], [9, 12]).driveAxle(3, 1);
    b.add("gear", [3, Y0, 1], { args: { teeth: 36, ratchet: 1 } }, "gear");
    // the pawl hangs from a pin two holes up and right, its end just above the teeth
    // lying level, its end on top of the gear: a backwards push goes straight down its length into the pin
    const P: XY = [8, Y0 + 3];
    b.add("beam", [P[0], P[1], 1], { rot: [0, 0, Math.PI], args: { n: 5, color: C.yellow, density: 6 } }, "pawl").join(P, 0, 1);
    return b.done("ratchet", "Ratchet and pawl", view(4.5, 9, 26));
  },
};
export default mechanism;
