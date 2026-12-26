import { beforeAll, expect, test } from "bun:test";
import { Box3, Matrix4, Vector3 } from "three";
import { ldrawBasis } from "../parts/ldraw";
import { MORE } from "../parts/more";
import { sample, shapesOf } from "../kinematics/collide";
import { Dynamics, loadRapier, robotOptions } from "../sim/dynamics";
import { Saddle } from "../sim/saddle";
import { World } from "../sim/World";
import { strict } from "../verify/strict";
import bull from "./bull";
import type { Placement } from "./types";

const P = bull.placements, step = bull.steps.length - 1;
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => { R = await loadRapier(); });

const make = (p = bull) => {
  const w = new World(p, step, { atStart: true });
  w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, robotOptions(p)));
  return w;
};
/** Let the time go by, with a program that looks at the button (`look`) or doesn't. */
const run = (w: World, seconds: number, { look = false, hz = 60 } = {}) => { for (const end = w.hub.time + seconds; w.hub.time < end - 1e-6;) { if (look) w.hub.force("E"); w.frame(1 / hz); } };
const tip = (w: World, to: number, v: number, seconds: number, o?: { look?: boolean; hz?: number }) => { void w.hub.runToRelativePosition("C", to, v); run(w, seconds, o); };
const read = (w: World, label: string) => bull.readouts!(w).find(r => r.label === label)!.value;

test("the rider stays on a bull that stands still, and on one that rocks gently", () => {
  for (const hz of [30, 60, 144]) {
    const w = make();
    run(w, 1, { hz }); expect(w.saddle!.began).toBeNull();
    for (const a of [10, -10, 10, 0]) tip(w, a, 40, 0.8, { hz });
    expect(w.saddle!.fell).toBeNull(); expect(read(w, "Rider")).toBe("on the bull");
    expect(w.saddle!.tipped.down).toBeCloseTo(-10, 0); expect(w.saddle!.tipped.up).toBeCloseTo(10, 0);
  }
});

test("a steep bull throws the rider off, over the head and over the tail", () => {
  for (const [a, way] of [[60, 1], [-60, -1]]) {
    const w = make();
    tip(w, a, 300, 1.2);
    const s = w.saddle!;
    expect(s.fell).not.toBeNull(); expect(s.stayed(99)).toBeCloseTo(s.fell! - s.began!, 5);
    expect(read(w, "Rider")).toBe(`fell off after ${s.stayed(0).toFixed(1)} s`);
    // it lies on that side
    const at = new Vector3(...P[bull.saddle!.rider].pos), now = at.clone().applyMatrix4(w.bodyMatrix(w.mech.bodyOf.get(`${bull.saddle!.rider}:main`)!));
    expect(Math.sign(now.x - at.x)).toBe(way); expect(now.y).toBeLessThan(at.y - 3);
    w.resetToStart(); expect(w.saddle!.fell).toBeNull(); run(w, 0.5); expect(read(w, "Rider")).toBe("on the bull");
  }
});

test("the record of a ride: when it began, how long it stood still, and when the figure was off", () => {
  const s = new Saddle(), seat = new Vector3(0, 10, 0), at = (deg: number) => new Matrix4().makeRotationZ(deg * Math.PI / 180), slid = (x: number) => new Matrix4().makeTranslation(x, 0, 0);
  let t = 0, tip = 0;
  /** `v` degrees a second for so many seconds. */
  const go = (seconds: number, v: number, x = 0, pressed = false) => { for (let i = 0; i < Math.round(seconds * 100); i++) { t += 0.01; tip += v / 100; s.step(t, at(tip), slid(x), seat, pressed); } };
  go(1, 0); expect(s.began).toBeNull(); expect(s.rests).toEqual([]); // before the ride it may stand as long as it likes
  go(0.5, 20); expect(s.began).toBeCloseTo(1.1, 1); expect(s.moved).toBeCloseTo(1.5, 1); expect(s.now.tip).toBeCloseTo(10, 3);
  go(0.8, 0, 2.9); expect(s.fell).toBeNull();                     // it slides about in the saddle
  expect(s.moved).toBeCloseTo(1.55, 1); expect(s.rests).toEqual([]); // perhaps the ride is over: a rest is one once it moves again
  expect(s.paused(s.moved)).toBe(0); expect(s.paused(t)).toBeCloseTo(0.75, 1);
  go(0.5, -20, 3.1); expect(s.rests.length).toBe(1); expect(s.paused(t)).toBeCloseTo(0.75, 1); expect(s.paused(2)).toBeCloseTo(0.45, 1); expect(s.fell).toBeCloseTo(2.31, 2); expect(s.stayed(t)).toBeCloseTo(1.2, 1);
  go(0.1, 0, 3.1, true); go(2, 0, 3.1); go(0.1, 0, 3.1, true);
  expect(s.presses.length).toBe(2); expect(s.paused(s.presses[0])).toBeCloseTo(0.75, 1); expect(s.paused(t)).toBeGreaterThan(2);
  s.reset(); expect([s.began, s.fell, s.presses.length, s.rests.length]).toEqual([null, null, 0, 0]);
});

test("how long it stays on one side", () => {
  const s = new Saddle(), seat = new Vector3(0, 10, 0);
  let t = 0, tip = 0;
  const to = (deg: number, seconds: number) => { const n = Math.round(seconds * 100), by = (deg - tip) / n; for (let i = 0; i < n; i++) { t += 0.01; tip += by; s.step(t, new Matrix4().makeRotationZ(tip * Math.PI / 180), new Matrix4(), seat, false); } };
  to(0, 5); to(10, 0.5); to(-10, 0.5);                      // the wait before the ride doesn't count
  to(3, 0.5); to(-10, 0.5); to(3, 0.5); to(10, 0.5);        // it goes quite over only at the end
  expect(s.swings.length).toBe(3); [5.21, 5.85, 7.57].forEach((x, i) => expect(s.swings[i]).toBeCloseTo(x, 1)); expect(s.onOneSide(t)).toBeCloseTo(1.7, 1);
  expect(s.onOneSide(5.8)).toBeCloseTo(0.6, 1); expect(s.onOneSide(7)).toBeCloseTo(1.15, 1); // only up to then
  expect(s.onOneSide(t + 4)).toBeCloseTo(4.4, 1);
});

test("a rider who goes with the bull hasn't fallen", () => {
  const w = make();
  // slowly nose up: the tail holds the rider, whose head is then more than 3 holes from where it was
  tip(w, -21, 15, 1.8);
  const { rider } = bull.saddle!, at = new Vector3(...P[rider].pos);
  expect(at.clone().applyMatrix4(w.bodyMatrix(w.mech.bodyOf.get(`${rider}:main`)!)).distanceTo(at)).toBeGreaterThan(3.05);
  expect(w.saddle!.fell).toBeNull();
});

test("turning is measured to both sides, seen from the plate", () => {
  const w = make();
  void w.hub.runToRelativePosition("A", 50, 200); run(w, 1); void w.hub.runToRelativePosition("A", -30, 200); run(w, 1);
  const { left, right } = w.saddle!.turned;
  expect([Math.round(right), Math.round(left)]).toEqual([-50, 30]); // the motor's clockwise is to the right
  void w.hub.runForDegrees("A", 400, 900); run(w, 1.5);             // right round, and a bit
  expect(Math.round(w.saddle!.turned.right)).toBe(-370); expect(Math.round(w.saddle!.now.turn)).toBe(-370); expect(Math.round(w.saddle!.turned.left)).toBe(30);
  expect(Math.abs(w.saddle!.tipped.up)).toBeLessThan(1);
});

test("somebody presses half a second after the fall, if a program looks at the button", () => {
  const w = make(), s = w.saddle!, first = (look: boolean) => { run(w, 0.5, { look }); tip(w, 60, 300, 0.3, { look }); tip(w, 60, 300, 1.7, { look }); return s.presses; };
  const [press] = first(true);
  expect(s.presses.length).toBe(1); expect(press - s.fell!).toBeGreaterThan(0.45); expect(press - s.fell!).toBeLessThan(0.6);
  w.resetToStart();
  expect(first(false)).toEqual([]);                   // nobody looks, so nobody comes
  const late = w.hub.time;
  run(w, 1.5, { look: true }); expect(s.presses.length).toBe(1); // it looks later: now they do, at once
  expect(s.presses[0] - late).toBeLessThan(0.5);
  w.resetToStart(); run(w, 6, { look: true }); expect(s.presses).toEqual([]); // a new run knows nothing of the old fall
  w.resetToStart();
  run(w, 0.2, { look: true }); w.hold(0); run(w, 1, { look: true });
  first(true); expect(s.presses.length).toBe(1);     // whoever uses the page has pressed: no visitor after that
});

test("nobody comes back to press a second time", () => {
  const w = make({ ...bull, cards: { ...bull.cards!, visitors: [[1, 1.4, 0]] } });
  run(w, 2, { look: true }); expect(w.saddle!.presses.length).toBe(1);
  tip(w, 60, 300, 2.5, { look: true }); expect(w.saddle!.fell).not.toBeNull(); expect(w.saddle!.presses.length).toBe(1);
});

test("without a fall somebody presses after 30 seconds", () => {
  const w = make();
  run(w, 29, { look: true, hz: 30 }); expect(w.saddle!.presses).toEqual([]);
  run(w, 2, { look: true, hz: 30 }); expect(w.saddle!.presses.length).toBe(1);
}, 30000);

test("only what is meant to be loose may be loose", () => {
  const parts = P.filter(p => p.step < step || p.prop), loose = (list: Placement[], o?: number[]) => strict(list, { sweeps: [], robot: true, dynamic: true, loose: o }).filter(f => f.rule === "loose" || f.rule === "order").length, rider = bull.loose!;
  expect(loose(parts, rider)).toBe(0);
  expect(loose(parts)).toBe(1);
  // a rider whose head isn't on, and a part of the bull without its pins
  expect(loose(parts.filter(p => !(p.part === "longPin" && p.pos[1] > P[rider[0]].pos[1] + 0.5)), rider)).toBeGreaterThan(0);
  expect(loose(parts.filter(p => !(p.part === "pin" && p.rot?.[1] && p.pos[1] > 10)), rider)).toBe(1);
  // the rider grows piece by piece too: its head before the pins that hold it
  const head = parts.filter(p => p.pos[1] > P[rider[0]].pos[1] + 0.5 && p.part !== "longPin"), legs = P[rider[0]].step;
  expect(loose(parts.map(p => (head.includes(p) ? { ...p, step: legs } : p)), rider)).toBe(1);
  // the head first and the legs apart from it, then the pins that join them: one of the two hangs on nothing
  const pins = parts.filter(p => p.part === "longPin" && p.step > legs);
  expect(pins.length).toBe(2);
  for (const [one, two] of [[legs, legs + 1], [legs + 1, legs]]) expect(loose(parts.map(p => (head.includes(p) ? { ...p, step: one } : pins.includes(p) ? { ...p, step: legs + 2 } : p.step === legs ? { ...p, step: two } : p)), rider)).toBe(1);
  // the order of the other parts is still looked at: the post comes before the pins that hold it
  const post = P.findIndex(p => p.part === "hframe" && p.pos[1] > 7);
  expect(loose(parts.map(p => (p === P[post] ? { ...p, step: 1 } : p)), rider)).toBe(1);
}, 30000);

test("a horn takes up the room it is drawn in", async () => {
  // the drawn shape, as scripts/bake-shapes.ts writes it: a header, then positions as whole numbers
  const buf = Bun.gunzipSync(await Bun.file(new URL("../../public/ldraw/48267.shape", import.meta.url)).bytes()), view = new DataView(buf.buffer, buf.byteOffset), len = view.getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + len))) as { step: number; meshes: { n: number }[] }, basis = ldrawBasis(...MORE.tooth.basis({})), drawn = new Box3(), points: Vector3[] = [];
  for (let i = 0; i < head.meshes[0].n; i++) points.push(new Vector3(...[0, 2, 4].map(k => view.getInt16(4 + len + i * 6 + k, true) / head.step)).applyMatrix4(basis));
  const filled = shapesOf({ part: "tooth", pos: [0, 0, 0], step: 1 }).flatMap(s => sample(s)), solid = new Box3().setFromPoints(filled), tip = (list: Vector3[]) => new Box3().setFromPoints(list.filter(p => p.x > 2.3)).getCenter(new Vector3());
  drawn.setFromPoints(points);
  expect(Math.abs(tip(filled).z - tip(points).z)).toBeLessThan(0.1); // it is curved: the tip is off the middle
  expect(drawn.max.x).toBeCloseTo(2.4, 1); expect(solid.max.x).toBeCloseTo(drawn.max.x, 1);
  expect(solid.min.x).toBeGreaterThanOrEqual(drawn.min.x - 0.01); expect(solid.min.x).toBeLessThan(0);
});

const judge = (k: number, s: Partial<Saddle>, shows = "") => {
  const w = make(), good = { began: 0.1, fell: null, moved: 5, rests: [{ from: 2, to: 2.3 }], swings: [0.2, 1, 2, 3, 4, 5, 6, 7, 8, 9], presses: [], tipped: { down: -12, up: 12 }, turned: { right: -40, left: 40 }, now: { tip: 0, turn: 0 } };
  Object.assign(w.saddle!, good, s); w.hub.matrix = shows;
  return bull.programs[k].check!(w);
};
test("the gentle ride is judged by what the bull did", () => {
  expect(judge(0, {})).toBeUndefined();
  expect(judge(0, { began: null })).toContain("hasn't moved");
  expect(judge(0, { fell: 2.1 })).toBe("The rider fell off after 2.0 seconds.");
  expect(judge(0, { tipped: { down: -12, up: 5 } })).toBe("The bull has only tipped its nose up by 5°. It should be at least 8°.");
  expect(judge(0, { turned: { right: -370, left: 40 } })).toBe("The bull turned 370° away from where it started. More than half a turn winds up the cable of the upper motor.");
  expect(judge(0, { turned: { right: -40, left: 180.4 } })).toBeUndefined();
  expect(judge(0, { turned: { right: -10, left: 40 } })).toContain("turned to the right by 10°");
  expect(judge(0, { now: { tip: 6, turn: 0 } })).toContain("nose points 6° up");
  expect(judge(0, { now: { tip: 0, turn: -20 } })).toContain("turned 20°");
});
test("the wild ride goes on until the button is pressed, and ends soon after", () => {
  expect(judge(1, { presses: [4], fell: 3.5 })).toBeUndefined();
  expect(judge(1, { presses: [4] })).toBeUndefined();             // pressed with the rider still on
  expect(judge(1, { presses: [] })).toContain("before anybody pressed");
  expect(judge(1, { presses: [0.05] })).toContain("before the ride began");
  expect(judge(1, { presses: [4], rests: [{ from: 1, to: 3 }] })).toContain("stood still for 2.0 seconds");
  expect(judge(1, { presses: [1.5] })).toContain("3.5 seconds after the button");
  expect(judge(1, { presses: [3.5], moved: 6, rests: [{ from: 4, to: 5.8 }] })).toBeUndefined(); // it may rest after the press
  expect(judge(1, { presses: [9], moved: 9.5, swings: [1, 2, 7] })).toBe("For 5.0 seconds the bull didn't tip over to the other side by 5° or more.");
  expect(judge(1, { presses: [9], moved: 9.5, swings: [1, 2] })).toContain("For 7.0 seconds");
  expect(judge(1, { presses: [6], moved: 7, swings: [4.6, 5.5] })).toContain("For 4.5 seconds"); // it only turned at first
  expect(judge(1, { presses: [2.5], swings: [] })).toBe("The bull didn't tip by 5° or more before the button was pressed.");
  expect(judge(1, { presses: [2.5], swings: [2.6] })).toContain("didn't tip");
  expect(judge(1, { presses: [4], now: { tip: -9, turn: 0 } })).toContain("9° down");
});
test("the stopwatch shows the time of this ride", () => {
  const s = { presses: [4.3], fell: 3.8, moved: 5 };
  for (const text of ["4.2", "4", "5", "4.2 s", "4.2 seconds", "Time: 4.2"]) expect(judge(2, s, text)).toBeUndefined();
  expect(judge(2, s, "8.1")).toBe("The hub shows 8.1, but the ride lasted 4.2 seconds.");
  expect(judge(2, s, "")).toContain("doesn't show a number"); expect(judge(2, s, "ok")).toContain('shows "ok"'); expect(judge(2, s, "4 2")).toContain("one number");
  expect(judge(2, { ...s, presses: [] }, "4.2")).toContain("before anybody pressed");
});
test("eight seconds count with the rider on and a bull that bucks", () => {
  const s = { moved: 8.8 };
  expect(judge(3, s)).toBeUndefined();
  expect(judge(3, { ...s, fell: 6.1 })).toBe("The rider fell off after 6.0 seconds.");
  expect(judge(3, { moved: 6.1 })).toContain("only 6.0 seconds");
  expect(judge(3, { moved: 14, rests: [{ from: 8.4, to: 13 }] })).toBeUndefined(); // the eight seconds are over
  expect(judge(3, { ...s, rests: [{ from: 3, to: 6 }] })).toContain("stood still");
  expect(judge(3, { ...s, swings: [1, 2, 3, 4] })).toContain("For 4.1 seconds");
  expect(judge(3, { ...s, tipped: { down: -7, up: 12 } })).toContain("7° nose down");
  expect(judge(3, { ...s, now: { tip: 0, turn: 50 } })).toContain("turned 50°");
});
