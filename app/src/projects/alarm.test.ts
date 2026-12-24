import { expect, test } from "bun:test";
import { World } from "../sim/World";
import alarm from "./alarm";
import rover from "./rover";

const CAT = 0, HAND = 1;
const make = () => new World(alarm, alarm.steps.length - 1, { atStart: true });
const run = (w: World, seconds: number, each?: () => void) => { for (let i = 0; i < Math.round(seconds * 60); i++) { w.tick(1 / 60); each?.(); } };
/** Opens the lid, waits until something is nearer than `near`, and shuts it at this speed. */
const guard = (near: number, speed = 1000, seconds = 12) => {
  const w = make(); let shut = false, least = Infinity;
  void w.hub.runToRelativePosition("A", 95, 1000); run(w, 0.6);
  run(w, seconds, () => { const d = w.hub.distance("E"); if (w.passers!.there(CAT) && d > 0) least = Math.min(least, d); if (!shut && d > 0 && d < near) { shut = true; void w.hub.runToRelativePosition("A", 0, speed); } });
  return { w, shut, least };
};

test("nobody comes before the program looks, then the cat, then the hand", () => {
  const w = make(), seen: [number, number][] = [], was = [false, false];
  const go = (s: number, look: boolean) => run(w, s, () => { if (look) w.hub.distance("E"); [CAT, HAND].forEach(k => { const t = w.passers!.there(k); if (t && !was[k]) seen.push([k, w.hub.time]); was[k] = t; }); });
  go(3, false);
  expect(seen).toEqual([]);
  go(10, true);
  expect(seen.map(s => s[0])).toEqual([CAT, HAND]);
  expect(seen[0][1]).toBeCloseTo(3.4, 0);
  expect(w.passers!.left.map(l => l.who)).toEqual([CAT, HAND]);
});

test("the shut lid is below what the sensor sees", () => {
  const w = make();
  expect(w.distance("E")).toBe(-1);
  expect(w.turnTo("A", 95)).toBe(true);
  expect(w.distance("E")).toBe(-1);
});

test("at 120 mm the cat gets past, and the hand doesn't get a biscuit", () => {
  const { w, least } = guard(120), check = alarm.programs[0].check!;
  expect(least).toBe(152);
  expect(w.passers!.took.size).toBe(0);
  expect(check(w)).toBeUndefined();
});

test("at 200 mm it goes off for the cat, and a slow lid or 50 mm is too late for the hand", () => {
  const check = alarm.programs[0].check!;
  expect(check(guard(200).w)).toBe("The lid was shut before the cat had gone.");
  expect(check(guard(120, 30).w)).toBe("A biscuit is gone.");
  expect(check(guard(50).w)).toBe("A biscuit is gone.");
  expect(check(guard(120, 1000, 3).w)).toBe("The program ended before everybody had come past.");
});

test("a hand takes the biscuit away with it, and it is back at the next start", () => {
  const { w } = guard(0, 1000, 20), i = alarm.passers!.list[HAND].takes!;
  expect(w.shows(i)).toBe(false);
  expect(w.propMatrix(i)).toBeNull();
  w.resetToStart();
  expect(w.shows(i)).toBe(true);
  expect(w.passers!.left).toEqual([]);
});

test("a biscuit stays gone when the hand comes again", () => {
  const { w } = guard(0, 1000, 20), i = alarm.passers!.list[HAND].takes!;
  w.passers!.send(HAND);
  let back = false; run(w, 8, () => { back ||= w.shows(i); });
  expect(back).toBe(false);
  expect(w.passers!.there(HAND)).toBe(false);
});

test("the hand pulls back before the lid can go through it", () => {
  for (const near of [60, 70, 80, 90, 100]) {
    const w = make(), inTheWay = (w as unknown as { inTheWay(i: number, by: number[]): boolean }).inTheWay.bind(w), hand = alarm.passers!.list[HAND].at;
    let shut = false, inside = 0;
    void w.hub.runToRelativePosition("A", 95, 1000); run(w, 0.6);
    run(w, 12, () => { const d = w.hub.distance("E"), at = w.passers!.offset(HAND); if (at && inTheWay(hand, at)) inside++; if (!shut && d > 0 && d < near) { shut = true; void w.hub.runToRelativePosition("A", 0, 1000); } });
    expect([near, shut, w.passers!.turned.has(HAND), w.passers!.took.size]).toEqual([near, true, true, 0]);
    expect([near, inside]).toEqual([near, 0]);
  }
});

test("somebody sent by hand comes at once, and the visits stop", () => {
  const w = make(); w.hub.distance("E");
  w.passers!.send(HAND);
  expect(w.passers!.there(HAND)).toBe(true);
  let cat = false; run(w, 10, () => { w.hub.distance("E"); cat ||= w.passers!.there(CAT); });
  expect(cat).toBe(false);
  expect(w.passers!.there(HAND)).toBe(false);
  // the lid is shut: the hand can't get in
  expect(w.passers!.took.size).toBe(0);
});

test("other scenery is always there", () => {
  const w = new World(rover, rover.steps.length - 1);
  expect(rover.placements.every((_, i) => w.shows(i))).toBe(true);
});
