import type { Look, Video } from "../types";

const near: Look = { tag: "frame", hole: [6, -0.5, 0], zoom: 1.6, az: 8, el: -8 };
const MOVING = ["crank", "block", "left", "yoke", "yokeTop", "yokeLow", "yokeTee", "arm"];

const video: Video = {
  id: "slots", kicker: "Lesson 7.2", title: "A pin in a slot",
  scenes: [
    { show: "mech:crank", say: "In the crank and slider, the first quarter turn moves the slider nine millimetres, and the second only seven.", hold: 1.4,
      acts: [
        { look: { tag: "frame", hole: [6, -0.5, 0], zoom: 1.6, az: -9, el: -4 } }, { readouts: ["Crank", "Slider moved"] },
        { on: "the first quarter", turn: { to: 90, over: 2.4 } }, { on: "and the second", turn: { to: 180, over: 1.6 } }, { on: "only seven", wait: 0.4, big: "Second quarter: 16 − 9 = 7 mm" },
      ] },
    { say: "Go back to the first quarter. Here the rod slants, and a slanting rod reaches less far. So the slider is already past the middle.", hold: 0.6,
      acts: [
        { turn: { to: 90, over: 1.8 } }, { on: "Here the rod", label: { tag: "rod", hole: [2, 0, 0.5], text: "Slanting rod", by: [30, 150] } },
        { on: "So the slider", big: "Middle: 8 mm. The slider is at 9 mm." },
      ] },
    { show: "mech:scotch", say: "The Scotch yoke works without a rod. The crank's pin carries a small white block. The block sits in an upright slot, and the blue part with the slot is the yoke.", hold: 0.5,
      acts: [
        { readouts: false }, { look: { ...near, over: 0.1 } }, { focus: ["crank", "block"] }, { on: "The crank's pin", turn: { to: 360, over: 4 } },
        { on: "The crank's pin", label: { tag: "block", hole: [1, 0, 0.5], text: "Block", by: [-200, -60] } },
        { on: "The block sits", focus: MOVING },
        { on: "the blue part", label: { tag: "yoke", hole: [6, 0, 1.6], text: "Yoke", by: [150, -20] } },
      ] },
    { say: "Turn it slowly. Up and down, the block slides in the slot, and the yoke doesn't notice. Left and right, the block pushes the yoke along.", hold: 0.4,
      acts: [{ focus: null }, { turn: { to: 720, over: 10.5, steady: true } }] },
    { say: "So the yoke copies only the sideways part of the circle. The panel shows how far it is from the middle. A quarter turn takes it from eight to zero. The next takes it to eight on the other side.", hold: 1,
      acts: [{ on: "The panel shows", readouts: ["Yoke from the middle"] }, { on: "A quarter turn", turn: { to: 810, over: 2.4 } }, { on: "The next takes", turn: { to: 900, over: 2.4 } }, { on: "on the other side", big: "No slanting rod: both quarters are 8 mm" }] },
    { say: "Sixty degrees move the yoke four millimetres. The next sixty move it eight. The last sixty move it four again. So it starts and stops gently.", hold: 0.8,
      acts: [{ on: "Sixty degrees", turn: { to: 960, over: 1.5 } }, { on: "The next sixty", turn: { to: 1020, over: 1.4 } }, { on: "The last sixty", turn: { to: 1080, over: 1.4 } }, { on: "So it starts", big: "−8 → −4 → 4 → 8: steps of 4, 8 and 4 mm" }] },
    { say: "This smooth swing shakes models of buildings, to see how they sway. The price is wear, because the block rubs in the slot all the time.", hold: 0.2,
      acts: [{ readouts: false }, { focus: null }, { look: { hole: [0, 1, 0], zoom: 1.2 } }, { turn: { to: 2160, over: 9, steady: true } }] },
    { say: "Try it: turn both models to sixty degrees. Which one has moved further?", hold: 2,
      acts: [{ look: { hole: [0, 0.5, 0], zoom: 1.05 } }, { readouts: ["Crank", "Yoke from the middle"] }, { tryit: "Turn the crank and slider to 60°, then the Scotch yoke. The yoke starts at 8 mm. Which of the two has moved further?" }] },
  ],
};
export default video;
