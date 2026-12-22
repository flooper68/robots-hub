// Records the landing page's short videos: real programs running in the workshop, filmed from its own canvas.
// Usage: bun run --cwd app dev   (in another terminal), then   node scripts/landing/record-clips.mjs [name…]
// Needs Chrome and ffmpeg. Writes public/landing/clips/<name>.mp4 and .jpg (the first frame).
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const { chromium } = createRequire(`${root}app/package.json`)('playwright-core');
/** route, background, seconds at most, zoom (1 = the model's bounding sphere fills the height), shift of the view as a share of the sphere [right, up] */
const PAPER = '#ece6e1';
const CLIPS = {
  windmill: { route: 'W01', bg: '#8fd4ea', max: 5, zoom: 1.15, shift: [0, 0] },
  rover: { route: 'R01', bg: '#f2c94c', max: 6, zoom: 1.35, shift: [0, -0.05] },
  grabber: { route: 'G01', bg: '#f0a58f', max: 7, zoom: 1.3, shift: [0, -0.05] },
  forklift: { route: 'P01', bg: '#b9d9a8', max: 7.5, zoom: 1.2, shift: [-0.05, -0.05] },
  scissor: { route: 'm-scissor/0', bg: PAPER, max: 6, zoom: 0.92, shift: [0, 0.18] },
  catapult: { route: 'm-catapult/0', bg: PAPER, max: 5, zoom: 0.9, shift: [0, 0.3] },
  pantograph: { route: 'm-pantograph/0', bg: PAPER, max: 6, zoom: 1.15, shift: [0, 0] },
  crank: { route: 'm-crank/0', bg: PAPER, max: 4, zoom: 1.25, shift: [0, 0] },
  ratchet: { route: 'm-ratchet/0', bg: PAPER, max: 5, zoom: 1.2, shift: [0, 0] },
  ackermann: { route: 'm-ackermann/0', bg: PAPER, max: 6, zoom: 1.2, shift: [0, 0] },
  clock: { route: 'm-clock/0', bg: PAPER, max: 6, zoom: 1.15, shift: [0, 0] },
  claw: { route: 'm-claw/0', bg: PAPER, max: 5, zoom: 1.2, shift: [0, 0] },
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CLIPS);
const out = `${root}public/landing/clips`, tmp = mkdtempSync(join(tmpdir(), 'clips-'));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
for (const name of names) {
  const clip = CLIPS[name];
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error(name, e.message));
  await page.goto(`http://localhost:4322/app/#/code/${clip.route}`);
  await page.waitForSelector('button.primary.tool', { timeout: 40000 });
  await page.waitForFunction(() => window.__stage && window.__world);
  await page.waitForTimeout(1500);
  await page.evaluate(({ bg, zoom, shift }) => {
    const { scene, gl, camera, controls, get, THREE } = window.__stage;
    scene.background = new THREE.Color(bg);
    gl.toneMappingExposure = 1.3;
    const box = new THREE.Box3();
    scene.traverse(o => { if (o.isMesh) for (let q = o; q; q = q.parent) if (q.userData.placement !== undefined) { box.expandByObject(o); break; } });
    // a floor that shows only the shadow
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.22 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = Math.min(0, box.min.y) - 0.02; floor.receiveShadow = true;
    scene.add(floor);
    const ball = box.getBoundingSphere(new THREE.Sphere()), dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const right = new THREE.Vector3().crossVectors(dir, camera.up).normalize(), up = new THREE.Vector3().crossVectors(right, dir);
    const t = ball.center.clone().addScaledVector(right, shift[0] * ball.radius).addScaledVector(up, shift[1] * ball.radius);
    const d = ball.radius / Math.sin(camera.fov * Math.PI / 360) / zoom;
    window.__cam(t.clone().addScaledVector(dir, -d).toArray(), t.toArray());
  }, clip);
  await page.waitForTimeout(700);
  await page.click('button.primary.tool');
  const data = await page.evaluate(async max => {
    const canvas = window.__stage.gl.domElement, w = window.__world;
    const frame = () => new Promise(requestAnimationFrame);
    const t0 = w.hub.time;
    while (w.hub.time === t0 || w.hub.time === 0) await frame();
    const chunks = [], rec = new MediaRecorder(canvas.captureStream(30), { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 24e6 });
    rec.ondataavailable = e => chunks.push(e.data);
    const stopped = new Promise(r => { rec.onstop = r; });
    rec.start();
    const from = performance.now();
    let done = 0;
    while (performance.now() - from < max * 1000 && !(done && performance.now() - done > 1300)) {
      if (!done && /Program finished/.test(document.querySelector('.console')?.innerText ?? '')) done = performance.now();
      await frame();
    }
    rec.stop(); await stopped;
    const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { video: btoa(text), size: [canvas.width, canvas.height] };
  }, clip.max);
  await page.close();
  const raw = join(tmp, `${name}.webm`);
  writeFileSync(raw, Buffer.from(data.video, 'base64'));
  const [w, h] = data.size, cw = Math.min(w, h * 4 / 3), ch = cw * 3 / 4;
  const crop = `crop=${Math.floor(cw / 2) * 2}:${Math.floor(ch / 2) * 2},scale=640:480:flags=lanczos`;
  const ff = args => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args]);
  ff(['-i', raw, '-an', '-vf', `${crop},fps=30`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${out}/${name}.mp4`]);
  ff(['-i', `${out}/${name}.mp4`, '-frames:v', '1', '-q:v', '4', `${out}/${name}.jpg`]);
  console.log(name, data.size.join('x'), Math.round(statSync(`${out}/${name}.mp4`).size / 1024), 'KB');
}
await browser.close();
rmSync(tmp, { recursive: true });
