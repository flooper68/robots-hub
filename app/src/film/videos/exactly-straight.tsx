import type { Look, Video } from "../types";

const near: Look = { tag: "frame", hole: [4.4, 0.5, 0], zoom: 1.4, az: -10, el: -8 };
const BARS = ["crank", "oa", "ob", "pa", "pb", "aq", "bq"];

/** The same linkage drawn from the model's own lengths, in holes: O to the motor's axle 3, crank 3, arms 8, diamond 4. The paths are thick enough to see. */
function at(up: number) {
  const r = (up * Math.PI) / 180, p = [3 + 3 * Math.cos(r), 3 * Math.sin(r)], op = Math.hypot(p[0], p[1]), oq = 48 / op, u = [p[0] / op, p[1] / op];
  const q = [u[0] * oq, u[1] * oq], mid = (op + oq) / 2, h = Math.sqrt(16 - ((oq - op) / 2) ** 2);
  return { p, q, op, oq, a: [u[0] * mid - u[1] * h, u[1] * mid + u[0] * h], b: [u[0] * mid + u[1] * h, u[1] * mid - u[0] * h] };
}
const X = (v: number[]) => 150 + v[0] * 39, Y = (v: number[]) => 270 - v[1] * 39;
const Bar = ({ p, q, n, c }: { p: number[]; q: number[]; n: number; c: string }) => (
  <g opacity="0.55">
    <line x1={X(p)} y1={Y(p)} x2={X(q)} y2={Y(q)} stroke={c} strokeWidth="27" strokeLinecap="round" />
    {Array.from({ length: n + 1 }, (_, i) => { const v = [p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n]; return <circle key={i} cx={X(v)} cy={Y(v)} r="8" fill={i === 0 || i === n ? "#a0a5a9" : "#ece6e1"} />; })}
  </g>
);
function Lines({ n, t }: { n: number; t: number }) {
  const w = at(46 * Math.sin((t / 7) * 2 * Math.PI)), all = Array.from({ length: 47 }, (_, i) => at(2 * i - 46)), O = [0, 0];
  const line = (k: "p" | "q", c: string) => <polyline points={all.map(v => `${X(v[k])},${Y(v[k])}`).join(" ")} fill="none" stroke={c} strokeWidth="8" strokeLinecap="round" />;
  const dot = (v: number[], s: string, dx: number) => <g><circle cx={X(v)} cy={Y(v)} r="11" fill="#f2c94c" stroke="#18191b" strokeWidth="3" /><text x={X(v) + dx} y={Y(v) + 9} textAnchor="middle" fontSize="28" fontWeight="700" fill="#18191b">{s}</text></g>;
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540">
      <Bar p={O} q={w.a} n={8} c="#1d1d20" /><Bar p={O} q={w.b} n={8} c="#1d1d20" />
      {[[w.p, w.a], [w.p, w.b], [w.a, w.q], [w.b, w.q]].map(([p, q], i) => <Bar key={i} p={p} q={q} n={4} c="#901f76" />)}
      <line x1={X(O)} y1={Y(O)} x2={X(w.q)} y2={Y(w.q)} stroke="#18191b" strokeWidth="3" strokeDasharray="4 9" strokeLinecap="round" />
      {line("p", "#2569C2")}{line("q", "#E5484D")}
      {dot(O, "O", -32)}{dot(w.p, "P", -30)}{dot(w.q, "Q", 34)}
      <g fontSize="28" fontWeight="600" fill="#18191b">
        <text x="620" y="190"><tspan fill="#2569C2">P goes along a circle.</tspan></text><text x="620" y="235"><tspan fill="#c8313a">Q goes along a straight line.</tspan></text>
        {n > 1 && <><text x="620" y="325" fontSize="40" fontWeight="800">{`${w.op.toFixed(2)} × ${w.oq.toFixed(2)} = 48.0`}</text><text x="620" y="362" fontSize="23" fontWeight="500">O to P, times O to Q, in steps</text></>}
      </g>
    </svg>
  );
}

const video: Video = {
  id: "exactly-straight", kicker: "Lesson 9.2", title: "Exactly straight",
  scenes: [
    { show: "mech:peaucellier", say: "Watt's line was nearly straight. Eighty years later, the French engineer Peaucellier found a set of bars that draws an exactly straight line.",
      acts: [{ look: { hole: [0, 0.5, 0], zoom: 1.15 } }, { turn: { to: 45, over: 3 } }, { wait: 3.4, turn: { to: 0, over: 3 } }] },
    { say: "Two long arms swing on a fixed pivot, called O. They hold two corners of a diamond, made of four equal bars. Its other two corners are P and Q.", hold: 0.8,
      acts: [
        { look: near },
        { on: "called O", label: { tag: "oa", hole: [0, 0, 1.6], text: "O", by: [-70, -90] } },
        { on: "made of four", label: { tag: "aq", hole: [2, 0, 0.5], text: "Diamond", by: [160, -60] } },
        { on: "Its other two", unlabel: true },
        { on: "Its other two", label: [{ tag: "pb", hole: [0, 0, 0.5], text: "P", by: [-90, 150] }, { tag: "bq", hole: [4, 0, 0.5], text: "Q", by: [110, -60] }] },
      ] },
    { say: "The yellow crank leads P along part of a circle, drawn in blue. Q draws the red line, straight up and down.", hold: 2,
      acts: [{ reset: true }, { focus: BARS }, { on: "The yellow crank", turn: { to: 55, over: 3.4 } }, { on: "Q draws", turn: { to: -55, over: 5 } }] },
    { say: "Why is it straight? The upper and the lower half are equal, so O, P and Q always lie in one line. When P comes closer to O, the diamond gets longer and pushes Q further out.", hold: 0.6,
      acts: [
        { turn: { to: 0, over: 3 } }, { on: "When P comes", turn: { to: 60, over: 4 } },
        { on: "When P comes", label: [{ tag: "pb", hole: [0, 0, 0.5], text: "P closer", by: [-190, 60] }, { tag: "bq", hole: [4, 0, 0.5], text: "Q further", by: [140, -30] }] },
      ] },
    { show: "card", card: (n, t) => <Lines n={n} t={t} />, say: "The circle bends back towards O. Q is pushed out by the right amount to undo that bend. One rule sets that amount. The distance from O to P, times the distance from O to Q, is always the same. Counted in steps, from hole to hole, it is forty-eight.", hold: 1.6,
      acts: [{ on: "One rule sets", reveal: 2 }] },
    { show: "mech:peaucellier", say: "A real pin has a little play in its hole, so on the table Q can wander slightly. The bars add no error of their own.", hold: 0.4,
      acts: [{ focus: null }, { look: { hole: [0, 1, 0], zoom: 1.12, over: 0.1 } }, { turn: { to: -45, over: 4 } }, { wait: 4.2, turn: { to: 0, over: 3.4 } }] },
    { say: "Try it: turn the crank up twenty-five degrees, and then another twenty-five. Does Q climb equally far both times?", hold: 1.4,
      acts: [{ look: { hole: [0, 1, 0], zoom: 1.08 } }, { readouts: ["Crank", "Q up or down"] }, { on: "Does Q climb", label: { tag: "bq", hole: [4, 0, 0.5], text: "Q", by: [130, 20] } }, { tryit: <>Set motor A to −25° (minus is up), then to −50°. Does Q climb equally far both times?<small style={{ display: "block", fontSize: 21 }}>With the parts: hold a ruler upright beside Q and turn the crank by hand. How far off the edge does Q go?</small></> }] },
  ],
};
export default video;
