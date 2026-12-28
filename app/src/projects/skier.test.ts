import { beforeAll, expect, test } from "bun:test";
import { Euler, Vector3 } from "three";
import type { Model } from "../library/build";
import { Dynamics, loadRapier, robotOptions } from "../sim/dynamics";
import { usePython } from "../sim/python";
import { World } from "../sim/World";
import { runHeadless } from "../verify/run";
import robot from "./skier";

const P = robot.placements, step = robot.steps.findIndex(s => s.program) - 1, model = { tags: {} } as unknown as Model;
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => {
  R = await loadRapier();
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
});
/** `rough`: how much the snow rubs, instead of not at all. */
const make = (rough?: number) => {
  const w = new World(robot, step, { atStart: true }), parts = rough === undefined ? P : P.map(p => (p.prop ? { ...p, args: { ...p.args!, rubs: rough } } : p));
  w.useDynamics(new Dynamics(R, w.mech, parts, i => P[i].step <= step, robotOptions(robot))); return w;
};
const move = (w: World) => { const e = w.bodyMatrix(w.mech.root).elements; return { x: e[12] * 8, y: e[13] * 8, z: e[14] * 8, up: e[5] }; };
const run = async (k: number, { swaps = [], hz = 30, rough }: { swaps?: [string, string][]; hz?: number; rough?: number } = {}) => {
  const w = make(rough), frame = w.frame.bind(w); w.frame = (dt: number) => frame(dt === 0 ? 0 : 1 / hz);
  let code = robot.programs[k].code;
  for (const [a, b] of swaps) { expect(code).toContain(a); code = code.replace(a, b); }
  const r = await runHeadless(w, code, () => "", 60); expect(r.error).toBeUndefined();
  return { w, printed: r.printed, says: robot.programs[k].check?.(w, model) };
};

test("it starts on top of the hill and stands still there", () => {
  const w = make(); for (let f = 0; f < 120; f++) w.frame(1 / 60);
  const m = move(w); expect(m.y).toBeCloseTo(robot.start!.y! * 8, 0); expect(Math.abs(m.x)).toBeLessThan(2); expect(m.up).toBeGreaterThan(0.999);
  w.resetToStart(); expect(move(w).y).toBeCloseTo(robot.start!.y! * 8, 0);
});

test("it stands on top of the hill in pictures without the physics engine too, and on the table while someone builds it", () => {
  const w = new World(robot, step, { atStart: true }); expect(move(w).y).toBeCloseTo(robot.start!.y! * 8, 6);
  w.resetToBuilt(); expect(move(w).y).toBeCloseTo(0, 6);
});

test("while the poles push they stay where they are, and the skier moves past them", async () => {
  const w = make(), pole = P.findIndex(p => p.part === "beam" && p.pos[2] === 6 && p.args?.n === 15);
  const body = w.mech.bodyOf.get(`${pole}:main`)!, at = new Vector3(14, 0, 0).applyEuler(new Euler(...P[pole].rot!)).add(new Vector3(...P[pole].pos)), tip = () => at.clone().applyMatrix4(w.bodyMatrix(body));
  const turn = async (deg: number) => { let done = false; void w.hub.runForDegrees("A", -deg, 200).then(() => { done = true; }); while (!done) { w.frame(1 / 60); await 0; } };
  await turn(50); const from = tip(), was = move(w).x; await turn(90);
  expect(Math.abs(tip().x - from.x) * 8).toBeLessThan(3); expect(move(w).x - was).toBeGreaterThan(12);
});

test("a push goes as far at any speed", async () => {
  const far: number[] = [];
  for (const v of ["100", "300", "800"]) { const { w, says } = await run(0, { swaps: [["SPEED = 300", `SPEED = ${v}`]] }); expect(says).toBeUndefined(); far.push(move(w).x); }
  expect(Math.max(...far) - Math.min(...far)).toBeLessThan(12);
  expect((await run(0, { swaps: [["PUSHES = 5", "PUSHES = 2"]] })).says).toContain("2 whole turns forwards");
  expect((await run(0, { swaps: [["port.A, -360", "port.A, -300"]] })).says).toContain("It has skied 9 cm. The cranks made 4 whole turns");
}, 60000);

test("down the hill with the poles up, at few and many pictures a second", async () => {
  for (const hz of [15, 144]) { const { w, says } = await run(1, { hz }); expect(says).toBeUndefined(); expect(move(w).y).toBeLessThan(3); expect(Math.abs(move(w).z)).toBeLessThan(6); }
}, 60000);

test("on rough snow it doesn't glide: `rubs` is how much scenery rubs", async () => {
  expect((await run(1, { rough: 0.6 })).says).toBe("It isn't at the bottom of the hill yet.");
}, 60000);

test("the messages say what went wrong", async () => {
  expect((await run(1, { swaps: [["sleep_ms(3000)", "sleep_ms(3000)\n    await motor.run_for_degrees(port.A, -180, 300)"]] })).says).toBe("It is at the bottom, but its poles aren't in the air.");
  expect((await run(2, { swaps: [["range(8)", "range(1)"]] })).says).toContain("short of the flags");
  expect((await run(2, { swaps: [["port.A, -300)", "port.A, -100)"], ["range(8)", "range(1)"]] })).says).toContain("short of the flags"); // a short glide isn't a stuck one
  const w = make(); expect(robot.programs[1].check!(w, model)).toBe("It isn't at the bottom of the hill yet.");
}, 60000);

test("it only counts as down the hill when the poles were lifted and it has come to rest", async () => {
  const lift = robot.programs[1].code.split("\n").find(l => l.includes("run_to_absolute"))! + "\n";
  for (const v of ["-300", "-60"]) expect((await run(1, { swaps: [[lift, ""], ["port.A, -300", `port.A, ${v}`]] })).says).toMatch(/motor was still turning a moment ago|poles aren't in the air/);
  expect((await run(1, { swaps: [["sleep_ms(3000)", "sleep_ms(0)"]] })).says).toMatch(/still turning a moment ago|Let the program wait longer/);
  expect((await run(2, { swaps: [["port.A, -360", "port.A, 360"]] })).says).toBe("The last pushes went backwards.");
}, 60000);

test("it passes the flags, and the clock shows the seconds", async () => {
  expect((await run(2, { hz: 60 })).says).toBeUndefined();
  const { w, printed } = await run(3); expect(printed).toHaveLength(2); expect(w.hub.matrix).toBe("10");
}, 60000);
