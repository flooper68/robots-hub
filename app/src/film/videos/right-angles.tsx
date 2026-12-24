import type { Act, Video } from "../types";

/** Moves the drawing from 0 to 1, starting at these words. */
const sweep = (on: string, over: number): Act[] => Array.from({ length: Math.round(over * 30) + 1 }, (_, i, a = Math.round(over * 30)) => ({ on, wait: (i / a) * over, reveal: i / a }));

/** Both gears seen from above, with their sloping edges. The big one slides in until the slopes meet (k = 1). */
const Slopes = ({ k: raw }: { k: number }) => {
  const k = raw * raw * (3 - 2 * raw), away = 1.15 * (1 - k), S = 232, met = Math.max(0, (k - 0.85) / 0.15);
  const x = (v: number) => 320 + (v - 2) * S, y = (v: number) => 14 + (v - 0.4) * S, at = (p: number[][], dx = 0) => p.map(([a, b]) => `${x(a + dx)},${y(b)}`).join(" ");
  const ink = "#18191b", text = { fontSize: 28, fontWeight: 700, fill: ink } as const;
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540" fontFamily="inherit">
      <text x="10" y="38" fontSize="25" fontWeight="500" fill="#4a4d53">Seen from above</text>
      <rect x={x(1.86)} y={y(0.45)} width={0.28 * S} height={2.4 * S} fill="#9aa0a8" />
      <rect x={x(3.4 + away)} y={y(1.86)} width={1300} height={0.28 * S} fill="#9aa0a8" />
      <polygon points={at([[2.75, 1], [2.25, 1.5], [1.75, 1.5], [1.25, 1], [1.75, 0.5], [2.25, 0.5]])} fill="#4a4d53" stroke={ink} strokeWidth="4" strokeLinejoin="round" />
      <polygon points={at([[3, 0.75], [2.5, 1.25], [2.5, 2.75], [3, 3.25], [3.5, 2.75], [3.5, 1.25]], away)} fill="#e6cf9c" stroke={ink} strokeWidth="4" strokeLinejoin="round" />
      <polyline points={at([[2.25, 1.5], [2.75, 1]])} stroke="#f2c94c" strokeWidth="12" strokeLinecap="round" />
      <polyline points={at([[2.5, 1.25], [3, 0.75]], away)} stroke="#e08a00" strokeWidth="12" strokeLinecap="round" />
      <g opacity={1 - Math.min(1, k * 4)}>
        <line x1={x(2.25)} y1={y(1.5)} x2={x(2.95)} y2={y(1.5)} stroke={ink} strokeWidth="3" strokeDasharray="7 7" />
        <path d={`M ${x(2.55)} ${y(1.5)} A ${0.3 * S} ${0.3 * S} 0 0 0 ${x(2.25 + 0.3 * Math.SQRT1_2)} ${y(1.5 - 0.3 * Math.SQRT1_2)}`} fill="none" stroke={ink} strokeWidth="4" />
        <text x={x(2.6)} y={y(1.42)} {...text}>45°</text>
        <line x1={x(2.5 + away)} y1={y(1.25)} x2={x(2.5 + away)} y2={y(0.55)} stroke={ink} strokeWidth="3" strokeDasharray="7 7" />
        <path d={`M ${x(2.5 + away)} ${y(0.95)} A ${0.3 * S} ${0.3 * S} 0 0 1 ${x(2.5 + away + 0.3 * Math.SQRT1_2)} ${y(1.25 - 0.3 * Math.SQRT1_2)}`} fill="none" stroke={ink} strokeWidth="4" />
        <text x={x(2.54 + away)} y={y(0.82)} {...text}>45°</text>
      </g>
      <g opacity={met}>
        <line x1={x(2)} y1={y(2)} x2={x(2.5)} y2={y(2)} stroke={ink} strokeWidth="4" strokeDasharray="8 7" />
        <line x1={x(2)} y1={y(2)} x2={x(2)} y2={y(2.8)} stroke={ink} strokeWidth="4" strokeDasharray="8 7" />
        <polyline points={at([[2.2, 2], [2.2, 2.2], [2, 2.2]])} fill="none" stroke={ink} strokeWidth="4" />
        <text x={x(2.24)} y={y(2.3)} {...text}>90°</text>
        <text x="790" y="96" {...text} fontSize={40}>45° + 45° = 90°</text>
      </g>
      <text x={x(1.8)} y={y(2.5)} textAnchor="end" {...text}>Motor's axle</text>
      <text x={x(3.75 + away)} y={y(1.78)} {...text}>Output axle</text>
    </svg>
  );
};

/** Counts the motor's turns, and the output's, as they are made. */
const count = (on: string, over: number): Act[] => [0, 1, 2, 3, 4, 5].map(n => ({ on, wait: (n / 5) * over, big: <>Motor: {n} {n === 1 ? "turn" : "turns"} → output: {+(n * 0.6).toFixed(1)} <small>5 × 12 teeth = 3 × 20 teeth</small></> }));
const GEARS = ["in", "inAxle", "inPtr", "out", "outAxle", "outPtr"], DRILL = ["handle", "in", "out", "bitAxle", "bit"];

const video: Video = {
  id: "right-angles", kicker: "Lesson 5.1", title: "Right angles",
  scenes: [
    { show: "mech:bevel", say: "A motor often points one way, while the thing it should turn points another way. Two gears can take the turn round a corner.",
      acts: [{ look: { tag: "frame", hole: [5, -2, 2], zoom: 1.4, over: 0.1 } }, { turn: { to: 720, over: 7 }, wait: 1.6 }] },
    { say: "The motor's axle points forwards. The output axle points to the right. The gears meet in the corner between the two.", hold: 0.5,
      acts: [
        { turn: { to: 0, over: 0.04 } }, { look: { tag: "frame", hole: [5.8, 0, 2], zoom: 2 } }, { focus: GEARS },
        { on: "The motor's axle", label: { tag: "frame", hole: [2, 0.2, 2.6], text: "Motor's axle", by: [-190, 40] } }, { on: "The output axle", label: { tag: "frame", hole: [7.2, 0, 2], text: "Output axle", by: [80, 170] } },
      ] },
    { say: "Look closely at the teeth. Their edges slope. Such a slope is called a bevel.", hold: 0.7,
      acts: [
        { look: { tag: "frame", hole: [2.9, 0.3, 1.7], zoom: 4.6, el: 34, az: -17 } }, { turn: { to: 360, over: 14, steady: true } },
        { on: "Their edges", label: { tag: "frame", hole: [2.75, 1.1, 1.0], text: "Sloping edges", by: [250, -40] } },
      ] },
    { show: "card", say: "Here they are from above. Each edge slopes at forty-five degrees. Put two of them together, and forty-five and forty-five make ninety. So the axles meet at a right angle.", hold: 1.8,
      card: k => <Slopes k={k} />, acts: [{ reveal: 0 }, ...sweep("Put two of them", 2.4)] },
    { show: "mech:bevel", say: "One tooth still pushes one tooth. The small gear has twelve and the big one has twenty. So five turns of the motor give three turns out.", hold: 5.2,
      acts: [
        { look: { tag: "frame", hole: [5.8, -0.8, 2], zoom: 1.8, over: 0.1 } }, { focus: GEARS },
        { on: "The small gear", label: { tag: "frame", hole: [1.5, 0.5, 1.2], text: "12 teeth", by: [-150, -90] } }, { on: "and the big one", label: { tag: "out", text: "20 teeth", by: [40, 190] } },
        { on: "So five turns", unlabel: true }, { on: "So five turns", turn: { to: 1800, over: 7, steady: true } }, ...count("So five turns", 7),
      ] },
    { show: "mech:drill", say: "A hand drill has the same corner, with the big gear on the handle. It has thirty-six teeth, and the small one twelve. So one turn of the handle spins the bit, the part that drills, three times.", hold: 1.4,
      acts: [
        { look: { tag: "frame", hole: [6.5, -0.7, 2], zoom: 1.6, over: 0.1 } }, { focus: DRILL }, { wait: 0.4, label: [{ tag: "frame", hole: [13.8, 0, 2], text: "Bit", by: [40, 130] }, { tag: "handle", text: "Handle", by: [-150, 100] }] },
        { on: "It has", unlabel: true }, { on: "It has", look: { tag: "frame", hole: [4.6, 0, 2], zoom: 2.6, el: 26, az: -28, over: 1.2 } }, { on: "It has", label: { tag: "frame", hole: [1, 2, 1.2], text: "36 teeth", by: [-170, -60] } }, { on: "and the small one", label: { tag: "frame", hole: [4, 0.6, 2.3], text: "12 teeth", by: [130, 170] } },
        { on: "So one turn", unlabel: true }, { on: "So one turn", look: { tag: "frame", hole: [6.5, -0.7, 2], zoom: 1.6, over: 1.2 } }, { on: "So one turn", readouts: ["Handle", "Bit"] }, { on: "So one turn", turn: { to: 360, over: 4.5 } },
      ] },
    { say: "So the bit is faster, but it has only about a third of the turning force on the handle.", hold: 0.4, acts: [{ readouts: false }, { turn: { to: 1080, over: 6, steady: true } }, { on: "but it has", big: "3 × faster, about a third of the turning force" }] },
    { say: "Try it: in the hand drill, make the bit turn exactly five times. How far do you have to turn the handle?", hold: 0.6,
      acts: [{ turn: { to: 0, over: 0.04 } }, { focus: null }, { readouts: ["Handle", "Bit"] }, { look: { tag: "frame", hole: [6.5, -2, 2], zoom: 1.4 } }, { tryit: "In the hand drill, make the bit turn exactly 5 times. How far do you turn the handle?" }] },
  ],
};
export default video;
