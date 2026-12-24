import type { Video } from "../types";

/** The model's own numbers: 64 mm between the pivots, and the lines through the front wheels' axles cross 128 mm behind them at 20° and 24°. */
const S = 1.3, BASE = 128 * S, C = { x: 900, y: 350 };
const cot = (deg: number) => 1 / Math.tan((deg * Math.PI) / 180), OUT = 128 * cot(20) * S, IN = OUT - 64 * S;
const at = (r: number, up: number, turn: number) => { const a = (turn * Math.PI) / 180, x = -r, y = -up; return { x: C.x + x * Math.cos(a) - y * Math.sin(a), y: C.y + x * Math.sin(a) + y * Math.cos(a) }; };
/** A car seen from above in a bend to the right. Each wheel leaves its track; `lines` joins the axles to the middle of the bend. */
function Bend({ t, lines }: { t: number; lines: number }) {
  const k = Math.min(1, Math.max(0, (t - 0.4) / 5.5)), from = -21, turn = from + 38 * k * k * (3 - 2 * k);
  const wheels = [{ r: OUT, up: BASE, c: "#b5560b", w: 6 }, { r: IN, up: BASE, c: "#2569c2", w: 6 }, { r: OUT, up: 0, c: "#a39c95", w: 3 }, { r: IN, up: 0, c: "#a39c95", w: 3 }];
  const p = (w: (typeof wheels)[0], a = turn) => at(w.r, w.up, a), [fl, fr, rl, rr] = wheels.map(w => p(w));
  const seg = (a: { x: number; y: number }, b: { x: number; y: number }, colour: string, width: number, dash?: string) => <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={colour} strokeWidth={width} strokeDasharray={dash} strokeLinecap="round" />;
  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540" style={{ overflow: "visible" }} fontWeight="600" fontSize="24" fill="#18191b">
      {wheels.map((w, i) => { const a = p(w, from), b = p(w), r = Math.hypot(w.r, w.up); return <path key={i} d={`M${a.x} ${a.y} A${r} ${r} 0 0 1 ${b.x} ${b.y}`} fill="none" stroke={w.c} strokeWidth={w.w} />; })}
      {lines > 0 && [rl, fr, fl].map((a, i) => <g key={i}>{seg(a, C, ["#a39c95", "#2569c2", "#b5560b"][i], 2.5, "9 9")}</g>)}
      {seg(fl, fr, "#18191b", 9)}{seg(rl, rr, "#18191b", 9)}{seg(mid(fl, fr), mid(rl, rr), "#18191b", 9)}
      {wheels.map((w, i) => { const q = p(w), dir = (Math.atan2(q.y - C.y, q.x - C.x) * 180) / Math.PI; return <rect key={i} x={-8} y={-21} width={16} height={42} rx={6} fill={i === 0 ? "#b5560b" : i === 1 ? "#2569c2" : "#18191b"} transform={`translate(${q.x} ${q.y}) rotate(${dir + 180})`} />; })}
      <circle cx={C.x} cy={C.y} r="10" fill="#f2c94c" stroke="#18191b" strokeWidth="3" />
      <text x={C.x + 24} y={C.y + 8}>Middle of the bend</text>
      {k >= 1 && <><text x={fl.x - 30} y={fl.y - 4} textAnchor="end" fill="#b5560b">Outer wheel{lines > 1 ? ": 20°" : ""}</text><text x={fr.x + 34} y={fr.y - 6} fill="#2569c2">Inner wheel{lines > 1 ? ": 24°" : ""}</text></>}
    </svg>
  );
}

/** The two arms from above, in holes: a pivot, and a pin 3 holes back and 1 hole in. The rod is 6 holes long. */
const REACH = Math.hypot(3, 1), LEAN = Math.atan2(1, 3), RAD = Math.PI / 180;
const pinL = (a: number) => ({ x: -4 + REACH * Math.sin(LEAN - a), y: REACH * Math.cos(LEAN - a) }), pinR = (a: number) => ({ x: 4 - REACH * Math.sin(LEAN + a), y: REACH * Math.cos(LEAN + a) });
/** How far the right arm turns when the left one turns by `a`: until the pins are 6 holes apart. */
function follow(a: number) { const l = pinL(a); let lo = a - 0.1, hi = a + 0.4; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, r = pinR(m); if (Math.hypot(r.x - l.x, r.y - l.y) > 6) lo = m; else hi = m; } return lo; }
function Arms({ t }: { t: number }) {
  const k = Math.min(1, Math.max(0, (t - 1.6) / 8)), a = 20 * RAD * k * k * (3 - 2 * k), b = follow(a), U = 92, O = { x: 604, y: 104 };
  const px = (p: { x: number; y: number }) => ({ x: O.x + p.x * U, y: O.y + p.y * U }), arms = [{ pivot: { x: -4, y: 0 }, pin: pinL(a), was: pinL(0), turn: a, c: "#b5560b", name: "Left arm" }, { pivot: { x: 4, y: 0 }, pin: pinR(b), was: pinR(0), turn: b, c: "#2569c2", name: "Right arm" }];
  const [l, r] = arms.map(v => px(v.pin));
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540" style={{ overflow: "visible" }} fontWeight="600" fontSize="26" fill="#18191b" strokeLinecap="round">
      <line x1={O.x - 5.4 * U} y1={O.y} x2={O.x + 5.4 * U} y2={O.y} stroke="#2b2d31" strokeWidth="22" />
      {arms.map(v => { const p = px(v.pivot), q = px(v.pin), w = px(v.was), R = REACH * U, e = (d: number) => ({ x: p.x + R * Math.sin(d * RAD), y: p.y + R * Math.cos(d * RAD) }), from = e(-52), to = e(28); return <g key={v.name}>
        <line x1={p.x} y1={p.y} x2={p.x} y2={p.y + R + 26} stroke="#8d867f" strokeWidth="3" strokeDasharray="10 10" />
        <path d={`M${from.x} ${from.y} A${R} ${R} 0 0 0 ${to.x} ${to.y}`} fill="none" stroke="#bdb4ac" strokeWidth="3" />
        <line x1={p.x} y1={p.y} x2={w.x} y2={w.y} stroke="#f2b90f" strokeWidth="14" opacity="0.35" />
        <rect x={-9} y={-44} width="18" height="88" rx="7" fill={v.c} transform={`translate(${p.x + (v.pivot.x < 0 ? -1 : 1) * 62} ${p.y}) rotate(${v.turn / RAD})`} />
        <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="#f2b90f" strokeWidth="18" /><circle cx={p.x} cy={p.y} r="11" fill="#fff" stroke="#18191b" strokeWidth="4" />
        <text x={p.x + (v.pivot.x < 0 ? -1 : 1) * 62} y={p.y - 62} textAnchor="middle" fill={v.c}>{Math.round(v.turn / RAD)}°</text>
      </g>; })}
      <line x1={l.x} y1={l.y} x2={r.x} y2={r.y} stroke="#2a9fc4" strokeWidth="18" />
      {[l, r].map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="11" fill="#f2c94c" stroke="#18191b" strokeWidth="4" />)}
      <text x={O.x + 6} y={(l.y + r.y) / 2 + 52} textAnchor="middle">Tie rod</text><text x={O.x + 4 * U - 44} y={O.y - 28} textAnchor="middle">Pivot</text><text x={r.x - 26} y={r.y - 24} textAnchor="end">Pin</text>
      <text x={O.x - 4 * U - 24} y={O.y + 130} textAnchor="end">Left arm</text><text x={O.x + 4 * U + 24} y={O.y + 130}>Right arm</text>
    </svg>
  );
}

const video: Video = {
  id: "steering", kicker: "Lesson 13.1", title: "Steering",
  scenes: [
    { show: "mech:ackermann", say: "These are the front wheels of a car, seen from above. Steer to the right, and both turn right. But they don't turn equally far.", hold: 0.8,
      acts: [{ look: { zoom: 1.25, hole: [0, 0, -4], el: 14, az: -8, over: 0.1 } }, { on: "Steer to the right", turn: { to: 20, over: 3 } }] },
    { show: "card", card: (_, t) => <Bend t={t} lines={0} />, say: "In a bend, all the wheels go round the same middle, but each on its own circle. The inner wheel's circle is smaller.", hold: 0.6 },
    { show: "card", card: reveal => <Bend t={99} lines={reveal} />, say: "A wheel rolls without scraping only when its axle points at that middle. Here the outer wheel has to turn twenty degrees, and the inner one twenty-four.", hold: 0.8,
      acts: [{ on: "Here the outer", reveal: 2 }] },
    { show: "mech:ackermann", say: "Four bars can do it. The black beam is one. Each front wheel has a yellow arm that points back, and a tie rod joins the two.", hold: 0.5,
      acts: [
        { turn: { to: 0, over: 1.2 } }, { look: { zoom: 1.2, hole: [0, 0, -4], el: 14, az: -8, over: 0.1 } },
        { on: "The black beam", label: { tag: "axle", text: "Beam", hole: [7, 0, 0], by: [0, -110] } },
        { on: "Each front wheel", unlabel: true }, { on: "a yellow arm", label: [{ tag: "left", text: "Arm", hole: [0, 1, 0.5], by: [-170, 50] }, { tag: "right", text: "Arm", hole: [0, 1, 0.5], by: [170, 50] }] },
        { on: "and a tie rod", unlabel: true }, { on: "and a tie rod", label: { tag: "rod", text: "Tie rod", by: [0, 130] } },
      ] },
    { say: "Steer the left wheel twenty degrees to the right. The right one goes to twenty-four.", hold: 0.6,
      acts: [{ readouts: ["Left wheel", "Right wheel"] }, { turn: { to: 20, over: 4 } }] },
    { show: "card", card: (_, t) => <Arms t={t} />, say: "Why further? The rod takes both pins almost equally far to the left. The left pin moves along the bottom of its circle, which is nearly flat. The right pin has to climb the side of its circle. So its arm has to turn more to go as far.", hold: 0.8 },
    { show: "mech:ackermann", say: "Steer to the left, and the left wheel is the inner one. Now that one turns further.", hold: 0.8,
      acts: [{ look: { zoom: 1.2, hole: [0, 0, -4], el: 14, az: -8, over: 0.1 } }, { readouts: ["Left wheel", "Right wheel"] }, { turn: { to: -20, over: 4 } }, { on: "Now that one", big: "The inner wheel always turns further." }] },
    { say: "Try it: run “Tighter and tighter”. The left wheel turns eight degrees at a time. How far ahead does the right wheel get?", hold: 1,
      acts: [{ readouts: false }, { look: { zoom: 1.0, hole: [0, 0, -2.5], el: 14, az: -8 } }, { turn: { to: 0, over: 2 } }, { tryit: "Run “Tighter and tighter”. The left wheel turns 8° at a time. How far ahead does the right one get?" }] },
  ],
};
export default video;
