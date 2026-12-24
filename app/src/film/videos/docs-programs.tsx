import type { Video } from "../types";

const video: Video = {
  id: "docs-programs", kicker: "Docs", title: "Write and run a program",
  scenes: [
    { show: "app", say: "A program tells a robot's motors what to do, and when. This one drives the rover up to a box and stops in front of it.", hold: 0.4,
      acts: [{ go: "#/code/R01" }] },
    { say: "Press Run. The rover drives. The console below says what the hub, the robot's small computer, was told to do, with the time.", hold: 1.8,
      acts: [{ click: "text=Run" }, { on: "The console below", point: "text=Console" }] },
    { say: "Now the lines. Pair says which two motors are the wheels. Move starts them both, and the program goes on at once, while the wheels turn.", hold: 0.5,
      acts: [{ zoom: ".monaco-editor" }, { on: "Pair says", point: "text=motor_pair.pair(" }, { on: "Move starts", point: "text=motor_pair.move(" }] },
    { say: "Then comes a loop. It measures the distance again and again. When the box is closer than a hundred and twenty millimetres, break ends the loop. Then the motors stop.", hold: 0.5,
      acts: [{ point: "text=while" }, { on: "It measures", point: "text=d = distance_sensor" }, { on: "When the box", point: "text=120" }, { on: "break ends", point: "text=break" }, { on: "Then the motors", point: "text=motor_pair.stop(" }] },
    { say: "The word await makes the program pause for a moment. In that time the robot moves, and the sensor measures. A loop without a pause would freeze the page.", hold: 0.5,
      acts: [{ point: "text=await" }] },
    { say: "Orange numbers can be tuned. Click one, move its slider, and the panel says what the number means.", hold: 2.6,
      acts: [{ zoom: null }, { on: "Click one", wait: -0.6, click: "text=120" }, { on: "move its slider", drag: { sel: "input[type=range]", to: 0.05, over: 1 } }, { on: "and the panel", wait: 1.1, zoom: ".bottompanel" }, { on: "what the number", wait: 2.3, click: "text=Reset to 120" }] },
    { say: "If a motor doesn't move, look at Hub ports. It shows which motor or sensor is on each port, a socket on the hub. The program has to name the same ports.", hold: 0.4, acts: [{ zoom: null }, { on: "look at", click: "text=Hub ports" }, { on: "It shows", zoom: ".outpanel" }] },
    { say: "Try it: make the rover stop about twenty centimetres from the box. That is two hundred millimetres. Then run it. The console says how close it came.", hold: 1.4,
      acts: [{ zoom: null }, { point: ".mo-tunable-on" }, { on: "The console says", click: "text=Console" }] },
  ],
};
export default video;
