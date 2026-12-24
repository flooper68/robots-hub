import type { Act, Video } from "../types";

/** Moves the drawing from one number to another, starting at these words. */
const sweep = (on: string, from: number, to: number, over: number): Act[] => Array.from({ length: Math.round(over * 30) + 1 }, (_, i, a = Math.round(over * 30)) => { const x = i / a; return { on, wait: x * over, reveal: from + (to - from) * x * x * (3 - 2 * x) }; });

/** The four sides, pin to pin, in the model's own proportions: arms of 8 steps, uprights of 4. `path` adds the way the tray goes. */
const Sides = ({ deg, same = 0, parallel = 0, path }: { deg: number; same?: number; parallel?: number; path?: boolean }) => {
  const S = 42, a = (deg * Math.PI) / 180, X = path ? 400 : 250, Y = 478, ex = X + 8 * S * Math.cos(a), ey = Y - 8 * S * Math.sin(a), H = 4 * S, ink = "#18191b", arm = "#2569c2", side = "#f2c94c";
  const bar = (x1: number, y1: number, x2: number, y2: number, c: string) => <><line x1={x1} y1={y1} x2={x2} y2={y2} stroke={ink} strokeWidth="30" strokeLinecap="round" /><line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth="23" strokeLinecap="round" /></>;
  const text = { fontSize: 28, fontWeight: 700, fill: ink } as const, mx = (X + ex) / 2, my = (Y + ey) / 2;
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540" fontFamily="inherit">
      {path && <>
        <line x1={X + 8 * S} y1={Y} x2={X + 8 * S} y2={Y - 7.6 * S} stroke={ink} strokeOpacity=".45" strokeWidth="4" strokeDasharray="4 10" strokeLinecap="round" />
        <text x={X + 8 * S + 24} y={Y - 7.1 * S} {...text} fill="#4a4d53">Straight up</text>
      </>}
      {[-1, 0, 1, 2, 3, 4].map(i => <line key={i} x1={X - 16} y1={Y - i * S * 0.8 - 10} x2={X - 40} y2={Y - i * S * 0.8 + 12} stroke={ink} strokeOpacity=".4" strokeWidth="4" />)}
      <line x1={ex} y1={ey + 1} x2={ex + 3 * S} y2={ey + 1} stroke={ink} strokeWidth="16" strokeLinecap="round" />
      {bar(X, Y, X, Y - H, side)}{bar(ex, ey, ex, ey - H, side)}{bar(X, Y, ex, ey, arm)}{bar(X, Y - H, ex, ey - H, arm)}
      {path && deg > 1 && <path d={`M ${X + 8 * S} ${Y} A ${8 * S} ${8 * S} 0 0 0 ${ex} ${ey}`} fill="none" stroke="#e5484d" strokeWidth="8" strokeLinecap="round" />}
      {[[X, Y], [X, Y - H], [ex, ey], [ex, ey - H]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8" fill="#fff" stroke={ink} strokeWidth="4" />)}
      <text x={X - 56} y={Y - H / 2 + 10} textAnchor="end" {...text}>Frame</text>
      {!path && <>
        <text x={mx} y={my - H - 30} textAnchor="middle" {...text} transform={`rotate(${-deg} ${mx} ${my - H - 30})`}>Upper arm</text>
        <text x={mx} y={my + 50} textAnchor="middle" {...text} transform={`rotate(${-deg} ${mx} ${my + 50})`}>Lower arm</text>
        <text x={ex + 30} y={ey - H / 2 - 4} {...text}>Upright</text>
      </>}
      <text x={ex + (path ? 2 : 1.75) * S} y={ey + (path ? -20 : 44)} textAnchor="middle" {...text} stroke="#ebe6df" strokeWidth={path ? 8 : 0} paintOrder="stroke">Tray</text>
      {!path && <>
        <g opacity={same}><rect x="850" y="190" width="54" height="16" rx="8" fill={arm} /><rect x="850" y="214" width="54" height="16" rx="8" fill={arm} /><text x="924" y="220" {...text}>same length</text>
          <rect x="850" y="262" width="54" height="16" rx="8" fill={side} stroke={ink} strokeWidth="2" /><rect x="850" y="286" width="54" height="16" rx="8" fill={side} stroke={ink} strokeWidth="2" /><text x="924" y="292" {...text}>same length</text></g>
        <text x="850" y="362" opacity={parallel} {...text}>So they stay parallel</text>
      </>}
    </svg>
  );
};

const ARM = ["lower", "upper", "upright", "tray", "frame"], SCISSOR = ["a1", "b1", "a2", "b2", "lock", "slider", "slider2", "platform", "platLow", "platHigh", "platEnd"];

const video: Video = {
  id: "lifting", kicker: "Lesson 6.3", title: "Lifting without tilting",
  scenes: [
    { show: "mech:parallel", say: "Fix a tray to the end of one arm, swing the arm up, and everything slides off. This arm goes up, and its tray stays level.",
      acts: [{ look: { zoom: 0.92, hole: [0, 2.5, 0], over: 0.1 } }, { on: "This arm goes", turn: { to: -60, over: 3 } }, { on: "This arm goes", wait: 3.6, turn: { to: 0, over: 2 } }], hold: 2.4 },
    { say: "There are two arms, equally long, one straight above the other. An upright joins their ends, and the tray is fixed to the upright.", hold: 0.8,
      acts: [
        { look: { tag: "frame", hole: [4.5, -1, 0], zoom: 1.6 } }, { focus: ARM },
        { on: "There are two", label: [{ tag: "upper", text: "Upper arm", by: [-60, -130] }, { tag: "lower", text: "Lower arm", by: [-40, 150] }] },
        { on: "An upright", unlabel: true }, { on: "An upright", label: { tag: "upright", hole: [0, 2, 0], text: "Upright", by: [170, -90] } }, { on: "and the tray", label: { tag: "tray", text: "Tray", by: [90, 130] } },
      ] },
    { show: "card", say: "With the frame, they make a shape with four sides, a parallelogram. Its opposite sides are equally long. That is why they stay parallel, however it leans.", hold: 1,
      card: k => <Sides deg={Math.max(0, k - 1) * 40} same={Math.min(1, k)} parallel={Math.min(1, Math.max(0, k - 1) * 3)} />,
      acts: [{ reveal: 0 }, ...sweep("Its opposite", 0, 1, 0.5), ...sweep("That is why", 1, 2, 3.4)] },
    { show: "mech:parallel", say: "The frame never tilts. The upright is the side opposite the frame, so it can't tilt either. And the tray stays level.", hold: 1.4,
      acts: [
        { look: { tag: "frame", hole: [5, 1.6, 0], zoom: 1.15, over: 0.1 } }, { focus: ARM }, { readouts: ["Arm angle", "Tray tilt"] }, { on: "The frame never", label: { tag: "frame", hole: [-3, 0, 0], text: "Frame", by: [-120, 100] } },
        { on: "The upright is", label: { tag: "upright", hole: [0, 2, 0], text: "Upright", by: [150, -40] } }, { on: "The upright is", turn: { to: -60, over: 5 } },
      ] },
    { show: "card", say: "But the tray doesn't go straight up. The ends of the arms move in a circle, so it swings in towards the frame as it rises.", hold: 1.2,
      card: k => <Sides deg={k} path />, acts: [{ reveal: 0 }, ...sweep("The ends of", 0, 60, 5)] },
    { show: "mech:scissor", say: "A scissor lift does go straight up. Its crossed arms are equally long and lean by the same angle. So both ends of the platform are always at the same height.", hold: 0.6,
      acts: [{ look: { zoom: 1, hole: [0, 4, 0], over: 0.1 } }, { focus: SCISSOR }, { turn: { to: 20, over: 1.4 } }, { on: "Its crossed arms", turn: { to: -20, over: 7 } }] },
    { show: "mech:parallel", say: "Try it: the arms are sixty-four millimetres long, from pin to pin. At which angle has the tray gone up by half of that?", hold: 1.4,
      acts: [{ look: { zoom: 1, over: 0.1 } }, { readouts: ["Arm angle", "Tray raised"] }, { tryit: "Raise the tray by 32 mm, half the arms' length from pin to pin. At which arm angle is that?" }] },
  ],
};
export default video;
