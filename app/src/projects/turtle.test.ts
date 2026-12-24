import { expect, test } from "bun:test";
import { Pen } from "../sim/pen";
import { World } from "../sim/World";
import turtle from "./turtle";

const turtleAt = () => new World(turtle, turtle.steps.length - 1, { atStart: true });
const move = (w: World, left: number, right: number) => { void w.hub.runForDegrees("A", -left, 400); void w.hub.runForDegrees("B", right, 400); for (let i = 0; i < 400; i++) w.tick(1 / 60); };

test("the pen draws a line as long as the wheels rolled", () => {
  const w = turtleAt();
  move(w, 720, 720);
  expect(w.pen!.points.length).toBe(2);
  expect(w.pen!.length * 8).toBeCloseTo(2 * 56 * Math.PI, 0);
});

test("the pen stays on its spot while the turtle turns, so a corner is sharp", () => {
  const w = turtleAt();
  move(w, 360, 360); const before = w.pen!.length;
  move(w, 243, -243);
  expect(w.pen!.length - before).toBeLessThan(0.02);
  move(w, 360, 360);
  const [a, b, c] = w.pen!.corners();
  expect(w.pen!.corners().length).toBe(3);
  expect(Math.abs(b.clone().sub(a).angleTo(c.clone().sub(b)) * 180 / Math.PI - 90)).toBeLessThan(1);
});

test("the pen goes with the turtle, and a new start is a clean sheet", () => {
  const w = turtleAt(), at = turtle.pen!.at;
  move(w, 360, 360);
  expect(w.propMatrix(at)!.elements[12] * 8).toBeCloseTo(56 * Math.PI, 0);
  w.resetToStart();
  expect(w.pen!.points.length).toBe(1);
  expect(w.pen!.length).toBe(0);
});

test("a bend is drawn as a bend, and never far from where the tip was", () => {
  const pen = new Pen(), R = 10, steps = 2000;
  for (let i = 0; i <= steps; i++) pen.to(R * Math.cos((i / steps) * 2 * Math.PI), R * Math.sin((i / steps) * 2 * Math.PI));
  expect(pen.points.length).toBeLessThan(200);
  expect(pen.length).toBeCloseTo(2 * Math.PI * R, 0);
  for (let i = 1; i < pen.points.length; i++) expect(R - pen.points[i].clone().add(pen.points[i - 1]).multiplyScalar(0.5).length()).toBeLessThan(0.05);
});

test("there and back again on the same line has a corner at the far end", () => {
  const pen = new Pen();
  for (let i = 0; i <= 100; i++) pen.to(i / 10, 0);
  for (let i = 100; i >= 0; i--) pen.to(i / 10, 0);
  expect(pen.length).toBeCloseTo(20, 1);
  expect(pen.corners().length).toBe(3);
  const tail = new Pen();
  for (const x of [0, 10, 20, 30, 25, 20]) tail.to(x, 0);
  expect(tail.corners().map(p => p.x)).toEqual([0, 30, 20]);
});

test("the goals tell a right drawing from a wrong one, whichever way round it is", () => {
  const drawn = (k: number, orders: [cm: number, right: number][]) => {
    const w = turtleAt(); let x = 0, y = 0, a = 0;
    w.pen!.reset(); w.pen!.to(0, 0);
    for (const [cm, right] of orders) {
      for (let i = 1; i <= 20; i++) w.pen!.to(x + (Math.cos(a) * cm * i) / 16, y + (Math.sin(a) * cm * i) / 16);
      x += (Math.cos(a) * cm) / 0.8; y += (Math.sin(a) * cm) / 0.8; a += (right * Math.PI) / 180;
    }
    return turtle.programs[k].check!(w);
  };
  const times = (n: number, cm: (i: number) => number, right: number) => Array.from({ length: n }, (_, i): [number, number] => [cm(i), right]);
  for (const way of [1, -1]) {
    expect(drawn(0, times(4, () => 20, 90 * way))).toBeUndefined();
    expect(drawn(1, times(5, () => 28, 144 * way))).toBeUndefined();
    expect(drawn(2, times(14, i => 2 * i + 2, 90 * way))).toBeUndefined();
  }
  expect(drawn(0, [...times(3, () => 20, 90), [35, 180], [15, 0]])).toBeDefined(); // past the start and back
  expect(drawn(0, [[3, 90], [2.1, 90], [3, 90], [2.1, 90]])).toBeDefined(); // not a square
  expect(drawn(1, times(5, () => 28, 72))).toBeDefined(); // five sides, no star
  expect(drawn(2, times(13, () => 10, 90))).toBeDefined(); // the same square again and again
});
