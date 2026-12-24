import type { Video } from "../types";

const video: Video = {
  id: "demo", kicker: "Robots Hub", title: "A short tour",
  scenes: [
    { show: "robot:forklift", say: "This is a workshop for building robots, in the browser. It uses the parts of one robotics kit. You don't need the kit to try it.", hold: 0.5,
      acts: [{ look: { zoom: 1 } }, { turn: { port: "C", to: -330, over: 5 } }] },
    { show: "app", say: "Pick a robot, such as the windmill, and build it one part at a time. Each step shows its parts faintly, where they go. If you do have the kit, the same steps build the real one.", hold: 0.6,
      acts: [{ go: "#/build" }, { wait: 1, click: "text=Windmill" }, { on: "Each step shows", go: "#/play/2" }, { on: "where they go", wait: 0.8, click: "text=Apply step" }, { on: "the same steps", click: "text=Next step" }] },
    { say: "Then program it in Python. Press Run, and the simulated hub, the small computer on the robot, turns the motors and reads the sensors. This one drives up to the box, and stops before it touches it.", hold: 1.4,
      acts: [{ go: "#/code/R01" }, { on: "Press Run", click: "text=Run" }] },
    { show: "mech:scissor", say: "Smaller models show one idea each. There are fifty of them. This one lifts a table. You can move them, and read the numbers as they change.", hold: 0.8,
      acts: [{ look: { zoom: 0.84, hole: [0, 3, 0] } }, { readouts: true }, { wait: 1.5, program: 0 }] },
    { show: "app", say: "A course puts everything in order, from one pin to a robot arm. It has thirty-seven short lessons, each with a video like this one.", hold: 0.6,
      acts: [{ go: "#/course/ratio" }, { on: "It has thirty-seven", point: ".lessonvideo" }] },
    { say: "You can also put together robots of your own, or start from a copy of one of these. They are saved in your browser, and you can keep them in a file.", hold: 0.6,
      acts: [{ go: "#/build" }, { wait: 0.2, click: "text=New plan" }, { wait: 1.4, click: "dialog .startcard:nth-of-type(5)" }, { wait: 2.8, click: "dialog .btn.primary" }] },
    { show: "robot:windmill", say: "The simulator leaves things out. Beams don't bend, and gears never skip a tooth. So a robot that works here may still need changes on the table. Finding out why is part of it.", hold: 0.5,
      acts: [{ look: { zoom: 0.95 } }, { turn: { port: "B", to: 720, over: 12, steady: true } }] },
    { say: "Try it: open the windmill, and press Start building. How many pins hold the tower to the hub?", hold: 1.4, acts: [{ look: { zoom: 0.9 } }, { tryit: "Open the windmill, and press Start building. How many pins hold the tower to the hub?" }, { turn: { port: "B", to: 1080, over: 7, steady: true } }] },
  ],
};
export default video;
