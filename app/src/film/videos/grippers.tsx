import type { Video } from "../types";

/** One hole on the drawings, in pixels. */
const U = 44;
type P = [number, number];
/** A beam from hole to hole, seen from the front, with its holes. */
function Beam({ pts, c, o }: { pts: P[]; c: string; o: P }) {
  const q = pts.map(([x, y]) => [o[0] + x * U, o[1] - y * U]), dots: P[] = [];
  pts.slice(1).forEach(([x, y], i) => { const [a, b] = pts[i], n = Math.round(Math.hypot(x - a, y - b)); for (let k = i ? 1 : 0; k <= n; k++) dots.push([a + ((x - a) * k) / n, b + ((y - b) * k) / n]); });
  return <><polyline points={q.map(p => p.join()).join(" ")} fill="none" stroke={c} strokeWidth={U * 0.92} strokeLinecap="round" strokeLinejoin="round" />{dots.map(([x, y], i) => <circle key={i} cx={o[0] + x * U} cy={o[1] - y * U} r={U * 0.27} fill="#ece6e1" />)}</>;
}
const Words = ({ x, y, c, children }: { x: number; y: number; c?: string; children: string }) => <text x={x} y={y} textAnchor="middle" fontWeight="600" fontSize="27" fill={c ?? "#18191b"}>{children}</text>;

/** The claw as its model stands with the motor at 45°, and a box 30 mm wide between the tips. Holes are counted from the big gear's axle. */
function InClaw({ t, x, words }: { t: number; x: number; words?: boolean }) {
  const a = (-130 * Math.PI) / 180, o: P = [x + 0.4 * U, 40], at = (u: number, v: number): P => [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)];
  const l = at(7.2, 1.6), r: P = [3 - 1.6, -7.2], mid: P = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2], w = r[0] - l[0] - 1, lean = t < 0 ? 0 : 9 * Math.sin(Math.min(t, 5) * 1.25);
  const px = (p: P) => [o[0] + p[0] * U, o[1] - p[1] * U];
  return <g>
    <Beam pts={[[0, 0], at(6, 0), l]} c="#f2b90f" o={o} /><Beam pts={[[3, 0], [3, -6], r]} c="#f2b90f" o={o} />
    <g transform={`rotate(${lean} ${px(mid).join(" ")})`}><rect x={px(mid)[0] - (w / 2) * U} y={px(mid)[1] - 2 * U} width={w * U} height={4 * U} rx="4" fill="#b98a5a" stroke="#18191b" strokeWidth="3" /></g>
    {words && <><path d={`M${px(l)[0] + 22} ${px(l)[1]} L${px(l)[0] - 70} ${px(l)[1] + 104} M${px(r)[0] - 22} ${px(r)[1]} L${px(r)[0] + 90} ${px(r)[1] + 76}`} stroke="#d92d20" strokeWidth="3" /><Words x={px(l)[0] - 120} y={px(l)[1] + 136} c="#d92d20">Touches here</Words><Words x={px(r)[0] + 140} y={px(r)[1] + 108} c="#d92d20">and here</Words></>}
    {[[l[0] + 0.5, l[1]] as P, [r[0] - 0.5, r[1]] as P].map((p, i) => <circle key={i} cx={px(p)[0]} cy={px(p)[1]} r="10" fill="#d92d20" stroke="#fff" strokeWidth="3" />)}
  </g>;
}
/** Two upright fingers, 9 holes long, and the same box. */
function InFingers({ x }: { x: number }) {
  const o: P = [x, 442], w = 3.8, k = w / 2 + 0.5;
  return <g>
    <Beam pts={[[-k, 0], [-k, 8]]} c="#2b2d31" o={o} /><Beam pts={[[k, 0], [k, 8]]} c="#2b2d31" o={o} />
    <rect x={x - (w / 2) * U} y={o[1] - 6 * U} width={w * U} height={4 * U} rx="4" fill="#b98a5a" stroke="#18191b" strokeWidth="3" />
    {[-1, 1].map(s => <line key={s} x1={x + s * (w / 2) * U} y1={o[1] - 6 * U + 4} x2={x + s * (w / 2) * U} y2={o[1] - 2 * U - 4} stroke="#1f9d55" strokeWidth="10" strokeLinecap="round" />)}
  </g>;
}
const Paper = ({ children }: { children: React.ReactNode }) => <svg viewBox="0 0 1208 540" width="1208" height="540" style={{ overflow: "visible" }}>{children}</svg>;

const video: Video = {
  id: "grippers", kicker: "Lesson 12.1", title: "Grippers",
  scenes: [
    { show: "mech:claw", say: "A gripper is a robot's hand. It presses on a thing from two sides, and the way its jaws move decides what it can hold.", hold: 0.3,
      acts: [{ look: { zoom: 1.0, over: 0.1 } }, { on: "and the way", turn: { to: 60, over: 2.5 } }] },
    { say: "On this claw one jaw stands still, and the other swings. Closed, their tips pinch something thin, like a sheet of paper.", hold: 0.6,
      acts: [
        { turn: { to: 0, over: 1.5 } },
        { on: "one jaw stands", label: { tag: "finger", text: "Fixed jaw", hole: [2, 0, 0], by: [150, -60] } },
        { on: "the other swings", label: { tag: "jaw", text: "Swinging jaw", hole: [4, 0, 0], by: [-170, 40] } },
        { on: "the other swings", turn: { to: 136, over: 3.4 } }, { on: "like a sheet", unlabel: true },
      ] },
    { say: "But the wider it opens, the more the swinging jaw leans.", hold: 0.6,
      acts: [
        { look: { tag: "finger", hole: [4, 1, 0], zoom: 1.4 } }, { turn: { to: 45, over: 3 } },
        { on: "the swinging jaw", label: [{ tag: "jaw", text: "Leans", hole: [4, 0, 0], by: [-150, 40] }, { tag: "finger", text: "Upright", hole: [2, 0, 0], by: [150, -40] }] },
      ] },
    { show: "card", say: "So it can't lie flat against a box. Only the two tips touch the box, and it can turn between them.", hold: 0.8,
      card: (_, t) => <Paper><InClaw t={t - 4.4} x={604} words /></Paper> },
    { show: "mech:linkgrip", say: "These two fingers don't lean. Watch their tilt while they close. It stays at zero.", hold: 0.8,
      acts: [{ look: { zoom: 1.0, el: -12, over: 0.1 } }, { readouts: ["Finger tilt"] }, { on: "Watch", turn: { to: -56, over: 4.6 } }] },
    { say: "Each finger stands on two equal arms. With the finger's foot and the frame they make a parallelogram, so the foot stays level. The finger moves, but it never tips over.", hold: 0.6,
      acts: [
        { readouts: false }, { look: { tag: "footL", hole: [1, -2.5, 0], zoom: 1.5, el: -12 } },
        { on: "Each finger", wait: 0.6, label: [{ tag: "followL", text: "Arm", hole: [2, 0, 0], by: [-150, 60] }, { tag: "driveL", text: "Arm", hole: [2, 0, 0], by: [-90, 130] }] },
        { on: "With the finger's foot", unlabel: true }, { on: "With the finger's foot", label: { tag: "footL", text: "Foot", hole: [0, 2, 0], by: [-150, -50] } }, { on: "so the foot", turn: { to: 0, over: 5 } },
      ] },
    { show: "card", say: "So both fingers lie flat against the sides of a box, and the box can't turn.", hold: 1,
      card: () => <Paper><InClaw t={-1} x={300} /><InFingers x={890} /><Words x={300} y={510}>Swinging jaws pinch</Words><Words x={890} y={510}>Parallel jaws hold a box</Words></Paper> },
    { show: "robot:grabber", say: "The grabber does neither. Its two curved claws come down on the far side of a ball and pull it along, without squeezing it.", hold: 2.2,
      acts: [{ look: { zoom: 1.15, hole: [4, 0, 0], over: 0.1 } }, { on: "Its two", program: 0 }] },
    { show: "mech:linkgrip", say: "Try it: close the parallel fingers by hand until they would hold a box thirty-two millimetres wide. How far has the motor turned?", hold: 1.4,
      acts: [{ look: { zoom: 0.88, hole: [0, -1, 0], el: -12, over: 0.1 } }, { tryit: "Close the parallel fingers until they would hold a box 32 mm wide. How far has the motor turned?" }] },
  ],
};
export default video;
