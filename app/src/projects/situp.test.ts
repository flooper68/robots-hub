import { expect, test } from "bun:test";
import { World } from "../sim/World";
import situp from "./situp";

const step = situp.steps.length - 2;
const back = (w: World) => Number(situp.readouts!(w).find(r => r.label === "Back")!.value.replace("°", "").replace("−", "-"));

test("one turn of the rotor lifts the figure once, and lays it down again", () => {
  const w = new World(situp, step), seen: number[] = [];
  expect(back(w)).toBe(-4);
  void w.hub.runForDegrees("A", 360, 180);
  for (let i = 0; i < 180; i++) { w.tick(1 / 60); seen.push(back(w)); }
  const top = Math.max(...seen);
  expect(top).toBeGreaterThan(52);
  expect(Math.min(...seen)).toBeGreaterThan(-7);
  expect(back(w)).toBe(-4);
  // up all the way to the top, then only down: one sit-up, not two
  const k = seen.indexOf(top), turned = (a: number[]) => a.filter((v, i) => i && v < a[i - 1] - 1).length;
  expect(turned(seen.slice(15, k + 1))).toBe(0);
  expect(turned(seen.slice(k).map(v => -v).slice(0, -30))).toBe(0);
});
