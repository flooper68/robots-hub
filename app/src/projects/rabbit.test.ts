import { beforeAll, expect, test } from "bun:test";
import type { Model } from "../library/build";
import { Dynamics, loadRapier, robotOptions } from "../sim/dynamics";
import { usePython } from "../sim/python";
import { World } from "../sim/World";
import { runHeadless } from "../verify/run";
import robot from "./rabbit";

const P = robot.placements, step = robot.steps.length - 1, model = { tags: {} } as unknown as Model;
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => {
  R = await loadRapier();
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
});
const make = () => { const w = new World(robot, step, { atStart: true }); w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, robotOptions(robot))); return w; };
const move = (w: World) => { const e = w.bodyMatrix(w.mech.root).elements; return { x: e[12] * 8, z: e[14] * 8, up: e[5], right: (Math.atan2(e[2], e[0]) * 180) / Math.PI, nose: (Math.asin(e[1]) * 180) / Math.PI }; };
const run = async (k: number, swaps: [string, string][] = [], hz = 30) => {
  const w = make(), frame = w.frame.bind(w); let low = 0, high = 0;
  w.frame = (dt: number) => { frame(dt === 0 ? 0 : 1 / hz); const n = move(w).nose; low = Math.min(low, n); high = Math.max(high, n); };
  let code = robot.programs[k].code;
  for (const [a, b] of swaps) { expect(code).toContain(a); code = code.replaceAll(a, b); }
  const r = await runHeadless(w, code, () => "", 60); expect(r.error).toBeUndefined();
  return { w, low, high, printed: r.printed, says: robot.programs[k].check!(w, model) };
};

test("it has no wheels on its motors, and it stands level", () => {
  expect(P.filter(p => p.part === "wheel")).toHaveLength(1); // its tail
  const w = make(); for (let f = 0; f < 60; f++) w.frame(1 / 60);
  const m = move(w); expect(m.up).toBeGreaterThan(0.999); expect(Math.abs(m.x)).toBeLessThan(3);
});

test("it hops: the back sinks, goes up and comes down again, and each hop takes it about 17 cm on", async () => {
  const { w, low, high, says } = await run(0); expect(says).toBeUndefined();
  expect(high).toBeGreaterThan(4); expect(low).toBeLessThan(-7);
  const m = move(w); expect(m.x).toBeGreaterThan(380); expect(m.x).toBeLessThan(600); expect(Math.abs(m.right)).toBeLessThan(10); expect(Math.abs(m.nose)).toBeLessThan(1);
}, 60000);

test("hopping backwards, half turns and a waddle don't count", async () => {
  expect((await run(0, [["360, 0", "-360, 0"]])).says).toContain("0 whole turns");
  expect((await run(0, [["360, 0", "180, 0"]])).says).toContain("1 whole turn ");
  expect((await run(0, [["range(3)", "range(4)"], ["360, 0", "300, 0"]])).says).toContain("aren't where they began");
  expect((await run(0, [["async def main():", "async def main():\n    await __import__('motor').run_for_degrees(port.A, -90, 300)"]])).says).toBe("The two feet didn't hop together.");
}, 60000);

test("crouch and leap: it has to wait, and to leap faster than it crouches", async () => {
  expect((await run(1)).says).toBeUndefined();
  expect((await run(1, [["sleep_ms(500)", "sleep_ms(0)"]])).says).toContain("didn't wait for 0.3 seconds");
  expect((await run(1, [["velocity=1000, acceleration=10000", "velocity=100"]])).says).toMatch(/turned at \d+° a second in the crouch and at \d+° in the leap/);
  const leap = "velocity=1000, acceleration=10000";
  for (const hz of [50, 75]) expect((await run(1, [[leap, "velocity=200, acceleration=10000"]], hz)).says).toBeUndefined(); // exactly twice
  expect((await run(1, [[leap, "velocity=180, acceleration=10000"]], 60)).says).toContain("not twice as fast");
}, 60000);

test("one foot takes it round, and it never touches the hedge", async () => {
  const { w, says } = await run(2); expect(says).toBeUndefined(); expect(move(w).right).toBeGreaterThan(75); expect(move(w).z).toBeGreaterThan(250); expect(move(w).x).toBeLessThan(620);
  expect((await run(2, [["< 250", "< 2500"]])).says).toBe("It turned before it had made two whole hops.");
  expect((await run(2, [["turned() < 80", "turned() < 30"]])).says).toMatch(/points only \d+° away/);
  expect((await run(2, [["range(2)", "range(0)"]])).says).toBe("After the turn it hasn't hopped on with both feet.");
}, 60000);

test("it finds its own lowest crouch", async () => {
  const { printed, says } = await run(3, [], 60); expect(says).toBeUndefined(); expect(printed.at(-1)).toBe("lowest crouch at 90");
  expect((await run(3, [["best, 0", "best - 360, 0"]])).says).toBeUndefined(); // back to it instead of on to it
  expect((await run(3, [["best, 0", "best + 60, 0"]])).says).toContain("doesn't end in its lowest crouch");
  expect((await run(3, [["1, 15, 0", "1, 45, 0"], ["range(24)", "range(8)"]])).says).toContain("didn't stop to measure");
}, 60000);
