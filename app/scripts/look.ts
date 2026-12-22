// Pictures of a model from several sides, as one sheet.  Needs Chrome.
//   bun scripts/look.ts <id | file.ts> [out.png]        six sides, at rest
//     --at=A:90,B:-30      with the motors turned this far
//     --move               at rest, and at five places along its range, from the front
//     --run=0 --t=1,2,3    program 0, after 1, 2 and 3 seconds
//     --mark=12,13         only these parts solid (numbers from verify.ts -v), the rest faint
//     --target=x,y,z --near=2   look closer at a point
//   --build                 rebuild the page (after changing how parts are drawn)
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import * as THREE from "three";
import { dynOptions, type Mechanism } from "../src/library/mech/kit";
import type { Project, V3 } from "../src/projects/types";
import { Dynamics, loadRapier } from "../src/sim/dynamics";
import { World } from "../src/sim/World";

const args = process.argv.slice(2), opt = (k: string) => args.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3), root = new URL("../", import.meta.url).pathname, [n, outArg] = args.filter(a => !a.startsWith("--"));
const page0 = root + "node_modules/.look/index.html";
if (args.includes("--build") || !existsSync(page0)) { const r = Bun.spawnSync(["bunx", "vite", "build", "-c", "look/vite.config.ts"], { cwd: root, stdout: "inherit", stderr: "inherit" }); if (r.exitCode) process.exit(1); }
if (!n) process.exit(0);
const file = [n, resolve(n), `${root}src/library/mechanisms/${n}.ts`, `${root}src/projects/${n}.ts`].find(f => f.endsWith(".ts") && existsSync(f));
if (!file) { console.error(`${n}: no such mechanism or robot`); process.exit(1); }
const mod = await import(resolve(file)), def = mod.default ?? Object.values(mod).find(x => x && typeof x === "object" && "placements" in (x as object));
const mech = "build" in def ? (def as Mechanism) : null, model = mech?.build(), project = (model?.project ?? def) as Project, P = project.placements;
const prog = project.steps.findIndex(s => s.program), step = model?.step ?? (prog > 0 ? prog - 1 : project.steps.length - 1), dynamic = (mech?.engine ?? project.engine) === "dynamic", R = dynamic ? await loadRapier() : null;
const make = () => { const w = new World(project, step, { atStart: !mech }); if (R) w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, mech ? dynOptions(mech, model!) : { freeRoot: true, start: project.start })); return w; };
const turned = (at: Record<string, number>) => { const w = make(); for (const [p, a] of Object.entries(at)) { if (!dynamic) w.turnTo(p, a); else for (let k = 1; k <= 90; k++) { w.setMotor(p, (a * k) / 90); w.tick(1 / 60); } } return w; };
const snap = (w: World) => ({ poses: w.mech.bodies.map(b => [b, w.bodyMatrix(b).toArray()]), props: P.flatMap((p, i) => { const m = p.prop ? w.propMatrix(i) : null; return m ? [[i, m.toArray()]] : []; }), payload: w.payload.toArray() });

const w0 = make(), box = new THREE.Box3(); w0.boxes.forEach(b => box.union(b.box.clone().applyMatrix4(w0.bodyMatrix(b.body))));
if (!mech) P.forEach(p => { if (p.prop && p.part !== "tape") box.expandByPoint(new THREE.Vector3(...p.pos)); });
const near = +(opt("near") ?? 1), c = opt("target") ? new THREE.Vector3(...(opt("target")!.split(",").map(Number) as V3)) : box.getCenter(new THREE.Vector3()), far = ((box.getSize(new THREE.Vector3()).length() / 2 / Math.sin((35 * Math.PI) / 360)) * 0.95) / near;
const cam = (x: number, y: number, z: number): { pos: V3; target: V3 } => { const d = new THREE.Vector3(x, y, z).normalize().multiplyScalar(far).add(c); return { pos: [d.x, Math.max(1.2, d.y), d.z], target: [c.x, c.y, c.z] }; };
const corner = cam(0.55, 0.5, 1), front = cam(0, 0.12, 1), at = Object.fromEntries((opt("at") ?? "").split(",").filter(Boolean).map(x => { const [p, a] = x.split(":"); return [p, +a]; }));
let views: object[];
if (opt("run") !== undefined) {
  const { loadPyodide } = await import("../public/pyodide/pyodide.mjs"), { usePython } = await import("../src/sim/python"), { runHeadless } = await import("../src/verify/run");
  usePython(await loadPyodide({ indexURL: `${root}public/pyodide/` }));
  const w = make(), times = (opt("t") ?? "1,2,3").split(",").map(Number), pr = (mech?.programs ?? project.programs)[+opt("run")!], tick = w.tick.bind(w); views = [];
  if (mech) w.resetToBuilt(); else w.resetToStart();
  w.tick = dt => { tick(dt); while (times.length && w.hub.time >= times[0]) views.push({ name: `${pr.title}, ${times.shift()} s`, ...corner, ...snap(w) }); };
  await runHeadless(w, pr.code, () => "", Math.max(...times) + 0.5);
  if (times.length) views.push({ name: "at its end", ...corner, ...snap(w) });
} else if (args.includes("--move")) {
  const { port, min, max } = mech?.hand ?? project.controls[0], lo = Math.max(min, -720), hi = Math.min(max, 720);
  views = [0, 1, 2, 3, 4, 5].map(k => { const a = k === 0 ? 0 : Math.round(lo + ((hi - lo) * (k - 1)) / 4 + (hi - lo > 700 ? k * 37 : 0)); return { name: `${port} = ${a}°`, ...front, ...snap(turned({ [port]: a })) }; });
} else {
  const s = snap(turned(at));
  views = [["front right", 0.55, 0.5, 1], ["front", 0, 0.12, 1], ["right side", 1, 0.12, 0.02], ["back left", -0.6, 0.5, -1], ["left side", -1, 0.12, 0.02], ["top", 0, 1, 0.02]].map(([name, x, y, z]) => ({ name, ...cam(x as number, y as number, z as number), ...s }));
}
const server = Bun.serve({ port: 0, hostname: "127.0.0.1", async fetch(q) { const p = decodeURIComponent(new URL(q.url).pathname); for (const f of [root + "node_modules/.look" + (p === "/" ? "/index.html" : p), root + "public" + p.replace(/^\/app/, "")]) if (existsSync(f) && !p.includes("..")) return new Response(Bun.file(f)); return new Response("", { status: 404 }); } });
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=metal", "--enable-gpu"] });
try {
  const page = await browser.newPage({ viewport: { width: 1928, height: Math.ceil(views.length / 3) * 484 } });
  if (args.includes("--time")) page.on("console", m => console.log(m.text()));
  page.on("pageerror", e => console.error("page:", String(e)));
  await page.goto(`http://127.0.0.1:${server.port}/`);
  await page.waitForFunction(() => document.title === "ready");
  const slim = { ...project, programs: [], components: [] };
  await page.evaluate(l => (window as unknown as { show: (x: unknown) => void }).show(l), { project: slim, step, views, mark: opt("mark")?.split(",").map(Number) } as never);
  await page.waitForFunction(() => document.title === "done", null, { timeout: 40000 });
  await page.waitForLoadState("networkidle");
  const to = outArg ?? `${def.id}.png`;
  await page.screenshot({ path: to });
  console.log(to);
} finally { await browser.close(); server.stop(true); }
process.exit(0);
