import { expect, test } from "bun:test";
import { runProgram, usePython } from "../sim/python";
import { World } from "../sim/World";
import grill from "./grill";

test("a program can set the hub's lights one by one", async () => {
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
  const w = new World(grill, grill.steps.length - 2);
  const go = async (code: string) => (await runProgram(`from hub import light_matrix\n${code}\nNone`, w.hub, () => undefined)).done;

  await go("light_matrix.write('A')\nlight_matrix.set_pixel(3, 1, 40)");
  expect(w.hub.matrix).toBe("");
  expect(w.hub.pixels!.map((b, i) => [i, b]).filter(([, b]) => b)).toEqual([[8, 40]]); // second row, fourth from the left

  await go("light_matrix.show(list(range(0, 125, 5)))");
  expect(w.hub.pixels!.slice(0, 3)).toEqual([0, 5, 10]);
  expect(Math.max(...w.hub.pixels!)).toBe(100);

  await go("light_matrix.write('B')");
  expect([w.hub.matrix, w.hub.pixels]).toEqual(["B", null]);
  await expect(go("light_matrix.show([100] * 9)")).rejects.toThrow("25 numbers");
}, 30000);
