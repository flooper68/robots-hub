import { useMemo, useState } from "react";
import type { Project } from "../projects/types";
import type { World } from "../sim/World";

/** The tiles on the floor, or the bricks on a part, as a small map. A press lays the next colour at that place. */
export function TileButtons({ world, tiles }: { world: World; tiles: NonNullable<Project["tiles"]> }) {
  const [, draw] = useState(0), t = world.tiles!, change = (what: () => void) => { what(); draw(n => n + 1); }, { across } = tiles;
  // without rows each button lies where its place is, seen from above
  const spots = useMemo(() => {
    if (across) return null;
    const P = tiles.at.map(i => world.project.placements[i].pos), xs = P.map(p => p[0]), zs = P.map(p => p[2]), x0 = Math.min(...xs), z0 = Math.min(...zs), size = Math.max(Math.max(...xs) - x0, Math.max(...zs) - z0);
    return P.map(p => ({ left: `${((p[0] - x0) / size) * 100}%`, top: `${((p[2] - z0) / size) * 100}%` }));
  }, [across, tiles, world]);
  const called = (i: number) => tiles.names?.[i] ?? (across ? `Row ${Math.floor(i / across) + 1}, place ${(i % across) + 1}` : `Place ${i + 1}`);
  // the button stays in reach of the keyboard when there is nothing to put back
  return (
    <div className="cardbuttons tiles" role="group" aria-label={across ? `${tiles.ask}, the farthest row first` : tiles.ask}>
      <span>{tiles.ask}</span>
      <div className={across ? undefined : "above"} style={across ? { gridTemplateColumns: `repeat(${across}, auto)` } : undefined}>
        {t.now.map((k, i) => { const what = k === null ? "empty" : tiles.kinds[k].name; return <button key={i} title={what} aria-label={`${called(i)}: ${what}`} onClick={() => change(() => t.next(i))} style={{ background: k === null ? undefined : tiles.kinds[k].color, ...spots?.[i] }} />; })}
      </div>
      <button aria-disabled={!t.moved} onClick={() => change(() => t.back())}>Put back</button>
    </div>
  );
}
