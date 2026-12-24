import { expect, test } from "bun:test";
import { World } from "../sim/World";
import wipers from "./wipers";

const run = (w: World, seconds: number) => { for (let i = 0; i < seconds * 60; i++) w.tick(1 / 60); };
const glass = () => new World(wipers, wipers.steps.length - 2);
/** Drops low in the middle of the glass, where both wipers go. */
const inTheWay = (w: World) => w.rain!.drops.filter(d => Math.abs(d.x) < 2 && d.y > -3 && d.y < 1).length;

test("a turn of the crank clears the glass, but not where no wiper gets to", () => {
  const w = glass(), before = w.rain!.drops.length;
  expect(inTheWay(w)).toBeGreaterThan(4);
  w.turnTo("A", 360); // by hand, so no new rain
  expect(inTheWay(w)).toBe(0);
  expect(w.rain!.drops.length).toBeGreaterThan(20); // the corners stay wet
  expect(w.rain!.drops.length).toBeLessThan(before);
});

test("it rains only while a program is at work, and the same rain each time", () => {
  const w = glass();
  run(w, 0.1); // the wipers clear what is under them
  const first = w.rain!.drops.length;
  run(w, 2);
  expect(w.rain!.drops.length).toBe(first);
  void w.hub.sleep(2000);
  run(w, 1.99);
  const wet = w.rain!.drops.map(d => ({ ...d }));
  expect(wet.length).toBeGreaterThan(first + 20);
  w.resetToStart(); run(w, 0.1);
  expect(w.rain!.drops.length).toBe(first);
  void w.hub.sleep(2000);
  run(w, 1.99);
  expect(w.rain!.drops).toEqual(wet);
});
