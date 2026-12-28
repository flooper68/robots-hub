import { expect, test } from "bun:test";
import * as THREE from "three";
import { Die, down, sameChances, sliding } from "./die";

const Q = Math.PI / 2, at = (x = 0) => new THREE.Vector3(x, 2, 0), turned = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)), FLAT = turned(0, 0, 0);
/** So many steps of a sixtieth of a second in one place. */
const rest = (d: Die, t: number, p: THREE.Vector3, q: THREE.Quaternion, steps = 12) => { for (let k = 1; k <= steps; k++) d.step(1 / 60, t + k / 60, p, q, 0, 0); };

test("each side is known when it is down, and none when the cube leans", () => {
  expect(down(turned(0, 0, -Q))).toBe(0); expect(down(turned(0, 0, Q))).toBe(1);
  expect(down(turned(2 * Q, 0, 0))).toBe(2); expect(down(FLAT)).toBe(3);
  expect(down(turned(Q, 0, 0))).toBe(4); expect(down(turned(-Q, 0, 0))).toBe(5);
  expect(down(turned(0, 1.1, Q))).toBe(1); // turned about the vertical it is still the same side
  expect(down(turned(0, 0, 0.15))).toBe(3); expect(down(turned(0, 0, 0.25))).toBeNull();
});

test("it lands when it has moved and lies still for a moment, once each time", () => {
  const d = new Die(); rest(d, 0, at(), FLAT); expect(d.lies).toBe(true); expect(d.side).toBe(3); expect(d.landed).toEqual([]); // it hasn't rolled yet
  d.step(1 / 60, 1, at(3), turned(0, 0, Q), 20, 9); expect(d.lies).toBe(false); expect(d.side).toBeNull();
  rest(d, 1, at(3), turned(0, 0, Q), 8); expect(d.landed).toEqual([]); // not still for long enough
  rest(d, 1.2, at(3), turned(0, 0, Q)); expect(d.landed).toHaveLength(1); expect(d.landed[0].side).toBe(1); expect(d.landed[0].at).toBeCloseTo(1.2 + 2 / 60, 1);
  rest(d, 2, at(3), turned(0, 0, Q), 60); expect(d.landed).toHaveLength(1);
  d.step(1 / 60, 4, at(4), turned(0, 0, Q + 0.5), 5, 5); rest(d, 4, at(4), turned(0, 0, Q)); expect(d.landed).toHaveLength(1); // a nudge is no roll
  d.step(1 / 60, 5, at(4), turned(0, 0, 2 * Q), 5, 5); rest(d, 5, at(4), turned(0, 0, 2 * Q)); expect(d.landed.map(l => l.side)).toEqual([1, 2]); // on the spot it only has to tip over
  d.step(1 / 60, 6, at(0), turned(0, 0, 0.6), 5, 5); rest(d, 6, at(0), turned(0, 0, 0.6)); expect(d.landed[2].side).toBeNull(); expect(d.lies).toBe(true);
  d.reset(); expect(d.landed).toEqual([]); expect(d.lies).toBe(false);
});

test("spinning on the spot is not lying still", () => {
  const d = new Die(); d.step(1 / 60, 0, at(), FLAT, 0, 0);
  for (let k = 0; k < 60; k++) d.step(1 / 60, k / 60, at(5), FLAT, 0, 3);
  expect(d.landed).toEqual([]); expect(d.lies).toBe(false);
});

test("it is put down with any side down, equally often, flat and within its room", () => {
  const d = new Die(), count = [0, 0, 0, 0, 0, 0]; d.chance = sameChances(5);
  for (let k = 0; k < 1200; k++) { const { by, turn } = d.putDown(0.7), side = down(turn); expect(side).not.toBeNull(); count[side!]++; expect(Math.max(Math.abs(by.x), Math.abs(by.z))).toBeLessThanOrEqual(0.7); expect(by.y).toBe(0); }
  expect(Math.min(...count)).toBeGreaterThan(160); expect(Math.max(...count)).toBeLessThan(240);
  const again = new Die(); again.chance = sameChances(5); d.chance = sameChances(5); expect(again.putDown(1).by.toArray()).toEqual(d.putDown(1).by.toArray());
  expect(sameChances(5)()).not.toBe(sameChances(6)());
});

test("without the physics it lies at the lower end of its cage", () => {
  const middle = new THREE.Vector3(0, 11, 0), from = new THREE.Vector3(0, 8, 0), about = (deg: number) => new THREE.Matrix4().makeTranslation(0, 11, 0).multiply(new THREE.Matrix4().makeRotationZ((deg * Math.PI) / 180)).multiply(new THREE.Matrix4().makeTranslation(0, -11, 0));
  const place = (deg: number) => from.clone().applyMatrix4(sliding(about(deg), middle, from));
  for (const deg of [0, 180, -180, 360]) expect(place(deg).distanceTo(from)).toBeLessThan(1e-6);
  expect(place(90).distanceTo(middle)).toBeLessThan(1e-6);
  for (let deg = -180; deg <= 180; deg += 10) expect(place(deg).y).toBeLessThan(11 + 1e-6);
});
