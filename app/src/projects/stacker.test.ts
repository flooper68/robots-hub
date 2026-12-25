import { beforeAll, expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import { Dynamics, loadRapier } from "../sim/dynamics";
import { World } from "../sim/World";
import stacker from "./stacker";

const step = stacker.steps.length - 1, P = stacker.placements, FAST = { acc: 10000, dec: 10000 };
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => { R = await loadRapier(); });

const start = (x = 0, yaw = 0) => {
  const w = new World(stacker, step, { atStart: true });
  w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, { freeRoot: true, start: { x, yaw } }));
  return w;
};
const run = (w: World, seconds: number, hz = 60) => { for (const end = w.hub.time + seconds; w.hub.time < end - 1e-6;) w.frame(1 / hz); };
const fingers = (w: World, to: number, v = 1000) => { void w.hub.runToRelativePosition("C", to, v, FAST); void w.hub.runToRelativePosition("E", -to, v, FAST); };
/** A program that only waits: somebody is there while it runs. */
const wait = (w: World, seconds: number, hz?: number) => { void w.hub.sleep(seconds * 1000); run(w, seconds, hz); };
const read = (w: World, label: string) => stacker.readouts!(w).find(r => r.label === label)!.value;
/** How high the middle of block k is. */
const place = (w: World, k: number) => { const i = stacker.loader!.blocks[k]; return new Vector3(...P[i].pos).applyMatrix4(w.propMatrix(i)!); }, height = (w: World, k: number) => place(w, k).y;

test("the fingers hold the first block until they open", () => {
  const w = start(), y = stacker.loader!.place[1];
  wait(w, 2);
  expect(Math.abs(height(w, 0) - y)).toBeLessThan(0.2);
  fingers(w, 35); wait(w, 0.4);
  expect(read(w, "Tower of blocks")).toBe("1 block");
});

test("a hand puts the next block in, and lets go when both fingers are closed", () => {
  for (const hz of [30, 144]) {
    const w = start(), y = stacker.loader!.place[1];
    fingers(w, 35); wait(w, 2, hz);
    expect(Math.abs(height(w, 1) - y)).toBeLessThan(0.1); // held in its place, with nothing under it
    void w.hub.runToRelativePosition("C", 0, 200, FAST); wait(w, 1, hz);
    expect(w.loader!.given).toBe(1);               // one finger is not enough
    void w.hub.runToRelativePosition("E", 0, 200, FAST); wait(w, 1, hz);
    expect(w.loader!.given).toBe(2);
    expect(Math.abs(height(w, 1) - y)).toBeLessThan(0.2);
  }
});

test("the hand finds the fingers when the robot stands somewhere else", () => {
  const w = start(4);
  fingers(w, 35); wait(w, 2);
  expect(place(w, 1).x).toBeCloseTo(4, 1);
  const t = start(0, Math.PI / 6), way = (M: { elements: number[] }) => Math.atan2(-M.elements[2], M.elements[0]);
  fingers(t, 35); wait(t, 2);
  expect(way(t.bodyMatrix(t.mech.root))).toBeCloseTo(Math.PI / 6, 1);
  expect(way(t.propMatrix(stacker.loader!.blocks[1])!)).toBeCloseTo(Math.PI / 6, 1); // it has turned the block too
});

test("a finger that has gone once round is closed", () => {
  const w = start();
  fingers(w, 35); wait(w, 2);
  void w.hub.runToRelativePosition("C", 360, 1000, FAST); void w.hub.runToRelativePosition("E", 0, 200, FAST); wait(w, 1.5);
  expect(w.loader!.given).toBe(2);
});

test("only blocks that lie flat count as levels", () => {
  const w = start(), [a, b] = stacker.loader!.blocks, tray = new Vector3(0, 5, 0), put = (i: number, y: number, tilt: number) => w.dyn!.hold(i, tray.clone().setY(y), new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), tilt));
  put(a, 5.46, 0); put(b, 6.4, 0); w.frame(1 / 240);
  expect(read(w, "Tower of blocks")).toBe("2 blocks");
  put(b, 6.45, Math.PI / 2); w.frame(1 / 240);     // on its edge
  expect(read(w, "Tower of blocks")).toBe("1 block");
});

test("nobody comes when no program is at work, and everything goes back at a new start", () => {
  const w = start(), pile = height(w, 1);
  fingers(w, 35); run(w, 3);                                     // the program has ended
  expect(height(w, 1)).toBeCloseTo(pile, 1);
  wait(w, 1);                                      // the block is in the hand now
  expect(height(w, 1)).toBeGreaterThan(pile + 2);
  run(w, 1.5);                                     // this one has ended too: the hand puts it back
  expect(height(w, 1)).toBeCloseTo(pile, 1);
  expect(w.loader!.given).toBe(1);
  wait(w, 1);
  w.resetToBuilt(); run(w, 0.5);
  expect(w.loader!.given).toBe(1);
  expect(height(w, 1)).toBeCloseTo(pile, 1);
  expect(Math.abs(height(w, 0) - stacker.loader!.place[1])).toBeLessThan(0.2);
});

test("the tray stays level while it swings, and a finger on the button doesn't push the robot", () => {
  const w = start(), tray = w.mech.bodyOf.get(`${P.findIndex(p => p.part === "frame" && p.args?.l === 7)}:main`)!;
  void w.hub.runToRelativePosition("A", 20, 100, FAST); w.hold(0); run(w, 0.15);
  expect(w.force("B")).toBeGreaterThan(1);
  run(w, 1);
  const e = w.bodyMatrix(tray).elements;
  expect(Math.abs(e[1])).toBeLessThan(0.03);       // its x axis points along the floor
  expect(Math.abs(w.bodyMatrix(w.mech.root).elements[1])).toBeLessThan(0.01);
  expect(e[12]).toBeLessThan(-2.5);                // to the left
});

// Where a block ends up hangs on a hundredth of a hole. How deep it goes in is what throws it off, and that is steady.
test("a block that falls askew doesn't go deep into the tray", () => {
  const w = start(), i = stacker.loader!.blocks[0], lowest = () => {
    const M = w.propMatrix(i)!, [x, y, z] = P[i].pos, at = (a: number, b: number, c: number) => new Vector3(x + a, y + b, z + c).applyMatrix4(M).y;
    return Math.min(...[-1.45, 1.45].flatMap(a => [-0.46, 0.46].flatMap(b => [-1.45, 1.45].map(c => at(a, b, c)))));
  };
  fingers(w, 35); run(w, 0.4); // out of the way
  let deepest = 0;
  for (const [h, deg] of [[0, 0.5], [0.03, 1], [0.06, 1.5], [0.09, 2], [0.12, 2.5], [0.15, 3], [0.18, 3.5], [0.21, 4]]) {
    w.dyn!.hold(i, new Vector3(0, 13.3 + h, 0), new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), deg * Math.PI / 180)); run(w, 0.05, 240);
    w.dyn!.letGo(i);
    let least = Infinity;
    for (let k = 0; k < 108; k++) { w.frame(1 / 240); least = Math.min(least, lowest()); }
    deepest = Math.max(deepest, lowest() - least); // against where it lies in the end
  }
  expect(deepest).toBeLessThan(0.12);
});
