import type { Look, Video } from "../types";

// Nearly from the front, and tied to the frame, so that what moves on the picture is what really moves.
const near: Look = { tag: "frame", hole: [6, -0.5, 0], zoom: 1.75, az: -9, el: -4 };
const axle = { tag: "crank", hole: [0, 0, 0.5] as [number, number, number], text: "Axle", by: [70, 150] as [number, number] };

const video: Video = {
  id: "slider-crank", kicker: "Lesson 7.1", title: "Crank and slider",
  scenes: [
    { show: "mech:crank", say: "A motor goes round. A saw or a pump has to go back and forth. A crank and a slider turn the one into the other.",
      acts: [{ look: { hole: [0, 1.5, 0], zoom: 1.3 } }, { turn: { to: 630, over: 9, steady: true } }] },
    { say: "The crank is a short arm on the motor's axle. A rod joins its pin to the slider, the blue beam. A yellow channel lets the slider go only left and right.", hold: 0.6,
      acts: [
        { look: near },
        { on: "The crank is", label: { tag: "crank", hole: [-0.2, 0, 0.5], text: "Crank", by: [-170, 130] } },
        { on: "A rod joins", label: { tag: "rod", hole: [2, 0, 0.5], text: "Rod", by: [30, -170] } },
        { on: "the slider, the blue", unlabel: true },
        { on: "the slider, the blue", label: { tag: "slider", hole: [2, 0, 0.5], text: "Slider", by: [-20, 150] } },
        { on: "A yellow channel", label: { tag: "railHigh", hole: [1, 0, 0.5], text: "Channel", by: [40, -130] } },
      ] },
    { say: "Follow the crank's pin. Here it is on the right of the axle. Half a turn later it is on the left, and the rod has pulled the slider along.", hold: 0.8,
      acts: [{ turn: { to: 720, over: 2 } }, { on: "Follow the crank", label: { tag: "crank", hole: [1, 0, 1.5], text: "Pin", by: [60, -150] } }, { on: "Here it is", label: axle }, { on: "Half a turn later", readouts: ["Slider moved"] }, { on: "Half a turn later", turn: { to: 900, over: 4 } }] },
    { say: "The pin is eight millimetres from the axle. Eight to the right and eight to the left make sixteen, so the slider moves sixteen. That is called the stroke.", hold: 0.8,
      acts: [
        { label: axle }, { on: "The pin is eight", label: { tag: "crank", hole: [1, 0, 1.5], text: "Pin: 8 mm away", by: [-120, 130] } },
        { on: "so the slider moves", big: <>Stroke = 2 × crank = 2 × 8 = 16 mm</> },
      ] },
    { say: "Now the speed. From this end, thirty degrees move the slider less than one millimetre. The pin goes up here, and hardly along.", hold: 0.8,
      acts: [{ readouts: ["Crank", "Slider moved"] }, { on: "thirty degrees", turn: { to: 930, over: 2.5 } }, { on: "The pin goes up", big: <>30° at the end: 16.0 − 15.2 = 0.8 mm</> }] },
    { say: "Go on to the top. The same thirty degrees move the slider four millimetres, because here the pin goes straight along.", hold: 1.2,
      acts: [{ turn: { to: 975, over: 1.5 } }, { on: "The same thirty", turn: { to: 1005, over: 3 } }, { on: "because here", big: <>30° at the top: 11.0 − 6.9 = 4.1 mm</> }] },
    { say: "In many car engines it works backwards. Burning fuel pushes the sliders, called pistons, and they turn the crank.", hold: 0.4,
      acts: [{ readouts: false }, { look: { hole: [0, 1.5, 0], zoom: 1.3 } }, { turn: { to: 1800, over: 8.5, steady: true } }] },
    { say: "Try it: turn the crank a quarter, and then another quarter. Does the slider go equally far both times?", hold: 1,
      acts: [{ readouts: ["Crank", "Slider moved"] }, { look: { hole: [1.8, 0.5, 0], zoom: 1.12, az: -5 } }, { tryit: "Turn the crank to 90°, then on to 180°. Does the slider go equally far both times?" }] },
  ],
};
export default video;
