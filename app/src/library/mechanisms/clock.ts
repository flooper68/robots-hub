import { Build, view, Y0 } from "../build";
import { FRAME, handA, keepTurning, MOTOR, motor, r0, turnBy, turnOf, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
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
  uses: {
    examples: [["Every analogue clock", "The 'motion work' behind the dial slows the minute hand 12 times to drive the hour hand."], ["Car speedometers (old ones)", "A gear train turned the needle and the mileage counter from the gearbox."]],
    history: "Mechanical clocks with gear trains appeared in European church towers in the 1300s. Many only had an hour hand at first.",
  },
  build: () => {
    // the long hand sits in front of everything (layers 4–5) so it can sweep over the gears
    const b = new Build().frame(2, 11).driveAxle(2, 5).gear(12, [2, Y0, 1], "in");
    b.crank(2, 4, Math.PI / 2, 4, "minute");
    b.freeAxle(5, Y0, 2).gear(36, [5, Y0, 1], "mid").gear(12, [5, Y0, 2]);
    b.freeAxle(8, Y0, 3).gear(36, [8, Y0, 2], "hour");
    b.crank(8, 1, Math.PI / 2, 3, "hourHand");
    return b.done("clock", "Clock hands", view(5, 8.5, 28));
  },
};
export default mechanism;
