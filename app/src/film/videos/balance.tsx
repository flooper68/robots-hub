import type { Video } from "../types";

/** Two weights close in and one twice as far out. When it tips, the far one moves twice as far. */
function Why({ r, t }: { r: number; t: number }) {
  const began = r >= 2 ? (from ??= t) : t, a = 9 * Math.sin((t - began) * 1.6), rad = (a * Math.PI) / 180, U = 190, X = 500, Y = 250;
  const at = (d: number) => [X + d * U * Math.cos(rad), Y + d * U * Math.sin(rad)], l = at(-1), s = at(2), span = Math.sin((9 * Math.PI) / 180) * U;
  const Block = ({ p, n }: { p: number[]; n: number }) => <g transform={`translate(${p[0]} ${p[1]}) rotate(${a})`}>{Array.from({ length: n }, (_, i) => <rect key={i} x="-36" y={-88 - i * 76} width="72" height="72" rx="8" fill="#2d2f33" />)}</g>;
  const Moves = ({ x, h, n }: { x: number; h: number; n: string }) => <g stroke="#2569c2" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={`M${x} ${Y - 125 - h}V${Y - 125 + h}m-12 -13l12 13l12 -13M${x - 12} ${Y - 112 - h}l12 -13l12 13`} /><text x={x} y={Y - 145 - h} textAnchor="middle" fontSize="28" fontWeight="700" fill="#2569c2" stroke="none">{n}</text></g>;
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540" style={{ fontFamily: "var(--hk)", overflow: "visible" }}>
      <path d={`M${X - 40} 400L${X} ${Y + 12}L${X + 40} 400Z`} fill="#2b8fb3" stroke="#2b8fb3" strokeWidth="20" strokeLinejoin="round" />
      <Block p={l} n={2} /><Block p={s} n={1} />
      <line x1={at(-2.2)[0]} y1={at(-2.2)[1]} x2={at(2.2)[0]} y2={at(2.2)[1]} stroke="#18191b" strokeWidth="28" strokeLinecap="round" />
      <circle cx={X} cy={Y} r="10" fill="#f2c94c" stroke="#18191b" strokeWidth="3" />
      {r >= 3 && <><Moves x={X - U - 170} h={span} n="Moves this far" /><Moves x={X + 2 * U + 90} h={2 * span} n="Twice as far" /></>}
      <g stroke="#18191b" strokeWidth="3" fontSize="28" fontWeight="700" textAnchor="middle"><path d={`M${X - U} 455H${X + 2 * U}M${X - U} 442v26M${X} 442v26M${X + 2 * U} 442v26`} /><g stroke="none"><text x={X - U / 2} y="502">1</text><text x={X + U} y="502">2</text></g></g>
    </svg>
  );
}
let from: number | undefined;

/** The beam and the two weights on it, without the crank, the rod and the motor. */
const WEIGHTS = ["beam", "yoke", "load", "load2", "load3", "loadAxle", "strap", "strap2", "loadPin", "slider", "back", "high", "low", "p0", "p1", "p2", "p3", "p4", "p5"];
const LOOK = { tag: "frame", hole: [4, -2, 0] as [number, number, number], zoom: 1.6 };

const video: Video = {
  id: "balance", kicker: "Lesson 2.2", title: "Balance",
  scenes: [
    { show: "mech:balance", say: "Something light can hold up something heavier. It has to sit further out.",
      acts: [{ look: { zoom: 1.2 } }] },
    { say: "This black beam hangs from a pivot in its middle. On the left hang three wheels. On the right is a slider, about half as heavy, and about twice as far out.", hold: 0.6,
      acts: [
        { on: "hangs from a pivot", label: { tag: "crank", text: "Pivot", hole: [0, 0, 0], by: [-60, -140] } },
        { on: "On the left", unlabel: true }, { on: "On the left", label: { tag: "load", text: "3 wheels", by: [-150, 20] } },
        { on: "On the right", focus: WEIGHTS }, { on: "On the right", look: LOOK }, { on: "On the right", label: { tag: "slider", text: "Slider", by: [130, -130] } },
      ] },
    { show: "card", card: (reveal, t) => <Why r={reveal} t={t} />,
      say: "Why does distance count? When the beam tips, a weight twice as far out moves twice as far. So, as on a lever, it counts double.", hold: 0.7,
      acts: [{ on: "When the beam", reveal: 2 }, { on: "a weight twice", reveal: 3 }] },
    { show: "mech:balance", say: "So multiply each weight by its distance. On the left, fifteen and a half grams times sixteen millimetres. On the right, about eight times thirty-one. Both make two hundred and forty-eight, so the beam is level.", hold: 0.6,
      acts: [{ look: { ...LOOK, over: 0.1 } }, { readouts: ["Load", "Slider", "Beam"] }, { big: "Weight × distance" }, { on: "sixteen", label: { tag: "strap", hole: [0, 0, 0.6], text: "16 mm", by: [-110, -120] } }, { on: "thirty-one", label: { tag: "slider", text: "31 mm", by: [170, 130] } }, { on: "Both make", big: "Weight × distance: the same on both sides = level" }] },
    { say: "Now the motor moves the slider out. Its weight stays the same, but its distance grows, and the right side sinks.", hold: 1.4,
      acts: [{ on: "Now the motor", turn: { to: 50, over: 3 } }] },
    { say: "Move it in, and the left side sinks.", hold: 2.2,
      acts: [{ on: "Move it", turn: { to: -50, over: 4 } }] },
    { show: "robot:gate", say: "This gate has a long arm. Two wheels, heavy and close to the pivot, balance it. So its motor hardly has to hold anything up.", hold: 1.2,
      acts: [
        { readouts: false }, { look: { zoom: 0.85, hole: [0, 6, 0] } },
        { on: "a long arm", label: { tag: "GA-04", text: "Long arm", by: [60, -130] } }, { on: "Two wheels", label: { tag: "GA-06", text: "Two wheels", by: [-130, -110] } },
        { on: "So its motor", unlabel: true }, { on: "So its motor", turn: { port: "A", to: -85, over: 3.5 } },
      ] },
    { show: "mech:balance", say: "Try it: run the program called step by step. The slider stops in five places, then goes back. In how many of the five is the beam level?", hold: 1,
      acts: [{ look: { zoom: 1.05 } }, { tryit: <>Run the program “Step by step”. The slider stops in five places, then goes back. In how many of the five is the beam level?</> }] },
  ],
};
export default video;
