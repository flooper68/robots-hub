import type { Video } from "../types";

/** The far pulley is held. The motor's side goes on turning, and the belt slides over the held one. */
export function Slip({ t }: { t: number }) {
  const Y = 235, R = 110, x1 = 330, x2 = 880, a = t * 80, run = (a * Math.PI * R) / 180;
  const Pulley = ({ x, turn }: { x: number; turn: number }) => (
    <g transform={`translate(${x} ${Y}) rotate(${turn})`}><circle r={R - 6} fill="#b9bcc2" stroke="#18191b" strokeWidth="4" /><circle r="26" fill="#ece6e1" stroke="#18191b" strokeWidth="4" /><rect x="-13" y={-R + 14} width="26" height="78" rx="13" fill="#8e1f7d" /></g>
  );
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540" style={{ fontFamily: "var(--hk)", overflow: "visible" }}>
      <Pulley x={x1} turn={a} /><Pulley x={x2} turn={0} />
      <path d={`M${x1} ${Y - R}H${x2}A${R} ${R} 0 0 1 ${x2} ${Y + R}H${x1}A${R} ${R} 0 0 1 ${x1} ${Y - R}Z`} fill="none" stroke="#f2c94c" strokeWidth="20" />
      <path d={`M${x1} ${Y - R}H${x2}A${R} ${R} 0 0 1 ${x2} ${Y + R}H${x1}A${R} ${R} 0 0 1 ${x1} ${Y - R}Z`} fill="none" stroke="#18191b" strokeWidth="5" strokeDasharray="22 40" strokeDashoffset={-run} />
      <g fontSize="28" fontWeight="700" textAnchor="middle"><text x={x1} y="430">Motor keeps turning</text><text x={x2} y="430">Held still: the belt slips</text></g>
    </svg>
  );
}

const video: Video = {
  id: "belts", kicker: "Lesson 3.3", title: "Belts",
  scenes: [
    { show: "mech:belt", say: "The motor is in one place, and the turn is needed in another. A belt can carry it across. In many washing machines a belt turns the drum.",
      acts: [{ look: { zoom: 1.1, hole: [0, 1, 0] } }] },
    { say: "Here are two pulleys, wheels with a groove round the edge. A rubber belt is stretched over both.", hold: 0.6,
      acts: [
        { look: { tag: "frame", hole: [5, -1, 0], zoom: 2.1, over: 2.2 } },
        { on: "two pulleys", label: [{ tag: "frame", hole: [2.1, -0.95, 1.6], text: "Motor's pulley", by: [-130, 100] }, { tag: "frame", hole: [7.9, -0.95, 1.6], text: "Far pulley", by: [130, 100] }] },
        { on: "A rubber belt", unlabel: true }, { on: "A rubber belt", label: { tag: "belt", text: "Belt", hole: [2, 1.47, 0], by: [0, -110] } },
      ] },
    { say: "Because it is stretched, it presses into the grooves and grips. That grip is called friction. The first pulley pulls the belt along, and the belt pulls the far pulley round.", hold: 0.8,
      acts: [{ on: "That grip", turn: { to: 360, over: 6 } }] },
    { say: "Watch the pointers. The pulleys are the same size, so both turn equally fast, and the same way.", hold: 1.4,
      acts: [{ readouts: ["Motor A", "Far pulley"] }, { on: "The pulleys are", turn: { to: 720, over: 5 } }] },
    { show: "mech:xbelt", say: "Cross the belt, and it runs from the top of one pulley to the bottom of the other. So when the top of the first goes right, the bottom of the second goes right. The far pulley turns the other way.", hold: 1.2,
      acts: [{ look: { tag: "frame", hole: [4.5, -1, 0], zoom: 2.1, over: 0.1 } }, { readouts: ["Motor A", "Far pulley"] }, { on: "So when the", turn: { to: 360, over: 8 } },
        { on: "the top of the first", label: { tag: "frame", hole: [2, 1.5, 1.6], text: "Top goes right", by: [-150, -90] } }, { on: "the bottom of the second", label: { tag: "frame", hole: [7, -1.5, 1.6], text: "Bottom goes right", by: [130, 110] } }] },
    { show: "card", card: (_, t) => <Slip t={t} />,
      say: "Friction has a limit. If something holds the far pulley, a real belt slips, and the motor keeps turning. But turns get lost, so a belt can't keep two things exactly in step.", hold: 0.6 },
    { show: "mech:xbelt", say: "Try it: open the crossed belt. Both pointers start at the top. Say first how far you have to turn the motor until they point the same way again.", hold: 1.4,
      acts: [{ look: { zoom: 1.05 } }, { tryit: "In the crossed belt, drag the motor from 0°. When do both pointers first point the same way again?" }] },
  ],
};
export default video;
