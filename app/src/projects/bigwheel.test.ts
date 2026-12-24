import { beforeAll, expect, test } from "bun:test";
import { Dynamics, loadRapier } from "../sim/dynamics";
import { World } from "../sim/World";
import bigwheel from "./bigwheel";

const step = bigwheel.steps.length - 2, P = bigwheel.placements;
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => { R = await loadRapier(); });

/** One turn of the wheel: the most any cabin leans on the way, and in the second after the stop. */
function turn(speed: number, ramp: number) {
  const w = new World(bigwheel, step);
  w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, { freeRoot: true }));
  const askew = () => Number(bigwheel.readouts!(w).find(r => r.label === "Most askew")!.value.replace("°", ""));
  for (let i = 0; i < 30; i++) w.tick(1 / 60);
  expect(askew()).toBeLessThan(1);
  void w.hub.runForDegrees("E", 360, speed, { acc: ramp, dec: ramp });
  let way = 0, after = 0, end = 0;
  for (let i = 0; i < 600 && end < 60; i++) { w.tick(1 / 60); if ((w.hub.angles().E ?? 0) < 359) way = Math.max(way, askew()); else { end++; after = Math.max(after, askew()); } }
  expect(end).toBe(60);
  return { way, after };
}

test("the cabins stay level while the wheel turns slowly", () => {
  const { way, after } = turn(60, 1000);
  expect(way).toBeLessThan(10);
  expect(after).toBeLessThan(10);
});

test("a sudden stop makes the cabins swing, a gentle one doesn't", () => {
  expect(turn(180, 1000).after).toBeGreaterThan(8);
  expect(turn(180, 100).after).toBeLessThan(3);
});
