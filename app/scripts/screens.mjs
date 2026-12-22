// Screenshots of every screen at the design's tablet size (1194 × 834).
// Usage: node scripts/screens.mjs [name…]   (needs bun run dev)
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE ?? "http://localhost:4322/app/";
const out = new URL("../shots/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const SCREENS = {
  build: "#/build", play: "#/play/13", "play-done": "#/play/99", programs: "#/program", code: "#/code/P01",
  mechanisms: "#/mechanisms", "mech-four": "#/mechanisms/fourbar", "mech-gear": "#/mechanisms/gear",
  parts: "#/parts", checklist: "#/parts/checklist", anatomy: "#/anatomy", "code-mech": "#/code/m-crank/0",
};
const want = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=metal", "--enable-gpu"] });
const page = await browser.newPage({ viewport: { width: 1194, height: 834 }, deviceScaleFactor: 2 });
page.on("pageerror", e => console.log("PAGE ERROR", String(e)));
page.on("console", m => { if (m.type() === "error") console.log("CONSOLE", m.text()); });
await page.goto(BASE);
await page.waitForSelector(".shell", { timeout: 30000 });
// some progress so the screens show their states
await page.evaluate(() => {
  localStorage.setItem("rh:missing:forklift", JSON.stringify({ [`rack[["n",13]]`]: true }));
});
for (const [name, hash] of Object.entries(SCREENS)) {
  if (want.length && !want.includes(name)) continue;
  await page.goto(BASE + hash);
  await page.reload();
  await page.waitForTimeout(name === "parts" || name === "mechanisms" ? 15000 : 4000);
  await page.screenshot({ path: `${out}screen-${name}.png` });
  console.log("saved", name);
}
await browser.close();
