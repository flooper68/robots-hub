// Draws the hero's still pictures (shown until the 3D view is ready, or instead of it) from the 3D view itself.
// Usage: bunx astro build && bunx astro preview   (in another terminal), then   node scripts/landing/record-stills.mjs [address]
import { statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const { chromium } = createRequire(`${root}app/package.json`)('playwright-core');
const address = process.argv[2] ?? 'http://localhost:4321/';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
for (const [name, width, height, scale] of [['hero', 1440, 900, 1.5], ['hero-phone', 390, 844, 2]]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, options) { return get.call(this, type, { ...options, preserveDrawingBuffer: true }); };
  });
  await page.goto(address);
  await page.waitForSelector('[data-hero="live"]', { timeout: 20000 });
  await page.click('[data-from="0"]');
  await page.waitForTimeout(600);
  const picture = await page.evaluate(() => document.querySelector('[data-hero] canvas').toDataURL('image/webp', 0.86).split(',')[1]);
  const file = `${root}public/landing/${name}.webp`;
  writeFileSync(file, Buffer.from(picture, 'base64'));
  console.log(name, Math.round(statSync(file).size / 1024), 'KB');
  await page.close();
}
await browser.close();
