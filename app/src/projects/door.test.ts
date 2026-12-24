import { expect, test } from "bun:test";
import * as THREE from "three";
import { World } from "../sim/World";
import door from "./door";

const GINGER = 0, QUICK = 1, OPEN = 225;
const make = () => new World(door, door.steps.length - 1, { atStart: true });
const run = (w: World, seconds: number, each?: () => void) => { for (let i = 0; i < Math.round(seconds * 60); i++) { w.tick(1 / 60); each?.(); } };
const until = (w: World, ok: () => boolean) => { let n = 0; do w.tick(1 / 60); while (!ok() && ++n < 1500); expect(n).toBeLessThan(1500); };
const near = (w: World) => { const mm = w.hub.distance("E"); return mm > 0 && mm < 150; };
/** Opens for a cat, waits as long as `wait` says, and shuts. */
const serve = (w: World, wait: () => void) => {
  until(w, () => near(w)); void w.hub.runToRelativePosition("A", OPEN, 500); run(w, 1);
  wait(); void w.hub.runToRelativePosition("A", 0, 500); run(w, 1.2);
};

test("both doors move 24 mm, away from each other, and the sensor looks past them", () => {
  const w = make();
  /** Where the middle of a door is now, in millimetres. The frames were built at x = ±2.5 holes. */
  const x = (side: number) => {
    const i = door.placements.findIndex(p => p.part === "frame" && p.pos[0] === 2.5 * side), body = w.mech.bodyOf.get([...w.mech.bodyOf.keys()].find(k => k.startsWith(`${i}:`))!)!;
    return new THREE.Vector3(...door.placements[i].pos).applyMatrix4(w.bodyMatrix(body)).x * 8;
  };
  const left = x(-1), right = x(1);
  expect(w.distance("E")).toBe(-1);
  expect(w.turnTo("A", OPEN)).toBe(true);
  expect(x(-1) - left).toBeCloseTo(-24, 1);
  expect(x(1) - right).toBeCloseTo(24, 1);
  expect(w.distance("E")).toBe(-1);
  expect(door.readouts!(w)[0].value).toBe("48 mm");
});

test("a cat that stands in the doorway is seen all the time, and gets through", () => {
  const w = make(), check = door.programs[1].check!;
  serve(w, () => { let seen = true; for (let i = 0; i < 150; i++) { w.tick(1 / 60); seen &&= near(w); } expect(seen).toBe(true); until(w, () => !near(w)); run(w, 1); });
  expect(check(w)).toBeUndefined();
});

test("doors that shut too soon touch the cat, and it runs back", () => {
  const check = door.programs[0].check!;
  for (const [seconds, said] of [[2, "A door touched the cat, and it ran back."], [6, undefined]] as const) { const w = make(); serve(w, () => run(w, seconds)); expect(check(w)).toBe(said); }
  // right after the sensor has lost it, the tail is still between the doors
  const w = make(); serve(w, () => { until(w, () => !near(w)); run(w, 0.1); });
  expect(check(w)).toBe("A door touched the cat, and it ran back.");
});

test("doors driven into each other don't count as shut", () => {
  const w = make(); serve(w, () => { until(w, () => !near(w)); run(w, 1); });
  void w.hub.runToRelativePosition("A", -75, 500); run(w, 1);
  expect(door.programs[1].check!(w)).toBe("The doors were driven into each other.");
});

test("sending a cat that is already there leaves the next visit alone", () => {
  const w = make(); let came = false;
  serve(w, () => { w.passers!.send(GINGER); until(w, () => !near(w)); run(w, 1); });
  run(w, 5, () => { near(w); came ||= w.passers!.there(QUICK); });
  expect(came).toBe(true);
});

test("a cat that finds the doors shut turns round", () => {
  const w = make(); run(w, 9, () => near(w));
  expect(w.passers!.turned.has(GINGER)).toBe(true);
  expect(door.programs[0].check!(w)).toBe("A door touched the cat, and it ran back.");
});

test("the second cat comes only while the program looks for one", () => {
  const w = make(); let came = false;
  serve(w, () => { until(w, () => !near(w)); run(w, 1); });
  run(w, 8, () => { came ||= w.passers!.there(QUICK); });
  expect(came).toBe(false);
  run(w, 0.1, () => near(w)); run(w, 0.1, () => near(w));
  expect(w.passers!.there(QUICK)).toBe(true);
});
