// Prepares the part shapes for the app: public/ldraw/<id>.mpd (LDraw text) → <id>.shape (gzipped triangles).
// Reading the text and smoothing its edges takes the browser up to ten seconds for a big plate; this does it once.
//   bun scripts/bake-shapes.ts [id…]        after scripts/fetch-ldraw.mjs
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import * as THREE from "three";
import { LDrawLoader } from "three/examples/jsm/loaders/LDrawLoader.js";
const dir = new URL("../public/ldraw/", import.meta.url).pathname;
globalThis.fetch = (async (q: Request | string) => { const u = decodeURIComponent(new URL(typeof q === "string" ? q : q.url).pathname); try { return new Response(readFileSync(u)); } catch { return new Response("", { status: 404 }); } }) as typeof fetch;
globalThis.ProgressEvent ??= class extends Event {} as unknown as typeof ProgressEvent;
const loader = new LDrawLoader() as LDrawLoader & { fileMap: Record<string, string>; parse: (t: string, ok: (g: THREE.Group) => void, no: (e: unknown) => void) => void };
loader.smoothNormals = true;
await loader.preloadMaterials("file://" + dir + "LDConfig.ldr");
/** Positions are whole numbers of 1/64 LDraw unit (0.006 mm). */
const STEP = 64;
const args = process.argv.slice(2), ids = args.length ? args : readdirSync(dir).filter(f => f.endsWith(".mpd")).map(f => f.slice(0, -4));
let total = 0;
for (const id of ids) {
  const text = readFileSync(dir + id + ".mpd", "utf8");
  // the loader looks for s\… and 48\… elsewhere than in the pack; naming them after themselves keeps it in the pack
  for (const [, ref] of text.matchAll(/^\s*1(?:\s+\S+){13}\s+((?:s|48)[\\/].*?)\s*$/gm)) { const n = ref.replace(/\\/g, "/"); loader.fileMap[n] = n; }
  const g = await new Promise<THREE.Group>((ok, no) => loader.parse(text, ok, no));
  g.updateMatrixWorld(true);
  const head = { step: STEP, meshes: [] as object[], edges: [] as number[] }, chunks: Uint8Array[] = [], lines: Uint8Array[] = []; // the surfaces first, then the outlines
  const put = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, to = chunks) => { const o = new Int16Array(a.count * 3); for (let i = 0; i < a.count; i++) { o[3 * i] = Math.round(a.getX(i) * STEP); o[3 * i + 1] = Math.round(a.getY(i) * STEP); o[3 * i + 2] = Math.round(a.getZ(i) * STEP); if (Math.max(Math.abs(a.getX(i)), Math.abs(a.getY(i)), Math.abs(a.getZ(i))) * STEP > 32767) throw new Error(id + " is too big"); } to.push(new Uint8Array(o.buffer)); };
  g.traverse(o => {
    const m = o as THREE.Mesh & THREE.LineSegments & { isConditionalLine?: boolean };
    if (m.isMesh) {
      let geo = m.geometry.clone().applyMatrix4(m.matrixWorld);
      if (geo.index) { const gr = geo.groups; geo = geo.toNonIndexed(); if (!geo.groups.length) gr.forEach(x => geo.addGroup(x.start, x.count, x.materialIndex)); }
      const n = geo.getAttribute("position").count, mats = [m.material].flat(), groups = geo.groups.length ? geo.groups : [{ start: 0, count: n, materialIndex: 0 }];
      head.meshes.push({ n, slots: groups.map(q => { const mat = mats[q.materialIndex ?? 0] as THREE.MeshStandardMaterial; return { code: String(mat.userData.code ?? "16"), hex: "#" + mat.color.getHexString(), start: q.start, count: Math.min(q.count, n - q.start) }; }) });
      put(geo.getAttribute("position"));
      const N = geo.getAttribute("normal"), out = new Int8Array(n * 3); for (let i = 0; i < n; i++) { out[3 * i] = Math.round(N.getX(i) * 127); out[3 * i + 1] = Math.round(N.getY(i) * 127); out[3 * i + 2] = Math.round(N.getZ(i) * 127); }
      chunks.push(new Uint8Array(out.buffer));
    } else if (m.isLineSegments && !m.isConditionalLine) { const geo = m.geometry.clone().applyMatrix4(m.matrixWorld); head.edges.push(geo.getAttribute("position").count); put(geo.getAttribute("position"), lines); }
  });
  let h = JSON.stringify(head); h += " ".repeat((4 - ((Buffer.byteLength(h) + 4) % 4)) % 4);
  const hb = Buffer.from(h), len = Buffer.alloc(4); len.writeUInt32LE(hb.length);
  // each chunk starts at a multiple of 4
  const body = Buffer.concat([len, hb, ...[...chunks, ...lines].flatMap(c => [c, new Uint8Array((4 - (c.length % 4)) % 4)])]);
  const z = Bun.gzipSync(body, { level: 9 }); writeFileSync(dir + id + ".shape", z); total += z.length;
}
console.log(`${ids.length} shapes, ${(total / 1e6).toFixed(1)} MB`);
