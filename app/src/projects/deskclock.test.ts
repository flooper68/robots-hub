import { expect, test } from "bun:test";
import { assemble } from "../kinematics/assemble";
import { fitGears } from "../kinematics/phase";
import clockHands from "../library/mechanisms/clock";
import { RealMore } from "../parts/real";
import { SPECS } from "../parts/specs";
import { World } from "../sim/World";
import deskclock from "./deskclock";
import type { Placement } from "./types";

const make = () => new World(deskclock, deskclock.steps.length - 1, { atStart: true });
const run = (w: World, seconds: number, dt = 1 / 60) => { for (let i = 0; i < Math.round(seconds / dt); i++) w.frame(dt); };
const [sets, keeps, strikes] = deskclock.programs.map(p => (w: World) => p.check!(w));
const FAST = { acc: 5000, dec: 5000 };
/** Turns the long hand to so many degrees from three o'clock, and waits until it is there. */
const to = (w: World, angle: number, v = 900, dt?: number) => { const from = w.hub.angles().A ?? 0; void w.hub.runToRelativePosition("A", angle, v, FAST); run(w, Math.abs(angle - from) / v + 0.6, dt); };
const shown = (w: World) => deskclock.readouts!(w)[0].value;

test("it starts at three o'clock, the long hand exactly upright and the short one within a degree", () => {
  const long = deskclock.placements.find(p => p.part === "beam" && p.args?.n === 11 && p.pos[2] === 3)!, lap = (Math.PI * 2);
  expect(((long.rot![2] % lap) + lap) % lap).toBeCloseTo(Math.PI / 2, 6);
  const table = deskclock.placements.find(p => p.part === "turntable")!, off = (Number(table.args!.phase) * 180) / Math.PI;
  expect(Math.abs(off)).toBeGreaterThan(0.1); expect(Math.abs(off)).toBeLessThan(1);
  // every gear fits the turntable as it stands, so that none has to be drawn askew on its axle
  const gears = deskclock.placements.filter(p => p.part === "gear"); expect(gears.length).toBeGreaterThan(4);
  for (const g of gears) expect(Number(g.args!.phase ?? 0)).toBeCloseTo(0, 6);
  expect(shown(make())).toBe("3:00");
});

test("the short hand goes round once while the long one goes round 11⅔ times, the same way", () => {
  const w = make(), short = () => Number(deskclock.readouts!(w)[2].value.replace("°", "")), before = short();
  to(w, 1260); // three and a half laps are three tenths of a round
  expect(short() - before).toBeGreaterThanOrEqual(107); expect(short() - before).toBeLessThanOrEqual(109);
  expect(shown(w)).toBe("6:30");
});

test("set the time: only the shorter way puts both hands right", () => {
  const at = (angle: number) => { const w = make(); to(w, angle); return sets(w); };
  expect(at(-600)).toBeUndefined();
  expect(at(-596)).toBeUndefined();
  expect(at(0)).toBe("The clock shows 3:00. It should show 1:20.");
  expect(at(120)).toBe("The clock shows 3:20. It should show 1:20.");
  expect(at(-592)).toBe("The clock shows 1:21. It should show 1:20.");
  expect(at(3720)).toMatch(/^The long hand is right, but the short hand is \d+° ahead of its place for 1:20\. There is a shorter way to that time\.$/);
  expect(at(-4920)).toMatch(/^The long hand is right, but the short hand is \d+° behind its place for 1:20\. There is a shorter way to that time\.$/);
});

/** The long hand goes to a place at each of these times, in seconds. */
const steps = (list: [t: number, angle: number][], end: number, dt = 1 / 60, v = 300) => {
  const w = make(); void w.hub.sleep(end * 1000);
  let i = 0; while (w.hub.time < end) { while (i < list.length && w.hub.time >= list[i][0]) void w.hub.runToRelativePosition("A", list[i++][1], v, FAST); w.frame(dt); }
  return w;
};
const ticks = (n: number, gap: number, by: number) => Array.from({ length: n }, (_, i): [number, number] => [(i + 1) * gap, (i + 1) * by]);

test("keep time: ticking or gliding, at any speed of the screen", () => {
  for (const dt of [1 / 10, 1 / 30, 1 / 60, 1 / 144]) expect(keeps(steps(ticks(60, 0.25, 6), 15.5, dt))).toBeUndefined();
  expect(keeps(steps(ticks(120, 0.125, 3), 15.5))).toBeUndefined();
  expect(keeps(steps([[0.1, 360]], 16, 1 / 60, 24))).toBeUndefined();
  expect(keeps(steps(ticks(40, 0.375, 9), 15.5))).toBeUndefined();
  // a program that goes on for a second hour has done the first one
  expect(keeps(steps(ticks(80, 0.25, 6), 21))).toBeUndefined();
});

test("keep time: a clock that is slow, fast, stops or runs backwards isn't one", () => {
  expect(keeps(make())).toBe("The long hand hasn't moved.");
  expect(keeps(steps(ticks(60, 0.25, -6), 15.5))).toBe("The long hand set off backwards.");
  expect(keeps(steps(ticks(60, 0.28, 6), 17.5))).toContain("so the clock is slow");
  expect(keeps(steps(ticks(60, 0.22, 6), 15.5))).toContain("so the clock is fast");
  expect(keeps(steps([[0.1, 360]], 15.5, 1 / 60, 200))).toContain("so the clock is fast");
  expect(keeps(steps(ticks(12, 1.25, 30), 15.5))).toContain("so the clock is");
  expect(keeps(steps(ticks(30, 0.25, 6), 7.8))).toMatch(/^The clock stopped after 7\.\d s\. The long hand had gone 180°, and a whole hour is 360°\.$/);
});

/** Goes from hour to hour, and beeps so often at each. */
const struck = (list: number[], { ms = 150, gap = 0.3, dt = 1 / 60, from = 1, late = 0 } = {}) => {
  const w = make(); void w.hub.sleep(60000);
  list.forEach((n, i) => { to(w, (from + i) * 360 + late, 900, dt); for (let k = 0; k < n; k++) { w.hub.beep(500, ms); run(w, gap, dt); } });
  return w;
};

test("strike the hours: four, five and six beeps, at any speed of the screen", () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) expect(strikes(struck([4, 5, 6], { dt }))).toBeUndefined();
  expect(strikes(struck([4, 5, 6], { ms: 400, gap: 0.5 }))).toBeUndefined();
});

test("strike the hours: each wrong clock is told what is wrong with it", () => {
  expect(strikes(make())).toBe("At four o'clock the hub beeped 0 times. It should beep 4 times.");
  expect(strikes(struck([1, 5, 6]))).toBe("At four o'clock the hub beeped 1 time. It should beep 4 times.");
  expect(strikes(struck([4, 5, 5]))).toBe("At six o'clock the hub beeped 5 times. It should beep 6 times.");
  expect(strikes(struck([4, 5, 6, 7]))).toBe("The hub beeped at seven o'clock. It should strike only at four, five and six.");
  expect(strikes(struck([3, 4, 5, 6], { from: 0 }))).toBe("The hub beeped at three o'clock. It should strike only at four, five and six.");
  expect(strikes(struck([4, 5, 6], { late: 90 }))).toBe("The hub beeped while the long hand was 90° past the full hour.");
  expect(strikes(struck([4, 5, 6], { ms: 300, gap: 0.3 }))).toBe("At four o'clock two beeps ran into each other, and sounded like one. Leave a short silence after each.");
  const on = struck([4, 5, 6]); to(on, 1260); expect(strikes(on)).toBe("At the end the clock shows 6:30. It should stop at 6:00.");
  const round = struck([4, 5, 6]); to(round, 5400); expect(strikes(round)).toBe("The long hand went round 15 times. From three o'clock to six it is 3 times.");
  /** Goes to each hour in this order, and beeps so often there. */
  const order = (list: [lap: number, n: number][]) => { const w = make(); void w.hub.sleep(60000); for (const [lap, n] of list) { to(w, lap * 360); for (let k = 0; k < n; k++) { w.hub.beep(500, 150); run(w, 0.3); } } return w; };
  expect(strikes(order([[1, 4], [2, 5], [3, 6]]))).toBeUndefined();
  expect(strikes(order([[3, 6], [2, 5], [1, 4], [3, 0]]))).toBe("The hub beeped at five o'clock after it had beeped at six. A clock only goes forwards.");
  expect(strikes(order([[1, 2], [2, 5], [1, 2], [3, 6]]))).toBe("The hub beeped at four o'clock after it had beeped at five. A clock only goes forwards.");
});

test("without `upright` a turntable stays where it is, and the long hand of the clock-hands lesson leans", () => {
  const { project } = clockHands.build(), long = project.placements.find(p => p.part === "beam" && p.args?.n === 9)!;
  expect(project.placements.find(p => p.part === "turntable")!.args!.phase).toBeUndefined();
  expect(Math.abs((long.rot![2] * 180) / Math.PI - 90)).toBeGreaterThan(3);
  // here the first slow axle stands at half a tooth of its 20-tooth gear, so that the hand doesn't have to move
  const first = deskclock.placements.find(p => p.part === "gear" && p.args?.teeth === 20)!;
  expect(Math.abs((first.rot![2] * 180) / Math.PI)).toBeCloseTo(9, 3);
});

test("`upright` works without a motor too: whichever of two gears is named, the other one turns", () => {
  const angles = (upright: number[]) => {
    const P: Placement[] = [{ step: 1, part: "beam", pos: [0, 0, 0], args: { n: 5 } }, ...[0, 2].flatMap((x): Placement[] => [{ step: 1, part: "axle", pos: [x, 0, 0.5], args: { length: 3 } }, { step: 1, part: "gear", pos: [x, 0, 1], args: { teeth: x ? 12 : 20 } }])];
    fitGears(P, assemble(P, p => SPECS[p.part](p.args ?? {}), () => true), upright);
    return [2, 4].map(i => Math.abs(((P[i].rot?.[2] ?? 0) * 180) / Math.PI));
  };
  const [a, b] = angles([2]), [c, d] = angles([4]);
  expect(a).toBe(0); expect(b).toBeGreaterThan(3); expect(c).toBeGreaterThan(3); expect(d).toBe(0);
});

test("only the toothed half of a turntable is drawn at its phase", () => {
  const halves = (body?: string) => (RealMore({ part: "turntable", args: { teeth: 60, phase: 0.1 }, body }).props.children as unknown[]).filter(Boolean) as { props: { rotation?: number[] } }[];
  expect(halves("top").map(h => h.props.rotation)).toEqual([[0, 0, 0.1]]);
  expect(halves("base").map(h => h.props.rotation)).toEqual([undefined]);
});
