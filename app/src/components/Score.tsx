import { useEffect, useState } from "react";
import type { World } from "../sim/World";

/** How many seconds back the strip shows. */
const SPAN = 4, W = 260, ROW = 22, LEFT = 52, END = W - 12;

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

/** The same, drawn again with every picture of the page. */
export function LiveScore({ world }: { world: World }) {
  const [, draw] = useState(0);
  useEffect(() => {
    let raf = 0, last = -1;
    const f = () => { if (world.hub.time !== last) { last = world.hub.time; draw(n => n + 1); } raf = requestAnimationFrame(f); };
    f();
    return () => cancelAnimationFrame(raf);
  }, [world]);
  return <Score world={world} />;
}
