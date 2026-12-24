import type { Video } from "../types";

const video: Video = {
  id: "turntables", kicker: "Lesson 5.2", title: "Turntables",
  scenes: [
    { show: "mech:turntable", say: "A crane turns with a heavy load out to one side. On one thin axle it would lean over. So it sits on a wide ring.",
      acts: [{ turn: { to: 1800, over: 7 }, wait: 1.2 }] },
    { say: "This is a turntable: two rings that turn on each other. The lower ring stands still. The upper one carries an arm, and the arm carries a load.", hold: 0.8,
      acts: [
        { turn: { to: 0, over: 0.04 } }, { look: { tag: "table", hole: [2.4, 0, -0.6], zoom: 1.75, el: -18, az: 22 } }, { focus: ["table", "arm", "load"] },
        { on: "The lower ring", label: { tag: "table", hole: [0, -2.6, -1], text: "Lower ring: stands still", by: [-190, 130] } },
        { on: "The upper one", label: { tag: "table", hole: [-3.6, 0, 0], text: "Upper ring: turns", by: [-150, -130] } },
        { on: "and the arm carries", unlabel: true }, { on: "and the arm carries", label: { tag: "arm", hole: [4, -3, 0], text: "Arm", by: [90, 130] } }, { on: "and the arm carries", label: { tag: "load", text: "Load", by: [60, -120] } },
      ] },
    { say: "The middle of the load is outside the ring, so it tries to tip the arm. Near the load, the ring pushes the arm up. On the far side, it holds the arm down.", hold: 1,
      acts: [
        { look: { tag: "table", hole: [2.4, 0, -0.6], zoom: 1.75, el: -18, az: 22 } }, { focus: ["table", "arm", "load"] },
        { on: "The middle of", label: { tag: "load", text: "Middle of the load", by: [60, -120] } }, { on: "Near the load", unlabel: true }, { on: "Near the load", label: { tag: "table", hole: [3.6, 0, 0], text: "Pushes up", by: [110, 170] } }, { on: "On the far side", label: { tag: "table", hole: [-3.6, 0, 0.4], text: "Holds down", by: [-150, -150] } },
      ] },
    { say: "It works like a lever. The further apart those two places are, the less force each one needs. That is why the ring is wide.", hold: 0.6,
      acts: [{ label: [{ tag: "table", hole: [3.6, 0, 0], text: "Pushes up", by: [110, 170] }, { tag: "table", hole: [-3.6, 0, 0.4], text: "Holds down", by: [-150, -150] }] }, { on: "The further", big: "The wider the ring, the less force it takes to hold the load" }] },
    { say: "The ring is a gear as well. It has sixty teeth, and the gear on the motor has twelve. Five turns of the motor turn the arm once, the other way round.", hold: 5.5,
      acts: [
        { focus: ["in", "table", "arm", "load"] }, { look: { tag: "table", hole: [2.2, 0, 1.6], zoom: 1.12 } }, { on: "Five turns", readouts: ["Motor A", "Arm"] },
        { on: "It has sixty", label: { tag: "table", hole: [-3.4, -1.6, 0], text: "60 teeth", by: [-170, -90] } }, { on: "and the gear on", label: { tag: "in", text: "12 teeth", by: [-190, 70] } }, { on: "Five turns", unlabel: true }, { on: "Five turns", turn: { to: 1800, over: 8, steady: true } },
      ] },
    { say: "The arm is five times slower, and turns with nearly five times the force. Wind turbines turn to face the wind like this, with several motors on one big ring.", hold: 0.6,
      acts: [{ readouts: false }, { turn: { to: 3600, over: 12, steady: true } }, { big: <>60 ÷ 12 = 5 <small>5 × slower, nearly 5 × the turning force</small></> }] },
    { say: "Try it: turn the motor by a quarter turn, ninety degrees. Before you look, say how far the arm will go.", hold: 1,
      acts: [{ turn: { to: 0, over: 0.04 } }, { focus: null }, { readouts: ["Motor A", "Arm"] }, { look: { tag: "table", hole: [2.2, 0, -1], zoom: 1.05 } }, { tryit: "Turn the motor to 90°. How far does the arm go? Work it out before you look." }] },
  ],
};
export default video;
