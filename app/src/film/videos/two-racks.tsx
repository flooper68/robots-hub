import type { Video } from "../types";

const UPPER = ["upper", "upperRack", "rightT", "rightPost", "right"], LOWER = ["lower", "lowerRack", "leftT", "leftPost", "left"], RACKS = ["in", "upper", "upperRack", "lower", "lowerRack"];

const video: Video = {
  id: "two-racks", kicker: "Lesson 6.2", title: "Two racks",
  scenes: [
    { show: "mech:twinrack", say: "Some train doors open from the middle. Both halves slide apart by the same distance, and one motor moves the two.",
      acts: [{ turn: { to: 270, over: 4 }, wait: 1.8 }] },
    { say: "Between two racks sits one gear, the pinion. The upper rack carries the right door. The lower rack carries the left door.", hold: 0.8,
      acts: [
        { look: { tag: "frame", hole: [6, 1.6, 0], zoom: 1.3 } }, { focus: RACKS }, { on: "one gear", label: { tag: "in", text: "Pinion", by: [0, 190] } },
        { on: "The upper rack", unlabel: true }, { on: "The upper rack", focus: ["in", ...UPPER] }, { on: "The upper rack", label: { tag: "upperRack", hole: [0, 4, 0.4], text: "Upper rack", by: [-170, -130] } }, { on: "the right door", label: { tag: "right", hole: [0, -2, 0.5], text: "Right door", by: [150, -40] } },
        { on: "The lower rack", unlabel: true }, { on: "The lower rack", focus: ["in", ...LOWER] }, { on: "The lower rack", label: { tag: "lowerRack", hole: [0, 4, 0.4], text: "Lower rack", by: [170, 130] } }, { on: "the left door", label: { tag: "left", hole: [0, 2, 0.5], text: "Left door", by: [-150, -40] } },
      ] },
    { say: "Watch the pinion turn. Its top moves to the right, while its bottom moves to the left. So it pushes the two racks opposite ways.", hold: 1,
      acts: [{ look: { tag: "frame", hole: [6, 0, 0], zoom: 2.4 } }, { focus: RACKS }, { turn: { to: 0, over: 0.04 } }, { on: "Its top", turn: { to: 270, over: 7.5, steady: true } }] },
    { say: "The same teeth push both, so both go equally far. One turn moves each door by thirty-eight point four millimetres.", hold: 1.8,
      acts: [{ focus: ["in", ...UPPER, ...LOWER] }, { look: { zoom: 1.08, hole: [2.5, 0, 0] } }, { turn: { to: 0, over: 1.8 } }, { on: "One turn moves", readouts: ["Left door", "Right door"] }, { on: "One turn moves", turn: { to: 360, over: 4 } }] },
    { say: "The opening is twice that. And its middle stays in the same place. Some grippers use this, so that what they hold ends up in the centre.", hold: 0.8,
      acts: [{ readouts: ["Left door", "Right door", "Opening"] }, { big: <>2 × 38.4 mm = 76.8 mm a turn</> }, { on: "And its middle", label: { tag: "frame", hole: [6, 6, 3], text: "Middle", by: [0, 130] } }, { on: "And its middle", turn: { to: 40, over: 6 } }] },
    { say: "Push one door of a real model by hand, and the other one moves too. The rack turns the pinion, and the pinion pushes the second rack.", hold: 0.8,
      acts: [{ readouts: false }, { on: "and the other", turn: { to: 360, over: 6 } }] },
    { say: "Try it: turn the motor to two hundred and twenty-five degrees and read the opening. How wide will it be at four hundred and fifty?", hold: 1.2,
      acts: [{ turn: { to: 0, over: 1.8 } }, { focus: null }, { readouts: ["Motor A", "Opening"] }, { look: { zoom: 1 } }, { tryit: "Turn the motor to 225° and read the opening. How wide will it be at 450°?" }] },
  ],
};
export default video;
