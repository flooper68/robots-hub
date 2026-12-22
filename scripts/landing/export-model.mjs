// Writes the landing page's 3D forklift from the workshop itself:
//   public/landing/forklift.glb   the parts, grouped by moving body and build step
//   src/data/forklift-run.json    every body's pose while the simulator runs "Pick up a pallet", and its console
// Usage: bun run --cwd app dev   (in another terminal), then   node scripts/landing/export-model.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const { chromium } = createRequire(`${root}app/package.json`)('playwright-core');
const FPS = 30;
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', e => console.error('page:', e.message));
await page.goto('http://localhost:4322/app/#/code/P01');
await page.waitForSelector('button:has-text("Run")', { timeout: 40000 });
await page.waitForTimeout(2500);

const model = await page.evaluate(async () => {
  const { THREE, scene } = window.__stage;
  const { GLTFExporter } = await import('/app/node_modules/three/examples/jsm/exporters/GLTFExporter.js');
  const steps = window.__world.project.placements;
  const out = new THREE.Scene(), bodies = new Map(), materials = new Map();
  const material = m => {
    const key = `${m.color.getHexString()}-${m.roughness}`;
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ name: key, color: m.color, roughness: m.roughness, metalness: 0 }));
    return materials.get(key);
  };
  const group = (parent, name) => {
    let g = parent.children.find(c => c.name === name);
    if (!g) { g = new THREE.Group(); g.name = name; parent.add(g); }
    return g;
  };
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (!o.isMesh) return;
    let placement, body, bodyGroup;
    for (let q = o; q; q = q.parent) {
      placement ??= q.userData.placement;
      if (body === undefined && q.userData.body !== undefined) { body = q.userData.body; bodyGroup = q; }
    }
    if (placement === undefined || body === undefined) return;
    const b = group(out, `body:${body}`);
    bodies.set(String(body), true);
    const s = group(b, `step:${steps[placement].prop ? 'prop' : steps[placement].step}:${body}`);
    const mats = Array.isArray(o.material) ? o.material.map(material) : material(o.material);
    const mesh = new THREE.Mesh(o.geometry, mats);
    bodyGroup.matrixWorld.clone().invert().multiply(o.matrixWorld).decompose(mesh.position, mesh.quaternion, mesh.scale);
    s.add(mesh);
  });
  const buffer = await new GLTFExporter().parseAsync(out, { binary: true });
  const bytes = new Uint8Array(buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { glb: btoa(text), bodies: [...bodies.keys()] };
});

// record the run as it happens, in simulated time
await page.evaluate(bodies => {
  const w = window.__world, frames = window.__frames = [], shown = window.__shown = [];
  const { THREE } = window.__stage;
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const record = () => {
    const t = w.hub.time;
    if (!frames.length || t > frames.at(-1).t || t < frames.at(-1).t) {
      if (frames.length && t < frames.at(-1).t) { frames.length = 0; shown.length = 0; }
      frames.push({ t, pose: Object.fromEntries(bodies.map(b => {
        (b === 'payload' ? w.payload : w.bodyMatrix(+b)).decompose(p, q, s);
        return [b, [...p.toArray(), ...q.toArray()]];
      })) });
      if (shown.at(-1)?.[1] !== w.hub.matrix) shown.push([t, w.hub.matrix]);
    }
    if (!window.__stop) requestAnimationFrame(record);
  };
  record();
}, model.bodies);
await page.click('button.primary.tool');
await page.waitForFunction(() => /Goal/.test(document.querySelector('.console')?.innerText ?? ''), null, { timeout: 40000 });
const run = await page.evaluate(() => { window.__stop = true; return { frames: window.__frames, shown: window.__shown, console: document.querySelector('.console').innerText }; });
const steps = await page.evaluate(async () => {
  const p = window.__world.project;
  const { partName } = await import('/app/src/parts/catalog.tsx');
  return p.steps.map((s, step) => {
    const parts = {};
    for (const x of p.placements) if (x.step === step && !x.prop) parts[partName(x)] = (parts[partName(x)] ?? 0) + 1;
    return { step, title: s.title, do: s.do, parts: Object.entries(parts) };
  }).filter(s => s.parts.length);
});
await browser.close();
if (!/Goal reached/.test(run.console)) throw new Error(`The run missed its goal:\n${run.console}`);

const start = run.frames.findIndex(f => f.t > 0), frames = run.frames.slice(Math.max(0, start - 1));
const end = frames.at(-1).t, count = Math.round(end * FPS) + 1;
const round = n => Math.round(n * 1e4) / 1e4;
const mix = (a, b, k) => {
  const flip = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1;
  const v = a.map((x, i) => x + ((i > 2 ? flip : 1) * b[i] - x) * k), n = Math.hypot(...v.slice(3));
  return v.map((x, i) => round(i > 2 ? x / n : x));
};
const poses = Object.fromEntries(model.bodies.map(b => [b, []]));
let j = 0;
for (let i = 0; i < count; i++) {
  const t = Math.min(end, i / FPS);
  while (j < frames.length - 2 && frames[j + 1].t < t) j++;
  const a = frames[j], c = frames[j + 1], k = c.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (c.t - a.t))) : 0;
  for (const b of model.bodies) poses[b].push(...mix(a.pose[b], c.pose[b], k));
}
// a body that never moves needs one pose
for (const b of model.bodies) {
  const p = poses[b], still = p.every((v, i) => Math.abs(v - p[i % 7]) < 2e-4);
  if (still) poses[b] = p.slice(0, 7);
}
const lines = run.console.split('\n').map(s => s.trim()).filter(Boolean);
const messages = [];
for (let i = 0; i < lines.length; i++) { const m = /^([\d.]+) s$/.exec(lines[i]); if (m) messages.push([+m[1], lines.slice(i + 1).find(s => s.length > 1 && !/^[\d.]+ s$/.test(s))]); }
mkdirSync(`${root}src/data`, { recursive: true });
mkdirSync(`${root}public/landing`, { recursive: true });
writeFileSync(`${root}src/data/forklift-run.json`, JSON.stringify({ fps: FPS, seconds: round(end), frames: count, shown: run.shown.map(([t, s]) => [round(t), s]), messages, steps, poses }));

const tmp = mkdtempSync(join(tmpdir(), 'forklift-'));
const step = (name, args, from, to) => { execFileSync('bunx', ['@gltf-transform/cli@4.5.1', name, join(tmp, from), join(tmp, to), ...args], { stdio: 'ignore' }); return to; };
writeFileSync(join(tmp, 'a.glb'), Buffer.from(model.glb, 'base64'));
console.log('raw', statSync(join(tmp, 'a.glb')).size);
step('dedup', [], 'a.glb', 'b.glb'); step('weld', [], 'b.glb', 'c.glb'); step('simplify', ['--ratio', '0.6', '--error', '0.0008'], 'c.glb', 'd.glb');
execFileSync('bunx', ['@gltf-transform/cli@4.5.1', 'meshopt', join(tmp, 'd.glb'), `${root}public/landing/forklift.glb`, '--level', 'medium'], { stdio: 'inherit' });
rmSync(tmp, { recursive: true });
console.log('glb', statSync(`${root}public/landing/forklift.glb`).size, 'run', statSync(`${root}src/data/forklift-run.json`).size, `${end.toFixed(2)} s`, Object.entries(poses).map(([b, p]) => `${b}:${p.length / 7}`).join(' '));
console.log(messages);
