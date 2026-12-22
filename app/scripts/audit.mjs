// Prints the model check page (mechanism found, connection problems, overlaps).
import { chromium } from "playwright-core";
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
const p = await b.newPage();
p.on("pageerror", e => console.log("PAGE ERROR", String(e)));
await p.goto("http://localhost:4322/app/#/audit");
await p.waitForSelector("[data-audit]", { timeout: 20000 });
await p.waitForTimeout(6000);
for (const t of await p.locator("main section").allInnerTexts()) console.log(t + "\n");
await b.close();
