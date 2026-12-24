import type { Look, Video } from "../types";

const near: Look = { tag: "frame", hole: [6, 1.2, 0], zoom: 1.5, az: -9, el: -6 };

type XY = [number, number];
/** The pantograph drawn from the model's own lengths, in holes: the pivot 5 left of the motor's axle, crank 2, short bars 4, long arms 8. `turn` is in seconds: 7.5 for one turn of the crank. */
function Triangles({ big, turn }: { big: boolean; turn: number }) {
  const a = (Math.max(0, turn - 0.6) / 7.5) * 2 * Math.PI, T: XY = [5 + 2 * Math.sin(a), 2 * Math.cos(a)], d = Math.hypot(...T), h = Math.sqrt(16 - (d * d) / 4);
  const A: XY = [T[0] / 2 - (T[1] / d) * h, T[1] / 2 + (T[0] / d) * h], top: XY = [2 * A[0], 2 * A[1]], pen: XY = [2 * T[0], 2 * T[1]];
  const X = (v: XY) => 260 + v[0] * 40, Y = (v: XY) => 340 - v[1] * 40, pts = (...v: XY[]) => v.map(p => `${X(p)},${Y(p)}`).join(" ");
  const bar = (p: XY, q: XY, c: string, w = 26) => <line x1={X(p)} y1={Y(p)} x2={X(q)} y2={Y(q)} stroke={c} strokeWidth={w} strokeLinecap="round" />;
  const mid = (p: XY, q: XY, s: string, dx: number, dy: number, c: string) => <text x={(X(p) + X(q)) / 2 + dx} y={(Y(p) + Y(q)) / 2 + dy} textAnchor="middle" fontSize="32" fontWeight="800" fill={c}>{s}</text>;
  const dot = (p: XY, s: string, dx: number, dy: number, end?: "start" | "end") => <g><circle cx={X(p)} cy={Y(p)} r="10" fill="#f2c94c" stroke="#18191b" strokeWidth="3" /><text x={X(p) + dx} y={Y(p) + dy} textAnchor={end ?? "middle"} fontSize="26" fontWeight="700" fill="#18191b">{s}</text></g>;
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540">
      {big && <polygon points={pts([0, 0], top, pen)} fill="#2569C2" fillOpacity="0.2" />}
      <polygon points={pts([0, 0], A, T)} fill="#E5484D" fillOpacity="0.4" />
      <g opacity={big ? 1 : 0.25}>{bar([0, 0], top, "#1d1d20", 18)}{bar(top, pen, "#1d1d20", 18)}</g>
      {bar([0, 0], A, "#901f76", 18)}{bar(A, T, "#901f76", 18)}
      <line x1={X([0, 0])} y1={Y([0, 0])} x2={X(big ? pen : T)} y2={Y(big ? pen : T)} stroke="#18191b" strokeWidth="5" strokeDasharray="2 12" strokeLinecap="round" />
      {dot([0, 0], "Pivot", -20, 9, "end")}{dot(A, "Middle", -20, -12, "end")}{dot(T, "Tracer", -4, 44)}{big && dot(top, "Top", -20, -12, "end")}{big && dot(pen, "Pen", 22, 9, "start")}
      {!turn && !big && <>{mid([0, 0], A, "4", 34, 12, "#b42318")}{mid(A, T, "4", 4, -18, "#b42318")}</>}
      <g fontSize="30" fontWeight="700"><text x="850" y="120" fill="#b42318">Small: sides 4 and 4</text>{big && <text x="850" y="165" fill="#2569C2">Big: sides 8 and 8</text>}</g>
    </svg>
  );
}

const video: Video = {
  id: "copies", kicker: "Lesson 9.3", title: "Copies",
  scenes: [
    { show: "mech:pantograph", say: "Long before photocopiers, people copied drawings with four bars, and made them bigger at the same time. The machine is called a pantograph.",
      acts: [{ look: { hole: [0, 1, 0], zoom: 1.25 } }, { turn: { to: 360, over: 8 } }] },
    { say: "One end turns on a pivot that stays where it is. The tracer follows the drawing. The far end carries the pen. The set has no pen, so a small bush marks the place.", hold: 0.4,
      acts: [
        { look: near },
        { on: "One end turns", label: { tag: "long", hole: [0, 0, 0.5], text: "Pivot", by: [-60, 130] } },
        { on: "The tracer follows", label: { tag: "short2", hole: [4, 0, 0.5], text: "Tracer", by: [170, 120] } },
        { on: "The far end", unlabel: true },
        { on: "The far end", label: { tag: "tip", hole: [0, 0, 0.5], text: "Pen", by: [100, -100] } },
      ] },
    { say: "A motor leads the tracer round a small circle, thirty-two millimetres across. The pen draws a circle too, and it is sixty-four across.", hold: 1,
      acts: [
        { focus: ["long", "pen", "short", "short2", "tip"] }, { turn: { to: 720, over: 9 } },
        { on: "thirty-two", label: { tag: "frame", hole: [4.27, -1, 0.5], text: "Tracer’s circle: 32 mm", by: [-130, 130] } }, { on: "and it is", label: { tag: "frame", hole: [13.83, -2.83, 3.6], text: "Pen’s circle: 64 mm", by: [90, 90] } },
      ] },
    { show: "card", card: n => <Triangles big={n > 1} turn={0} />, say: "Why twice as big? Pivot, middle and tracer make a small triangle. Two of its sides are four steps, from hole to hole. Pivot, top and pen make a big one, and there the two sides are eight.", hold: 0.4,
      acts: [{ on: "Pivot, top", reveal: 2 }] },
    { card: (_, t) => <Triangles big turn={t} />, say: "The short bars keep both triangles the same shape. All sides of the big one are twice as long. So is the way from the pivot to the pen.", hold: 0.4 },
    { show: "mech:pantograph", say: "So the pen is always in the same direction as the tracer, and twice as far from the pivot.", hold: 1.2,
      acts: [{ focus: null }, { readouts: ["Pivot to tracer", "Pivot to pen"] }, { turn: { to: 540, over: 6.5 } }, { on: "and twice", big: <>Pivot to pen = 2 × pivot to tracer</> }] },
    { say: "Swap the pen and the tracer, and the copy is half as big. Engravers cut small letters that way, from large ones.", hold: 0.2,
      acts: [{ readouts: false }, { look: { hole: [0, 1, 0], zoom: 1.25 } }, { turn: { to: 0, over: 7 } }] },
    { say: "Try it: with the crank at ninety degrees, the tracer is fifty-six millimetres from the pivot. Work out how far the pen is, then check.", hold: 0.8,
      acts: [{ look: { hole: [0, 0.5, 0], zoom: 1.1 } }, { readouts: ["Pivot to tracer", "Pivot to pen"] }, { tryit: <>At 90°, the tracer is 56 mm from the pivot. How far is the pen? Work it out, then check.<small style={{ display: "block", fontSize: 21 }}>With the parts: pull out the tracer pin and turn the crank down. Push the pin back through the two short bars only, and lead it round a small square.</small></> }] },
  ],
};
export default video;
