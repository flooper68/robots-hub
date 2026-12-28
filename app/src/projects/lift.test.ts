import { beforeAll, expect, test } from "bun:test";
import type { Model } from "../library/build";
import { usePython } from "../sim/python";
import { Calls } from "../sim/calls";
import { World } from "../sim/World";
import { runHeadless } from "../verify/run";
import robot, { height } from "./lift";

const step = robot.steps.length - 1, model = { tags: {} } as unknown as Model;
beforeAll(async () => {
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
});
/** `press`: these buttons of the list are pressed on the page, at these seconds. */
const run = async (k: number, swaps: [string, string][] = [], { hz = 30, press = [] as [number, number][], longest = 60 } = {}) => {
  const w = new World(robot, step, { atStart: true }), frame = w.frame.bind(w), todo = [...press];
  w.frame = (dt: number) => { while (todo.length && w.hub.time >= todo[0][0]) w.calls!.press(todo.shift()![1], w.hub.time); return frame(dt === 0 ? 0 : 1 / hz); };
  let code = robot.programs[k].code;
  for (const [a, b] of swaps) { expect(code).toContain(a); code = code.replaceAll(a, b); }
  const r = await runHeadless(w, code, () => "", longest); expect(r.error).toBeUndefined();
  return { w, says: robot.programs[k].check!(w, model), calls: w.calls!.was(w.hub.time) };
};

test("the cabin moves as the crank and the rod say, and carries its passenger", () => {
  const w = new World(robot, step, { atStart: true }), floor = robot.placements.findIndex(p => p.part === "frame" && p.args?.l === 7), rider = robot.placements.findIndex(p => p.args?.shape === "person");
  const up = (i: number) => (w.bodyMatrix(w.mech.bodyOf.get(`${i}:main`)!)).elements[13] * 8;
  expect(height(180)).toBeCloseTo(96, 5); expect(height(104.48)).toBeCloseTo(48, 1); expect(height(90)).toBeCloseTo(35.1, 1);
  for (const a of [30, 104, 180, 250, 360]) {
    w.turnTo("A", a); expect(up(floor)).toBeCloseTo(height(a), 1);
    expect(w.propMatrix(rider)!.elements[13] * 8).toBeCloseTo(height(a), 1);
  }
});

test("floor 2 is at 104 degrees and not at 90", async () => {
  expect((await run(0)).says).toBeUndefined();
  expect((await run(0, [["104", "90"]])).says).toContain("stopped 35 mm up");
  expect((await run(0, [["[1, 2, 0]", "[2, 1, 0]"]])).says).toContain("floor 3 for half a second after floor 2");
}, 60000);

test("it comes to two calls, and doesn't see one that comes while it moves", async () => {
  const { says, calls } = await run(1); expect(says).toBeUndefined(); expect(calls.length).toBe(2);
  const five = await run(1, [["calls < 2", "calls < 5"]], { longest: 14 });
  expect(five.calls.slice(2).filter(c => c.seen !== null).length).toBe(1);
  expect((await run(1, [["return button.pressed(button.LEFT) > 0", "return False"]], { longest: 6 })).says).toContain("floor 1 at 4.0 s");
}, 60000);

test("no call is lost when one task watches the buttons", async () => {
  for (const hz of [15, 60]) { const { says, calls } = await run(2, [], { hz }); expect(says).toBeUndefined(); expect(calls.length).toBe(5); expect(calls.every(c => c.seen !== null)).toBe(true); }
  expect((await run(2, [["position(port.A, FLOORS[calls[n]]", "position(port.A, FLOORS[calls[0]]"]])).says).toContain("the cabin hasn't stood there");
}, 60000);

test("the cleverer lift stops on the way, and the simple one goes past", async () => {
  for (const hz of [15, 60]) expect((await run(3, [], { hz })).says).toBeUndefined();
  const w = (await run(2)).w; expect(robot.programs[3].check!(w, model)).toContain("went past floor 2");
}, 60000);

test("presses on the page take the place of the visitors'", async () => {
  const { says, calls } = await run(3, [], { press: [[0.3, 1], [3, 0], [3.2, 2]] });
  expect(says).toBeUndefined(); expect(calls.map(c => [c.who, !!c.visitor])).toEqual([[1, false], [0, false], [2, false], [0, true], [1, true]]); // the last two of the five visitors are left
  // the same button twice in a row is two presses
  const twice = await run(2, [], { press: [[0.3, 2], [0.35, 2]] });
  expect(twice.says).toBeUndefined(); expect(twice.calls.slice(0, 2).map(c => c.who)).toEqual([2, 2]); expect(twice.calls[1].from).toBeGreaterThan(twice.calls[0].to + 0.2);
}, 60000);

test("a press that comes too late, or before the program looks, changes nothing for the others", async () => {
  for (const at of [7.3, 8, 10, 12]) expect((await run(3, [], { press: [[at, 1]] })).says).toBeUndefined();
  // before the first look at a button: one visitor fewer, and in a second run of the same world all of them again
  const w = new World(robot, step, { atStart: true }), go = async () => { await runHeadless(w, robot.programs[2].code, () => "", 60); return w.calls!.was(w.hub.time).map(c => [c.who, !!c.visitor]); };
  w.calls!.press(1, 0); expect(await go()).toEqual([[1, false], [0, true], [2, true], [0, true], [1, true]]);
  w.resetToStart(); expect(await go()).toEqual([[2, true], [0, true], [2, true], [0, true], [1, true]]);
}, 60000);

test("when the program misses presses on the page, the visitors come after all", async () => {
  const { says, calls } = await run(1, [], { press: [[1, 0], [1.2, 0], [1.4, 0], [1.6, 1]] });
  expect(says).toBeUndefined(); expect(calls.some(c => c.visitor)).toBe(true);
}, 60000);

test("quick presses on one button stay in order of time", () => {
  const calls = new Calls(robot.calls!); calls.felt(0, 0);
  for (const [t, who] of [[3.566, 1], [3.624, 1], [4.466, 1], [4.58, 2], [4.586, 2]]) calls.press(who, t);
  const from = calls.was(60).map(c => c.from); expect(from.length).toBeGreaterThan(4); expect([...from].sort((a, b) => a - b)).toEqual(from);
});

test("a cabin that creeps past a floor hasn't stopped there", async () => {
  expect((await run(0, [["SPEED = 150", "SPEED = 10"]], { hz: 15, longest: 120 })).says).toBeUndefined();
  expect((await run(0, [["[0, 104, 180]", "[360, 104, 180]"], ["[1, 2, 0]", "[1, 0]"], ["SPEED = 150", "SPEED = 30"]])).says).toContain("hasn't stood at floor 3");
}, 60000);

test("the hub's buttons count the milliseconds, and are never pressed on a robot without callers", async () => {
  const code = `from hub import button
import runloop
async def main():
    while button.pressed(button.RIGHT) == 0:
        await runloop.sleep_ms(10)
    await runloop.sleep_ms(200)
    ms = button.pressed(button.RIGHT)
    assert 180 < ms < 280, ms
    assert button.pressed(button.LEFT) == 0
    await runloop.sleep_ms(200)
    assert button.pressed(button.RIGHT) == 0
    try:
        button.pressed(3)
        raise SystemError("no error")
    except ValueError:
        pass
runloop.run(main())
`;
  const w = new World(robot, step, { atStart: true }); expect((await runHeadless(w, code, () => "", 10)).error).toBeUndefined();
  const other = new World({ ...robot, calls: undefined }, step, { atStart: true });
  expect((await runHeadless(other, "from hub import button\nassert button.pressed(button.LEFT) == 0\n", () => "", 5)).error).toBeUndefined();
}, 60000);

test("each visitor comes back once, and not in the past", () => {
  const who = (c: Calls) => c.was(99).filter(x => x.visitor).map(x => [x.who, +x.from.toFixed(1)]);
  const c = new Calls(robot.calls!); c.hub("left", 0);
  c.press(1, 3.7); c.press(1, 4.5); // instead of the calls to floor 1 at 4 s and to floor 3 at 7 s
  for (let t = 9; t < 12; t += 0.1) c.hub("left", t);
  expect(who(c)).toEqual([[2, 0.8], [0, 7.2], [1, 7.3], [0, 9.5], [2, 9.5]]);
  const early = new Calls(robot.calls!); early.press(1, 0); // before the program's first look, at 3 s
  for (let t = 3; t < 6; t += 0.1) early.hub("left", t);
  expect(who(early)[0]).toEqual([2, 3.8]); expect(who(early).length).toBe(5);
});
