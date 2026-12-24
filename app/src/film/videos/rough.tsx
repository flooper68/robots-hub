import type { Video } from "../types";

/** Three wheels on one stiff beam, seen from the side. The ground lifts the middle one, and the beam stands on that and on the rear one. */
function Stiff({ t }: { t: number }) {
  const k = Math.min(1, Math.max(0, (t - 3.6) / 2.4)), up = 60 * k * k * (3 - 2 * k), ground = 335, R = 46, X = [240, 600, 960], y = [0, up, up * 2].map(h => ground - R - h);
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540" fontWeight="600" fontSize="26" fill="#18191b">
      <path d={`M60 ${ground} H470 Q540 ${ground} 560 ${ground - up} H640 Q660 ${ground} 730 ${ground} H1150`} fill="none" stroke="#a39c95" strokeWidth="8" strokeLinecap="round" />
      <line x1={X[0]} y1={y[0]} x2={X[2]} y2={y[2]} stroke="#a3218e" strokeWidth="22" strokeLinecap="round" />
      {X.map((x, i) => <g key={x}><circle cx={x} cy={y[i]} r={R} fill="#18191b" /><circle cx={x} cy={y[i]} r={R * 0.55} fill="#fff" /></g>)}
      {k >= 1 && <><line x1={X[2]} y1={y[2] + R + 6} x2={X[2]} y2={ground - 8} stroke="#b42318" strokeWidth="4" /><text x={X[2] + 20} y={ground - 50} fill="#b42318">In the air</text></>}
      <text x={X[0]} y={y[0] - 80} textAnchor="middle">One stiff beam</text>
    </svg>
  );
}

const video: Video = {
  id: "rough", kicker: "Lesson 13.2", title: "Rough ground",
  scenes: [
    { show: "card", card: (_, t) => <Stiff t={t} />, say: "A wheel can only carry and push while it touches the ground. With three wheels on one stiff beam, a bump under the middle one leaves another in the air.", hold: 0.8 },
    { show: "mech:bogie", say: "So this frame has a hinge. The light blue beam, called a bogie, carries two wheels. The magenta beam, the rocker, holds the bogie by its middle and carries the third.", hold: 0.6,
      acts: [
        { look: { zoom: 1.3, hole: [2.2, 3, 0], over: 0.1 } },
        { on: "The light blue beam", label: { tag: "bogie", text: "Bogie", hole: [1, 0, 0], by: [-130, 130] } }, { on: "The magenta beam", label: { tag: "rocker", text: "Rocker", hole: [8, 0, 0], by: [130, 120] } },
      ] },
    { say: "The yellow beams are the ground. Now lift it under the middle wheel. The bogie tilts one way, the rocker the other, and the outer wheels stay down.", hold: 0.7,
      acts: [{ on: "The yellow beams", label: { tag: "arm", text: "Ground", hole: [2, 0, 0.5], by: [-40, 170] } }, { on: "Now lift", readouts: ["Rear, middle, front wheel"] }, { on: "Now lift", turn: { to: 24, over: 4.5 } }] },
    { say: "No spring does this. The motor below only moves the ground. The two parts can turn at the hinge, so the weight presses every wheel down onto the ground.", hold: 0.6,
      acts: [{ look: { tag: "bogie", hole: [5, 3.2, 0], zoom: 1.65 } }, { on: "The two parts", label: { tag: "rocker", text: "Hinge", hole: [0, 0, 0.55], by: [-230, 90] } }] },
    { say: "The body, the frame on top, gains too. The middle wheel went up eighteen millimetres. The hinge is halfway along the bogie, so it went up nine. The front wheel didn't rise at all. The body rests a third of the way from the hinge to that wheel. So it loses a third of the nine, and goes up only six.", hold: 2,
      acts: [
        { look: { zoom: 1.3, hole: [2.2, 3, 0], az: 20 } }, { label: { tag: "body", text: "Body", hole: [2, -5.4, 0], by: [-190, -40] } }, { on: "The middle wheel", unlabel: true }, { on: "The body rests", readouts: ["Rear, middle, front wheel", "Body at the pivot"] },
        { on: "The middle wheel", label: { tag: "middle", text: "18 mm up", by: [120, -120] } }, { on: "The hinge", unlabel: true }, { on: "The hinge", label: { tag: "rocker", text: "9 mm up", hole: [0, 0, 0.55], by: [-150, 130] } },
        { on: "The front wheel didn", label: { tag: "front", text: "0 mm", by: [120, -60] } }, { on: "The body rests", unlabel: true }, { on: "The body rests", label: { tag: "body", text: "6 mm up", hole: [2, -5.4, 0], by: [150, 60] } }, { on: "So it loses", big: <>18 ÷ 2 = 9, 9 − 3 = 6 mm <small>Here the body goes up a third as far as the middle wheel</small></> },
      ] },
    { say: "Rovers on Mars drive like this, with a rocker and a bogie on each side.", hold: 0.6,
      acts: [{ turn: { to: 0, over: 3 } }] },
    { say: "Try it: lower the ground by hand until the middle wheel is twelve millimetres down. How far does the body sink?", hold: 0.7,
      acts: [{ look: { zoom: 1.05, hole: [1.5, 0.5, 0] } }, { tryit: "Lower the ground until the middle wheel is 12 mm down. How far does the body sink?" }] },
  ],
};
export default video;
