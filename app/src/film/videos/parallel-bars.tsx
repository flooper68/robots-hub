import type { Look, Video } from "../types";

const near: Look = { tag: "frame", hole: [6, 0, 0], zoom: 1.55, az: -9, el: -4 };

/** The two ways the rod fits, just past the line: pivots 6 apart, cranks 3, rod 6. Both start with everything in one line. */
function Way({ t, back }: { t: number; back: boolean }) {
  const k = Math.min(1, Math.max(0, (t - 1.2) / 3)), a = (50 * k * k * (3 - 2 * k) * Math.PI) / 180, p = [3 * Math.cos(a), 3 * Math.sin(a)];
  // the second pin is 3 from its axle and 6 from the first pin: straight across, or mirrored in the line from the first pin to the second axle
  const q = [p[0] + 6, p[1]], d = [6 - p[0], -p[1]], n = d[0] * d[0] + d[1] * d[1], s = ((q[0] - p[0]) * d[0] + (q[1] - p[1]) * d[1]) / n;
  const e = back ? [2 * (p[0] + s * d[0]) - q[0], 2 * (p[1] + s * d[1]) - q[1]] : q, X = (v: number) => 60 + v * 46, Y = (v: number) => 185 + v * 46;
  const bar = (u: number[], v: number[], c: string, w = 34) => <line x1={X(u[0])} y1={Y(u[1])} x2={X(v[0])} y2={Y(v[1])} stroke={c} strokeWidth={w} strokeLinecap="round" />;
  return (
    <svg viewBox="0 0 580 440" width="580" height="440">
      <line x1="20" y1="185" x2="560" y2="185" stroke="#18191b" strokeOpacity="0.35" strokeWidth="3" strokeDasharray="4 10" strokeLinecap="round" />
      {bar([0, 0], p, "#f2c230")}{bar([6, 0], e, "#f2c230")}{bar(p, e, "#58bfdf", 20)}
      {[p, e].map((v, i) => <circle key={i} cx={X(v[0])} cy={Y(v[1])} r="8" fill="#ece6e1" />)}
      {[0, 6].map(x => <circle key={x} cx={X(x)} cy={Y(0)} r="11" fill="#18191b" />)}
      <text x="290" y="420" textAnchor="middle" fontSize="30" fontWeight="700" fill="#18191b">{back ? "One goes down, one goes up" : "Both go down"}</text>
    </svg>
  );
}
const Ways = ({ t }: { t: number }) => <div style={{ display: "flex", gap: 48 }}><Way t={t} back={false} /><Way t={t} back /></div>;

const video: Video = {
  id: "parallel-bars", kicker: "Lesson 8.2", title: "Equal bars",
  scenes: [
    { show: "mech:pcrank", say: "On a steam locomotive, a long rod joins the big wheels, so that they all turn together. Here two yellow cranks stand for the wheels.",
      acts: [{ look: { hole: [0, 2, 0], zoom: 1.35 } }, { turn: { to: 720, over: 9, steady: true } }] },
    { say: "Both cranks are three steps long, counted from hole to hole. The rod is six, and so is the gap between the two axles.", hold: 0.6,
      acts: [
        { look: near },
        { on: "Both cranks", label: [{ tag: "c1", hole: [0, 1.5, 0.5], text: "3 steps", by: [-170, -10] }, { tag: "c2", hole: [0, 1.5, 0.5], text: "3 steps", by: [190, -10] }] },
        { on: "The rod is six", unlabel: true },
        { on: "The rod is six", label: { tag: "rod", text: "6 steps", hole: [3, 0, 0.5], by: [0, -75] } },
        { on: "and so is the gap", label: { tag: "g28", text: "Axle to axle: 6 steps", hole: [0, 0, 1], by: [0, 170] } },
      ] },
    { say: "So opposite sides are equal. That makes a parallelogram, and its opposite sides stay parallel. The cranks point the same way, and the rod stays level.", hold: 1,
      acts: [{ on: "and its opposite", readouts: true }, { on: "That makes", big: "Equal opposite sides stay parallel" }, { on: "and its opposite", turn: { to: 1050, over: 6.5 } }] },
    { say: "There is one weak place. Twice in each turn, cranks and rod lie in one line.", hold: 0.3,
      acts: [{ readouts: false }, { turn: { to: 1170, over: 3 } }] },
    { show: "card", card: (_, t) => <Ways t={t} />, say: "From here, the second crank could go on with the first, or turn back. The rod fits both ways.", hold: 1.4 },
    { show: "mech:pcrank", say: "That is why there are three gears behind. The outer two are the same size. The one between them makes both turn the same way, and takes the second crank past the line.", hold: 1.2,
      acts: [
        { reset: true }, { focus: ["g1", "g28", "g2"] },
        { on: "The outer two", label: [{ tag: "g1", hole: [-1.05, 0, 0.5], text: "20 teeth", by: [-140, -110] }, { tag: "g2", hole: [-1.05, 0, 0.5], text: "20 teeth", by: [60, -120] }] },
        { on: "The one between", unlabel: true }, { on: "The one between", label: { tag: "g28", hole: [1.17, -0.56, 0.5], text: "Middle gear", by: [0, -120] } },
        { on: "and takes", unlabel: true }, { on: "and takes", focus: ["g1", "g28", "g2", "c1", "c2", "rod"] }, { on: "and takes", turn: { to: 360, over: 3.4 } },
      ] },
    { say: "Locomotives manage without gears. They have a rod on each side, a quarter turn apart. When one is in line, the other isn't.", hold: 0.4,
      acts: [{ focus: null }, { look: { hole: [0, 2, 0], zoom: 1.35 } }, { turn: { to: 1080, over: 9, steady: true } }] },
    { say: "Try it: turn the motor slowly, and watch the middle gear. Does it turn the same way as the cranks, or the other way?", hold: 1,
      acts: [{ look: { hole: [0, 1.5, 0], zoom: 1.2 } }, { tryit: <>Turn motor A slowly. Does the middle gear turn the same way as the cranks, or the other way?<small style={{ display: "block", fontSize: 21 }}>With the parts: with both cranks up, pull the middle gear off. Turn the first crank past the line and hold the second back a little. Do they still point the same way?</small></> }] },
  ],
};
export default video;
