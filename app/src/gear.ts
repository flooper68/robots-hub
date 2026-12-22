/**
 * The outline of a kit gear as an SVG path, centred on 0,0 (module 1: a gear is as many
 * millimetres across as it has teeth). Used by the page's loader (../loader.ts) and by the
 * small waiting icon. The 3D gears are in parts/gears.tsx, with the same tooth shape.
 */
export function gearPath(teeth: number, scale = 1, tooth = 1) {
  const root = teeth / 2 - 1.25, steps = 10, pts: string[] = [];
  for (let i = 0; i < teeth * steps; i++) {
    const a = (i / (teeth * steps)) * Math.PI * 2;
    const k = Math.max(-1, Math.min(1, Math.cos((i % steps) / steps * Math.PI * 2) * 1.3));
    const r = (root + 2.25 * tooth * (k + 1) / 2) * scale;
    pts.push(`${+(Math.cos(a) * r).toFixed(2)} ${+(Math.sin(a) * r).toFixed(2)}`);
  }
  return `M${pts.join("L")}z`;
}

/** A round hole in a path (drawn with fill-rule evenodd). */
export const holePath = (x: number, y: number, r: number) =>
  `M${+(x - r).toFixed(2)} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
