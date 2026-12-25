import { expect, test } from "bun:test";
import { picture } from "../parts/font5x5";
import { World } from "../sim/World";
import alarm from "./alarm";
import cat from "./cat";

const STROKE = 0, POKE = 1;
const make = (step = cat.steps.length - 1) => { const w = new World(cat, step, { atStart: true }); w.resetToStart(); return w; };
const run = (w: World, s: number, each?: () => void) => { for (let k = 0; k < Math.round(s * 60); k++) { each?.(); w.frame(1 / 60); } };
/** A program that only looks at the sensor. */
const looks = (w: World) => () => { if (!w.hub.busy) void w.hub.sleep(50); w.hub.force("E"); };
const touches = (w: World) => w.passers!.touches, check = (k: number, w: World) => cat.programs[k].check!(w);
const turn = (w: World, port: "A" | "C", deg: number) => { void w.hub.runToRelativePosition(port, deg, 600); run(w, 0.4); };
const knead = (w: World) => { for (const a of [10, -10, 10, -10, 0]) turn(w, "A", a); }, lash = (w: World) => { for (const a of [35, 0]) turn(w, "C", a); };
/** Somebody touches the cat, the program sees it, shows this and answers. */
const touch = (w: World, who: number, answer?: (w: World) => void, shows?: string) => { w.passers!.send(who); run(w, 2.7, looks(w)); if (shows !== undefined) w.hub.write(shows); answer?.(w); run(w, 0.1); };

test("a stroke presses gently and a poke hard, and both let go", () => {
  for (const [who, newtons] of [[STROKE, 3], [POKE, 8.4]]) {
    const w = make(); let most = 0; w.passers!.send(who); run(w, 3, () => { most = Math.max(most, w.force("E")); });
    expect(most).toBeCloseTo(newtons, 1); expect(w.force("E")).toBe(0);
  }
});

test("visitors come once a program looks at the force sensor, and not before", () => {
  const w = make(); run(w, 4); expect(w.passers!.there(STROKE)).toBe(false);
  run(w, 1, looks(w)); expect(w.passers!.there(STROKE)).toBe(true);
  run(w, 14, looks(w)); expect(touches(w).map(t => t.who)).toEqual([STROKE, STROKE, POKE]); expect(touches(w).map(t => Math.round(t.most))).toEqual([3, 3, 8]);
  w.resetToStart(); expect(touches(w)).toEqual([]); run(w, 4); expect(w.passers!.there(STROKE)).toBe(false);
  // a robot whose visitors come for a distance sensor takes no notice of a force sensor
  expect(alarm.passers!.touch).toBeUndefined();
});

test("a touch counts when the program reads it, and what follows counts for it", () => {
  const w = make(); w.passers!.send(POKE); run(w, 2); expect(touches(w)).toEqual([]); // nobody looked
  w.hub.write("5"); touch(w, STROKE, knead, "7"); w.hub.write("6"); run(w, 0.1);
  expect(touches(w)).toHaveLength(1); expect(touches(w)[0]).toMatchObject({ who: STROKE, before: "5", shown: ["7", "6"] });
  expect(touches(w)[0].moved.A).toBeCloseTo(80, 0); expect(touches(w)[0].moved.C ?? 0).toBeCloseTo(0, 1);
  // two readings of one touch are one touch, and a second touch without a look in between is a second one
  w.passers!.send(STROKE); run(w, 1.5, looks(w)); run(w, 2); w.passers!.send(STROKE); run(w, 1.5); run(w, 0.2, looks(w)); expect(touches(w)).toHaveLength(3);
});

test("the paws rock against each other and stay above the cushion", () => {
  const w = make(), P = cat.placements, low = (tag: string) => { const i = P.findIndex(p => p.part === "tbeam" && p.pos[1] < 5 && (tag === "L" ? p.pos[0] < 0 : p.pos[0] > 0)); return Math.min(...w.boxes.filter(b => b.placement === i).map(b => b.box.clone().applyMatrix4(w.bodyMatrix(b.body)).min.y)); };
  const flat = [low("L"), low("R")]; expect(flat[0]).toBeCloseTo(flat[1], 3);
  w.setMotor("A", cat.controls![0].max); run(w, 0.1); expect(low("R")).toBeLessThan(flat[0] - 0.5); expect(low("L")).toBeGreaterThan(flat[0] + 0.2); expect(low("R")).toBeGreaterThan(1);
});

test("Stroke it: three touches, three answers, and level paws", () => {
  const w = make(); for (let k = 0; k < 3; k++) touch(w, STROKE, knead); expect(check(0, w)).toBeUndefined();
  touch(w, POKE); expect(check(0, w)).toBeUndefined(); // one more at the very end
  const once = make(); touch(once, STROKE, knead); touch(once, STROKE); touch(once, STROKE); expect(check(0, once)).toContain("kneaded after 1 of them");
  const blind = make(); for (let k = 0; k < 3; k++) knead(blind); expect(check(0, blind)).toContain("noticed: 0");
  const crooked = make(); for (let k = 0; k < 3; k++) touch(crooked, STROKE, knead); turn(crooked, "A", 10); expect(check(0, crooked)).toContain("paws stopped at 10");
});

test("Not so hard!: the right answer to every touch", () => {
  const right = () => { const w = make(); touch(w, STROKE, knead); touch(w, POKE, lash); touch(w, STROKE, knead); return w; };
  expect(check(1, right())).toBeUndefined();
  const late = right(); touch(late, POKE); expect(check(1, late)).toBeUndefined();
  const wrong = make(); touch(wrong, STROKE, knead); touch(wrong, POKE, knead); touch(wrong, STROKE, knead); expect(check(1, wrong)).toBe("Touch 2 was a hard poke, and the paws kneaded.");
  const cross = make(); touch(cross, STROKE, lash); touch(cross, POKE, lash); touch(cross, POKE, lash); expect(check(1, cross)).toBe("Touch 1 was a gentle stroke, and the tail lashed.");
  const both = make(); for (const k of [STROKE, POKE, STROKE]) touch(both, k, w => { knead(w); lash(w); }); expect(check(1, both)).toContain("Touch 1");
  const deaf = make(); touch(deaf, STROKE, knead); touch(deaf, POKE); touch(deaf, STROKE, knead); expect(check(1, deaf)).toBe("Touch 2 was a hard poke, and the tail didn't lash.");
  const none = make(); touch(none, STROKE, knead); touch(none, POKE, lash); touch(none, STROKE); expect(check(1, none)).toBe("Touch 3 was a gentle stroke, and the paws didn't knead.");
  const two = make(); touch(two, STROKE, knead); touch(two, POKE, lash); expect(check(1, two)).toContain("noticed: 2. It takes 3");
  const same = make(); for (let k = 0; k < 3; k++) touch(same, STROKE, knead); expect(check(1, same)).toContain("It takes a gentle stroke and a hard poke");
});

test("Not so hard!: a small answer counts, and what is left from the touch before doesn't", () => {
  // one press of the paws is enough, and a tail that is still up from the poke may come down at the next touch
  const short = make(); touch(short, STROKE, w => { turn(w, "A", 10); turn(w, "A", 0); }); touch(short, POKE, w => turn(w, "C", 35)); touch(short, STROKE, w => { turn(w, "C", 0); knead(w); }); expect(check(1, short)).toBeUndefined();
  const tail = make(); for (const k of [STROKE, POKE, STROKE]) touch(tail, k, k === POKE ? lash : knead); turn(tail, "C", 20); expect(check(1, tail)).toContain("tail stopped at 20");
});

test("a program that measures too early is told so", () => {
  const w = make(); touch(w, STROKE, knead); touch(w, STROKE, knead);
  w.passers!.send(POKE); let seen = false; run(w, 2, () => { if (!seen) { if (!w.hub.busy) void w.hub.sleep(50); seen = w.hub.force("E") > 0; } });
  expect(touches(w)[2].felt).toBeCloseTo(8.4, 1); expect(touches(w)[2].most).toBeLessThan(6);
  knead(w); expect(check(1, w)).toContain("hard poke of 8.4 newtons. The program stopped measuring at");
  // the strength of the next touch isn't added to this one
  touch(w, STROKE); expect(touches(w)[3].felt).toBeCloseTo(3, 1);
  // nor is that of one the program never saw
  w.passers!.send(POKE); run(w, 2); expect(touches(w)).toHaveLength(4); expect(touches(w)[3].felt).toBeCloseTo(3, 1);
  // also when it is the same hand again: this poke is read only while it lets go
  const v = make(); let peak = 0; v.passers!.send(POKE); while (!(peak > 8 && v.force("E") < 5)) { v.frame(1 / 240); peak = Math.max(peak, v.force("E")); }
  void v.hub.sleep(50); v.hub.force("E"); run(v, 1); const felt = touches(v)[0].felt; expect(felt).toBeLessThan(6);
  v.passers!.send(POKE); run(v, 2); expect(touches(v)[0].felt).toBe(felt);
});

/** A cat whose lights show these numbers: first alone, then after each touch. */
const mood = (first: string[], ...then: [number, ...string[]][]) => {
  const w = make(), show = (n: string) => { w.hub.write(n); run(w, 0.1); };
  first.forEach(show); for (const [who, ...ns] of then) { touch(w, who); ns.forEach(show); }
  return check(2, w);
};
test("Moods: every number on the lights has to follow from the one before", () => {
  expect(mood(["5", "4"], [STROKE, "6", "5"], [POKE, "2", "1", "0"])).toBeUndefined();
  expect(mood(["8"], [STROKE, "9"], [STROKE, "8", "7"], [POKE, "4", "3", "2"], [POKE, "0"])).toBeUndefined(); // never above 9, never below 0
  expect(mood(["5"], [STROKE, "6", "5"], [POKE, "2", "1", "0"])).toBe("The mood was 5 when a gentle stroke came. The lights should show 7 next, and they showed 6.");
  expect(mood(["5"], [STROKE, "7"], [POKE, "5", "4", "3", "2", "1", "0"])).toContain("should show 4 next, and they showed 5");
  expect(mood(["5"], [STROKE], [POKE, "2", "1", "0"])).toContain("nothing new");
  expect(mood(["5"], [STROKE, "7", "5"], [POKE, "2", "1", "0"])).toBe("Nobody touched the cat, and the mood went from 7 to 5.");
  expect(mood(["5"], [STROKE, "7"], [POKE, "4", "3"])).toBe("At the end the lights show 3, not 0.");
  expect(mood([], [STROKE, "7"], [POKE, "4"])).toContain("showed nothing when touch 1 came");
  expect(mood(["5"], [STROKE, "7", "6", "5", "4", "3", "2", "1", "0"])).toContain("It takes a gentle touch and a hard one");
});

test("Moods: a number written in the same moment as the reading is the answer to it", () => {
  /** Runs like Python: reads, and writes at once, before the simulation goes on. */
  const w = make(); let mood = 5; w.hub.write("5");
  for (const [who, next] of [[STROKE, 7], [POKE, 4]] as const) {
    w.passers!.send(who); let done = false;
    run(w, 2.7, () => { if (!w.hub.busy) void w.hub.sleep(50); const push = w.hub.force("E"); if (!done && push > (who === POKE ? 6 : 0)) { done = true; w.hub.write(`${(mood = next)}`); } });
  }
  expect(touches(w).map(t => [t.before, ...t.shown])).toEqual([["5", "7"], ["7", "4"]]);
  for (const n of ["3", "2", "1"]) { w.hub.write(n); run(w, 0.1); }
  w.hub.write("0"); expect(check(2, w)).toBeUndefined(); // the program ends before the simulation goes on
  expect(mood).toBe(4);
});

test("Moods: a number written just before the next reading belongs to the touch before, and a reset forgets everything", () => {
  const w = make(); w.hub.write("5"); run(w, 0.1); expect(w.passers!.first).toEqual(["5"]);
  touch(w, STROKE); w.hub.write("7"); run(w, 0.1);
  w.passers!.send(POKE); run(w, 0.5); w.hub.write("3"); w.hub.force("E"); w.hub.write("0"); run(w, 0.1);
  expect(touches(w).map(t => [t.before, ...t.shown])).toEqual([["5", "7", "3"], ["3", "0"]]); expect(check(2, w)).toBe("Nobody touched the cat, and the mood went from 7 to 3.");
  w.resetToStart(); expect(w.passers!.first).toEqual([]); expect(touches(w)).toEqual([]);
});

test("Moods: jumps at the end and before the first touch are seen, and the words fit", () => {
  const end = (last: string) => { const w = make(); for (const [who, n] of [[STROKE, "7"], [POKE, "4"]] as const) { if (who === STROKE) { w.hub.write("5"); run(w, 0.1); } touch(w, who); w.hub.write(n); run(w, 0.1); } w.hub.write(last); return check(2, w); };
  expect(end("0")).toBe("Nobody touched the cat, and the mood went from 4 to 0."); expect(end("3")).toContain("At the end the lights show 3");
  expect(end("img:ASLEEP")).toBe("The mood was 4, and then the lights showed a picture, not a number.");
  expect(mood(["5", "3"], [STROKE, "5"], [POKE, "2", "1", "0"])).toBe("Nobody touched the cat, and the mood went from 5 to 3.");
  expect(mood(["img:HAPPY", "5"], [STROKE, "7"], [POKE, "4", "3", "2", "1", "0"])).toBeUndefined();
  expect(mood(["9"], [STROKE, "11"], [POKE, "8"])).toBe("The mood was 9 when a gentle stroke came. It should stay 9, and the lights showed 11 next.");
  expect(mood(["9"], [STROKE, "6"], [POKE, "3"])).toBe("The mood was 9 when a gentle stroke came. It should stay 9, and the lights showed 6 next.");
  expect(mood(["9"], [STROKE, "8"], [POKE, "5", "4", "3", "2", "1", "0"])).toBeUndefined(); // that is only the time going by
  expect(mood(["12"], [STROKE, "9"], [POKE, "6"])).toBe("The mood was 12 when touch 1 came. It has to stay between 0 and 9.");
});

test("two hands right after each other are one touch, unless the program has read the gap", () => {
  /** A stroke, and a poke that lands so many seconds after it has let go. */
  const pair = (gap: number, reads: boolean) => {
    const w = make(), at = (who: number, t: number) => { while (w.hub.time < t) { w.frame(1 / 240); if (!w.hub.busy) void w.hub.sleep(50); if (reads || w.force("E") > 0) w.hub.force("E"); } w.passers!.send(who); };
    // the stroke presses from 1.17 to 2 seconds after it sets out, the poke from 0.42
    const t0 = w.hub.time; at(STROKE, t0); at(POKE, t0 + 2.0 - 0.42 + gap); at(POKE, t0 + 4); return touches(w).map(t => Math.round(t.felt));
  };
  expect(pair(0.05, true)).toEqual([3, 8]); expect(pair(0.05, false)).toEqual([8]); expect(pair(0.3, false)).toEqual([3, 8]);
});

test("a second hand that lands while the cat answers the first doesn't change what that one was", () => {
  const w = make(); w.passers!.send(STROKE); run(w, 1.3, looks(w)); expect(touches(w)).toHaveLength(1);
  w.passers!.send(POKE); knead(w); expect(touches(w)).toHaveLength(1); expect(touches(w)[0].felt).toBeCloseTo(3, 1);
  // but a poke that the program does read, on top of the stroke, makes it a hard touch
  const v = make(); v.passers!.send(STROKE); run(v, 1.3, looks(v)); v.passers!.send(POKE); run(v, 1, looks(v)); expect(touches(v)[0].felt).toBeCloseTo(8.4, 1);
  // and the next touch starts anew
  v.passers!.reset(); v.passers!.send(POKE); let seen = false; run(v, 1.5, () => { if (!seen) { if (!v.hub.busy) void v.hub.sleep(50); seen = v.hub.force("E") > 0; } }); expect(touches(v)[0].felt).toBeCloseTo(8.4, 1);
});

test("the next visitor waits until the sensor is free, also when both are late", () => {
  const w = make(); let both = 0; run(w, 1, looks(w)); run(w, 14);
  run(w, 8, () => { looks(w)(); if (w.passers!.there(STROKE) && w.passers!.there(POKE)) both++; }); expect(both).toBe(0); expect(touches(w).at(-1)!.who).toBe(POKE);
});

test("the two new faces are pictures, and every program uses the limit the check uses", () => {
  for (const f of ["ANGRY", "ASLEEP"]) expect(picture(`img:${f}`)?.filter(b => b > 0).length).toBeGreaterThan(5);
  for (const k of [1, 2]) expect(cat.programs[k].code).toContain("HARD = 60 ");
});
