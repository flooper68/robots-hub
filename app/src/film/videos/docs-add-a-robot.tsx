import type { Video } from "../types";

const A = `export const gate = robot({
  id: "gate",
  name: "Level-crossing gate",
  build: b => {
    b.step("Frame on the hub", "The hub is …",
      ["Lay the hub flat, …"]);
    b.add("hub", [0, 2, 0]);
    for (const x of [-5, 5])
      for (const z of [-3, 3])
        b.pin([x, 4, z], "y");
    b.add("frame", [0, 4.5, 0], …);`;
const B = `    b.step("Motor", "The motor lies along …", […]);
    b.beam(7, [-3, 5.5, 3], …);
    b.add("motorM", [4, 7.5, 3.5],
      { args: { port: "A" } });`;
const C = `  components: [ … ],   // what the parts are for
  controls: [ … ],     // one slider for each motor
  programs: [ … ],     // Python, with a goal`;

const video: Video = {
  id: "docs-add-a-robot", kicker: "Docs", title: "Add a robot",
  scenes: [
    { show: "robot:gate", say: "This page is about adding a robot to the code of the workshop. A robot is one file. This one is a level-crossing gate.", hold: 0.5,
      acts: [{ look: { zoom: 0.72, hole: [0, 7, 0] } }, { turn: { port: "A", to: -80, over: 4 } }] },
    { say: "The file says where each part is. Nothing in it says how the robot moves. The app works that out, from the holes and pins that meet.", hold: 0.5,
      acts: [{ turn: { port: "A", to: 0, over: 4 } }] },
    { say: "Here is the first step. The name, a sentence about it, and what to do. Then the parts of that step: a hub, four pins and a frame.", hold: 0.6,
      acts: [{ step: 1 }, { look: { zoom: 0.8, over: 0.1 } }, { on: "The name", wait: -0.6, code: { file: "app/src/projects/gate.ts", text: A } }, { on: "The name", mark: [5, 6] }, { on: "a hub", mark: [7] }, { on: "four pins", mark: [8, 9, 10] }, { on: "and a frame", mark: [11] }] },
    { say: "The next step adds the motor. The three numbers are its place, counted in holes from the middle of the hub, on the table: four forward, seven and a half up, and three and a half to the right. One hole is eight millimetres.", hold: 0.5,
      acts: [{ step: 2 }, { code: { file: "app/src/projects/gate.ts", text: B } }, { on: "The next step", mark: [1] }, { on: "The three numbers", mark: [3] }] },
    { say: "It also names the port its cable goes into. The cable, and the step that plugs it in, are made for you.", hold: 0.5,
      acts: [{ mark: [4] }] },
    { say: "Go on like that until every part is in. Then describe what the parts are for, give each motor a slider, and write a program.", hold: 0.6,
      acts: [{ step: 8 }, { code: { file: "app/src/projects/gate.ts", text: C } }, { on: "Then describe", mark: [1] }, { on: "give each", mark: [2] }, { on: "and write", mark: [3] }] },
    { say: "Last, run the check named on this page. It builds the robot step by step, and says what doesn't fit, what would fall off, and which program misses its goal.", hold: 0.6,
      acts: [{ code: { file: "in app/", text: "bun scripts/verify.ts gate -v" } }, { on: "It builds", look: { zoom: 0.62, hole: [0, 9, 0] } }, { on: "It builds", wait: 0.4, program: 0 }, { on: "and which program", code: { file: "in app/", text: "bun scripts/verify.ts gate -v\n\n✓ nothing wrong found" } }] },
    { say: "Try it: in the gate's file, take out the two pins that hold the far beam of the arm. Then run the check, and read what it says.", hold: 1.4,
      acts: [{ code: null }, { look: { zoom: 0.72, hole: [4, 3, 0] } }, { tryit: <>In <code>gate.ts</code>, take out the line <code>{"for (const x of [9, 11]) b.pin(…)"}</code>. What does the check say?</> }] },
  ],
};
export default video;
