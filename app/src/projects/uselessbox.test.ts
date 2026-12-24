import { expect, test } from "bun:test";
import { Dynamics, loadRapier } from "../sim/dynamics";
import { World } from "../sim/World";
import uselessbox from "./uselessbox";

const step = uselessbox.steps.length - 2, R = await loadRapier(), P = uselessbox.placements;
const box = () => { const w = new World(uselessbox, step); w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, { freeRoot: true })); return w; };
const run = (w: World, seconds: number) => { for (let i = 0; i < seconds * 60; i++) w.tick(1 / 60); };
const lever = (w: World) => w.hub.absolutePosition("C");

test("a lever stays where a hand puts it, until the arm pushes it back", () => {
  const w = box();
  w.flip(); run(w, 0.5);
  expect(lever(w)).toBeLessThan(-40);
  run(w, 5);
  expect(lever(w)).toBeLessThan(-40); // its own friction holds it
  void w.hub.runToRelativePosition("A", 117, 400); run(w, 1.5);
  expect(Math.abs(lever(w))).toBeLessThan(6);
  void w.hub.runToRelativePosition("A", 0, 400); run(w, 1.5);
  expect(Math.abs(lever(w))).toBeLessThan(6);
  expect(w.leverOn.length).toBe(1);
  expect(w.leverOn[0]).toBeGreaterThan(5);
  w.useDynamics(null);
});

test("a visitor flips the lever only while a program looks at it", () => {
  const w = box();
  run(w, 3);
  expect(w.leverOn.length).toBe(0);
  for (let i = 0; i < 90; i++) { lever(w); w.tick(1 / 60); }
  expect(w.leverOn.length).toBe(1);
  w.resetToStart();
  expect(w.leverOn.length).toBe(0);
  expect(Math.abs(lever(w))).toBeLessThan(2);
  w.useDynamics(null);
});

test("a program that drives the lever's motor holds it, like any other", () => {
  const w = box();
  void w.hub.runToRelativePosition("C", -30, 300); run(w, 1);
  void w.hub.runToRelativePosition("A", 100, 300); run(w, 0.5);
  w.flip(); run(w, 0.5);
  expect(Math.abs(lever(w) + 30)).toBeLessThan(3);
  w.useDynamics(null);
});
