import type { Look, Video } from "../types";

const near: Look = { tag: "frame", hole: [6.5, 1, 0], zoom: 1.4, az: -4, el: -8 };

const video: Video = {
  id: "steps", kicker: "Lesson 10.2", title: "One step at a time",
  scenes: [
    { show: "mech:geneva", say: "A motor turns without stopping. But film in a projector has to move one picture, stop, and move again. This Geneva drive does that.",
      acts: [{ look: { hole: [0, 1, 0], zoom: 1.2 } }, { turn: { to: 720, over: 10.5, steady: true } }] },
    { say: "On the left is the crank, with a pin at its end. On the right is a cross with four slots.", hold: 0.8,
      acts: [
        { look: near },
        { on: "On the left", label: { tag: "crank", hole: [6, 0, 0.5], text: "Crank", by: [-60, 130] } },
        { on: "with a pin", label: { tag: "pin", hole: [0, 0, 1], text: "Pin", by: [-50, -120] } },
        { on: "On the right", unlabel: true }, { on: "On the right", label: { tag: "cross", hole: [0.5, 1, 0.5], text: "Slot", by: [-60, -110] } },
      ] },
    { say: "Turn the crank. The pin runs into a slot and takes the cross along for a quarter of a turn. Then it leaves the slot again.", hold: 1,
      acts: [{ reset: true }, { readouts: ["Cross turned"] }, { on: "Turn the crank", turn: { to: 125, over: 2.4 } }, { on: "takes the cross along", turn: { to: 230, over: 4.5 } }] },
    { say: "Until the pin comes back, the cross waits. The back of the crank has rounded ends, and they sit between two arms. If the cross turned, an arm would bump into them. A small brake stops it from swinging on.", hold: 0.4,
      acts: [{ readouts: false }, { turn: { to: 360, over: 4 } }, { on: "The back of", label: { tag: "crank", hole: [0, 0, 2.5], text: "Rounded ends", by: [-110, 170] } }, { on: "A small brake", unlabel: true }, { on: "A small brake", label: { tag: "brake", hole: [6, 0, -0.5], text: "Brake", by: [-150, 10] } }] },
    { say: "There are four slots. So one turn of the crank is a quarter turn of the cross, and four bring it round once.", hold: 2.6,
      acts: [{ reset: true }, { readouts: ["Cross turned"] }, { big: <>360° ÷ 4 slots = 90° for each turn of the crank</> }, { turn: { to: 1440, over: 10.4, steady: true } }] },
    { show: "mech:ratchet", say: "A ratchet holds in another way. This wheel can turn one way only. Each arm lifts the pawl, a small bar, and the pawl drops down behind it.", hold: 0.4,
      acts: [{ readouts: false }, { look: { zoom: 1.15, az: -8, over: 0.1 } }, { on: "This wheel can", turn: { to: 180, over: 7, steady: true } }, { on: "lifts the pawl", label: { tag: "pawl", hole: [1.5, 0, 1.5], text: "Pawl", by: [-80, -120] } }] },
    { say: "Turn it back, and an arm hits the end of the pawl. It pushes the pawl along, not up, so the wheel is locked. A winch holds its load this way.", hold: 0.4,
      acts: [{ on: "Turn it back", turn: { to: 120, over: 3 } }, { on: "so the wheel", label: { tag: "pawl", hole: [4, 0, 1.5], text: "Locked", by: [40, -130] } }] },
    { show: "mech:geneva", say: "Try it: turn the crank of the Geneva drive the other way. Does the cross still move one step at a time?", hold: 1,
      acts: [{ look: { hole: [0, 0.5, 0], zoom: 1.1, over: 0.1 } }, { readouts: ["Cross turned"] }, { tryit: "In the Geneva drive, turn the crank the other way. Does the cross still move one step at a time?" }] },
  ],
};
export default video;
