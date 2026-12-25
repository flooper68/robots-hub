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

test("a motor that is held up has only turned as far as it got", () => {
  // also when it turns slowly, and takes several steps to get half a degree ahead
  for (const speed of [300, 30]) {
    const w = make(); w.hub.run("B", -speed); run(w, 10);
    expect(Math.abs(w.hub.angles().B!)).toBeLessThan(6); expect(w.hub.gone().B).toBeLessThan(6);
  }
  const free = make(); open(free); expect(free.hub.gone().B).toBeCloseTo(90, 0);
});

test("the visitors dial every number, and the right numbers in the wrong order before the right code", () => {
  const all = safe.dial!.visitors, codes = [1, 2].map(k => JSON.parse(safe.programs[k].code.match(/CODE = (\[.*\])/)![1]) as number[]);
  expect([...new Set(all)].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]); expect(all.some((n, i) => n === all[i - 1])).toBe(false);
  expect(all.slice(3, 6)).toEqual(codes[0]); expect(all.slice(0, 3)).not.toEqual(codes[0]); expect(all.slice(0, 3).sort()).toEqual([...codes[0]].sort()); expect(all[2]).toBe(codes[0][2]);
  expect(all.slice(9, 12)).toEqual(codes[1]);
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

test("the hand stays away from the dial while the motor turns it, and comes when it has stopped", () => {
  const w = make(); w.dial!.to(5); void w.hub.runForDegrees("C", 72, 300); run(w, 1.4, looks(w));
  expect(w.hub.angles().C).toBeCloseTo(72, 1); expect(w.dial!.was).toHaveLength(1); expect(w.dial!.was[0]).toMatchObject({ no: 2, hand: false });
  run(w, 3, looks(w)); expect(w.dial!.was[1]).toMatchObject({ no: 5, hand: true }); expect(w.dial!.want).toEqual([]);
  // a program that turns the dial to 0 before it starts gets its visitors all the same
  const zero = make(); void zero.hub.runToRelativePosition("C", 0, 300); run(zero, 5, looks(zero)); expect(numbers(zero)[0]).toBe(safe.dial!.visitors[0]);
});

test("only numbers that a hand dialled count for the code, and nobody helps a motor that dials", () => {
  const w = make(); dial(w, 1, 2, 3); void w.hub.runToRelativePosition("C", 0, 300); run(w, 1.2, away(w)); run(w, 0.5, looks(w)); expect(numbers(w)).toEqual([1, 2, 3, 0]);
  dial(w, 5, 8, 3); open(w); shut(w); expect(w.dial!.opened).toEqual([6]); expect(check(1, w)).toBeUndefined();
  const thief = make(); move(thief, "C", 36); run(thief, 5, looks(thief)); expect(numbers(thief)).toEqual([1]);
});

test("numbers chosen while the page starts Python wait for the program", () => {
  const w = make(); w.starting = true; [5, 8, 3].forEach(k => w.dial!.to(k)); run(w, 4); expect(w.hub.angles().C).toBe(0); expect(w.dial!.want).toEqual([5, 8, 3]);
  run(w, 9, looks(w)); expect(numbers(w)).toEqual([5, 8, 3]); expect(w.starting).toBe(false);
  const again = make(); again.starting = true; again.resetToStart(); expect(again.starting).toBe(false);
});

test("a number of your own doesn't cut the last visitor's short", () => {
  const w = make(); for (let k = 0; k < 600 && !w.dial!.was.length; k++) { looks(w)(); w.frame(1 / 60); }
  const at = w.hub.angles().C; w.dial!.to(1); run(w, 1.1, looks(w)); expect(w.hub.angles().C).toBe(at); run(w, 3, looks(w)); expect(numbers(w)).toEqual([safe.dial!.visitors[0], 1]);
});

test("the front columns stop a door that shuts too far, and one stalled motor doesn't hold the other", () => {
  const w = make(); open(w); void w.hub.runForDegrees("B", 180, 300); run(w, 2); expect(w.hub.angles().B).toBeGreaterThan(-1); expect(w.hub.angles().B).toBeLessThan(5);
  const both = make(); void both.hub.runForDegrees("A", 90, 300); void both.hub.runForDegrees("B", -90, 300); run(both, 2); expect(both.hub.angles().A).toBeCloseTo(90, 0);
  // with every part solid the bolt and the door still have room to turn
  const all = new World(safe, safe.steps.length - 1, { atStart: true, solid: true }); void all.hub.runForDegrees("A", 90, 300); run(all, 0.8); void all.hub.runForDegrees("B", -90, 300); run(all, 0.8); expect(all.hub.angles().B).toBeCloseTo(-90, 0);
}, 60000);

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
  expect(check(3, steal(11, "11"))).toContain("1 twice");
  const zero = make(); run(zero, 0.05, looks(zero)); expect(numbers(zero)).toEqual([]); for (let k = 0; k < 2; k++) move(zero, "C", 36, 1.3); zero.hub.write("3"); open(zero); expect(check(3, zero)).toBeUndefined();
  const round = make(); for (let k = 0; k < 10; k++) move(round, "C", 36, 1.3); run(round, 0.1, looks(round)); round.hub.write("11"); open(round); expect(check(3, round)).toContain("10 numbers"); // back at 0 isn't the 0 at the start
  const hand = make(); dial(hand, 1, 2); hand.hub.write("2"); open(hand); expect(check(3, hand)).toContain("A hand");
});
