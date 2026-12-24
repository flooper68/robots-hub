import type { Look, Video } from "../types";

const near = (x: number, y: number, zoom: number): Look => ({ tag: "frame", hole: [x, y, 0], zoom, az: -9, el: -5 });

const video: Video = {
  id: "grashof", kicker: "Lesson 8.1", title: "Which bar goes round",
  scenes: [
    { show: "mech:fourbar", say: "Four bars, joined in a loop. One goes round, and one only swings. Their lengths decide which.",
      acts: [{ look: { hole: [0, 2, 0], zoom: 1.35 } }, { turn: { to: 450, over: 8, steady: true } }] },
    { say: "Count the steps from pin to pin, hole to hole. The crank is two, the link is six and the rocker is four. The fourth bar is the black beam, six from the axle to the rocker's pin.", hold: 0.6,
      acts: [
        { look: near(4, 0.8, 1.7) },
        { on: "The crank is", label: { tag: "crankArm", hole: [1, 0, 0.5], text: "Crank 2", by: [-170, 20] } },
        { on: "the link is", label: { tag: "link", hole: [3, 0, 0.5], text: "Link 6", by: [-120, -150] } },
        { on: "the rocker is", unlabel: true },
        { on: "the rocker is", label: { tag: "rocker", hole: [2, 0, 0.5], text: "Rocker 4", by: [150, -30] } },
        { on: "The fourth bar", label: { tag: "frame", hole: [6, 0, 0.5], text: "Frame 6", by: [60, 130] } },
      ] },
    { say: "Why can the crank go round? On the far side, its pin is two plus six, so eight steps from the rocker's lower pin. Link and rocker together reach ten. That is enough.", hold: 1,
      acts: [
        { turn: { to: 540, over: 3 } },
        { on: "its pin is", label: [{ tag: "link", hole: [0, 0, 0.5], text: "From here…", by: [-60, -130] }, { tag: "rocker", hole: [0, 0, 0.5], text: "…to here: 8", by: [80, 110] }] },
        { on: "Link and rocker", big: <>Needed: 2 + 6 = 8.  Link and rocker: 6 + 4 = 10.</> },
        { on: "That is enough", unlabel: true }, { on: "That is enough", turn: { to: 720, over: 2.6 } },
      ] },
    { show: "mech:drocker", say: "Now the sides are four, the link six and the frame eight. On the far side, the left pin would be twelve steps away. Link and right side reach only ten.", hold: 0.4,
      acts: [
        { look: { ...near(7, 1, 1.5), over: 0.1 } },
        { on: "the sides are", label: [{ tag: "leftArm", hole: [2, 0, 0.5], text: "Side 4", by: [-150, -20] }, { tag: "right", hole: [2, 0, 0.5], text: "Side 4", by: [150, -20] }] },
        { on: "the link six", wait: 0.4, unlabel: true },
        { on: "the link six", wait: 0.4, label: [{ tag: "link", hole: [3, 0, 0.5], text: "Link 6", by: [90, -75] }, { tag: "frame", hole: [7, 0, 0.5], text: "Frame 8", by: [30, 120] }] },
        { on: "On the far side", big: <>Needed: 4 + 8 = 12.  Link and right side: 6 + 4 = 10.</> },
      ] },
    { say: "When the left side leans out, the link and the right side pull straight, and it has to stop.", hold: 0.4,
      acts: [{ turn: { to: -30, over: 3.4 } }, { on: "the link and", label: { tag: "link", hole: [6, 0, 0.5], text: "Nearly one straight line", by: [70, -120] } }] },
    { say: "That gives a rule. Add the shortest and the longest bar. If that isn't more than the other two together, the shortest bar can go right round.", hold: 1.2,
      acts: [{ turn: { to: 0, over: 3 } }, { on: "Add the shortest", big: <>shortest + longest ≤ the other two <small>≤ means: not more than</small></> }] },
    { show: "mech:dcrank", say: "Here the shortest bar is the frame, the gap of two steps between these points. The frame can't turn, so both side bars go round it.", hold: 0.6,
      acts: [
        { look: { ...near(7, 0, 1.6), over: 0.1 } }, { focus: ["c1Arm", "link", "c2"] }, { turn: { to: 720, over: 11, steady: true } },
        { on: "Here the shortest", label: [{ tag: "c1Arm", hole: [0, 0, 0.5], text: "From here…", by: [-230, 60] }, { tag: "c2", hole: [0, 0, 0.5], text: "…to here: 2", by: [230, 60] }] },
        { on: "The frame can't", unlabel: true }, { on: "The frame can't", big: <>2 + 4 = 6, not more than 4 + 4 = 8</> },
      ] },
    { show: "mech:pcrank", say: "Try it: open the model Parallel cranks. Its bars are three, six, three and six. What does the rule say, and is it right?", hold: 0.8,
      acts: [{ look: { hole: [0, 1, 0], zoom: 1.15, over: 0.1 } }, { tryit: <>Open “Parallel cranks”. Its bars are 3, 6, 3 and 6. What does the rule say? Turn motor A and see.<small style={{ display: "block", fontSize: 21 }}>With the parts: move the four-bar’s link one hole down the rocker, so it is 3. Does the crank still go round?</small></> }] },
  ],
};
export default video;
