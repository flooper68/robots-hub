import { beforeAll, expect, test } from "bun:test";
import * as THREE from "three";
import { usePython } from "../sim/python";
import { World } from "../sim/World";
import { runHeadless } from "../verify/run";
import { PROJECTS } from "./all";
import cart from "./cart";
import { mended, tryMistakes } from "./mistakes";

const P = cart.placements, make = () => { const w = new World(cart, cart.steps.length - 2); w.resetToStart(); return w; };
const [red, broken, both] = cart.programs;
const at = (w: World, x: number, y = 0, z = 0) => new THREE.Vector3(x, y, z).applyMatrix4(w.bodyMatrix(w.mech.root));
const yaw = (w: World) => { const e = w.bodyMatrix(w.mech.root).elements; return (Math.atan2(e[2], e[0]) * 180) / Math.PI; };
/** Runs code from the start. Says what `check` misses, or nothing. */
async function drive(code: string, check: (w: World) => string | undefined, look: (w: World) => string = () => "") {
  const w = make(), r = await runHeadless(w, code, () => look(w), 60);
  if (r.error) throw new Error(r.error);
  return r.finished ? check(w) : "It is still running.";
}
async function pair(w: World, degrees: number, steering: number, look: () => void) {
  w.hub.pair(0, "A", "B"); void w.hub.moveForDegrees(0, degrees, steering, 300);
  for (let i = 0; i < (Math.abs(degrees) / 300) * 60 + 60; i++) { w.tick(1 / 60); look(); }
}

beforeAll(async () => {
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
}, 60000);

test("with the fork across, the cart turns round the middle between its front wheels", async () => {
  const w = make(), was = at(w, 6);
  void w.hub.runForDegrees("C", 90, 400); for (let i = 0; i < 60; i++) w.tick(1 / 60);
  await pair(w, 283, 100, () => expect(at(w, 6).distanceTo(was)).toBeLessThan(0.05));
  expect(Math.abs(yaw(w))).toBeGreaterThan(178);
});

test("with the fork straight, the small wheels keep it from turning", async () => {
  const w = make(); await pair(w, 141, 100, () => {});
  expect(Math.abs(yaw(w))).toBeLessThan(10);
});

test("a check says what went wrong, in the order in which a trip goes wrong", () => {
  const w = make(), say = () => red.check!(w);
  const put = (x: number, z: number, right: number) => { const c = w.solver.chassis; c.x = 6 + x / 0.8; c.z = z / 0.8; c.yaw = (-right * Math.PI) / 180; w.tick(1 / 60); };
  expect(say()).toBe("The cart stands 0 cm down the road and hasn't turned. The red door is at 30 cm.");
  put(15, 5, -90); expect(say()).toBe("The cart turned 15 cm down the road, and the red door is at 30 cm.");
  put(30, -10, 90); expect(say()).toBe("The cart backed up to the other side of the road, away from the red door.");
  put(30, 5, -90); expect(say()).toBe("The parcel is 5.0 cm from the middle of the red mat.");
  put(30, 10, -90); expect(say()).toBeUndefined();
});

test("the program that Play runs brings the parcel to the red door", async () => {
  expect(await drive(red.code, red.check!)).toBeUndefined();
}, 60000);

test("Python doesn't give the missing await away, and still tells it in other programs", async () => {
  const said = async (silent: boolean) => (await runHeadless(make(), broken.code, () => "", 60, silent)).printed.join(" ");
  expect(await said(true)).toBe("");
  expect(await said(false)).toContain("never awaited");
  expect(await said(true)).toBe("");
}, 60000);

test("each of the three mistakes keeps the parcel from the blue door, and the mended program brings it there", async () => {
  const run = (code: string) => drive(code, broken.check!), said = await tryMistakes(broken, run);
  expect(said.map(s => s.bad)).toEqual([false, false, false, false]);
  expect(said[1].text).toContain("turned 25 cm down the road");
  expect(said[2].text).toContain("hasn't turned");
  expect(said[3].text).toContain("other side of the road");
  // whoever mends one after the other meets them in this order
  expect(await run(broken.code)).toContain("stands 20 cm");
  expect(await run(mended(broken, k => k < 1))).toContain("stands 40 cm down the road and hasn't turned");
  expect(await run(mended(broken, k => k < 2))).toContain("other side of the road");
}, 60000);

test("on its way to both doors and home the cart touches no house", async () => {
  const houses = P.filter(p => p.part === "block"), corners = [[-13, -3], [-13, 3], [11.5, -7], [11.5, 7]];
  let near = Infinity;
  const look = (w: World) => {
    for (const [x, z] of corners) for (const h of houses) { const c = at(w, x, 0, z); near = Math.min(near, Math.hypot(Math.max(0, Math.abs(c.x - h.pos[0]) - +h.args!.x / 2), Math.max(0, Math.abs(c.z - h.pos[2]) - +h.args!.z / 2))); }
    return "";
  };
  expect(await drive(both.code, both.check!, look)).toBeUndefined();
  expect(near).toBeGreaterThan(1); // 8 mm
}, 60000);

test("a mistake that isn't one is found out", async () => {
  const m = (wrong: string, right: string) => ({ see: "", look: "", why: "", wrong, right }), needs = (word: string) => async (code: string) => (code.includes(word) ? undefined : "no");
  const bad = async (code: string, mistakes: ReturnType<typeof m>[], word: string) => (await tryMistakes({ code, mistakes }, needs(word))).filter(x => x.bad).map(x => x.text);
  expect(await bad("a b", [m("a", "c")], "c b")).toEqual([]);
  expect(await bad("a b", [m("a", "c"), m("b", "d")], "c")).toEqual(["only mistake 2 left: it reaches its goal, so that is no mistake"]);
  expect(await bad("a b", [m("a", "c")], "x")).toEqual(["all mended: no"]);
  expect(await bad("a a", [m("a", "c")], "c")).toEqual([`mistake 1: "a" is in the code 2 times, not once.`]);
  expect(mended({ code: "a", mistakes: [m("a", "$&!")] })).toBe("$&!");
});

test("every program that is broken on purpose has a check, and its mistakes are in the code once", () => {
  for (const p of PROJECTS) for (const pr of p.programs) for (const m of pr.mistakes ?? []) {
    expect(pr.check).toBeDefined();
    expect([p.id, pr.code.split(m.wrong).length]).toEqual([p.id, 2]);
    for (const text of [m.see, m.look, m.why]) expect(text.length).toBeGreaterThan(10);
  }
});
