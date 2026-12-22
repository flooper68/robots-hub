// Measures where the teeth are in each gear / rack model (LDraw), in our part frame:
// for gears, the angle of a tooth tip about +z (degrees, modulo one tooth); for
// racks, the position of a tooth tip along +y (studs, modulo one tooth pitch).
// Writes src/parts/teeth.json. Run after scripts/fetch-ldraw.mjs.
import { readFileSync, writeFileSync } from "node:fs";

function load(id) {
  const files = new Map();
  let cur = null;
  for (const line of readFileSync(new URL(`../public/ldraw/${id}.mpd`, import.meta.url), "utf8").split(/\r?\n/)) {
    const m = /^0 FILE (.*)$/.exec(line.trim());
    if (m) { cur = []; files.set(m[1].trim().toLowerCase(), cur); continue; }
    if (cur) cur.push(line);
  }
  return files;
}
const mul = (a, b) => [ // affine [x y z a b c d e f g h i]
  a[0] + a[3] * b[0] + a[4] * b[1] + a[5] * b[2], a[1] + a[6] * b[0] + a[7] * b[1] + a[8] * b[2], a[2] + a[9] * b[0] + a[10] * b[1] + a[11] * b[2],
  a[3] * b[3] + a[4] * b[6] + a[5] * b[9], a[3] * b[4] + a[4] * b[7] + a[5] * b[10], a[3] * b[5] + a[4] * b[8] + a[5] * b[11],
  a[6] * b[3] + a[7] * b[6] + a[8] * b[9], a[6] * b[4] + a[7] * b[7] + a[8] * b[10], a[6] * b[5] + a[7] * b[8] + a[8] * b[11],
  a[9] * b[3] + a[10] * b[6] + a[11] * b[9], a[9] * b[4] + a[10] * b[7] + a[11] * b[10], a[9] * b[5] + a[10] * b[8] + a[11] * b[11],
];
const ap = (m, p) => [m[0] + m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[1] + m[6] * p[0] + m[7] * p[1] + m[8] * p[2], m[2] + m[9] * p[0] + m[10] * p[1] + m[11] * p[2]];
function verts(files, name, m = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1], out = []) {
  for (const line of files.get(name) ?? []) {
    const t = line.trim().split(/\s+/);
    if (t[0] === "1" && t.length >= 15) verts(files, t.slice(14).join(" ").toLowerCase().replace(/\\/g, "/"), mul(m, t.slice(2, 14).map(Number)), out);
    else if (t[0] === "3" || t[0] === "4") { const v = t.slice(2).map(Number); for (let i = 0; i + 2 < v.length; i += 3) out.push(ap(m, v.slice(i, i + 3))); }
  }
  return out;
}
const out = { gears: {}, racks: {} };
for (const [teeth, id] of [[12, "32270"], [20, "18575"], [28, "46372"], [36, "32498"]]) {
  const f = load(id);
  // our frame (RealGear, align SAME): x = x/20, y = −y/20, z = −z/20; teeth go round +z
  const v = verts(f, id + ".dat").map(([x, y]) => [x / 20, -y / 20]);
  const rmax = Math.max(...v.map(([x, y]) => Math.hypot(x, y)));
  const tips = v.filter(([x, y]) => Math.hypot(x, y) > rmax - 0.02).map(([x, y]) => Math.atan2(y, x));
  const pitch = (2 * Math.PI) / teeth;
  // circular mean of the tip angles modulo one tooth
  let s = 0, c = 0;
  for (const a of tips) { s += Math.sin((a / pitch) * 2 * Math.PI); c += Math.cos((a / pitch) * 2 * Math.PI); }
  const phase = ((Math.atan2(s, c) / (2 * Math.PI)) * pitch * 180) / Math.PI;
  out.gears[teeth] = { phaseDeg: +phase.toFixed(3), tipR: +rmax.toFixed(3), tips: tips.length };
}
{
  const f = load("64781");
  // RealRack align ldrawBasis(Y, −X, Z): ours y = x/20, x = y/20 (LDraw down → ours +x... teeth face −x), z = −z/20
  const v = verts(f, "64781.dat").map(([x, y]) => [y / 20, x / 20]);
  const xmin = Math.min(...v.map(p => p[0]));
  const tips = v.filter(p => p[0] < xmin + 0.02).map(p => p[1]);
  const pitch = Math.PI / 8; // π mm in studs
  let s = 0, c = 0;
  for (const y of tips) { s += Math.sin((y / pitch) * 2 * Math.PI); c += Math.cos((y / pitch) * 2 * Math.PI); }
  out.racks[13] = { tipY: +((Math.atan2(s, c) / (2 * Math.PI)) * pitch).toFixed(4), tipX: +xmin.toFixed(3), tips: tips.length };
}
writeFileSync(new URL("../src/parts/teeth.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
