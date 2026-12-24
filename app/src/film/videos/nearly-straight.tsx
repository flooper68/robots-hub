import type { Look, Video } from "../types";

const near: Look = { tag: "frame", hole: [8, 2, 0], zoom: 1.7, az: -12, el: -8 };

type XY = [number, number];
/** Watt's linkage drawn from the model's own lengths, in holes: arms 6, short bar 4, pivots 12 apart and one 4 higher. */
function at(up: number): { a: XY; b: XY; m: XY } {
  const r = (up * Math.PI) / 180, a: XY = [6 * Math.cos(r), 6 * Math.sin(r)], o: XY = [12, 4];
  const dx = o[0] - a[0], dy = o[1] - a[1], d = Math.hypot(dx, dy), u = (16 - 36 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, 16 - u * u));
  const b: XY = [a[0] + (u * dx - h * dy) / d, a[1] + (u * dy + h * dx) / d];
  return { a, b, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
}
const S = 60, px = ([x, y]: XY) => `${270 + x * S},${385 - y * S}`;
const Bar = ({ p, q, n, c }: { p: XY; q: XY; n: number; c: string }) => (
  <g>
    <line x1={270 + p[0] * S} y1={385 - p[1] * S} x2={270 + q[0] * S} y2={385 - q[1] * S} stroke={c} strokeWidth="44" strokeLinecap="round" />
    {Array.from({ length: n + 1 }, (_, i) => <circle key={i} cx={270 + (p[0] + ((q[0] - p[0]) * i) / n) * S} cy={385 - (p[1] + ((q[1] - p[1]) * i) / n) * S} r="13" fill={i === 0 || i === n ? "#a0a5a9" : "#ece6e1"} />)}
  </g>
);
/** The three paths, thick enough to see: 20 degrees up, then down, and up again. */
function Paths({ t }: { t: number }) {
  const up = 20 * Math.cos((t / 5.6) * 2 * Math.PI), low = t > 2.8 ? -20 : up, now = at(up);
  const angles = Array.from({ length: 41 }, (_, i) => 20 - ((20 - low) * i) / 40).map(at);
  const line = (k: "a" | "b" | "m", c: string, w: number) => <polyline points={angles.map(v => px(v[k])).join(" ")} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" />;
  const [x, y] = px(now.m).split(",").map(Number);
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540">
      <Bar p={[0, 0]} q={now.a} n={6} c="#58bfdf" /><Bar p={[12, 4]} q={now.b} n={6} c="#58bfdf" />
      <g opacity="0.45"><Bar p={now.a} q={now.b} n={4} c="#901f76" /></g>
      {line("a", "#2569C2", 6)}{line("b", "#2569C2", 6)}{line("m", "#E5484D", 8)}
      <circle cx={x} cy={y} r="11" fill="#f2c94c" stroke="#18191b" strokeWidth="3" />
      <g fontSize="24" fontWeight="600" fill="#18191b"><text x="690" y="300">Middle hole: almost straight</text><text x="690" y="420">End of the left arm: a curve</text><text x="575" y="95" textAnchor="end">End of the right arm: a curve</text></g>
    </svg>
  );
}

const video: Video = {
  id: "nearly-straight", kicker: "Lesson 9.1", title: "Nearly straight",
  scenes: [
    { show: "mech:watt", say: "A bar on a pin can only swing in a circle. James Watt needed a straight line for his steam engine, and he made one from three swinging bars.",
      acts: [{ look: { hole: [0, 1.5, 0], zoom: 1.25 } }, { turn: { to: -20, over: 2.4 } }, { wait: 3, turn: { to: 0, over: 2.4 } }] },
    { say: "Two arms, equally long, reach towards each other. A short bar joins their ends. Watch the hole in the middle of the short bar.", hold: 0.4,
      acts: [
        { look: near },
        { on: "Two arms", label: [{ tag: "leftArm", hole: [2.5, 0, 0.5], text: "Left arm", by: [-60, 130] }, { tag: "right", hole: [3, 0, 0.5], text: "Right arm", by: [40, -100] }] },
        { on: "A short bar", unlabel: true }, { on: "Watch the hole", label: { tag: "bar", hole: [2, 0, 0.5], text: "Middle hole", by: [-190, -90] } },
      ] },
    { say: "Swing the arms. Each end moves on its own circle, drawn in blue. Up or down, the left arm's end drifts to the left. The right arm's end drifts to the right.", hold: 0.6,
      acts: [
        { reset: true }, { focus: ["leftArm", "right"] }, { on: "Swing the arms", turn: { to: -20, over: 1.4 } }, { on: "Each end moves", turn: { to: 0, over: 2.6 } }, { on: "Up or down", turn: { to: 20, over: 3.6 } },
        { on: "Up or down", label: { tag: "leftArm", hole: [6, 0, 0.5], text: "Drifts left", by: [-150, 60] } }, { on: "The right arm's", label: { tag: "right", hole: [6, 0, 0.5], text: "Drifts right", by: [190, 60] } },
      ] },
    { show: "card", card: (_, t) => <Paths t={t} />, say: "The middle hole is half way between the two ends, so the drifts cancel out. Its red path goes almost straight up and down.", hold: 1.4 },
    { show: "mech:watt", say: "The line is thirty-three millimetres long, and only a tenth of a millimetre off. Go too far, and it bends. At forty-five degrees, the hole is three millimetres to the left.", hold: 1,
      acts: [
        { focus: null }, { readouts: ["Left arm", "Off the line"] }, { turn: { to: -20, over: 3.4 } }, { big: <>33 mm long, about 0.1 mm off</> },
        { on: "Go too far", big: null }, { on: "Go too far", turn: { to: -45, over: 4 } },
      ] },
    { show: "mech:cheby", say: "The mathematician Chebyshev found another way, with two long arms that cross. When one end of the short bar goes up, the other comes down. The middle stays level to within a fifth of a millimetre.", hold: 1,
      acts: [
        { readouts: ["Middle hole, height change"] }, { look: { tag: "frame", hole: [7, 5, 0], zoom: 1.5, az: -12, el: -8, over: 0.1 } }, { focus: ["left", "right", "bar"] },
        { on: "When one end", turn: { to: 13, over: 2.4 } }, { on: "The middle stays", turn: { to: -37, over: 5.5 } }, { on: "The middle stays", label: { tag: "bar", hole: [2, 0, 0.6], text: "Middle hole", by: [-200, 40] } },
      ] },
    { show: "mech:watt", say: "Try it: swing the left arm of Watt's linkage up, five degrees at a time. At which angle is the middle hole more than one millimetre off the line?", hold: 0.8,
      acts: [{ look: { hole: [0, 1, 0], zoom: 1.15, over: 0.1 } }, { readouts: ["Left arm", "Off the line"] }, { turn: { to: -20, over: 2.5 } }, { tryit: <>Set motor A to −20° (minus is up), then −25°, −30° … At which angle is the middle hole more than 1 mm off the line?</> }] },
  ],
};
export default video;
