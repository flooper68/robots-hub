import { Build, Q, turn, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, r0, run, turnBy, turnOf, way, type Mechanism } from "../mech/kit";

/** Half a tooth of the 36. With the outer pointers upright, a tooth of each 28 points at the middle gear, which must have a gap there: its axle, gear and pointer all lean by this much. */
const HALF = Math.PI / 36;

const mechanism: Mechanism = {
  id: "idler", name: "Idler gear", cat: "Gears",
  oneLiner: "A gear in the middle makes the last gear turn the same way as the first.",
  how: ["Two gears that mesh turn opposite ways. Here there are two meshes, so the turn is reversed and then reversed back.", "Each tooth of the first gear moves the middle gear on by one tooth, and that moves the last gear on by one tooth.", "So the middle gear's size doesn't change the result: 28 teeth in, 28 teeth out, the same speed."],
  formula: "ratio = (36 ÷ 28) × (28 ÷ 36) = 1",
  tryThis: "Swap the 36 for a 20-tooth gear: put its axle one hole nearer the motor and the last axle two holes nearer, and leave off the middle pointer, which has no room now. The middle gear turns faster, but the last one still keeps up with the motor.",
  combines: ["gear", "ladder"],
  hand: handA(),
  programs: [
    turnBy(360, 180, "Once round", "The outer pointers go round together, once. The middle one goes the other way and stops 80° short of a full turn."),
    { title: "There and back", desc: "Half a turn one way, then half a turn back. The middle pointer always goes the opposite way.", code: run(`await motor.run_for_degrees(port.A, 180, 120)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, -180, 120)`) },
    turnBy(3240, 720, "Nine turns", "Nine turns of the outer gears are seven of the middle one: 9 × 28 = 7 × 36 teeth. All three pointers end where they began."),
  ],
  readouts: (w, m) => { const a = turnOf(w, m, "in"), b = turnOf(w, m, "out"), c = turnOf(w, m, "mid"); return [
    { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Middle (36)", v: `${r0(Math.abs(c))}°${way(a, c)}`, c: "ink" }, { k: "Last (28)", v: `${r0(Math.abs(b))}°${way(a, b)}`, c: "out" }]; },
  anatomy: [MOTOR, { tag: "in", name: "First gear (28)", job: "Locked on the motor's axle.", whole: true }, { tag: "mid", name: "Idler (36)", job: "Turns freely between the other two. It passes the turn on and drives nothing else.", whole: true }, { tag: "out", name: "Last gear (28)", job: "Turns the same way as the motor, at the same speed.", whole: true }, FRAME("The beam behind the gears. The axles turn in its holes, four holes apart, which is the distance at which a 28 and a 36 mesh.")],
  uses: {
    examples: [["Reverse gear in a car", "In many manual gearboxes, reverse puts one extra gear between two others, so the wheels turn the other way."], ["Lathes", "On many small lathes a lever swings an extra gear into the train that moves the cutting tool, and the tool travels the other way."], ["Printers", "Idler gears carry the turn from one motor to rollers further away."]],
  },
  build: () => new Build().frame(2, 11)
    .step("First gear", "Push the axle through the beam into the motor. Slide on a 28-tooth gear, then the short beam as a pointer, and turn the motor until it stands straight up. Leave a hair of space between the gear and the beam behind it so that it doesn't rub.")
    .driveAxle(2, 2).gear(28, [2, Y0, 1], "in").pointer(2, 2, "inPtr")
    .step("Middle gear", "Put the 36 on an axle four holes along, with a bush behind the beam so it can't slide out. Its pointer can't stand quite straight: when the teeth fit together it leans by half a tooth, 5°. Turn the first gear by hand: the two pointers go opposite ways.")
    .add("axle", [6, Y0, 0.5], { rot: turn(HALF), args: { length: 4 } }).bush([6, Y0, -1])
    .add("gear", [6, Y0, 1], { rot: turn(HALF), args: { teeth: 36 } }, "mid").add("beam2", [6, Y0, 2], { rot: turn(Q + HALF) }, "midPtr")
    .step("Last gear", "Another 28 on an axle in the end hole, with a bush behind and its pointer straight up. Turn the first gear again: the outer pointers move together.")
    .freeAxle(10, Y0, 2).gear(28, [10, Y0, 1], "out").pointer(10, 2, "outPtr")
    .done("idler", "Idler gear", view(6, 6.5, 26)),
};
export default mechanism;
