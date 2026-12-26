import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Score } from "../components/Score";
import { Drums } from "../sim/drums";
import { World } from "../sim/World";
import drummer from "./drummer";

const make = () => new World(drummer, drummer.steps.length - 1, { atStart: true });
const run = (w: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * 60); i++) w.frame(1 / 60); };
const fast = { acc: 10000, dec: 10000 };
const turn = (w: World, port: "A" | "E", to: number) => { void w.hub.runForDegrees(port, to - (w.hub.angles()[port] ?? 0), 1000, fast); run(w, 0.3); };

const at = (...above: number[]) => above.map(a => ({ above: a, aside: 0 }));

test("a stick has to be lifted before it can knock again", () => {
  const d = new Drums(2);
  expect(d.step(0, at(0.1, 0.1))).toEqual([]); // both lay there from the start
  expect(d.step(1, at(3, 0.25))).toEqual([]);
  expect(d.step(2, at(0.1, 0.1))).toEqual([0]); // the second one wasn't high enough
  expect(d.step(3, at(0.2, 3))).toEqual([]);
  expect(d.step(4, at(-0.1, -0.1))).toEqual([1]);
  expect([d.times(0), d.times(1)]).toEqual([[2], [4]]);
  d.reset();
  expect(d.step(5, at(0.1, 0.1))).toEqual([]);
  expect(d.knocks).toEqual([]);
});

test("a stick that comes down beside its drum and slides onto it doesn't knock, nor does one that stops above it", () => {
  const d = new Drums(1);
  for (const [above, aside] of [[2, 2], [0, 2], [0, 0], [0.3, 0], [0, 0], [2, 0], [0.2, 0], [0.2, 2]]) expect(d.step(0, [{ above, aside }])).toEqual([]);
  expect(d.step(1, [{ above: 0.1, aside: 0.5 }])).toEqual([0]);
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

test("a stick that goes through its drum knocks once, on the way down", () => {
  const w = make();
  for (let k = 0; k < 3; k++) { turn(w, "A", 30); turn(w, "A", -30); }
  turn(w, "A", 30);
  expect(w.drums!.times(0).length).toBe(3);
});

test("a stick knocks only on what is under its tip, seen from the side and from the front", () => {
  const knocks = (dx: number, dz: number) => {
    const w = new World({ ...drummer, drums: drummer.drums!.map(d => ({ ...d, at: [d.at[0] + dx, d.at[1], d.at[2] + dz] as typeof d.at })) }, drummer.steps.length - 1, { atStart: true });
    turn(w, "A", 30); turn(w, "A", -4);
    return w.drums!.times(0).length;
  };
  expect([knocks(0, 0), knocks(1, 0), knocks(0, 1)]).toEqual([1, 0, 0]);
});

test("no knock is missed or counted twice on slow and fast screens", () => {
  for (const dt of [1 / 30, 1 / 144, 2 / 30]) {
    const w = make(), to = (a: number) => { void w.hub.runForDegrees("A", a - (w.hub.angles().A ?? 0), 1000, fast); for (let t = 0; t < 0.3; t += dt) w.frame(dt); };
    for (let k = 0; k < 6; k++) { to(30); to(-4); }
    expect(w.drums!.times(0).length).toBe(6);
  }
});

test("every knock is heard once, with the sound of its drum", () => {
  const w = make(), heard: number[] = [];
  w.hub.knock = f => { heard.push(f); };
  turn(w, "A", 30); turn(w, "A", -4); turn(w, "E", -30); turn(w, "E", 4);
  expect(heard).toEqual([130, 620]);
});

test("a stick is stopped by other things, but not by its own drum", () => {
  const reach = (tag?: string) => {
    const project = tag ? { ...drummer, drums: drummer.drums!.map((d, i) => (i ? d : { ...d, on: drummer.drums![1].on })) } : drummer;
    const w = new World(project, drummer.steps.length - 1, { atStart: true, solid: true });
    turn(w, "A", 30); turn(w, "A", -6);
    return w.hub.angles().A!;
  };
  expect(reach()).toBeCloseTo(-6, 0);
  expect(reach("another drum")).toBeGreaterThan(-5.5);
});

test("the strip moves with a program and stands still after it", () => {
  const w = make(), strip = w.drums!, drawn = () => renderToStaticMarkup(createElement(Score, { world: w }));
  turn(w, "A", 30); turn(w, "A", -4); turn(w, "A", 30);
  const first = strip.now, picture = drawn();
  expect(picture).toContain("<circle");
  expect(first).toBeGreaterThan(0.1);
  run(w, 1);
  expect(strip.now).toBe(first); // the clock goes on, the strip doesn't
  expect(drawn()).toBe(picture);
  expect(w.hub.time).toBeGreaterThan(first + 1);
  turn(w, "A", -4);
  expect(strip.now).toBeGreaterThan(first + 1);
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
