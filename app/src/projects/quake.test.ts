import { beforeAll, expect, test } from "bun:test";
import { Matrix4, Vector3 } from "three";
import { Dynamics, loadRapier, robotOptions } from "../sim/dynamics";
import { Towers } from "../sim/towers";
import { World } from "../sim/World";
import robot from "./quake";

const P = robot.placements, step = robot.steps.length - 1;
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => { R = await loadRapier(); });

const make = () => {
  const w = new World(robot, step, { atStart: true });
  w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, robotOptions(robot)));
  return w;
};
/** Shakes the table like a program: each entry is a speed and for how many seconds. Speed 0 is a rest in the middle. */
const shake = (quake: [speed: number, seconds: number][], { hz = 60, each = (_: World) => {} } = {}) => {
  const w = make();
  void w.hub.sleep(1e6); // the program is at work
  for (const [v, s] of quake) {
    if (v) w.hub.run("B", v); else void w.hub.runToRelativePosition("B", 360 * Math.round((w.hub.angles().B ?? 0) / 360), 200);
    for (const end = w.hub.time + s; w.hub.time < end - 1e-6;) { w.frame(1 / hz); each(w); }
  }
  return w;
};
const table = P.findIndex(p => p.part === "frame" && p.pos[1] > 3);
const where = (w: World, i: number) => new Vector3(...P[i].pos).applyMatrix4(w.bodyMatrix(w.mech.bodyOf.get(`${i}:main`)!));
const [small, harder, long] = robot.programs.map(p => (w: World) => p.check!(w));

test("the table goes about 2 holes to each side and stays level", () => {
  const at: Vector3[] = [], tilts: number[] = [];
  shake([[180, 2.5]], { each: w => { at.push(where(w, table)); tilts.push(new Vector3(0, 1, 0).transformDirection(w.bodyMatrix(w.mech.bodyOf.get(`${table}:main`)!)).y); } });
  const x = at.map(p => p.x - P[table].pos[0]), y = at.map(p => p.y - P[table].pos[1]);
  const right = Math.max(...x), left = -Math.min(...x);
  expect((left + right) / 2).toBeCloseTo(2, 1); expect(Math.abs(left - right)).toBeLessThan(0.5);
  expect(Math.min(...tilts)).toBeGreaterThan(0.9999);
  expect(Math.min(...y)).toBeGreaterThan(-0.5); // it swings on legs, so it comes down a little at the ends
});

test("the tall tower falls first, and only from 600 degrees a second, at any speed of the screen", () => {
  for (const hz of [30, 60, 144]) {
    expect(shake([[500, 4]], { hz }).towers!.fell).toEqual([null, null, null]);
    const [tall, ...others] = shake([[600, 3]], { hz }).towers!.fell;
    expect(tall).toBeGreaterThan(0.5); expect(tall).toBeLessThan(3); expect(others).toEqual([null, null]);
  }
}, 60000);
test("shaken harder the tall one falls sooner, and the other two slide about before they fall", () => {
  const w = shake([[800, 5]]), [tall, ...others] = w.towers!.fell, slid = (k: number) => where(w, robot.loose![k]).x - where(w, table).x - (P[robot.loose![k]].pos[0] - P[table].pos[0]);
  expect(tall).toBeLessThan(1.3); expect(others).toEqual([null, null]);
  expect(Math.abs(slid(1))).toBeGreaterThan(1); expect(Math.abs(slid(2))).toBeGreaterThan(1);
  expect(shake([[1000, 6]]).towers!.fell).not.toContain(null);
});

test("the record of the towers: when each one fell, and how far it leans", () => {
  const t = new Towers([new Vector3(3, 7, 0), new Vector3(-3, 7, 0)]), I = new Matrix4(), lean = (deg: number) => new Matrix4().makeTranslation(-3, 7, 0).multiply(new Matrix4().makeRotationZ((deg * Math.PI) / 180)).multiply(new Matrix4().makeTranslation(3, -7, 0)); // on its foot
  t.step(1, [I, lean(-30)]); expect(t.fell).toEqual([null, null]); expect(t.leans[1]).toBeCloseTo(30, 6);
  t.step(2, [I, new Matrix4().makeRotationY(2)]); expect(t.leans[1]).toBeCloseTo(0, 4); // turned on the spot isn't leaning
  t.step(2.5, [new Matrix4().makeTranslation(9, 0, 0), I]); expect(t.fell).toEqual([null, null]); // so is sliding
  t.step(2.7, [I, lean(40)]); expect(t.fell).toEqual([null, null]); // it may still come back
  t.step(3, [I, lean(50)]); expect(t.fell).toEqual([null, 3]);
  t.step(4, [new Matrix4().makeTranslation(9, -2.5, 0), I]); expect(t.fell).toEqual([4, 3]); // over the edge, and it stays fallen
  t.reset(); expect(t.fell).toEqual([null, null]); expect(t.leans).toEqual([0, 0]);
});
test("a new start stands the towers up again, and a half-built model has no record", () => {
  const w = shake([[800, 3]]), read = () => robot.readouts!(w).map(r => r.value);
  expect(read()[0]).toMatch(/^fell after \d\.\d s$/); expect(read().slice(1)).toEqual(["stands", "stands"]);
  w.resetToStart(); expect(w.towers!.fell).toEqual([null, null, null]); expect(read()).toEqual(["stands", "stands", "stands"]);
  expect(new World(robot, 3, { atStart: true }).towers).toBeNull();
});

test("the sensor sees the tall tower wherever the table is, and nothing once it has fallen", () => {
  const seen: number[] = [];
  shake([[180, 3]], { each: w => seen.push(w.distance("A")) });
  expect(Math.min(...seen)).toBeGreaterThan(60); expect(Math.max(...seen)).toBeLessThan(190);
  const w = shake([[700, 3]]), mm = w.distance("A");
  expect(w.towers!.fell[0]).not.toBeNull(); expect(mm === -1 || mm > 200).toBe(true);
});

test("small quake: long enough, everything stands, and back in the middle", () => {
  expect(small(shake([[400, 6], [0, 3]]))).toBeUndefined();
  expect(small(shake([[400, 3], [0, 3]]))).toMatch(/^The motor made only [34] whole turns\. It should make at least 5\.$/);
  expect(small(shake([[0, 1]]))).toBe("The motor made no whole turn. It should make at least 5.");
  expect(small(shake([[400, 6.2]]))).toMatch(/^At the end the motor is \d+° from its zero, so the table isn't in the middle\.$/);
  expect(small(shake([[700, 4], [0, 3]]))).toMatch(/^The tall tower fell after \d\.\d s\.$/);
});

/**
 * A run written down without the physics, for the rules of the checks: the same list as for `shake`, the motor speeds
 * up and slows down by 1000 degrees a second in each second, and `fell` says when each tower falls.
 */
const told = (quake: [speed: number, seconds: number][], ...fell: (number | null)[]) => {
  const w = new World(robot, step, { atStart: true }), DT = 1 / 60;
  let t = 0, a = 0, v = 0;
  w.trail!.step(0, { B: 0 });
  for (const [speed, s] of quake) {
    const goal = 360 * Math.ceil(a / 360);
    for (const end = t + s; t < end - 1e-6;) {
      const want = speed || (a < goal - 1e-6 ? 200 : 0);
      v = Math.max(v - 1000 * DT, Math.min(v + 1000 * DT, want)); t += DT; a = speed ? a + v * DT : Math.min(goal, a + v * DT);
      w.trail!.step(t, { B: a });
    }
  }
  w.towers!.fell = [0, 1, 2].map(k => fell[k] ?? null);
  return w;
};
const UP: [number, number][] = [[200, 2], [300, 2], [400, 2], [500, 2]]; // 8 seconds
test("harder and harder: from gentle to the fall, and then an end", () => {
  expect(harder(told([...UP, [600, 1.5], [0, 2]], 9.4))).toBeUndefined();
  expect(harder(told([...UP, [700, 1.5], [0, 2]], 9.4))).toBeUndefined();
  expect(harder(told([...UP, [600, 1.5], [0, 2]], 9.4, null, 9.8))).toBe("The broad tower fell after 9.8 s.");
  // a rest between the levels, and short levels that hardly reach their speed
  expect(harder(told([[300, 2], [0, 1], [400, 2], [0, 1], [500, 2], [0, 1], [600, 1.5], [0, 2]], 10.3))).toBeUndefined();
  expect(harder(told([[300, 2], [0, 1], [500, 2], [0, 1], [300, 2], [0, 1], [600, 1.5], [0, 2]], 10.3))).toMatch(/^The table shook less hard in turn [56] than before\./);
  expect(harder(told([...UP, [600, 1], [690, 1.5], [0, 2]], 10.3))).toBeUndefined();
  expect(harder(told([...UP, [600, 1], [780, 1.5], [0, 2]], 10.3))).toMatch(/^The tall tower fell at 7[78]\d degrees a second\. Make smaller steps/);
  expect(harder(told([[0, 1]]))).toBe("The table hasn't shaken for a whole turn of the motor.");
  expect(harder(told([...UP, [0, 2]]))).toBe("The tall tower is still standing. The motor never turned faster than 500 degrees a second.");
  expect(harder(told([[700, 1.5], [0, 2]], 1.4))).toMatch(/^The tall tower fell in turn 3 of the motor\. Start more gently/);
  expect(harder(told([[460, 4], [530, 3], [0, 2]], 6.9))).toMatch(/^The table shook almost as hard at the start as at the end\. Start more gently/);
  expect(harder(told([[500, 2], [300, 3], [700, 2], [0, 2]], 6.9))).toMatch(/^The table shook less hard in turn [34] than before\./);
  expect(harder(told([[300, 3], [500, 2], [900, 1.2], [0, 2]], 6.1))).toBe("The tall tower fell at 900 degrees a second. Make smaller steps, or wait longer at each: it should fall at 700 or less.");
  expect(harder(told([...UP, [600, 4], [0, 2]], 9.4))).toMatch(/^The table went on for [45]\.\d turns after the tall tower had fallen\. It should be 3 at most\.$/);
});

test("long or hard: a gentle one first, then a short quake that is harder", () => {
  expect(long(told([[450, 9], [0, 3], [700, 2], [0, 2]], 13.2))).toBeUndefined();
  expect(long(told([[400, 9], [0, 3], [700, 2], [0, 2]], 13.2))).toBeUndefined();
  expect(long(told([[450, 9], [0, 3], [700, 2], [0, 2]], 9.6))).toBe("The tall tower fell after 9.6 s, while the table stood still. It should fall in the second quake.");
  expect(long(told([[0, 1]]))).toBe("The table hasn't shaken yet.");
  expect(long(told([[700, 3], [0, 3]], 1.2))).toMatch(/^The tall tower fell after 1\.\d s of the first quake\./);
  expect(long(told([[450, 6], [0, 3], [700, 2], [0, 2]], 10.2))).toMatch(/^The first quake was at 400 degrees a second or more for 5\.\d s\. It should be at least 8\.$/);
  expect(long(told([[300, 12], [0, 3], [700, 2], [0, 2]], 16.2))).toBe("The first quake was at 400 degrees a second or more for 0.0 s. It should be at least 8.");
  expect(long(told([[450, 9], [0, 3]]))).toBe("There was only one quake. Let the table stand still for a second, and then shake it again.");
  expect(long(told([[450, 9], [0, 3], [450, 3], [0, 2]]))).toBe("The tall tower is still standing. The second quake should be harder.");
  expect(long(told([[450, 9], [0, 3], [450, 4], [700, 2], [0, 2]], 17.2))).toBe("The second quake needed 5.2 s to make the tall tower fall. It should be 3 at most.");
  expect(long(told([[450, 9], [0, 3], [1000, 7], [0, 2]], 13.1, 15.5, 17))).toBe("The low tower fell after 15.5 s.");
});

test("each limit that a goal or a message names, from both sides", () => {
  const ends = (a: number, w = told([[400, 6], [0, 2]])) => { w.hub.angles = () => ({ B: a }); return small(w); };
  expect(ends(2160 + 8)).toBeUndefined(); expect(ends(2160 + 14)).toContain("14° from its zero");
  const turned = (s: number) => { const w = told([[360, s], [0, 2]]); w.hub.angles = () => ({ B: 0 }); return small(w); };
  expect(turned(4.5)).toBeUndefined(); expect(turned(3.5)).toBe("The motor made only 4 whole turns. It should make at least 5.");
  { const w = told([[-360, 4.5]]); w.hub.angles = () => ({ B: 0 }); expect(small(w)).toBe("The motor made only 4 whole turns. It should make at least 5."); }
  // three turns after the fall
  expect(harder(told([...UP, [600, 3.1]], 9.4))).toBeUndefined(); expect(harder(told([...UP, [600, 3.35]], 9.4))).toContain("went on for 3.");
  // a fifth faster at the end, a tenth slower in between, slower little by little, and the fall in the fourth turn
  expect(harder(told([[500, 3], [600, 1.6], [0, 2]], 4.45))).toBeUndefined();
  expect(harder(told([[300, 2], [500, 2], [470, 2], [600, 1.5], [0, 2]], 7.4))).toBeUndefined();
  expect(harder(told([[300, 2], [500, 2], [400, 2], [600, 1.5], [0, 2]], 7.4))).toContain("shook less hard");
  expect(harder(told([...[480, 445, 410, 380, 350, 320].map((v): [number, number] => [v, 1.6]), [600, 1.5], [0, 2]], 11))).toContain("shook less hard");
  expect(harder(told([[300, 1.8], [450, 1.5], [600, 0.8], [0, 2]], 3.6))).toBeUndefined();
  // eight seconds at 400 or more, and three until the fall
  expect(long(told([[450, 8.8], [0, 3], [700, 2], [0, 2]], 13))).toBeUndefined(); expect(long(told([[450, 8], [0, 3], [700, 2], [0, 2]], 12.2))).toContain("for 7.");
  expect(long(told([[370, 9], [0, 3], [700, 2], [0, 2]], 13.2))).toContain("for 0.0 s");
  expect(long(told([[450, 9], [0, 3], [700, 3.5], [0, 2]], 14.8))).toBeUndefined(); expect(long(told([[450, 9], [0, 3], [700, 3.5], [0, 2]], 15.3))).toContain("needed 3.");
});

test("both checks accept a run on the real table", () => {
  expect(harder(shake([[300, 2], [0, 1], [500, 2], [0, 1], [600, 2], [0, 1.5]]))).toBeUndefined();
  expect(long(shake([[450, 8.8], [0, 1.5], [700, 1.8], [0, 1]]))).toBeUndefined();
}, 60000);

test("a run that was too long to look back at isn't judged", () => {
  const w = told([[0, 1]]); w.trail!.full = true;
  for (const check of [harder, long]) expect(check(w)).toContain("Let it end sooner");
});
