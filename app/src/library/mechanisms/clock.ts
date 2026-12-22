import { PLASTIC as C } from "../../parts/materials";
import { Build, Q, turn, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, r0, r1, run, turnBy, turnOf, type Mechanism } from "../mech/kit";

/** The hands turn round hole X; the three axles of the slow train are 2 and 4 holes above it, and 3 to the side. */
const X = 5;

const mechanism: Mechanism = {
  id: "clock", name: "Clock hands", cat: "Gears",
  oneLiner: "A fast hand and a slow hand on the same centre, from one motor.",
  how: ["The motor's axle runs through the hollow middle of a turntable, out to the long hand. The short hand is pinned to the turntable.", "Behind the hands, gears take the turn off that axle and slow it down in three stages: 12 to 20 teeth, 12 to 28, and 20 to 60.", "A plain 20 sits between the 12 and the 28. It doesn't change the speed, it only makes the short hand go the same way round as the long one."],
  formula: "ratio = (20 ÷ 12) × (28 ÷ 12) × (60 ÷ 20) = 11⅔",
  tryThis: "Turn the long hand once round. The short hand moves from 3 to 4 and one degree more: an hour.",
  note: "A real clock needs exactly 12 : 1. Every gear in these sets has four times an odd number of teeth, so any train of them gives an odd number divided by an odd number, and that is never 12. This one is 11⅔ : 1, so the short hand gets 10° ahead in twelve hours.",
  combines: ["gear2", "idler", "odometer"],
  hand: handA(-4320, 4320, "Long hand"),
  programs: [
    { title: "Three o'clock to six", desc: "Three laps of the long hand with a rest after each. The short hand moves on about one hour every time.", code: run(`for hour in range(3):\n    await motor.run_for_degrees(port.A, 360, 360)\n    await runloop.sleep_ms(1000)`) },
    turnBy(4320, 720, "Twelve hours", "Twelve laps of the long hand. The short hand goes round once and 10° more."),
    turnBy(12600, 900, "Back where they started", "Thirty-five laps, 14 seconds. The short hand goes round exactly three times, so both hands are back at three o'clock."),
  ],
  readouts: (w, m) => { const long = motor(w), short = turnOf(w, m, "hour"); return [
    { k: "Long hand", v: `${r0(long)}°`, c: "in" }, { k: "Short hand", v: `${r1(Math.abs(short))}°`, c: "out" },
    { k: "Long ÷ short", v: Math.abs(short) < 0.5 ? "–" : (Math.abs(long / short)).toFixed(2), c: "ink" }]; },
  anatomy: [MOTOR,
    { tag: "minute", name: "Long hand", job: "The minute hand. It is locked to the motor's axle and turns as fast as the motor.", whole: true },
    { tag: "hour", name: "Short hand", job: "The hour hand. It is pinned to the turntable; the long hand's axle turns freely in its round hole.", whole: true },
    { tag: "table", name: "Turntable", job: "A 60-tooth ring with an open middle. Its back half is fixed to the frame, its front half carries the short hand." },
    { tag: "first", name: "First axle", job: "A 20 and a 12 on one axle, driven by the 12 on the motor's axle.", whole: true },
    { tag: "between", name: "Gear in between", job: "Passes the turn on and changes its direction, not its speed.", whole: true },
    { tag: "last", name: "Last axle", job: "A 28 and a 20 on one axle. The 20 turns the ring.", whole: true },
    FRAME("Three beams held square by two L-beams. The motor, the axles and the back of the turntable are fixed to them.")],
  uses: {
    examples: [["Clocks and watches", "The gears behind the dial are called the motion work. They often do 12 : 1 as 3 × 4, and the hour hand sits on a tube round the minute hand's axle."], ["Helicopters with two rotors on one mast", "One rotor's shaft runs inside the other's, so two things can turn differently round the same centre."]],
    history: "Mechanical clocks with gear trains appeared in Europe around 1300. Some early tower clocks had no dial and only rang a bell, and for a long time most dials had only an hour hand. Minute hands became common after Christiaan Huygens' pendulum clock of 1656 made clocks accurate enough to need one.",
  },
  build: () => {
    const b = new Build().foot(X + 1);
    for (const x of [X - 2, X + 2]) b.pin([x, 1, -3], "y");
    b.beam(11, [0, Y0, 0], [0, 0, 0], C.magenta, "frame").motor(X);

    b.step("Board", "Lay the short leg of an L-beam over each end of the long beam and push two long pins through both. They stick out one hole at the front: the turntable goes there later. Pin the two other long beams behind the L-beams. The 3-hole beam goes behind the middle one and the 5-hole beam in front of the top one, so that each axle has two holes to turn in.");
    for (const y of [2, 4]) b.beam(11, [0, Y0 + y, 0], [0, 0, 0], C.magenta);
    for (const s of [-1, 1]) {
      b.add("lbeam", [X + 5 * s, Y0, 1], { rot: s > 0 ? [0, Math.PI, 0] : [0, 0, 0], args: { a: 3, b: 5, color: C.azure } });
      b.longPin([X + 3 * s, Y0, 1]).longPin([X + 5 * s, Y0, 1]).pin([X + 5 * s, Y0 + 2, 0.5]).pin([X + 5 * s, Y0 + 4, 0.5]);
    }
    b.beam(3, [X - 1, Y0 + 2, -1], [0, 0, 0], C.yellow).pin([X - 1, Y0 + 2, -0.5]).pin([X + 1, Y0 + 2, -0.5]);
    b.beam(5, [X - 1, Y0 + 4, 1], [0, 0, 0], C.magenta).pin([X - 1, Y0 + 4, 0.5]).pin([X + 2, Y0 + 4, 0.5]);

    b.step("The long hand's axle", "Push the long axle through the bottom beam and deep into the motor, then slide the small gear up to the beam. This axle turns the long hand directly.")
      .axle(11, [X, Y0, 2]).gear(12, [X, Y0, 1], "in");

    b.step("The slow train", "Three axles, each with a bush behind the board. The first carries a 20 and a 12, the one above it a single 20, the one at the side a 28 with a 20 in front. Turn the long axle by hand: the last axle follows, nearly four times slower and the other way round.")
      .axle(5, [X, Y0 + 2, 0]).bush([X, Y0 + 2, -2]).gear(20, [X, Y0 + 2, 1], "first").gear(12, [X, Y0 + 2, 2])
      .axle(4, [X, Y0 + 4, 0.5]).bush([X, Y0 + 4, -1]).gear(20, [X, Y0 + 4, 2], "between")
      .axle(5, [X + 3, Y0 + 4, 1]).bush([X + 3, Y0 + 4, -1]).gear(28, [X + 3, Y0 + 4, 2], "last").gear(20, [X + 3, Y0 + 4, 3]);

    b.step("Turntable", "Pin a square block to each side of the back half, the one without teeth. Turn the long axle until its cross stands upright, and the toothed half until its two bars stand left and right. Then slide the turntable over the axle and press the blocks onto the four long pins. The teeth must go in between those of the front gear; the bars may end up a few degrees out.")
      .add("turntable", [X, Y0, 3], { rot: turn(Q), args: { teeth: 60 } }, "table");
    for (const s of [-1, 1]) {
      b.add("block3", [X + 4 * s, Y0, 2], { rot: turn(Q) });
      for (const y of [-1, 1]) b.pin([X + 2.5 * s, Y0 + y, 2], "x");
    }

    b.step("Short hand", "Pin the third block to the bar on the right. The beam goes over the long axle by its second hole and is pinned to the block. It points to three o'clock. The axle turns freely in the round hole.")
      .add("block3", [X + 4, Y0, 4], { rot: turn(Q) }).pin([X + 2.5, Y0 - 1, 4], "x").pin([X + 2.5, Y0 + 1, 4], "x")
      .beam(7, [X - 1, Y0, 5], [0, 0, 0], C.azure, "hour").pin([X + 3, Y0, 4.5]).pin([X + 5, Y0, 4.5]);

    b.step("Long hand", "Pin the two-hole beam to the front of the long one, its cross hole over the long beam's second hole. Push both onto the axle, pointing straight up. The cross hole locks the hand to the axle. It is three o'clock.")
      .beam(9, [X, Y0 - 1, 6], turn(Q), C.black, "minute")
      .add("beam2", [X, Y0, 7], { rot: turn(Q), args: { color: C.azure } }).pin([X, Y0 + 1, 6.5]);
    return b.done("clock", "Clock hands", { pos: [15, 17, 30], target: [5.5, 7.5, 2] });
  },
};
export default mechanism;
