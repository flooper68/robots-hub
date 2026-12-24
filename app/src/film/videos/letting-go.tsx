import type { Video } from "../types";
import { Slip } from "./belts";

const video: Video = {
  id: "letting-go", kicker: "Lesson 4.4", title: "Letting go",
  scenes: [
    { show: "mech:clutch", say: "A motor doesn't know when something is stuck. It keeps pushing, until it is forced to stand still or something breaks. A clutch lets go first.", hold: 0.4,
      acts: [{ look: { tag: "frame", hole: [6, -2, 0], zoom: 1.4, over: 0.1 } }, { turn: { to: 540, over: 7 }, wait: 1.8 }] },
    { say: "The motor turns the pulley on the left. The clutch here is a rubber belt. It takes the turn across to the other pulley, and that one swings an arm.", hold: 0.5,
      acts: [
        { reset: true }, { look: { tag: "frame", hole: [6.5, 0, 0], zoom: 2 } },
        { on: "a rubber belt", label: { tag: "belt", hole: [2, -1.4, 0], text: "Belt: the clutch", by: [0, 170] } }, { on: "swings an arm", label: { tag: "armArm", hole: [2, 0, 0], text: "Arm", by: [-190, -60] } },
      ] },
    { say: "The belt has no teeth. Only friction holds it in its groove. For a light arm that is enough, so both turn together.", hold: 0.9,
      acts: [{ readouts: ["Motor A", "Arm"] }, { on: "For a light arm", turn: { to: 45, over: 3 } }] },
    { say: "Now the arm runs into a stop. The motor pulls harder, until friction can't hold the belt.", hold: 0.4,
      acts: [{ label: { tag: "stop", text: "Stop", by: [90, 150] } }, { turn: { to: 585, over: 7.8, steady: true } }] },
    { show: "card", card: (_, t) => <Slip t={t} />, say: "The belt slides in the groove of the pulley that is held.", hold: 0.6 },
    { show: "mech:clutch", say: "The motor goes on turning, as the short pointer shows. The arm waits, pressed against the stop only as hard as the belt can grip.", hold: 0.6,
      acts: [{ readouts: ["Motor A", "Arm"] }, { turn: { to: 1125, over: 8.8, steady: true } }, { label: { tag: "frame", hole: [3, 0, 3.4], text: "Goes on turning", by: [-190, -140] } }, { on: "The arm waits", label: { tag: "armArm", hole: [2, 0, 0], text: "Waits", by: [60, -120] } }] },
    { say: "So the belt sets the largest force, not the motor. A cordless drill has a clutch too, and the numbers on its ring set when it lets go.", hold: 0.4,
      acts: [{ turn: { to: 1665, over: 8.8, steady: true } }, { look: { tag: "frame", hole: [6.3, -1, 0], zoom: 1.7 } }, { big: "The grip of the clutch sets the largest force" }] },
    { say: "There is a price. The motor is now over four turns ahead of the arm. So its angle no longer tells you where the arm is.", hold: 0.4,
      acts: [{ readouts: true }, { big: "1602° ÷ 360° = about 4½ turns" }] },
    { say: "Try it: run the program called jam, then back. When the motor turns back, does the arm wait, or follow at once? Say it first.", hold: 0.8,
      acts: [{ reset: true }, { readouts: false }, { look: { tag: "frame", hole: [6.3, -2.5, 0], zoom: 1.35 } }, { tryit: "Run the program “Jam, then back”. When the motor turns back, does the arm wait, or follow at once?" }] },
  ],
};
export default video;
