// Done-condition test: write a program that moves the lift, run it, and check
// the 3D scene moves the way the real mechanism would.
import { chromium } from "playwright-core";

const PROGRAM = `from hub import port, light_matrix
import motor, runloop

async def main():
    light_matrix.write("UP")
    await motor.run_for_degrees(port.C, -270, 180)   # backwards = forks up
    print("top:", motor.relative_position(port.C))
    await runloop.sleep_ms(400)
    light_matrix.write("DN")
    await motor.run_for_degrees(port.C, 270, 180)
    print("bottom:", motor.relative_position(port.C))

runloop.run(main())
`;

const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
p.on("pageerror", e => console.log("PAGE ERROR", String(e)));
await p.goto("http://localhost:4322/app/#/code/P02");
await p.waitForSelector(".monaco-editor");
await p.evaluate(code => localStorage.setItem("rh:code:P02", JSON.stringify(code)), PROGRAM);
await p.reload(); await p.waitForSelector(".monaco-editor");
await p.waitForTimeout(1200);
// look at the mast from the front-right, a little above
// close up on the mast from the front-left, below the motor: gear, rack and carriage in view
await p.evaluate(() => window.__cam([2, 8, -9], [-7, 9, 0]));
await p.click("button:text-is(\"Run\")").catch(() => p.click("button:has-text(\"Run\")"));

const sample = () => p.evaluate(() => {
  const w = window.__world, P = w.project.placements;
  const gi = P.findIndex(x => x.part === "gear"), ri = P.findIndex(x => x.part === "rack");
  const mi = P.findIndex(x => x.part === "motorL");
  const gear = w.mech.bodyOf.get(gi + ":main"), rack = w.mech.bodyOf.get(ri + ":main"), rotor = w.mech.bodyOf.get(mi + ":rotor"), root = w.mech.root;
  const rel = b => w.bodyMatrix(root).clone().invert().multiply(w.bodyMatrix(b)).elements;
  const g = rel(gear), r = rel(rack), ro = rel(rotor);
  return {
    t: w.hub.time, C: w.hub.angles().C,
    gearDeg: Math.atan2(g[1], g[0]) * 57.2958,       // rotation of the gear about z, relative to the chassis
    rotorDeg: Math.atan2(ro[1], ro[0]) * 57.2958,
    rackRiseMm: r[13] * 8,                           // carriage lift, relative to the chassis
    rackTilt: Math.abs(r[1]) + Math.abs(r[4]),       // should stay 0: slides, doesn't rotate
    console: document.querySelector(".console").innerText.split("\n").slice(-1)[0],
  };
});

let worst = 0, n = 0;
for (let i = 0; i < 24; i++) {
  await p.waitForTimeout(250);
  const s = await sample();
  // rack rise must equal gear turn × pitch radius (10 mm), and the rotor must turn with the gear
  // unwrap the gear angle (atan2 wraps at ±180°) using the motor angle as a guide
  let gear = s.gearDeg; while (gear - -s.C > 180) gear -= 360; while (gear - -s.C < -180) gear += 360;
  if (Math.abs(gear - s.rotorDeg - Math.round((gear - s.rotorDeg) / 360) * 360) > 0.01) console.log("  ✗ rotor and gear disagree");
  const expected = gear / 360 * 12 * 3.2; // 12 teeth a turn, 3.2 mm a rack tooth
  const err = Math.abs(expected - s.rackRiseMm);
  worst = Math.max(worst, err); n++;
  console.log(`t=${s.t.toFixed(2)}s C=${s.C.toFixed(0)}° gear=${gear.toFixed(1)}° rotor=${s.rotorDeg.toFixed(1)}° rise=${s.rackRiseMm.toFixed(1)}mm expected=${expected.toFixed(1)}mm tilt=${s.rackTilt.toFixed(4)} | ${s.console}`);
  if (i % 3 === 0) await p.locator(".viewport").screenshot({ path: `shots/lift-${String(i).padStart(2, "0")}.png` });
  if (s.console.includes("finished")) break;
}
console.log(`\nchecked ${n} frames; worst rack-vs-gear mismatch ${worst.toFixed(2)} mm`);
console.log(await p.$eval(".console", el => el.innerText));
await b.close();
