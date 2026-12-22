import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, r0, run, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "flap", name: "Sorting flap", cat: "Robot tools",
  oneLiner: "A flap that swings left or right sends things down one of two lanes.",
  how: ["The motor turns a long arm a set number of degrees.", "Left for one colour, right for another: the program decides."],
  formula: "lane = sign of the angle",
  tryThis: "Write a program that sorts five things: left, right, left, left, right.",
  combines: ["fourbar"],
  hand: handA(-60, 60, "Motor A (flap)"),
  programs: [{ title: "Left, right, left", desc: "Switch lanes three times.", code: run(`for lane in [-45, 90, -90]:\n    await motor.run_for_degrees(port.A, lane, 200)\n    await runloop.sleep_ms(500)`) }],
  readouts: (w) => { const a = motor(w); return [{ k: "Flap", v: `${r0(a)}°`, c: "in" }, { k: "Lane", v: Math.abs(a) < 10 ? "middle" : a > 0 ? "left" : "right", c: "out" }]; },
  anatomy: [MOTOR, { tag: "flap", name: "Flap", job: "A long beam on the motor's axle.", whole: true }, FRAME()],
  uses: {
    examples: [["Airport baggage halls", "Flaps and pushers send each suitcase down the right belt to its plane."], ["Recycling plants", "Sensors spot materials and flaps or air jets sort them."], ["Railway points", "A moving rail section sends a train onto one track or another."]],
  },
  build: () => {
    const b = new Build().frame(3, 7).driveAxle(3, 2);
    b.crank(3, 6, -Math.PI / 2, 1, "flap", Y0, C.yellow);
    return b.done("flap", "Sorting flap", view(3, 4, 28));
  },
};
export default mechanism;
