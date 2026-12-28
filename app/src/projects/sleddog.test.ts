import { beforeAll, expect, test } from "bun:test";
import { Matrix4, Vector3 } from "three";
import type { Model } from "../library/build";
import { Dynamics, loadRapier, robotOptions } from "../sim/dynamics";
import { usePython } from "../sim/python";
import { World } from "../sim/World";
import { runHeadless } from "../verify/run";
import robot from "./sleddog";

const P = robot.placements, step = robot.steps.findIndex(s => s.program) - 1, model = { tags: {} } as unknown as Model;
const { on, parcels } = robot.freight!;
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => {
  R = await loadRapier();
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
});
const engine = (w: World) => new Dynamics(R, w.mech, P, i => P[i].step <= step, robotOptions(robot));
const make = (load = 0) => { const w = new World(robot, step, { atStart: true }); w.useDynamics(engine(w)); w.load(load); return w; };
const at = (w: World) => new Vector3().setFromMatrixPosition(w.bodyMatrix(w.mech.root)).multiplyScalar(8);
/** The dog alone turns its cranks so many times. Answers how far one turn takes it, in mm. */
const walk = async (w: World, turns: number) => {
  let done = false; const from = at(w).x;
  void w.hub.runForDegrees("A", -360 * turns, 250).then(() => { done = true; });
  for (let f = 0; f < 60 * 3 * turns && !done; f++) { w.frame(1 / 60); await 0; }
  expect(done).toBe(true);
  return (at(w).x - from) / turns;
};
const run = async (k: number, load: number, { swaps = [], hz = 30, limit = 60 }: { swaps?: [string, string][]; hz?: number; limit?: number } = {}) => {
  const w = make(load), frame = w.frame.bind(w);
  w.frame = (dt: number) => frame(dt === 0 ? 0 : 1 / hz);
  let code = robot.programs[k].code;
  for (const [a, b] of swaps) { expect(code).toContain(a); code = code.replace(a, b); }
  const r = await runHeadless(w, code, () => "", limit);
  expect(r.error).toBeUndefined();
  return { w, finished: r.finished, says: robot.programs[k].check?.(w, model) };
};

test("the dog walks straight on, about 43 mm for each turn, and slips with a heavy load", async () => {
  const w = make(), one = await walk(w, 4);
  expect(one).toBeGreaterThan(40); expect(one).toBeLessThan(47);
  expect(Math.abs(at(w).z)).toBeLessThan(15);
  const two = await walk(make(2), 4), three = await walk(make(3), 4);
  expect(two).toBeLessThan(one - 3); expect(two).toBeGreaterThan(30);
  expect(three).toBeLessThan(15);
}, 60000);

test("parcels: only those that lie on the sled show, never more than there are, and they go where the sled goes", async () => {
  const w = make(), shown = () => parcels.map(p => w.shows(p.at));
  expect(shown()).toEqual([false, false, false]);
  w.load(2); expect(shown()).toEqual([true, true, false]);
  w.load(9); expect(w.loaded).toBe(3);
  w.load(-1); expect(w.loaded).toBe(0); expect(shown()).toEqual([false, false, false]);
  w.load(1); await walk(w, 2);
  const deck = w.bodyMatrix(w.mech.bodyOf.get(`${on}:main`)!), parcel = w.propMatrix(parcels[0].at) ?? new Matrix4();
  deck.elements.forEach((e, i) => expect(parcel.elements[i]).toBeCloseTo(e, 6));
  expect(deck.elements[12] * 8).toBeGreaterThan(60);
});

test("a parcel weighs its grams once, however often it is put on, and nothing when it is taken off", () => {
  const w = make(), id = w.mech.bodyOf.get(`${on}:main`)!, grams = () => { w.frame(1 / 60); return w.dyn!.gramsOf(id); };
  const empty = grams();
  w.load(1); expect(grams() - empty).toBeCloseTo(200, 0);
  w.load(1); w.load(3); w.load(2); expect(grams() - empty).toBeCloseTo(400, 0);
  w.load(0); expect(grams()).toBeCloseTo(empty, 3);
});

test("the load stays on at a new start", () => {
  const w = make(2), id = w.mech.bodyOf.get(`${on}:main`)!, before = w.dyn!.gramsOf(id);
  w.useDynamics(engine(w)); expect(w.loaded).toBe(2); expect(w.dyn!.gramsOf(id)).toBeCloseTo(before, 3);
});

test("ten turns go 35 cm with one parcel but not with three", async () => {
  expect((await run(0, 1)).says).toBeUndefined();
  expect((await run(0, 3)).says).toContain("The feet slipped");
  expect((await run(0, 0, { swaps: [["TURNS = 10", "TURNS = 3"]] })).says).toContain("3 turns forwards");
}, 60000);
test("nine turns are enough with no parcel, and with two it is the feet that slipped, not the turns that were missing", async () => {
  const nine: [string, string][] = [["TURNS = 10", "TURNS = 9"]];
  expect((await run(0, 0, { swaps: nine })).says).toBeUndefined();
  const heavy = await run(0, 2, { swaps: nine }); expect(heavy.says).toContain("Take a parcel off");
  heavy.w.load(0); expect(robot.programs[0].check?.(heavy.w, model)).toContain("empty sled");
}, 60000);

test("the hub measures the way of one turn right with a light and a heavy load, and a wrong number doesn't count", async () => {
  for (const load of [0, 3]) expect((await run(1, load)).says).toBeUndefined();
  expect((await run(1, 0, { swaps: [["/ TURNS)", "/ 5)"]] })).says).toContain("but the hub shows");
  expect((await run(1, 0, { swaps: [["str(step)", "'?'"]] })).says).toContain("not a number");
}, 60000);

test("the dog stops at the hut with two parcels", async () => {
  expect((await run(2, 2, { hz: 60 })).says).toBeUndefined();
}, 60000);
test("the dog stops at the hut at few pictures a second, and not before it", async () => {
  expect((await run(2, 0, { hz: 15 })).says).toBeUndefined();
  expect((await run(2, 0, { swaps: [["NEAR = 200", "NEAR = 500"]] })).says).toContain("The hut is still");
}, 60000);

test("the dog notices that its feet slip, and only then", async () => {
  const heavy = await run(3, 3); expect(heavy.w.hub.matrix).toBe("X"); expect(heavy.says).toBeUndefined();
  const picky = await run(3, 0, { swaps: [["LEAST = 30", "LEAST = 60"]] }); expect(picky.w.hub.matrix).toBe("X"); expect(picky.says).toContain("its feet grip");
}, 60000);
test("with LEAST at 40 the dog also gives up with two parcels, but not with 30", async () => {
  expect((await run(3, 2, { swaps: [["LEAST = 30", "LEAST = 40"]] })).w.hub.matrix).toBe("X");
  const light = await run(3, 2); expect(light.w.hub.matrix).toBe("OK"); expect(light.says).toBeUndefined();
}, 60000);
test("an X doesn't count when the dog hasn't walked forwards", async () => {
  const back = await run(3, 0, { swaps: [["-720", "720"]] }); expect(back.w.hub.matrix).toBe("X"); expect(back.says).toContain("turned forwards");
  const w = make(); w.hub.matrix = "X"; expect(robot.programs[3].check?.(w, model)).toContain("turned forwards");
}, 60000);
