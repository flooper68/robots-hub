import type { Video } from "../types";

const cross = (r: number, w: number) => `M${-w} ${-r}H${w}V${-w}H${r}V${w}H${w}V${r}H${-w}V${w}H${-r}V${-w}H${-w}Z`;
/** The end of an axle in a cross hole and in a round one. The axle turns the same way in both. */
function Holes({ r, t }: { r: number; t: number }) {
  const a = -t * 40, Part = ({ x, round }: { x: number; round?: boolean }) => (
    <g transform={`translate(${x} 225)`}>
      <g transform={`rotate(${round ? 0 : a})`}>
        <rect x="-85" y="-85" width="170" height="285" rx="85" fill="#f2c94c" stroke="#18191b" strokeWidth="4" />
        <circle cy="118" r="46" fill="#ece6e1" stroke="#18191b" strokeWidth="4" />
        {round ? <circle r="50" fill="#ece6e1" stroke="#18191b" strokeWidth="4" /> : <path d={cross(50, 19)} fill="#ece6e1" stroke="#18191b" strokeWidth="4" />}
      </g>
      <path transform={`rotate(${a})`} d={cross(45, 14)} fill="#c4201c" />
    </g>
  );
  const Text = ({ x, a: top, b }: { x: number; a: string; b: string }) => <><text x={x} y="478" textAnchor="middle" fontSize="30" fontWeight="700">{top}</text><text x={x} y="512" textAnchor="middle" fontSize="25">{b}</text></>;
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540" style={{ fontFamily: "var(--hk)", overflow: "visible" }}>
      <Part x={330} /><Text x={330} a="Cross hole" b="turns with the axle" />
      <g opacity={r >= 2 ? 1 : 0}><Part x={880} round /><Text x={880} a="Round hole" b="stays where it is" /></g>
    </svg>
  );
}

const video: Video = {
  id: "axles", kicker: "Lesson 1.2", title: "Axles and bearings",
  scenes: [
    { show: "mech:bearing", say: "An axle is a rod that carries a turn along. The red one here goes from the motor on the left to the long yellow arm on the right.", hold: 0.6,
      acts: [
        { turn: { to: 360, over: 8 } },
        { on: "from the motor", label: { tag: "motor", text: "Motor", by: [-60, -190] } },
        { on: "to the long", label: { tag: "arm", text: "Arm", by: [130, -60] } },
      ] },
    { show: "card", card: (reveal, t) => <Holes r={reveal} t={t} />,
      say: "Seen from its end, the axle is a cross. In a cross hole it pushes against the walls, so the part has to turn too. In a round hole there is nothing to push against. The axle turns, and the part stays.", hold: 1,
      acts: [{ on: "In a round hole", reveal: 2 }] },
    { show: "mech:bearing", say: "The arm has a cross hole. The short beam in the middle has a round one. The axle turns twice. The arm goes round with it, and the short beam stays hanging.", hold: 1,
      acts: [
        { look: { zoom: 1.35, hole: [1.5, 0, 0] } }, { reset: true }, { readouts: true },
        { on: "The arm has", label: { tag: "arm", text: "Cross hole", hole: [0, 3, 0.5], by: [120, 70] } },
        { on: "The short beam", label: { tag: "loose", text: "Round hole", hole: [0, 0, 0], by: [-40, -170] } },
        { on: "The axle turns", turn: { to: 720, over: 5.5 } },
      ] },
    { say: "The two upright beams have round holes too. A hole that carries an axle is called a bearing. In one, the axle could tilt. Two, well apart, keep it straight.", hold: 0.6,
      acts: [
        { readouts: false }, { focus: ["left", "right", "axle"] },
        { on: "A hole that", label: [{ tag: "left", text: "Bearing", hole: [0, 4, 0], by: [-90, -130] }, { tag: "right", text: "Bearing", hole: [0, 4, 0], by: [90, -130] }] },
      ] },
    { say: "But a round hole doesn't stop an axle from sliding out, end first. So a small ring, a bush, sits on the axle outside each bearing.", hold: 0.8,
      acts: [
        { focus: null }, { look: { zoom: 1.4, hole: [1, 0.5, 0] } },
        { on: "So a small", label: [{ tag: "stopL", text: "Bush", hole: [-0.4, 0.3, 0], by: [-110, -110] }, { tag: "stopR", text: "Bush", hole: [-0.4, 0.3, 0], by: [110, -110] }] },
        { on: "outside each", big: <>Cross hole: turns with the axle.  Round hole: the axle turns in it. <small>A bush at each end: the axle can’t slide out.</small></> },
      ] },
    { say: "Try it: run the program called quarter turns. The arm starts pointing up. Say first where the arm and the short beam will point at the second stop.", hold: 1.4,
      acts: [{ focus: null }, { look: { zoom: 1.02 } }, { tryit: "Run the program “Quarter turns”. Where will the arm and the short beam point at the second stop?" }] },
  ],
};
export default video;
