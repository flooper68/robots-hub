import { expect, test } from "bun:test";
import { Drums } from "../sim/drums";
import { World } from "../sim/World";
import drummer from "./drummer";

const make = () => new World(drummer, drummer.steps.length - 1, { atStart: true });
const run = (w: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * 60); i++) w.frame(1 / 60); };
const fast = { acc: 10000, dec: 10000 };
const turn = (w: World, port: "A" | "E", to: number) => { void w.hub.runForDegrees(port, to - (w.hub.angles()[port] ?? 0), 1000, fast); run(w, 0.3); };

test("a stick has to be lifted before it can knock again", () => {
  const d = new Drums(2);
  expect(d.step(0, [0.5, 0.5])).toEqual([]); // both lay there from the start
  expect(d.step(1, [3, 1])).toEqual([]);
  expect(d.step(2, [0.5, 0.5])).toEqual([0]); // the second one wasn't high enough
  expect(d.step(3, [0.8, 3])).toEqual([]);
  expect(d.step(4, [0.4, 0.4])).toEqual([1]);
  expect([d.times(0), d.times(1)]).toEqual([[2], [4]]);
  d.reset();
  expect(d.step(5, [0.4, 0.4])).toEqual([]);
  expect(d.knocks).toEqual([]);
});

test("each stick knocks on its own drum, 4 degrees below level", () => {
  const w = make();
  turn(w, "A", 30); turn(w, "A", -4); turn(w, "A", 30); turn(w, "A", -4);
  expect([w.drums!.times(0).length, w.drums!.times(1).length]).toEqual([2, 0]);
  turn(w, "E", -30); turn(w, "E", 4);
  expect([w.drums!.times(0).length, w.drums!.times(1).length]).toEqual([2, 1]);
  turn(w, "A", 30); turn(w, "A", 0); // level is too high to touch
  expect(w.drums!.times(0).length).toBe(2);
  w.resetToStart();
  expect(w.drums!.knocks).toEqual([]);
});

test("a stick moved by hand makes no knock", () => {
  const w = make();
  for (const a of [30, -4, 30, -4]) { w.turnTo("A", a); run(w, 0.2); }
  expect(w.drums!.knocks).toEqual([]);
});

test("a rhythm that isn't three against two is noticed", () => {
  const w = make(), { knocks } = w.drums!, check = drummer.programs![1].check!, play = (drum: number[], bar: number[]) => {
    knocks.length = 0;
    for (let k = 0; k < 4; k++) knocks.push(...drum.map(t => ({ drum: 0, t: 1.5 * k + t })), ...bar.map(t => ({ drum: 1, t: 1.5 * k + t })));
    return check(w);
  };
  expect(play([0, 0.5, 1], [0, 0.75])).toBeUndefined();
  expect(play([0, 0.5, 1], [0, 0.5])).toContain("left stick");
  expect(play([0, 0.3, 1], [0, 0.75])).toContain("evenly");
  expect(play([0, 0.75], [0, 0.5, 1])).toContain("8 times and the left one 12");
});
