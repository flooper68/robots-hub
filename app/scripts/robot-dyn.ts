import * as THREE from "three";
// A robot on the physics engine, headless: run its motors like a program would and print
// where the robot and its loose props end up.
import { PROJECTS } from "../src/projects";
import { World } from "../src/sim/World";
import { Dynamics, loadRapier } from "../src/sim/dynamics";
import type { Port } from "../src/sim/hub";
const R = await loadRapier();
const [id, ...steps] = process.argv.slice(2);
const pr = PROJECTS.find(p => p.id === id)!;
const step = pr.steps.length - 2;
const w = new World(pr, step, { atStart: true });
const d = new Dynamics(R, w.mech, pr.placements, i => pr.placements[i].step <= step, { freeRoot: true, start: pr.start });
w.useDynamics(d);
const ball = pr.placements.findIndex(p => p.part === "ball");
let t = 0;
const show = (l: string) => {
  const m = w.bodyMatrix(w.mech.root).elements, b = ball >= 0 ? w.propMatrix(ball)?.elements : null;
  const bp = ball >= 0 ? new THREE.Vector3(...pr.placements[ball].pos).applyMatrix4(w.propMatrix(ball) ?? new THREE.Matrix4()).toArray() : null;
  void b;
  const qi = pr.placements.findIndex(p => p.part === "qrack");
  let tip = "";
  if (qi >= 0) {
    const qb = w.mech.bodyOf.get(`${qi}:main`)!;
    const pm = new THREE.Matrix4().compose(new THREE.Vector3(...pr.placements[qi].pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...pr.placements[qi].rot!)), new THREE.Vector3(1, 1, 1));
    const v = new THREE.Vector3(-10, 0, 0).applyMatrix4(pm).applyMatrix4(w.bodyMatrix(qb));
    tip = ` claw tip ${v.toArray().map(x => x.toFixed(2)).join(",")}`;
  }
  console.log(`t=${t.toFixed(2)} ${l.padEnd(14)} root x=${m[12].toFixed(2)} y=${m[13].toFixed(2)} z=${m[14].toFixed(2)} tilt=${(Math.acos(Math.min(1, m[5])) * 57.3).toFixed(1)}° motors ${JSON.stringify(w.hub.angles())}${bp ? " ball " + bp.map(v => v.toFixed(2)).join(",") : ""}${tip}`);
};
const tick = async (n: number) => { for (let k = 0; k < n; k++) { for (let q = 0; q < 4; q++) w.tick(1 / 240); t += 1 / 60; await Promise.resolve(); } };
await tick(30); show("settled");
for (const s of steps) {
  if (s.startsWith("wait:")) { await tick(+s.slice(5) * 60); show(s); continue; }
  const [kind, a, b2] = s.split(":");
  let done = false;
  if (kind === "drive") { w.hub.pair(0, "A", "B"); w.hub.moveForDegrees(0, +a, 0, +(b2 ?? 300)).then(() => { done = true; }); }
  else w.hub.runForDegrees(kind as Port, +a, +(b2 ?? 300)).then(() => { done = true; });
  for (let k = 0; k < 600 && !done; k++) await tick(1);
  show(`${s}${done ? "" : " TIMEOUT"}`);
}
