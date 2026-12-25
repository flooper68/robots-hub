import { beforeAll, expect, test } from "bun:test";
import { Matrix4, Vector3 } from "three";
import { Dynamics, loadRapier, robotOptions } from "../sim/dynamics";
import { Pan } from "../sim/pan";
import { World } from "../sim/World";
import scale, { THINGS } from "./scale";

const step = scale.steps.length - 1, P = scale.placements;
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => { R = await loadRapier(); });

function make(rubs = scale.rubs) {
  const w = new World(scale, step, { atStart: true });
  w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, { ...robotOptions(scale), rubs }));
  return w;
}
const lean = (w: World) => w.tilt()[1];
const run = (w: World, seconds: number, each = () => {}, hz = 60) => { for (const end = w.hub.time + seconds; w.hub.time < end;) { each(); w.frame(1 / hz); } };
/** How far it still swings to and fro. */
const swing = (w: World) => { let lo = Infinity, hi = -Infinity; run(w, 2, () => { lo = Math.min(lo, lean(w)); hi = Math.max(hi, lean(w)); }); return hi - lo; };
const turn = (w: World, deg: number) => { void w.hub.runToRelativePosition("B", deg, 100); run(w, 4); };
/** A program at work that reads the tilt, as long as it runs. */
const reading = (w: World) => () => { if (!w.hub.busy) void w.hub.sleep(50); w.hub.tilt(); };

test("a pin that rubs brings the scale to rest, and one that doesn't lets it swing on", () => {
  const rubs = make(), free = make([]);
  run(rubs, 5); run(free, 5);
  expect(swing(rubs)).toBeLessThan(0.3);
  expect(swing(free)).toBeGreaterThan(5);
});
test("only a hinge can rub", () => { expect(() => make([[P.findIndex(p => p.part === "pin"), 0.2]])).toThrow("no hinge"); });

test("empty it is level with the arm at 33 degrees, and every gram takes about 2.5 degrees", () => {
  for (const [k, t] of [[null, { grams: 0 }], ...THINGS.map((t, k) => [k, t] as const)] as const) {
    const w = make();
    w.pan!.put(k); turn(w, 33 - 2.5 * t.grams);
    expect(w.pan!.on).toBe(k);
    expect(Math.abs(lean(w))).toBeLessThan(0.4);
  }
});
test("a gram more tips it to the side of the tray", () => {
  const w = make();
  w.pan!.put(0); turn(w, 33);
  expect(lean(w) / THINGS[0].grams).toBeGreaterThan(0.6);
});

test("visitors come only while a program reads how the hub leans, and wait until it is at rest", () => {
  const w = make();
  run(w, 8);
  expect(w.pan!.chosen).toBe(null);
  const busy = make();
  run(busy, 8, () => { if (!busy.hub.busy) void busy.hub.sleep(50); });
  expect(busy.pan!.chosen).toBe(null);
  const seen: (number | null)[] = [];
  w.resetToStart(); run(w, 40, () => { reading(w)(); const c = w.pan!.on; if (seen.at(-1) !== c) seen.push(c); });
  expect(seen).toEqual([null, 0, null, 1, null, 2, null]);
  expect(w.pan!.was).toEqual([0, 1, 2]);
  // nobody comes any more once the program has ended
  const ended = make();
  run(ended, 40, () => { if (ended.pan!.was.length < 1) reading(ended)(); });
  expect(ended.pan!.was).toEqual([0]);
  expect(ended.pan!.on).toBe(0);
  // after a new start they wait until the new program reads the lean
  ended.resetToStart(); run(ended, 8, () => { if (!ended.hub.busy) void ended.hub.sleep(50); });
  expect(ended.pan!.chosen).toBe(null);
}, 30000);
test("a visitor waits as long as the motor turns, and as long as the pan swings", () => {
  const pan = () => new Pan(scale.pan!), w = make(), at = new Matrix4(), wait = (p: Pan, motor: (t: number) => number, spin: number) => { for (let t = 0; t < 2; t += 1 / 60) p.step(1 / 60, true, { B: motor(t) }, w.dyn!, at, spin); return p.chosen; };
  expect(wait(pan(), () => 0, 0)).toBe(0);
  expect(wait(pan(), t => 10 * t, 0)).toBe(null);
  expect(wait(pan(), () => 0, 5)).toBe(null);
});
test("a new start puts everything back, also what is in the hand, and visitors begin again", () => {
  const w = make(), places = () => scale.pan!.things.map(t => w.dyn!.propAt(t.at)), home = places();
  for (const seconds of [0.5, 2]) { // in the hand, on the tray
    w.pan!.put(1); run(w, seconds, reading(w));
    expect(w.pan!.chosen).toBe(1);
    w.resetToStart();
    expect([w.pan!.on, w.pan!.chosen, w.pan!.was]).toEqual([null, null, []]);
    places().forEach((p, k) => expect(p.distanceTo(home[k])).toBeLessThan(0.01));
    run(w, 1, reading(w));
    expect(w.pan!.chosen).toBe(null);
  }
  run(w, 40, reading(w));
  expect(w.pan!.was).toEqual([0, 1, 2]);
  w.resetToStart(); run(w, 40, reading(w));
  expect(w.pan!.was).toEqual([0, 1, 2]);
}, 30000);
test("the hand carries things over the side of the tray, not through it", () => {
  const w = make(), tray = scale.pan!.on, body = w.mech.bodyOf.get(`${tray}:main`)!, place = new Vector3(...scale.pan!.place);
  // each thing goes on when the empty scale is level, and comes off when it is level with that thing
  for (const [k, off] of [[0, 13], [1, -21], [2, 3]]) for (const [want, arm] of [[k, 33], [null, off], [k, 0], [null, 0]] as [number | null, number][]) {
    turn(w, arm); run(w, 3);
    w.pan!.put(want);
    run(w, 1.2, () => {
      // from the place on the tray, as the tray stands now: the block is 4 wide, the tray 5 by 11 with its rails
      const d = w.dyn!.propAt(scale.pan!.things[k].at).applyMatrix4(w.bodyMatrix(body).clone().invert()).sub(place);
      if (Math.abs(d.x) < 4.4 && Math.abs(d.z) < 7.4) expect(d.y).toBeGreaterThan(-0.3);
    });
    run(w, 3);
  }
}, 30000);
test("what is on the tray goes back before the next thing comes, and visitors stay away from somebody's own things", () => {
  const w = make(), at = (k: number) => w.dyn!.propAt(scale.pan!.things[k].at), home = at(1);
  w.pan!.put(1); run(w, 2, reading(w));
  expect(w.pan!.on).toBe(1); expect(at(1).y).toBeGreaterThan(12);
  w.pan!.put(2); run(w, 0.5, reading(w));
  expect(w.pan!.on).toBe(null);
  run(w, 2.5, reading(w));
  expect(w.pan!.on).toBe(2); expect(at(1).distanceTo(home)).toBeLessThan(0.1);
  run(w, 12, reading(w));
  expect(w.pan!.on).toBe(2);
  w.pan!.put(null); run(w, 12, reading(w));
  expect(w.pan!.chosen).toBe(null);
  expect(w.pan!.was).toEqual([1, 2]);
}, 30000);
