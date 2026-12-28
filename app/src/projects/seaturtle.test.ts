import { beforeAll, expect, test } from "bun:test";
import type { Model } from "../library/build";
import { Dynamics, loadRapier, robotOptions } from "../sim/dynamics";
import { usePython } from "../sim/python";
import { World } from "../sim/World";
import { runHeadless } from "../verify/run";
import robot from "./seaturtle";

const P = robot.placements, step = robot.steps.length - 1, model = { tags: {} } as unknown as Model;
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => {
  R = await loadRapier();
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
});
const make = () => { const w = new World(robot, step, { atStart: true }); w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, robotOptions(robot))); return w; };
const move = (w: World) => { const e = w.bodyMatrix(w.mech.root).elements; return { x: e[12] * 8, z: e[14] * 8, up: e[5], right: (Math.atan2(e[2], e[0]) * 180) / Math.PI, nose: (Math.asin(e[1]) * 180) / Math.PI }; };
const run = async (k: number, swaps: [string, string][] = [], hz = 30, longest = 60) => {
  const w = make(), frame = w.frame.bind(w); w.frame = (dt: number) => frame(dt === 0 ? 0 : 1 / hz);
  let code = robot.programs[k].code;
  for (const [a, b] of swaps) { expect(code).toContain(a); code = code.replaceAll(a, b); }
  const r = await runHeadless(w, code, () => "", longest); expect(r.error).toBeUndefined();
  return { w, says: robot.programs[k].check!(w, model) };
};

test("it lies flat on its belly at the start, and all four flippers are off the ground", () => {
  const w = make(); for (let f = 0; f < 60; f++) w.frame(1 / 60);
  const m = move(w); expect(m.up).toBeGreaterThan(0.9999); expect(Math.abs(m.x)).toBeLessThan(2);
  for (const p of P.filter(p => p.part === "frame" && p.args?.l === 7)) expect(p.pos[1]).toBeGreaterThan(1);
});

test("four strokes take it up the slope, in a straight line", async () => {
  const { w, says } = await run(0); expect(says).toBeUndefined();
  const m = move(w); expect(m.x).toBeGreaterThan(170); expect(Math.abs(m.z)).toBeLessThan(15); expect(Math.abs(m.right)).toBeLessThan(4);
  expect((await run(0, [["360, 0", "-360, 0"]])).says).toContain("0 whole turns forwards");
  expect((await run(0, [["    for n", "    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 90, 0, velocity=600)\n    await motor_pair.move_tank_for_degrees(motor_pair.PAIR_1, 360 * 20, 600, -600)\n    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 270, 0, velocity=600)\n    for n"], ["velocity=300", "velocity=600"], ["range(4)", "range(25)"]], 30, 90)).says).toMatch(/isn't further up/);
  expect((await run(0, [["range(4)", "range(3)"]])).says).toContain("3 whole turns forwards");
  expect((await run(0, [["range(4)", "range(5)"], ["360, 0", "306, 0"]])).says).toContain("aren't level");
}, 60000);

test("it sees the grass on the slope and stops there", async () => {
  const { w, says } = await run(1); expect(says).toBeUndefined(); expect(move(w).x).toBeGreaterThan(300);
  expect(w.coloursSeen.map(c => c.colour)).toEqual([10, 6]); w.resetToStart(); expect(w.coloursSeen).toEqual([]);
  expect((await run(1, [["while color_sensor.color(port.C) != color.GREEN:", "for n in range(3):"]])).says).toContain("no grass under its head");
}, 60000);

test("it turns on the spot and finds the sea", async () => {
  const { w, says } = await run(2); expect(says).toBeUndefined(); expect(move(w).x).toBeLessThan(-80);
  expect((await run(2, [["< 1700", "< 300"], ["while color_sensor.color(port.C) != color.BLUE:", "for n in range(2):"]])).says).toMatch(/turned by only \d+°/);
  expect((await run(2, [["while color_sensor.color(port.C) != color.BLUE:", "for n in range(1):"]])).says).toContain("no water under its head");
}, 60000);

test("up to the grass, a rest, and back", async () => {
  expect((await run(3)).says).toBeUndefined();
  expect((await run(3, [["sleep_ms(1500)", "sleep_ms(500)"]])).says).toContain("hasn't rested for a second");
  expect((await run(3, [["    await crawl_to(color.GREEN)\n", ""]])).says).toContain("hasn't seen any green");
}, 60000);

const rest = "    await runloop.sleep_ms(1500)\n", up = "    await crawl_to(color.GREEN)\n";

test("it may rest after every stroke, and look only after the rest", async () => {
  expect((await run(3, [["        await stroke()\n", "        await stroke()\n        await runloop.sleep_ms(1500)\n"], [up + rest, up]], 30, 90)).says).toBeUndefined();
  expect((await run(3, [[up + rest, "    for n in range(8):\n        await stroke()\n" + rest + "    print(color_sensor.color(port.C))\n"]])).says).toBeUndefined();
}, 60000);

test("it may rest further in on the grass, but not back on the sand", async () => {
  expect((await run(3, [[up, up + "    await stroke()\n    await stroke()\n"]])).says).toBeUndefined();
  expect((await run(3, [[up, up + "    await motor_pair.move_for_degrees(motor_pair.PAIR_1, -360, 0, velocity=SPEED)\n"]])).says).toContain("hasn't rested for a second");
}, 60000);
