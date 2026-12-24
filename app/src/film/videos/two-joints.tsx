import type { Video } from "../types";

/** The arm as a drawing, to scale: the tip is `d` mm from the shoulder, towards (100, 30), and both beams are 64 mm. `at`: 1 the line, 2 the beams, 3 the equal angles, 4 the slope of the line and the two answers. */
const D = Math.hypot(100, 30);
function Triangle({ at, d = D }: { at: number; d?: number }) {
  const S = 4.6, O = { x: 330, y: 372 }, rad = Math.PI / 180, middle = Math.atan2(30, 100), half = Math.acos(d / 128);
  const pt = (r: number, a: number, from = O) => ({ x: from.x + r * Math.cos(a), y: from.y - r * Math.sin(a) }), tip = pt(d * S, middle), elbow = pt(64 * S, middle + half);
  const arc = (c: { x: number; y: number }, from: number, to: number, r: number) => { const p = pt(r, from, c), q = pt(r, to, c); return `M${p.x} ${p.y} A${r} ${r} 0 0 0 ${q.x} ${q.y}`; };
  const angle = (c: { x: number; y: number }, a: number) => { const p = pt(200, a, c); return <text x={p.x} y={p.y + 9} textAnchor="middle">{(half / rad).toFixed(1)}°</text>; };
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540" style={{ overflow: "visible" }} fontWeight="600" fontSize="25" fill="#18191b" strokeLinecap="round">
      <line x1={O.x - 90} y1={O.y} x2={O.x + 700} y2={O.y} stroke="#cfc7c0" strokeWidth="3" />
      {at >= 2 && <><line x1={O.x} y1={O.y} x2={elbow.x} y2={elbow.y} stroke="#a3218e" strokeWidth="24" /><line x1={elbow.x} y1={elbow.y} x2={tip.x} y2={tip.y} stroke="#2a9fc4" strokeWidth="24" />
        <text x={(O.x + elbow.x) / 2 - 34} y={(O.y + elbow.y) / 2 - 8} textAnchor="end">Upper arm, 64 mm</text><text x={(tip.x + elbow.x) / 2 + 20} y={(tip.y + elbow.y) / 2 - 32}>Forearm, 64 mm</text></>}
      <line x1={O.x} y1={O.y} x2={tip.x} y2={tip.y} stroke="#18191b" strokeWidth="4" strokeDasharray="12 11" />
      <text x={O.x + (tip.x - O.x) * 0.6} y={O.y + (tip.y - O.y) * 0.6 + 44}>{Math.round(d)} mm apart</text>
      {at >= 3 && <g fill="#b5560b" fontSize="28"><path d={arc(O, middle, middle + half, 100)} fill="none" stroke="#b5560b" strokeWidth="6" /><path d={arc(tip, Math.PI + middle - half, Math.PI + middle, 100)} fill="none" stroke="#b5560b" strokeWidth="6" />{angle(O, middle + half / 2)}{angle(tip, Math.PI + middle - half / 2)}</g>}
      {at >= 4 && <><path d={arc(O, 0, middle, 175)} fill="none" stroke="#18191b" strokeWidth="4" /><text x={O.x + 192} y={O.y - 14}>16.7°</text>
        <text x={O.x + 150} y={O.y + 84} fill="#a3218e">Upper arm: 16.7° + 35.3° = 52°</text><text x={O.x + 150} y={O.y + 124} fill="#1f7f9f">Forearm: 16.7° − 35.3° ≈ −19°, so it points down</text></>}
      {[O, tip].map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="11" fill="#f2c94c" stroke="#18191b" strokeWidth="4" />)}
      {at >= 2 && <circle cx={elbow.x} cy={elbow.y} r="8" fill="#fff" stroke="#18191b" strokeWidth="4" />}
      <text x={O.x} y={O.y + 44} textAnchor="middle">Shoulder</text><text x={tip.x + 26} y={tip.y + 8}>{Math.abs(d - D) < 0.1 ? "Tip: 100 mm across, 30 mm up" : "Tip"}</text>
    </svg>
  );
}
/** Out to 117 mm and back, while the words are about the distance. */
const reach = (t: number) => { const s = (k: number) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); }; return D + (117 - D) * (s((t - 0.3) / 2.6) - s((t - 5.2) / 1.6)); };

const POINT = `from hub import port
import math, motor, runloop

async def main():
    x, y = 100, 30
    d = math.sqrt(x * x + y * y)
    middle = math.degrees(math.atan2(y, x))
    half = math.degrees(math.acos(d / 128))
    await motor.run_to_absolute_position(port.A, round(90 - middle - half) % 360, 30)
    await motor.run_to_absolute_position(port.B, round(middle - half) % 360, 30)

runloop.run(main())`;

const video: Video = {
  id: "two-joints", kicker: "Lesson 14.1", title: "Two joints",
  scenes: [
    { show: "mech:arm2", say: "This arm has two joints, a shoulder and an elbow. One motor turns the upper arm, and one turns the forearm.", hold: 0.4,
      acts: [
        { look: { zoom: 1.0, over: 0.1 } }, { on: "a shoulder", label: { tag: "upper", text: "Shoulder", hole: [2, 0, 0], by: [-190, 30] } }, { on: "an elbow", label: { tag: "fore", text: "Elbow", hole: [4, 0, 0.55], by: [-150, -20] } },
      ] },
    { say: "Turn only the shoulder, and the tip goes along a circle. Turn only the forearm, and it goes along another one, round the elbow.", hold: 0.5,
      acts: [
        { on: "Turn only the shoulder", label: { tag: "tip", text: "Tip", by: [110, -80] } }, { on: "Turn only the shoulder", turn: { port: "A", to: 40, over: 2.8 } },
        { on: "Turn only the forearm", turn: { port: "B", to: -35, over: 3.2 } },
      ] },
    { say: "So two angles decide where the tip is. But a robot needs it the other way round. It knows the point, and has to find the angles.", hold: 0.5,
      acts: [{ readouts: true }, { on: "But a robot", turn: { port: "A", to: 0, over: 2.5 } }, { on: "But a robot", turn: { port: "B", to: 0, over: 2.5 } }] },
    { show: "card", card: reveal => <Triangle at={reveal} />, say: "Draw a line from the shoulder to the point. The two beams are equally long, so they make a triangle with two equal sides. Then these two angles are equal as well.", hold: 0.5,
      acts: [{ on: "The two beams", reveal: 2 }, { on: "Then these two", reveal: 3 }] },
    { show: "card", card: (r, t) => <Triangle at={2 + r} d={reach(t)} />, say: "The further away the point, the flatter the triangle and the smaller the angles. Python has a function for this angle, called arc cosine. The line slopes up by about seventeen degrees. The upper arm stands above the line, so add the angle. The forearm comes down to it, so take the angle away.", hold: 0.5,
      acts: [{ on: "The line slopes", big: null }, { on: "The line slopes", reveal: 2 }, { on: "Python has", big: <>angle = acos(distance ÷ 128 mm) <small>128 mm is both beams together</small></> }] },
    { show: "mech:arm2", say: "Now ask for that point, a hundred millimetres across and thirty up. The program finds both angles, and turns one motor, then the other.", hold: 1.8,
      acts: [{ look: { zoom: 1.0, over: 0.1 } }, { readouts: true }, { on: "The program finds", program: POINT }] },
    { say: "Try it: in the program “Go to three points”, change the point fifty, eighty to a hundred and thirty, zero. Why can't the arm get there?", hold: 1,
      acts: [{ readouts: false }, { look: { zoom: 0.88 } }, { tryit: <>In “Go to three points”, change <code>(50, 80)</code> to <code>(130, 0)</code>. Why can't it get there?</> }] },
  ],
};
export default video;
