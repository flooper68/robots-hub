import { expect, test } from "bun:test";
import { World } from "../sim/World";
import safe from "./safe";

const make = () => { const w = new World(safe, safe.steps.length - 1, { atStart: true }); w.resetToStart(); return w; };
const run = (w: World, s: number, each?: () => void) => { for (let k = 0; k < s * 60; k++) { each?.(); w.frame(1 / 60); } };
/** A program at work: it looks at the dial, or only waits. */
const work = (w: World) => { if (!w.hub.busy) void w.hub.sleep(50); };
const looks = (w: World) => () => { work(w); w.hub.absolutePosition("C"); };
const away = (w: World) => () => work(w);
const move = (w: World, port: "A" | "B" | "C", deg: number, s = 1.2) => { void w.hub.runForDegrees(port, deg, 300); run(w, s); return w.hub.angles()[port]!; };
const numbers = (w: World) => w.dial!.was.map(x => x.no);
const open = (w: World) => { move(w, "A", 90); move(w, "B", -90); }, shut = (w: World) => { move(w, "B", 90); move(w, "A", -90); };
const dial = (w: World, ...n: number[]) => { n.forEach(k => w.dial!.to(k)); run(w, n.length * 2.6 + 0.5, looks(w)); };
const check = (k: number, w: World) => safe.programs[k].check!(w);

test("the door can't open while the bolt is in front of it", () => {
  const w = make();
  expect(Math.abs(move(w, "B", -90))).toBeLessThan(3); expect(w.dial!.opened).toEqual([]);
  const half = make(); move(half, "A", 10); expect(Math.abs(move(half, "B", -90))).toBeLessThan(5);
  const free = make(); open(free); expect(free.hub.angles().B).toBeCloseTo(-90, 0); expect(free.dial!.opened).toEqual([0]);
  // a bolt that is back too early keeps the door from shutting
  move(free, "A", -90); expect(move(free, "B", 90)).toBeLessThan(-10); expect(check(0, free)).toBeDefined();
});

test("visitors turn the dial from number to number, but only while a program looks at it", () => {
  const w = make(), all = safe.dial!.visitors;
  run(w, 5); run(w, 5, away(w)); expect(numbers(w)).toEqual([]); expect(w.hub.angles().C).toBe(0);
  run(w, 1.8, looks(w)); expect(w.hub.angles().C).toBe(0); // there is time to choose a number of your own
  const seen = (n: number) => { for (let k = 0; k < 1200 && w.dial!.was.length < n; k++) { looks(w)(); w.frame(1 / 60); } };
  seen(4); expect(numbers(w)).toEqual(all.slice(0, 4)); expect(w.dial!.was.every(x => x.hand)).toBe(true);
  const at = w.hub.angles().C; run(w, 8, away(w)); expect(w.hub.angles().C).toBe(at); expect(w.dial!.away).toHaveLength(0); // it waits as long as the program looks away
  run(w, 45, looks(w)); expect(numbers(w)).toEqual(all); // and after the last one nobody comes
  expect(w.dial!.away).toHaveLength(1); expect(w.dial!.away[0].after).toBe(4); expect(w.dial!.away[0].s).toBeGreaterThan(7.9); expect(w.dial!.away[0].s).toBeLessThan(8.4);
});

test("the hand turns the short way round and stops at the number", () => {
  const w = make(); dial(w, 9); expect(w.hub.angles().C).toBeCloseTo(-36, 5);
  dial(w, 1); expect(w.hub.angles().C).toBeCloseTo(36, 5); expect(numbers(w)).toEqual([9, 1]);
  expect([0, 36, -36, 324, 360, 396].map(a => w.dial!.number(a))).toEqual([0, 1, 9, 9, 0, 1]); expect(w.dial!.number(18)).toBeNull();
});

test("your own numbers come one after the other, none is lost while the program looks away, and nobody else dials", () => {
  const w = make(); run(w, 1, looks(w)); [5, 0, 8, 7].forEach(k => w.dial!.to(k));
  // it looks until a number has stood for a second, and then beeps for a while, like the programs of the safe
  let had = 0, rest = 0; run(w, 30, () => { work(w); const d = w.dial!, last = d.was[d.was.length - 1]; if (d.was.length > had && w.hub.time - last.at > 1) { had = d.was.length; rest = 1.5; } if ((rest -= 1 / 60) <= 0) w.hub.absolutePosition("C"); });
  expect(numbers(w)).toEqual([5, 0, 8, 7]);
  const idle = make(); [3, 4].forEach(k => idle.dial!.to(k)); run(idle, 6); expect(numbers(idle)).toEqual([3, 4]); // without a program too
  idle.resetToStart(); expect(numbers(idle)).toEqual([]); run(idle, 4, looks(idle)); expect(numbers(idle)[0]).toBe(safe.dial!.visitors[0]);
});

test("the hand stays away from a dial that the motor turns", () => {
  const w = make(); w.dial!.to(5); void w.hub.runForDegrees("C", 72, 300); run(w, 5, looks(w));
  expect(w.hub.angles().C).toBeCloseTo(72, 1); expect(w.dial!.was).toHaveLength(1); expect(w.dial!.was[0]).toMatchObject({ no: 2, hand: false });
  expect(w.dial!.want).toEqual([]); // and no button on the page stays down
});

test("a number that a program at work didn't look at doesn't count", () => {
  const w = make(); run(w, 1, looks(w)); run(w, 1, away(w)); w.setMotor("C", 72); run(w, 2, away(w)); expect(w.dial!.number(w.hub.angles().C!)).toBe(2); expect(numbers(w)).toEqual([]);
  w.setMotor("C", 108); run(w, 1, looks(w)); expect(numbers(w)).toEqual([3]);
});

test("one number: a wrong one first, and then the safe is locked again", () => {
  const w = make(); expect(check(0, w)).toContain("hasn't opened"); dial(w, 1, 3); open(w); expect(check(0, w)).toContain("still"); shut(w); expect(check(0, w)).toBeUndefined();
  const first = make(); dial(first, 3); open(first); shut(first); expect(check(0, first)).toContain("wrong one first");
  const loose = make(); dial(loose, 1, 3); open(loose); move(loose, "B", 90); expect(check(0, loose)).toContain("bolt");
});

test("three numbers: only whole codes count", () => {
  const w = make(); dial(w, 1, 2, 3, 5, 0, 8); open(w); shut(w); expect(check(1, w)).toBeUndefined();
  const early = make(); dial(early, 1, 2, 3, 5); open(early); shut(early); expect(check(1, early)).toContain("after 4 numbers");
  const first = make(); dial(first, 5, 0, 8); open(first); shut(first); expect(check(1, first)).toContain("code number 1");
});

test("three wrong codes: a rest of ten seconds after the third, and none before", () => {
  const safeAt = (rests: Record<number, number>) => {
    const w = make(); [1, 2, 3, 5, 0, 8, 9, 8, 7, 4, 1, 6].forEach((n, i) => { dial(w, n); if (rests[i + 1]) run(w, rests[i + 1], away(w)); });
    open(w); shut(w); return w;
  };
  expect(check(2, safeAt({ 9: 10.5 }))).toBeUndefined();
  expect(check(2, safeAt({ 9: 8 }))).toContain("has to be 10");
  expect(check(2, safeAt({}))).toContain("has to be 10");
  expect(check(2, safeAt({ 6: 11, 9: 11 }))).toContain("after 6 numbers");
}, 20000);

test("the thief: the motor turns the dial, and the lights show how often", () => {
  const steal = (tries: number, shows: string) => { const w = make(); for (let k = 0; k < tries; k++) move(w, "C", 36, 1.3); w.hub.write(shows); open(w); return w; };
  expect(check(3, steal(4, "4"))).toBeUndefined();
  expect(check(3, steal(4, "5"))).toContain("4 numbers");
  expect(check(3, steal(0, "0"))).toContain("didn't stand still");
  const hand = make(); dial(hand, 1, 2); hand.hub.write("2"); open(hand); expect(check(3, hand)).toContain("A hand");
});
