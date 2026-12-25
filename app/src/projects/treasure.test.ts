import { beforeAll, expect, test } from "bun:test";
import * as THREE from "three";
import { usePython } from "../sim/python";
import { World } from "../sim/World";
import { runHeadless } from "../verify/run";
import treasure, { found } from "./treasure";

const make = () => { const w = new World(treasure, treasure.steps.length - 1, { atStart: true }); w.resetToStart(); return w; };
const [follow, back, both, own] = treasure.programs, tiles = treasure.tiles!;
const GREEN = 0, BLUE = 1, YELLOW = 2, MAGENTA = 3, RED = 4;
/** The place that has no tile at first. */
const EMPTY = 8;
/** A place on the map: how many rows from the robot's start, and how far to the left (-1) or right (1). */
const at = (row: number, side: -1 | 0 | 1 = 0) => (4 - row) * 3 + side + 1;
/** Lays a kind at a place by pressing its button, as a visitor does. */
const lay = (w: World, place: number, kind: number | null) => { for (let n = 0; w.tiles!.now[place] !== kind; n++) { if (n > tiles.kinds.length) throw new Error("no such kind"); w.tiles!.next(place); } };
const eye = (w: World, place: number) => { const [x, , z] = treasure.placements[tiles.at[place]].pos; return w.senses.colour(new THREE.Vector3(x, 1, z), new THREE.Vector3(0, -1, 0), new Set()).colour; };
async function run(code: string, w = make()) {
  const r = await runHeadless(w, code, () => "", 60);
  if (r.error) throw new Error(r.error);
  return { w, finished: r.finished };
}
/** Between the drive wheels, in places of the maze: which row from the start, and which side. */
const where = (w: World) => { const p = new THREE.Vector3(-4, 0, 0).applyMatrix4(w.bodyMatrix(w.mech.root)); return [Math.round((p.x - 18) / 22) + 1, Math.round(p.z / 22) + 0]; };

beforeAll(async () => {
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
}, 60000);

test("the sensor sees the tile that lies there now, and the bare floor where there is none", () => {
  const w = make();
  expect(tiles.at.map((_, i) => eye(w, i))).toEqual([9, 3, 9, 6, 7, 3, 3, 6, 10, 3, 6, 3]);
  lay(w, 0, MAGENTA); expect(eye(w, 0)).toBe(1);
  lay(w, 0, null); expect(eye(w, 0)).toBe(10);
  lay(w, EMPTY, YELLOW); expect(eye(w, EMPTY)).toBe(7);
});

test("a press lays the next colour, after the last one nothing, and then the first again", () => {
  const { tiles: t } = make(), seen = tiles.kinds.map(() => { t!.next(EMPTY); return t!.now[EMPTY]; });
  expect(seen).toEqual([0, 1, 2, 3, 4]);
  t!.next(EMPTY); expect(t!.now[EMPTY]).toBeNull();
});

test("the tiles stay when a program starts again, until somebody puts them back", () => {
  const w = make(); expect(w.tiles!.moved).toBe(false);
  lay(w, at(1), BLUE); expect(w.tiles!.moved).toBe(true);
  w.resetToStart(); expect(w.tiles!.now[at(1)]).toBe(BLUE);
  w.resetToBuilt(); expect(w.tiles!.now[at(1)]).toBe(BLUE);
  w.tiles!.back(); expect(w.tiles!.now).toEqual(tiles.lie); expect(w.tiles!.moved).toBe(false);
  expect(make().tiles!.now[at(1)]).toBe(GREEN);
});

test("one set of rules one set of rules leads to the treasure on the left, the other to the one on the right", async () => {
  const one = await run(follow.code);
  expect(follow.check!(one.w)).toBeUndefined(); expect(where(one.w)).toEqual([4, -1]);
  const other = await run(follow.code.replace("GREEN: RIGHT", "GREEN: LEFT").replace("BLUE: LEFT", "BLUE: RIGHT"));
  expect(follow.check!(other.w)).toBeUndefined(); expect(where(other.w)).toEqual([4, 1]);
}, 60000);

test("it finds its way back, and only a robot that has been away counts", async () => {
  expect(back.check!(make())).toContain("There and back is more");
  expect(back.check!((await run(back.code)).w)).toBeUndefined();
  const stays = await run(back.code.replace("    await go_home(trip)\n\n", "\n"));
  expect(back.check!(stays.w)).toContain("There and back is more");
}, 60000);

test("it finds both treasures", async () => {
  const { w, finished } = await run(both.code);
  expect(finished).toBe(true); expect(both.check!(w)).toBeUndefined(); expect(where(w)).toEqual([4, 1]);
  expect(both.check!((await run(follow.code)).w)).toContain("To one treasure, back and to the other");
}, 90000);

test("a robot that is lost doesn't celebrate, and comes back all the same", async () => {
  const w = make(); for (const row of [2, 3, 4]) lay(w, at(row), null);
  await run(back.code.replace("GREEN: RIGHT", "GREEN: STRAIGHT").replace("await go_home(trip)", "pass"), w);
  expect(w.hub.matrix).toContain("SAD"); expect(where(w)[1]).toBe(0);
  const h = make(); for (const row of [2, 3, 4]) lay(h, at(row), null);
  await run(back.code.replace("GREEN: RIGHT", "GREEN: STRAIGHT"), h); expect(where(h)).toEqual([0, 0]);
}, 60000);

test("without a tile in reach the robot stops, and a check says what it stands on", async () => {
  const w = make(); expect(found(w)).toBe("The robot doesn't stand on a tile.");
  for (const row of [1, 2, 3, 4]) lay(w, at(row), null);
  const r = await run(follow.code, w);
  expect(r.finished).toBe(true); expect(found(w)).toBe("The robot doesn't stand on a tile.");
  const wrong = make(); lay(wrong, at(1), YELLOW); lay(wrong, at(2), RED);
  await run(follow.code, wrong); expect(found(wrong)).toBeUndefined();
  lay(wrong, at(2), BLUE); expect(found(wrong)).toBe("The robot stands on a blue tile, not on a red one.");
}, 60000);

test("in the sandbox the robot counts the magenta tiles and drives over them", async () => {
  const w = make(); for (const row of [2, 3]) lay(w, at(row), MAGENTA); lay(w, at(1), YELLOW); lay(w, at(4), RED);
  const r = await runHeadless(w, own.code, () => "", 60);
  expect(r.printed.join(" ")).toContain("Gems: 2"); expect(where(w)).toEqual([4, 0]); expect(found(w)).toBeUndefined();
}, 60000);

test("no maze of these tiles keeps the robot driving for ever", () => {
  const turn: Record<number, number> = { [GREEN]: 1, [BLUE]: 3, [YELLOW]: 0, [MAGENTA]: 0 }, step = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  let seed = 7; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 5000; n++) {
    const maze = tiles.lie.map(() => [null, GREEN, BLUE, YELLOW, MAGENTA][Math.floor(random() * 5)]);
    let x = 1, y = 3, dir = 0, count = 0;
    for (; x >= 0 && x < 3 && y >= 0 && y < 4; x += step[dir][0], y += step[dir][1]) { dir = (dir + turn[maze[y * 3 + x] ?? YELLOW]) % 4; if (++count > 48) throw new Error("round and round"); }
  }
});
