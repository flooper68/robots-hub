import { Build, Q, turn, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, r0, r1, run, turnBy, turnOf, way, type Mechanism } from "../mech/kit";

/** Every gear has a tooth in line with its cross hole. For a tooth to meet a gap, the 36 and the 20 stand half a tooth round. */
const HALF_36 = Math.PI / 36, HALF_20 = Math.PI / 20;

const mechanism: Mechanism = {
  id: "ladder", name: "Gear chain", cat: "Gears",
  oneLiner: "Four gears in a row, driven by one motor: each turns at its own speed.",
  how: ["Where two gears meet, their teeth move along together. So one motor turn moves every gear in the row on by 12 teeth.", "12 teeth is a third of the way round the 36, but more than half of the way round the 20. The more teeth a gear has, the slower it turns.", "Each gear turns the opposite way to its neighbours. There are three meeting points here, so the last gear turns the opposite way to the motor."],
  formula: "gear's speed = motor's speed × 12 ÷ its teeth",
  tryThis: "Work out how many motor turns bring the last pointer back to where it began: 12 teeth a turn, 20 teeth on the gear. Then turn the motor and count. It takes 5 turns, and the pointer goes round 3 times.",
  combines: ["idler", "gear"],
  hand: handA(-1800, 1800),
  programs: [
    turnBy(360, 120, "One motor turn", "The first pointer goes once round. The others get 120°, 154° and 216° round: 360 × 12 ÷ their teeth."),
    { title: "Three, five, seven", desc: "The motor stops after 3 turns, after 5 and after 7. At each stop another pointer is back where it began: first the 36's, then the 20's, then the 28's.", code: run(`await motor.run_for_degrees(port.A, 3 * 360, 360)\nawait runloop.sleep_ms(1500)\nawait motor.run_for_degrees(port.A, 2 * 360, 360)\nawait runloop.sleep_ms(1500)\nawait motor.run_for_degrees(port.A, 2 * 360, 360)`) },
  ],
  readouts: (w, m) => {
    const a = turnOf(w, m, "in"), gears = [["g36", 36], ["g28", 28], ["g20", 20]] as const;
    return [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" },
      ...gears.map(([tag, n]) => { const t = turnOf(w, m, tag); return { k: `${n}-tooth gear`, v: `${r0(Math.abs(t))}°${way(a, t)}`, c: n === 20 ? "out" as const : "ink" as const }; }),
      { k: "Teeth moved on", v: [a * 12, ...gears.map(([tag, n]) => turnOf(w, m, tag) * n)].map(t => r1(Math.abs(t) / 360)).join(" · "), c: "ink" }];
  },
  anatomy: [MOTOR,
    { tag: "in", name: "12-tooth gear", job: "On the motor's axle: turns at the motor's speed.", whole: true },
    { tag: "g36", name: "36-tooth gear", job: "Three times as many teeth, so a third of the motor's speed.", whole: true },
    { tag: "g28", name: "28-tooth gear", job: "12 ÷ 28 of the motor's speed: a little under half.", whole: true },
    { tag: "g20", name: "20-tooth gear", job: "12 ÷ 20 of the motor's speed. The two gears before it bring the turn here but don't change this number.", whole: true },
    FRAME("The long beam holds the axles 3, 4 and 3 holes apart, where these gears mesh. A second beam behind it keeps the three loose axles straight.")],
  uses: {
    examples: [["Truck engines", "In many diesel engines a row of gears at one end carries the crankshaft's turn to the camshaft and the pumps."], ["Disc mowers", "Inside the flat cutter bar of many of these farm machines, a long row of gears drives all the spinning discs."], ["Orreries", "In these models of the solar system one handle turns gears with different numbers of teeth, so each planet goes round at its own speed."]],
    history: "The orrery is named after Charles Boyle, Earl of Orrery, for whom the London instrument maker John Rowley built one in the early 18th century.",
  },
  build: () => {
    const b = new Build().frame(2, 13, 7)
      .step("A second beam", "Pin the Beam 9 behind the long beam, its first hole right beside the motor. Now each of the three loose axles will go through two beams, so it can't tilt.")
      .beam(9, [5, Y0, -1]).pin([7, Y0, -0.5]).pin([11, Y0, -0.5])
      .step("The motor's gear", "Turn the motor until the marks on its rotor and body meet: that is 0. Push the axle through the long beam into the rotor. Slide on the 12-tooth gear, then a Beam 2 as a pointer, straight up. Leave a hair of space between the gear and the beam so it doesn't rub.")
      .driveAxle(2, 2).gear(12, [2, Y0, 1], "in").pointer(2, 2, "inPtr");
    const gear = (x: number, teeth: number, lean: number) => b
      .add("axle", [x, Y0, 0], { rot: turn(-lean), args: { length: 5 } }).bush([x, Y0, -2])
      .add("gear", [x, Y0, 1], { rot: turn(-lean), args: { teeth } }, `g${teeth}`).add("beam2", [x, Y0, 2], { rot: turn(Q - lean) }, `p${teeth}`);
    b.step("36 teeth", "Three holes along, push an axle through both beams and put a bush on behind, so it can't slide out. Slide the gear on in front until its teeth mesh, then the pointer. It can't stand quite upright: where the teeth fit, it leans by half a tooth, 5°. Turn this gear by hand: the small one goes the other way, three times as far.");
    gear(5, 36, HALF_36);
    b.step("28 teeth", "The same again, four holes further along. This pointer stands straight up.");
    gear(9, 28, 0);
    b.step("20 teeth", "The last one goes three holes further, in the long beam's end hole. It has fewer teeth, so half a tooth is a bigger part of a turn: this pointer leans 9°. Turn the 36 slowly by hand. You feel the motor being turned as well, but nothing should rub or jam, and each gear goes the opposite way to its neighbours.");
    gear(12, 20, HALF_20);
    return b.done("ladder", "Gear chain", view(7, 7, 30));
  },
};
export default mechanism;
