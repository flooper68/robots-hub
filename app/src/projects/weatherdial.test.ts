import { expect, test } from "bun:test";
import { runProgram, usePython } from "../sim/python";
import { World } from "../sim/World";
import { strict } from "../verify/strict";
import weatherdial from "./weatherdial";

const P = weatherdial.placements, last = weatherdial.steps.length - 2, sweeps = [{ port: "A", min: 0, max: 90 }];
const hanging = (still?: number[], parts = P) => strict(parts.filter(p => p.step <= last), { sweeps, robot: true, still }).filter(f => f.rule === "hangs").length;

test("a friction pin holds a light mark, and a smooth one doesn't", () => {
  expect(hanging(weatherdial.still)).toBe(0);
  expect(hanging([])).toBe(6);
  expect(hanging(weatherdial.still, P.map(p => (p.part === "pin" ? { ...p, part: "smoothPin" } : p)))).toBe(4); // the other two sit on axle pins
}, 20000);

test("a program can choose which side of the hub is the top of the lights", async () => {
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
  const w = new World(weatherdial, last), said: string[] = [];
  const go = async (code: string) => (await runProgram(code, w.hub, s => said.push(s))).done;
  await go("from hub import light_matrix\nimport orientation\nlight_matrix.set_orientation(orientation.LEFT)\nlight_matrix.write('T')\nprint(light_matrix.get_orientation())");
  expect([w.hub.top, w.hub.matrix, said.join()]).toEqual([3, "T", "3"]);
  w.hub.reset();
  expect(w.hub.top).toBe(0);
}, 30000);
