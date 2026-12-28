import { useEffect, useState } from "react";
import { COLOUR_NAMES, type World } from "../sim/World";

const W = 260, H = 132, LEFT = 34, RIGHT = W - 12, TOP = 12, BOTTOM = H - 22;
/** The hub's colours, dark enough to be seen on white. */
const INK: Record<number, string> = { 0: "#1d1d20", 1: "#b0308f", 2: "#7a4bb5", 3: "#1e5aa8", 4: "#2f9fc4", 5: "#1d9a8a", 6: "#2b9a55", 7: "#c99a00", 8: "#e8860c", 9: "#d8393e", 10: "#9aa0a6" };

/** Round numbers from `lo` to `hi` for the marks on an axis, three to six of them. */
export function marks(lo: number, hi: number): number[] {
  const far = hi - lo || 1, ten = 10 ** Math.floor(Math.log10(far / 3)), by = [1, 2, 5, 10].map(k => k * ten).find(k => far / k <= 5)!;
  const out: number[] = [];
  for (let k = Math.ceil(lo / by - 1e-9); k * by <= hi + by * 1e-9; k++) out.push(+(k * by).toPrecision(6) + 0);
  return out;
}

/** Where an axis ends: at the greatest value, or 1 further when there is only one. */
const ends = (lo: number, all: number[]) => { const hi = Math.max(lo, ...all); return hi > lo ? hi : lo + 1; };

/** For a film: what the axes and the lines are called, and how far the axes go from the start. */
export interface GraphNames { across: string; up: string; to: [number, number]; lines: Record<number, string> }

/** The line graph of the hub's app: what a program has plotted so far. Nothing while it is hidden. */
export function Graph({ world, names }: { world: World; names?: GraphNames }) {
  const lines = [...(world.hub.graph ?? [])];
  if (!world.hub.graph) return null;
  const all = lines.flatMap(([, l]) => l), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  const x0 = Math.min(0, ...xs), x1 = ends(x0, names ? [...xs, names.to[0]] : xs), y0 = Math.min(0, ...ys), y1 = ends(y0, names ? [...ys, names.to[1]] : ys);
  const X = (x: number) => LEFT + ((x - x0) / (x1 - x0)) * (RIGHT - LEFT), Y = (y: number) => BOTTOM - ((y - y0) / (y1 - y0)) * (BOTTOM - TOP);
  const says = lines.map(([c, l]) => `${COLOUR_NAMES[c]}, ${l.length} points, up to ${Math.round(Math.max(...l.map(p => p[1])))}`).join("; ");
  return (
    <svg className="score graph" viewBox={names ? `0 -18 ${W} ${H + 32}` : `0 0 ${W} ${H}`} role="img" aria-label={`Line graph: ${says || "empty"}`}>
      {all.length || names ? marks(y0, y1).map(v => <g key={"y" + v}><line x1={LEFT} x2={RIGHT} y1={Y(v)} y2={Y(v)} /><text x={LEFT - 6} y={Y(v) + 4} textAnchor="end">{v}</text></g>) : <line x1={LEFT} x2={RIGHT} y1={BOTTOM} y2={BOTTOM} />}
      {(all.length > 0 || names) && marks(x0, x1).map(v => <text key={"x" + v} x={X(v)} y={H - 6} textAnchor="middle">{v}</text>)}
      {lines.map(([c, l]) => <polyline key={c} points={l.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(" ")} fill="none" stroke={INK[c]} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />)}
      {names && <><text x={LEFT - 24} y={-4}>{names.up}</text><text x={RIGHT} y={H + 10} textAnchor="end">{names.across}</text></>}
      {names && lines.map(([c], k) => <text key={"n" + c} x={RIGHT} y={TOP + 12 + 17 * k} textAnchor="end" style={{ fill: INK[c], fontWeight: 700 }}>{names.lines[c]}</text>)}
    </svg>
  );
}

/** What the bars are filled with: the hub's colours as they are, with a thin line round them. */
const FILL: Record<number, string> = { ...INK, 0: "#1d1d20", 7: "#fac80a", 10: "#ffffff" };

/** The bar graph of the hub's app: a bar for each colour that a program has named, with its height above it. Nothing while it is hidden. */
export function Bars({ world }: { world: World }) {
  if (!world.hub.bars) return null;
  const bars = [...world.hub.bars], all = bars.map(b => b[1]), low = Math.min(0, ...all), high = Math.max(...all, low + 5), top = TOP + 14;
  const Y = (v: number) => BOTTOM - ((v - low) / (high - low)) * (BOTTOM - top), wide = (RIGHT - 14) / Math.max(6, bars.length), says = (v: number) => String(Math.round(v * 10) / 10);
  return (
    <svg className="score graph bars" viewBox={`0 0 ${W} ${H - 10}`} role="img" aria-label={`Bar graph: ${bars.map(([c, v]) => `${COLOUR_NAMES[c]} ${says(v)}`).join(", ") || "empty"}`}>
      {bars.map(([c, v], k) => { const x = 14 + k * wide, up = Math.max(v, 0); return (
        <g key={c}>
          <rect x={x + 3} y={Y(up)} width={wide - 6} height={Math.max(0, Y(Math.min(v, 0)) - Y(up))} fill={FILL[c]} stroke="#6b7076" strokeWidth={1} />
          <text x={x + wide / 2} y={Y(up) - 5} textAnchor="middle">{says(v)}</text>
        </g>); })}
      <line x1={14} x2={RIGHT} y1={Y(0)} y2={Y(0)} />
    </svg>
  );
}

/** Draws again whenever the hub's time has gone on. */
function useHubTime(world: World) {
  const [, draw] = useState(0);
  useEffect(() => {
    let raf = 0, last = -1;
    const f = () => { if (world.hub.time !== last) { last = world.hub.time; draw(n => n + 1); } raf = requestAnimationFrame(f); };
    f();
    return () => cancelAnimationFrame(raf);
  }, [world]);
}

/** The same, drawn again as the program goes on. */
export function LiveGraph({ world }: { world: World }) { useHubTime(world); return <Graph world={world} />; }
export function LiveBars({ world }: { world: World }) { useHubTime(world); return <Bars world={world} />; }
