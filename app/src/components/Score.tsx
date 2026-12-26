import { useEffect, useState } from "react";
import type { NoteDef } from "../projects/types";
import { audible } from "../sim/hub";
import type { World } from "../sim/World";

/** How many seconds back the strip shows. */
const SPAN = 4, W = 260, ROW = 22, LEFT = 60, END = W - 12;

/** The knocks of the last seconds, a row for each drum. They come in on the right and move left, so what was at the same time is one above the other. */
export function Score({ world }: { world: World }) {
  const list = world.project.drums!, now = world.drums!.now, knocks = world.drums!.knocks, H = list.length * ROW + 8;
  const says = list.map((d, i) => `${d.name} ${world.drums!.times(i).length}`).join(", ");
  return (
    <svg className="score" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Knocks: ${says}`}>
      {list.map((d, i) => {
        const y = 4 + (i + 0.5) * ROW;
        return (
          <g key={d.name}>
            <text x={10} y={y + 4}>{d.name}</text>
            <line x1={LEFT} x2={END} y1={y} y2={y} />
            {knocks.filter(k => k.drum === i && now - k.t < SPAN).map(k => <circle key={k.t} cx={END - ((now - k.t) / SPAN) * (END - LEFT)} cy={y} r={now - k.t < 0.12 ? 7 : 5} fill={d.color} />)}
          </g>
        );
      })}
    </svg>
  );
}

/** How many seconds of notes are in the strip, and how high a row is. */
const LONG = 6, LINE = 14;

/** Which of the notes a tone is, counted from the lowest, or a number between two of them. Above and below them all it is just outside. */
export function rowOf(notes: NoteDef[], freq: number) {
  const log = Math.log2, same = notes.findIndex(d => Math.abs(log(freq / d.tone)) < 1 / 24);
  if (same >= 0) return same;
  const above = notes.findIndex(d => d.tone > freq);
  return above === 0 ? -0.3 : above < 0 ? notes.length - 0.7 : above - 1 + log(freq / notes[above - 1].tone) / log(notes[above].tone / notes[above - 1].tone);
}

/**
 * What the hub has beeped in the last seconds: a row for each of the robot's notes, the highest on top, and a bar as long as the note. A tone between two notes lies between their rows, in grey.
 * When the robot also strikes something for each note, a dot shows every strike in the row of its note, to the left of the beep: that way a short one can still be seen.
 */
export function Notes({ world }: { world: World }) {
  const list = world.project.notes!, now = Math.max(0, world.workedAt), H = list.length * LINE + 8, x0 = 30, n = list.length;
  const row = (k: number) => 4 + (n - 0.5 - k) * LINE, x = (t: number) => END - ((now - t) / LONG) * (END - x0);
  const heard = world.hub.played.filter(audible), shown = heard.filter(b => now - b.t - b.ms / 1000 < LONG), struck = world.drums?.knocks ?? [];
  return (
    <svg className="score notes" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${world.drums ? `Strikes: ${struck.length}. ` : ""}Notes played: ${heard.length}`}>
      {list.map((d, k) => <g key={d.name}><text x={10} y={row(k) + 4}>{d.name}</text><line x1={x0} x2={END} y1={row(k)} y2={row(k)} /></g>)}
      {shown.map((b, i) => { const k = rowOf(list, b.freq), from = Math.max(x0, x(b.t)), to = Math.min(END, x(b.t + b.ms / 1000)); return to > from && <rect key={`${b.t} ${i}`} x={from} y={row(k) - 4.5} width={to - from} height={9} rx={to - from < 3 ? 0 : 3} fill={list[k]?.color ?? "#9aa0a6"} />; })}
      {struck.filter(k => now - k.t < LONG).map(k => <circle key={`${k.t} ${k.drum}`} cx={x(k.t) - 3} cy={row(k.drum)} r={3.4} fill="#fff" stroke="#1d1f22" strokeWidth={1.6} />)}
    </svg>
  );
}

/** One of the two, drawn again with every picture of the page. */
function Live({ world, of: Of }: { world: World; of: typeof Score }) {
  const [, draw] = useState(0);
  useEffect(() => {
    let raf = 0, last = -1;
    const f = () => { if (world.hub.time !== last) { last = world.hub.time; draw(n => n + 1); } raf = requestAnimationFrame(f); };
    f();
    return () => cancelAnimationFrame(raf);
  }, [world]);
  return <Of world={world} />;
}
export const LiveScore = ({ world }: { world: World }) => <Live world={world} of={Score} />;
export const LiveNotes = ({ world }: { world: World }) => <Live world={world} of={Notes} />;
