import type { Video } from "../types";

const video: Video = {
  id: "ratio", kicker: "Lesson 4.1", title: "Slower and stronger, faster and weaker",
  scenes: [
    { show: "mech:gear", say: "Gears are wheels that can't slip. Count their teeth, and you know how fast each one turns.",
      acts: [{ turn: { to: 990, over: 6.5 } }] },
    { say: "The small gear sits on the motor's axle and has twelve teeth. The big one has thirty-six.", hold: 0.5,
      acts: [
        { look: { tag: "frame", hole: [5, 0, 1], zoom: 2.3 } }, { focus: ["in", "out"] },
        { on: "The small gear", label: { tag: "frame", hole: [2.45, 0.5, 1.4], text: "12 teeth", by: [-150, -120] } },
        { on: "The big one", label: { tag: "frame", hole: [7.55, 1.55, 1.4], text: "36 teeth", by: [120, -80] } },
      ] },
    { say: "Each tooth of the small gear pushes one tooth of the big gear. So one motor turn moves twelve teeth. That is a third of the way round.", hold: 1,
      acts: [
        { look: { tag: "frame", hole: [4.2, 0, 1], zoom: 2.8 } }, { wait: 0.6, turn: { to: 1080, over: 3.2, steady: true } },
        // after 1080° everything stands as it did at 0°, so the count can start again unseen
        { on: "So one motor turn", turn: { to: 0, over: 0.01 } }, { on: "So one motor turn", focus: null }, { on: "So one motor turn", readouts: ["Motor A", "36-tooth gear"] }, { on: "So one motor turn", look: { tag: "frame", hole: [4.5, -1, 0], zoom: 1.55, over: 1 } },
        { on: "one motor turn", turn: { to: 360, over: 3.4 } },
      ] },
    { say: "Two more turns, and the big gear has gone round once. Three turns in, one turn out.", hold: 1.4,
      acts: [{ turn: { to: 1080, over: 5 } }, { on: "Three turns in", big: <>36 ÷ 12 = 3 <small>Three turns of the motor, one turn of the big gear</small></> }] },
    { say: "The big gear is three times slower. In return it turns with three times the force, less a little that is lost to rubbing.", hold: 0.6,
      acts: [{ big: <>3 × slower, about 3 × the turning force</> }, { turn: { to: 1440, over: 5 } }] },
    { show: "mech:gearup", say: "Now swap them. The big gear is on the motor and drives the small one. One motor turn gives three fast turns, but each has only a third of the force.", hold: 1.2,
      acts: [
        { readouts: ["Motor A", "12-tooth gear"] }, { look: { tag: "frame", hole: [4.5, -1, 0], zoom: 1.55, over: 0.1 } },
        { on: "The big gear is", label: { tag: "frame", hole: [1.4, 1.5, 1.4], text: "Motor side: 36 teeth", by: [-90, -110] } },
        { on: "One motor turn", unlabel: true }, { on: "One motor turn", turn: { to: 360, over: 4.5 } },
        { on: "but each has", big: <>3 × faster, a third of the turning force</> },
      ] },
    { show: "robot:windmill", say: "The windmill uses this pair. Its motor turns slowly, and the sails go round three times as fast.", hold: 1.5,
      acts: [{ readouts: false }, { turn: { port: "B", to: 720, over: 7, steady: true } }] },
    { show: "mech:gear", say: "Try it: open the gear train and turn the motor exactly two turns. Before you look, say how far round the long pointer will go.", hold: 1.4,
      acts: [{ look: { zoom: 0.95 } }, { tryit: "In the gear train, turn the motor to 720°, two turns. How far round does the long pointer go?" }] },
  ],
};
export default video;
