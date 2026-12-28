import { beforeAll, expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import { Dynamics, loadRapier, robotOptions } from "../sim/dynamics";
import type { Thrown } from "../sim/throws";
import { World } from "../sim/World";
import robot from "./dart";

const P = robot.placements, step = robot.steps.length - 1, { ball: dart, box: mat, zero } = robot.throws!, START = new Vector3(...P[dart].pos);
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => { R = await loadRapier(); });

const make = () => {
  const w = new World(robot, step, { atStart: true });
  w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, robotOptions(robot)));
  return w;
};
/** Lets the time go by, and looks after every picture. `work`: a program is at work. */
const wait = (w: World, seconds: number, { hz = 60, work = true, look = () => {} } = {}) => {
  if (work) void w.hub.sleep(seconds * 1000);
  for (let k = 0; k < seconds * hz; k++) { w.frame(1 / hz); look(); }
};
/** Launches like the programs, up to the moment when the arm is back. The launcher stays tilted. */
const launch = (w: World, angle: number, { speed = 600, hz = 60, look = () => {} } = {}) => {
  void w.hub.runToRelativePosition("A", angle, 100); wait(w, angle / 100 + 0.3, { hz });
  w.hub.run("B", speed); wait(w, 1, { hz });
  void w.hub.runToRelativePosition("C", 45, 500); wait(w, 0.35, { hz, look });
  void w.hub.runToRelativePosition("C", 0, 500); wait(w, 0.6, { hz, look });
  w.hub.stop("B");
  return w;
};
const at = (w: World, i: number) => w.dyn!.propAt(i), front = (w: World) => (at(w, mat).x - 5 - zero) * 8;
const nose = (w: World) => new Vector3(1, 0, 0).applyQuaternion(w.dyn!.propTurn(dart));

test("level and steep are both shorter than the angles in between, and every dart flies straight", () => {
  const flown = [0, 20, 45, 60].map(a => { const w = launch(make(), a); expect(w.throws!.list).toHaveLength(1); return w.throws!.list[0]; });
  for (const [k, [lo, hi]] of [[265, 310], [315, 345], [265, 295], [145, 195]].entries()) { expect(flown[k].mm).toBeGreaterThan(lo); expect(flown[k].mm).toBeLessThan(hi); }
  for (const t of flown) expect(Math.abs(t.at[1])).toBeLessThan(5);
  expect(flown.map(t => t.in)).toEqual([true, false, true, false]); // two angles for one mat
  // each launch remembers how it was made
  for (const [k, a] of [0, 20, 45, 60].entries()) { expect(Math.abs(flown[k].from!.angle.A - a)).toBeLessThan(1); expect(Math.abs(flown[k].from!.pace.B - 600)).toBeLessThan(15); expect(flown[k].from!.angle.C).toBeLessThan(25); }
});
test("faster wheels throw further, and the screen's speed changes little", () => {
  const far = (speed: number, hz = 60) => launch(make(), 30, { speed, hz }).throws!.list[0].mm, slow = far(400);
  expect(slow).toBeLessThan(225); expect(far(700)).toBeGreaterThan(375);
  expect(far(1000)).toBeGreaterThan(far(700) + 60); // the gears turn the wheels faster and faster, up to the end
  for (const hz of [30, 144]) expect(Math.abs(far(600, hz) - 329)).toBeLessThan(15);
});
test("the fin turns the nose into the way the dart flies, and a dart that lies still stays as it is", () => {
  const w = make(); let off = 0, down = 0;
  launch(w, 45, { look: () => {
    const v = w.dyn!.propPace(dart), p = at(w, dart);
    if (w.throws!.list.length || p.x < 14 || p.y < 6) return;
    off = Math.max(off, v.angleTo(nose(w))); down = Math.min(down, nose(w).y);
  } });
  expect(off).toBeGreaterThan(0); expect(off).toBeLessThan(0.4); expect(down).toBeLessThan(-0.6); // it left upwards, and comes down nose first
  // dropped level, and slowly: no air, so it doesn't turn
  const d = w.dyn!, still = d.propTurn(dart).identity(); d.hold(dart, new Vector3(30, 3, 30), still); d.letGo(dart);
  for (let k = 0; k < 10; k++) d.step(1 / 60, {}, []);
  expect(Math.abs(nose(w).y)).toBeLessThan(0.02);
});
test("a launch at a small angle: the hand doesn't take the dart away while the wheels get up to speed", () => {
  for (const a of [3, 4, 5]) { const w = make(); void w.hub.runToRelativePosition("A", a, 100); wait(w, 1.5); launch(w, a); expect(w.throws!.list.map(t => t.in)).toEqual([true]); }
});
test("the lowest point of a dart: its tail, its shoulder or its nose", () => {
  const d = make().dyn!, low = (deg: number) => { d.hold(dart, new Vector3(20, 10, 0), new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (deg * Math.PI) / 180)); return d.propLow(dart); };
  expect(low(0).y).toBeCloseTo(10 - 0.75, 4);
  expect(low(90).y).toBeCloseTo(6, 4); expect(low(-90).y).toBeCloseTo(6, 4); expect(low(-90).x).toBeCloseTo(20, 4);
  const c = Math.SQRT1_2;
  expect(low(-45).y).toBeCloseTo(10 - 4 * c - 0.16 * c, 4); expect(low(-45).x).toBeCloseTo(20 + 4 * c - 0.16 * c, 4); // the nose is in front
  expect(low(45).y).toBeCloseTo(10 - 4 * c - 0.5 * c, 4); expect(low(45).x).toBeLessThan(20);
  expect(low(-10).y).toBeCloseTo(10 - 2.7 * Math.sin(Math.PI / 18) - 0.75 * Math.cos(Math.PI / 18), 4);
});
test("the hand waits until the launcher is level, and the mat stays where it is after a hit", () => {
  const w = launch(make(), 45); expect(w.throws!.list[0].in).toBe(true);
  wait(w, 1.5); expect(at(w, dart).y).toBeLessThan(3); // still tilted
  void w.hub.runToRelativePosition("A", 0, 100); wait(w, 1.8);
  expect(at(w, dart).distanceTo(START)).toBeLessThan(0.3); expect(front(w)).toBeCloseTo(230, 5); expect(w.throws!.place).toBe(1);
  expect(w.throws!.list[0].in).toBe(true); // and the record stays, wherever the dart has slid
  launch(w, 0); expect(w.throws!.list.map(t => t.in)).toEqual([true, true]); expect(w.throws!.pushes).toBe(2);
});
test("whoever uses the page can lay the mat somewhere else, and a new start keeps that", () => {
  const w = make(); expect(front(w)).toBeCloseTo(230, 5);
  w.throws!.stand(0); wait(w, 1.2, { work: false }); expect(front(w)).toBeCloseTo(150, 3);
  w.resetToStart(); expect(front(w)).toBeCloseTo(150, 3);
  launch(w, 55); expect(w.throws!.list[0].in).toBe(true); expect(w.throws!.list[0].box[0]).toBeCloseTo(150, 3); expect(at(w, mat).y).toBeCloseTo(0, 5); // it still lies on the floor
  w.throws!.stand(2); w.resetToStart(); expect(front(w)).toBeCloseTo(310, 3); 
  w.throws!.stand(null); w.resetToStart(); expect(front(w)).toBeCloseTo(230, 3);
});
test("the mat can be moved while the launcher is still tilted: only the dart has to wait", () => {
  const w = launch(make(), 45); wait(w, 1); const lies = at(w, dart);
  w.throws!.stand(0); wait(w, 1.5, { work: false }); expect(front(w)).toBeCloseTo(150, 3);
  expect(at(w, dart).distanceTo(lies)).toBeLessThan(0.5); expect(w.throws!.list).toHaveLength(1); expect(w.throws!.list[0].in).toBe(true); // it was a hit when it came down
  // and when the launcher is level again, a program that goes on gets its dart
  void w.hub.runToRelativePosition("A", 0, 100); wait(w, 2.5); expect(at(w, dart).distanceTo(START)).toBeLessThan(0.3); expect(front(w)).toBeCloseTo(150, 3);
  // a program that only tilts, and leaves the dart up there
  const u = make(); void u.hub.runToRelativePosition("A", 45, 100); wait(u, 0.8); u.throws!.stand(2); wait(u, 1.8, { work: false }); expect(front(u)).toBeCloseTo(310, 3); expect(u.throws!.list).toEqual([]);
  // before anything has come down, a program at work keeps its mat
  const b = table(); b.lie(100, 9); b.fall(-50, 50); b.t.stand(2); b.go(2); expect(b.mat()).toBeCloseTo(270, 5);
  b.lie(270); b.go(0.1); expect(b.mat()).toBeLessThan(349); b.go(1.5); expect(b.mat()).toBeCloseTo(350, 5); // it glides there
});

/** The rules without physics: the test says where the dart is and how the motors stand. */
const table = () => {
  const now = new Map([[dart, START.clone()], [mat, new Vector3(...P[mat].pos)]]), pace = new Vector3();
  const dyn = { propAt: (i: number) => now.get(i)!.clone(), propLow: (i: number) => now.get(i)!.clone(), propPace: () => pace.clone(), propTurn: () => new Quaternion(), hold: (i: number, to: Vector3) => { now.get(i)!.copy(to); }, letGo: () => {} } as unknown as Dynamics;
  const t = new World(robot, step).throws!, x = (mm: number) => zero + mm / 8, motors = { A: 0, B: 0, C: 0 };
  return {
    t, motors, home: () => now.get(dart)!.distanceTo(START) < 0.01, mat: () => (now.get(mat)!.x - zero) * 8,
    lie: (mm: number, y = 0) => { now.set(dart, new Vector3(x(mm), y, 0)); pace.set(0, 0, 0); },
    fall: (down: number, over: number) => { pace.set(over, -down, 0); },
    go: (seconds: number, turn = 0) => { for (let k = 0; k < Math.round(seconds * 100); k++) { motors.B += turn / 100; t.step(0.01, motors, true, dyn); } },
  };
};
test("moving the mat again and again doesn't make the hand late with the dart", () => {
  const back = (...presses: number[]) => { const b = table(); b.lie(270); let n = 0; for (; !b.home() && n < 500; n++) { const k = presses.indexOf(n); if (k >= 0) b.t.stand(k % 2 ? 2 : 0); b.go(0.01); } b.go(1); return [n, Math.round(b.mat())]; };
  const [n] = back(); expect(n).toBeLessThan(200);
  expect(back(10)).toEqual([n, 190]); expect(back(5, 30)).toEqual([n, 350]); expect(back(20, 60, 90)).toEqual([n, 190]); expect(back(10, 40, 70, 100)).toEqual([n, 350]);
});
test("only the arm's motor counts as a push, and the launch belongs to the last one", () => {
  const b = table();
  b.motors.A = 45; b.go(0.5, 600); expect(b.t.pushes).toBe(0); // it only tilts
  b.motors.C = 45; b.go(0.1, 600); expect(b.t.pushes).toBe(1);
  b.motors.A = 70; b.motors.C = 0; b.go(0.1, 100); b.lie(270); b.go(0.01);
  expect(b.t.list[0].from).toMatchObject({ angle: { A: 45 } }); expect(b.t.list[0].from!.pace.B).toBeCloseTo(600, 0); expect(b.t.list[0].from!.pace.A).toBeLessThan(5);
  b.motors.A = 0; b.go(2); expect(b.home()).toBe(true);
  b.lie(-150); b.go(0.01); expect(b.t.list[1].from).toBeUndefined(); // nobody pushed this one
  // nor this one: the push was before the new start
  const c = table(); c.motors.C = 45; c.go(0.1, 600); c.t.reset(); c.motors.C = 0; c.go(0.01); c.lie(-150); c.go(0.01); expect(c.t.list.map(t => t.from)).toEqual([undefined]);
});
test("a push without a launch isn't kept for the next dart, and a mat has no bottom", () => {
  const b = table();
  b.motors.C = 45; b.go(0.1, 600); b.motors.C = 0; b.lie(0, 14); b.go(2.5); expect(b.home()).toBe(true); // it lay on the launcher, and the hand fetched it
  b.lie(-150); b.go(0.01); expect(b.t.list).toHaveLength(1); expect(b.t.list[0].from).toBeUndefined();
  const c = table(); c.lie(270, 0.3); c.go(0.01); expect(c.t.list).toEqual([]); c.lie(270, 0.04); c.go(0.01); expect(c.t.list.map(t => t.in)).toEqual([true]);
  c.lie(330); c.go(0.1); expect(c.t.list[0].in).toBe(true); // it slides off the mat: still a hit
  // seen just before it comes down: where it will touch the floor counts, not how high it still is
  const e = table(); e.lie(226, 1.5); e.fall(150, 100); e.go(0.01); expect(e.t.list.map(t => t.in)).toEqual([true]); expect(e.t.list[0].mm).toBeCloseTo(234, 0);
});

type Told = [angle: number, mm: number, speed?: number];
/** A world in which these launches are written down, for the rules of the checks. The mat lies at 230 to 310 mm. */
const told = (...list: Told[]) => {
  const w = new World(robot, step, { atStart: true });
  w.throws!.list = list.map(([A, mm, B = 600]): Thrown => ({ mm, box: [230, 310], in: mm > 230 && mm < 310, at: [0, 0], from: { angle: { A, B: 0, C: 16 }, pace: { A: 0, B, C: 500 } } }));
  w.throws!.pushes = list.length;
  return w;
};
const [one, angles, pair] = robot.programs.map(p => (w: World) => p.check!(w));
test("one launch: the last one counts", () => {
  expect(one(told())).toMatch(/^No dart has come down on the floor yet\./);
  expect(one(told([45, 280]))).toBeUndefined(); expect(one(told([60, 170], [45, 280]))).toBeUndefined();
  expect(one(told([60, 170]))).toBe("The dart came down 60 mm in front of the mat. Change ANGLE or SPEED a little and try again.");
  expect(one(told([45, 280], [20, 330]))).toMatch(/^The dart came down 20 mm behind the mat\./);
  const w = told([45, 280]); w.throws!.list[0].in = false; expect(one(w)).toMatch(/^The dart came down beside the mat\./);
});
test("which angle: four or more, a fair test, and the best one in between", () => {
  expect(angles(told([0, 280], [20, 331], [40, 303], [60, 174]))).toBeUndefined();
  expect(angles(told([60, 174], [20, 331], [0, 280], [40, 303], [30, 329]))).toBeUndefined(); // in any order
  expect(angles(told())).toMatch(/^No dart/);
  expect(angles(told([20, 331]))).toMatch(/So far there is only one\. The hand brings/);
  expect(angles(told([0, 280], [20, 331], [40, 303]))).toMatch(/So far there are 3\./);
  expect(angles(told([0, 280], [4, 290], [8, 300], [12, 310], [16, 320]))).toMatch(/So far there are 3\./); // 0, 8 and 16
  expect(angles(told([20, 331], [20, 330], [20, 332], [20, 331]))).toMatch(/only one/);
  expect(angles(told([0, 280], [20, 331], [40, 303], [60, 220, 800]))).toMatch(/^The wheels didn't turn equally fast/);
  expect(angles(told([0, 280, 590], [20, 331, 610], [40, 303], [60, 174]))).toBeUndefined();
  expect(angles(told([20, 331], [30, 329], [40, 303], [50, 244]))).toMatch(/^The flattest launch, at 20 degrees, got furthest\. Try a flatter one too/);
  expect(angles(told([0, 154, 300], [20, 145, 300], [40, 103, 300], [60, 17, 300]))).toMatch(/^The level launch got furthest: slow wheels/); // nobody can tilt it further down
  expect(angles(told([6, 154], [20, 145], [40, 103], [60, 17]))).toMatch(/^The flattest launch, at 6/);
  expect(angles(told([20, 330], [20, 331], [30, 329], [40, 303], [50, 244]))).toMatch(/^The flattest/); // twice at the same angle
  expect(angles(told([0, 281], [5, 296], [10, 310], [15, 322]))).toMatch(/^The steepest launch, at 15 degrees, got furthest\. Try a steeper one too/);
});
test("low and steep: two hits, far enough apart, at one speed", () => {
  expect(pair(told([0, 281], [45, 280]))).toBeUndefined(); expect(pair(told([20, 331], [45, 280], [0, 281]))).toBeUndefined();
  expect(pair(told())).toMatch(/^No dart/);
  expect(pair(told([0, 281]))).toMatch(/^There was only one launch\. It should be two\. The hand/);
  expect(pair(told([0, 281], [60, 174]))).toBe("The dart launched at 60 degrees came down 56 mm in front of the mat.");
  expect(pair(told([0, 281], [24, 300, 550]))).toMatch(/^The darts hit the mat, but their angles are too close together/);
  expect(pair(told([0, 281], [45, 280, 660]))).toMatch(/^The wheels didn't turn equally fast/);
});
test("a dart that goes astray: the message says why", () => {
  for (const check of [one, angles, pair]) {
    expect(check(told([45, -213, -600]))).toMatch(/^The wheels turned backwards/); for (const still of [0, -0.0002, -3]) expect(check(told([45, -213, still]))).toMatch(/^The wheels stood still/); // a motor that holds trembles a little
    if (check === one) expect(check(told([75, -141, 200]))).toBe("At 75 degrees and this speed, a dart came down on the wrong side. Tilt less, or turn the wheels faster.");
    const w = told([45, -213]); w.throws!.list[0].from = undefined; expect(check(w)).toMatch(/^A dart slid off the launcher before the arm pushed it\. Tilt less, and leave the arm at 0/);
  }
  expect(one(told([45, -213, -600], [45, 280]))).toBeUndefined();
  // very steep, and well launched: short, but a result like the others
  expect(angles(told([0, 281], [20, 331], [40, 303], [80, -24]))).toBeUndefined(); expect(pair(told([0, 281], [80, -24]))).toBe("The dart launched at 80 degrees came down 254 mm in front of the mat.");
  const w = told([0, 281], [60, 174]); w.throws!.pushes = 3; // one push had no dart
  expect(pair(w)).toMatch(/^The arm pushed 3 times, but only 2 darts came down\. After each launch, tilt back to 0/); expect(angles(w)).toMatch(/^The arm pushed 3 times/);
  const good = told([0, 281], [45, 280]); good.throws!.pushes = 3; expect(pair(good)).toBeUndefined();
});
test("wheels that stand still or turn backwards don't launch anything", () => {
  for (const [speed, why] of [[0, /^The wheels stood still|^No dart has come down/], [-600, /^The wheels turned backwards|^No dart has come down/]] as const) {
    const w = launch(make(), 45, { speed }); wait(w, 0.5); expect(one(w)).toMatch(why); for (const t of w.throws!.list) expect(t.mm).toBeLessThan(0);
  }
});
test("the tyres send the dart straight ahead", () => {
  // the same launch at slightly different moments: it never flies far to the side
  for (const late of [0.0007, 0.0021, 0.0049, 0.0084]) {
    const w = make(); w.frame(late); launch(w, 45); const [t] = w.throws!.list;
    expect(Math.abs(t.at[1])).toBeLessThan(4); expect(Math.abs(t.mm - 277)).toBeLessThan(12);
  }
});
test("the last launch in words", () => {
  const read = (w: World) => robot.readouts!(w)[0].value;
  expect(read(told())).toBe("none yet"); expect(read(told([0, 281], [20, 331.4]))).toBe("20°: 331 mm, 21 mm behind the mat"); expect(read(told([45, 280]))).toBe("45°: 280 mm, on the mat");
});
