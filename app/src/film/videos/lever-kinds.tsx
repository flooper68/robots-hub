import type { Video } from "../types";

const began: Record<number, number> = {};
const since = (reveal: number, t: number, n: number) => (reveal >= n ? t - (began[n] ??= t) : 0);
const ease = (k: number) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };

/** The model's lever, 60 pixels to a hole: pushed at hole 1, loaded at hole 10. The pivot moves from hole 7 to hole 4, then the push goes 10 mm down. */
function Moved({ r, t }: { r: number; t: number }) {
  const U = 60, X = (h: number) => 274 + U * h, Y = 235, p = 7 - 3 * ease(since(r, t, 2) / 1.8), a = Math.asin(10 / 24) * ease(since(r, t, 3) / 2.6);
  const at = (h: number) => [X(p) + (h - p) * U * Math.cos(a), Y - (h - p) * U * Math.sin(a)] as const, e = at(1), l = at(10), still = r >= 2 && since(r, t, 2) > 1.8;
  const Arm = ({ from, to, n }: { from: number; to: number; n: string }) => <g stroke="#18191b" strokeWidth="3"><path d={`M${X(from) + 4} 465H${X(to) - 4}M${X(from)} 452v26M${X(to)} 452v26`} /><text x={(X(from) + X(to)) / 2} y="508" textAnchor="middle" fontSize="28" fontWeight="700" fill="#18191b" stroke="none">{n}</text></g>;
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540" style={{ fontFamily: "var(--hk)", overflow: "visible" }}>
      <path d={`M${X(p) - 42} 430L${X(p)} ${Y}L${X(p) + 42} 430Z`} fill="#2b8fb3" stroke="#2b8fb3" strokeWidth="26" strokeLinejoin="round" />
      <path d={`M${l[0]} ${l[1]}V${l[1] + 78}`} stroke="#d9a900" strokeWidth="22" strokeLinecap="round" />
      <circle cx={l[0]} cy={l[1] + 112} r="44" fill="#2d2f33" /><circle cx={l[0]} cy={l[1] + 112} r="24" fill="#b9bcc2" />
      <g transform={`translate(${X(p)} ${Y}) rotate(${(-a * 180) / Math.PI})`}>
        <rect x={-p * U - 28} y="-28" width={10 * U + 56} height="56" rx="28" fill="#8e1f7d" />
        {Array.from({ length: 11 }, (_, h) => <circle key={h} cx={(h - p) * U} r="15" fill="#ece6e1" />)}
      </g>
      <circle cx={X(p)} cy={Y} r="15" fill="#f2c94c" stroke="#18191b" strokeWidth="4" />
      <path d={`M${e[0]} ${e[1] - 140}V${e[1] - 38}m-19 -22l19 22l19 -22`} fill="none" stroke="#18191b" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <text x={e[0]} y={e[1] - 156} textAnchor="middle" fontSize="28" fontWeight="700">Push</text>
      {r < 2 ? <><Arm from={1} to={7} n="6 holes" /><Arm from={7} to={10} n="3 holes" /></> : still ? <><Arm from={1} to={4} n="3 holes" /><Arm from={4} to={10} n="6 holes" /></> : null}
      {r >= 3 && <g opacity={ease((since(r, t, 3) - 1.8) / 0.6)} fontSize="28" fontWeight="700"><text x={e[0] - 48} y={e[1] + 82} textAnchor="middle">10 mm down</text><text x={l[0] + 48} y={l[1] + 6}>20 mm up</text></g>}
    </svg>
  );
}

/** Where the pivot is: near the load, or near the push. Both rock slowly. */
function Kinds({ r, t }: { r: number; t: number }) {
  const One = ({ x, p, name, gain, oar }: { x: number; p: number; name: string; gain: string; oar?: boolean }) => {
    const a = ((1 - Math.cos(t * 1.5)) / 2) * 13, L = 440, px = x + p * L, end = (d: number) => [px + (d - p) * L * Math.cos((a * Math.PI) / 180), 230 - (d - p) * L * Math.sin((a * Math.PI) / 180)], e = end(0.03), l = end(0.97);
    return (
      <g>
        <path d={`M${px - 32} 350L${px} 240L${px + 32} 350Z`} fill="#2b8fb3" stroke="#2b8fb3" strokeWidth="18" strokeLinejoin="round" />
        {oar ? <line x1={end(0.78)[0]} y1={end(0.78)[1]} x2={end(1.06)[0]} y2={end(1.06)[1]} stroke="#8e1f7d" strokeWidth="62" strokeLinecap="round" /> : <rect x={l[0] - 38} y={l[1] - 90} width="76" height="76" rx="8" fill="#2d2f33" />}
        <line x1={end(0)[0]} y1={end(0)[1]} x2={end(1)[0]} y2={end(1)[1]} stroke="#8e1f7d" strokeWidth="30" strokeLinecap="round" />
        <circle cx={px} cy="230" r="10" fill="#f2c94c" stroke="#18191b" strokeWidth="3" />
        <path d={`M${e[0]} ${e[1] - 110}V${e[1] - 24}m-17 -20l17 20l17 -20`} fill="none" stroke="#18191b" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        <g textAnchor="middle" fontSize="28"><text x={x + L / 2} y="430" fontSize="34" fontWeight="700">{name}</text><text x={x + L / 2} y="470">{gain}</text></g>
      </g>
    );
  };
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540" style={{ fontFamily: "var(--hk)", overflow: "visible" }}>
      {r >= 2 && <One x={80} p={0.78} name="Crowbar" gain="Pivot near the load: more force" />}
      {r >= 3 && <One oar x={660} p={0.22} name="Oar" gain="Pivot near your hands: more distance" />}
    </svg>
  );
}

const video: Video = {
  id: "lever-kinds", kicker: "Lesson 2.1", title: "Force or distance",
  scenes: [
    { show: "mech:lever", say: "A lever is a bar that swings on one fixed point, the pivot. It can give you more force, or more distance. Where the pivot is decides which.", hold: 0.3,
      acts: [{ look: { zoom: 1.2 } }, { on: "the pivot", label: { tag: "pivot", text: "Pivot", by: [60, -150] } }] },
    { say: "The motor pushes down on the left, six holes from the pivot. The wheel, the load, hangs on the right, three holes from it.", hold: 0.4,
      acts: [
        { on: "The motor pushes", label: { tag: "lever", hole: [1, 0, 0], text: "Push: 6 holes away", by: [-70, 170] } },
        { on: "The wheel, the load", label: { tag: "load", hole: [0, 0, 1], text: "Load: 3 holes away", by: [150, 150] } },
      ] },
    { say: "Push. The long side goes down twenty millimetres. The wheel comes up ten.", hold: 0.6,
      acts: [{ readouts: ["Long side down", "Load up"] }, { on: "Push", turn: { to: 49, over: 4 } }] },
    { say: "The bar turns as one piece. So the end that is twice as far from the pivot moves twice as far. What the wheel loses in distance, it gains in force. A long, light push here becomes a short, strong one there.", hold: 0.6,
      acts: [
        { readouts: false }, { turn: { to: 0, over: 2.5 } }, { on: "So the end", turn: { to: 49, over: 4 } },
        { on: "A long, light", big: <>6 ÷ 3 = 2 <small>Half the distance, twice the force</small></> },
      ] },
    { show: "card", card: (reveal, t) => <Moved r={reveal} t={t} />,
      say: "Here is the same lever as a drawing. Move the pivot three holes towards the push. Now ten millimetres down lifts the wheel twenty. You gain distance, but you have to push twice as hard as the wheel weighs.", hold: 1.2,
      acts: [{ on: "Move the pivot", reveal: 2 }, { on: "Now ten", reveal: 3 }] },
    { show: "card", card: (reveal, t) => <Kinds r={reveal} t={t} />,
      say: "A crowbar has its pivot close to the load, for force. An oar has it close to your hands, so the blade moves further than they do.", hold: 0.7,
      acts: [{ reveal: 2 }, { on: "An oar", reveal: 3 }] },
    { show: "mech:lever", say: "Try it: run the program called four small pushes. Each moves the long side down about five millimetres. Say first how far the wheel comes up each time.", hold: 1.2,
      acts: [{ look: { zoom: 1.05 } }, { reset: true }, { tryit: "Run the program “Four small pushes”. Each is about 5 mm down. How far does the wheel come up?" }] },
  ],
};
export default video;
