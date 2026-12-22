// Lists where the holes, pins and axles of a packed part are (public/ldraw/<id>.mpd), in holes (1 = 8 mm),
// with y up: x = LDraw x, y = −LDraw y, z = −LDraw z. Usage: node scripts/part-holes.mjs 39794 [more ids]
import { readFileSync } from "node:fs";
const DIR = new URL("../public/ldraw/", import.meta.url).pathname;
const mul = (a, b) => { const o = []; for (let r = 0; r < 3; r++) { o[r] = a[r] + a[3 + 3 * r] * b[0] + a[4 + 3 * r] * b[1] + a[5 + 3 * r] * b[2]; for (let c = 0; c < 3; c++) o[3 + 3 * r + c] = a[3 + 3 * r] * b[3 + c] + a[4 + 3 * r] * b[6 + c] + a[5 + 3 * r] * b[9 + c]; } return o; };
const AXLE = /axl.*ho|axleho|axlhol|axlehol/i, ROUND = /peghol|connhol|beamhol|npegho/i;
export function partHoles(id) {
  const files = new Map(); let cur = null;
  const text = readFileSync(DIR + id + ".mpd", "utf8");
  for (const line of text.split(/\r?\n/)) { const m = line.match(/^0 FILE (.+)$/); if (m) files.set(m[1].trim().toLowerCase().replace(/\\/g, "/"), cur = []); else cur?.push(line); }
  const get = n => files.get(n) ?? files.get("parts/" + n) ?? files.get("p/" + n) ?? [];
  const out = [], min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  const walk = (name, m, depth) => {
    for (const line of get(name)) {
      const t = line.trim().split(/\s+/);
      if (t[0] === "3" || t[0] === "4") { for (let k = 0; k < +t[0]; k++) { const p = mul(m, [+t[2 + 3 * k], +t[3 + 3 * k], +t[4 + 3 * k], 1, 0, 0, 0, 1, 0, 0, 0, 1]); const q = [p[0] / 20, -p[1] / 20, -p[2] / 20]; for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], q[i]); max[i] = Math.max(max[i], q[i]); } } continue; }
      if (t[0] !== "1" || t.length < 15) continue;
      const sub = t.slice(14).join(" ").toLowerCase().replace(/\\/g, "/"), mm = mul(m, t.slice(2, 14).map(Number)), base = sub.split("/").pop();
      const kind = AXLE.test(base) ? "axle" : ROUND.test(base) ? "round" : null;
      if (kind) { const ax = [mm[4], -mm[7], -mm[10]], L = Math.hypot(...ax) || 1; out.push({ kind, base, at: [mm[0] / 20, -mm[1] / 20, -mm[2] / 20], ax: ax.map(v => v / L), len: L }); }
      if (depth < 12) walk(sub, mm, depth + 1);
    }
  };
  walk([...files.keys()][0], [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1], 0);
  return { title: get([...files.keys()][0])[0], holes: out, min, max };
}
if (process.argv[1]?.endsWith("part-holes.mjs")) for (const id of process.argv.slice(2)) {
  const { title, holes, min, max } = partHoles(id), f = v => v.map(x => (Math.round(x * 100) / 100 + 0).toString()).join(",");
  console.log(`\n${id} ${title}  box ${f(min)} … ${f(max)}`);
  const by = new Map();
  for (const h of holes) { const k = `${h.kind} ${h.base} axis ${f(h.ax.map(Math.abs))}`; (by.get(k) ?? by.set(k, new Set()).get(k)).add(f(h.at)); }
  for (const [k, s] of by) console.log(" ", k, `(${s.size})`, [...s].slice(0, 40).join("  "));
}
