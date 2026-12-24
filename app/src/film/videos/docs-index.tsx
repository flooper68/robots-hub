import type { Video } from "../types";

const video: Video = {
  id: "docs-index", kicker: "Docs", title: "What is in the workshop",
  scenes: [
    { show: "robot:forklift", say: "Robots Hub is a workshop for one robotics kit, in the browser. You pick a robot, build it one part at a time, and then program it in Python.", hold: 0.4,
      acts: [{ look: { zoom: 1 } }, { turn: { port: "C", to: -330, over: 5 } }] },
    { show: "app", say: "There are ten robots, from a windmill with one motor to a robot arm with four. Each has build steps, a parts list and programs to start from.", hold: 0.6,
      acts: [{ go: "#/build" }, { on: "to a robot arm", wheel: { sel: ".content .pane", by: 2400 } }, { on: "Each has", go: "#/robot/windmill" }, { on: "a parts list", point: "text=Parts list" }] },
    { show: "mech:scissor", say: "There are fifty mechanisms too. A mechanism is a small machine with one idea. This one lifts a table by closing a pair of scissors.", hold: 0.8,
      acts: [{ look: { zoom: 0.84, hole: [0, 3, 0] } }, { on: "This one lifts", program: 0 }] },
    { show: "app", say: "The course puts all of them in an order to learn from. It has thirty-seven short lessons, each with a video like this one.", hold: 0.6,
      acts: [{ go: "#/course" }, { on: "It has thirty-seven", click: "text=Levers" }] },
    { show: "robot:windmill", say: "You don't need the kit to use any of this. If you have it, the same steps build the real robot, and the same program can be copied to its hub, the small computer on the robot.", hold: 0.4,
      acts: [{ turn: { port: "B", to: 720, over: 9, steady: true } }] },
    { show: "robot:forklift", say: "One warning. A robot that works on the screen can still fail on the table. On the first forklift, the teeth of the lifting gear slipped past the bar they push. One of these pages says what the simulator leaves out.", hold: 0.4,
      acts: [{ focus: ["gear@13", "rack@15"] }, { look: { tag: "gear@13", zoom: 2.7, az: -14, el: 10 } }, { on: "the teeth of", label: { tag: "gear@13", text: "Lifting gear", by: [-230, -110] } }, { on: "past the bar", label: { tag: "rack@15", hole: [0, -3, 0], text: "The bar it pushes", by: [230, 60] } }] },
    { show: "robot:windmill", say: "Try it: build the windmill. It has the fewest parts, and takes about twenty minutes. How many pins hold its tower to the hub?", hold: 1.4,
      acts: [{ focus: null }, { look: { zoom: 0.9 } }, { turn: { port: "B", to: 360, over: 7, steady: true } }, { tryit: "Open the windmill, and press Start building. How many pins hold its tower to the hub?" }] },
  ],
};
export default video;
