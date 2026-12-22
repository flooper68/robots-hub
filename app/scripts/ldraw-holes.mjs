// Lists where each LDraw part's holes are (from its hole primitives), in studs,
// in LDraw axes (x, y down, z). Usage: node scripts/ldraw-holes.mjs 45601c01 [filter]
import { readFileSync, existsSync } from "node:fs";
const LIB = new URL("../.ldraw-cache/lib/ldraw/", import.meta.url).pathname;
const read = n => { n = n.toLowerCase().replace(/\\/g, "/"); for (const d of ["parts/", "p/"]) if (existsSync(LIB + d + n)) return readFileSync(LIB + d + n, "utf8"); return ""; };
const mul = (a, b) => [a[0] + a[3] * b[0] + a[4] * b[1] + a[5] * b[2], a[1] + a[6] * b[0] + a[7] * b[1] + a[8] * b[2], a[2] + a[9] * b[0] + a[10] * b[1] + a[11] * b[2],
  a[3] * b[3] + a[4] * b[6] + a[5] * b[9], a[3] * b[4] + a[4] * b[7] + a[5] * b[10], a[3] * b[5] + a[4] * b[8] + a[5] * b[11],
  a[6] * b[3] + a[7] * b[6] + a[8] * b[9], a[6] * b[4] + a[7] * b[7] + a[8] * b[10], a[6] * b[5] + a[7] * b[8] + a[8] * b[11],
  a[9] * b[3] + a[10] * b[6] + a[11] * b[9], a[9] * b[4] + a[10] * b[7] + a[11] * b[10], a[9] * b[5] + a[10] * b[8] + a[11] * b[11]];
const HOLE = /^(peghole|connhole|beamhole|axlehole|axleho|axlhol|npeghol|bushloc|beamhol)|axlehol|peghol|connhol/i;
const out = [];
function walk(name, m, depth) {
  for (const line of read(name).split(/\r?\n/)) {
    const t = line.trim().split(/\s+/);
    if (t[0] !== "1" || t.length < 15) continue;
    const sub = t.slice(14).join(" ").toLowerCase().replace(/\\/g, "/");
    const mm = mul(m, t.slice(2, 14).map(Number));
    const base = sub.split("/").pop();
    if (HOLE.test(base)) {
      // primitive's own axis is y; report where y points
      const ax = [mm[4], mm[7], mm[10]], L = Math.hypot(...ax);
      out.push({ prim: base, pos: [mm[0], mm[1], mm[2]].map(v => +(v / 20).toFixed(3)), axis: ax.map(v => +(v / L).toFixed(2)) });
    } else if (depth < 12) walk(sub, mm, depth + 1);
  }
}
walk(process.argv[2] + ".dat", [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1], 0);
// merge holes built from several primitives at the same spot
const seen = new Map();
for (const h of out) {
  const k = h.pos.map(v => v.toFixed(1)).join(",") + "|" + h.axis.map(v => Math.abs(v).toFixed(1)).join(",");
  if (!seen.has(k)) seen.set(k, h);
}
const f = process.argv[3];
for (const h of seen.values()) if (!f || h.prim.includes(f)) console.log(h.prim.padEnd(14), "pos", h.pos.join(", ").padEnd(26), "axis", h.axis.join(","));
console.log(seen.size, "hole spots");
