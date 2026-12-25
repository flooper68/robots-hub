import { beforeAll, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { Notes, rowOf } from "../components/Score";
import { TileButtons } from "../components/TileButtons";
import { hands } from "../film/hands";
import { usePython } from "../sim/python";
import { brickNow } from "../sim/tiles";
import { World } from "../sim/World";
import { runHeadless } from "../verify/run";
import player, { later, once, song } from "./recordplayer";
import treasure from "./treasure";

const make = () => { const w = new World(player, player.steps.length - 1, { atStart: true }); w.resetToStart(); return w; };
const run = (w: World, s: number) => { for (let k = 0; k < Math.round(s * 60); k++) w.frame(1 / 60); };
const NOTES = player.notes!, [C, D, E, F, G, A] = NOTES.map(n => n.tone), RED = 0, YELLOW = 1, BLUE = 4, MAGENTA = 5;
const OUTER = [C, C, G, G, A, A, G, 0, F, F, E, E, D, D, C, 0], INNER = [G, G, F, F, E, E, D, 0];
/** Plays these notes, one every `beat` seconds, 0 for a rest, without a program. */
const play = (w: World, tones: number[], beat = 0.25) => { for (const f of tones) { if (f) void w.hub.beep(f, 100); run(w, beat); } };
/** Turns the record as fast as it can go. */
const turn = (w: World, turns: number) => { void w.hub.runForDegrees("E", 360 * turns, 1000); run(w, 1 + Math.abs(turns)); };
/** What the eye sees with this angle of the arm, `place` places of `places` after the start. */
const seen = (w: World, arm: number, place: number, places: number) => { w.setMotor("D", arm); w.setMotor("E", (place * 360) / places); w.tick(0); return w.hub.colour("B").colour; };
const KNOWN = [9, 7, 6, 4, 3, 1], WHITE = 10;
async function program(code: string, w = make()) { const r = await runHeadless(w, code, () => "", 60, true); if (r.error) throw new Error(r.error); return w; }

beforeAll(async () => {
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
}, 60000);

test("the eye reads every brick of both rings, and white card where none lies", () => {
  const w = make(), lie = player.tiles!.lie, want = (k: number | null) => (k === null ? WHITE : KNOWN[k]), [out, inn] = [player.controls![1].max, player.controls![1].min];
  expect(Array.from({ length: 16 }, (_, k) => seen(w, out, k, 16))).toEqual(lie.slice(0, 16).map(want));
  expect(Array.from({ length: 8 }, (_, k) => seen(w, inn, k, 8))).toEqual(lie.slice(16).map(want));
  // between the rings and past them there is only the card
  expect(seen(w, 0, 1, 16)).toBe(WHITE);
});

test("the arm stops over the middle of the bricks, with room to spare on both sides", () => {
  const w = make(), { min, max } = player.controls![1];
  for (const off of [-3, 0, 3]) { expect([off, seen(w, max + off, 1, 16)]).toEqual([off, KNOWN[RED]]); expect([off, seen(w, min + off, 1, 8)]).toEqual([off, KNOWN[BLUE]]); }
});

test("a brick somebody lays turns with the record, and an empty place shows the card", () => {
  const w = make(), out = player.controls![1].max;
  w.tiles!.lay(2, MAGENTA); w.tiles!.lay(3, null); w.tiles!.next(7);
  expect([2, 3, 7].map(k => seen(w, out, k, 16))).toEqual([KNOWN[MAGENTA], WHITE, KNOWN[RED]]);
  w.tiles!.back(); expect([2, 3, 7].map(k => seen(w, out, k, 16))).toEqual([KNOWN[BLUE], KNOWN[BLUE], WHITE]);
});

test("the round card is a disc for the sensors, not a square", () => {
  const w = make(), corner = 7.5, look = (x: number, z: number) => w.senses.colour(new THREE.Vector3(x, 8, z), new THREE.Vector3(0, -1, 0), new Set()).colour;
  w.tiles!.now.fill(null); w.tick(0);
  expect(look(-corner, 0)).toBe(WHITE); expect(look(-corner * 0.7, corner * 0.7)).toBe(WHITE); expect(look(-corner, corner)).not.toBe(WHITE);
});

test("whether somebody laid a brick since the start, and only then", () => {
  const w = make(); expect(w.tiles!.changed).toBe(false);
  w.tiles!.next(0); expect(w.tiles!.changed).toBe(true); expect(w.tiles!.now[0]).toBe(YELLOW);
  w.resetToStart(); expect(w.tiles!.changed).toBe(false); expect(w.tiles!.now[0]).toBe(YELLOW);
  w.tiles!.back(); expect(w.tiles!.changed).toBe(true); expect(w.tiles!.now).toEqual(player.tiles!.lie);
  // what changes nothing doesn't count: the same brick again, or putting back what lies there
  w.resetToStart(); w.tiles!.back(); w.tiles!.lay(0, RED); expect(w.tiles!.changed).toBe(false);
  // tiles that lie still have a point that stands on them, bricks don't need one
  expect(treasure.tiles!.point).toBeDefined(); expect(player.tiles!.point).toBeUndefined(); expect(w.tiles!.was).toEqual([]);
});

test("the hub remembers every beep, when it began and how far the motors had turned by then", () => {
  const w = make(); void w.hub.beep(440, 200, 50); void w.hub.runForDegrees("E", 90, 500); run(w, 1); void w.hub.runForDegrees("E", -90, 500); run(w, 1); void w.hub.beep(330);
  expect(w.hub.played.map(b => [b.freq, b.ms, b.volume])).toEqual([[440, 200, 50], [330, 500, 100]]);
  expect(w.hub.played[0].t).toBe(0); expect(w.hub.played[1].t).toBeCloseTo(2, 1);
  // there and back is 180 degrees, and no angle at the end
  expect(w.hub.played[0].gone.E).toBe(0); expect(w.hub.played[1].gone.E).toBeCloseTo(180, 0); expect(w.hub.angles().E).toBeCloseTo(0, 1);
  w.resetToStart(); expect(w.hub.played).toEqual([]); expect(w.hub.gone().E).toBe(0);
});

test("the strip puts each note in its row, and other tones where they belong", () => {
  expect(NOTES.map(n => rowOf(NOTES, n.tone))).toEqual([0, 1, 2, 3, 4, 5]);
  expect(rowOf(NOTES, 264)).toBe(0); expect(rowOf(NOTES, 278)).toBeCloseTo(0.5, 1); expect(rowOf(NOTES, 415)).toBeCloseTo(4.5, 1);
  expect(rowOf(NOTES, 200)).toBeCloseTo(-0.3); expect(rowOf(NOTES, 880)).toBeCloseTo(5.3);
});

test("the strip draws a bar for each beep somebody can hear, in its colour", () => {
  const w = make(), drawn = () => renderToStaticMarkup(createElement(Notes, { world: w })), bars = () => drawn().match(/<rect/g)?.length ?? 0;
  expect(bars()).toBe(0);
  play(w, [C, G, 0, A]); void w.hub.beep(0, 100); void w.hub.beep(C, 100, 0); void w.hub.beep(C, 0); run(w, 0.3);
  expect(bars()).toBe(3); expect(drawn()).toContain("Notes played: 3");
  for (const k of [RED, BLUE, MAGENTA]) expect(drawn()).toContain(`fill="${NOTES[k].color}"`);
});

test("the map has a button where each place is, and a clip can lay a brick", () => {
  const w = make(), html = renderToStaticMarkup(createElement(TileButtons, { world: w, tiles: player.tiles! }));
  expect(html).toContain('class="above"'); expect(html.match(/<button/g)).toHaveLength(25);
  const spots = [...html.matchAll(/left:([-\d.e]+)%;top:([-\d.e]+)%/g)].map(m => [+m[1] - 50, +m[2] - 50]);
  expect(spots).toHaveLength(24);
  spots.forEach(([x, y], i) => expect(Math.hypot(x, y)).toBeCloseTo(i < 16 ? 50 : 30, 0));
  expect(html).toContain(player.tiles!.names![0]);
  // rows of tiles still lie in a grid
  const rows = new World(treasure, treasure.steps.length - 1, { atStart: true }), grid = renderToStaticMarkup(createElement(TileButtons, { world: rows, tiles: treasure.tiles! }));
  expect(grid).toContain(`repeat(${treasure.tiles!.across}, auto)`); expect(grid).not.toContain("above"); expect(grid).toContain("Row 1, place 1");
  hands(w, { lay: [0, MAGENTA] }); hands(w, { lay: [1, null] }); expect(w.tiles!.now.slice(0, 2)).toEqual([MAGENTA, null]);
  // what is drawn there: a brick in its colour, or the outline of its place
  const at = player.placements[player.tiles!.at[0]];
  expect(brickNow(at, "#123456").args).toMatchObject({ color: "#123456" }); expect(brickNow(at, "#123456").args).not.toHaveProperty("empty"); expect(brickNow(at).args).toMatchObject({ empty: 1 });
});

test("Play the record: the notes of the bricks, one for each, and the record has to turn", () => {
  const w = make(); turn(w, 1); play(w, OUTER); expect(once(w)).toBeUndefined();
  const still = make(); play(still, OUTER); expect(once(still)).toContain("has made 0.0 turns");
  const none = make(); turn(none, 1); expect(once(none)).toBe("The hub hasn't played a note.");
  const silent = make(); turn(silent, 1); void silent.hub.beep(C, 100, 0); expect(once(silent)).toBe("The hub hasn't played a note.");
  const few = make(); turn(few, 1); play(few, OUTER.slice(0, 3)); expect(once(few)).toBe("The hub has played 3 notes. The bricks make 14.");
  const lone = make(); turn(lone, 1); play(lone, [C]); expect(once(lone)).toContain("played 1 note.");
  const more = make(); turn(more, 1); play(more, [...OUTER, C]); expect(once(more)).toContain("played 15 notes");
  // other notes are fine, as long as each colour keeps its own
  const other = make(); turn(other, 1); play(other, OUTER.map(f => f * 2)); expect(once(other)).toBeUndefined();
  const same = make(); turn(same, 1); play(same, OUTER.map(f => (f === G ? C : f))); expect(once(same)).toBe("Note 3 belongs to a blue brick, and it sounded like a red one.");
  const wrong = make(); turn(wrong, 1); play(wrong, OUTER.map((f, k) => (k === 6 ? 500 : f))); expect(once(wrong)).toBe("Note 7 belongs to a blue brick. It had 500 hertz, and the blue brick before it 392.");
});

test("a rest is as long as a note, and every note as long as the others", () => {
  const noRest = make(); turn(noRest, 1); play(noRest, OUTER.filter(f => f)); expect(once(noRest)).toBe("The rest before note 8 is too short. An empty place lasts as long as a brick.");
  const long = make(); turn(long, 1); play(long, OUTER.flatMap(f => (f ? [f] : [0, 0]))); expect(once(long)).toContain("The rest before note 8 is too long");
  const early = make(); turn(early, 1); play(early, OUTER.slice(0, 2)); void early.hub.beep(G, 50); run(early, 0.1); play(early, OUTER.slice(3)); expect(once(early)).toBe("Note 4 came too early. Every brick lasts equally long.");
  const late = make(); turn(late, 1); play(late, OUTER.slice(0, 3)); run(late, 0.15); play(late, OUTER.slice(3)); expect(once(late)).toContain("Note 4 came too late");
  // rests that are half as long again, or half as long, and notes that sound on through them
  const pause = (share: number) => { const w = make(); turn(w, 1); for (const f of OUTER) { if (f) void w.hub.beep(f, 100); run(w, f ? 0.4 : 0.4 * share); } return once(w); };
  expect(pause(1)).toBeUndefined(); expect(pause(1.5)).toContain("The rest before note 8 is too long"); expect(pause(0.5)).toContain("The rest before note 8 is too short");
  const on = make(); turn(on, 1); for (const f of OUTER) { if (f) void on.hub.beep(f, 700); run(on, 0.35); } expect(once(on)).toBe("Note 7 goes on through the empty place after it. There should be a rest.");
  // a wait ends a little late, and a brick with two of them lasts longer than an empty place with one
  const bare = make(); bare.tiles!.now.fill(null); for (const k of [0, 1, 8, 9, 10]) bare.tiles!.now[k] = RED;
  turn(bare, 1); for (const k of bare.tiles!.now.slice(0, 16)) { if (k !== null) void bare.hub.beep(C, 100); run(bare, k !== null ? 17 / 60 : 16 / 60); } expect(once(bare)).toBeUndefined();
  const abit = make(); turn(abit, 1); for (const f of OUTER) { if (f) void abit.hub.beep(f, 500); run(abit, 0.35); } expect(once(abit)).toBeUndefined();
  const none = make(); turn(none, 1); for (const f of OUTER) { if (f) void none.hub.beep(f, 0); run(none, 0.35); } expect(once(none)).toBe("The hub hasn't played a note.");
  // the reason is the rest, also when most of the notes have one before them
  const sparse = make(); for (let k = 0; k < 16; k++) sparse.tiles!.now[k] = k === 0 || k % 2 ? RED : null; turn(sparse, 1); play(sparse, Array(9).fill(C)); expect(once(sparse)).toBe("The rest before note 3 is too short. An empty place lasts as long as a brick.");
  const chord = make(); turn(chord, 1); play(chord, OUTER.filter(f => f), 0); expect(once(chord)).toContain("start all at once");
});

test("the verdict goes by the bricks that lie there now, and says when somebody changed them on the way", () => {
  const w = make(); w.tiles!.lay(0, BLUE); w.tiles!.lay(7, MAGENTA); w.resetToStart(); turn(w, 1); play(w, [G, C, G, G, A, A, G, A, ...OUTER.slice(8)]); expect(once(w)).toBeUndefined();
  const swapped = make(); turn(swapped, 1); play(swapped, OUTER); swapped.tiles!.lay(0, BLUE); expect(once(swapped)).toContain("Somebody changed the bricks");
  // a change that the tune still fits is no harm
  const fits = make(); turn(fits, 1); fits.tiles!.lay(7, RED); play(fits, OUTER.map((f, k) => (k === 7 ? C : f))); expect(once(fits)).toBeUndefined();
  const bare = make(); bare.tiles!.now.fill(null); turn(bare, 1); expect(once(bare)).toContain("No brick lies there");
});

test("Learn it by heart: no note before the record has turned once", () => {
  const w = make(); turn(w, 1); play(w, OUTER); expect(later(w)).toBeUndefined();
  // it may wind back first
  const back = make(); turn(back, 1); turn(back, -1); play(back, OUTER); expect(later(back)).toBeUndefined();
  const early = make(); turn(early, 0.5); play(early, OUTER); turn(early, 0.5); expect(later(early)).toBe("The hub played a note after 0.5 turns of the record. First it should read the whole ring.");
  const wrong = make(); turn(wrong, 1); play(wrong, INNER); expect(later(wrong)).toContain("The bricks make 14");
});

test("The whole song: outer, inner, inner, outer, each at its own speed", () => {
  const w = make(); turn(w, 2); play(w, OUTER); run(w, 1); play(w, INNER, 0.4); play(w, INNER, 0.4); run(w, 0.5); play(w, OUTER); expect(song(w)).toBeUndefined();
  const inner = make(); turn(inner, 2); play(inner, [...OUTER, ...INNER, ...OUTER]); expect(song(inner)).toBe("The hub has played 35 notes. The bricks make 42.");
  const order = make(); turn(order, 2); play(order, [...INNER, ...OUTER, ...OUTER, ...INNER]); expect(song(order)).toContain("belongs to a");
  const half = make(); turn(half, 1); play(half, [...OUTER, ...INNER, ...INNER, ...OUTER]); expect(song(half)).toBeUndefined(); // the eye can look at both rings in one turn
  const still = make(); turn(still, 0.5); play(still, [...OUTER, ...INNER, ...INNER, ...OUTER]); expect(song(still)).toBe("The record has made 0.5 turns. The eye needs one to see a whole ring.");
});

test("the programs reach their goals, also with other bricks", async () => {
  for (const [k, p] of player.programs.slice(0, 3).entries()) {
    const w = make(); w.tiles!.lay(5, null); w.tiles!.lay(15, YELLOW); w.tiles!.lay(18, RED); w.resetToStart(); await program(p.code, w);
    expect([k, p.check!(w)]).toEqual([k, undefined]);
  }
}, 90000);

test("the programs also reach their goals at another speed", async () => {
  for (const [k, beat] of [[0, 250], [0, 700], [1, 150], [2, 300]]) { const p = player.programs[k], w = await program(p.code.replace(/BEAT = \d+/, `BEAT = ${beat}`)); expect([k, beat, p.check!(w)]).toEqual([k, beat, undefined]); }
}, 90000);

test("a program without a rest, and one that plays while it reads, don't reach them", async () => {
  const [first, second] = player.programs;
  const hurried = await program(first.code.replace("        await runloop.sleep_ms(BEAT)", "        if note:\n            await runloop.sleep_ms(BEAT)")); expect(first.check!(hurried)).toBeDefined();
  expect(second.check!(await program(first.code))).toContain("after 0.0 turns");
}, 90000);
