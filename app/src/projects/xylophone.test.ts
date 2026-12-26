import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Notes } from "../components/Score";
import { World } from "../sim/World";
import xylophone, { CAROL, carol, madeUp, scale } from "./xylophone";

const make = () => new World(xylophone, xylophone.steps.length - 1, { atStart: true });
const run = (w: World, seconds: number, dt = 1 / 60) => { for (let i = 0; i < Math.round(seconds / dt); i++) w.frame(dt); };
const fast = { acc: 10000, dec: 10000 };
const go = (w: World, port: "A" | "C", to: number, dt?: number) => { void w.hub.runForDegrees(port, to - (w.hub.angles()[port] ?? 0), 1000, fast); run(w, 0.15, dt); };
const BARS = "CDEFGABc", TONES = [262, 294, 330, 349, 392, 440, 494, 523];
type Beep = number | null;
/** Strikes a bar, and beeps. The hammer has to be up before. */
const strike = (w: World, bar: number, beep: Beep = TONES[bar], dt?: number) => { go(w, "A", 35 - 10 * bar, dt); go(w, "C", 0, dt); if (beep) w.hub.beep(beep, 100); go(w, "C", 12, dt); };
const play = (names: string, tones: Beep[] = TONES) => { const w = make(); go(w, "C", 12); for (const n of names) { const bar = BARS.indexOf(n); strike(w, bar, tones[bar]); } return w; };
const struck = (w: World) => w.drums!.knocks.map(k => BARS[k.drum]).join("");
/** A tune as in the program, one count 0.4 s. `late` moves one note by some counts. */
const timed = (tune: string, late: Record<number, number> = {}) => {
  const w = make(); go(w, "C", 12);
  let due = 0.6;
  tune.split(" ").forEach((note, i) => {
    const bar = BARS.indexOf(note[0]); go(w, "A", 35 - 10 * bar);
    run(w, due + (late[i] ?? 0) * 0.4 - w.hub.time);
    go(w, "C", 0); w.hub.beep(TONES[bar], 100); void w.hub.runForDegrees("C", 12, 1000, fast);
    due += +note.slice(1) * 0.4;
  });
  return w;
};

test("one hammer strikes eight bars, 10 degrees apart, on slow and fast screens", () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
    const w = make(); go(w, "C", 12, dt);
    for (let bar = 0; bar < 8; bar++) strike(w, bar, null, dt);
    for (let bar = 7; bar >= 0; bar--) strike(w, bar, null, dt);
    expect(struck(w)).toBe("CDEFGABccBAGFEDC");
  }
});

test("a strike that is off by 2 degrees still meets its bar, and one between two bars meets none", () => {
  const w = make(); go(w, "C", 12);
  for (let bar = 0; bar < 8; bar++) for (const off of [-2, 2]) { go(w, "A", 35 - 10 * bar + off); go(w, "C", 0); go(w, "C", 12); }
  expect(struck(w)).toBe("CCDDEEFFGGAABBcc");
  const between = make(); go(between, "C", 12);
  for (let bar = 0; bar < 7; bar++) { go(between, "A", 30 - 10 * bar); go(between, "C", 0); go(between, "C", 12); }
  expect(struck(between)).toBe("");
});

test("lifted by 2 degrees the hammer can strike again, by 1 it can't", () => {
  const strikes = (up: number) => { const w = make(); go(w, "A", 35); for (let k = 0; k < 3; k++) { go(w, "C", up); go(w, "C", 0); } return w.drums!.knocks.length; };
  expect([strikes(1), strikes(2), strikes(12)]).toEqual([0, 3, 3]);
});

test("turning the hammer over the bars strikes none, lifted, down or just above them", () => {
  const w = make(); go(w, "C", 12); go(w, "A", 35); go(w, "A", -35);
  expect(struck(w)).toBe("");
  const down = make(); go(down, "C", 12); go(down, "A", 45); go(down, "C", 0);
  void down.hub.runForDegrees("A", -90, 200, fast); run(down, 1);
  expect(struck(down)).toBe("");
  const close = make(); go(close, "C", 12);
  for (let bar = 0; bar < 8; bar++) { go(close, "A", 35 - 10 * bar); go(close, "C", 1); go(close, "C", 12); }
  expect(struck(close)).toBe("");
});

test("one strip shows both: a dot for each strike and a bar for each beep, in the same row", () => {
  const w = play("CGc"), svg = renderToStaticMarkup(createElement(Notes, { world: w }));
  const dots = [...svg.matchAll(/<circle [^>]*cy="([\d.]+)"/g)].map(m => +m[1]), beeps = [...svg.matchAll(/<rect [^>]*y="([\d.]+)"/g)].map(m => +m[1] + 4.5);
  expect(dots).toHaveLength(3);
  expect(beeps).toEqual(dots);
  expect(dots[0]).toBeGreaterThan(dots[1]); // low notes are at the bottom
  expect(dots[1]).toBeGreaterThan(dots[2]);
  expect(svg).toContain("Strikes: 3. Notes played: 3");
  run(w, 7); // the strip stands still when the program has ended
  expect(renderToStaticMarkup(createElement(Notes, { world: w }))).toBe(svg);
});

test("the scale: all eight bars, each with its note", () => {
  expect(scale(play(BARS))).toBeUndefined();
  expect(scale(play(BARS, TONES.map(t => t * 2)))).toBeUndefined(); // an octave higher is a scale too
  expect(scale(make())).toBe("The hammer hasn't struck a bar.");
  expect(scale(play("CDEFGAB"))).toBe("The hammer struck 7 times. The tune has 8 notes.");
  expect(scale(play("CDEFGABcC"))).toBe("The hammer struck 9 times. The tune has 8 notes.");
  expect(scale(play("CDEFAGBc"))).toBe("Strike 5 was on bar A. It should be G.");
  expect(scale(play(BARS, TONES.map(() => null)))).toBe("The hammer struck a bar 8 times, and the hub beeped 0 times.");
  expect(scale(play(BARS, [...TONES].reverse()))).toBe("Bar D is further right than bar C, but it doesn't sound higher.");
  expect(scale(play(BARS, TONES.map(() => 440)))).toBe("Bar D is further right than bar C, but it doesn't sound higher.");
});

test("a beep belongs to its strike", () => {
  const late = make(); go(late, "C", 12);
  for (let bar = 0; bar < 8; bar++) { strike(late, bar, null); run(late, 0.2); late.hub.beep(TONES[bar], 100); run(late, 0.1); }
  expect(scale(late)).toMatch(/^Beep 1 came 0\.\d s after its strike\. They belong together\.$/);
  const early = make(); go(early, "C", 12);
  for (let bar = 0; bar < 8; bar++) { early.hub.beep(TONES[bar], 100); run(early, 0.3); strike(early, bar, null); }
  expect(scale(early)).toMatch(/^Beep 1 came 0\.\d s before its strike\./);
  const w = play("CD"); strike(w, 0, 300);
  expect(scale(w)).toBe("Bar C had 262 hertz at first, and 300 at strike 3. A bar keeps its note.");
  const missed = make(); go(missed, "C", 12); go(missed, "A", 30); go(missed, "C", 0); missed.hub.beep(262, 100); go(missed, "C", 12); strike(missed, 1);
  expect(scale(missed)).toBe("The hub beeped 2 times, and the hammer met a bar only 1 time. Does it point at every bar, and is it lifted high enough each time?");
  const silent = make(); go(silent, "C", 12);
  for (let bar = 0; bar < 8; bar++) { strike(silent, bar, null); silent.hub.beep(TONES[bar], 100, 0); }
  expect(scale(silent)).toBe("The hammer struck a bar 8 times, and the hub beeped 0 times.");
});

test("the carol needs its notes and their lengths, at any speed", () => {
  expect(carol(timed(CAROL))).toBeUndefined();
  expect(carol(timed(CAROL.replace(/\d/g, n => String(+n * 2))))).toBeUndefined(); // half as fast
  expect(carol(timed(CAROL, { 5: 0.3 }))).toBeUndefined();
  expect(carol(timed(CAROL, { 5: 0.7 }))).toBe("Note 5, F, was too long: 2.7 counts. It should last 2.");
  expect(carol(timed(CAROL, { 4: -0.6 }))).toBe("Note 4, G, was too short: 5.4 counts. It should last 6.");
  expect(carol(timed(CAROL.replace(/\d/g, "3")))).toBe("Note 2, B, was too long: 3.7 counts. It should last 3."); // all equally long
  expect(carol(timed(CAROL.replace("F2", "G2")))).toBe("Strike 5 was on bar G. It should be F.");
  expect(carol(timed(CAROL.split(" ").slice(0, 8).join(" ")))).toBe("The hammer struck 8 times. The tune has 14 notes.");
});

test("a made-up tune keeps to its rules", () => {
  expect(madeUp(play("CDECGAcAGEDC"))).toBeUndefined();
  expect(madeUp(play("CDECGAcAGEDCDC"))).toBeUndefined();
  expect(madeUp(play("CDECGAcAGDC"))).toBe("The tune has 11 notes. It needs 12 or more.");
  expect(madeUp(play("CDEFGAcAGEDC"))).toBe("Strike 4 was on bar F. Leave out F and B.");
  expect(madeUp(play("CDEGGABAGEDC"))).toBe("Strike 7 was on bar B. Leave out F and B.");
  expect(madeUp(play("DDECGAcAGEDC"))).toBe("The tune begins on D. It should begin on C, the first bar.");
  expect(madeUp(play("CDECGAcAGEDc"))).toBe("The tune ends on c. It should end on C, the first bar.");
  expect(madeUp(play("CDCDCDCDCDCDC"))).toBeUndefined();
  expect(madeUp(play("CCCCCCCCCCCC"))).toBe("The tune uses only bar C. Use two bars or more.");
  expect(madeUp(play("CDECGAcAGEDC", TONES.map(() => null)))).toBe("The hammer struck a bar 12 times, and the hub beeped 0 times.");
});
