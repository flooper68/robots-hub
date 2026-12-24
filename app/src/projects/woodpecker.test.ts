import { beforeAll, expect, test } from "bun:test";
import { Dynamics, loadRapier } from "../sim/dynamics";
import { World } from "../sim/World";
import woodpecker from "./woodpecker";

const step = woodpecker.steps.length - 2, P = woodpecker.placements, YELLOW = 7;
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => { R = await loadRapier(); });

/** Turn the cam for some seconds: the pecks the sensor sees, and the pecks the cam asked for. */
function peck(speed: number, seconds: number) {
  const w = new World(woodpecker, step);
  w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, { freeRoot: true }));
  for (let i = 0; i < 30; i++) w.tick(1 / 60);
  const sees = () => w.colour("A").colour === YELLOW;
  expect(sees()).toBe(true);
  w.hub.run("E", speed);
  let seen = 0, on = true;
  for (let i = 0; i < seconds * 60; i++) { w.tick(1 / 60); const now = sees(); if (now && !on) seen++; on = now; }
  return { seen, asked: (w.hub.angles().E ?? 0) / 180 };
}

test("the bird falls back after every push, and the sensor sees each peck", () => {
  for (const speed of [180, 600]) { const { seen, asked } = peck(speed, 4); expect(Math.abs(seen - asked)).toBeLessThan(1); }
});

test("with the cam too fast, the bird misses pecks", () => {
  const { seen, asked } = peck(1000, 4);
  expect(seen).toBeLessThan(asked * 0.7);
});
