import { expect, test } from "bun:test";
import { World } from "../sim/World";
import frog from "./frog";

const GREEN = 6, RED = 9, NONE = -1, MOUTH = [-35, -10, 0];
/** The frog with its mouth at this angle. */
function at(angle: number) {
  const w = new World(frog, frog.steps.length - 2);
  void w.hub.runForDegrees("E", angle, 200);
  for (let i = 0; i < 90; i++) w.tick(1 / 60);
  return w;
}
const jaw = (w: World, label: string) => Number(frog.readouts!(w).find(r => r.label === label)!.value.replace("°", ""));

test("one motor opens both jaws, the lower one by 5 degrees for every 7", () => {
  const w = at(-35);
  expect(jaw(w, "Upper jaw")).toBe(35);
  expect(jaw(w, "Lower jaw")).toBe(25);
});

test("the sensor sees the flies past the jaws, and nothing when there is none", () => {
  for (const angle of MOUTH) {
    const w = at(angle);
    w.hold(null); expect(w.colour("A").colour).toBe(NONE);
    w.hold(0); expect(w.colour("A").colour).toBe(GREEN);
    w.hold(1); expect(w.colour("A").colour).toBe(RED);
  }
});

test("flies slide in before the sensor sees them, and only the red one goes back out", () => {
  const w = new World(frog, frog.steps.length - 1), [[from, to], [from2, to2]] = frog.cards!.visitors;
  w.hub.time = 10; w.hub.colour("A"); // the program's first look
  const at = (t: number) => { w.hub.time = 10 + t; return w.cardShown(); };
  expect(at(from - 1)).toBeNull();
  expect(at(from - 0.15)!.away).toBeCloseTo(0.5);
  expect(at(from + 0.1)).toEqual({ no: 0, away: 0 });
  expect(at(to + 0.1)).toBeNull();
  expect(at(from2 + 0.1)).toEqual({ no: 1, away: 0 });
  expect(at(to2 + 0.15)!.away).toBeCloseTo(0.5);
});
