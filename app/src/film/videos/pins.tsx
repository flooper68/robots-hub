import type { Video } from "../types";

/** When each part of the drawing was first shown, so that it can move from there. */
const began: Record<number, number> = {};
const since = (reveal: number, t: number, n: number) => (reveal >= n ? t - (began[n] ??= t) : 0);
const ease = (k: number) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };
type P = [number, number];
const Bar = ({ a, b, c = "#8e1f7d" }: { a: P; b: P; c?: string }) => <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={c} strokeWidth="34" strokeLinecap="round" />;
const Pin = ({ at }: { at: P }) => <circle cx={at[0]} cy={at[1]} r="9" fill="#d9d9dc" stroke="#18191b" strokeWidth="3" />;
/** A push from the left, its tip at `at`. */
const Push = ({ at, o }: { at: P; o: number }) => <g opacity={o} stroke="#18191b" strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={`M${at[0] - 88} ${at[1]}H${at[0]}m-20 -17l20 17l-20 17`} /></g>;
const Text = ({ x, children, o = 1 }: { x: number; children: string; o?: number }) => <text x={x} y="512" textAnchor="middle" fontSize="28" fontWeight="700" fill="#18191b" opacity={o}>{children}</text>;

function Shapes({ r, t }: { r: number; t: number }) {
  const push = since(r, t, 2), tri = since(r, t, 3), S = 250, a = ((90 - 62 * ease(push / 2.6)) * Math.PI) / 180;
  const A: P = [190, 420], B: P = [A[0] + S, A[1]], D: P = [A[0] + S * Math.cos(a), A[1] - S * Math.sin(a)], C: P = [D[0] + S, D[1]];
  const F: P = [850, 420], G: P = [1100, 420], H: P = [975, 420 - 216.5], nudge = r >= 3 ? 10 * Math.max(0, Math.sin(tri * 4)) : 0;
  return (
    <svg viewBox="0 0 1208 540" width="1208" height="540" style={{ fontFamily: "var(--hk)" }}>
      <Bar a={D} b={C} c="#b03a9e" /><Bar a={A} b={B} c="#b03a9e" /><Bar a={A} b={D} /><Bar a={B} b={C} />
      {[A, B, C, D].map((p, i) => <Pin key={i} at={p} />)}
      <Push at={[D[0] - 26, D[1]]} o={r >= 2 ? 1 : 0} />
      <Text x={A[0] + S / 2} o={r >= 2 ? ease((push - 1.6) / 0.6) : 0}>Square: it folds</Text>
      <g opacity={r >= 3 ? ease(tri / 0.4) : 0}>
        <Bar a={F} b={G} c="#b03a9e" /><Bar a={G} b={H} /><Bar a={F} b={H} c={r >= 4 ? "#f2c94c" : undefined} />
        {[F, G, H].map((p, i) => <Pin key={i} at={p} />)}
        <Push at={[H[0] - 36 + nudge, H[1]]} o={1} />
        <Text x={975}>Triangle: it can't</Text>
      </g>
    </svg>
  );
}

const video: Video = {
  id: "pins", kicker: "Lesson 1.1", title: "One pin or two",
  scenes: [
    { show: "mech:joint", say: "In a machine, some parts have to turn, and others have to hold still. The pins between them decide which.",
      acts: [{ look: { zoom: 1.05 } }] },
    { say: "Two magenta beams are pinned to one black arm. The left beam hangs on one pin. The right beam is held by two.", hold: 0.6,
      acts: [
        { on: "The left beam", label: { tag: "hinge", text: "One pin", by: [-120, -120] } },
        { on: "The right beam", label: { tag: "lock", text: "Two pins", by: [110, -120] } },
      ] },
    { say: "Now the motor turns the arm. The left beam turns on its pin and keeps hanging down. The right beam goes with the arm.", hold: 0.8,
      acts: [
        { on: "Now the motor", turn: { to: 45, over: 3 } },
        { on: "The left beam", label: { tag: "hinged", text: "Keeps hanging down", by: [-190, 40] } },
        { on: "The right beam", label: { tag: "locked", text: "Goes with the arm", by: [170, -70] } },
      ] },
    { say: "Why can't the right beam turn on the arm? To turn on one pin, it would have to move the other. The arm holds that one still. So one pin is a hinge, and two pins are a lock.", hold: 0.8,
      acts: [
        { look: { tag: "lock", zoom: 1.9 } }, { focus: ["arm", "locked", "lock1", "lock"] },
        { on: "To turn on one pin", label: { tag: "lock1", hole: [0, 0, 0.5], text: "To turn on this one", by: [-190, 60] } },
        { on: "it would have to", label: { tag: "lock", hole: [0, 0, 0.5], text: "This one has to move", by: [190, -70] } },
        { on: "So one pin", big: "One pin = a hinge.  Two pins = a lock." },
      ] },
    { say: "Go all the way round. At the one pin the bend keeps changing. At the two pins it stays at zero.", hold: 1.6,
      acts: [{ focus: null }, { look: { zoom: 0.92, hole: [0, 0.8, 0] } }, { readouts: true }, { turn: { to: 360, over: 7 } }] },
    { show: "card", card: (reveal, t) => <Shapes r={reveal} t={t} />,
      say: "Here are four beams with one pin in each corner. Push, and the square folds over. Three beams make a triangle, and it stays. To lean over like the square, its left beam would have to get longer. It can't.", hold: 1,
      acts: [{ on: "Push, and", reveal: 2 }, { on: "Three beams", reveal: 3 }, { on: "its left beam", reveal: 4 }] },
    { show: "mech:joint", say: "Try it: run the program called shake it. Say first which magenta beam will go on swinging when the motor has stopped.", hold: 1.2,
      acts: [{ look: { zoom: 1 } }, { tryit: "Run the program “Shake it”. Which magenta beam goes on swinging when the motor has stopped?" }] },
  ],
};
export default video;
