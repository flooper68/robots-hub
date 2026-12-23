import { describe, expect, test } from "bun:test";
import { mechanismToPlan, motorOnFrame } from "../library/copy";
import { CATS } from "../library/mech/kit";
import { MECHANISMS, mechanismById } from "../library/mechanisms";
import { modelOf } from "../library/models";
import { PROJECTS } from "../projects";
import { World } from "../sim/World";
import { checkPlan } from "./checks";
import { fileName, readPlans, writePlans } from "./file";
import { emptyMechanism, projectToPlan } from "./plan";

if (!("localStorage" in globalThis)) Object.defineProperty(globalThis, "localStorage", { value: { length: 0, key: () => null, getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
const store = await import("./store");

/** Where every body is after the motor has turned this far. */
function poses(id: string, port: string, angle: number) {
  const model = modelOf(id)!, w = new World(model.project, model.step, { solid: mechanismById(id)!.engine !== "dynamic" }); // on the physics engine, contact pushes parts instead of stopping the motor
  w.turnTo(port, angle);
  return [...w.mech.bodyOf].map(([key, b]) => [key, w.bodyMatrix(b).elements.map(n => Math.round(n * 1e3) / 1e3 + 0)] as const).sort(([a], [b]) => a.localeCompare(b));
}

describe("mechanisms as plans", () => {
  for (const m of MECHANISMS) test(`${m.id}: a copy from a file is the same machine`, () => {
    const [plan] = readPlans(writePlans([mechanismToPlan(m, m.name)]));
    store.savePlan(plan);
    const own = mechanismById(plan.id)!;
    expect(checkPlan(plan).filter(p => p.level === "problem").map(p => p.text)).toEqual([]);
    expect([own.name, own.cat, own.oneLiner, own.how, own.formula, own.tryThis, own.engine]).toEqual([m.name, m.cat, m.oneLiner, m.how, m.formula, m.tryThis, m.engine ?? "kinematic"]);
    expect(own.programs.map(p => p.code)).toEqual(m.programs.map(p => p.code));
    expect(own.trace?.length ?? 0).toBe(m.trace?.length ?? 0);
    const near = (a: number) => Math.max(-90, Math.min(90, a / 3)), turn = near(m.hand.max > 0 ? m.hand.max : m.hand.min); // a quarter turn says as much as twenty
    expect(poses(m.id, m.hand.port, turn)).not.toEqual(poses(m.id, m.hand.port, 0)); // it does move
    for (const angle of [turn, near(m.hand.min) / 2]) expect(poses(plan.id, own.hand.port, angle)).toEqual(poses(m.id, m.hand.port, angle));
    const model = modelOf(plan.id)!, w = new World(model.project, model.step, { solid: true });
    const shown = own.readouts(w, model);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.length).toBeLessThanOrEqual(4);
    expect(shown.every(r => r.k && !r.v.includes("NaN"))).toBe(true);
  });
  test("a new one can be empty, or start from a motor on a frame", () => {
    const a = emptyMechanism("A", CATS[0]), b = emptyMechanism("B", CATS[1], motorOnFrame());
    expect(readPlans(writePlans([a, b]))).toEqual([a, b]);
    expect(checkPlan(b)).toEqual([]);
    expect(b.mech!.programs[0].code).toContain("port.A");
  });
});

describe("mechanism files", () => {
  const plan = mechanismToPlan(MECHANISMS[0], "Test");
  const broken = (change: (p: Record<string, any>) => void) => { const p = JSON.parse(JSON.stringify(plan)); change(p); return () => readPlans(JSON.stringify({ format: "robots-hub-plans", version: 1, plans: [p] })); };
  test("say what is wrong, and leave out what isn't needed", () => {
    expect(broken(p => { p.mech.cat = "Magic"; })).toThrow("“Test” has a category that doesn't exist");
    expect(broken(p => { p.mech = 3; })).toThrow("can't be read");
    expect(broken(p => { p.mech.programs = [4]; })).toThrow("Program 1 of “Test” can't be read");
    const [q] = broken(p => { p.mech.programs = [{ id: "a", code: "x" }, { id: "a", code: "y" }, { id: "<b>", code: 5 }]; p.mech.hand = { port: "Z", min: 0, max: 1e9 }; p.mech.how = ["one", 2, ""]; p.parts[0].trace = [[1, 2], [1, 0, 0]]; })();
    expect(new Set(q.mech!.programs.map(p => p.id)).size).toBe(3);
    expect([q.mech!.hand, q.mech!.how, q.parts[0].trace]).toEqual([undefined, ["one"], [[1, 0, 0]]]);
  });
  test("have a name of their own, and a robot stays a robot", () => {
    expect(fileName("Můj jeřáb", true)).toBe("muj-jerab.mechanism.json");
    expect(readPlans(writePlans([projectToPlan(PROJECTS[0], "R")]))[0].mech).toBeUndefined();
  });
  test("carry the programs as edited, and deleting one forgets them", async () => {
    const { readStore, writeStore } = await import("../state");
    store.savePlan(plan);
    const key = `code:${store.mechProgramId(plan.id, "1")}`;
    writeStore(key, "print(1)");
    expect(readPlans(store.exportText([plan]))[0].mech!.programs[0].code).toBe("print(1)");
    const undo = store.deletePlan(plan.id);
    expect(readStore(key, "gone")).toBe("gone");
    undo();
    expect(readStore(key, "gone")).toBe("print(1)");
  });
});
