import { expect, test } from "bun:test";
import { World } from "../sim/World";
import barrier from "./barrier";

const run = (w: World, seconds: number) => { for (let i = 0; i < seconds * 60; i++) w.tick(1 / 60); };
const RED = 9, GREEN = 6, NOTHING = -1;

test("visitors with cards come once the program looks at the reader", () => {
  const w = new World(barrier, barrier.steps.length - 2), sees = () => w.hub.colour("A").colour;
  run(w, 5);
  expect(w.card()).toBeNull(); // nobody has looked yet
  expect(sees()).toBe(NOTHING);
  run(w, 1);
  expect([w.card()!.name, sees()]).toEqual(["Red", RED]);
  run(w, 2.6);
  expect([w.card()!.name, sees()]).toEqual(["Green", GREEN]);
  w.resetToStart();
  expect([w.card(), sees()]).toEqual([null, NOTHING]);
});

test("a card held up by hand keeps the visitors away until the next start", () => {
  const w = new World(barrier, barrier.steps.length - 2), sees = () => w.hub.colour("A").colour;
  w.hold(1);
  expect(sees()).toBe(GREEN);
  w.hold(null);
  run(w, 1);
  expect(sees()).toBe(NOTHING);
  w.resetToStart();
  sees(); run(w, 1);
  expect(sees()).toBe(RED);
});
