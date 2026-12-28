import { expect, test } from "bun:test";
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Dynamics } from "./dynamics";
import { Rounds } from "./rounds";

const MIDDLE = new Vector3(2, 9, -1), I = new Matrix4(), START = [new Vector3(-3, 10, 2), new Vector3(-11, 1, 9)];
/** Balls that are where the test puts them, or where the hand holds them. */
const make = () => {
  const at = START.map(p => p.clone()), held = [false, false];
  const dyn = { propAt: (i: number) => at[i - 5].clone(), hold: (i: number, p: Vector3, _: Quaternion) => { at[i - 5].copy(p); held[i - 5] = true; }, letGo: (i: number) => { held[i - 5] = false; } } as unknown as Dynamics;
  const r = new Rounds({ ask: "On the tray", tray: 1, balls: [5, 6], names: ["One", "Two"] }, START, MIDDLE);
  r.reset(dyn);
  let t = 0;
  const step = (seconds: number, tray = I, hz = 60) => { for (let k = 0; k < Math.round(seconds * hz); k++) r.step(1 / hz, (t += 1 / hz), tray, dyn); };
  /** The ball goes round so many times, in so many steps a round. Seen from above, against the clock. */
  const round = (k: number, times: number, { steps = 24, far = 5, tray = I, from = 0 } = {}) => { for (let n = 0; n <= Math.round(Math.abs(times) * steps); n++) { const a = 2 * Math.PI * (from + (Math.sign(times) * n) / steps); at[k].set(MIDDLE.x + far * Math.cos(a), 10, MIDDLE.z - far * Math.sin(a)).applyMatrix4(tray); step(1 / 60, tray); } };
  return { r, at, held, dyn, step, round, time: () => t };
};

test("rounds against the clock count up, and going back takes them off again", () => {
  const { r, round } = make(); round(0, 2.5);
  expect(r.laps[0].turns).toBeCloseTo(2.5, 5); expect(r.laps[0].at).toHaveLength(2);
  round(0, -1, { from: 0.5 }); expect(r.laps[0].turns).toBeCloseTo(1.5, 5);
  const back = make(); back.round(0, -2); expect(back.r.laps[0].turns).toBeCloseTo(-2, 5); expect(back.r.laps[0].at).toEqual([]);
});

test("a round is full when at most three tenths of it are missing, at that moment, and only once", () => {
  const { r, round, time } = make(); round(0, 0.69, { steps: 100 }); expect(r.laps[0].at).toEqual([]);
  round(0, 0.02, { steps: 100, from: 0.69 }); expect(r.laps[0].at).toHaveLength(1); expect(r.laps[0].at[0]).toBeGreaterThan(time() - 0.05); expect(r.laps[0].at[0]).toBeLessThanOrEqual(time());
  round(0, -0.3, { steps: 100, from: 0.71 }); round(0, 0.3, { steps: 100, from: 0.41 }); expect(r.laps[0].at).toHaveLength(1);
});

test("the tray's own movement is no round, and rounds on a tipped tray count as on a level one", () => {
  const { r, step, at } = make(); at[0].copy(MIDDLE).add(new Vector3(4, 1, 1)); step(0.1);
  for (let a = 0; a <= 360; a += 10) { const tray = new Matrix4().makeRotationY((a * Math.PI) / 180); at[0].copy(MIDDLE).add(new Vector3(4, 1, 1)).applyMatrix4(tray); step(1 / 60, tray); }
  expect(r.laps[0].turns).toBeCloseTo(0, 5);
  const tipped = make(); tipped.round(0, 3, { tray: new Matrix4().makeRotationZ(0.3) }); expect(tipped.r.laps[0].turns).toBeCloseTo(3, 5);
});

test("a ball that passes close to the middle goes round it, and one that rocks to and fro on one side doesn't", () => {
  // along a narrow loop, 0.3 holes in front of the middle on the way there and as far behind it on the way back
  for (const steps of [9, 40]) {
    const { r, at, step } = make(), go = (from: number, to: number, z: number) => { for (let n = 0; n <= steps; n++) { at[0].set(MIDDLE.x + from + ((to - from) * n) / steps, 10, MIDDLE.z + z); step(1 / 60); } };
    for (let k = 0; k < 4; k++) { go(-5, 5, 0.3); go(5, -5, -0.3); }
    expect(r.laps[0].turns).toBeGreaterThan(3.9); expect(r.laps[0].turns).toBeLessThan(4.1); expect(r.laps[0].at).toHaveLength(4);
    const same = make(), rock = (from: number, to: number, z: number) => { for (let n = 0; n <= steps; n++) { same.at[0].set(MIDDLE.x + from + ((to - from) * n) / steps, 10, MIDDLE.z + z); same.step(1 / 60); } };
    for (let k = 0; k < 4; k++) { rock(-5, 5, 0.3); rock(5, -5, 0.4); }
    expect(Math.abs(same.r.laps[0].turns)).toBeLessThan(0.1); expect(same.r.laps[0].at).toEqual([]);
  }
});

test("exactly in the middle a ball is on neither side", () => {
  const { r, round } = make(); round(0, 5, { far: 0.04 }); expect(r.laps[0].turns).toBe(0);
});

test("a ball on the table beside a tipped tray has fallen off, though it is above the tray's plane", () => {
  const tray = new Matrix4().makeRotationZ(-1), on = (x: number) => { const { r, at, step } = make(); at[0].set(MIDDLE.x + x, 10, MIDDLE.z); step(0.1, tray); return r.laps[0].fell; };
  expect(on(30)).toBe(true); expect(on(3)).toBe(false);
});

test("a ball below the tray has fallen off, and its rounds stay as they were", () => {
  const { r, round, at, step } = make(); round(0, 1); at[0].setY(MIDDLE.y - 2.9); step(0.1); expect(r.laps[0].fell).toBe(false);
  at[0].setY(MIDDLE.y - 3.1); step(0.1); expect(r.laps[0].fell).toBe(true); round(0, 2); expect(r.laps[0].at).toHaveLength(1);
});

test("the hand lets the second ball go above the middle of the tray, and takes it back beside the robot", () => {
  for (const hz of [15, 60]) {
    const { r, at, held, step, time } = make(), tray = new Matrix4().makeRotationZ(0.2); expect(r.laps[1].since).toBeNull();
    r.want(2); step(0.4, tray, hz); expect(held[1]).toBe(true); expect(at[1].y).toBeGreaterThan(START[1].y + 2); expect(r.laps[1].since).toBeNull(); // on its way
    step(0.8, tray, hz); expect(held[1]).toBe(false); expect(at[1].distanceTo(new Vector3(MIDDLE.x, START[0].y + 0.4, MIDDLE.z).applyMatrix4(tray))).toBeLessThan(1e-6);
    expect(r.laps[1].since).toBeGreaterThan(0.8); expect(r.laps[1].since).toBeLessThan(time());
    r.want(1); step(1.2, tray, hz); expect(held[1]).toBe(false); expect(at[1].distanceTo(START[1])).toBeLessThan(1e-6); expect(r.laps[1]).toEqual({ turns: 0, at: [], since: null, fell: false });
    expect(at[0].distanceTo(START[0])).toBe(0); // nobody touched the first
  }
});

test("a change of mind on the way brings the ball back, and there is always one on the tray", () => {
  const { r, at, step } = make(); r.want(2); step(0.5); r.want(1); step(2); expect(at[1].distanceTo(START[1])).toBeLessThan(1e-6); expect(r.laps[1].since).toBeNull();
  r.want(0); expect(r.count).toBe(1); r.want(9); expect(r.count).toBe(2);
});

test("after a new start both balls lie there at once, side by side, and nothing has been counted", () => {
  const { r, at, held, dyn, round } = make(); r.want(2); round(0, 2); at[0].copy(START[0]); r.reset(dyn);
  expect(r.count).toBe(2); expect(r.laps).toEqual([0, 0].map(since => ({ turns: 0, at: [], since, fell: false }))); expect(held).toEqual([false, false]);
  expect(at[1].distanceTo(at[0])).toBeCloseTo(2.6, 5); expect(at[1].x).toBeGreaterThan(at[0].x); // towards the middle
});

test("a ball that was taken off and put on again starts from nothing", () => {
  const { r, round, step } = make(); r.want(2); step(1.2); round(1, 0.3, { steps: 100 }); expect(r.laps[1].turns).toBeCloseTo(0.3, 5);
  r.want(1); step(1.2); r.want(2); step(1.2); round(1, 0.1, { steps: 100, from: 0.7 }); expect(r.laps[1].turns).toBeCloseTo(0.1, 5);
});

test("a new start while the hand carries a ball: the hand is gone", () => {
  const { r, at, dyn, step } = make(); r.want(2); step(0.5); r.reset(dyn); const there = at[1].clone(); step(1); expect(at[1].distanceTo(there)).toBe(0); expect(r.laps[1].since).toBe(0);
});
