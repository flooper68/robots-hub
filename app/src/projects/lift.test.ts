import { beforeAll, expect, test } from "bun:test";
import type { Model } from "../library/build";
import { usePython } from "../sim/python";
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
  expect((await run(2, [["position(port.A, FLOORS[calls[n]]", "position(port.A, FLOORS[calls[0]]"]])).says).toContain("the cabin never came");
}, 60000);

test("the cleverer lift stops on the way, and the simple one goes past", async () => {
  for (const hz of [15, 60]) expect((await run(3, [], { hz })).says).toBeUndefined();
  const w = (await run(2)).w; expect(robot.programs[3].check!(w, model)).toContain("went past floor 2");
}, 60000);

test("presses on the page take the place of the visitors'", async () => {
  const { says, calls } = await run(3, [], { press: [[0.3, 1], [3, 0], [3.2, 2]] });
  expect(says).toBeUndefined(); expect(calls.length).toBe(5); expect(calls.filter(c => !c.visitor).length).toBe(3);
  // the same button twice in a row is two presses
  const twice = await run(2, [], { press: [[0.3, 2], [0.35, 2]] });
  expect(twice.says).toBeUndefined(); expect(twice.calls.slice(0, 2).map(c => c.who)).toEqual([2, 2]); expect(twice.calls[1].from).toBeGreaterThan(twice.calls[0].to + 0.2);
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
