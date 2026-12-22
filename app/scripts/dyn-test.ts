// Headless check of the dynamics: runs motor moves through the simulated hub, the way a
// program does, and prints the mechanism's live numbers. Run like mech-test (esbuild, node).
//   node dyn-test.mjs catapult "A:-110@1100" "wait:1.5" ...
import { modelOf } from "../src/library/models";
import { MECHANISMS } from "../src/library/mechanisms";
import { World } from "../src/sim/World";
import { Dynamics, loadRapier } from "../src/sim/dynamics";
import { dynOptions } from "../src/library/mech/kit";
import type { Port } from "../src/sim/hub";

const R = await loadRapier();
const SUB = +(process.env.SUB ?? 1);
const [id, ...steps] = process.argv.slice(2);
const def = MECHANISMS.find(m => m.id === id)!;
const m = modelOf(id)!;
const w = new World(m.project, m.step);
const P = m.project.placements;
w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= m.step, dynOptions(def, m)));
let t = 0;
const show = (label: string) => console.log(`  t=${t.toFixed(2)} ${label.padEnd(12)} ` + def.readouts(w, m).map(r => `${r.k} ${r.v}`).join(" · "));
const run = async (secs: number, every = 0.25) => { for (let k = 0; k < secs * 60; k++) { w.tick(1 / 60); t += 1 / 60; await Promise.resolve(); if (k % Math.round(every * 60) === Math.round(every * 60) - 1) show(""); } };
console.log(`== ${id}`);
await run(0.5, 0.5);
for (const s of steps) {
  if (s.startsWith("wait:")) { await run(+s.slice(5)); continue; }
  const [port, rest] = s.split(":"), [deg, speed] = rest.split("@").map(Number);
  let done = false;
  w.hub.runForDegrees(port as Port, deg, speed).then(() => { done = true; });
  show(`> ${s}`);
  for (let k = 0; k < 60 * 8 && !done; k++) { for (let q = 0; q < SUB; q++) w.tick(1 / 60 / SUB); t += 1 / 60; await new Promise(r => setTimeout(r, 0)); if (k % 15 === 14) show(""); }
  show(done ? "done" : "TIMEOUT");
}
