import { expect, test } from "bun:test";
import { World } from "../sim/World";
import { bus, delivered, every, onRequest, whereWaiting } from "./bus";

const make = () => { const w = new World(bus, bus.steps.length - 1, { atStart: true }); w.resetToStart(); return w; };
const run = (w: World, s: number, each?: () => void) => { for (let k = 0; k < s * 60; k++) { w.frame(1 / 60); each?.(); } };
/** The motor's angle at which the door stands at a stop: a wheel 7 holes across rolls 22 holes in one turn. */
const at = (stop: number, off = 0) => ((bus.riders!.stops[stop][0] - bus.riders!.door.at[0] + off) / (7 * Math.PI)) * 360;
/** Drives there at about 25 cm/s. */
const drive = (w: World, to: number, each?: () => void) => { let a = w.hub.angles().A ?? 0; while (a < to) { a = Math.min(to, a + 8); w.setMotor("A", a); w.frame(1 / 60); each?.(); } };
const door = (w: World, deg: number) => w.setMotor("B", deg);
const serve = (w: World, stop: number, s = 3.5) => { drive(w, at(stop)); door(w, 70); run(w, s); door(w, 0); run(w, 0.2); };
const ride = (w: World, stops: number[]) => { for (const s of stops) serve(w, s); return w; };
/** The programs take less than 120 mm for somebody who waits. */
const sees = (w: World) => { const mm = w.distance("E"); return mm > 0 && mm < 120; };
const what = (w: World) => w.riders!.was.map(x => `${x.who} ${x.what} ${x.stop + 1}`);

test("passengers get on when the bus stands at their stop with its door open, and at no other time", () => {
  const w = make(), r = w.riders!;
  expect(r.waiting(0)).toEqual([0, 1]);
  drive(w, at(0)); run(w, 1); expect(what(w)).toEqual([]); // the door is shut
  door(w, 40); run(w, 3); expect(what(w)).toEqual([]); expect(w.riders!.halts).toEqual([]); expect(w.riders!.stood).toEqual([0]); // and half open is not open
  door(w, 70); run(w, 2.5); expect(what(w)).toEqual(["0 on 1", "1 on 1"]); expect(r.aboard).toEqual([0, 1]); expect(r.waiting(0)).toEqual([]);
  const far = make(); drive(far, at(0, -4)); door(far, 70); run(far, 3); expect(what(far)).toEqual([]); expect(far.riders!.halts).toEqual([]); // 3 cm short of the stop
  const passes = make(); door(passes, 70); drive(passes, at(1)); expect(what(passes)).toEqual([]); // it never stood there
});

test("who is through the door counts as on board, or not, before they have walked to their place", () => {
  const w = ride(make(), [0]), r = w.riders!, onBoard = () => [0, 1, 2].filter(i => r.was.filter(x => x.who === i).at(-1)?.what === "on");
  drive(w, at(1)); door(w, 70); run(w, 1, () => expect(r.aboard).toEqual(onBoard())); door(w, 0); run(w, 0.2);
  drive(w, at(2)); door(w, 70); run(w, 3, () => expect(r.aboard).toEqual(onBoard())); expect(onBoard()).toEqual([1]);
  const first = make(), f = first.riders!; drive(first, at(0)); door(first, 70); run(first, 3, () => expect(f.aboard).toHaveLength(f.was.length)); expect(f.aboard).toEqual([0, 1]);
});

test("who is still in the door when it shuts, or when the bus leaves, goes back and waits", () => {
  for (const leave of [(w: World) => door(w, 0), (w: World) => drive(w, at(0) + 60)]) {
    const w = make(); drive(w, at(0)); door(w, 70); run(w, 0.5); expect(w.riders!.pose(0)!.at.z).toBeLessThan(13);
    leave(w); run(w, 1);
    expect(what(w)).toEqual([]); expect(w.riders!.waiting(0)).toEqual([0, 1]); expect(w.riders!.pose(0)!.at.z).toBeCloseTo(14.5, 3);
  }
});

test("passengers ride along, and press the button once on the way to their own stop", () => {
  const w = make(), r = w.riders!, seat = () => r.pose(1)!.at.x - w.bodyMatrix(w.mech.root).elements[12];
  serve(w, 0); const sat = seat(), felt: number[] = []; let max = 0, down = false;
  const feel = () => { const n = w.force("F"); max = Math.max(max, n); if (n > 1 && !down) felt.push(w.bodyMatrix(w.mech.root).elements[12]); down = n > 1; };
  drive(w, at(1, 1), feel); expect(felt).toEqual([]); // nobody wants to get off at stop 2
  drive(w, at(2, -8), feel); expect(felt).toHaveLength(1); expect(max).toBeGreaterThan(3); expect(r.asked).toEqual([2]);
  serve(w, 2); expect(what(w)).toEqual(["0 on 1", "1 on 1", "0 off 3"]);
  expect(seat()).toBeCloseTo(sat, 3); expect(r.aboard).toEqual([1]);
  down = false; drive(w, at(3, -4), feel); expect(felt).toHaveLength(2); expect(r.asked).toEqual([2, 3]);
});

test("even from the farthest place somebody gets to the button before the next stop, with the motor at full speed", () => {
  for (const who of [0, 1, 2]) {
    const w = make(), r = w.riders!; r.nextFrom(2); for (const i of [0, 1, 2]) r.trips[i].to = i === who ? 1 : 3;
    serve(w, 0, 4); let felt = false, a = w.hub.angles().A!;
    while (a < at(1, -1)) { a += 1110 / 60; w.setMotor("A", a); w.frame(1 / 60); felt ||= w.force("F") > 1; }
    expect([who, felt]).toEqual([who, true]);
  }
});

test("the distance sensor sees who waits, and not who has got off", () => {
  const w = make(); drive(w, at(0)); expect(w.distance("E")).toBeGreaterThan(50); expect(w.distance("E")).toBeLessThan(80);
  door(w, 70); run(w, 3); expect(sees(w)).toBe(false);
  drive(w, at(1)); expect(sees(w)).toBe(false);
  serve(w, 2); expect(sees(w)).toBe(false);
  // nor the signs, on the whole way
  const w2 = ride(make(), [0]); let near = false; drive(w2, at(3), () => { near ||= sees(w2); }); expect(near).toBe(false);
});

test("at the last stop everybody gets off, and nobody gets on", () => {
  const w = ride(make(), [0, 3]);
  expect(what(w).slice(2)).toEqual(["0 off 4", "1 off 4"]); run(w, 3); expect(w.riders!.aboard).toEqual([]);
  expect(delivered(w)).toBe("The red passenger wanted to get off at stop 3, and got off at stop 4.");
});

test("the buttons choose the stops, and a new start keeps the choice", () => {
  const w = make(), r = w.riders!, red = () => [r.trips[0].from, r.trips[0].to];
  expect(r.changed).toBe(false); r.nextTo(0); expect(red()).toEqual([0, 3]); r.nextTo(0); expect(red()).toEqual([0, 1]);
  r.nextFrom(0); expect(red()).toEqual([1, 2]); r.nextFrom(0); expect(red()).toEqual([2, 3]); r.nextFrom(0); expect(red()[0]).toBeNull();
  expect(r.pose(0)).toBeNull(); r.nextTo(0); expect(red()).toEqual([null, 3]);
  w.resetToStart(); expect(red()[0]).toBeNull(); expect(r.changed).toBe(true);
  r.back(); expect(red()).toEqual([0, 2]); expect(r.changed).toBe(false);
  // whoever is on the bus already rides on as they chose before
  serve(w, 0); r.nextTo(0); expect(r.trip(0)).toEqual({ from: 0, to: 2 }); serve(w, 2); expect(what(w)[2]).toBe("0 off 3");
  w.resetToStart(); expect(r.trip(0)).toEqual({ from: 0, to: 3 }); expect(r.was).toEqual([]); expect(r.halts).toEqual([]);
});

test("three passengers fit in, each in a place of their own", () => {
  const w = make(), r = w.riders!; r.nextFrom(2); serve(w, 0, 4);
  expect(r.aboard).toEqual([0, 1, 2]); const p = r.aboard.map(i => r.pose(i)!.at);
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) expect(p[a].distanceTo(p[b])).toBeGreaterThan(2.2);
});

test("those who get off go first, and the next one gets on as soon as they are through the door", () => {
  const w = make(), r = w.riders!; for (let k = 0; k < 3; k++) r.nextFrom(2); // violet waits at stop 3
  serve(w, 0); serve(w, 2, 2.6);
  expect(what(w).slice(2)).toEqual(["0 off 3", "2 on 3"]); run(w, 2); expect(r.aboard).toEqual([1, 2]);
});

test("who is through the door stays on that side when the bus leaves at once", () => {
  const w = make(), r = w.riders!; serve(w, 0); drive(w, at(2)); door(w, 70); while (what(w).length < 3) w.frame(1 / 60);
  const x = r.pose(0)!.at.x; drive(w, at(3)); run(w, 1);
  expect(what(w)).toEqual(["0 on 1", "1 on 1", "0 off 3"]); expect(r.pose(0)!.at.x).toBeLessThan(x); expect(r.pose(0)!.at.z).toBeGreaterThan(20);
  const on = make(); drive(on, at(0)); door(on, 70); while (!what(on).length) on.frame(1 / 60);
  drive(on, at(1)); expect(what(on)).toEqual(["0 on 1"]); expect(on.riders!.aboard).toEqual([0]); expect(on.riders!.waiting(0)).toEqual([1]);
});

test("the checks look at where the bus stood and who got off where", () => {
  const all = ride(make(), [0, 1, 2, 3]), asked = ride(make(), [0, 2, 3]), seen = ride(make(), [0, 3]);
  expect(every(all)).toBeUndefined(); expect(every(asked)).toBe("The bus hasn't stood at stop 2 with its door open."); expect(every(seen)).toContain("stop 2");
  expect(whereWaiting(seen)).toBeUndefined(); expect(whereWaiting(asked)).toBe("The bus stopped at stop 3, where nobody waited."); expect(whereWaiting(all)).toContain("stop 2");
  expect(onRequest(asked)).toBeUndefined(); expect(onRequest(all)).toBe("The bus stopped at stop 2, where nobody wanted to get on or off."); expect(onRequest(seen)).toContain("The red passenger wanted");
  // it drove just as far, but didn't stop anywhere, or didn't get to the end
  const past = make(); drive(past, at(3)); for (const check of [every, whereWaiting, onRequest]) expect(check(past)).toBeDefined();
  const short = ride(make(), [0, 2]); expect(whereWaiting(short)).toBeDefined(); expect(onRequest(short)).toBe("The green passenger is still on the bus.");
  expect(onRequest(make())).toBe("The red passenger still waits at stop 1.");
});

test("the checks go by what somebody chose", () => {
  const w = make(), r = w.riders!; r.nextFrom(0); r.nextFrom(1); r.nextFrom(1); // red 2 to 3, green 3 to 4
  expect(whereWaiting(ride(w, [1, 2, 3]))).toBeUndefined(); expect(onRequest(w)).toBeUndefined(); expect(every(w)).toContain("stop 1");
  const none = make(); for (const k of [0, 1]) while (none.riders!.trips[k].from !== null) none.riders!.nextFrom(k);
  ride(none, [3]); for (const check of [whereWaiting, onRequest]) expect(check(none)).toContain("Everybody stays at home");
});

test("a choice counts at once until the bus has moved, however long it has stood there", () => {
  const w = make(), r = w.riders!; run(w, 1); r.nextFrom(2); run(w, 0.1);
  expect(r.later).toBe(false); expect(r.pose(2)).not.toBeNull(); serve(w, 0, 4); expect(r.aboard).toEqual([0, 1, 2]);
});

test("a choice made during the ride counts from the next start, for the passengers and for the checks", () => {
  for (const [stops, check] of [[[0, 1, 2, 3], every], [[0, 3], whereWaiting], [[0, 2, 3], onRequest]] as const) {
    const w = make(), r = w.riders!; ride(w, stops.slice(0, 1)); expect(r.later).toBe(false);
    r.nextFrom(2); expect(r.later).toBe(true); expect(r.pose(2)).toBeNull(); // violet, from home to stop 1
    ride(w, stops.slice(1)); expect(check(w)).toBeUndefined();
    w.resetToStart(); expect(r.later).toBe(false); expect(r.pose(2)).not.toBeNull(); expect(r.trip(2).from).toBe(0);
  }
});

test("the bus may not stand at a stop that nobody needs, even with its door shut", () => {
  const stands = (w: World, stop: number) => { drive(w, at(stop)); run(w, 0.5); return w; };
  const seen = make(); ride(seen, [0]); stands(seen, 1); ride(seen, [3]); expect(whereWaiting(seen)).toBe("The bus stopped at stop 2, where nobody waited.");
  const asked = make(); ride(asked, [0]); stands(asked, 1); ride(asked, [2, 3]); expect(onRequest(asked)).toBe("The bus stopped at stop 2, where nobody wanted to get on or off.");
});

test("on request the door may stay shut at a last stop that nobody needs", () => {
  const w = make(), r = w.riders!; for (const k of [0, 1]) while (r.trips[k].to !== 1) r.nextTo(k);
  ride(w, [0, 1]); drive(w, at(3)); run(w, 0.5); expect(onRequest(w)).toBeUndefined(); expect(whereWaiting(w)).toBe("The bus hasn't stood at stop 4 with its door open.");
});

test("after a new start the button is pressed again, and whoever turned back at the door gets a seat like the others", () => {
  const w = make(), r = w.riders!; ride(w, [0, 2]); expect(r.asked).toEqual([2]); w.resetToStart(); expect(r.asked).toEqual([]); expect(r.stood).toEqual([]); ride(w, [0, 2]); expect(r.asked).toEqual([2]);
  // all three turned back at the door because it shut, and there is still a seat for all three
  const b = make(), q = b.riders!; q.nextFrom(2); drive(b, at(0)); door(b, 70); run(b, 0.95); expect(q.was).toEqual([]); door(b, 0); run(b, 1); expect(q.waiting(0)).toEqual([0, 1, 2]);
  door(b, 70); run(b, 4); expect(q.aboard).toEqual([0, 1, 2]); expect(new Set(q.aboard.map(k => q.pose(k)!.at.x.toFixed(1))).size).toBe(3);
});

test("\"every stop\" also asks whether everybody got off, and those who wait stand clear of each other", () => {
  const w = make(), r = w.riders!; for (let k = 0; k < 2; k++) r.nextFrom(2); // violet waits at stop 2
  serve(w, 0); serve(w, 1, 0.3); serve(w, 2); serve(w, 3); expect(r.halts).toEqual([0, 1, 2, 3]); expect(every(w)).toBe("The violet passenger still waits at stop 2.");
  const all = make(), a = all.riders!; a.nextFrom(2); const p = [0, 1, 2].map(i => a.pose(i)!.at);
  for (const [i, j] of [[0, 1], [1, 2]]) expect(p[i].distanceTo(p[j])).toBeGreaterThan(2.2);
});
