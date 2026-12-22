import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0 } from "../models";
import { FRAME, handA, MOTOR, motor, r0, run, turnOf, type Mechanism } from "./kit";

/** Things a robot does with its hands. */
export const TOOLS: Mechanism[] = [
  {
    id: "claw", name: "Claw", cat: "Robot tools",
    oneLiner: "One jaw swings shut against a fixed one, through a 3 : 1 gear so it grips hard.",
    how: ["The motor's 12-tooth gear turns a 36-tooth gear with the jaw on it.", "Three motor turns for one jaw turn: slow, but three times the squeeze."],
    formula: "jaw angle = motor angle ÷ 3",
    tryThis: "How many motor degrees does it take to close the jaw by 30°?",
    combines: ["gear", "toggle"],
    hand: handA(0, 120, "Motor A (jaw)"),
    programs: [{ title: "Grab and let go", desc: "Close, hold, open.", code: run(`await motor.run_for_degrees(port.A, 105, 120)\nawait runloop.sleep_ms(800)\nawait motor.run_for_degrees(port.A, -105, 120)`) }],
    readouts: (w, m) => [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Jaw", v: `${r0(turnOf(w, m, "jaw"))}°`, c: "out" }, { k: "Ratio", v: "3 : 1", c: "ink" }],
    anatomy: [MOTOR, { tag: "g12", name: "12-tooth gear", job: "On the motor.", whole: true }, { tag: "jaw", name: "Moving jaw", job: "A crank on the 36-tooth gear's axle.", whole: true }, { tag: "finger", name: "Fixed jaw", job: "An L-beam pinned to the frame.", whole: true }, FRAME()],
    build: () => {
      const b = new Build().frame(3, 11).driveAxle(3, 1).gear(12, [3, Y0, 1], "g12");
      b.freeAxle(6, Y0, 3).gear(36, [6, Y0, 1], "g36");
      b.crank(6, 3, -Math.PI / 2, 2, "jaw", Y0, C.azure);
      b.add("lbeam", [9, Y0, 1], { rot: [Math.PI, 0, 0], args: { a: 2, b: 4, color: C.azure } }, "finger").pin([9, Y0, 0.5]).pin([10, Y0, 0.5]);
      return b.done("claw", "Claw", view(6, 5, 30));
    },
  },
  {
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
    build: () => {
      const b = new Build().frame(3, 7).driveAxle(3, 2);
      b.crank(3, 6, -Math.PI / 2, 1, "flap", Y0, C.yellow);
      return b.done("flap", "Sorting flap", view(3, 4, 28));
    },
  },
];
