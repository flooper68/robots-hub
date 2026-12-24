import { expect, test } from "bun:test";
import { dynOptions } from "../library/mech/kit";
import { MECHANISMS } from "../library/mechanisms";
import { modelOf } from "../library/models";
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
