import { beforeAll, expect, test } from "bun:test";
import type { Model } from "../library/build";
import { Dynamics, loadRapier, robotOptions } from "../sim/dynamics";
import { usePython } from "../sim/python";
import { Track } from "../sim/track";
import { World } from "../sim/World";
import { runHeadless } from "../verify/run";
import { billOfMaterials } from "./bom";
import robot from "./hopper";

const step = robot.steps.length - 1, model = { tags: {} } as unknown as Model, legs = robot.shapes!.list;
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => {
  R = await loadRapier();
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
});
const SHORT = 0, LONG = 1, ONE = 2, FEET = 3;
const run = async (k: number, shape: number, swaps: [string, string][] = [], { hz = 30, longest = 40 } = {}) => {
  const { project } = legs[shape], P = project.placements, w = new World(project, step, { atStart: true });
  w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, robotOptions(project)));
  const frame = w.frame.bind(w);
  w.frame = (dt: number) => frame(dt === 0 ? 0 : 1 / hz);
  let code = project.programs[k].code;
  for (const [a, b] of swaps) { expect(code).toContain(a); code = code.replaceAll(a, b); }
  const r = await runHeadless(w, code, () => "", longest); expect(r.error).toBeUndefined();
  return { w, says: project.programs[k].check!(w, model), time: w.track!.time };
};

test("the clock runs from line to line, also between two pictures", () => {
  const t = new Track({ from: 10, to: 20, width: 8, nose: [0, 0, 0] });
  t.step(0, 8, 0); expect(t.time).toBeNull();
  t.step(1, 12, 0); expect(t.left).toBeCloseTo(0.5); expect(t.time).toBeNull();
  t.step(2, 8, 0); t.step(3, 12, 0); expect(t.left).toBeCloseTo(0.5); // back over the line and over it again: the clock goes on
  t.step(4, 22, 0); expect(t.time).toBeCloseTo(3.3);
  t.step(5, 8, 0); t.step(6, 30, 0); expect(t.time).toBeCloseTo(3.3);
  t.reset(); expect(t.time).toBeNull(); t.step(0, 30, 0); t.step(1, 31, 0); expect(t.time).toBeNull(); // it never went over the first line
});

test("a robot that goes past beside the end hasn't arrived", () => {
  const t = new Track({ from: 10, to: 20, width: 8, nose: [0, 0, 1] });
  t.step(0, 8, 1); t.step(1, 12, 1); t.step(2, 18, 5.4); t.step(3, 22, 5.4); expect(t.time).toBeNull(); // 4.4 from the middle, and 4 are allowed
  t.step(4, 18, 4.6); t.step(5, 22, 5.2); expect(t.time).toBeCloseTo(4); // over the line at 4.9
});

test("the four shapes differ in one step, and the parts are enough for each", () => {
  expect(robot.steps[robot.shapes!.step].title).toBe("Legs"); expect(legs.map(l => l.name)).toEqual(["Short", "Long", "One-sided", "With feet"]);
  const rest = (k: number) => JSON.stringify(legs[k].project.placements.filter(p => p.step !== robot.shapes!.step));
  for (const k of [LONG, ONE, FEET]) expect(rest(k)).toBe(rest(SHORT));
  const all = new Map(billOfMaterials(robot).map(e => [e.key, e.qty]));
  for (const { project } of legs) for (const e of billOfMaterials({ ...project, shapes: undefined })) expect(all.get(e.key)).toBeGreaterThanOrEqual(e.qty);
});

test("each kind of legs has its own time, however often the page draws", async () => {
  for (const [k, time] of [[LONG, 4.4], [ONE, 8.5], [FEET, 7.2]]) for (const hz of [15, 60]) {
    const r = await run(0, k, [], { hz }); expect(r.says).toBeUndefined(); expect(Math.abs(r.time! - time)).toBeLessThan(0.2);
  }
}, 60000);

test("the short legs take the longest", async () => {
  const r = await run(0, SHORT); expect(r.says).toBeUndefined(); expect(r.time!).toBeGreaterThan(12);
}, 60000);

test("too fast, not stopping and not starting are told apart", async () => {
  expect((await run(0, ONE, [["SPEED = 300", "SPEED = 1000"]], { longest: 8 })).says).toBeDefined();
  expect((await run(0, FEET, [["not force_sensor.pressed(port.C)", "True"]], { longest: 10 })).says).toBe("At the wall its legs went on turning.");
  expect((await run(0, LONG, [["not force_sensor.pressed(port.C)", "False"]], { longest: 8 })).says).toContain("hasn't come to the wall along the track");
}, 60000);

test("the lights show the time that it took", async () => {
  for (const k of [LONG, FEET]) expect((await run(1, k)).says).toBeUndefined();
  expect((await run(1, LONG, [["/ 1000", "/ 500"]])).says).toContain("but it took 4.7 s");
  expect((await run(1, LONG, [["str(round(seconds, 1))", '"Hi"']])).says).toContain("isn't a number");
  expect((await run(1, LONG, [["    light_matrix.write(str(round(seconds, 1)))\n", ""]])).says).toBe("The lights show nothing.");
}, 60000);

test("there and back: the long legs stop early, and turning them further helps", async () => {
  const back = (r: { w: World }) => r.w.bodyMatrix(r.w.mech.root).elements[12] * 8, plain = await run(2, LONG); // millimetres from the start
  expect(plain.says).toBeUndefined(); expect(back(plain)).toBeGreaterThan(150);
  const more = await run(2, LONG, [["-turned", "round(-turned * 1.33)"]]); expect(more.says).toBeUndefined(); expect(Math.abs(back(more))).toBeLessThan(80);
  expect((await run(2, LONG, [["-turned, 0", "-turned // 4, 0"]])).says).toContain("cm away from the wall");
}, 60000);

test("the careful program gets there on its feet, faster than the first", async () => {
  for (const [k, plain] of [[LONG, 4.4], [ONE, 8.5], [FEET, 7.2]]) { const r = await run(3, k); expect(r.says).toBeUndefined(); expect(r.time!).toBeLessThan(plain); }
  expect((await run(3, LONG, [["LIMIT = 20", "LIMIT = 5"]])).says).toContain("a second at most");
}, 60000);

test("the short legs reach the other three goals too", async () => {
  for (const k of [1, 3]) expect((await run(k, SHORT)).says).toBeUndefined();
}, 60000);

test("there and back with the short legs, the feet and the one-sided legs", async () => {
  for (const k of [SHORT, FEET, ONE]) expect((await run(2, k)).says).toBeUndefined();
}, 60000);

test("a second run starts with a new clock", async () => {
  const { w, says } = await run(0, LONG); expect(says).toBeUndefined();
  const code = robot.programs[0].code.replace("motor_pair.move(motor_pair.PAIR_1, 0, velocity=SPEED)", "return");
  for (const again of [() => w.resetToBuilt(), () => w.resetToStart()]) {
    w.track!.left = 1; w.track!.done = 2; again(); expect(w.track!.time).toBeNull();
  }
  await runHeadless(w, code, () => "", 5); expect(w.track!.time).toBeNull(); expect(robot.programs[0].check!(w, model)).toContain("hasn't come to the wall along the track");
}, 60000);

test("a hopper on its back hasn't done it", async () => {
  const { w } = await run(0, ONE, [["SPEED = 300", "SPEED = 900"]], { hz: 60, longest: 5 });
  expect(w.bodyMatrix(w.mech.root).elements[5]).toBeLessThan(0); expect(robot.programs[3].check!(w, model)).toBe("The hopper has fallen over.");
}, 60000);

test("each limit counts from both sides", async () => {
  expect((await run(1, LONG, [["/ 1000", "/ 1000 + 0.2"]])).says).toBeUndefined(); expect((await run(1, LONG, [["/ 1000", "/ 1000 + 0.4"]])).says).toContain("but it took");
  const fast = async (v: number) => robot.programs[3].check!((await run(0, FEET, [["SPEED = 300", `SPEED = ${v}`]])).w, model);
  expect(await fast(520)).toBeUndefined(); expect(await fast(480)).toContain("Its legs turned at 48");
  for (const [part, says] of [[0.45, "At the end its nose is only 4"], [0.55, undefined]] as const) {
    const r = await run(2, FEET, [["-turned", `round(-turned * ${part})`]]); if (says) expect(r.says).toContain(says); else expect(r.says).toBeUndefined();
  }
}, 60000);

test("one-sided legs that turn too fast go past beside the wall, and that isn't the goal", async () => {
  const { w, says, time } = await run(0, ONE, [["import force_sensor", "import motor, force_sensor"], ["SPEED = 300", "SPEED = 800"], ["not force_sensor.pressed(port.C)", "motor.relative_position(port.B) < 3150"], ["async def main():\n", "async def main():\n    motor.reset_relative_position(port.B, 0)\n"]]);
  expect(w.bodyMatrix(w.mech.root).elements[12] * 8).toBeGreaterThan(1010); // further than the wall lets it come
  expect(says).toContain("hasn't come to the wall along the track"); expect(time).toBeNull();
}, 60000);
