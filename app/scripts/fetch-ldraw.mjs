// Takes LDraw parts (with every sub-file they use) from the official LDraw
// library and packs each one into a single self-contained .mpd file in
// public/ldraw/. LDraw parts are © their authors, CC BY 2.0 / CC BY 4.0
// (https://www.ldraw.org/legal-info). Run: node scripts/fetch-ldraw.mjs
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";

const PARTS = [
  "45601c01", "54696p01", "54675", "37316", "39367p01", "55982", "89201",
  "32278", "41239", "32525", "40490", "32524", "32316", "32523", "32526", "32140",
  "2780", "6558", "3713", "4519", "3705", "44294", "3707", "32062", "32269", "32270", "64781",
];

// Every element of the two sets (docs/set-inventory.json, researched from public
// set inventories) joins the list, and src/library/kit.json is written for the app.
const INV = new URL("../docs/set-inventory.json", import.meta.url).pathname;
const inventory = existsSync(INV) ? JSON.parse(readFileSync(INV, "utf8")) : { items: [] };
const ldId = f => (f ? String(f).replace(/\.dat$/i, "") : "");
for (const it of inventory.items) if (ldId(it.ldraw) && !PARTS.includes(ldId(it.ldraw))) PARTS.push(ldId(it.ldraw));

// The complete official library, unzipped once into .ldraw-cache/lib (see README):
//   curl -o .ldraw-cache/complete.zip https://library.ldraw.org/library/updates/complete.zip
//   unzip -q .ldraw-cache/complete.zip -d .ldraw-cache/lib
const LIB = new URL("../.ldraw-cache/lib/ldraw/", import.meta.url).pathname;
const out = new URL("../public/ldraw/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
// The app carries no brand marks: in the embossed logo (s/12787s02.dat) every
// face is flattened onto the logo's background plane (y = 0) and the letter
// walls and edge lines are dropped, so the pocket stays filled but plain.
// The changed file says so in its header, as its licence asks.
const CHANGED = "0 // Changed for Robots Hub: flattened onto its background plane, edge lines removed. The original is in the LDraw library.";
function flattenLogo(text) {
  return text.split(/\r?\n/).flatMap(line => {
    const t = line.trim().split(/\s+/);
    if (t[0] === "0") return t[1] === "Name:" ? [line, CHANGED] : [line];
    if (t[0] !== "3" && t[0] !== "4") return [];
    for (let i = 3; i < t.length; i += 3) t[i] = "0";
    return [t.join(" ")];
  }).join("\n") + "\n";
}
const REWRITE = new Map([["s/12787s02.dat", flattenLogo]]);
const cache = new Map();
async function get(name) {
  // LDraw names use backslashes and any case: s\foo.dat, 48\bar.dat
  const n = name.toLowerCase().replace(/\\/g, "/");
  if (cache.has(n)) return cache.get(n);
  for (const dir of ["parts/", "p/"]) {
    const f = LIB + dir + n;
    if (existsSync(f)) {
      const raw = readFileSync(f, "utf8");
      const text = REWRITE.has(n) ? REWRITE.get(n)(raw) : raw;
      cache.set(n, text);
      // also serve it on its own, where LDrawLoader looks for sub-files it hasn't seen yet
      const dst = out + "lib/" + dir + n;
      mkdirSync(dst.slice(0, dst.lastIndexOf("/")), { recursive: true });
      writeFileSync(dst, text);
      return text;
    }
  }
  throw new Error("not in the library: " + name);
}

/** Every sub-file referenced (type-1 lines), depth first. */
async function collect(name, seen = new Map()) {
  const n = name.toLowerCase().replace(/\\/g, "/");
  if (seen.has(n)) return seen;
  const text = await get(n);
  seen.set(n, text);
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim().split(/\s+/);
    if (t[0] === "1" && t.length >= 15) await collect(t.slice(14).join(" "), seen);
  }
  return seen;
}

// bounding box in LDU, following transforms
const mul = (a, b) => [ // 4x3 affine as [x,y,z,a,b,c,d,e,f,g,h,i]
  a[0] + a[3] * b[0] + a[4] * b[1] + a[5] * b[2], a[1] + a[6] * b[0] + a[7] * b[1] + a[8] * b[2], a[2] + a[9] * b[0] + a[10] * b[1] + a[11] * b[2],
  a[3] * b[3] + a[4] * b[6] + a[5] * b[9], a[3] * b[4] + a[4] * b[7] + a[5] * b[10], a[3] * b[5] + a[4] * b[8] + a[5] * b[11],
  a[6] * b[3] + a[7] * b[6] + a[8] * b[9], a[6] * b[4] + a[7] * b[7] + a[8] * b[10], a[6] * b[5] + a[7] * b[8] + a[8] * b[11],
  a[9] * b[3] + a[10] * b[6] + a[11] * b[9], a[9] * b[4] + a[10] * b[7] + a[11] * b[10], a[9] * b[5] + a[10] * b[8] + a[11] * b[11],
];
const apply = (m, p) => [m[0] + m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[1] + m[6] * p[0] + m[7] * p[1] + m[8] * p[2], m[2] + m[9] * p[0] + m[10] * p[1] + m[11] * p[2]];
function bbox(files, name, m = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1], box = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }) {
  const text = files.get(name.toLowerCase().replace(/\\/g, "/"));
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim().split(/\s+/);
    if (t[0] === "1" && t.length >= 15) bbox(files, t.slice(14).join(" "), mul(m, t.slice(2, 14).map(Number)), box);
    else if (t[0] === "3" || t[0] === "4") {
      const v = t.slice(2).map(Number);
      for (let i = 0; i + 2 < v.length; i += 3) {
        const p = apply(m, v.slice(i, i + 3));
        for (let k = 0; k < 3; k++) { box.min[k] = Math.min(box.min[k], p[k]); box.max[k] = Math.max(box.max[k], p[k]); }
      }
    }
  }
  return box;
}

const index = {};
for (const part of PARTS) {
  const files = await collect(part + ".dat");
  // MPD: the part first, then every sub-file as its own FILE section
  let mpd = "";
  for (const [n, text] of files) mpd += `0 FILE ${n}\n${text.trim()}\n0 NOFILE\n`;
  writeFileSync(out + part + ".mpd", mpd);
  const b = bbox(files, part + ".dat");
  const title = files.get(part + ".dat").split("\n")[0].replace(/^0\s*/, "").trim();
  index[part] = { title, min: b.min.map(Math.round), max: b.max.map(Math.round), files: files.size };
  console.log(part.padEnd(9), title.slice(0, 60).padEnd(60), "min", b.min.map(Math.round).join(","), "max", b.max.map(Math.round).join(","), files.size, "files");
}
writeFileSync(out + "LDConfig.ldr", readFileSync(LIB + "LDConfig.ldr", "utf8"));

// kit.json: one entry per element (part + colour), quantities per set
const hexOf = {};
for (const line of readFileSync(LIB + "LDConfig.ldr", "utf8").split(/\r?\n/)) {
  const m = /!COLOUR\s+\S+\s+CODE\s+(\d+)\s+VALUE\s+(#[0-9A-Fa-f]{6})/.exec(line);
  if (m) hexOf[m[1]] = m[2];
}
// generic names only: no brand or product-line words
const clean = n => String(n).replace(/\b(LEGO|Technic|Duplo|Mindstorms|Bionicle|Education)\b\s*,?\s*/gi, "").replace(/\bminifig(ure)?/gi, "figure").replace(/\s{2,}/g, " ").trim().replace(/^./, c => c.toUpperCase());
const kit = new Map();
for (const it of inventory.items) {
  const id = ldId(it.ldraw), code = Number(it.ldrawColor ?? 16);
  const key = `${id || it.design}:${code}`;
  const k = kit.get(key) ?? { key, ldraw: id, code, hex: hexOf[code] ?? "#888888", design: String(it.design), name: clean(it.name), color: it.color ?? "", category: it.category ?? "Other", qty: { core: 0, expansion: 0 } };
  k.qty[it.set === "expansion" ? "expansion" : "core"] += Number(it.qty) || 0;
  kit.set(key, k);
}
const kitOut = new URL("../src/library/kit.json", import.meta.url).pathname;
writeFileSync(kitOut, JSON.stringify({ items: [...kit.values()] }, null, 1));
console.log(kit.size, "kit elements written to src/library/kit.json");
writeFileSync(out + "index.json", JSON.stringify(index, null, 1));
writeFileSync(out + "LICENSE.txt", `LDraw parts from the official LDraw Parts Library, https://library.ldraw.org

Each file is (c) its author, named in the file's "0 Author:" line, and licensed as its
"0 !LICENSE" line says: CC BY 4.0, and for some files also CC BY 2.0.
  https://creativecommons.org/licenses/by/4.0/
  https://creativecommons.org/licenses/by/2.0/
  https://www.ldraw.org/legal-info

Changes: each part and the sub-files it uses were packed into one .mpd file. In
s/12787s02.dat, an embossed logo, the faces were flattened and the edge lines removed;
the file says so in its header. Nothing else was edited.

Every part with its author: https://robots.flooper.me/credits/
`);
