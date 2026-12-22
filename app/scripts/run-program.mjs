// Runs the forklift program in headless Chrome and logs what the robot does.
// Usage: node scripts/run-program.mjs [seconds]
import { chromium } from "playwright-core";
const secs = +(process.argv[2] ?? 12);
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.on("pageerror", e => console.log("PAGE ERROR", String(e)));
await p.goto("http://localhost:4322/app/#/code/P01");
await p.waitForSelector("button:has-text(\"Run\")");
await p.waitForTimeout(1500);
await p.evaluate(() => localStorage.removeItem("rh:code:P01"));
await p.reload(); await p.waitForTimeout(2500);
await p.click("button.primary.tool");
let shot = 0;
for (let t = 0; t < secs; t += 0.5) {
  await p.waitForTimeout(500);
  const s = await p.evaluate(() => {
    const w = window.__world, a = w.hub.angles(), c = w.solver.chassis, e = w.payload.elements;
    const d = (() => { try { return w.distance("D"); } catch { return "?"; } })();
    return `t=${w.hub.time.toFixed(1)} A=${Math.round(a.A)} B=${Math.round(a.B)} C=${Math.round(a.C)} chassis x=${c.x.toFixed(1)} z=${c.z.toFixed(1)} yaw=${(c.yaw * 57.3).toFixed(0)}° dist=${d} pallet x=${e[12].toFixed(1)} y=${e[13].toFixed(2)} z=${e[14].toFixed(1)}`;
  });
  const c = await p.$eval(".console", el => el.innerText.split("\n").slice(-1)[0]);
  console.log(s, "|", c);
  if (t % 1.5 === 0) await p.locator(".viewport").screenshot({ path: `shots/run-${shot++}.png` });
  if (c.includes("Goal") || c.includes("Error")) break;
}
await b.close();
