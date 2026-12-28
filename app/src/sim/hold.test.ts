import { expect, test } from "bun:test";
import type { HoldDef } from "../projects/types";
import { Hold, needs, type Hand } from "./hold";

const def: HoldDef = {
  port: "E", tip: 0, radius: 1, finger: "C", shut: 0, arm: "A", table: [0, 90], ask: "On the table",
  list: [{ at: 1, name: "Heavy", color: "#000", width: 4, tall: 8, grams: 100, stiff: 5, breaks: 9 }, { at: 2, name: "Weak", color: "#000", width: 5, tall: 8, grams: 10, stiff: 2, breaks: 0.5 }],
};
/** The button is at 0, the things stand 0.5 further. */
const make = () => new Hold(def, [2.5, 3]), UP: Hand = { x: 0, y: 12, low: 12, gap: 7 }, DOWN: Hand = { x: 0, y: 4, low: 4, gap: 7 };
/** Moves the hand there in so many seconds. */
const go = (h: Hold, from: Hand, to: Hand, seconds = 0.5, { hz = 60, most = 1.5, working = true } = {}) => {
  const n = Math.max(1, Math.round(seconds * hz));
  for (let k = 1; k <= n; k++) { const at = (a: number, b: number) => a + ((b - a) * k) / n; h.step(1 / hz, { x: at(from.x, to.x), y: at(from.y, to.y), low: at(from.low, to.low), gap: at(from.gap, to.gap) }, most, working); }
  return to;
};
/** Comes down over what is there, closes to this gap, and goes up again. */
const lift = (h: Hold, gap: number, hz = 60) => { go(h, UP, UP, 0.5, { hz }); go(h, UP, DOWN, 0.5, { hz }); go(h, DOWN, { ...DOWN, gap }, 0.5, { hz }); go(h, { ...DOWN, gap }, { ...UP, gap }, 0.5, { hz }); return { ...UP, gap }; };

test("a hundred grams need about one newton", () => { expect(needs(100)).toBeCloseTo(0.981, 3); });

test("a thing comes when the hand is up and open, and not before", () => {
  const h = make();
  go(h, { ...UP, gap: 4.1 }, { ...UP, gap: 4.1 }); expect(h.thing).toBeNull(); // too narrow to put it in
  go(h, { ...UP, y: 9, low: 9 }, { ...UP, y: 9, low: 9 }); expect(h.thing!.name).toBe("Heavy"); // the hand is around its place, with room on both sides
  const low = make(); go(low, { x: 1, y: 9, low: 9, gap: 7 }, { x: 1, y: 9, low: 9, gap: 7 }); expect(low.thing).toBeNull(); // the sensor is where it should go
  const high = make(); go(high, UP, UP, 0.1); expect(high.seen(0)).toBeCloseTo(1 / 3, 5); go(high, UP, UP); expect(high.seen(0)).toBe(1); expect(high.seen(1)).toBe(0); expect(high.pose(1)).toBeNull();
});

test("too loose, it stays on the table; firm enough, it goes up with the hand", () => {
  for (const hz of [30, 60, 144]) {
    const h = make(); lift(h, 3.82, hz); // 0.18 · 5 = 0.9 N
    expect(h.stays[0].tries[0].most).toBeCloseTo(0.9, 3); expect(h.mm).toBe(0); expect(h.newtons).toBe(0); expect(h.stays[0].tries[0].high).toBe(0);
    const g = make(); lift(g, 3.8, hz); // 1 N
    expect(g.mm).toBeCloseTo(64, 3); expect(g.newtons).toBeCloseTo(1, 5); expect(g.stays[0].tries[0].held).toBeGreaterThan(0.2);
  }
});

test("a grip that gets loose lets it slip down, slower than it would fall", () => {
  const h = make(), at = lift(h, 3.8); const fall = (gap: number, steps: number) => go(h, { ...at, gap }, { ...at, gap }, steps / 60);
  fall(3.9, 6); // half of what it needs: after 0.1 s it has gone down by 1226 · 0.49 · 0.1² / 2 = 3 holes
  expect(h.mm).toBeGreaterThan(32); expect(h.mm).toBeLessThan(48);
  fall(3.9, 30); expect(h.mm).toBe(0); expect(h.stays[0].tries[0].fell).toBeCloseTo(64, 3);
});

test("set down and let go, it stands there, and nothing has fallen", () => {
  const h = make(), up = lift(h, 3.8); go(h, up, { ...DOWN, gap: 3.8 }); go(h, { ...DOWN, gap: 3.8 }, DOWN);
  expect(h.mm).toBe(0); expect(h.newtons).toBe(0); expect(h.stays[0].tries).toHaveLength(1); expect(h.stays[0].tries[0].fell).toBe(0);
  go(h, DOWN, UP); go(h, UP, UP); expect(h.thing!.name).toBe("Weak"); expect(h.stays).toHaveLength(2); // the next one has come
});

test("opened in the air, it falls", () => {
  const h = make(), up = lift(h, 3.8); go(h, up, UP, 0.5);
  expect(h.mm).toBe(0); expect(h.stays[0].tries[0].fell).toBeCloseTo(64, 3);
});

test("while it slips it isn't held, and gripped again it is", () => {
  const h = make(), at = lift(h, 3.8), held = () => h.stays[0].tries[0].held, stay = (gap: number, seconds: number) => go(h, { ...at, gap }, { ...at, gap }, seconds);
  stay(3.8, 0.2); const before = held(); stay(3.82, 0.1); expect(held()).toBe(before); expect(h.mm).toBeGreaterThan(30);
  const high = h.mm; stay(3.8, 0.2); expect(h.mm).toBeCloseTo(high, 6); expect(held()).toBeCloseTo(before + 0.2, 5);
});

test("a finger that is too weak doesn't squash it, however far the motor would like to go", () => {
  const h = make(); h.want(1); go(h, UP, UP); go(h, UP, DOWN); go(h, DOWN, { ...DOWN, gap: 4.2 }, 0.5, { most: 0.4 });
  expect(h.flat).toBe(false); expect(h.newtons).toBe(0.4);
});

test("nobody takes a thing away while no program is at work, or skips one because two buttons were pressed", () => {
  const h = make(); go(h, UP, UP, 0.5, { working: false }); go(h, UP, DOWN, 0.5, { working: false }); go(h, DOWN, { ...DOWN, gap: 3.8 }, 0.5, { working: false }); go(h, { ...DOWN, gap: 3.8 }, { ...UP, gap: 3.8 }, 0.5, { working: false }); expect(h.mm).toBeGreaterThan(30);
  h.want(1); go(h, { ...UP, gap: 3.8 }, { ...UP, gap: 3.8 }, 1, { working: false }); expect(h.thing!.name).toBe("Heavy"); h.want(null); // it is in the hand
  go(h, { ...UP, gap: 3.8 }, { ...DOWN, gap: 3.8 }, 0.5, { working: false }); go(h, { ...DOWN, gap: 3.8 }, DOWN, 0.5, { working: false }); go(h, DOWN, UP, 0.5, { working: false }); go(h, UP, UP, 1, { working: false });
  expect(h.thing!.name).toBe("Heavy"); expect(h.seen(0)).toBe(1);
  h.want(1); for (let k = 0; k < 60 && h.thing; k++) go(h, UP, UP, 1 / 60); expect(h.thing).toBeNull(); h.want(null); go(h, UP, UP); expect(h.thing!.name).toBe("Heavy");
});

test("a new start begins with the first thing again, and what somebody chose stays", () => {
  const h = make(), up = lift(h, 3.8); go(h, up, { ...DOWN, gap: 3.8 }); go(h, { ...DOWN, gap: 3.8 }, DOWN); go(h, DOWN, UP); go(h, UP, UP, 1); expect(h.thing!.name).toBe("Weak");
  h.reset(); expect(h.thing).toBeNull(); expect(h.stays).toEqual([]); go(h, UP, UP); expect(h.thing!.name).toBe("Heavy");
  h.want(1); h.reset(); go(h, UP, UP); expect(h.thing!.name).toBe("Weak");
});

test("a grip that was too loose remembers how far the hand slid up", () => {
  const h = make(); lift(h, 3.82); expect(h.stays[0].tries[0].slid).toBeGreaterThan(20); const g = make(); lift(g, 3.8); expect(g.stays[0].tries[0].slid).toBe(0);
});

test("a thing that a program has tried to lift stays until it is done, whichever button is pressed", () => {
  const h = make(), up = lift(h, 3.82); go(h, up, UP); h.want(1); go(h, UP, UP, 1); expect(h.thing!.name).toBe("Heavy"); expect(h.seen(0)).toBe(1);
  go(h, UP, UP, 1, { working: false }); expect(h.thing!.name).toBe("Weak"); // the program is over
});

test("too firm, it gives way and is pressed in as far as the finger goes, until the next one comes", () => {
  const h = make(); h.want(1); lift(h, 4.76); // 0.48 N
  expect(h.flat).toBe(false); expect(h.pose(1)!.wide).toBeCloseTo(4.76 / 5, 5); expect(h.pose(1)!.dent).toBeUndefined();
  const g = make(); g.want(1); const up = lift(g, 4.5); // 1 N, if it could bear that
  expect(g.flat).toBe(true); expect(g.stays[0].crushed).toBe(true); expect(g.newtons).toBeCloseTo(0.5, 5); expect(g.pose(1)!.wide).toBeCloseTo(4.5 / 5, 5); expect(g.pose(1)!.dent).toBe(4);
  go(g, up, UP, 1); go(g, UP, UP, 1); expect(g.flat).toBe(false); expect(g.pose(1)!.wide).toBe(1); expect(g.stays).toHaveLength(2);
});

test("pressed in all the way, it pushes back again, and it stays dented", () => {
  const h = make(); h.want(1); go(h, UP, UP); go(h, UP, DOWN); go(h, DOWN, { ...DOWN, gap: 3.2 }); expect(h.newtons).toBeCloseTo(0.5, 5);
  go(h, { ...DOWN, gap: 3.2 }, { ...DOWN, gap: 2.4 }); expect(h.newtons).toBeCloseTo(1.2, 5); // flat at 0.6 of 5 holes, so 3
  go(h, { ...DOWN, gap: 2.4 }, DOWN); expect(h.newtons).toBe(0); expect(h.pose(1)!.wide).toBeCloseTo(0.6, 5);
});

test("the finger pushes no harder than its motor can, and says how far it has to open for that", () => {
  const h = make(); go(h, UP, UP); go(h, UP, DOWN); go(h, DOWN, { ...DOWN, gap: 3 });
  expect(h.newtons).toBe(1.5); expect(h.push({ ...DOWN, gap: 3 })).toBeCloseTo(5, 5); expect(h.back({ ...DOWN, gap: 3 }, 1.5)).toBeCloseTo(0.7, 5);
  expect(h.back({ ...DOWN, gap: 3.8 }, 1.5)).toBe(0); expect(h.push({ ...UP, gap: 3 })).toBe(0); // above it there is nothing to push
});

test("a closed hand comes down on top of it, an open one beside it, and the lower one of the two sides counts", () => {
  const h = make(); go(h, UP, UP); go(h, UP, { ...UP, y: 8.5, low: 8.5, gap: 3 });
  const top = (y: number, low: number, gap = 3) => h.onTop({ x: 0, y, low, gap });
  expect(top(8.3, 8.3)).toBe(true); expect(top(8.3, 8.3, 5)).toBe(false); expect(top(8.45, 8.45)).toBe(false);
  expect(top(8.5, 8.3)).toBe(true); expect(top(8.3, 8.5)).toBe(true);
});

test("the sensor or the finger pushes it along the table until both touch it", () => {
  const h = make(); go(h, UP, UP); go(h, UP, DOWN); expect(h.pose(0)!.by).toBe(0);
  go(h, DOWN, { ...DOWN, gap: 4.2 }); expect(h.pose(0)!.by).toBeCloseTo(-0.3, 5); expect(h.newtons).toBe(0);
  go(h, { ...DOWN, gap: 4.2 }, { ...DOWN, gap: 3.9 }); expect(h.pose(0)!.by).toBeCloseTo(-0.55, 5); expect(h.newtons).toBeCloseTo(0.5, 5);
});

test("what somebody chooses comes when the hand is up and has let go, and it stays chosen", () => {
  const h = make(), up = lift(h, 3.8); h.want(1); go(h, up, up, 1); expect(h.thing!.name).toBe("Heavy"); // still in the hand
  go(h, up, { ...DOWN, gap: 3.8 }); go(h, { ...DOWN, gap: 3.8 }, DOWN); go(h, DOWN, DOWN, 1); expect(h.thing!.name).toBe("Heavy"); // the hand is in the way
  go(h, DOWN, UP); go(h, UP, UP); expect(h.thing!.name).toBe("Weak");
  h.reset(); expect(h.thing).toBeNull(); expect(h.stays).toEqual([]); go(h, UP, UP); expect(h.thing!.name).toBe("Weak");
  h.want(null); go(h, UP, UP, 1); expect(h.thing!.name).toBe("Weak"); lift(h, 4.9); go(h, { ...UP, gap: 4.9 }, UP); go(h, UP, UP, 1); expect(h.thing!.name).toBe("Heavy"); // and on, one after the other
});

test("nothing is counted while no program is at work", () => {
  const h = make(); go(h, UP, UP, 0.5, { working: false }); go(h, UP, DOWN, 0.5, { working: false }); expect(h.stays).toEqual([]); expect(h.thing!.name).toBe("Heavy");
  go(h, DOWN, { ...DOWN, gap: 3.8 }, 0.5); expect(h.stays).toHaveLength(1);
});
