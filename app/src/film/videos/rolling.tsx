import type { Video } from "../types";

const began: Record<number, number> = {};
const since = (reveal: number, t: number, n: number) => (reveal >= n ? t - (began[n] ??= t) : 0);
const ease = (k: number) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };
/** A wheel that lays its tyre along the table, to scale: r = 28 mm. */
function Unroll({ r, t }: { r: number; t: number }) {
  const R = 105, X0 = 260, Y = 330, f = 2 * Math.PI * ease(since(r, t, 2) / 5), x = X0 + R * f, left = 2 * Math.PI - f;
  const arc = Array.from({ length: 61 }, (_, i) => { const b = (left * i) / 60; return `${x + R * Math.sin(b)} ${Y - R + R * Math.cos(b)}`; }).join("L"), end = X0 + 2 * Math.PI * R;
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540" style={{ fontFamily: "var(--hk)", overflow: "visible" }}>
      <line x1="60" x2="1150" y1={Y + 12} y2={Y + 12} stroke="#18191b" strokeWidth="4" />
      <circle cx={x} cy={Y - R} r={R - 9} fill="#fff" stroke="#b9bcc2" strokeWidth="6" />
      <g transform={`translate(${x} ${Y - R}) rotate(${(f * 180) / Math.PI})`} stroke="#b9bcc2" strokeWidth="12">{[0, 60, 120].map(a => <line key={a} x1={-R + 14} x2={R - 14} transform={`rotate(${a})`} />)}<line y1="0" y2={R - 14} stroke="#d23c3c" /></g>
      {left > 0.02 && <path d={`M${arc}`} fill="none" stroke="#18191b" strokeWidth="17" />}
      <line x1={X0} x2={x} y1={Y} y2={Y} stroke="#18191b" strokeWidth="17" />
      {<g stroke="#2569c2" strokeWidth="5"><path d={`M${x - R} 90H${x + R}M${x - R} 76v28M${x + R} 76v28`} /><text x={x} y="64" textAnchor="middle" fontSize="30" fontWeight="700" fill="#2569c2" stroke="none">56 mm</text></g>}
      {f > 6.2 && <g stroke="#2569c2" strokeWidth="5"><path d={`M${X0} 390H${end}M${X0} 376v28M${end} 376v28`} /><text x={(X0 + end) / 2} y="436" textAnchor="middle" fontSize="30" fontWeight="700" fill="#2569c2" stroke="none">3.14 × 56 mm = 176 mm</text></g>}
    </svg>
  );
}

const video: Video = {
  id: "rolling", kicker: "Lesson 3.1", title: "Rolling",
  scenes: [
    { show: "mech:wheel", say: "How far does a wheel go in one turn? A robot has to know that before it can drive a distance you choose.",
      acts: [{ look: { zoom: 0.85, hole: [10, 3, 0] } }] },
    { say: "Follow the marker on this wheel. It starts at the bottom. After one whole turn it is at the bottom again. The cart has rolled a hundred and seventy-six millimetres.", hold: 1,
      acts: [{ on: "Follow the marker", label: { tag: "marker", text: "Marker", by: [190, -30] } }, { on: "It starts", readouts: ["Motor A", "Rolled"] }, { on: "After one", unlabel: true }, { on: "After one", turn: { to: 360, over: 6 } }] },
    { show: "card", card: (reveal, t) => <Unroll r={reveal} t={t} />,
      say: "Why that number? The tyre doesn't slip. As it rolls, it lays its whole edge along the table, once per turn. The way round a circle, its circumference, is about three point one four times the distance across it. For fifty-six millimetres that makes a hundred and seventy-six.", hold: 1,
      acts: [{ on: "As it rolls", reveal: 2 }] },
    { show: "mech:wheels", say: "So a bigger wheel goes further in one turn. The big wheel here is eighty-eight millimetres across, and rolls two hundred and seventy-six. The small one is the same as before, and rolls a hundred and seventy-six.", hold: 0.6,
      acts: [
        { look: { zoom: 0.9, hole: [6, 0, 0] } },
        { on: "The big wheel", turn: { port: "B", to: 360, over: 6 } }, { on: "The big wheel", turn: { port: "A", to: -360, over: 6 } },
        { on: "and rolls two", label: { tag: "wheelB", text: "88 mm across: 276 mm", by: [150, 90] } }, { on: "The small one", label: { tag: "wheelA", text: "56 mm across: 176 mm", by: [-170, 90] } },
      ] },
    { say: "The big side gets further, so this base drives in a curve. To go straight with equal turns, both wheels have to be the same size.", hold: 0.8, acts: [{ readouts: ["Base turned"] }] },
    { show: "mech:wheel", say: "Try it: work out how many degrees the wheel has to turn for two hundred millimetres. Then drag the motor and check.", hold: 1.4,
      acts: [{ readouts: ["Motor A", "Rolled"] }, { look: { zoom: 0.85, hole: [9, -1, 0] } }, { tryit: <>One turn, 360°, is 176 mm. How many degrees is 200 mm? Then drag the motor and check.</> }] },
  ],
};
export default video;
