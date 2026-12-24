import type { Video } from "../types";
import { Row, Title } from "../cards";

const video: Video = {
  id: "docs-limits", kicker: "Docs", title: "What the simulator does not tell you",
  scenes: [
    { show: "robot:forklift", say: "This forklift worked on the screen before it worked on the table. The real one failed twice. Here is what went wrong.", hold: 0.4,
      acts: [{ look: { zoom: 1 } }, { turn: { port: "C", to: -330, over: 5 } }] },
    { say: "First, the carriage. That is the part that carries the forks. It only leaned against two upright beams. On the screen nothing could push it off. On the table it came away.", hold: 0.6,
      acts: [{ turn: { port: "C", to: 0, over: 0.04 } }, { focus: ["RH-10", "RH-11", "RH-07"] }, { look: { tag: "RH-10", zoom: 1.45, az: 105, el: 14, over: 0.1 } }, { on: "the carriage", label: { tag: "beam@14#0", hole: [9, 0, 0.5], text: "Carriage", by: [230, -60] } }, { on: "It only leaned", label: { tag: "beam@11#1", hole: [11, 0, 0.5], text: "Upright beam", by: [-230, 20] } }] },
    { say: "Then the lifting gear skipped teeth. It pushes a toothed bar, the rack, and under the load the rack moved away from it. In the simulator their teeth always meet, so it could never show that.", hold: 0.6,
      acts: [{ focus: ["gear@13", "rack@15"] }, { look: { tag: "gear@13", zoom: 2.7, az: -14, el: 10, over: 0.1 } }, { on: "Then the lifting", label: { tag: "gear@13", text: "Lifting gear", by: [-230, -110] } }, { on: "a toothed bar", label: { tag: "rack@15", hole: [0, -3, 0], text: "Rack", by: [230, 60] } }] },
    { say: "Both were repaired by building. In step fourteen, a guide hooks round each upright beam. In step fifteen, a small ring, a bush, presses on the back of the rack and keeps it in the gear.", hold: 0.6,
      acts: [{ focus: ["RH-07", "beam@14", "tbeam@14"] }, { look: { tag: "RH-10", zoom: 2.1, az: -50, el: 14, over: 0.1 } }, { on: "a guide hooks", label: { tag: "beam@14#5", hole: [0, 0, -0.5], text: "Guide: reaches round the beam", by: [260, 40] } }, { on: "In step fifteen", unlabel: true }, { on: "In step fifteen", focus: ["RH-13", "RH-09", "RH-10"] }, { on: "In step fifteen", look: { tag: "RH-13", zoom: 2.4, az: 105, el: 14, over: 1.2 } }, { on: "a small ring", label: { tag: "RH-13", text: "Bush on the back of the rack", hole: [2, -1.6, 0], by: [250, -60] } }] },
    { show: "card", say: "The simulator leaves out other things too. Beams don't bend. Pins don't pull out. Sensors have no noise, and cables never catch.", hold: 0.8,
      card: r => <><Title>Not in the simulator</Title><Row at={r} items={[{ t: "Bending", d: "A real beam gives a little" }, { t: "Pins pulling out", d: "Under load they can" }, { t: "Sensor noise", d: "Real readings jump about" }, { t: "Cables", d: "They pull and catch" }]} /></>,
      acts: [{ reveal: 0 }, { on: "Beams don't", reveal: 1 }, { on: "Pins don't", reveal: 2 }, { on: "Sensors have", reveal: 3 }, { on: "and cables", reveal: 4 }] },
    { say: "It is good for other questions. Does the robot drive forwards or back? How far? Does the program stop when it should? Does it name the right motor?", hold: 0.6, show: "robot:rover",
      acts: [{ look: { zoom: 0.72, hole: [9, 0, 0] } }, { on: "How far", program: 0 }] },
    { say: "Try it: in the rover's first program, change a hundred and twenty to fifty. What does the rover do at the box? And what would a real one do?", hold: 1.4,
      acts: [{ reset: true }, { look: { zoom: 0.72, hole: [9, 0, 0] } }, { tryit: <>In “Stop at the box”, change <code>120</code> to <code>50</code>. What does the rover do? What would a real one do? <small>Press Stop when you have seen enough.</small></> }] },
  ],
};
export default video;
