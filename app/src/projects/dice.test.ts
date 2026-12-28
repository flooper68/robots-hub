import { beforeAll, expect, test } from "bun:test";
import { Vector3 } from "three";
import { Bars } from "../components/Graph";
import type { Model } from "../library/build";
import { down, sameChances } from "../sim/die";
import { Dynamics, loadRapier, robotOptions } from "../sim/dynamics";
import { runProgram, usePython } from "../sim/python";
import { World } from "../sim/World";
import { runHeadless } from "../verify/run";
import robot from "./dice";

const P = robot.placements, step = robot.steps.findIndex(s => s.program) - 1, model = { tags: {} } as unknown as Model, CUBE = robot.die!.at;
/** What the hub calls the colours of the sides, in their order. */
const HUB = [10, 0, 7, 9, 6, 3], POINTS = [1, 6, 2, 5, 3, 4];
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => {
  R = await loadRapier();
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
});
const make = (seed = 1) => {
  const w = new World(robot, step, { atStart: true }); w.die!.chance = sameChances(seed);
  w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, robotOptions(robot)));
  return w;
};
const wait = (w: World, seconds: number) => { for (let k = 0; k < seconds * 60; k++) w.frame(1 / 60); };
const run = async (k: number, { seed = 1, swaps = [], hz = 30, limit = 60 }: { seed?: number; swaps?: [string, string][]; hz?: number; limit?: number } = {}) => {
  const w = make(seed), frame = w.frame.bind(w); w.frame = (dt: number) => frame(dt === 0 ? 0 : 1 / hz);
  let code = robot.programs[k].code;
  for (const [a, b] of swaps) { expect(code).toContain(a); code = code.replace(a, b); }
  const r = await runHeadless(w, code, () => "", limit); expect(r.error).toBeUndefined();
  return { w, printed: r.printed, finished: r.finished, says: robot.programs[k].check?.(w, model) };
};

test("opposite sides add up to seven", () => { expect(robot.die!.points).toEqual(POINTS); for (const k of [0, 2, 4]) expect(POINTS[k] + POINTS[k + 1]).toBe(7); });

test("the sensor sees the side that lies at the bottom, whichever it is", () => {
  const w = make(), seen = new Set<number>();
  for (let seed = 0; seen.size < 6 && seed < 60; seed++) {
    w.die!.chance = sameChances(seed); w.resetToStart(); wait(w, 0.3);
    expect(w.die!.lies).toBe(true); expect(w.hub.colour("C").colour).toBe(HUB[w.die!.side!]); seen.add(w.die!.side!);
  }
  expect(seen.size).toBe(6); expect(w.die!.landed).toEqual([]);
});

test("the unchanged first program reaches its goal, on slow and fast screens", async () => {
  for (const [seed, hz] of [[1, 15], [2, 30], [3, 60], [4, 144]]) {
    const { w, says, finished } = await run(0, { seed, hz }); expect(says).toBeUndefined(); expect(finished).toBe(true);
    expect(w.die!.landed).toHaveLength(1); expect(w.hub.matrix).toBe(String(POINTS[w.die!.landed[0].side!]));
    expect(Math.abs(w.dyn!.propAt(CUBE).y - P[CUBE].pos[1])).toBeLessThan(0.15); // the top is the bottom now
  }
}, 60000);

test("24 rolls fill the bars, and the bars agree with the cube", async () => {
  const { w, says, finished } = await run(1); expect(says).toBeUndefined(); expect(finished).toBe(true);
  expect(w.die!.landed).toHaveLength(24); expect([...w.hub.bars!.keys()]).toEqual([10, 7, 6, 3, 9, 0]);
  expect(new Set(w.die!.landed.map(l => l.side)).size).toBeGreaterThanOrEqual(5);
}, 60000);

test("the third program stops when it has seen all six", async () => {
  const { w, says, finished, printed } = await run(2, { seed: 2 }); expect(says).toBeUndefined(); expect(finished).toBe(true);
  expect(printed).toHaveLength(6); expect(Number(w.hub.matrix)).toBe(w.die!.landed.length);
}, 60000);

test("the race ends as soon as one colour has enough steps", async () => {
  const { w, printed, finished } = await run(3, { swaps: [["STEPS = 5", "STEPS = 2"]] });
  expect(finished).toBe(true); expect([...w.hub.bars!.values()].filter(v => v === 2)).toHaveLength(1);
  const [winner] = [...w.hub.bars!].find(b => b[1] === 2)!; expect(printed).toEqual([`The winner is number ${POINTS[HUB.indexOf(winner)]}`]);
}, 60000);

test("the messages say what went wrong", async () => {
  expect((await run(0, { swaps: [["540, 500", "0, 500"]] })).says).toBe("The cube hasn't rolled. Does the cage turn?");
  expect((await run(0, { swaps: [["color.WHITE: 1, color.YELLOW: 2, color.GREEN: 3", "color.WHITE: 9, color.YELLOW: 9, color.GREEN: 9"], ["color.BLUE: 4, color.RED: 5, color.BLACK: 6", "color.BLUE: 9, color.RED: 9"]] })).says).toMatch(/is at the bottom and counts \d, but the hub shows [9?]\.$/);
  expect((await run(1, { swaps: [["ROLLS = 24", "ROLLS = 2"]] })).says).toStartWith("The cube came to rest only twice, not 24 times.");
  const early = await run(0, { swaps: [["    await runloop.sleep_ms(400)     # the cube comes to rest\n", ""]] }); expect(early.w.die!.landed).toHaveLength(0); expect(early.says).toStartWith("The cube is still rolling.");
  expect((await run(2, { swaps: [["< 6", "< 2"]] })).says).toEndWith("haven't been at the bottom yet. Roll on.");
  const w = make(), d = w.die!, check = (k: number) => robot.programs[k].check!(w, model), sides = (list: (number | null)[]) => { d.landed = list.map((side, k) => ({ at: k, side })); };
  sides([0]); d.lies = false; expect(check(0)).toStartWith("The cube is still rolling."); d.lies = true; d.side = null; expect(check(0)).toStartWith("The cube leans on an edge");
  sides(Array.from({ length: 24 }, (_, k) => k % 6)); expect(check(1)).toStartWith("There is no bar graph");
  w.hub.showBars(true); for (const c of HUB) w.hub.setBar(c, 4); expect(check(1)).toBeUndefined(); w.hub.setBar(9, 6); expect(check(1)).toBeUndefined(); w.hub.setBar(9, 7); expect(check(1)).toBe("Red was at the bottom 4 times, but its bar says 7.");
  sides([...Array.from({ length: 21 }, (_, k) => k % 6), null, null, null]); expect(check(1)).toBe("The cube got stuck and leaned on an edge 3 times, so the bars show what the sensor happened to see. Run the program again.");
  w.hub.setBar(HUB[0], 12); expect(check(1)).toBe("White was at the bottom 4 times, but its bar says 12."); // three leaning rolls can't explain that
  w.hub.write("7"); sides([0, 1, 2, 3, 4, 0, 1]); expect(check(2)).toBe("Blue hasn't been at the bottom yet. Roll on."); sides([0, 1, 2, 3, 4, null, 1]); expect(check(2)).toBeUndefined(); // the hub may have seen blue as it leaned
  sides([0, 1, 2, 3, 0]); expect(check(2)).toStartWith("Green and Blue haven't"); sides([0, 1, 2]); expect(check(2)).toStartWith("Red, Green and Blue haven't"); sides([0, 1, 2, 3, 4, 5]); expect(check(2)).toBe("The cube rolled 6 times, but the hub shows 7.");
}, 60000);

test("a new start puts the cube back, with another side down", () => {
  const w = make(), was = new Set<number>();
  for (let k = 0; k < 8; k++) { w.resetToStart(); expect(w.dyn!.propAt(CUBE).distanceTo(new Vector3(...P[CUBE].pos))).toBeLessThan(1); was.add(down(w.dyn!.propTurn(CUBE))!); }
  expect(was.has(null as never)).toBe(false); expect(was.size).toBeGreaterThan(3);
});

test("the cube comes with its own building step, before the front of the cage", () => {
  const cube = P[CUBE].step, w = new World(robot, cube); w.setMotor("A", 180); expect(new Vector3(...P[CUBE].pos).applyMatrix4(w.propMatrix(CUBE)!).y).toBeCloseTo(P[CUBE].pos[1], 3); // on its head, the other floor holds it
  const front = P.find((p, i) => p.part === "beam" && p.pos[2] === 3 && i > CUBE)!; expect(P[CUBE].step).toBe(front.step - 1);
});

test("the bar graph from Python", async () => {
  const w = make(), said: string[] = [], go = async (code: string) => (await runProgram(code, w.hub, s => said.push(s))).done;
  await go(`from app import bargraph
import color, runloop
async def main():
    bargraph.change(color.RED, 2)
    bargraph.change(color.RED, 1.5)
    bargraph.set_value(color.BLUE, -4)
    print(await bargraph.get_value(color.RED), await bargraph.get_value(color.BLUE), await bargraph.get_value(color.GREEN))
    try:
        bargraph.change("red", 1)
    except ValueError as e:
        print(e)
runloop.run(main())`);
  expect(said).toEqual(["3.5 -4 0", "Use a colour like color.RED"].map(s => s)); expect(w.hub.bars).toBeNull(); expect(Bars({ world: w })).toBeNull();
  await go("from app import bargraph\nimport app.bargraph\nbargraph.show(True)"); expect([...w.hub.bars!]).toEqual([[9, 3.5], [3, -4]]);
  const drawn = Bars({ world: w })! as { props: Record<string, unknown> }, rects = JSON.stringify(drawn).match(/"type":"rect"[^}]*}/g)!.map(r => ({ y: +/"y":(-?[\d.]+)/.exec(r)![1], height: +/"height":(-?[\d.]+)/.exec(r)![1] }));
  expect(drawn.props["aria-label"]).toBe("Bar graph: red 3.5, blue -4"); expect(rects).toHaveLength(2);
  expect(rects[0].y + rects[0].height).toBeCloseTo(rects[1].y, 6); expect(rects[1].height / rects[0].height).toBeCloseTo(4 / 3.5, 6); // one stands on the line, the other hangs from it
  await go("from app import bargraph\nbargraph.clear_all()"); expect(w.hub.bars!.size).toBe(0);
  await go("from app import bargraph\nbargraph.hide()"); expect(w.hub.bars).toBeNull();
  w.hub.setBar(9, 1); w.hub.showBars(true); w.hub.reset(); expect(w.hub.bars).toBeNull(); w.hub.showBars(true); expect(w.hub.bars!.size).toBe(0);
});
