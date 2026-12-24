import type { Video } from "../types";

const video: Video = {
  id: "docs-course", kicker: "Docs", title: "The course",
  scenes: [
    { show: "app", say: "The course puts the robots and mechanisms in the order to learn them. It has fourteen units. They start with pins and end with a robot arm.", hold: 0.5,
      acts: [{ go: "#/course" }, { on: "They start with", point: "text=Holding things together" }, { on: "and end with", wheel: { sel: "section.pane", by: 900 } }] },
    { say: "Here is a lesson about gears. The one idea is written at the top. The video shows it and says why it is so.", hold: 0.6,
      acts: [{ go: "#/course/ratio" }, { on: "The one idea", point: ".coursepage .lead" }, { on: "The video shows", point: ".lessonvideo" }] },
    { say: "Below are the lesson's mechanisms, and sometimes a robot that uses the idea. Open the first one.", hold: 0.5,
      acts: [{ wheel: { sel: "section.pane:last-child", by: 520 } }, { on: "Open the first", click: "text=Gear train" }] },
    { say: "Before you touch the slider, guess what will happen. How far will the big gear go when the motor turns once? Then move it, and read the numbers. The motor has turned once. The big gear has gone a hundred and twenty degrees, a third of a turn.", hold: 2,
      acts: [{ on: "How far will", point: "input[type=range]" }, { on: "Then move it", drag: { sel: "input[type=range]", to: 0.6667, over: 1.5 } }, { on: "The motor has", wait: 0.4, see: "text=360°" }, { on: "The motor has", wait: 0.5, zoom: ".readgrid" }] },
    { say: "Guessing first matters. If you were right, go on. If you were wrong, you have found what to look at again.", hold: 0.4,
      acts: [{ zoom: null }] },
    { say: "The idea of a lesson only needs the ideas before it. You can also start anywhere, and go back when something is new to you.", hold: 0.6,
      acts: [{ go: "#/course/arm" }] },
    { say: "Try it: open the first lesson, about one pin or two. Guess first: how many pins stop a beam from swinging? Tick the box at the bottom when you have done it.", hold: 1.4,
      acts: [{ go: "#/course/pins" }, { on: "Tick the box", wheel: { sel: "section.pane:last-child", by: 900 } }, { on: "Tick the box", wait: 0.4, click: ".donebox" }] },
  ],
};
export default video;
