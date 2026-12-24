import type { Act, Video } from "../types";

/** Moves the drawing from 0 to 1, starting at these words. */
const sweep = (on: string, over: number): Act[] => Array.from({ length: Math.round(over * 30) + 1 }, (_, i, a = Math.round(over * 30)) => ({ on, wait: (i / a) * over, reveal: i / a }));

/** A ruler seen from above, held at its left end; its middle moves one step up (x = 1). */
const Ruler = ({ x }: { x: number }) => {
  const k = x * x * (3 - 2 * x), X = [220, 604, 988], Y = 400, STEP = 130;
  const names = [["Held still", "Left side: 0"], ["One step", "Cage: 1"], ["Two steps", "Right side: 2"]];
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540" fontFamily="inherit">
      {[0, 1, 2].map(i => <line key={i} x1="120" x2="1088" y1={Y - i * STEP} y2={Y - i * STEP} stroke="#18191b" strokeOpacity=".25" strokeWidth="2" strokeDasharray="6 8" />)}
      <line x1={X[0]} y1={Y} x2={X[2]} y2={Y - 2 * STEP * k} stroke="#f2c94c" strokeWidth="44" strokeLinecap="round" />
      {X.map((cx, i) => <g key={i}>
        <circle cx={cx} cy={Y - i * STEP * k} r="13" fill={i ? "#fff" : "#18191b"} stroke="#18191b" strokeWidth="5" />
        <text x={cx} y={Y + 62} textAnchor="middle" fontSize="28" fontWeight="700" fill="#18191b" opacity={i ? k : 1}>{names[i][0]}</text>
        <text x={cx} y={Y + 100} textAnchor="middle" fontSize="25" fontWeight="500" fill="#4a4d53" opacity={i ? k : 1}>{names[i][1]}</text>
      </g>)}
    </svg>
  );
};

const INSIDE = ["left", "leftAxle", "leftPtr", "leftPtrLock", "right", "rightAxle", "rightPtr", "rightPtrLock", "planet", "planetAxle", "mark"];
const SIDES = ["Cage", "Left side", "Right side"];

const video: Video = {
  id: "differential", kicker: "Lesson 5.3", title: "The differential",
  scenes: [
    { show: "mech:differential", say: "In a bend, a car's outer wheels have further to go than the inner ones. So the engine has to turn two wheels at different speeds. A differential does that.",
      acts: [{ look: { zoom: 1.2, over: 0.1 } }, { turn: { port: "A", to: 1200, over: 7 }, wait: 1.6 }, { turn: { port: "B", to: 360, over: 7 }, wait: 1.6 }] },
    { say: "Two gears face each other, one for each wheel. A small gear sits between them, in the teeth of both. The frame around them is called the cage.", hold: 0.6,
      acts: [
        { turn: { port: "A", to: 0, over: 0.04 } }, { turn: { port: "B", to: 0, over: 0.04 } }, { look: { tag: "motorB", hole: [0, 0, 6.5], zoom: 2.5 } }, { focus: INSIDE },
        { on: "Two gears face", label: [{ tag: "left", hole: [-0.3, 1.15, 0], text: "Left", by: [-170, 120] }, { tag: "right", hole: [-0.3, 1.15, 0], text: "Right", by: [170, 120] }] },
        { on: "A small gear", unlabel: true }, { on: "A small gear", label: { tag: "planet", text: "Small gear", by: [-200, -90] } },
        { on: "The frame around", unlabel: true }, { on: "The frame around", focus: [...INSIDE, "cage"] }, { on: "The frame around", label: { tag: "cage", hole: [3, -2, 0], text: "Cage", by: [130, 90] } },
      ] },
    { say: "The engine turns the cage, and the cage carries the small gear round. The small gear pushes both sides along. On a straight road it all turns like one piece.", hold: 1,
      acts: [
        { look: { zoom: 1.35 } }, { focus: [...INSIDE, "cage", "motor", "in", "ring"] }, { on: "The engine turns", label: { tag: "motor", hole: [1.6, 0, -2], text: "Motor A is the engine", by: [120, 150] } },
        { on: "The small gear pushes", unlabel: true }, { on: "The small gear pushes", focus: INSIDE }, { on: "The small gear pushes", look: { tag: "motorB", hole: [0, 0, 6.5], zoom: 1.7 } }, { on: "The small gear pushes", readouts: SIDES },
        { on: "The small gear pushes", turn: { port: "A", to: 1200, over: 8 } }, { on: "The small gear pushes", turn: { port: "B", to: 720, over: 8 } },
      ] },
    { say: "Now hold the left side still. The small gear has to roll along it, and that pushes the right side ahead.", hold: 2.1,
      acts: [
        { turn: { port: "A", to: 0, over: 0.04 } }, { turn: { port: "B", to: 0, over: 0.04 } }, { label: { tag: "leftPtr", hole: [2, 0, 0], text: "Held still", by: [-110, -60] } },
        { on: "The small gear has", turn: { port: "A", to: 600, over: 7 } },
      ] },
    { say: "The cage went round once, but the right side twice.", hold: 0.6 },
    { show: "card", say: "The small gear works like a ruler. Hold one end still, and move its middle by one step. The other end moves by two.", hold: 1.2, card: k => <Ruler x={k} />, acts: [{ reveal: 0 }, ...sweep("and move its", 2.2)] },
    { show: "mech:differential", say: "So the cage is always halfway between the two sides. In a bend, the inner wheel slows down, and the outer one speeds up by the same amount.", hold: 3.6,
      acts: [{ readouts: SIDES }, { turn: { port: "A", to: 0, over: 0.04 } }, { big: <>The cage is halfway between the two sides <small>cage = (left + right) ÷ 2</small></> }, { on: "In a bend", turn: { port: "A", to: 600, over: 7 } }, { on: "In a bend", turn: { port: "B", to: 270, over: 7 } }, { on: "In a bend", wait: 7, big: <>270° ← 360° → 450° <small>left 90° less than the cage, right 90° more</small></> }] },
    { say: "Try it: leave motor A at zero, so the cage stands still. Turn motor B, on the left side, once round. What does the right side do?", hold: 0.5,
      acts: [
        { turn: { port: "A", to: 0, over: 0.04 } }, { turn: { port: "B", to: 0, over: 0.04 } }, { focus: null }, { look: { zoom: 1.12 } }, { tryit: "Leave motor A, the cage, at 0°. Turn motor B, the left side, to 360°. What does the right side do?" },
        { on: "leave motor A", label: { tag: "motor", hole: [1.6, 0, -2], text: "Motor A: cage", by: [130, 60] } }, { on: "Turn motor B", label: { tag: "motorB", text: "Motor B: left side", by: [-120, -90] } },
      ] },
  ],
};
export default video;
