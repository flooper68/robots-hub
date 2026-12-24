import { expect, test } from "bun:test";
import * as THREE from "three";
import { dynOptions } from "../library/mech/kit";
import { MECHANISMS } from "../library/mechanisms";
import { modelOf } from "../library/models";
import { PROJECTS } from "../projects";
import { Dynamics, loadRapier } from "./dynamics";
import { World } from "./World";

const world = (id: string) => { const m = modelOf(id)!, def = MECHANISMS.find(x => x.id === id)!; return { m, def, w: new World(m.project, m.step) }; };
const run = (w: World, seconds: number) => { for (let i = 0; i < seconds * 60; i++) w.tick(1 / 60); };

test("after a reset the motors stay at zero", () => {
  const { w } = world("gear");
  void w.hub.runForDegrees("A", 360, 720);
  run(w, 2);
  expect(w.hub.angles().A).toBeCloseTo(360, 0);
  w.resetToBuilt();
  run(w, 0.2);
  expect(w.hub.angles().A).toBeCloseTo(0, 3);
});

test("a clutch that has slipped takes the arm back at once", async () => {
  const { m, def, w } = world("clutch"), P = m.project.placements;
  w.useDynamics(new Dynamics(await loadRapier(), w.mech, P, i => P[i].step <= m.step, dynOptions(def, m)));
  const arm = () => parseFloat(def.readouts!(w, m).find(r => r.k === "Arm")!.v.replace("−", "-"));
  void w.hub.runForDegrees("A", 360, 240);
  run(w, 2);
  const stopped = arm();
  expect(stopped).toBeGreaterThan(55); expect(stopped).toBeLessThan(70);
  void w.hub.runForDegrees("A", -60, 240);
  run(w, 0.8);
  expect(stopped - arm()).toBeGreaterThan(45);
});

test("a hand pushes a block, holds it, carries it and lets it fall", async () => {
  const p = PROJECTS.find(p => p.id === "arm")!, w = new World(p, Math.max(...p.placements.map(x => x.step)), { atStart: true });
  const block = p.placements.findIndex(x => x.args?.grip), at = () => new THREE.Vector3(...p.placements[block].pos).applyMatrix4(w.propMatrix(block)!);
  const go = async (to: Partial<Record<"A" | "B" | "C" | "E", number>>, seconds = 2) => {
    for (const [port, deg] of Object.entries(to) as ["A", number][]) void w.hub.runForDegrees(port, deg - w.hub.angles()[port]!, 200);
    for (let i = 0; i < seconds * 60; i++) { w.tick(1 / 60); await Promise.resolve(); }
  };
  /** The arm's own sum: shoulder and elbow for a hand 133 mm out and this many mm up. */
  const hand = (up: number) => {
    const x = 125, y = up - 92, far = Math.hypot(x, y), upper = Math.atan2(y, x) + Math.acos((64 ** 2 + far ** 2 - 127 ** 2) / (128 * far)), fore = Math.atan2(y - 64 * Math.sin(upper), x - 64 * Math.cos(upper));
    return { B: THREE.MathUtils.radToDeg(upper) - 90, C: -THREE.MathUtils.radToDeg(fore) - 22.8 };
  };
  const from = at(), low = hand(3), high = hand(45);
  for (const up of [45, 30, 20, 10]) await go(hand(up), 1); // step by step, as its program does
  await go(low);
  expect(at().distanceTo(from)).toBeLessThan(0.01); // the open hand goes round it
  await go({ E: 60 });
  expect(at().x - from.x).toBeGreaterThan(0.1); // one finger pushed it to the other
  expect(w.hub.angles().E).toBeLessThan(45); // and couldn't close further
  await go(high); await go({ A: -270 });
  expect(at().y).toBeGreaterThan(3);
  expect(Math.abs(at().x - 4)).toBeLessThan(0.1); // a quarter turn to the right
  const before = at();
  await go({ E: 0 });
  expect(at().y).toBeCloseTo(1.2, 5); // straight down onto the table
  expect(Math.hypot(at().x - before.x, at().z - before.z)).toBeLessThan(0.3);
  w.resetToStart();
  expect(at().distanceTo(from)).toBeLessThan(1e-9);
});
