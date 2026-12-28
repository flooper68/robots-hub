import { expect, test } from "bun:test";
import type { FingerDef } from "../projects/types";
import { Finger } from "./finger";

const DEF: FingerDef = {
  at: 0, port: "E", arm: "A", table: [-20, 200], ask: "Finger",
  list: [{ name: "light", color: "", to: 80, newtons: 1 }, { name: "hard", color: "", to: 80, newtons: 4 }, { name: "middle", color: "", to: 20, newtons: 1 }],
  visits: [[0.5, 0], [2, null], [3, 1]],
};
const H = 1 / 240;
/** Lets the time go by with the arm at this angle. `clock`: when a program first looked, null: never. */
const wait = (f: Finger, seconds: number, { angle = 0, clock = null as number | null, working = true, read = true } = {}) => {
  for (let t = 0; t < seconds - 1e-9; t += H) { f.step(H, clock === null ? null : clock + t, angle, working); if (working && read) f.read(f.newtons); }
  return f;
};

test("it pushes as hard as it was asked to, softly on and softly off", () => {
  const f = new Finger(DEF);
  f.want(1);
  wait(f, 0.25); expect(f.newtons).toBe(0); expect(f.gap).toBeGreaterThan(0.1); expect(f.seen()).toBeLessThan(1); // still on its way
  wait(f, 0.12); expect(f.newtons).toBeGreaterThan(0.5); expect(f.newtons).toBeLessThan(3.5);
  wait(f, 0.8); expect(f.newtons).toBeCloseTo(4, 1); expect(f.seen()).toBe(1); expect(f.gap).toBeLessThan(0);
  f.want(0); wait(f, 0.8); expect(f.newtons).toBeCloseTo(1, 1);
  f.want(null); wait(f, 0.05); expect(f.newtons).toBeGreaterThan(0.2); expect(f.seen()).toBe(1); // it doesn't fade away while it still pushes
  wait(f, 1.5); expect(f.newtons).toBe(0); expect(f.seen()).toBe(0); expect(f.gap).toBeGreaterThan(1);
});

test("it only pushes an arm that is lower than it wants, and less when it is nearly there", () => {
  const push = (angle: number) => { const f = new Finger(DEF); f.want(2); return wait(f, 1.5, { angle }).newtons; };
  expect(push(-10)).toBeCloseTo(1, 2);
  expect(push(18.75)).toBeCloseTo(0.5, 2);
  expect(push(20)).toBe(0); expect(push(50)).toBe(0);
});

test("it comes by itself when a program looks at the sensor, until somebody at the page decides", () => {
  const f = new Finger(DEF);
  wait(f, 3); expect(f.wants).toBeNull(); // nobody looks
  wait(f, 0.4, { clock: 0 }); expect(f.wants).toBeNull();
  wait(f, 0.2, { clock: 0.4 }); expect(f.wants).toBe(0);
  wait(f, 0.5, { clock: 1.6 }); expect(f.wants).toBeNull();
  wait(f, 0.1, { clock: 3 }); expect(f.wants).toBe(1);
  wait(f, 0.1); expect(f.wants).toBeNull(); // the program looks away: the finger goes
  f.reset(); f.want(2); wait(f, 4, { clock: 0 }); expect(f.wants).toBe(2); // no visit takes over
  f.reset(); wait(f, 0.6, { clock: 0 }); expect(f.wants).toBe(0); // the next start is like the first one
});

test("the visits begin again when they are meant to", () => {
  const f = new Finger({ ...DEF, again: 5 });
  wait(f, 4.9, { clock: 0 }); expect(f.wants).toBe(1);
  wait(f, 0.7, { clock: 4.9 }); expect(f.wants).toBe(0);
  wait(f, 1.5, { clock: 5.6 }); expect(f.wants).toBeNull();
  const once = wait(new Finger(DEF), 7, { clock: 0 }); expect(once.wants).toBe(1);
});

test("it remembers where the arm was when a program last looked, and forgets a button from before the start", () => {
  const f = new Finger(DEF);
  f.want(0); f.reset(); f.step(H, null, 0, true); expect(f.wishes).toEqual([]);
  f.want(0); wait(f, 1, { angle: 30 }); wait(f, 0.5, { angle: 60, read: false }); wait(f, 0.5, { angle: -10, read: false });
  const [x] = f.wishes;
  expect(x.last).toBe(30); expect(x.peak).toBe(30); expect(x.until).toBeCloseTo(1, 2); expect(x.to).toBe(-10); expect(x.time).toBeCloseTo(2, 2);
});

test("the speed of the push before doesn't count", () => {
  const f = new Finger(DEF); let a = 0;
  const go = (speed: number, seconds: number) => { for (let t = 0; t < seconds; t += H) f.step(H, null, a += speed * H, true); };
  f.want(1); go(50, 0.8); f.want(0); go(50, 0.1); go(20, 0.8);
  expect(f.wishes[0].fast).toBeCloseTo(50, 3); expect(f.wishes[1].fast).toBeCloseTo(20, 3);
});

test("it remembers what came of each wish, but only while a program is at work", () => {
  const f = new Finger(DEF);
  f.want(1); wait(f, 1, { working: false }); expect(f.wishes).toEqual([]);
  f.reset();
  f.want(1); for (let k = 0; k < 480; k++) { f.step(H, null, k * H * 30, true); f.read(f.newtons / 2); }
  f.want(1); f.step(H, null, 60, true); expect(f.wishes).toHaveLength(1); // the same button again is the same wish
  f.want(null); for (let k = 0; k < 240; k++) f.step(H, null, 60 - k * H * 10, true);
  expect(f.wishes.map(x => x.who)).toEqual([1, null]);
  const [up, down] = f.wishes;
  expect(up.from).toBe(0); expect(up.to).toBeCloseTo(60, 0); expect(up.high).toBeCloseTo(60, 0); expect(up.low).toBe(0); expect(up.time).toBeCloseTo(2, 2);
  expect(up.fast).toBeGreaterThan(28); expect(up.fast).toBeLessThan(31); expect(up.most).toBeCloseTo(4, 1); expect(up.read).toBeCloseTo(2, 1);
  expect(down.from).toBeCloseTo(60, 0); expect(down.to).toBeCloseTo(50, 0); expect(down.high).toBeCloseTo(60, 0); expect(down.low).toBeCloseTo(50, 0); expect(down.read).toBe(0);
  f.reset(); expect(f.wishes).toEqual([]); expect(f.newtons).toBe(0);
});
