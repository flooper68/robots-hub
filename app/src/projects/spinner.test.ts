import { expect, test } from "bun:test";
import * as THREE from "three";
import { inside, sample, shapesOf } from "../kinematics/collide";
import { placementMatrix } from "../kinematics/assemble";
import { overlap, solid } from "../plans/snap";
import { World } from "../sim/World";
import { insideBy } from "../verify/strict";
import spinner, { drawing, five, late, never } from "./spinner";

const make = () => new World(spinner, spinner.steps.length - 1, { atStart: true });
const wait = (w: World, s: number) => { for (let i = 0; i < s * 60; i++) w.tick(1 / 60); };
/** Both motors together: so many turns of the card, and of the pen's crank. `step`: they speed up in step. */
const draw = (turns: number, loops: number, step = true) => {
  const w = make(), card = 120, pen = Math.floor((card * loops) / Math.abs(turns)), by = (v: number) => (step ? { acc: 3 * v, dec: 3 * v } : {});
  void w.hub.runForDegrees("E", 360 * turns, card, by(card)); void w.hub.runForDegrees("A", 360 * loops, pen, by(pen));
  wait(w, Math.abs(turns) * 3 + 2);
  return w;
};
/** Both motors at these speeds for eight turns of the card. */
const run = (pen: number, card: number) => {
  const w = make();
  w.hub.run("E", card, { acc: 3 * card }); w.hub.run("A", pen, { acc: 3 * pen });
  wait(w, (8 * 360) / card + 0.4);
  return w;
};

test("the card and the line on it turn with the wheel", () => {
  const w = make(), { at } = spinner.pen!.paper!;
  void w.hub.runForDegrees("A", 90, 300); wait(w, 1);
  const before = w.pen!.points.map(p => [p.x, p.y]);
  void w.hub.runForDegrees("E", 90, 300); wait(w, 1);
  // what was drawn stays where it was on the card
  expect(w.pen!.points.slice(0, before.length - 1).map(p => [p.x, p.y])).toEqual(before.slice(0, -1));
  // and the card has made a quarter turn about its middle
  const m = w.propMatrix(at)!, middle = new THREE.Vector3(...spinner.placements[at].pos);
  expect(m.toArray()).toEqual(w.paperMatrix().toArray());
  expect(middle.clone().applyMatrix4(m).distanceTo(middle)).toBeLessThan(0.01);
  const side = new THREE.Vector3(1, 0, 0).transformDirection(m);
  expect(Math.abs(side.x)).toBeLessThan(0.02); expect(Math.abs(side.z)).toBeCloseTo(1, 2);
});

test("at every moment the end of the line is under the pen, and the card turns the same way round as its motor", () => {
  const w = make(), { at, paper } = spinner.pen!, tip = new THREE.Vector3(...spinner.placements[at].pos);
  const body = (part: string) => w.bodyMatrix(w.mech.bodyOf.get(`${spinner.placements.findIndex(p => p.part === part)}:main`)!), side = (m: THREE.Matrix4) => new THREE.Vector3(1, 0, 0).transformDirection(m);
  w.hub.run("E", 100); w.hub.run("A", 330);
  for (let i = 0; i < 200; i++) {
    w.tick(1 / 60);
    const end = w.pen!.points.at(-1)!, line = new THREE.Vector3(end.x, tip.y, end.y).applyMatrix4(w.paperMatrix());
    expect(line.distanceTo(tip.clone().applyMatrix4(w.propMatrix(at)!))).toBeLessThan(0.001);
  }
  // both rotors look up: at the same angle, the wheel with its card and the crank (the first beam) have turned alike
  w.resetToStart(); w.turnTo("E", 70); w.turnTo("A", 70);
  expect(side(body("wheel")).distanceTo(side(body("beam")))).toBeLessThan(0.01);
  expect(side(w.propMatrix(paper!.at)!).distanceTo(side(body("wheel")))).toBeLessThan(0.001);
});

test("a pen that stands still draws a circle when the card turns", () => {
  const w = make();
  void w.hub.runForDegrees("E", 360, 200); wait(w, 4);
  const P = w.pen!.points.map(p => Math.hypot(p.x - 1, p.y));
  expect(Math.max(...P) - Math.min(...P)).toBeLessThan(0.02);
  expect(w.pen!.length / (2 * Math.PI * P[0])).toBeCloseTo(1, 2);
  w.resetToStart(); expect(w.pen!.length).toBe(0);
});

test("the line stays on the card and off its middle, whichever way the pen goes round", () => {
  for (const turns of [1, -1]) {
    const far = draw(turns, 12).pen!.points.map(p => Math.hypot(p.x - 1, p.y));
    expect(Math.max(...far)).toBeLessThan(7.3); expect(Math.min(...far)).toBeGreaterThan(1);
  }
});

test("five loops in one turn, either way round, and nothing else", () => {
  expect(five(draw(1, 5))).toBeUndefined(); expect(five(draw(-1, 5))).toBeUndefined(); expect(five(draw(1, 5, false))).toBeUndefined();
  expect(five(draw(1, 7))).toBe("It has drawn 7 loops, not 5.");
  expect(five(draw(2, 5))).toBe("The card has turned twice, not once.");
  expect(five(draw(1, 4.6))).toBe("The end of the line doesn't meet its start.");
  expect(five(make())).toBe("The card has turned 0 times, not once.");
});

test("a line that closes late has nothing to do with how the motors start", () => {
  for (const [turns, loops] of [[2, 7], [3, 8], [-2, 7]]) expect(late(draw(turns, loops))).toBeUndefined();
  expect(late(draw(2, 7, false))).toBeUndefined();
  for (const step of [true, false]) expect(late(draw(2, 8, step))).toBe("After 1 turn of the card the line went over itself.");
  expect(late(draw(4, 10))).toBe("After 2 turns of the card the line went over itself.");
  expect(late(draw(1, 5))).toBe("The card has turned once. Let it turn more often.");
  expect(late(draw(2, 7.4))).toBe("The end of the line doesn't meet its start.");
});

test("speeds that don't fit together never draw the same line twice", () => {
  const w = run(505, 90);
  expect(never(w)).toBeUndefined(); expect(drawing(w).loops).toBeGreaterThan(40);
  expect(never(run(450, 90))).toBe("After 1 turn of the card the line went over itself.");
  expect(never(run(495, 90))).toBe("After 2 turns of the card the line went over itself.");
  expect(never(draw(3, 17))).toBe("The card has turned 3 times, not 8 times.");
});

/** Motors that start and change speed one after the other: [when, port, speed]. */
const plan = (end: number, ...list: [number, "A" | "E", number][]) => {
  const w = make();
  for (let i = 0; i < end * 60; i++) { for (const [at, port, speed] of list) if (i === Math.round(at * 60)) w.hub.run(port, speed); w.tick(1 / 60); }
  return w;
};

test("five loops count only when the pen draws them round the card while it turns", () => {
  const spread = "The loops don't lie all round the card. The pen has to draw them evenly while the card turns.";
  for (const first of ["A", "E"] as const) {
    const w = make(), other = first === "A" ? "E" : "A", go = (p: "A" | "E") => void w.hub.runForDegrees(p, p === "A" ? 1800 : 360, p === "A" ? 300 : 60);
    go(first); wait(w, 8); go(other); wait(w, 8);
    expect(drawing(w)).toMatchObject({ turns: 1, loops: 5 }); expect(five(w)).toBe(spread);
  }
  for (const speed of [60, 600]) { const w = make(); void w.hub.runForDegrees("E", 360, 60); void w.hub.runForDegrees("A", 1800, speed); wait(w, 32); expect(five(w)).toBe(spread); }
});

test("a repeated line is found wherever it is, also when the card stands still or the pen goes back", () => {
  const still = "The line went over itself while the card stood still or turned back.", one = "After 1 turn of the card the line went over itself.";
  expect(never(plan(37.2, [0, "A", 450], [5, "E", 90]))).toBe(still); // the same oval several times, then loops
  expect(never(plan(32.5, [0, "E", 90], [2.5, "A", 450]))).toBe(one); // the pen starts late
  expect(never(plan(32.5, [0, "E", 90], [0, "A", 505], [8, "A", 450]))).toBe(one); // it goes over itself from the third turn on
  expect(never(plan(15, [0, "E", 1000], [0, "A", 200]))).not.toBeUndefined();
  const back = make(); // the same way back
  for (const way of [1, -1]) { for (const [port, v] of [["E", 90], ["A", 505]] as const) back.hub.run(port, way * v, { acc: 3 * v, dec: 3 * v }); wait(back, 5); }
  expect(drawing(back).again).toBe(0);
  for (const loops of [12, 14]) { const w = make(); void w.hub.runForDegrees("E", 720, 150); void w.hub.runForDegrees("A", 360 * loops, 75 * loops); wait(w, 8); expect(late(w)).toBe(one); }
});

test("the pen holder stays clear of the post, all the way round", () => {
  const w = make(), P = spinner.placements, post = P.findIndex(p => p.part === "frame" && p.pos[1] > 5), [x, , z] = P[post].pos;
  // the holder's lower beams are level with the top of the post
  const low = P.flatMap((p, i) => (p.step === spinner.steps.findIndex(s => s.title === "Pen holder") && (p.part === "lbeam" || p.part === "beam") && p.pos[1] < 9 ? [i] : []));
  expect(low.length).toBe(2);
  const pts = low.flatMap(i => shapesOf(P[i]).flatMap(s => sample(s, 0.2)).map(q => ({ i, q: q.applyMatrix4(placementMatrix(P[i])) })));
  let near = 99;
  for (let a = 0; a < 360; a += 3) {
    w.turnTo("A", a);
    for (const { i, q } of pts) { const at = q.clone().applyMatrix4(w.bodyMatrix(w.mech.bodyOf.get(`${i}:main`)!)); near = Math.min(near, Math.hypot(Math.max(0, Math.abs(at.x - x) - 2.5), Math.max(0, Math.abs(at.z - z) - 0.5))); }
  }
  expect(near).toBeGreaterThan(0.3); expect(near).toBeLessThan(1); // about 4 mm
});

test("a big wheel goes down onto a rotor, which is narrower than its tyre, and no further", () => {
  for (const d of [56, 88]) {
    const motor = solid({ part: "motorM", args: { port: "A" } }, new THREE.Matrix4())!, at = (z: number) => overlap(solid({ part: "wheel", args: { d, w: 14 } }, new THREE.Matrix4().makeTranslation(0, 0, z))!, motor);
    expect(at(1.5)).toBe(false); expect(at(1.2)).toBe(true);
    // both ways to ask agree: beside the middle, inside the tyre there is room, and in the tyre there isn't
    const tyre = shapesOf({ part: "wheel", args: { d, w: 14 }, pos: [0, 0, 0], step: 0 }), has = (x: number) => { const p = new THREE.Vector3(x, 0, 0.7); return [tyre.some(s => inside(s, p)), tyre.some(s => insideBy(s, p, 0.08))]; };
    expect(has(1)).toEqual([false, false]); expect(has(d / 16 - 0.3)).toEqual([true, true]);
    // the tyre is as wide as ever: a beam beside the rotor is in its way
    const beam = solid({ part: "beam", args: { n: 15 } }, new THREE.Matrix4().makeTranslation(-7, 0, 0.5))!;
    expect(overlap(solid({ part: "wheel", args: { d, w: 14 } }, new THREE.Matrix4().makeTranslation(0, 0, 1.5))!, beam)).toBe(true);
  }
});
