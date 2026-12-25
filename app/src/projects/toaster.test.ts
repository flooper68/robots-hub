import { expect, test } from "bun:test";
import { picture } from "../parts/font5x5";
import { runProgram, usePython } from "../sim/python";
import { Toast } from "../sim/toast";
import { World } from "../sim/World";
import barrier from "./barrier";
import toaster from "./toaster";

const make = () => new World(toaster, toaster.steps.length - 1, { atStart: true });
const run = (w: World, seconds: number, each?: () => void) => { for (let i = 0; i < Math.round(seconds * 60); i++) { w.tick(1 / 60); each?.(); } };
const pressed = (w: World) => w.hub.force("E") > 0.2;

test("bread goes from pale to golden, dark and burnt", () => {
  const t = new Toast(), names: string[] = [], shades: number[] = [];
  for (let s = 0; s < 14; s++) { names.push(t.name); shades.push(parseInt(t.color.slice(1, 3), 16)); t.step(1, 0); }
  expect([...new Set(names)]).toEqual(["pale", "golden", "dark", "burnt"]);
  for (let i = 1; i < shades.length; i++) expect(shades[i]).toBeLessThanOrEqual(shades[i - 1]);
  t.reset();
  expect([t.name, t.seconds]).toEqual(["pale", 0]);
});

test("the slice browns only while it is down and a program is at work", () => {
  const w = make();
  run(w, 2);
  expect(w.toast!.seconds).toBe(0); // no program
  void w.hub.sleep(3000); run(w, 3);
  expect(w.toast!.seconds).toBeCloseTo(3, 1);
  void w.hub.runForDegrees("A", 45, 1000); run(w, 1);
  const had = w.toast!.seconds;
  expect(w.toast!.down).toBe(false);
  void w.hub.sleep(3000); run(w, 3);
  expect(w.toast!.seconds).toBe(had);
  w.resetToStart();
  expect(w.toast!.seconds).toBe(0);
});

test("a program that waits in short naps is at work all the time", () => {
  const w = make();
  run(w, 4, () => { if (!w.hub.busy) void w.hub.sleep(10); });
  expect(w.toast!.seconds).toBeCloseTo(4, 1);
});

test("the slice stays upright and rises 34 mm", () => {
  const w = make(), at = toaster.toast!.at;
  expect(w.turnTo("A", 45)).toBe(true);
  const e = w.propMatrix(at)!.elements;
  expect(e[13] * 8).toBeCloseTo(6 * 8 * Math.sin(Math.PI / 4), 1);
  expect([e[4], e[5], e[6]].map(x => Math.round(x * 1000) / 1000 + 0)).toEqual([0, 1, 0]);
});

test("a finger presses the button while the program waits for it, and lets go", () => {
  const w = make(), presses: number[] = []; let on = false;
  const go = (seconds: number, look: boolean) => run(w, seconds, () => { const p = w.cardNo() !== null; if (look) w.hub.force("E"); if (p && !on) presses.push(w.hub.time); on = p; });
  go(3, false);
  expect(presses).toEqual([]); // nobody has looked yet
  go(1, true);
  go(9, false); // the program is busy with something else when the second one comes
  expect(presses.length).toBe(1);
  expect(presses[0]).toBeCloseTo(4.2, 1);
  expect(w.cardShown()).toBeNull();
  w.resetToStart(); presses.length = 0;
  go(9, true);
  expect(presses.length).toBe(2);
  // a program that looks only twice a second is still waiting
  w.resetToStart(); let felt = false;
  for (let i = 0; i < 20; i++) { felt ||= pressed(w); run(w, 0.5); }
  expect(felt).toBe(true);
});

test("a click on the page is a short press, and the visitor stays away then", () => {
  const w = make();
  expect(pressed(w)).toBe(false);
  w.hold(0);
  expect(pressed(w)).toBe(true);
  run(w, 0.5);
  expect(pressed(w)).toBe(false);
  // three clicks in a row are three presses, however quick
  for (let i = 0; i < 3; i++) { w.hold(0); run(w, 0.1); }
  let n = 1, on = pressed(w); run(w, 2, () => { const p = pressed(w); if (p && !on) n++; on = p; });
  expect(n).toBe(3);
  let more = false; run(w, 8, () => { more ||= pressed(w); });
  expect(more).toBe(false);
  // a card without `tap` stays until it is taken away
  const b = new World(barrier, barrier.steps.length - 1);
  b.hold(1); run(b, 5);
  expect(b.cardNo()).toBe(1);
});

test("until gives up after its time limit, by the simulator's own clock", async () => {
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
  const w = make(), said: string[] = [], at: number[] = []; // at: the simulator's time of each line
  let over = false; void (await runProgram("import runloop\nasync def main():\n    print('start')\n    print(await runloop.until(lambda: False, 1500))\nrunloop.run(main())\n", w.hub, s => { if (s.trim()) { said.push(s.trim()); at.push(w.hub.time); } })).done.then(() => { over = true; });
  let ticks = 0; while (!over && ticks < 600) { w.tick(1 / 60); ticks++; await new Promise(r => setTimeout(r, 0)); }
  expect(said).toEqual(["start", "False"]);
  expect(at[1] - at[0]).toBeGreaterThanOrEqual(1.5);
  expect(at[1] - at[0]).toBeLessThan(1.55);
}, 30000);

test("a built-in picture lights up as a picture, and a text doesn't", () => {
  for (const name of ["HEART", "HAPPY", "SMILE", "SAD", "ANGRY", "ASLEEP", "YES", "NO", "ARROW_N"]) expect(picture("img:" + name)?.length).toBe(25);
  expect([picture("4"), picture(""), picture("img:NONE"), picture("img:constructor")]).toEqual([null, null, null, null]);
});
