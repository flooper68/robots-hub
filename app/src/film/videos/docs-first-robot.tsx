import type { Video } from "../types";

const video: Video = {
  id: "docs-first-robot", kicker: "Docs", title: "Build your first robot",
  scenes: [
    { show: "robot:windmill", say: "The windmill is a good first robot. It has twenty-one parts, one motor and no sensor. You can build it on the screen, and on the table too if you have the kit.",
      acts: [{ turn: { port: "B", to: 900, over: 11, steady: true } }] },
    { show: "app", say: "First, check the parts. The list says how many you need of each. Untick what you don't have, and it shows which steps wait for it.", hold: 0.8,
      acts: [{ go: "#/robot/windmill" }, { on: "The list says", wait: -1.2, click: "text=Parts list" }, { on: "Untick what", click: "[aria-label^=\"Have Gear 36\"]" }, { on: "and it shows", point: "text=Steps waiting for a part" }] },
    { say: "Then start building. The parts for this step show faintly, where they go.", hold: 0.6,
      acts: [{ go: "#/play/1" }] },
    { say: "Apply step puts them in. Next step goes on.", hold: 1.5,
      acts: [{ click: "text=Apply step" }, { on: "Next step", click: "text=Next step" }] },
    { say: "In step two, a tall beam stands on two pins. On one pin it would swing. Two pins hold it still.", hold: 1.4,
      acts: [{ on: "a tall beam", wait: -0.4, click: "text=Apply step" }] },
    { show: "robot:windmill", say: "Then come the motor and two gears. The big gear has thirty-six teeth and the small one twelve. So one turn of the big gear takes the small one round three times.", hold: 1,
      acts: [{ step: 5 }, { look: { tag: "WM-04", zoom: 2, over: 0.1 } }, { on: "The big gear has", label: { tag: "WM-04", text: "36 teeth", by: [230, 120] } }, { on: "and the small one", label: { tag: "WM-05", text: "12 teeth", by: [200, -60] } }, { on: "So one turn", turn: { port: "B", to: 360, over: 6, steady: true } }] },
    { say: "The sails sit on the axle of the small gear, so they turn three times as fast as the motor.", hold: 0.8,
      acts: [{ step: 7 }, { look: { zoom: 0.95, over: 0.1 } }, { turn: { port: "B", to: 540, over: 6.5, steady: true } }] },
    { show: "app", say: "Now make it spin. Open its program, and press Run. The motor turns for three seconds.", hold: 2.4,
      acts: [{ go: "#/code/W01" }, { on: "press Run", click: "text=Run" }] },
    { say: "Click an orange number to change it. This one is the speed, called velocity here, in degrees a second.", hold: 0.5, acts: [{ wait: 0.6, click: "text=300" }, { on: "This one is", zoom: ".bottompanel" }] },
    { say: "Try it: set the speed to a hundred and twenty. In three seconds that makes nearly three hundred and sixty degrees, one turn of the motor. How many times do the sails go round? Work it out first, then run it and count.", hold: 1,
      acts: [{ drag: { sel: "input[type=range]", to: 0.074, over: 1.6 } }, { on: "How many times", zoom: null }] },
  ],
};
export default video;
