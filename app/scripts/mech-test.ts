// Headless check of the mechanism models: bodies, joints, couplings, loops, and
// what the tagged parts do across the hand range. Run:
//   npx esbuild scripts/mech-test.ts --bundle --platform=node --format=esm --outfile=<tmp>/mech-test.mjs && node <tmp>/mech-test.mjs [ids…] [-v]
import { assemble } from "../src/kinematics/assemble";
import { Solver } from "../src/kinematics/solve";
import { specOf, partName } from "../src/parts/catalog";
import { modelOf } from "../src/library/models";
import { MECHANISMS } from "../src/library/mechanisms";
import { World } from "../src/sim/World";

const args = process.argv.slice(2), verbose = args.includes("-v");
const ids = args.filter(a => a !== "-v").length ? args.filter(a => a !== "-v") : MECHANISMS.map(m => m.id);
for (const id of ids) {
  const def = MECHANISMS.find(m => m.id === id)!;
  let m;
  try { m = modelOf(id)!; } catch (e) { console.log(`\n== ${id}: BUILD FAILED ${(e as Error).message}`); continue; }
  const P = m.project.placements;
  const mech = assemble(P, specOf, i => P[i].step <= m.step);
  const s = new Solver(mech);
  const name = (b: number) => (mech.members.get(b) ?? []).map(i => partName(P[i])).slice(0, 3).join(", ");
  console.log(`\n== ${id}: ${mech.bodies.length} bodies, ${mech.joints.length} joints, ${mech.couplings.length} couplings, ${mech.loops.length} loops`);
  if (verbose) {
    for (const j of mech.joints) console.log(`  ${j.type.padEnd(11)} ${name(j.parent)} → ${name(j.child)}`);
    for (const l of mech.loops) console.log(`  loop ${l.type} ${name(l.a)} ↔ ${name(l.b)}`);
  }
  mech.issues.forEach(x => console.log("  ISSUE", x));
  const port = def.hand.port;
  const bodyOf = (tag: string) => mech.bodyOf.get(`${m.tags[tag]}:main`);
  const fmt = (b: number) => { const j = mech.jointOfChild.get(b); const v = s.value.get(b) ?? 0; return j?.type === "prismatic" ? `${(v * 8).toFixed(1)}mm` : `${((v * 180) / Math.PI).toFixed(1)}°`; };
  // sweep out from 0 to each end, the way a hand would
  let worst = 0, at = 0;
  const lo = Math.max(def.hand.min, -720), hi = Math.min(def.hand.max, 720), stepA = 2;
  const rows: string[] = [];
  for (const [from, to] of [[0, hi], [hi, lo], [lo, 0]]) {
    const dir = Math.sign(to - from) || 1;
    for (let a = from; dir > 0 ? a <= to : a >= to; a += dir * stepA) {
      s.update({ [port]: a });
      const e = s.loopError();
      if (e > worst) { worst = e; at = a; }
      if (from === 0 && a % Math.max(10, Math.round((hi - lo) / 8 / 10) * 10) === 0) {
        const out = [`${port}=${a}`];
        for (const t of Object.keys(m.tags)) { const b = bodyOf(t); if (b !== undefined && b !== mech.root && mech.jointOfChild.get(b)) out.push(`${t}=${fmt(b)}`); }
        rows.push("  " + out.join("  "));
      }
    }
  }
  rows.slice(0, verbose ? 99 : 5).forEach(r => console.log(r));
  // the page's live numbers, across the range
  const w = new World(m.project, m.step);
  const marks = [lo, lo / 2, 0, hi / 2, hi].map(Math.round);
  for (const a of [...new Set(marks)].sort((x, y) => x - y)) {
    for (let k = 0; k <= 40; k++) { w.setMotor(port, (a * k) / 40); w.tick(0); }
    console.log(`  ${port}=${a}: ` + def.readouts(w, m).map(r => `${r.k} ${r.v}`).join(" · "));
  }
  console.log(`  loop error max ${worst.toExponential(1)} at ${port}=${at}${worst > 1e-3 ? "   <-- DOESN'T CLOSE" : ""}`);
}
