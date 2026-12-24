import type { Video } from "../types";
import { Row, Title } from "../cards";

const video: Video = {
  id: "docs-simulation", kicker: "Docs", title: "How the simulation works",
  scenes: [
    { show: "robot:windmill", say: "Nobody animated this windmill. The app works out how it moves, from which holes the pins and axles go through.", hold: 0.5,
      acts: [{ turn: { port: "B", to: 600, over: 8, steady: true } }] },
    { say: "Here is its motor, on the tower. The blue disc on its front is the rotor, the part that turns. The hole in it has the shape of a cross. An axle of the same shape goes in, and a gear goes on it. They can only turn together.", hold: 0.5,
      acts: [{ step: 3 }, { look: { tag: "WM-03", zoom: 2.2, az: 28, over: 0.1 } }, { focus: ["WM-03"] }, { on: "The blue disc", label: { tag: "motorL@3", text: "Rotor: the part that turns", hole: [0.9, -0.9, 0], by: [230, 110] } }, { on: "An axle of", unlabel: true }, { on: "An axle of", step: 4 }, { on: "An axle of", focus: ["WM-03", "axle@4"] }, { on: "and a gear", focus: null }, { on: "and a gear", unlabel: true }, { on: "An axle of", wait: 0.2, label: { tag: "axle@4", hole: [0, 0, 1.9], text: "Axle, shaped like a cross", by: [230, 120] } }, { on: "They can only", turn: { port: "B", to: 120, over: 3 } }] },
    { say: "A small gear goes three holes further up. At that distance the teeth of both meet, so one drives the other. And its axle goes through a round hole, so it is free to turn.", hold: 0.5,
      acts: [{ step: 5 }, { look: { tag: "WM-04", zoom: 2, over: 0.1 } }, { on: "A small gear", label: { tag: "WM-05", text: "12 teeth", by: [200, -60] } }, { on: "so one drives", turn: { port: "B", to: 360, over: 6, steady: true } }, { on: "And its axle", unlabel: true }, { on: "And its axle", look: { tag: "WM-05", zoom: 2.2, az: 150, over: 1.4 } }, { on: "a round hole", label: { tag: "WM-05", text: "Round hole: the axle turns freely", by: [220, -90] } }] },
    { show: "card", say: "These are the rules. A pin joins two parts. One pin in a round hole is a hinge. Two pins hold the parts still. An axle in a cross hole turns together with the part. An axle in a round hole turns freely. Teeth that meet drive each other. Then the motors turn, and the rest follows.", hold: 0.6,
      card: r => <><Title>What meets, and what it does</Title><Row at={r} items={[{ t: "Pin, round hole", d: "One is a hinge. Two hold still" }, { t: "Axle, cross hole", d: "They turn together" }, { t: "Axle, round hole", d: "It turns freely" }, { t: "Teeth and teeth", d: "One drives the other" }]} /></>,
      acts: [{ reveal: 0 }, { on: "One pin in", reveal: 1 }, { on: "An axle in a cross", reveal: 2 }, { on: "An axle in a round", reveal: 3 }, { on: "Teeth that meet", reveal: 4 }] },
    { show: "mech:catapult", say: "Some things need more than that. A ball that flies has weight, and it bumps into things. For those models the app uses a physics engine, a program that also works out how things fall and what they bump into.", hold: 1.6,
      acts: [{ look: { zoom: 0.6, hole: [-7, 5, 0], still: true, over: 0.8 } }, { on: "A ball that flies", program: 0 }] },
    { show: "robot:windmill", say: "In both kinds of model, gears never skip a tooth, though real ones can. So take the numbers as a plan. To be sure, build it with real parts and try it.", hold: 0.5,
      acts: [{ look: { zoom: 0.95 } }, { turn: { port: "B", to: 360, over: 8, steady: true } }] },
    { say: "Try it: open the model check, from the link on this page, and find the windmill. It lists each joint the app has found, a place where something can move. The windmill has two. One is the motor. What turns at the other?", hold: 1.2,
      acts: [{ look: { zoom: 0.9 } }, { tryit: "Open the model check and find the windmill. One joint is the motor. What turns at the other?" }] },
  ],
};
export default video;
