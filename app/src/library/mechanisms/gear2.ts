import { PLASTIC as C } from "../../parts/materials";
import { Build, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, r0, run, turnBy, turnOf, way, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "gear2", name: "Two-stage gear train", cat: "Gears",
  oneLiner: "Two slow-downs in a row multiply: 3 × 3 = 9.",
  how: ["Stage one: 12 teeth drive 36, so the middle axle turns three times slower than the motor.", "Stage two: a second 12 on the middle axle drives another 36, three times slower again.", "Nine motor turns make one output turn, with nearly nine times the turning force. With one pair, the big gear would need 108 teeth and be 11 cm across."],
  formula: "ratio = (36 ÷ 12) × (36 ÷ 12) = 3 × 3 = 9",
  tryThis: "Turn the motor nine times and count the pointers: three turns in the middle, one at the output.",
  combines: ["gear", "odometer", "clock"],
  hand: handA(-3240, 3240),
  programs: [
    turnBy(3240, 720, "Nine for one", "Nine motor turns: the middle pointer goes round three times, the output pointer once."),
    { title: "Three at a time", desc: "Three motor turns, then a rest, three times over. Each time the middle pointer comes back to the top and the output pointer moves a third of a turn.", code: run(`for i in range(3):\n    await motor.run_for_degrees(port.A, 1080, 720)\n    await runloop.sleep_ms(1000)`) },
  ],
  readouts: (w, m) => { const a = turnOf(w, m, "in"), b = turnOf(w, m, "mid"), c = turnOf(w, m, "out"); return [
    { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Middle axle", v: `${r0(Math.abs(b))}°${way(a, b)}`, c: "ink" }, { k: "Output", v: `${r0(Math.abs(c))}°${way(a, c)}`, c: "out" }]; },
  anatomy: [MOTOR, { tag: "in", name: "First 12", job: "On the motor's axle: turns as fast as the motor.", whole: true }, { tag: "mid", name: "Middle axle", job: "A 36 and a 12 on one axle, so they turn together. The 36 is driven by stage one, the 12 drives stage two.", whole: true }, { tag: "out", name: "Output 36", job: "Nine times slower than the motor, and the same way round.", whole: true }, { tag: "back", name: "Second beam", job: "Gives the two long axles a second hole to turn in, so they don't tilt when the gears push each other apart." }, FRAME()],
  uses: {
    examples: [["Car winches", "Several stages in a row let a motor you can carry pull a stuck car."], ["Hobby servos", "A tiny fast motor and a stack of small gears, several stages in a box about the size of a matchbox."], ["Wind-up clocks", "The seconds hand turns 60 times for each turn of the minute hand. Two stages can do it, for example 8 × 7½."]],
    history: "Heron of Alexandria described a geared winch, the barulkos, about 2,000 years ago: a row of gear stages that let a small force lift a very heavy load.",
  },
  build: () => new Build().frame(2, 11)
    .step("Second beam", "Pin the five-hole beam behind the long one, next to the motor. Each long axle will now go through two holes, one behind the other, which keeps it straight.")
    .beam(5, [5, Y0, -1], [0, 0, 0], C.darkGrey, "back").pin([6, Y0, -0.5]).pin([9, Y0, -0.5])
    .step("First gear", "Push the axle through the long beam into the motor. Slide on the small gear, then the two-hole beam: it is the pointer, and starts pointing up.")
    .driveAxle(2, 2).gear(12, [2, Y0, 1], "in").pointer(2, 2, "inPtr")
    .step("Middle axle", "Put the big gear next to the beam, in mesh with the small one, then a small gear and a pointer in front of it. The bush at the back stops the axle sliding out. Turn the first pointer once: this one goes a third of the way, in the other direction.")
    .axle(6, [5, Y0, 0.5]).bush([5, Y0, -2]).gear(36, [5, Y0, 1], "mid").gear(12, [5, Y0, 2], "mid2").pointer(5, 3, "midPtr")
    .step("Output axle", "The bush in front of the beam holds the second big gear one layer out, in line with the second small gear. Set the three pointers upright, or as near as the teeth allow: a few degrees out is normal. After nine motor turns all three are back where they started.")
    .axle(6, [8, Y0, 0.5]).bush([8, Y0, -2]).bush([8, Y0, 1]).gear(36, [8, Y0, 2], "out").pointer(8, 3, "outPtr")
    .done("gear2", "Two-stage gear train", { pos: [-5, 16, 29], target: [5, 5.5, 1] }),
};
export default mechanism;
