// Sweeps every mechanism (and robot) through its range and lists parts that pass through each other.
import { assemble } from "../src/kinematics/assemble";
import { Solver } from "../src/kinematics/solve";
import { Collider } from "../src/kinematics/collide";
import { specOf, partName } from "../src/parts/catalog";
import { modelOf } from "../src/library/models";
import { MECHANISMS } from "../src/library/mechanisms";
import * as THREE from "three";
import { PROJECTS } from "../src/projects";

// physics models are left out: their parts are meant to touch (a ball, an arm against a stop), and the physics keeps them apart
const ids = process.argv.slice(2).length ? process.argv.slice(2) : MECHANISMS.filter(m => m.engine !== "dynamic").map(m => m.id);
for (const id of ids.filter(i => MECHANISMS.some(m => m.id === i))) {
  const def = MECHANISMS.find(m => m.id === id)!, m = modelOf(id)!, P = m.project.placements;
  const inc = (i: number) => P[i].step <= m.step;
  const mech = assemble(P, specOf, inc), s = new Solver(mech), c = new Collider(mech, P, inc);
  const pose = (b: number) => s.matrix.get(b) ?? new THREE.Matrix4();
  const lo = Math.max(def.hand.min, -720), hi = Math.min(def.hand.max, 720);
  const found = new Map<string, number[]>();
  for (const [from, to] of [[0, hi], [hi, lo], [lo, 0]]) {
    const dir = Math.sign(to - from) || 1;
    for (let a = from; dir > 0 ? a <= to : a >= to; a += dir * 4) {
      s.update({ [def.hand.port]: a });
      for (const h of c.check(pose)) {
        const k = `#${h.a} ${partName(P[h.a])} ↔ #${h.b} ${partName(P[h.b])}`;
        if (!found.has(k)) found.set(k, []);
        found.get(k)!.push(a);
      }
    }
  }
  console.log(`${found.size ? "✗" : "✓"} ${id}`);
  for (const [k, as] of found) console.log(`    ${k}  at ${def.hand.port}=${Math.min(...as)}…${Math.max(...as)}`);
}

// robots: sweep each hand control (the forklift's lift) through its range
for (const pr of PROJECTS) {
  if (process.argv.slice(2).length && !process.argv.slice(2).includes(pr.id)) continue;
  const P = pr.placements, step = Math.max(...pr.steps.map((s, i) => (s.program ? -1 : i)));
  const inc = (i: number) => P[i].step <= step && !P[i].prop;
  const mech = assemble(P, specOf, inc), s = new Solver(mech), c = new Collider(mech, P, inc);
  const pose = (b: number) => s.matrix.get(b) ?? new THREE.Matrix4();
  const found = new Map<string, number[]>();
  for (const ctl of pr.controls) {
    for (let a = ctl.min; a <= ctl.max; a += 6) {
      s.update({ [ctl.port]: a });
      for (const h of c.check(pose)) {
        const k = `#${h.a} ${partName(P[h.a])} ↔ #${h.b} ${partName(P[h.b])}`;
        if (!found.has(k)) found.set(k, []);
        found.get(k)!.push(a);
      }
    }
  }
  s.update({});
  for (const h of c.check(pose)) { const k = `#${h.a} ${partName(P[h.a])} ↔ #${h.b} ${partName(P[h.b])}`; if (!found.has(k)) found.set(k, [0]); }
  console.log(`${found.size ? "✗" : "✓"} robot ${pr.id}`);
  for (const [k, as] of found) console.log(`    ${k}  at ${Math.min(...as)}…${Math.max(...as)}`);
}
