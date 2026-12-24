import type { Video } from "../types";

const PARTS = ["in", "rack", "slider"], GUIDE = ["rail", "carriage", "sleeveBack", "sleeveSide", "side", "rack", "in"];

const video: Video = {
  id: "racks", kicker: "Lesson 6.1", title: "Rack and pinion",
  scenes: [
    { show: "mech:rack", say: "A motor goes round and round. A drawer or a lift goes along a line. Here is one way to get from one to the other.",
      acts: [{ look: { tag: "frame", hole: [7, -2, 0], zoom: 1.35, over: 0.1 } }, { turn: { to: 200, over: 3 }, wait: 1.6 }, { turn: { to: -200, over: 4 }, wait: 4.8 }] },
    { say: "A bar with teeth is called a rack. It is like a gear rolled out flat. The small gear that pushes it is the pinion.", hold: 0.6,
      acts: [
        { turn: { to: 0, over: 1.5 } }, { look: { tag: "frame", hole: [7, -0.7, 0], zoom: 2.2 } }, { focus: PARTS },
        { on: "A bar with teeth", label: { tag: "rack", hole: [0, 1.8, 0.4], text: "Rack", by: [130, 170] } }, { on: "The small gear", label: { tag: "in", text: "Pinion", by: [-150, -150] } },
      ] },
    { say: "Each tooth of the pinion pushes the rack on by one tooth. From one tooth to the next is three point two millimetres.", hold: 0.8,
      acts: [{ readouts: ["Teeth moved", "Rack"] }, { on: "Each tooth", turn: { to: 30, over: 3 } }] },
    { say: "The pinion has twelve teeth. So one whole turn always moves the rack by twelve teeth, and that is thirty-eight point four millimetres.", hold: 1.2,
      acts: [
        { readouts: false }, { look: { tag: "frame", hole: [7.8, -1, 0], zoom: 1.75 } }, { turn: { to: -180, over: 2 } },
        { on: "So one whole", label: { tag: "frame", hole: [16.9, -1, 0.5], text: "It starts here", by: [-60, 150] } }, { on: "So one whole", turn: { to: 180, over: 4.5 } },
        { on: "and that is", label: { tag: "frame", hole: [12.1, -1, 0.5], text: "38.4 mm further", by: [-90, -190] } }, { on: "and that is", big: "12 teeth × 3.2 mm = 38.4 mm a turn" },
      ] },
    { say: "Turn the motor by a hundred and twenty degrees, and then again. The rack goes the same distance both times. So a program can send it to an exact place.", hold: 0.8,
      acts: [{ turn: { to: 0, over: 1 } }, { wait: 0.9, readouts: ["Motor A", "Rack"] }, { on: "by a hundred", turn: { to: 120, over: 2 } }, { on: "The rack goes", turn: { to: 240, over: 2 } }] },
    { show: "mech:guide", say: "Something has to keep the rack on its line. This sleeve fits round a rail. It can slide up and down, and nothing else.", hold: 1,
      acts: [
        { readouts: false }, { look: { zoom: 1.5, hole: [0, 2.6, 0], over: 0.1 } }, { focus: GUIDE },
        { on: "This sleeve", label: { tag: "carriage", text: "Sleeve", by: [-190, 40] } }, { on: "round a rail", label: { tag: "rail", hole: [13.5, 0, 0.5], text: "Rail", by: [-150, -30] } },
        { on: "It can slide", unlabel: true }, { on: "It can slide", turn: { to: 375, over: 4 } },
      ] },
    { show: "robot:forklift", say: "The forklift has a rack and a pinion too, and its mast is the guide. The pinion turns, and the rack goes up with the forks.", hold: 1.2,
      acts: [
        { look: { tag: "gear@13", zoom: 1.9, az: -14, el: 10, over: 0.1 } }, { focus: ["gear@13", "rack@15", "RH-11"] },
        { on: "a rack", label: { tag: "rack@15", hole: [0, -3, 0], text: "Rack", by: [200, 60] } }, { on: "a pinion", label: { tag: "gear@13", text: "Pinion", by: [-200, -100] } },
        { on: "its mast", unlabel: true }, { on: "its mast", focus: ["RH-07", "gear@13", "rack@15", "RH-11"] }, { on: "The pinion turns", focus: ["gear@13", "rack@15", "RH-11"] },
        { on: "The pinion turns", turn: { port: "C", to: -375, over: 4.5 } },
      ] },
    { show: "mech:rack", say: "Try it: turn the motor to ninety degrees and read the distance. Then say how far the rack will be at two hundred and seventy.", hold: 0.7,
      acts: [{ look: { tag: "frame", hole: [7, -2.5, 0], zoom: 1.35, over: 0.1 } }, { readouts: ["Motor A", "Rack"] }, { tryit: "Turn the motor to 90° and read the distance. How far will the rack be at 270°?" }] },
  ],
};
export default video;
