import { beforeEach, describe, expect, test } from "bun:test";
import * as THREE from "three";
import { assemble } from "../kinematics/assemble";
import { SPECS } from "../parts/specs";
import { PROJECTS } from "../projects";
import type { Placement } from "../projects/types";
import { checkPlan } from "./checks";
import { fileName, PlanFileError, readPlans, writePlans } from "./file";
import { PALETTE_PARTS, inSets, readPart } from "./parts";
import { boundsOf, emptyPlan, planToProject, projectToPlan, raise, settle, type Plan, type PlanPart } from "./plan";
import { fitAt, nearestSpot, onTable, spotsFor, worldConns } from "./snap";

// a stand-in for the browser's storage
class Memory { m = new Map<string, string>(); full = false; get length() { return this.m.size; } key(i: number) { return [...this.m.keys()][i] ?? null; } getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { if (this.full) throw new Error("QuotaExceededError"); this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } }
const memory = new Memory();
Object.defineProperty(globalThis, "localStorage", { value: memory, configurable: true });
const store = await import("./store");

const copy = (id: string) => { const p = PROJECTS.find(x => x.id === id)!; return projectToPlan(p, p.name); };
const I = new THREE.Quaternion(), down = new THREE.Vector3(0, -0.6, -0.8);
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mech = (parts: PlanPart[]) => assemble(parts as Placement[], p => SPECS[p.part]?.(p.args ?? {}), () => true);

describe("robots as plans", () => {
  for (const robot of PROJECTS) test(`${robot.id}: a copy is the same machine and has no problems`, () => {
    const plan = copy(robot.id), back = planToProject(plan);
    // what sits loose on purpose is a note, and nothing else is wrong
    expect(checkPlan(plan).map(p => [p.level, p.id.split(":")[0]])).toEqual((robot.loose ?? []).map(() => ["note", "sits"]));
    const own = robot.placements.filter(p => !p.prop && !robot.steps[p.step].program);
    const spec = (p: Placement) => SPECS[p.part]?.(p.args ?? {});
    const a = assemble(own, spec, () => true), b = assemble(back.placements, spec, () => true);
    expect([b.bodies.length, b.joints.length, b.couplings.length]).toEqual([a.bodies.length, a.joints.length, a.couplings.length]);
    expect(back.placements.map(p => p.pos)).toEqual(own.map(p => p.pos)); // it already stands on the table
    expect(back.steps.length).toBe(robot.steps.length);
    expect(back.controls.length).toBe(own.filter(p => p.part.startsWith("motor")).length);
  });
  test("a copied figure that sits loose stays marked, and other loose parts are still a problem", () => {
    const plan = copy("bull"), [note] = checkPlan(plan), rider = plan.parts.findIndex(p => p.loose);
    expect(note.parts).toContain(rider); expect(note.parts.length).toBe(11);
    expect(note.text).toContain("sit loose on the rest. Here they stay where they are");
    const mech = { ...plan, mech: { cat: "Levers", how: [], formula: "", tryThis: "", dynamic: true, programs: [] } } as unknown as typeof plan;
    expect(checkPlan(mech).find(p => p.id.startsWith("sits"))!.text).toEndWith("sit loose on the rest."); // that one does have gravity
    const without = { ...plan, parts: plan.parts.map(({ loose: _, ...p }) => p) };
    expect(checkPlan(without).map(p => [p.level, p.parts])).toEqual([["problem", note.parts]]);
    const far = { part: "beam", args: { n: 5 }, pos: [30, 1, 0] as [number, number, number], step: 0 };
    expect(checkPlan({ ...plan, parts: [...plan.parts, far] }).filter(p => p.level === "problem").map(p => p.parts)).toEqual([[plan.parts.length]]);
  });
  test("an empty plan has a tray, one step and a program", () => {
    const p = planToProject(emptyPlan("Nothing"));
    expect(p.steps.length).toBe(3);
    expect(p.programs.length).toBe(1);
  });
});

describe("files", () => {
  test("a plan survives being written and read", () => {
    const plans = PROJECTS.map(p => copy(p.id));
    expect(readPlans(writePlans(plans))).toEqual(plans);
  });
  const broken = (change: (p: Record<string, any>) => void) => { const p = JSON.parse(JSON.stringify(copy("windmill"))); change(p); return () => readPlans(JSON.stringify({ format: "robots-hub-plans", version: 1, plans: [p] })); };
  test("bad files say what is wrong", () => {
    expect(() => readPlans("hello")).toThrow("isn't a plan file");
    expect(() => readPlans("{}")).toThrow("isn't a plan file");
    expect(() => readPlans('{"format":"robots-hub-plans","version":9,"plans":[{}]}')).toThrow("newer version");
    expect(() => readPlans('{"format":"robots-hub-plans","version":1,"plans":[]}')).toThrow("no plans");
    expect(broken(p => { p.parts[2].part = "laser"; })).toThrow("Part 3 of “Windmill” can't be used: “laser” isn't a part");
    expect(broken(p => { p.parts[0].part = "constructor"; })).toThrow("isn't a part");
    expect(broken(p => { p.parts[3].args = { n: 6 }; })).toThrow("“beam” has a n that doesn't exist (6)");
    expect(broken(p => { p.parts[0].pos = [0, null, 0]; })).toThrow("no usable position");
    expect(broken(p => { p.parts[0].step = 99; })).toThrow("step that isn't there");
    expect(broken(p => { p.steps = []; })).toThrow("no steps");
    expect(broken(p => { p.parts[0].part = "laser"; })).toThrow(PlanFileError);
  });
  test("text from a file never becomes markup", () => {
    const [p] = broken(q => { q.steps[0].tip = "<img src=x onerror=alert(1)>"; q.steps[0].extra = "x"; })();
    expect(planToProject(p).steps[1].tip).toBe("&lt;img src=x onerror=alert(1)&gt;");
    expect("extra" in p.steps[0]).toBe(false);
  });
  test("file names", () => {
    expect(fileName("Tomášův jeřáb 2")).toBe("tomasuv-jerab-2.robot-plan.json");
    expect(fileName("…")).toBe("plan.robot-plan.json");
  });
});

describe("parts", () => {
  test("everything on offer can be saved, snaps, and is in the sets", () => {
    for (const p of PALETTE_PARTS) {
      expect(readPart(p.part, p.args)).toEqual(p);
      expect(SPECS[p.part]?.(p.args ?? {}).connectors.length).toBeGreaterThan(0);
      expect([p.part, inSets(p)]).toEqual([p.part, expect.any(Number)]);
    }
  });
  test("a long axle can be a rail, and other axles have the lengths of the sets", () => {
    expect(readPart("axle", { length: 32, rail: 1 })).toEqual({ part: "axle", args: { length: 32, rail: 1 } });
    for (const bad of [{ length: 32, rail: 2 }, { length: 32, rail: "yes" }, { length: 10 }, { length: 31, rail: 1 }]) expect(readPart("axle", bad)).toBeString();
  });
  test("a cable keeps the stretch that winds round, and a wrong one is refused", () => {
    const pts = "[[0,0,0],[1,1,1],[4,0,0]]", read = (gives: unknown) => readPart("cable", { pts, gives });
    expect(read("[0.2,0.6]")).toEqual({ part: "cable", args: { pts, gives: "[0.2,0.6]" } });
    for (const bad of ["[0.6,0.2]", "[0.4,0.4]", "[0.2]", "[0,0.5,1]", "[-0.1,0.5]", "[0.5,1.1]", "[null,1]", "nonsense", [0.2, 0.6]]) expect(read(bad)).toBeString();
    expect(readPart("cable", { pts: "[[1,1,1],[1,1,1]]" })).toBeString(); // a cable without a length can't be drawn
  });
});

describe("snapping", () => {
  const hub: PlanPart = { part: "hub", pos: [0, 2, 0], step: 0 };
  const put = (held: { part: string; args?: any }, parts: PlanPart[], hit: THREE.Vector3): PlanPart => {
    const spot = nearestSpot(spotsFor(held, parts), hit, down);
    expect(spot).not.toBeNull();
    const f = fitAt(held, spot!, parts, worldConns(parts), I)!;
    expect(f.clash).toBeNull();
    return { ...held, pos: f.pos, rot: f.rot, step: 0 };
  };
  test("the windmill's first steps, by pointing", () => {
    const parts = [hub];
    parts.push(put({ part: "pin" }, parts, v(4, 0.5, 3.5)), put({ part: "pin" }, parts, v(4, 1.5, 3.5)));
    expect(parts.slice(1).map(p => p.pos)).toEqual([[4, 0.5, 3.5], [4, 1.5, 3.5]]);
    const beam = put({ part: "beam", args: { n: 15 } }, parts, v(4, 0.5, 4.5));
    parts.push(beam);
    // it takes both pins, so it stands up and can't turn
    const m = mech(parts);
    expect(beam.pos[2]).toBe(4);
    expect([m.bodies.length, m.floating.length, m.faults.length]).toEqual([1, 0, 0]);
    expect(checkPlan({ ...emptyPlan("x"), parts })).toEqual([]);
  });
  test("pins on both sides of a beam stay on the grid", () => {
    const beam: PlanPart = { part: "beam", args: { n: 5 }, pos: [0, 0.5, 0], step: 0 };
    const conns = worldConns([beam]);
    const z = spotsFor({ part: "pin" }, [beam], conns).map(s => fitAt({ part: "pin" }, s, [beam], conns, new THREE.Quaternion())!.pos[2]);
    expect([...new Set(z)].sort()).toEqual([-0.5, 0.5]);
  });
  test("a taken hole and a full pin are not offered", () => {
    const pin: PlanPart = { part: "pin", pos: [4, 0.5, 3.5], step: 0 };
    const at = (parts: PlanPart[]) => spotsFor({ part: "pin" }, parts).filter(s => s.conn.P.distanceTo(v(4, 0.5, 3)) < 0.01).length;
    expect([at([hub]), at([hub, pin])]).toEqual([1, 0]);
    expect(spotsFor({ part: "beam", args: { n: 5 } }, [hub, pin]).length).toBe(1); // only its outer end
    expect(spotsFor({ part: "beam", args: { n: 5 } }, [hub]).length).toBe(0);
  });
  test("round pins don't go in cross holes, axles go in both", () => {
    const gear: PlanPart = { part: "gear", args: { teeth: 36 }, pos: [0, 3, 0], step: 0 };
    expect(spotsFor({ part: "pin" }, [gear]).length).toBe(0);
    expect(spotsFor({ part: "axle", args: { length: 5 } }, [gear]).length).toBe(2);
  });
  test("a part that would run into another is reported", () => {
    const a: PlanPart = { part: "beam", args: { n: 5 }, pos: [0, 0.5, 0], step: 0 };
    expect(checkPlan({ ...emptyPlan("x"), parts: [a, { ...a, pos: [1, 0.5, 0] }] }).map(p => p.id.split(":")[0])).toEqual(["loose", "overlap"]);
  });
  test("parts lie on the table, and nothing goes through it", () => {
    for (const p of PALETTE_PARTS) {
      const f = onTable(p, v(2.3, 0, -1.2), I), low = boundsOf([{ ...p, pos: f.pos, rot: f.rot, step: 0 }]).min.y;
      expect(Math.abs(low)).toBeLessThan(0.5);
      expect(low).toBeGreaterThan(-0.15);
    }
    const wheel: PlanPart = { part: "wheel", args: { d: 56, w: 14 }, pos: [0, 2, 4], step: 0 };
    expect(raise([hub, wheel]).map(p => p.pos[1])).toEqual([3.5, 3.5]);
    expect(settle([{ ...hub, pos: [0, 9.95, 0] }])[0].pos[1]).toBeCloseTo(1.95, 2);
  });
});

test("other problems", () => {
  const parts: PlanPart[] = [{ part: "motorM", args: { port: "A" }, pos: [0, 3, 0], step: 0 }, { part: "motorL", args: { port: "A" }, pos: [30, 3, 0], step: 0 }, { part: "distance", pos: [60, 3, 0], step: 0 }, { part: "pin", pos: [90, 3, 0], step: 0 }];
  expect(checkPlan({ ...emptyPlan("x"), parts }).map(p => p.id.split(":")[0])).toEqual(["empty", "loose", "loose", "hub", "port", "twice"]);
  const many: PlanPart[] = Array.from({ length: 5 }, (_, i) => ({ part: "hub", pos: [i * 20, 2, 0], step: 0 }));
  expect(checkPlan({ ...emptyPlan("x"), parts: many }).filter(p => p.level === "note").map(p => p.text)).toEqual(["Uses 5 × Hub. The two sets have 1."]);
});

describe("storage", () => {
  beforeEach(() => { memory.full = false; for (const p of [...store.allPlans()]) store.deletePlan(p.id); });
  test("saves, renames on import, deletes and puts back", () => {
    const a: Plan = { ...copy("windmill"), name: "Crane" };
    expect(store.savePlan(a)).toBe(true);
    expect(JSON.parse(memory.getItem(`rh:plan:${a.id}`)!).name).toBe("Crane");
    const { plans, saved } = store.addPlans(readPlans(store.exportText([a, a])));
    expect(saved).toBe(true);
    expect(plans.map(p => p.name)).toEqual(["Crane 2", "Crane 3"]);
    expect(new Set(store.allPlans().map(p => p.id)).size).toBe(3);
    const undo = store.deletePlan(a.id);
    expect([store.allPlans().length, memory.getItem(`rh:plan:${a.id}`)]).toEqual([2, null]);
    undo();
    expect(store.planById(a.id)).toEqual(a);
  });
  test("says so when the browser can't save", () => {
    memory.full = true;
    const a = emptyPlan("Big");
    expect(store.savePlan(a)).toBe(false);
    expect(store.planById(a.id)).toBeDefined(); // still there until the tab closes
  });
  test("the edited program goes into the file", async () => {
    const { writeStore } = await import("../state");
    const a = copy("windmill");
    store.savePlan(a);
    writeStore(`code:${a.id}-program`, "print(1)");
    expect(readPlans(store.exportText([a]))[0].code).toBe("print(1)");
  });
});
