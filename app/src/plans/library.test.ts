import { describe, expect, test } from "bun:test";
import { mechanismToPlan } from "../library/copy";
import { MECHANISMS } from "../library/mechanisms";
import { newLibrary, readLibrary, readPlans, writeLibrary } from "./file";
import { findLibrary } from "./libraries";
import { openHash, openLink, pack, readSource, unpack } from "./link";
import { emptyPlan } from "./plan";

const plans = MECHANISMS.slice(0, 3).map(m => mechanismToPlan(m, m.name));
const text = writeLibrary(newLibrary("Three", "Me", "About it"), plans);

describe("a library in a link", () => {
  test("comes out as it went in", async () => {
    const source = readSource(openLink({ packed: await pack(text) }));
    expect("packed" in source && await unpack(source.packed)).toBe(text);
    expect(readLibrary(text)).toMatchObject({ info: { name: "Three", by: "Me", about: "About it" } });
    expect(readLibrary(text).plans).toEqual(plans);
    expect(readPlans(text)).toEqual(plans); // and it is still a file the Import button takes
  });
  test("says when it was cut, and stops before a small one unpacks to a huge one", async () => {
    const z = await pack(text);
    for (const bad of [z.slice(0, z.length / 2), `${z}!`, ""]) expect(unpack(bad)).rejects.toThrow("incomplete");
    const bomb = Buffer.from(Bun.deflateSync(new Uint8Array(50_000_000))).toString("base64url");
    expect(unpack(bomb)).rejects.toThrow("too big");
  });
});

describe("addresses", () => {
  test("GitHub's page about a file means the file", () => {
    const url = (s: string) => { const r = readSource(s); return "url" in r ? r.url : r; };
    expect(url("https://github.com/a/b/blob/main/x/library.json")).toBe("https://raw.githubusercontent.com/a/b/main/x/library.json");
    expect(url(" https://gist.github.com/a/123 ")).toBe("https://gist.githubusercontent.com/a/123/raw");
    expect(url("https://example.com/l.json?x=1")).toBe("https://example.com/l.json?x=1");
    expect(url(openHash({ url: "https://example.com/a b/l.json" }).replace("#/open/", ""))).toBe("https://example.com/a%20b/l.json");
  });
  test("only safe ones are opened", () => {
    for (const bad of ["hello", "javascript:alert(1)", "data:text/html,x", "http://example.com/l.json", "file:///etc/passwd", "https://me:secret@example.com/l.json"]) expect(() => readSource(bad)).toThrow();
  });
});

describe("opening", () => {
  test("its plans can't take the place of yours or of another library's", () => {
    const a = findLibrary(text, { url: "https://a.example/l.json" }), b = findLibrary(text, { url: "https://b.example/l.json" });
    const ids = [...a.plans, ...b.plans, ...plans].map(p => p.id);
    expect(new Set(ids).size).toBe(9);
    expect(findLibrary(text, { url: "https://a.example/l.json" }).plans.map(p => p.id)).toEqual(a.plans.map(p => p.id));
  });
  test("a new version from a link is the same library", () => {
    const { info } = readLibrary(text);
    expect(findLibrary(writeLibrary({ ...info, name: "Renamed" }, plans), { packed: "x" }).key).toBe(findLibrary(text, { packed: "y" }).key);
  });
  test("two plans with one id are both kept, and one with no parts is left out", () => {
    const f = findLibrary(writeLibrary(newLibrary("L"), [plans[0], plans[0], emptyPlan("Nothing")]), null);
    expect(new Set(f.plans.map(p => p.id)).size).toBe(2);
    expect(() => findLibrary(writeLibrary(newLibrary("L"), [emptyPlan("Nothing")]), null)).toThrow("any parts");
  });
});
