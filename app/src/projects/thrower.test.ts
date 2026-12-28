import { beforeAll, expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import { Dynamics, loadRapier, robotOptions } from "../sim/dynamics";
import type { Thrown } from "../sim/throws";
import { World } from "../sim/World";
import robot from "./thrower";

const P = robot.placements, step = robot.steps.length - 1, { ball, box, places } = robot.throws!, START = new Vector3(...P[ball].pos);
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => { R = await loadRapier(); });

const make = () => {
  const w = new World(robot, step, { atStart: true });
  w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, robotOptions(robot)));
  return w;
};
/** Lets the time go by. `work`: a program is at work. */
const wait = (w: World, seconds: number, { hz = 60, work = true } = {}) => {
  if (work) void w.hub.sleep(seconds * 1000);
  for (let k = 0; k < seconds * hz; k++) w.frame(1 / hz);
};
/** Throws like the programs: the wheels first, then the arm there and back. At the end the ball has just come down. */
const cast = (w: World, speed: number, hz = 60) => {
  w.hub.run("A", -speed); w.hub.run("B", speed); wait(w, 1, { hz });
  void w.hub.runToRelativePosition("C", 65, 500); wait(w, 0.35, { hz });
  void w.hub.runToRelativePosition("C", 0, 500); wait(w, 0.35, { hz });
  w.hub.stop("A"); w.hub.stop("B");
  return w;
};
const at = (w: World, i: number) => w.dyn!.propAt(i);
const front = (w: World) => (at(w, box).x - 5 - robot.throws!.zero) * 8;

test("the faster the wheels turn, the further the ball flies, and evenly", () => {
  const [slow, middle, fast] = [400, 650, 900].map(v => { const w = cast(make(), v); expect(w.throws!.list).toHaveLength(1); return w.throws!.list[0]; });
  expect(slow.mm).toBeGreaterThan(45); expect(slow.mm).toBeLessThan(65); expect(slow.in).toBe(false);
  expect(fast.mm).toBeGreaterThan(165); expect(fast.mm).toBeLessThan(195); expect(fast.in).toBe(false);
  expect(Math.abs(middle.mm - (slow.mm + fast.mm) / 2)).toBeLessThan(12); expect(middle.in).toBe(true);
  for (const t of [slow, middle, fast]) expect(Math.abs(t.at[1] - 0.5)).toBeLessThan(1.5); // it doesn't fly to the side
});
test("the screen's speed doesn't change where the ball lands", () => {
  for (const hz of [30, 144]) expect(Math.abs(cast(make(), 650, hz).throws!.list[0].mm - 120)).toBeLessThan(12);
});

test("the same speed throws the ball to the same place, whenever the arm comes", () => {
  const far = [60, 144].flatMap(hz => [0.45, 0.52].map(late => { const w = make(); w.hub.run("A", -650); w.hub.run("B", 650); wait(w, late, { hz }); return cast(w, 650, hz).throws!.list[0].mm; }));
  for (const mm of far) expect(Math.abs(mm - 120)).toBeLessThan(6);
});

test("a hand brings the ball back, and after a hit the box stands in the next place", () => {
  const w = cast(make(), 650); expect(w.throws!.list[0].in).toBe(true);
  expect(front(w)).toBeCloseTo(65, -0.5); expect(w.distance("D")).toBe(65);
  wait(w, 1.7);
  expect(at(w, ball).distanceTo(START)).toBeLessThan(0.2); expect(front(w)).toBeCloseTo(95, 0); expect(w.distance("D")).toBe(95);
  expect(w.throws!.list[0]).toMatchObject({ in: true }); expect(w.throws!.list[0].box[0]).toBeCloseTo(65, -0.5); // the record stays
  // the ball is loose again: it can be thrown once more. This one misses, and the box stays
  cast(w, 400); wait(w, 1.7);
  expect(w.throws!.list.map(t => t.in)).toEqual([true, false]);
  expect(at(w, ball).distanceTo(START)).toBeLessThan(0.2); expect(front(w)).toBeCloseTo(95, 0);
});
test("the hand waits until the arm is back, and doesn't come when the program is over", () => {
  const w = make();
  w.hub.run("A", -650); w.hub.run("B", 650); wait(w, 1);
  void w.hub.runToRelativePosition("C", 65, 500); wait(w, 3);
  expect(w.throws!.list).toHaveLength(1); expect(at(w, ball).y).toBeLessThan(3);
  void w.hub.runToRelativePosition("C", 0, 500); wait(w, 1.5); expect(at(w, ball).distanceTo(START)).toBeLessThan(0.2);
  const over = cast(make(), 650); wait(over, 3, { work: false });
  expect(at(over, ball).y).toBeLessThan(3); expect(front(over)).toBeCloseTo(65, -0.5);
});
test("without a throw there is nothing in the list, and the ball waits in its place", () => {
  const w = make(); wait(w, 3);
  expect(w.throws!.list).toEqual([]); expect(at(w, ball).distanceTo(START)).toBeLessThan(0.1);
  void w.hub.runToRelativePosition("C", 65, 500); wait(w, 1); // the wheels stand still: they hold the ball or let it go, but nobody throws it far
  for (const t of w.throws!.list) expect(t.mm).toBeLessThan(20);
});

test("whoever uses the page can choose where the box stands, and a new start keeps that", () => {
  const w = make();
  w.throws!.stand(2); wait(w, 1.2, { work: false }); expect(front(w)).toBeCloseTo(130, 0);
  cast(w, 850); expect(w.throws!.list[0].in).toBe(true); wait(w, 1.7); expect(front(w)).toBeCloseTo(130, 0); // it stays after a hit
  w.throws!.stand(1); w.resetToStart(); expect(w.throws!.list).toEqual([]); expect(w.distance("D")).toBe(95); // at once
  w.throws!.stand(null); w.resetToStart(); expect(w.distance("D")).toBe(65);
  // a ball in the box when the program is over: the hand takes it out before the box moves
  cast(w, 650); wait(w, 1, { work: false }); w.throws!.stand(2); wait(w, 1.2, { work: false });
  expect(at(w, ball).distanceTo(START)).toBeLessThan(0.2); expect(front(w)).toBeCloseTo(130, 0);
});
test("the box is hollow, and nothing touches it while a hand holds it", () => {
  const rest = (held: boolean, side = 0) => {
    const w = make(), d = w.dyn!, over = at(w, box).setY(8); over.x += side;
    if (held) d.hold(box, at(w, box), d.propTurn(box));
    d.hold(ball, over, d.propTurn(ball)); d.letGo(ball);
    for (let k = 0; k < 120; k++) d.step(1 / 60, {});
    return at(w, ball).y;
  };
  expect(rest(false)).toBeCloseTo(19 / 16 + 0.3, 1);
  expect(rest(true)).toBeCloseTo(19 / 16, 1); expect(rest(true, 4.85)).toBeCloseTo(19 / 16, 1); // through the floor of the box, and through a wall
});

/** A ball and a box without physics: the test says where they are and how fast the ball goes. The box's front is at 65 mm. */
const table = () => {
  const now = new Map([[ball, new Vector3(...P[ball].pos)], [box, new Vector3(...P[box].pos)]]), pace = new Vector3(), held = new Set<number>();
  const dyn = { propAt: (i: number) => now.get(i)!.clone(), propLow: (i: number) => now.get(i)!.clone().setY(now.get(i)!.y - 19 / 16), propPace: () => pace.clone(), propTurn: () => new Quaternion(), hold: (i: number, to: Vector3) => { now.get(i)!.copy(to); held.add(i); }, letGo: (i: number) => { held.delete(i); } } as unknown as Dynamics;
  const t = new World(robot, step).throws!, x = (mm: number) => robot.throws!.zero + mm / 8;
  return {
    t, held, front: () => (now.get(box)!.x - 5 - robot.throws!.zero) * 8, home: () => now.get(ball)!.distanceTo(START) < 0.01,
    /** The ball is `y` holes above the floor (its lowest point), `mm` from the line, and falls at `down` holes a second. */
    fly: (mm: number, y: number, down: number, over = 100) => { now.set(ball, new Vector3(x(mm), y + 19 / 16, 0.5)); pace.set(over, -down, 0); },
    go: (seconds: number, working = true, arm = 0, dt = 0.01) => { for (let k = 0; k < Math.round(seconds / dt); k++) t.step(dt, { C: arm }, working, dyn); },
  };
};
test("a throw counts once, where the ball touches the ground", () => {
  const b = table();
  b.fly(180, 2.5, 100); b.go(0.01); expect(b.t.list).toEqual([]); // still 25 ms to go
  b.fly(180, 0.4, -40); b.go(0.01); expect(b.t.list).toEqual([]); // on its way up again after the edge of the box
  b.fly(180, 0.5, 100); b.go(0.01); expect(b.t.list).toHaveLength(1);
  expect(b.t.list[0].mm).toBeCloseTo(184, 5); expect(b.t.list[0].in).toBe(false); // 5 ms at 100 holes a second are 4 mm
  b.fly(181, 0.3, 50); b.go(0.05); expect(b.t.list).toHaveLength(1); // it jumps a little
});
test("in slow motion the floor of the box counts as well, and a ball that comes to rest slowly", () => {
  const w = make();
  w.hub.run("A", -650); w.hub.run("B", 650); wait(w, 1); void w.hub.runToRelativePosition("C", 65, 500);
  for (let k = 0; k < 1800; k++) w.tick(1 / 2400);
  expect(w.throws!.list.map(t => t.in)).toEqual([true]);
  const b = table(); b.fly(100, 0.32, 0, 0); b.go(0.01); expect(b.t.list.map(t => t.in)).toEqual([true]);
  // the engine's own steps are longer than these: the ball may turn round before it is seen any lower
  const c = table(); c.fly(180, 0.4, 100); c.go(0.0005, true, 0, 0.0005); expect(c.t.list).toHaveLength(1); expect(c.t.list[0].mm).toBeCloseTo(183.2, 5);
});
test("what counts as in the box: where the ball lies in the end, and not above it", () => {
  const b = table();
  b.fly(60, 0.1, 100); b.go(0.01); expect(b.t.list[0].in).toBe(false);
  b.fly(100, 0.3, 0); b.go(0.01); expect(b.t.list[0].in).toBe(true);
  b.fly(100, 6, 0); b.go(0.01); expect(b.t.list[0].in).toBe(false); // high over it
  b.fly(150, 0, 0); b.go(0.01); expect(b.t.list[0].in).toBe(false);
});
test("a ball that stops on the robot is fetched too, and isn't a throw", () => {
  const b = table();
  b.fly(-40, 14, 0, 0); b.go(0.8); expect(b.held.size).toBe(0);
  b.go(0.3); expect(b.held.has(ball)).toBe(true); b.go(1); expect(b.home()).toBe(true); expect(b.held.size).toBe(0); expect(b.t.list).toEqual([]);
});
test("the box goes from place to place and then to the first one again", () => {
  const b = table(), hit = () => { b.fly(b.front() + 40, 0.1, 100); b.go(0.01); b.fly(b.front() + 40, 0.3, 0, 0); b.go(1.7); expect(b.home()).toBe(true); return Math.round(b.front()); };
  expect([hit(), hit(), hit(), hit()]).toEqual([95, 130, 65, 95]);
});
test("a button while the ball lies about: the hand takes the ball away first, also without a program", () => {
  const b = table();
  b.fly(100, 0.1, 100); b.go(0.01); b.fly(100, 0.3, 0, 0); b.go(3, false); expect(b.home()).toBe(false);
  b.t.stand(2); b.go(1.2, false, 30); expect(b.home()).toBe(false); // the arm is in the way
  b.go(1.2, false); expect(b.home()).toBe(true); expect(Math.round(b.front())).toBe(130);
});

/** A world in which these throws are written down, for the rules of the checks: how far, and where the front of the box was. */
const told = (...list: [mm: number, front?: number][]) => {
  const w = new World(robot, step, { atStart: true });
  w.throws!.list = list.map(([mm, f = 65]): Thrown => ({ mm, box: [f, f + 80], in: mm > f && mm < f + 80, at: [0, 0] }));
  return w;
};
const [one, three, measure] = robot.programs.map(p => (w: World) => p.check!(w));
test("one throw: the last one counts", () => {
  expect(one(told())).toMatch(/^No ball has come down yet\./);
  expect(one(told([100]))).toBeUndefined(); expect(one(told([20], [100]))).toBeUndefined();
  expect(one(told([55]))).toBe("The ball came down 10 mm in front of the box. The wheels should turn faster.");
  expect(one(told([100], [185]))).toBe("The ball came down 40 mm behind the box. The wheels should turn more slowly.");
  const w = told([100]); w.throws!.list[0].in = false; expect(one(w)).toBe("The ball came down beside the box.");
});
test("too short, too far: one in front, one behind, one in", () => {
  expect(three(told([50], [180], [120]))).toBeUndefined(); expect(three(told([50], [180], [120], [20]))).toBeUndefined();
  expect(three(told())).toMatch(/^No ball/);
  expect(three(told([100]))).toMatch(/^The first ball came down in the box\. It should be too short/);
  expect(three(told([180]))).toMatch(/^The first ball came down 35 mm behind the box\. It should be too short/);
  expect(three(told([50]))).toBe("There was only one throw. The second one should go too far. The hand brings the ball back once the arm is at 0 again.");
  expect(three(told([50], [120]))).toMatch(/^The second ball came down in the box\. It should go too far/);
  expect(three(told([50], [40]))).toMatch(/^The second ball came down 25 mm in front of the box\. It should go too far/);
  expect(three(told([50], [180]))).toBe("There were only two throws. The third one should land in the box. The hand brings the ball back once the arm is at 0 again.");
  expect(three(told([50], [180], [160]))).toMatch(/^The third ball came down 15 mm behind the box\. Try a speed between that one and the throw on the other side/);
});
test("measure and throw: three hits, at three places", () => {
  expect(measure(told([105, 65], [170, 130], [135, 95]))).toBeUndefined();
  expect(measure(told())).toMatch(/^No ball/);
  expect(measure(told([105, 65]))).toBe("There was only one hit. It should be three. The hand brings the ball back once the arm is at 0 again.");
  expect(measure(told([105, 65], [170, 130]))).toBe("There were only two hits. It should be three. The hand brings the ball back once the arm is at 0 again.");
  expect(measure(told([105, 65], [100, 130], [170, 130]))).toBe("Ball 2 came down 30 mm in front of the box. All of them should be in it.");
  expect(measure(told([105, 65], [105, 65], [105, 65]))).toMatch(/^The box stood in the same place more than once\./);
});
test("the arm pushed without a ball: no throw is blamed for another one", () => {
  const w = told([175], [120]); w.throws!.pushes = 3; // the first push had no ball
  expect(three(w)).toMatch(/^The arm pushed 3 times, but only 2 balls came down\./); expect(measure(w)).toMatch(/^The arm pushed 3 times/);
  w.throws!.pushes = 2; expect(three(w)).toMatch(/^The first ball came down/);
  const one = told([50]); one.throws!.pushes = 2; expect(three(one)).toMatch(/only 1 ball came down/);
  const good = told([50], [180], [120]); good.throws!.pushes = 4; expect(three(good)).toBeUndefined();
  const none = told(); none.throws!.pushes = 3; expect(three(none)).toMatch(/^No ball/);
});
test("a ball flung away backwards: nobody is told to turn the wheels faster", () => {
  for (const check of [one, three, measure]) expect(check(told([-137]))).toMatch(/^A ball didn't fly towards the box\. The arm should go to 65/);
  expect(three(told([-590], [180], [120]))).toMatch(/^A ball didn't fly/); expect(one(told([-590], [100]))).toBeUndefined();
  expect(one(told([-5]))).toBe("The ball came down 70 mm in front of the box. The wheels should turn faster."); // it only dropped off the rails
  const w = make(); w.hub.run("A", -100); w.hub.run("B", 100); wait(w, 1); void w.hub.runToRelativePosition("C", 65, 500); wait(w, 1.5);
  for (const t of w.throws!.list) expect(t.mm).toBeGreaterThan(-10);
});
test("too far for the wheels: the box at the last place", () => {
  const w = make(); w.throws!.stand(2); w.resetToStart(); cast(w, 1110); expect(w.throws!.list[0].mm).toBeLessThan(210); // as fast as the motors can
  expect(three(told([55, 130], [185, 130]))).toBe("The wheels can't throw over the box when it is this far away. Choose “6.5 cm” or “9.5 cm” under the picture.");
  expect(three(told([55, 95], [160, 95]))).toMatch(/^The second ball came down in the box/); expect(three(told([55, 130], [215, 130], [170, 130]))).toBeUndefined();
});
test("the arm's pushes are counted, once each, while a program is at work", () => {
  const b = table();
  b.go(1); b.go(0.1, true, 14); expect(b.t.pushes).toBe(0);
  b.go(0.3, true, 65); b.go(0.3); expect(b.t.pushes).toBe(1); b.go(0.3, true, 65); expect(b.t.pushes).toBe(2);
  b.go(0.3); b.go(0.3, true, -30); b.go(0.3, true, 65); b.go(0.3, true, -30); expect(b.t.pushes).toBe(3); b.t.pushes = 2; // it swings back first
  b.go(0.3, false); b.go(0.3, false, 65); expect(b.t.pushes).toBe(2); // somebody moves the slider
  const w = cast(make(), 650); expect(w.throws!.pushes).toBe(1); w.resetToStart(); expect(w.throws!.pushes).toBe(0);
});
test("a button just before a throw: the box is there when the ball lands, and the spot is right", () => {
  for (const before of [0.4, 0.1]) {
    const w = make(); w.hub.run("A", -900); w.hub.run("B", 900); wait(w, 1); w.throws!.stand(2); wait(w, before);
    void w.hub.runToRelativePosition("C", 65, 500); wait(w, 0.5);
    expect(w.throws!.list).toHaveLength(1); expect(Math.abs(w.throws!.list[0].mm - 177)).toBeLessThan(10); expect(w.throws!.list[0].in).toBe(true); expect(front(w)).toBeCloseTo(130, -0.5);
  }
});
test("the last throw in words", () => {
  const read = (w: World) => robot.readouts!(w)[0].value;
  expect(read(told())).toBe("none yet"); expect(read(told([100], [50.4]))).toBe("50 mm, 15 mm in front of the box"); expect(places).toHaveLength(3);
});
