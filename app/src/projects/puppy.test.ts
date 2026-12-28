import { beforeAll, expect, test } from "bun:test";
import type { Model } from "../library/build";
import { usePython } from "../sim/python";
import { World } from "../sim/World";
import { runHeadless } from "../verify/run";
import robot, { WAG } from "./puppy";

const P = robot.placements, model = { tags: {} } as unknown as Model, GREEN = 0, BLUE = 1, RED = 2;
beforeAll(async () => {
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
});
const make = () => new World(robot, robot.steps.length - 1, { atStart: true });
/** Which way a part points as seen from above, in degrees, and where it is, in mm. */
const pose = (w: World, i?: number) => { const e = w.bodyMatrix(i === undefined ? w.mech.root : w.mech.bodyOf.get(`${i}:main`)!).elements; return { x: e[12] * 8, z: e[14] * 8, turned: (Math.atan2(-e[2], e[0]) * 180) / Math.PI }; };
/** `hand`: cards held up by hand, each from one second to another. Otherwise the visitors come. */
const run = async (k: number, { swaps = [], hz = 30, hand }: { swaps?: [string, string][]; hz?: number; hand?: [number, number, number][] } = {}) => {
  const w = make(), frame = w.frame.bind(w);
  w.frame = (dt: number) => { if (hand) { const now = hand.find(([from, to]) => w.hub.time >= from && w.hub.time < to)?.[2] ?? null; w.hold(now); } frame(dt === 0 ? 0 : 1 / hz); };
  let code = robot.programs[k].code;
  for (const [a, b] of swaps) { expect(code).toContain(a); code = code.replace(a, b); }
  const r = await runHeadless(w, code, () => "", 60); expect(r.error).toBeUndefined();
  return { w, finished: r.finished, says: robot.programs[k].check!(w, model) };
};

test("the tail turns as far as the motor, and both ears further", () => {
  const w = make(), tail = P.findIndex(p => p.part === "bent"), ears = P.flatMap((p, i) => (p.part === "lbeam" && p.args?.b === 5 && p.pos[1] > 8 ? [i] : [])); expect(ears).toHaveLength(2);
  for (const deg of [WAG, -WAG]) {
    w.setMotor("C", deg); w.tick(0);
    expect(Math.abs(pose(w, tail).turned)).toBeCloseTo(WAG, 1);
    for (const i of ears) { expect(Math.abs(pose(w, i).turned)).toBeGreaterThan(28); expect(Math.sign(pose(w, i).turned)).toBe(Math.sign(pose(w, tail).turned)); }
  }
});

test("a card stays in front of the nose when the puppy rolls away and turns", () => {
  const w = make(); w.hold(BLUE); expect(w.hub.colour("D").colour).toBe(3);
  void w.hub.runForDegrees("A", 400, 400); for (let f = 0; f < 120; f++) w.tick(1 / 60);
  expect(Math.abs(pose(w).turned)).toBeGreaterThan(40); expect(w.hub.colour("D").colour).toBe(3);
  w.hold(null); expect(w.hub.colour("D").colour).toBe(-1);
});

test("the world writes down each card once, when the program sees it, and forgets them at a new start", () => {
  const w = make(), look = () => { w.hub.colour("D"); w.tick(0.1); };
  w.hold(RED); w.tick(0.1); w.hold(null); look(); expect(w.cardsSeen).toEqual([]); // nobody looked
  w.hold(GREEN); look(); look(); w.hold(null); look(); w.hold(GREEN); look(); w.hold(RED); look();
  expect(w.cardsSeen.map(c => c.no)).toEqual([GREEN, GREEN, RED]); expect(w.cardsSeen[1].t).toBeGreaterThan(w.cardsSeen[0].t);
  w.resetToStart(); expect(w.cardsSeen).toEqual([]); w.hold(RED); look(); expect(w.cardsSeen.map(c => c.no)).toEqual([RED]); // also when it is the one that was there before
});

test("wagging: five times to both sides, and not further than the links allow", async () => {
  expect((await run(0)).says).toBeUndefined();
  expect((await run(0, { swaps: [["range(5)", "range(4)"]] })).says).toContain("8 times");
  expect((await run(0, { swaps: [["port.C, 20", "port.C, 40"]] })).says).toContain("went further than 20°");
}, 60000);

test("a trick for every colour, at few and many pictures a second", async () => {
  for (const hz of [15, 144]) { const { w, says } = await run(1, { hz }); expect(says).toBeUndefined(); expect(Math.abs(pose(w).turned)).toBeLessThan(3); }
}, 60000);
test("cards held up by hand count in any order, and a wrong trick doesn't", async () => {
  expect((await run(1, { hand: [[0.5, 1, RED], [3, 3.5, RED], [6, 6.5, GREEN]] })).says).toBeUndefined();
  expect((await run(1, { swaps: [["color.GREEN: wag, color.BLUE: turn_round", "color.GREEN: turn_round, color.BLUE: wag"]] })).says).toBe("Card 1 was green. The puppy should wag, and it turned round.");
  expect((await run(1, { swaps: [["        await trick()\n", ""]] })).says).toBe("Card 1 was green. The puppy should wag, and it did no whole trick.");
  expect((await run(1, { swaps: [["range(3):\n        await runloop.until", "range(2):\n        await runloop.until"]] })).says).toBe("The puppy has seen 2 cards. It takes 3.");
}, 60000);

test("one card can follow the other without a gap, and the same one can come back at once", async () => {
  const touching: [number, number, number][] = [[0.5, 3, GREEN], [3, 6, BLUE], [6, 9, RED]];
  for (const k of [1, 3]) for (const more of [[], [[9, 12, GREEN]]] as [number, number, number][][]) expect((await run(k, { hand: [...touching, ...more] })).says).toBeUndefined(); // a fourth card comes too late to matter
  const { w, says } = await run(1, { hand: [[0.5, 3, GREEN], [3.1, 6, GREEN], [6.1, 9, GREEN]] }); expect(says).toBeUndefined(); expect(w.cardsSeen).toHaveLength(3);
}, 60000);
test("turning round twice is not once", async () => {
  expect((await run(1, { swaps: [["PAIR_1, 969", "PAIR_1, 1938"]], hand: [[0.5, 1, BLUE], [6, 6.5, GREEN], [9, 9.5, RED]] })).says).toBe("Card 1 was blue. The puppy should turn round once, and it turned further.");
}, 60000);

test("a walk with a wagging tail that ends at the red card", async () => {
  for (const hz of [15, 144]) expect((await run(2, { hz })).says).toBeUndefined();
  for (const v of ["50", "100"]) expect((await run(2, { hz: 144, swaps: [["20, 200", `20, ${v}`], ["-20, 200", `-20, ${v}`]] })).says).toBeUndefined(); // a slow tail wags too
  expect((await run(2, { swaps: [["runloop.run(walk(), wag())", "runloop.run(walk())"]] })).says).toBe("The tail stood still while the puppy walked.");
}, 60000);
test("a walk that ends at the wrong card, too early or too late", async () => {
  expect((await run(2, { swaps: [["== color.RED", "== color.BLUE"]] })).says).toBe("It hasn't seen the red card yet.");
  expect((await run(2, { hand: [[0.5, 2, RED]] })).says).toContain("Hold it up later");
  expect((await run(2, { swaps: [["until(red_card)\n", "until(red_card)\n    await runloop.sleep_ms(1000)\n"]] })).says).toContain("further after the red card");
  expect((await run(2, { swaps: [["until(red_card)\n", "until(red_card)\n    await motor_pair.move_for_degrees(motor_pair.PAIR_1, -400, 0)\n"]] })).says).toContain("back after the red card");
}, 60000);

test("it remembers the cards and does the tricks afterwards, the same one twice too", async () => {
  expect((await run(3, { hz: 15 })).says).toBeUndefined();
  expect((await run(3, { hand: [[0.5, 1, GREEN], [2, 2.5, GREEN], [3, 3.5, RED]] })).says).toBeUndefined();
}, 60000);
test("remembering in the wrong order, or acting at once, doesn't count", async () => {
  expect((await run(3, { swaps: [["for trick in to_do", "for trick in reversed(to_do)"]] })).says).toBe("Card 1 was green. The puppy should wag, and it rolled back.");
  const { w } = await run(1); expect(robot.programs[3].check!(w, model)).toBe("It did a trick before it had seen all the cards.");
}, 60000);
