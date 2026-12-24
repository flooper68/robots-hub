import type { Video } from "../types";

const video: Video = {
  id: "legs", kicker: "Lesson 13.3", title: "Legs",
  scenes: [
    { show: "robot:walker", say: "This robot has no wheels. Each foot goes along the ground, up, and back. That is a step.", hold: 0.5,
      acts: [{ look: { zoom: 0.95, over: 0.1 } }, { program: 0 }] },
    { show: "mech:lambda", say: "Here is a single leg on a stand. The motor only turns a short crank. Bars make the step out of it.", hold: 0.5,
      acts: [
        { look: { zoom: 1.0, over: 0.1 } }, { on: "Bars make", turn: { to: -90, over: 1.8 } },
        { on: "a short crank", label: { tag: "crankArm", text: "Crank", hole: [0.6, 0, 0.5], by: [-190, 60] } }, { on: "Bars make", label: { tag: "foot", text: "Foot", hole: [13, 0, 0], by: [150, -40] } },
      ] },
    { say: "Watch the foot. For half a turn it goes along the ground, sixty-four millimetres, nearly in a straight line.", hold: 0.5,
      acts: [{ look: { zoom: 1.0, az: -13 } }, { readouts: ["Foot", "Foot, along"] }, { on: "For half a turn", turn: { to: 90, over: 4.5 } }] },
    { say: "In the other half it lifts, comes back through the air, and lands a little early, near where it began.", hold: 0.5,
      acts: [{ turn: { to: 270, over: 4.5 } }] },
    { say: "Why is the bottom of the path straight? Look at the long magenta bar. The crank lifts its lower end. The light blue bar lifts its middle, but only half as far. Watch its upper end.", hold: 1,
      acts: [
        { readouts: false }, { focus: ["crank", "crankArm", "leg", "rocker"] }, { look: { tag: "leg", hole: [5, 0, 0], zoom: 1.35, az: -13 } },
        { on: "The crank lifts", label: { tag: "leg", text: "Lower end", hole: [0, 0, 0], by: [-130, 60] } }, { on: "The light blue bar", label: { tag: "leg", text: "Middle", hole: [5, 0, 0], by: [-150, -60] } },
        { on: "Watch its upper", unlabel: true }, { on: "Watch its upper", label: { tag: "leg", text: "Same height", hole: [10, 0, 0], by: [120, -60] } },
        { on: "The crank lifts", turn: { to: 450, over: 8 } },
      ] },
    { say: "So the upper end stays at the same height, like the end of a plank on the ground when you lift the other one. The bars on the right carry that motion down to the foot.", hold: 0.5,
      acts: [
        { label: { tag: "leg", text: "Same height", hole: [10, 0, 0], by: [120, -60] } }, { turn: { to: 360, over: 4 } },
        { on: "The bars on the right", focus: null }, { on: "The bars on the right", unlabel: true }, { on: "The bars on the right", look: { zoom: 1.0, az: -13 } }, { on: "The bars on the right", turn: { to: 450, over: 4 } },
      ] },
    { show: "robot:walker", say: "On the walker the legs take turns. One front foot and the back foot across from it swing forwards. The other two stand and carry it.", hold: 1.5,
      acts: [{ look: { zoom: 1.15, az: -15, el: -10, over: 0.1 } }, { program: 0 }] },
    { show: "mech:lambda", say: "Try it: turn the leg's motor slowly by hand. At which angles does the foot leave the ground, and land again? Is it down for more than half a turn?", hold: 1,
      acts: [{ look: { zoom: 0.9, over: 0.1 } }, { tryit: "Turn the leg's motor slowly by hand. At which angles does the foot leave the ground, and land again? Is it down for more than half a turn?" }] },
  ],
};
export default video;
