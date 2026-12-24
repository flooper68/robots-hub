import type { Video } from "../types";

const video: Video = {
  id: "trains", kicker: "Lesson 4.3", title: "Gears on top of gears",
  scenes: [
    { show: "mech:gear2", say: "One pair of gears can make a turn three times slower. To go much slower than that, you add a second pair.",
      acts: [{ look: { tag: "frame", hole: [5, -2, 0], zoom: 1.35, over: 0.1 } }, { turn: { to: -3240, over: 0.01 } }, { turn: { to: -2160, over: 6 }, wait: 1.6 }] },
    { say: "In the first pair, the motor's twelve teeth drive thirty-six. So three motor turns take the middle axle round once.", hold: 1.6,
      acts: [
        { look: { tag: "frame", hole: [4.5, 0, 0], zoom: 2.1 } }, { focus: ["in", "inPtr", "mid", "midPtr"] },
        { on: "twelve teeth", label: { tag: "frame", hole: [1.35, -0.2, 1.4], text: "12 teeth", by: [-110, -150] } }, { on: "drive thirty-six", label: { tag: "frame", hole: [5, 2, 1.4], text: "36 teeth", by: [130, -100] } },
        { on: "take the middle", unlabel: true }, { on: "take the middle", turn: { to: -1080, over: 5 } },
      ] },
    { say: "On that same axle, in front, sits another small gear. The two turn together. And the small one drives a second gear of thirty-six.", hold: 0.5,
      acts: [
        { focus: null }, { look: { tag: "frame", hole: [6, 0, 1], zoom: 2.5, az: -28, el: -4 } },
        { on: "another small gear", focus: ["mid2", "out"] }, { on: "another small gear", label: { tag: "frame", hole: [4.4, 0.3, 2.3], text: "12 teeth, same axle", by: [-60, 230] } },
        { on: "a second gear", label: { tag: "frame", hole: [8.7, 2, 2.3], text: "36 teeth", by: [120, -90] } },
      ] },
    { say: "The second pair gets a turn that is already three times slower, and makes it three times slower again. So the two numbers multiply.", hold: 0.8,
      acts: [{ focus: null }, { look: { tag: "frame", hole: [5.4, -1, 0], zoom: 1.75 } }, { turn: { to: 0, over: 9, steady: true } }, { on: "So the two", big: "3 × 3 = 9" }] },
    { say: "Nine turns of the motor give three in the middle, and one at the end.", hold: 2.4,
      acts: [{ big: <>9 → 3 → 1 <small>Turns of the motor, the middle axle and the last gear</small></> }, { turn: { to: 3240, over: 6.6, steady: true } }] },
    { say: "The turning force grows too, to nearly nine times. With one pair, the big gear would need a hundred and eight teeth, and be about eleven centimetres across.", hold: 0.2,
      acts: [{ turn: { to: 6480, over: 10, steady: true } }, { on: "With one pair", big: <>9 × 12 = 108 teeth <small>One gear instead, about 11 cm across</small></> }] },
    { show: "mech:odometer", say: "Here are three pairs. Twenty-seven motor turns take the last pointer round once. In older water meters small dials work like this, each ten times slower than the one before.", hold: 0.6,
      acts: [{ look: { zoom: 1.25, hole: [0.5, 1, 0], over: 0.1 } }, { turn: { to: 9720, over: 10.4 } }, { on: "Twenty-seven motor", label: { tag: "p0", text: "Motor: 27 turns", by: [-190, -60] } }, { on: "take the last", label: { tag: "p3", text: "Last pointer: 1 turn", by: [130, -190] } }] },
    { show: "mech:gear2", say: "Try it: open the two-stage gear train. Say first how many motor turns take the last pointer half way round. Then turn the motor and check.", hold: 1,
      acts: [{ readouts: false }, { look: { tag: "frame", hole: [5.4, -2.5, 0], zoom: 1.35, over: 0.1 } }, { tryit: "In the two-stage gear train, how many motor turns take the last pointer half way round, to 180°?" }] },
  ],
};
export default video;
