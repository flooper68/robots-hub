import type { Video } from "../types";

const video: Video = {
  id: "arm", kicker: "Lesson 14.2", title: "A whole arm",
  reads: w => { const a = w.hub.angles().A ?? 0; return [{ k: "Turning motor", v: `${Math.round(a)}°`, c: "in" }, { k: "Arm", v: `${Math.round(a / 3)}°`, c: "out" }]; },
  scenes: [
    { show: "robot:arm", say: "To move a thing, an arm has to turn, lift, reach and grip. This one has a motor for each.", hold: 0.4,
      acts: [{ look: { zoom: 1.0, over: 0.1 } }, { on: "has to turn", turn: { port: "A", to: 90, over: 1.2 } }, { on: "lift", turn: { port: "B", to: -25, over: 1.2 } }, { on: "reach", turn: { port: "C", to: 20, over: 0.9 } }, { on: "grip", turn: { port: "E", to: 37, over: 0.9 } },
        ...["A", "B", "C", "E"].map(port => ({ on: "a motor for each", turn: { port, to: 0, over: 1.6 } }))] },
    { say: "The first motor turns the whole arm. Its small gear drives a big ring, the turntable, three times slower. So half a turn of the motor turns the arm by sixty degrees.", hold: 1.4,
      acts: [{ on: "The first motor", label: { tag: "AR-03", text: "Turning motor", by: [-230, 40] } }, { on: "Its small gear", unlabel: true }, { on: "The first motor", wait: 0.8, look: { tag: "AR-03", hole: [0.5, -1.5, 3.5], zoom: 2.1 } }, { on: "Its small gear", label: { tag: "AR-03", hole: [0, 0, 4], text: "20 teeth", by: [170, -20] } }, { on: "drives a big ring", label: { tag: "AR-03", hole: [0.85, -3.4, 3.9], text: "60 teeth", by: [-210, 130] } }, { on: "So half a turn", unlabel: true }, { on: "So half a turn", readouts: ["Turning motor", "Arm"] }, { on: "So half a turn", turn: { port: "A", to: 180, over: 2.4 } }] },
    { say: "The second lifts and lowers. It leans the upper arm forwards, and the forearm goes out and down with it, but stays level.", hold: 0.3,
      acts: [{ look: { zoom: 1.0 } }, { turn: { port: "A", to: 0, over: 1.6 } }, { readouts: false }, { on: "The second", wait: 0.9, label: { tag: "AR-06", text: "Shoulder motor", by: [-210, 60] } }, { on: "the upper arm", label: { tag: "AR-07", text: "Upper arm", hole: [7, 0, 0], by: [-190, -50] } }, { on: "and the forearm goes", turn: { port: "B", to: -50, over: 3 } }] },
    { say: "The third changes the reach. It tilts the forearm, through this rod. The motor itself isn't at the elbow. It stands low down, on the other side.", hold: 1.2,
      acts: [
        { turn: { port: "B", to: 0, over: 1.8 } }, { on: "It tilts", turn: { port: "C", to: 25, over: 2.6 } }, { on: "The third", label: { tag: "AR-10", text: "Rod", hole: [0, -1.2, 1.5], by: [-170, -30] } }, { on: "It stands low", unlabel: true }, { on: "It stands low", look: { zoom: 1.0, az: 112, over: 1.8 } },
        { on: "It stands low", wait: 1.2, label: { tag: "AR-08", text: "Elbow motor", by: [210, 90] } },
      ] },
    { say: "The fourth closes the fingers.", hold: 1,
      acts: [{ turn: { port: "C", to: 0, over: 1.2 } }, { look: { tag: "AR-13", hole: [2, 0, 0], zoom: 1.8 } }, { on: "closes", turn: { port: "E", to: 37, over: 1.6 } }] },
    { say: "Only this motor rides on the arm, and it is light. The other three stay low, so the arm doesn't have to lift them.", hold: 0.3,
      acts: [{ look: { zoom: 1.0 } }, { turn: { port: "E", to: 0, over: 1.5 } }, { on: "Only this motor", label: { tag: "AR-11", text: "Gripper motor, 40 grams", by: [150, -90] } }] },
    { say: "To reach a place, the program is told how far out and how high the hand should be. It finds the angles with a triangle.", hold: 0.3,
      acts: [{ look: { zoom: 0.95, hole: [2, 0, 2] } }, { program: 1 }] },
    { say: "Now all four do one job together. There is no block here, so watch the fingers. Down to the red mark, close, lift, turn, down again and open.", hold: 2.6,
      acts: [{ on: "There is no", program: 2 }] },
    { say: "Try it: in “One joint at a time”, change the first hundred and eighty to two hundred and seventy. How far does the arm turn now?", hold: 1,
      acts: [{ look: { zoom: 0.88 } }, { tryit: <>In “One joint at a time”, change the first <code>180</code> to <code>270</code>. How far does the arm turn now?</> }] },
  ],
};
export default video;
