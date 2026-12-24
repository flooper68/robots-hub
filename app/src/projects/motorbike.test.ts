import { beforeAll, expect, test } from "bun:test";
import { Dynamics, loadRapier } from "../sim/dynamics";
import { runProgram, usePython } from "../sim/python";
import { World } from "../sim/World";
import motorbike from "./motorbike";

const step = motorbike.steps.length - 1, P = motorbike.placements, LIMIT = 60_000;
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => {
  R = await loadRapier();
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide());
}, LIMIT);

const make = () => {
  const w = new World(motorbike, step, { atStart: true });
  w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, { freeRoot: true }));
  return w;
};
const run = (w: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * 60); i++) w.tick(1 / 60); };
const lean = (w: World) => Math.abs(w.hub.tilt()[2]) / 10;

/** Run a program to its end and give back what it printed. */
async function play(w: World, code: string) {
  const out: string[] = []; let over = false;
  const handle = await runProgram(code, w.hub, s => out.push(s));
  const done = handle.done.finally(() => { over = true; });
  done.catch(() => { /* awaited below */ });
  for (let i = 0; i < 1200 && !over; i++) { w.tick(1 / 60); await new Promise(r => setTimeout(r, 0)); }
  if (!over) handle.stop();
  await done;
  return out.join("\n");
}

test("it stands straight on four wheels, and falls over on two", () => {
  const w = make();
  run(w, 2);
  expect(lean(w)).toBeLessThan(1);
  void w.hub.runForDegrees("F", -40, 400); run(w, 2);
  expect(lean(w)).toBeGreaterThan(10); // the tyres are round from side to side, so nothing holds it
  expect(lean(w)).toBeLessThan(20); // one small wheel does
});

test("the motor is strong enough to stand it up again", () => {
  const w = make();
  void w.hub.runForDegrees("F", -40, 400); run(w, 2);
  void w.hub.runForDegrees("F", 40, 400); run(w, 2);
  expect(w.hub.angles().F).toBeCloseTo(0, 0);
  expect(lean(w)).toBeLessThan(1);
});

test("twice as fast it gets further, but doesn't stay up longer", async () => {
  const code = motorbike.programs.find(p => p.title === "How far?")!.code, ride = async (speed: number) => {
    expect(code).toContain("SPEED = 500\n");
    const [, cm, ms] = /([\d.]+) cm in (\d+) ms/.exec(await play(make(), code.replace("SPEED = 500\n", `SPEED = ${speed}\n`)))!;
    return { cm: +cm, ms: +ms };
  };
  const slow = await ride(500), fast = await ride(1000);
  expect(slow.ms).toBeGreaterThan(100); // the program's stopwatch runs by the simulator's clock
  expect(slow.ms).toBeLessThan(500);
  expect(Math.abs(fast.ms - slow.ms)).toBeLessThan(80);
  expect(fast.cm).toBeGreaterThan(slow.cm * 1.5);
}, LIMIT);
