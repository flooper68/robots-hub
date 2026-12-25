import { expect, test } from "bun:test";
import { Euler, Vector3 } from "three";
import uselessbox from "./uselessbox";
import { World } from "../sim/World";
import fruits from "./fruits";

const PORTS = ["A", "C", "E"] as const, P = fruits.placements;
const make = () => { const w = new World(fruits, fruits.steps.length - 1, { atStart: true }); w.resetToStart(); return w; };
const run = (w: World, s: number, each?: () => void) => { for (let k = 0; k < s * 60; k++) { each?.(); w.frame(1 / 60); } };
const lever = (w: World) => w.hub.angles().B!, look = (w: World) => () => { if (!w.hub.busy) void w.hub.sleep(50); w.hub.absolutePosition("B"); };
const turn = (w: World, port: "A" | "B" | "C" | "E", deg: number, speed = 900) => void w.hub.runForDegrees(port, deg, speed);
/** All three reels turn by so many pictures. */
const play = (w: World, a: number, b: number, c: number) => { [a, b, c].forEach((n, k) => turn(w, PORTS[k], 60 * n)); run(w, Math.max(a, b, c) * 0.075 + 1.2); };
const check = (k: number, w: World) => fruits.programs[k].check!(w), shown = (w: World) => w.reels!.plays.map(p => p.shown.join(" "));
const back = (w: World) => { void w.hub.runToRelativePosition("B", 0, 400); run(w, 0.8); }, pull = (w: World) => { w.flip(); run(w, 0.4); };

test("a reel shows the picture that is in front, in the order of the strip", () => {
  const { reels } = make(), all = fruits.reels!.pictures;
  expect(all.map((_, k) => reels!.picture(60 * k))).toEqual(all); expect(reels!.picture(-60)).toBe(all[5]); expect(reels!.picture(1260)).toBe(all[3]);
  expect(reels!.picture(64)).toBe(all[1]); expect(reels!.picture(66)).toBeNull(); expect(reels!.picture(30)).toBeNull();
  // the programs read the same strip
  for (const p of fruits.programs) expect(p.code.match(/FRUIT = \[([^\]]*)\]/)![1].match(/\w+/g)).toEqual(all);
});

test("each strip goes round with its own wheel, and the next picture comes to the front from below", () => {
  const w = make(), strip = (k: number) => P.findIndex((p, i) => i === fruits.stuck![k][0]), front = (k: number, field: number) => {
    const { pos, rot } = P[strip(k)], t = Math.PI / 2 + (field * Math.PI) / 3;
    return new Vector3(5.5 * Math.cos(t), 5.5 * Math.sin(t), 0).applyEuler(new Euler(...rot!)).add(new Vector3(...pos)).applyMatrix4(w.propMatrix(strip(k))!);
  };
  expect(fruits.stuck).toHaveLength(3);
  expect(front(0, 0).z).toBeCloseTo(5.5, 3); expect(front(0, 1).y).toBeLessThan(front(0, 0).y - 2);
  turn(w, "A", 60); run(w, 1); expect(front(0, 1).z).toBeCloseTo(5.5, 3); expect(front(1, 0).z).toBeCloseTo(5.5, 3);
  turn(w, "E", 180); run(w, 1); expect(front(2, 3).z).toBeCloseTo(5.5, 3); expect(front(1, 0).z).toBeCloseTo(5.5, 3);
});

test("a play is over when all three reels have turned and stand still", () => {
  const w = make(); play(w, 1, 2, 3); expect(shown(w)).toEqual(["lemon cherry blueberry"]); expect(w.reels!.plays[0].turned.map(Math.round)).toEqual([60, 120, 180]);
  turn(w, "A", 60); run(w, 1); turn(w, "C", 60); run(w, 1); expect(shown(w)).toHaveLength(1); // one after the other is one play
  turn(w, "E", 60); run(w, 1); expect(shown(w)[1]).toBe("cherry blueberry cherry");
  for (const p of PORTS) w.setMotor(p, 0); run(w, 1); expect(shown(w)).toHaveLength(2); // sliders don't play
  w.resetToStart(); expect(shown(w)).toEqual([]); play(w, 6, 6, 6); expect(shown(w)).toEqual(["cherry cherry cherry"]);
});

test("a play knows what the lights showed from then until a reel turned again", () => {
  const w = make(); w.hub.write("a"); play(w, 1, 1, 1); w.hub.write("b"); run(w, 0.1); w.hub.write("c"); run(w, 0.1);
  turn(w, "A", 60); run(w, 0.3); w.hub.write("d"); run(w, 1); expect(w.reels!.plays[0].said).toEqual(["a", "b", "c"]);
});

test("a reel that is put right after it stopped shows the picture it ends on", () => {
  const w = make(); PORTS.forEach(p => turn(w, p, 385)); run(w, 2); expect(shown(w)).toEqual([" ".repeat(2)]);
  PORTS.forEach(p => turn(w, p, -25)); run(w, 1); w.hub.write("7"); run(w, 0.1); expect(shown(w)).toEqual(["cherry cherry cherry"]); expect(w.reels!.plays[0].said).toEqual(["", "7"]);
  play(w, 1, 1, 1); expect(shown(w)).toEqual(["cherry cherry cherry", "lemon lemon lemon"]);
});

test("a text written just as the reels start to turn belongs to the play before", () => {
  const w = make(); play(w, 1, 1, 1); w.hub.write("5"); play(w, 1, 1, 1); expect(w.reels!.plays[0].said).toEqual(["", "5"]);
});

test("a pull counts for the play that starts after it, and only when a hand did it", () => {
  const w = make(), pulls = () => w.reels!.plays.map(p => p.pulls);
  // the lever goes up first, then the reels turn, and the next pull comes while they do
  pull(w); back(w); for (const p of PORTS) turn(w, p, 720); run(w, 0.3); w.flip(); run(w, 2); expect(pulls()).toEqual([1]); expect(w.pulls).toBe(2);
  back(w); play(w, 7, 8, 9); expect(pulls()).toEqual([1, 2]);
  pull(w); expect(w.pulls).toBe(3); pull(w); expect(w.pulls).toBe(3); // it is down already
  // the motor pulls the lever itself
  const m = make(); void m.hub.runToRelativePosition("B", -70, 400); run(m, 1); expect(lever(m)).toBe(-70); expect(m.leverOn).toHaveLength(1); expect(m.pulls).toBe(0); play(m, 7, 8, 9); expect(check(0, m)).toContain("Play 1 started without the lever");
  // the reels turn first, and the program waits for the lever afterwards
  const r = make(); for (let k = 0; k < 3; k++) { play(r, 7, 8, 9); pull(r); back(r); } expect(check(0, r)).toContain("Play 1 started without the lever");
  // a hand that has only just begun to pull counts too, however fast the reels are
  const e = make(); e.flip(); run(e, 0.04); expect(lever(e)).toBeGreaterThan(-20); expect(lever(e)).toBeLessThan(-5); PORTS.forEach(p => void e.hub.runForDegrees(p, 420, 1000, { acc: 10000, dec: 10000 })); run(e, 2); expect(e.reels!.plays[0].pulls).toBe(1);
  // a pull while the motor still puts the lever back belongs to the next play, also when the reels turn at once after that
  const n = make(); pull(n); void n.hub.runToRelativePosition("B", 0, 400); run(n, 0.1); n.flip(); while (n.hub.motors.B!.mode !== "idle") run(n, 1 / 60); run(n, 0.1); for (const p of PORTS) turn(n, p, 720); run(n, 2.5); back(n); play(n, 7, 8, 9);
  expect(n.reels!.plays.map(p => p.pulls)).toEqual([1, 2]);
});

test("a robot that needs the physics engine waits for it with the lever", () => {
  const w = new World(uselessbox, uselessbox.steps.length - 1, { atStart: true }); w.resetToStart(); w.flip(); run(w, 1);
  expect(w.leverOn).toEqual([]); expect(w.hub.angles()[uselessbox.lever!.port as "C"] ?? 0).toBe(0);
});

test("a visitor pulls the lever while a program looks at it, and again after the motor has put it back", () => {
  const w = make(); run(w, 3); expect(lever(w)).toBe(0);
  run(w, 0.9, look(w)); expect(lever(w)).toBe(0); run(w, 0.5, look(w)); expect(lever(w)).toBe(-70); expect(w.leverOn).toHaveLength(1);
  run(w, 5, look(w)); expect(lever(w)).toBe(-70); expect(w.leverOn).toHaveLength(1);
  back(w); expect(lever(w)).toBe(0); run(w, 5); expect(w.leverOn).toHaveLength(1); // nobody is looking
  run(w, 1.4, look(w)); expect(w.leverOn).toHaveLength(2);
  w.resetToStart(); expect(w.leverOn).toEqual([]); expect(w.pulls).toBe(0); expect(lever(w)).toBe(0);
});

test("the hand lets go when the motor takes over, and a pull asked for meanwhile comes afterwards", () => {
  const w = make(); w.flip(); run(w, 0.17); expect(lever(w)).toBeGreaterThan(-60); expect(lever(w)).toBeLessThan(-40);
  back(w); run(w, 1); expect(lever(w)).toBe(0); expect(w.leverOn).toHaveLength(1);
  pull(w); void w.hub.runToRelativePosition("B", 0, 400); run(w, 0.05); w.flip(); run(w, 0.05); expect(lever(w)).toBeGreaterThan(-70); run(w, 1.5); expect(w.leverOn).toHaveLength(3); expect(lever(w)).toBe(-70);
  run(w, 20, look(w)); back(w); run(w, 5, look(w)); expect(w.leverOn).toHaveLength(3); // whoever pulls it by hand is on their own
});

test("the first program: three pulls, three plays, at least once round", () => {
  const go = (n: number, turns = 6, up = true, off = 0) => { const w = make(); for (let k = 0; k < n; k++) { pull(w); play(w, turns + 1 + off, turns + 2, turns + 3); if (up || k < n - 1) back(w); } return check(0, w); };
  expect(go(3)).toBeUndefined(); expect(go(4)).toBeUndefined(); expect(go(2)).toContain("2 times"); expect(go(3, 0)).toContain("less than once round");
  expect(go(3, 6, false)).toContain("still down"); expect(go(3, 6, true, 0.5)).toContain("left reel stopped between");
  const w = make(); pull(w); for (let k = 0; k < 3; k++) play(w, 7, 8, 9); expect(check(0, w)).toContain("Play 2 started without the lever");
  // the motor has to put it back, but not too far, and whoever pulls once more at the end spoils nothing
  const end = (f: (w: World) => void) => { const w = make(); for (let k = 0; k < 3; k++) { pull(w); play(w, 7, 8, 9); if (k < 2) back(w); } f(w); return check(0, w); };
  expect(end(w => { void w.hub.runToRelativePosition("B", 90, 400); run(w, 1); })).toContain("past upright");
  expect(end(w => { back(w); w.flip(); run(w, 0.05); })).toBeUndefined(); expect(end(w => { back(w); pull(w); })).toBeUndefined();
});

test("the second program stops at the first three the same and shows how many plays that took", () => {
  const go = (plays: number[][], text: string) => { const w = make(); for (const [a, b, c] of plays) play(w, a, b, c); w.hub.write(text); run(w, 0.1); return check(1, w); };
  expect(go([[1, 2, 3], [1, 1, 1], [1, 1, 1]], "3")).toContain("No play of 3"); expect(go([[1, 2, 2], [1, 2, 6]], "2")).toBeUndefined(); expect(go([[1, 2, 2], [1, 2, 6]], "1")).toContain("took 2 plays");
  expect(go([[1, 1, 1], [1, 2, 3]], "2")).toContain("Play 1 was three the same"); expect(go([], "0")).toContain("have to turn"); expect(go([[1, 1, 1]], "1")).toBeUndefined(); expect(go([[1, 1, 1.5]], "1")).toContain("right reel stopped between");
  const w = make(); play(w, 1.5, 1.5, 1.5); expect(fruits.readouts!(w).find(r => r.label === "Three the same")!.value).toBe("0");
});

test("a hundred plays are counted from what the reels did", () => {
  const w = make(); let n = 0, at = [0, 0, 0];
  const all = fruits.reels!.pictures;
  for (let k = 0; k < 101; k++) {
    const by = [1 + (k % 6), 1 + ((k * 5) % 6), 1 + ((k * 7 + (k >> 2)) % 6)]; at = at.map((x, i) => (x + by[i]) % 6); if (all[at[0]] === all[at[1]] && all[at[1]] === all[at[2]]) n++;
    PORTS.forEach((p, i) => void w.hub.runForDegrees(p, 60 * by[i], 1000, { acc: 10000, dec: 10000 })); while (w.hub.busy) w.frame(1 / 60);
    if (k === 99) { w.hub.write(String(n)); expect(check(2, w)).toBeUndefined(); w.hub.write(String(n + 1)); expect(check(2, w)).toContain(`${n} times in 100 plays`); }
    if (k === 98) { w.hub.write(String(n)); expect(check(2, w)).toContain("99 plays, not 100"); }
  }
  expect(n).toBeGreaterThan(3); w.hub.write(String(n)); expect(check(2, w)).toContain("101 plays, not 100");
});

test("one play in six ends with three the same, and the coins come out as the page says", () => {
  const all = fruits.reels!.pictures, wins = all.flatMap(a => all.flatMap(b => all.filter(c => a === b && b === c))), many = (x: string) => wins.filter(a => a === x).length;
  expect(wins).toHaveLength(36); expect([many("cherry"), many("lemon"), many("blueberry")]).toEqual([27, 8, 1]); expect(27 * 4 + 8 * 9 + 20).toBe(200);
});

test("ten coins: the lights have to show the right number after every play", () => {
  // the third play is three cherries, the sixth three lemons, the ninth three blueberries
  const stops = [[1, 2, 3], [0, 1, 2], [2, 4, 0], [1, 2, 1], [3, 4, 5], [1, 5, 1], [0, 0, 1], [2, 1, 2], [3, 3, 3], [4, 3, 2], [0, 1, 3]], gain = [-1, -1, 3, -1, -1, 8, -1, -1, 19, -1, -1];
  const go = (n: number, wrong = -1, early = false, start = 10, then?: string) => {
    const w = make(); let at = [0, 0, 0], coins = start; w.hub.write(String(coins));
    for (let k = 0; k < n; k++) {
      pull(w); if (early) { w.hub.write(String(coins - 1)); run(w, 0.05); }
      const by = stops[k].map((x, i) => ((x - at[i] + 5) % 6) + 1); at = stops[k]; play(w, by[0], by[1], by[2]);
      coins += gain[k]; if (k !== wrong) w.hub.write(String(coins)); run(w, 0.05); back(w);
    }
    if (then) w.hub.write(then); // the very last thing, with no time after it
    return check(3, w);
  };
  expect(go(10)).toBeUndefined(); expect(go(10, -1, true)).toBeUndefined(); expect(go(9)).toContain("9 times"); expect(go(10, 2)).toContain("After play 3 (cherry, cherry, cherry) there are 11 coins left. The lights showed 8");
  expect(go(10, 5)).toContain("play 6"); expect(go(10, 8)).toContain("play 9"); expect(go(10, -1, false, 9)).toContain("coins left"); expect(go(10, -1, false, 10, "34")).toContain("After play 10"); expect(go(10, 9)).toContain("After play 10"); expect(go(10, 9, false, 10, "33")).toBeUndefined(); expect(go(11)).toContain("11 plays, not 10");
}, 30000);

test("a strip of paper comes in the step that puts its wheel on", () => {
  const steps = fruits.stuck!.map(([paper, wheel]) => [P[paper].step, P[wheel].step]);
  expect(steps).toEqual([[2, 2], [3, 3], [6, 6]]);
});
