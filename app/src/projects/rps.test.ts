import { expect, test } from "bun:test";
import { runProgram, usePython } from "../sim/python";
import { World } from "../sim/World";
import rps from "./rps";

const make = () => new World(rps, rps.steps.length - 1, { atStart: true });
const run = (w: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * 60); i++) w.tick(1 / 60); };
/** How far the finger at this z points up: 1 is up, -1 is down. */
const up = (w: World, z: number) => {
  const i = rps.placements.findIndex(p => p.part === "beam" && p.pos[2] === z && p.pos[1] === 13.5);
  const body = w.mech.bodyOf.get([...w.mech.bodyOf.keys()].find(k => k.startsWith(`${i}:`))!)!;
  return Math.round(w.bodyMatrix(body).elements[5] * 100) / 100; // how much of the body's own y still points up
};
const fingers = (w: World) => [-3, -1, 1, 3].map(z => up(w, z));

test("each motor folds its own two fingers, forwards", () => {
  const w = make(), folded = Math.round(Math.cos((170 * Math.PI) / 180) * 100) / 100;
  expect(fingers(w)).toEqual([1, 1, 1, 1]);
  void w.hub.runForDegrees("C", 170, 500); run(w, 2);
  expect(fingers(w)).toEqual([folded, folded, 1, 1]);
  void w.hub.runForDegrees("E", -170, 500); run(w, 2);
  expect(fingers(w)).toEqual([folded, folded, folded, folded]);
  void w.hub.runForDegrees("C", -170, 500); run(w, 2);
  expect(fingers(w)).toEqual([1, 1, folded, folded]);
});

test("the sensor tells the three cards apart", () => {
  const w = make(), seen = [0, 1, 2].map(k => { w.hold(k); return w.hub.colour("A").colour; });
  expect(seen).toEqual([9, 3, 6]); // red, blue, green
  w.hold(null);
  expect(w.hub.colour("A").colour).toBe(-1);
  expect(rps.cards!.list.map(c => c.sign)).toEqual(["rock", "paper", "scissors"]);
});

test("the goals tell a sign from fingers that stopped halfway", () => {
  const w = make(), [three, fair, remembers] = rps.programs;
  expect(three.check!(w)).toContain("ends with paper");
  void w.hub.runForDegrees("E", -170, 500); run(w, 2);
  expect(three.check!(w)).toBeUndefined();
  expect(fair.check!(w)).toContain("The lights show nothing");
  w.hub.write("2");
  expect(fair.check!(w)).toBeUndefined();
  expect(remembers.check!(w)).toContain("from 3 to 5");
  void w.hub.runForDegrees("C", 60, 500); run(w, 1);
  expect(fair.check!(w)).toContain("halfway");
});

test("the robot that looks first wins every round", async () => {
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
  const w = make(), rounds: string[] = [], sign = () => { const [i, , r] = fingers(w); return i > 0 ? (r > 0 ? "paper" : "scissors") : "rock"; };
  let over = false, held = 0; void (await runProgram(rps.programs[3].code, w.hub, () => {})).done.then(() => { over = true; });
  for (let i = 0; i < 40 * 60 && !over; i++) {
    w.tick(1 / 60); held = w.card() ? held + 1 : 0;
    if (held === 80) rounds.push(`${w.card()!.name}: ${sign()}`);
    await new Promise(r => setTimeout(r, 0));
  }
  expect(rounds).toEqual(["Rock: paper", "Scissors: rock", "Rock: paper", "Rock: paper", "Rock: paper"]);
}, 60000);
