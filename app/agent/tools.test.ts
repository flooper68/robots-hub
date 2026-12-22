import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readLibrary } from "../src/plans/file";
import { readSource, unpack } from "../src/plans/link";
import guide from "./guide.md" with { type: "text" };
import { TOOLS } from "./tools";

const dir = mkdtempSync(join(tmpdir(), "robots-hub-")), file = join(dir, "library.json");
afterAll(() => rmSync(dir, { recursive: true }));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const run = async (name: string, a: Record<string, unknown> = {}): Promise<any> => JSON.parse(JSON.stringify(await TOOLS.find(t => t.name === name)!.run(a)));

describe("the agent tool", () => {
  test("the example in the guide works as it is written", async () => {
    const lines = guide.split("## An example")[1].split("```")[1].trim().split("\n");
    const out: Record<string, any> = {}; // eslint-disable-line @typescript-eslint/no-explicit-any
    for (const l of lines) { const i = l.indexOf(" "); out[l.slice(0, i)] = await run(l.slice(0, i), { ...JSON.parse(l.slice(i + 1)), file }); }
    expect(out.motion.angles[0].parts.find((m: { part: number }) => m.part === 7).turned).toBe(30);
    expect(out.check).toEqual({ ready: true, items: [{ name: "Slow wheel", ok: true, problems: [], notes: [] }] });
    const source = readSource(out.link.link);
    expect("packed" in source && readLibrary(await unpack(source.packed)).plans[0].parts).toEqual(readLibrary(readFileSync(file, "utf8")).plans[0].parts);
  });
  test("every example can be added, and has nothing wrong with it", async () => {
    const all = await run("examples"), other = join(dir, "all.json");
    await run("create_library", { file: other, name: "All" });
    for (const [kind, list] of [["mechanism", all.mechanisms], ["robot", all.robots]] as const) for (const { id } of list) {
      const r = await run("add_item", { file: other, name: id, kind, from: id });
      expect([id, r.check.problems]).toEqual([id, []]);
    }
  }, 20_000);
  test("says what is wrong, and leaves the file as it was", async () => {
    const before = readFileSync(file, "utf8"), item = "Slow wheel";
    for (const [name, a, says] of [
      ["place", { item, part: "laser" }, "isn't a part"], ["place", { item, part: "gear", args: { teeth: 13 }, at: [3, 8, 1] }, "teeth"], ["place", { item, part: "gear", args: { teeth: 12 }, at: [90, 8, 1] }, "nearest places"],
      ["place", { item: "Crane", part: "pin" }, "There is no “Crane”"], ["place", { item, part: "pin", sied: [0, 0, 1] }, "no “sied”"], ["place", { item }, "Part is missing"], ["place", { item, part: "beam", args: { n: 5 }, at: [6, 8, 2], to: [9, 12, 2] }, "5 apart"], ["change", { item, remove: [99] }, "no part 99"], ["change", { item, code: "x" }, "programs"], ["change", { item, category: "Magic" }, "Category can be"], ["motion", { item, port: "C" }, "port C"],
      ["add_item", { name: item, kind: "robot" }, "already"], ["add_item", { name: "X", kind: "robot", from: "gear" }, "is a mechanism"],
    ] as const) await expect(run(name, { file, ...a })).rejects.toThrow(says);
    expect(readFileSync(file, "utf8")).toBe(before);
  });
  test("writes only library files", async () => {
    const other = join(dir, "package.json"); writeFileSync(other, '{"name":"mine"}');
    await expect(run("create_library", { file: other, name: "X" })).rejects.toThrow("isn't a plan file");
    await expect(run("create_library", { file: join(dir, "notes.txt"), name: "X" })).rejects.toThrow(".json");
    expect([readFileSync(other, "utf8"), existsSync(join(dir, "notes.txt"))]).toEqual(['{"name":"mine"}', false]);
  });
  test("a program with an empty port or an open bracket is a problem, and so is a slider without a motor", async () => {
    const says = async (a: object) => (await run("change", { file, item: 1, ...a })).check.problems.map((p: { text: string }) => p.text).join(" ");
    const code = (code: string) => ({ programs: [{ title: "P", code }] });
    expect(await says(code("motor.run(port.F, 100)"))).toContain("port F");
    expect(await says(code("x = 1\nmotor.run(port.A, 100"))).toContain("line 2 isn't closed");
    expect(await says(code(`print("it's (fine") # don't (mind\n"""\n("""`))).toBe("");
    expect(await says({ hand: { port: "C", min: 0, max: 90 } })).toContain("port C");
    expect(await says({ hand: { port: "A", min: 0, max: 1080 } })).toBe("");
  });
  test("motion looks at the whole way, and says which way things turn", async () => {
    const turn = async (a: object = {}) => run("motion", { file, item: 1, angles: [1080], ...a });
    const clear = await turn();
    expect([clear.moves.length, clear.runsInto, clear.angles[0].parts.find((p: { part: number }) => p.part === 7).turned]).toEqual([4, [], 360]);
    expect((await turn({ angles: [-90] })).angles[0].parts.map((p: { turned: number }) => p.turned)).toEqual([90, 90, -30, -30]);
    // a crank on the slow axle, and a beam that is in its way only for a part of the turn
    await run("place", { file, item: 1, part: "beam2", at: [6, 8, 2], rot: [0, 0, 0] });
    expect((await turn()).runsInto).toEqual([]);
    await run("place", { file, item: 1, part: "beam", args: { n: 3 }, pos: [5, 9.2, 2] });
    const hit = await turn();
    expect(hit.runsInto).toHaveLength(1);
    expect(hit.runsInto[0]).toMatch(/^8 .* and 9 Beam 3 are in the same place/);
    expect(hit.stops).toContain("doesn't get further");
  });
  test("a bar can be aimed at a second pin", async () => {
    const f = join(dir, "aim.json"), at = { file: f, item: "Aim" };
    await run("create_library", { file: f, name: "Aim" }); await run("add_item", { file: f, name: "Aim", kind: "mechanism", from: "motor" });
    await run("place", { ...at, part: "pin", at: [0, 8, 0.5], side: [0, 0, 1] });
    await run("place", { ...at, part: "beam", args: { n: 7 }, at: [0, 8, 1], to: [3, 12, 1] });
    await run("place", { ...at, part: "pin", at: [3, 12, 1.5], side: [0, 0, 1] });
    expect((await run("place", { ...at, part: "beam", args: { n: 5 }, pos: [3, 12, 2] })).problems).toEqual([]);
  });
});
