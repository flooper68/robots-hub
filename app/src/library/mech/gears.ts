import { PLASTIC as C } from "../../parts/materials";
import { orient } from "../../projects/forklift";
import { Build, view, Y0 } from "../models";
import { FRAME, handA, keepTurning, MOTOR, motor, r0, r1, turnBy, turnOf, way, type Mechanism } from "./kit";

/** Gears and ratios. Pairs used sit a whole number of holes apart: 12+20 = 2, 12+36 = 3, 20+28 = 3, 28+36 = 4. */
export const GEARS: Mechanism[] = [
  {
    id: "gear", name: "Gear train", cat: "Gears",
    oneLiner: "A small gear driving a big one: slower, but stronger.",
    how: ["The 12-tooth gear pushes the 36-tooth gear one tooth at a time.", "Three motor turns move all 36 teeth past: one output turn.", "Meshing gears always turn opposite ways."],
    formula: "ratio = 36 ÷ 12 = 3",
    tryThis: "Turn the motor by hand exactly 360°. Where does the pointer on the big gear stop?",
    inForklift: { title: "Optional in the lift", note: "Add before the pinion for a slower, stronger lift", href: "#/play/13" },
    combines: ["rack", "gearup", "gear2"],
    hand: handA(-1080, 1080),
    programs: [turnBy(1080, 360, "One output turn", "Three motor turns: the big gear goes round once.")],
    readouts: (w, m) => { const a = turnOf(w, m, "in"), b = turnOf(w, m, "out"); return [
      { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "36-tooth gear", v: `${r0(Math.abs(b))}°${way(a, b)}`, c: "out" }, { k: "Ratio", v: "3 : 1", c: "ink" }]; },
    anatomy: [MOTOR, { tag: "in", name: "12-tooth gear", job: "On the motor's axle.", whole: true }, { tag: "out", name: "36-tooth gear", job: "A third of the speed, three times the force.", whole: true }, FRAME()],
    build: () => new Build().frame(3, 9)
      .driveAxle(3, 2).gear(12, [3, Y0, 1], "in").pointer(3, 2, "inPtr")
      .freeAxle(6, Y0, 2).gear(36, [6, Y0, 1], "out").pointer(6, 2, "outPtr")
      .done("gear", "Gear train", view(4.5, 7.5, 24)),
  },
  {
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
    build: () => new Build().frame(3, 9)
      .driveAxle(3, 2).gear(36, [3, Y0, 1], "in").pointer(3, 2, "inPtr")
      .freeAxle(6, Y0, 2).gear(12, [6, Y0, 1], "out").pointer(6, 2, "outPtr")
      .done("gearup", "Speed-up gears", view(4.5, 7.5, 24)),
  },
  {
    id: "idler", name: "Idler gear", cat: "Gears",
    oneLiner: "A gear in the middle turns the direction back, not the speed.",
    how: ["Every mesh reverses the turn: after two, it's back the same way.", "The middle gear's size cancels out: 12 → 36 → 12 is still 1 : 1."],
    formula: "ratio = 12 ÷ 12 = 1",
    tryThis: "Count the meshes. Odd number: opposite way. Even: same way.",
    combines: ["gear", "ladder"],
    hand: handA(),
    programs: [turnBy(360, 180, "Same way round", "Both pointers turn together.")],
    readouts: (w, m) => { const a = turnOf(w, m, "in"), b = turnOf(w, m, "out"), c = turnOf(w, m, "mid"); return [
      { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Middle (36)", v: `${r0(Math.abs(c))}°${way(a, c)}`, c: "ink" }, { k: "Output (12)", v: `${r0(Math.abs(b))}°${way(a, b)}`, c: "out" }]; },
    anatomy: [MOTOR, { tag: "in", name: "Input (12)", job: "On the motor's axle.", whole: true }, { tag: "mid", name: "Idler (36)", job: "Passes the turn on and flips it back. Its size changes nothing.", whole: true }, { tag: "out", name: "Output (12)", job: "Same speed and direction as the motor.", whole: true }, FRAME()],
    build: () => new Build().frame(2, 11)
      .driveAxle(2, 2).gear(12, [2, Y0, 1], "in").pointer(2, 2, "inPtr")
      .freeAxle(5, Y0, 1).gear(36, [5, Y0, 1], "mid")
      .freeAxle(8, Y0, 2).gear(12, [8, Y0, 1], "out").pointer(8, 2, "outPtr")
      .done("idler", "Idler gear", view(5, 7.5, 26)),
  },
  {
    id: "gear2", name: "Two-stage gear train", cat: "Gears",
    oneLiner: "Two slow-downs in a row multiply: 3 × 3 = 9.",
    how: ["Stage one: 12 drives 36, three times slower.", "A second 12 on the same axle as that 36 drives another 36.", "The output turns once for nine motor turns."],
    formula: "ratio = (36 ÷ 12) × (36 ÷ 12) = 9",
    tryThis: "Make the motor go 9 turns and check the output made exactly one.",
    combines: ["gear", "odometer"],
    hand: handA(-3240, 3240),
    programs: [turnBy(3240, 720, "Nine for one", "Nine motor turns: the output pointer goes round once.")],
    readouts: (w, m) => [
      { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Middle axle", v: `${r0(Math.abs(turnOf(w, m, "mid")))}°`, c: "ink" }, { k: "Output", v: `${r0(Math.abs(turnOf(w, m, "out")))}°`, c: "out" }],
    anatomy: [MOTOR, { tag: "in", name: "First 12", job: "On the motor's axle.", whole: true }, { tag: "mid", name: "Middle axle", job: "A 36 and a 12 locked on one axle: slows down, then drives the next stage.", whole: true }, { tag: "out", name: "Output 36", job: "Nine times slower than the motor.", whole: true }, FRAME()],
    build: () => new Build().frame(2, 11)
      .driveAxle(2, 2).gear(12, [2, Y0, 1], "in").pointer(2, 2, "inPtr")
      .freeAxle(5, Y0, 2).gear(36, [5, Y0, 1], "mid").gear(12, [5, Y0, 2])
      .freeAxle(8, Y0, 3).gear(36, [8, Y0, 2], "out").pointer(8, 3, "outPtr")
      .done("gear2", "Two-stage gear train", view(5, 7.5, 28)),
  },
  {
    id: "ladder", name: "Gear chain", cat: "Gears",
    oneLiner: "12, 36, 28, 20 in a row: every gear turns at its own speed.",
    how: ["Each gear's speed is the motor's × 12 ÷ its own teeth.", "The gears in between only pass the turn on: the last one's speed is 12 ÷ 20 of the motor's.", "Three meshes: the last one turns the opposite way."],
    formula: "speed = motor × 12 ÷ teeth",
    tryThis: "Predict each gear's angle for one motor turn, then check.",
    combines: ["idler", "gear"],
    hand: handA(-1080, 1080),
    programs: [turnBy(360, 120, "One motor turn", "Each gear turns by 360 × 12 ÷ its teeth.")],
    readouts: (w, m) => [
      { k: "36 teeth", v: `${r0(Math.abs(turnOf(w, m, "g36")))}°`, c: "ink" }, { k: "28 teeth", v: `${r0(Math.abs(turnOf(w, m, "g28")))}°`, c: "ink" }, { k: "20 teeth", v: `${r0(Math.abs(turnOf(w, m, "g20")))}°`, c: "out" }],
    anatomy: [MOTOR, { tag: "in", name: "12 teeth", job: "On the motor: turns at motor speed.", whole: true }, { tag: "g36", name: "36 teeth", job: "A third of the motor's speed.", whole: true }, { tag: "g28", name: "28 teeth", job: "12/28 of the motor's speed.", whole: true }, { tag: "g20", name: "20 teeth", job: "12/20 of the motor's speed.", whole: true }, FRAME()],
    build: () => new Build().frame(2, 13)
      .driveAxle(2, 1).gear(12, [2, Y0, 1], "in")
      .freeAxle(5, Y0, 1).gear(36, [5, Y0, 1], "g36")
      .freeAxle(9, Y0, 1).gear(28, [9, Y0, 1], "g28")
      .freeAxle(12, Y0, 2).gear(20, [12, Y0, 1], "g20").pointer(12, 2, "outPtr")
      .done("ladder", "Gear chain", view(6.5, 7.5, 32)),
  },
  {
    id: "odometer", name: "Odometer", cat: "Gears",
    oneLiner: "Three slow-downs make dials, like a car's mileage counter.",
    how: ["Each stage is 12 → 36: three times slower.", "Three stages: 3 × 3 × 3 = 27 motor turns for one turn of the last dial."],
    formula: "ratio = 3 × 3 × 3 = 27",
    tryThis: "How many motor degrees move the last dial by one degree?",
    combines: ["gear2"],
    hand: handA(-9720, 9720),
    programs: [turnBy(9720, 1000, "Spin the counter", "27 motor turns: the last dial goes round once."), keepTurning(6000, 1000)],
    readouts: (w, m) => [
      { k: "Dial 1", v: `${r0(Math.abs(turnOf(w, m, "d1")))}°`, c: "ink" }, { k: "Dial 2", v: `${r0(Math.abs(turnOf(w, m, "d2")))}°`, c: "ink" }, { k: "Dial 3", v: `${r1(Math.abs(turnOf(w, m, "d3")))}°`, c: "out" }],
    anatomy: [MOTOR, { tag: "d1", name: "Dial 1", job: "A third of the motor's speed.", whole: true }, { tag: "d2", name: "Dial 2", job: "A ninth.", whole: true }, { tag: "d3", name: "Dial 3", job: "A 27th.", whole: true }, FRAME()],
    build: () => new Build().frame(2, 13)
      .driveAxle(2, 1).gear(12, [2, Y0, 1], "in")
      .freeAxle(5, Y0, 3).gear(36, [5, Y0, 1], "d1").gear(12, [5, Y0, 2]).pointer(5, 3, "p1")
      .freeAxle(8, Y0, 4).gear(36, [8, Y0, 2], "d2").gear(12, [8, Y0, 3]).pointer(8, 4, "p2")
      .freeAxle(11, Y0, 4).gear(36, [11, Y0, 3], "d3").pointer(11, 4, "p3")
      .done("odometer", "Odometer", view(6.5, 7.5, 32)),
  },
  {
    id: "clock", name: "Clock hands", cat: "Gears",
    oneLiner: "A fast hand and a slow hand from one motor.",
    how: ["The long hand is on the motor; the short hand is two slow-downs away.", "Real clocks need 12 : 1; these gears give 9 : 1, the closest on the grid."],
    formula: "short hand = long hand ÷ 9",
    tryThis: "Run the long hand round 9 times: the short hand does one lap.",
    note: "A real clock's hour hand turns 12 times slower. 12 : 1 needs gears this set doesn't have, so this one is 9 : 1.",
    combines: ["gear2", "escapement"],
    hand: handA(-3240, 3240),
    programs: [turnBy(3240, 720, "Nine laps", "The long hand goes round 9 times, the short hand once."), keepTurning(6000, 540)],
    readouts: (w, m) => [
      { k: "Long hand", v: `${r0(Math.abs(motor(w)))}°`, c: "in" }, { k: "Short hand", v: `${r0(Math.abs(turnOf(w, m, "hour")))}°`, c: "out" }, { k: "Ratio", v: "9 : 1", c: "ink" }],
    anatomy: [MOTOR, { tag: "minute", name: "Long hand", job: "On the motor's axle: the fast hand.", whole: true }, { tag: "mid", name: "Middle axle", job: "36 + 12 on one axle.", whole: true }, { tag: "hour", name: "Short hand", job: "Nine times slower.", whole: true }, FRAME()],
    build: () => {
      // the long hand sits in front of everything (layers 4–5) so it can sweep over the gears
      const b = new Build().frame(2, 11).driveAxle(2, 5).gear(12, [2, Y0, 1], "in");
      b.crank(2, 4, Math.PI / 2, 4, "minute");
      b.freeAxle(5, Y0, 2).gear(36, [5, Y0, 1], "mid").gear(12, [5, Y0, 2]);
      b.freeAxle(8, Y0, 3).gear(36, [8, Y0, 2], "hour");
      b.crank(8, 1, Math.PI / 2, 3, "hourHand");
      return b.done("clock", "Clock hands", view(5, 8.5, 28));
    },
  },
  ...[
    { id: "bevel", name: "Right-angle drive", motorT: 12, outT: 20, oneLiner: "Two gears meeting at a corner turn the motion through 90°.",
      how: ["The gears' teeth are bevelled, so they can mesh with their axles at right angles.", "The motor's axle points out of the frame; the output axle runs along it, held by an H-frame's side holes.", "12 teeth drive 20: a little slower, a little stronger."],
      formula: "ratio = 20 ÷ 12 ≈ 1.7, around the corner", tryThis: "Look at the pointer from the side: which way does it turn when the motor turns clockwise?" },
    { id: "drill", name: "Hand drill", motorT: 20, outT: 12, oneLiner: "A big bevel gear turning a small one round a corner: a faster spinning bit.",
      how: ["Like a hand drill: you turn the big wheel, the bit spins faster at right angles.", "20 teeth drive 12: the bit turns 1.7 times for each turn of the handle."],
      formula: "bit turns = handle turns × 20 ÷ 12", tryThis: "How many motor degrees for 3 turns of the bit?" },
  ].map(({ id, name, motorT, outT, oneLiner, how, formula, tryThis }): Mechanism => ({
    id, name, cat: "Gears", oneLiner, how, formula, tryThis,
    combines: ["gear", "gearup"],
    hand: handA(),
    programs: [turnBy(360, 180, "One motor turn", "Watch the output turn round the corner."), keepTurning(3000, 300)],
    readouts: (w, m) => { const a = motor(w), b = turnOf(w, m, "out"); return [{ k: "Motor A", v: `${r0(a)}°`, c: "in" }, { k: id === "drill" ? "Bit" : "Output", v: `${r0(Math.abs(b))}°`, c: "out" }, { k: "Ratio", v: `${motorT} : ${outT}`, c: "ink" }]; },
    anatomy: [MOTOR, { tag: "in", name: `${motorT}-tooth gear`, job: "On the motor's axle, pointing out of the frame.", whole: true }, { tag: "out", name: `${outT}-tooth gear`, job: "On an axle at right angles, through the H-frame's middle holes.", whole: true }, { tag: "hf", name: "H-frame", job: "Pinned to the frame by its face holes; its middle bar's holes point sideways.", whole: true }, FRAME()],
    build: () => {
      const Q = Math.PI / 2, M = Y0 + 2; // the motor sits on a second frame row two holes up
      const b = new Build().beam(15, [0, Y0, 0], [0, 0, 0], C.black, "frame").board(15, [2], [0, 14]).motor(7, M).driveAxle(7, 3, M);
      b.gear(motorT, [7, M, 3], "in");
      // the H-frame, standing two layers in front of the frame (clear of the output gear), long-pinned through its lower face holes
      b.add("hframe", [4, M, 2], {}, "hf");
      for (const x of [3, 4, 5]) b.join([x, Y0], 0, 2);
      // the output axle along x through its middle hole, with the gear one hole from the motor's axle
      b.add("axle", [id === "drill" ? 2.5 : 4, M, 2], { args: { length: id === "drill" ? 8 : 5 }, rot: [0, Q, 0] });
      b.add("gear", [6, M, 2], { args: { teeth: outT }, rot: [0, Q, 0] }, "out");
      if (id === "bevel") b.add("beam2", [2, M, 2], { rot: orient([0, 1, 0], [0, 0, 1]) }, "ptr"); // a pointer: holes along the axle, pointing up
      return b.done(id, name, { pos: [13, M + 11, 22], target: [6.5, M - 1, 1] });
    },
  })),
];
