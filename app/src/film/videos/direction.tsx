import type { Video } from "../types";

const video: Video = {
  id: "direction", kicker: "Lesson 4.2", title: "Which way round",
  scenes: [
    { show: "mech:idler", say: "To drive backwards, a car's wheels have to turn the other way. In many gearboxes, one extra gear between two others does that.",
      acts: [{ look: { tag: "frame", hole: [5.5, -2, 0], zoom: 1.35, over: 0.1 } }, { turn: { to: -1080, over: 0.01 } }, { turn: { to: -720, over: 6 }, wait: 1.6 }] },
    { say: "Start with the two gears on the left. Where they meet, the teeth of both go down. So the first gear turns clockwise, and the second one turns the other way.", hold: 1.4,
      acts: [
        { look: { tag: "frame", hole: [4, 0.3, 0], zoom: 2.2 } }, { focus: ["in", "inPtr", "mid", "midPtr"] },
        { on: "Where they meet", label: { tag: "frame", hole: [3.75, 0, 1.4], text: "Both go down here", by: [-30, -230] } }, { on: "Where they meet", turn: { to: -540, over: 9, steady: true } },
      ] },
    { say: "Now the third gear. On this side of the middle gear, the teeth go up. They take the last gear's teeth up with them, so it turns clockwise again.", hold: 1.4,
      acts: [
        { look: { tag: "frame", hole: [8, 0.3, 0], zoom: 2.2 } }, { focus: ["mid", "midPtr", "out", "outPtr"] },
        { on: "On this side", label: { tag: "frame", hole: [8.25, 0, 1.4], text: "Both go up here", by: [30, -230] } }, { on: "On this side", turn: { to: -360, over: 9, steady: true } },
      ] },
    { say: "Every place where two gears meet turns the direction round once. With two such places, you are back to the first direction.", hold: 1,
      acts: [{ focus: null }, { look: { tag: "frame", hole: [5.8, -1, 0], zoom: 1.75 } }, { turn: { to: 0, over: 10, steady: true } }, { on: "With two such", big: "One meeting place: the other way.  Two: the same way." }] },
    { say: "The middle gear is bigger, so it turns more slowly. Does that slow the last gear down? No. One tooth in moves it on by one tooth, and that moves the last gear on by one tooth.", hold: 1.4,
      acts: [{ readouts: true }, { turn: { to: 720, over: 15, steady: true } }] },
    { show: "mech:ladder", say: "Here four gears stand in a row, and they meet in three places. Each one turns against its neighbours, so the last turns against the motor.", hold: 1.6,
      acts: [{ readouts: false }, { look: { tag: "frame", hole: [7, -1, 0], zoom: 1.6, over: 0.1 } }, { focus: ["in", "g36", "p36", "g28", "p28", "g20", "p20"] },
        { on: "four gears", label: [{ tag: "frame", hole: [1.85, -0.65, 1.5], text: "Motor's gear", by: [-70, 130] }, { tag: "frame", hole: [12.9, -0.9, 1.4], text: "Last gear", by: [60, 130] }] }, { on: "Each one turns", focus: ["in", "inPtr", "g36", "p36", "g28", "p28", "g20", "p20"] }, { on: "Each one turns", turn: { to: 720, over: 8 } }] },
    { say: "Try it: in the gear chain, say which gears turn the same way as the motor's gear. Then turn the motor and look.", hold: 1.4,
      acts: [{ focus: null }, { turn: { to: 0, over: 1.5 } }, { look: { tag: "frame", hole: [7, -2.5, 0], zoom: 1.35 } }, { tryit: "In the gear chain, which gears turn the same way as the motor's gear?" }] },
  ],
};
export default video;
