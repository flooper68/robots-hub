// Films the tutorial videos from the app's own models, programs and screens.
// Usage: node scripts/videos/record.mjs [--draft] [--jobs=3] id…
// The words are in app/src/film/videos/<id>.tsx. Each needs its voice in .videos/voice/<id>.mp3 (see scripts/videos/README.md);
// --draft works without one, and only makes a sheet of pictures in .videos/draft/<id>.jpg.
// The silent clips of the robots and mechanisms are in app/src/film/clips.tsx. They need no voice and get no captions.
// Needs Chrome and ffmpeg. Writes public/videos/<id>.mp4, .jpg (the poster) and .vtt (the captions).
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { align } from './align.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url)), work = `${root}.videos/`, out = `${root}public/videos/`;
const { chromium } = createRequire(`${root}app/package.json`)('playwright-core');
const { createServer } = await import(`${root}app/node_modules/vite/dist/node/index.js`);
const args = process.argv.slice(2), draft = args.includes('--draft'), jobs = +(args.find(a => a.startsWith('--jobs='))?.slice(7) ?? 3);
const FPS = 30, LEAD = 0.5, SCALE = 1.25, EVERY = 2.2;
const ids = args.filter(a => !a.startsWith('--'));
if (!ids.length) throw new Error('Which videos? Name them, for example: ratio pins');

/** At most two films at a time on this computer, however many of these scripts run: each one keeps a graphics card busy. */
const SEATS = [0, 1].map(k => `${work}seat-${k}`);
async function seat() {
  for (;;) {
    for (const s of SEATS) {
      try { mkdirSync(s); writeFileSync(`${s}/pid`, String(process.pid)); return () => rmSync(s, { recursive: true, force: true }); } catch { /* taken */ }
      try { process.kill(+readFileSync(`${s}/pid`, 'utf8'), 0); } catch (e) { if (e.code === 'ESRCH') rmSync(s, { recursive: true, force: true }); }
    }
    await new Promise(r => setTimeout(r, 500));
  }
}
for (const d of [work + 'voice', work + 'draft', work + 'timing', out]) mkdirSync(d, { recursive: true });

// its own copy of the app, that doesn't reload when somebody saves a file half way through
const app = await createServer({ root: `${root}app`, configFile: `${root}app/vite.config.ts`, logLevel: 'error', server: { port: 4400 + (process.pid % 500), strictPort: false, hmr: false, watch: null } });
await app.listen();
const address = `http://localhost:${app.httpServer.address().port}/app/`;

/** A clock that only moves when told to, so every frame of the video gets the time it needs. */
const clock = () => {
  const real = { now: performance.now.bind(performance), date: Date.now, set: setTimeout.bind(window) }, base = real.date();
  window.__real = real.set;
  let now = 0, ids = 1, frames = new Map(), timers = new Map();
  performance.now = () => now; Date.now = () => base + now;
  const D = Date; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(base + now); } static now() { return base + now; } };
  window.requestAnimationFrame = f => { frames.set(ids, f); return ids++; }; window.cancelAnimationFrame = i => { frames.delete(i); };
  const add = (f, ms, args, every) => { timers.set(ids, { f, at: now + Math.max(0, +ms || 0), args, every }); return ids++; };
  window.setTimeout = (f, ms, ...a) => add(f, ms, a); window.setInterval = (f, ms, ...a) => add(f, ms, a, Math.max(4, +ms || 0));
  window.clearTimeout = window.clearInterval = i => { timers.delete(i); };
  const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const due = async () => { for (let k = 0; k < 6; k++) { const list = [...timers].filter(([, t]) => t.at <= now).sort((a, b) => a[1].at - b[1].at); if (!list.length) break; for (const [i, t] of list) { if (!timers.has(i)) continue; if (t.every) t.at = now + t.every; else timers.delete(i); try { t.f(...t.args); } catch (e) { console.error(e); } } await breathe(); } };
  window.__pending = 0;
  const f0 = window.fetch; window.fetch = (...a) => { window.__pending++; return f0(...a).finally(() => real.set(() => { window.__pending--; }, 0)); };
  window.__clock = { async step(ms) {
    now += ms; await due();
    const list = [...frames.values()]; frames = new Map(); for (const f of list) { try { f(now); } catch (e) { console.error(e); } }
    for (const a of document.getAnimations()) { if (a.playState === 'running') a.pause(); if (a.currentTime !== null) a.currentTime += ms; }
    await breathe(); await due();
  } };
};
const stamp = t => { const ms = Math.round(t * 1000); return `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`; };
/** Captions of at most two short lines. */
function captions(timing, starts) {
  const cues = [];
  timing.scenes.forEach((s, i) => { const shift = starts[i] - s.start; for (const x of s.sentences) {
    const parts = Math.ceil(x.text.length / 80), words = x.text.split(' '), size = x.text.length / parts; let from = 0, text = '', used = 0;
    for (const [k, w] of words.entries()) { text += (text ? ' ' : '') + w; const at = used + text.length; if (k === words.length - 1 || (at >= size * (cues.at(-1)?.key === x ? cues.filter(c => c.key === x).length + 1 : 1) && words.length - k > 2)) { cues.push({ key: x, a: shift + x.start + (from / x.text.length) * (x.end - x.start), b: shift + x.start + (at / x.text.length) * (x.end - x.start) + (k === words.length - 1 ? 0.3 : 0), text }); used = at + 1; from = used; text = ''; } }
  } });
  const fold = t => { if (t.length <= 44) return t; const mid = t.length / 2; let at = -1; for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (at < 0 || Math.abs(i - mid) < Math.abs(at - mid))) at = i; return `${t.slice(0, at)}\n${t.slice(at + 1)}`; };
  return `WEBVTT\n\n${cues.map(c => `${stamp(c.a)} --> ${stamp(c.b)}\n${fold(c.text)}\n`).join('\n')}`;
}

/** Nothing here takes a minute: when it does, something is stuck. */
const soon = (what, p) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(`stuck: ${what}`)), 60000); })]).finally(() => clearTimeout(t)); };

/** The width and height of a JPEG, from its header. */
const sizeOf = jpg => { for (let i = 2; i < jpg.length - 9;) { const m = jpg[i + 1]; if (m >= 0xc0 && m <= 0xc3) return [jpg.readUInt16BE(i + 7), jpg.readUInt16BE(i + 5)]; i += 2 + jpg.readUInt16BE(i + 2); } return [0, 0]; };

let failed = 0;
async function film(browser, id) {
  const began = Date.now(), problems = [];
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: draft ? 0.75 : SCALE });
  page.on('pageerror', e => problems.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) problems.push(m.text()); });
  await page.addInitScript(clock);
  const open = ms => page.goto(`${address}film.html?v=${id}`).then(() => page.waitForFunction(() => window.__film, null, { timeout: ms, polling: 200 }));
  await open(20000).catch(() => open(40000)).catch(() => { throw new Error(`${id}: no film. ${problems.join(' | ')}`); }); // the first visit can fail while Vite prepares a new import
  const video = await page.evaluate(() => window.__film.video), silent = video.silent, voice = `${work}voice/${id}.mp3`, spoken = !silent && existsSync(voice), every = silent ? 1 : EVERY;
  if (!spoken && !silent && !draft) throw new Error(`${id}: no voice in ${voice}`);
  let timing;
  if (spoken) { timing = align(voice, video.scenes); if (timing.worst > 0.7) problems.push(`the voice may not match the words (${timing.worst.toFixed(2)})`); for (const s of timing.scenes) { s.start += LEAD; s.end += LEAD; for (const x of s.sentences) { x.start += LEAD; x.end += LEAD; } } timing.seconds += LEAD; }
  const { seconds, starts } = await page.evaluate(t => window.__film.load(t), timing);
  const frames = Math.round(seconds * FPS), cdp = await page.context().newCDPSession(page), want = [1280, 720];
  // Chrome now and then gives a picture before the window has its full size, so its size is checked
  const shoot = async quality => {
    for (let n = 0; n < 40; n++) {
      const jpg = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality, optimizeForSpeed: true })).data, 'base64'), [w, h] = sizeOf(jpg);
      if (w === want[0] && h === want[1]) return jpg;
      if (n === 39) throw new Error(`${id}: the picture is ${w} by ${h}, not ${want.join(' by ')}`);
      await new Promise(r => setTimeout(r, 50));
    }
  };
  let ff, done;
  if (!draft) {
    // the voice, with the scenes' extra pauses in it
    const parts = silent ? [] : timing.scenes.map((s, i) => { const a = i ? s.start - LEAD - 0.05 : 0, b = i < timing.scenes.length - 1 ? timing.scenes[i + 1].start - LEAD - 0.05 : timing.seconds - LEAD; return `[1:a]atrim=${a.toFixed(3)}:${b.toFixed(3)},asetpts=PTS-STARTPTS,apad=pad_dur=${video.scenes[i].hold}[p${i}]`; });
    const audio = `${parts.join(';')};${parts.map((_, i) => `[p${i}]`).join('')}concat=n=${parts.length}:v=0:a=1,adelay=${LEAD * 1000}:all=1,loudnorm=I=-17:TP=-2:LRA=9,aresample=44100,apad[a]`;
    ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', ...(silent ? [] : ['-i', voice, '-filter_complex', audio, '-map', '0:v', '-map', '[a]']), '-c:v', 'libx264', '-preset', 'slow', '-crf', '29', '-tune', 'animation', '-pix_fmt', 'yuv420p', '-g', '300', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', ...(silent ? [] : ['-c:a', 'aac', '-b:a', '72k', '-ac', '1']), '-t', seconds.toFixed(3), '-movflags', '+faststart', `${work}${id}-part.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
    done = new Promise((ok, no) => ff.on('close', c => (c ? no(new Error(`${id}: ffmpeg ${c}`)) : ok())));
  }
  const sheet = [];
  for (let f = 0; f < frames; f++) {
    const input = await soon(`${id} at ${(f / FPS).toFixed(1)} s`, page.evaluate(dt => window.__film.tick(dt), 1 / FPS)).catch(async e => { if (!draft) throw e; problems.push(`stopped at ${(f / FPS).toFixed(1)} s: ${e.message.split('\n')[0]}`); sheet.push(await shoot(80)); return null; });
    if (!input) { failed++; break; }
    for (const [kind, a, b] of input) { if (kind === 'move') await page.mouse.move(a, b); else if (kind === 'down') await page.mouse.down(); else if (kind === 'up') await page.mouse.up(); else if (kind === 'type') await page.keyboard.type(a); else if (kind === 'key') await page.keyboard.press(a); }
    if (draft) { if (Math.floor(f / (every * FPS)) !== Math.floor((f - 1) / (every * FPS))) sheet.push(await shoot(80)); continue; }
    const jpg = await shoot(93);
    if (f === Math.round((video.poster ?? 1.6) * FPS)) { writeFileSync(`${work}${id}-poster.jpg`, jpg); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${work}${id}-poster.jpg`, '-vf', 'scale=1280:-1', '-q:v', '5', `${out}${id}.jpg`]); rmSync(`${work}${id}-poster.jpg`); }
    if (!ff.stdin.write(jpg)) await new Promise(r => ff.stdin.once('drain', r));
  }
  const { running, ended } = await page.evaluate(() => ({ running: window.__film.state.running, ended: window.__film.state.ended }));
  if (silent && (running || ended)) console.log(`${id}: ${running ? 'the last program was still running at the end' : `the last program ended at ${ended.toFixed(1)} s`}`);
  await page.close();
  if (draft) {
    const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-i', '-', '-vf', `scale=640:-1,tile=4x${Math.ceil(sheet.length / 4)}`, '-frames:v', '1', '-q:v', '3', `${work}draft/${id}.jpg`], { stdio: ['pipe', 'inherit', 'inherit'] });
    p.stdin.end(Buffer.concat(sheet)); await new Promise(r => p.on('close', r));
  } else {
    ff.stdin.end(); await done; renameSync(`${work}${id}-part.mp4`, `${out}${id}.mp4`);
    if (!silent) writeFileSync(`${out}${id}.vtt`, captions(timing, starts));
    if (!silent) writeFileSync(`${work}timing/${id}.json`, JSON.stringify({ seconds, starts, timing }));
  }
  console.log(`${id}: ${seconds.toFixed(1)} s${draft ? '' : `, ${(statSync(`${out}${id}.mp4`).size / 1e6).toFixed(1)} MB`}, made in ${Math.round((Date.now() - began) / 1000)} s${problems.length ? `\n  ! ${[...new Set(problems)].join('\n  ! ')}` : ''}`);
}

const queue = [...ids];
await Promise.all(Array.from({ length: Math.min(jobs, ids.length) }, async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--force-color-profile=srgb'] });
  for (let id; (id = queue.shift());) {
    const leave = await seat();
    await film(browser, id).catch(e => { failed++; console.error(`${id}: ${String(e.message ?? e).split('\n').slice(0, 2).join(' ')}`); }).finally(leave);
  }
  await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))]);
}));
await app.close();
process.exit(failed ? 1 : 0);
