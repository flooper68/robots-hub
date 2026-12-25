import { beforeAll, expect, test } from "bun:test";
import { Vector3 } from "three";
import { marks } from "../components/Graph";
import { Dynamics, loadRapier, NCM, robotOptions } from "../sim/dynamics";
import { runProgram, usePython } from "../sim/python";
import { World } from "../sim/World";
import curling, { points, PUSHES } from "./curling";
import uselessbox from "./uselessbox";
import walker from "./walker";

const step = curling.steps.length - 1, P = curling.placements, HAND = curling.push!.hand, TURN = 3 * 5.6 * Math.PI;
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => { R = await loadRapier(); });

function make() {
  const w = new World(curling, step, { atStart: true });
  w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, robotOptions(curling)));
  return w;
}
const run = (w: World, seconds: number, each = () => {}, hz = 60) => { for (const end = w.hub.time + seconds; w.hub.time < end;) { each(); w.frame(1 / hz); } };
/** Where the stone is, in cm from its start. */
const x = (w: World) => w.bodyMatrix(w.mech.root).elements[12] * 0.8;
const angle = (w: World) => w.hub.angles().B;
/** A program at work that reads the motor, as long as it runs. */
const reading = (w: World) => () => { if (!w.hub.busy) void w.hub.sleep(50); w.hub.velocity("B"); };
/** A push, until the stone stands: how far it was pushed, how far it rolled after that, and the greatest speed the motor measured, in cm and cm a second. */
function push(w: World, k: number, hz = 60) {
  let top = 0, at = 0;
  w.pusher!.push(k);
  run(w, 6, () => { const v = (w.hub.velocity("B") * TURN) / 360; if (v > top) { top = v; at = x(w); } }, hz);
  return { top, rolled: x(w) - at, all: x(w) };
}

test("a push twice as fast rolls about four times as far", () => {
  const w = make(), [soft, medium, firm, hard] = PUSHES.map((_, k) => push(w, k));
  PUSHES.forEach((p, k) => expect(Math.abs([soft, medium, firm, hard][k].top - p.speed)).toBeLessThan(1.5));
  expect(firm.rolled / soft.rolled).toBeGreaterThan(3.4);
  expect(firm.rolled / soft.rolled).toBeLessThan(4.2);
  // the drag of a motor, 1 N·cm, is a third of that behind three-to-one gears: about 36 cm/s less every second
  for (const p of [medium, firm, hard]) expect(Math.abs(p.top ** 2 / (2 * p.rolled) - 36)).toBeLessThan(3);
  expect(w.pusher!.was).toEqual([0, 1, 2, 3]);
  [soft, medium, firm, hard].forEach((p, k) => expect(Math.abs(w.pusher!.rolled[k] - p.all)).toBeLessThan(0.1));
}, 30000);
test("it rolls as far on a slow computer", () => {
  const a = push(make(), 3).all, b = push(make(), 3, 15).all;
  expect(Math.abs(a - b)).toBeLessThan(1);
});
test("the motor counts what the wheels roll", () => { const w = make(), { all } = push(w, 2); expect(Math.abs((angle(w) * TURN) / 360 - all)).toBeLessThan(0.5); });
test("once it has stopped, it stands still", () => {
  const w = make(); push(w, 1);
  const at = x(w); let fast = 0;
  run(w, 6, () => { fast = Math.max(fast, w.dyn!.pace(w.mech.root)); });
  expect(fast).toBeLessThan(0.1);
  expect(Math.abs(x(w) - at)).toBeLessThan(0.05);
});

test("a hand takes it back to the line, and the motor doesn't count that", () => {
  const w = make(); push(w, 3);
  const was = angle(w), far = x(w); let near = Infinity, high = 0;
  w.pusher!.push(0);
  run(w, 2, () => { near = Math.min(near, x(w)); high = Math.max(high, w.bodyMatrix(w.mech.root).elements[13]); expect(Math.abs(angle(w) - was)).toBeLessThan(3); });
  expect(far).toBeGreaterThan(50);
  expect(Math.abs(near)).toBeLessThan(0.2);
  expect(high).toBeGreaterThan(2.5);
  // set down gently: it doesn't drop or bounce when the hand lets go of it
  const set = make(); push(set, 3); set.pusher!.push(0);
  let low = 0, fast = 0;
  run(set, 2.1, () => { low = Math.min(low, set.bodyMatrix(set.mech.root).elements[13]); if (Math.abs(x(set)) < 0.05) fast = Math.max(fast, set.dyn!.pace(set.mech.root)); });
  expect(low).toBeGreaterThan(-0.05);
  expect(fast).toBeLessThan(0.5);
});
test("the hand is only there for a push, and touches the bar while it pushes", () => {
  const w = make(), tip = () => { const m = w.propMatrix(HAND)!; return new Vector3(-7, 0, 0).applyMatrix4(m).x - w.bodyMatrix(w.mech.root).elements[12]; };
  run(w, 0.5); expect(w.shows(HAND)).toBe(false);
  w.pusher!.push(3); run(w, 0.1); expect(w.shows(HAND)).toBe(true);
  let near = 0; run(w, 0.6, () => { if (w.dyn!.pushing) { near++; expect(Math.abs(tip() + 7)).toBeLessThan(0.05); } });
  expect(near).toBeGreaterThan(3);
  run(w, 2); expect(w.shows(HAND)).toBe(false);
});

test("the hand fades in as it comes and out as it goes, and is there in full while it pushes", () => {
  const w = make(), seen: number[] = [];
  expect(w.seen(HAND)).toBe(0);
  expect(w.seen(0)).toBe(1);
  w.pusher!.push(1);
  run(w, 2, () => { seen.push(w.seen(HAND)); if (w.dyn!.pushing) expect(w.seen(HAND)).toBe(1); });
  const top = seen.indexOf(1), end = seen.lastIndexOf(1);
  expect(top).toBeGreaterThan(5);
  for (let i = 2; i <= top; i++) expect(seen[i]).toBeGreaterThan(seen[i - 1]);
  expect(seen.slice(end + 1).filter(v => v > 0 && v < 1).length).toBeGreaterThan(5);
  expect(seen.at(-1)).toBe(0);
});
test("somebody pushes only while a program reads the motor, and leaves it to whoever presses a button", () => {
  const alone = make(); run(alone, 4); expect(alone.pusher!.was).toEqual([]);
  const read = make(); run(read, 1.9, reading(read)); expect(read.shows(HAND)).toBe(false); // time to choose a push yourself
  run(read, 20, reading(read)); expect(read.pusher!.was).toEqual(curling.push!.visitors);
  const own = make(); own.pusher!.push(1); run(own, 8, reading(own)); expect(own.pusher!.was).toEqual([1]);
}, 30000);
test("a push you choose counts at any moment: in place of one that is on its way, or after one that has begun", () => {
  for (const at of [0.1, 1.5, 2.2]) { // before the visitor's hand comes, and while it does
    const w = make(); run(w, at, reading(w)); w.pusher!.push(1); run(w, 8, reading(w));
    expect(w.pusher!.was).toEqual([1]);
  }
  const w = make(); run(w, 5, () => { reading(w)(); if (w.dyn!.pushing && w.pusher!.next === 0) w.pusher!.push(2); }); run(w, 8, reading(w));
  expect(w.pusher!.was).toEqual([0, 2]);
}, 30000);
test("the next push waits until the stone stands", () => {
  const w = make(); w.pusher!.push(2); run(w, 1.2);
  expect(w.pusher!.was).toEqual([2]);
  w.pusher!.push(0); run(w, 0.4); expect(w.pusher!.was).toEqual([2]);
  expect(w.shows(HAND)).toBe(false);
  run(w, 6); expect(w.pusher!.was).toEqual([2, 0]);
  expect(w.pusher!.rolled[0]).toBeGreaterThan(38);
});
test("a push you choose while the stone rolls begins after the program has shown the last one", () => {
  const rest = Math.max(...curling.programs!.flatMap(p => [...p.code.matchAll(/sleep_ms\((\d+)\)/g)].map(m => +m[1] / 1000)));
  for (const click of [0.7, 1.2, 1.6]) {
    const w = make(); w.pusher!.push(1); let stopped = 0, began = 0;
    for (let i = 0; i < 480 && !began; i++) {
      if (i === Math.round(click * 60)) w.pusher!.push(2);
      w.frame(1 / 60);
      if (w.pusher!.was.length === 1) { if (!stopped && Math.abs(w.hub.velocity("B")) < 5) stopped = w.hub.time; if (w.dyn!.pushing) began = w.hub.time; }
    }
    expect(stopped).toBeGreaterThan(0); expect(began - stopped).toBeGreaterThan(rest + 0.4);
  }
}, 30000);
test("starting again in the middle of a push puts the stone on the line", () => {
  const w = make(); w.pusher!.push(3); run(w, 0.5); expect(w.dyn!.pushing).not.toBeNull();
  w.resetToStart(); run(w, 1);
  expect(Math.abs(x(w))).toBeLessThan(0.1);
  expect(w.pusher!.was).toEqual([]);
  // a push that was waiting for its turn is forgotten too
  w.pusher!.push(3); run(w, 0.5); expect(w.dyn!.pushing).not.toBeNull(); w.pusher!.push(2);
  w.resetToStart(); w.pusher!.push(1); run(w, 8);
  expect(w.pusher!.was).toEqual([1]);
  w.resetToStart();
  // and the visitors come again, from the first one
  run(w, 8, reading(w)); w.resetToStart(); run(w, 4, reading(w));
  expect(w.pusher!.was).toEqual([curling.push!.visitors[0]]);
  // but not when no program reads the motor any more
  w.resetToStart(); run(w, 4);
  expect(w.pusher!.was).toEqual([]);
});

test("a motor that a program has turned holds the stone until it lets go", () => {
  const w = make(); void w.hub.runForDegrees("B", 90, 300); run(w, 1);
  expect(Math.abs(x(w) - TURN / 4)).toBeLessThan(0.5);
  w.pusher!.push(3); run(w, 2); expect(w.pusher!.was).toEqual([]);
  w.hub.stop("B"); run(w, 1); expect(w.pusher!.was).toEqual([]);
  w.hub.stop("B", true); run(w, 5); expect(w.pusher!.was).toEqual([3]);
  expect(x(w)).toBeGreaterThan(50);
});
test("when a program ends, its motors are let go", () => {
  const w = make(); w.hub.run("B", 200); run(w, 1); w.hub.stopAll();
  const at = x(w); run(w, 2);
  expect(x(w) - at).toBeGreaterThan(5);
});
test("a motor takes over a rolling stone at the speed it has", () => {
  const w = make(); w.pusher!.push(3); run(w, 1);
  const v = w.hub.velocity("B"); expect(v).toBeGreaterThan(200);
  w.hub.run("B", v); w.frame(1 / 60);
  expect(Math.abs(w.hub.velocity("B") - v)).toBeLessThan(10);
});
test("a robot that doesn't ask for it keeps its motors held: the lever of the useless box", () => {
  const P = uselessbox.placements, step = uselessbox.steps.length - 1;
  for (const letGo of [(w: World) => w.hub.stop("C", true), (w: World) => w.hub.stopAll()]) {
    const w = new World(uselessbox, step); w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, robotOptions(uselessbox)));
    void w.hub.runForDegrees("C", 40, 300); run(w, 1); letGo(w); w.flip(); run(w, 2);
    expect(Math.abs(w.hub.absolutePosition("C") - 40)).toBeLessThan(3);
  }
});
test("gears are driven by their motors as before, unless the motor turns freely", () => {
  /** How each follower was driven last, and how stiff each motor was. */
  type Joint = { configureMotorModel(m: number): void; configureMotorVelocity(v: number, d: number): void };
  type Inside = { followers: { joint: Joint; clutch?: unknown }[]; motors: { joint: Joint; j: { port?: string } }[] };
  const look = (w: World) => {
    const inside = w.dyn as unknown as Inside, models = new Map<unknown, number>(), stiff = new Map<string, number>();
    for (const f of inside.followers) { const was = f.joint.configureMotorModel.bind(f.joint); f.joint.configureMotorModel = m => { models.set(f, m); was(m); }; }
    for (const m of inside.motors) { const was = m.joint.configureMotorVelocity.bind(m.joint); m.joint.configureMotorVelocity = (v, d) => { stiff.set(m.j.port!, d); was(v, d); }; }
    run(w, 0.2);
    return { models: [...models.values()], stiff };
  };
  const world = (p: typeof curling) => { const last = p.steps.length - 1, w = new World(p, last); w.useDynamics(new Dynamics(R, w.mech, p.placements, i => p.placements[i].step <= last, robotOptions(p))); return w; };
  const on = look(world(walker)).models;
  expect(on.length).toBeGreaterThan(0);
  expect(new Set(on)).toEqual(new Set([R.MotorModel.AccelerationBased]));
  const stone = make(); expect(look(stone).models).toEqual([R.MotorModel.ForceBased]);
  stone.hub.run("B", 200); expect(look(stone).models).toEqual([R.MotorModel.AccelerationBased]);
  // 1 N·cm, reached at half a radian a second: the drag of the lever's motor hasn't changed
  expect(look(world(uselessbox)).stiff.get("C")).toBeCloseTo(NCM / 0.5, 0);
});
test("a slider turns the wheels, and then they are free again", () => {
  const w = make(); run(w, 0.5);
  for (let d = 0; d <= 60; d += 2) { w.setMotor("B", d); w.frame(1 / 60); }
  run(w, 1); expect(Math.abs(angle(w) - 60)).toBeLessThan(6);
  w.pusher!.push(0); run(w, 5); expect(w.pusher!.was).toEqual([0]);
});

test("points for each ring", () => { expect([40, 44.9, 34, 51, 25.1, 24, 56].map(points)).toEqual([3, 3, 2, 1, 1, 0, 0]); });
test("the line graph is hidden until it is shown, and empty at the next start", () => {
  const { hub } = make();
  hub.plot(9, 0, 5); hub.plot(9, 1, 3); hub.plot(6, 0, 1); expect(hub.graph).toBeNull();
  hub.showGraph(true); expect(hub.graph!.get(9)).toEqual([[0, 5], [1, 3]]); expect(hub.heights(9)).toEqual([5, 3]);
  hub.clearGraph(9); expect([...hub.graph!.keys()]).toEqual([6]);
  hub.stopAll(); expect(hub.graph!.size).toBe(1);
  hub.showGraph(false); expect(hub.graph).toBeNull();
  hub.reset(); hub.showGraph(true); expect(hub.graph!.size).toBe(0);
});
test("round numbers on the axes", () => { expect(marks(0, 58.9)).toEqual([0, 20, 40]); expect(marks(0, 1.7)).toEqual([0, 0.5, 1, 1.5]); expect(marks(-3, 4)).toEqual([-2, 0, 2, 4]); });
test("the line graph and coasting from Python", async () => {
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
  const w = make(), said: string[] = [], go = async (code: string) => (await runProgram(code, w.hub, s => said.push(s))).done;
  await go(`from app import linegraph
import color, runloop
async def main():
    linegraph.show(False)
    for x, y in [(0, 4), (1, 8), (2, 3)]:
        linegraph.plot(color.RED, x, y)
    print(await linegraph.get_max(color.RED), await linegraph.get_min(color.RED), await linegraph.get_last(color.RED), await linegraph.get_average(color.RED), await linegraph.get_max(color.BLUE))
    linegraph.plot(color.BLUE, 1, 1)
    linegraph.clear(color.RED)
    try:
        linegraph.plot("red", 1, 1)
    except ValueError as e:
        print(e)
runloop.run(main())`);
  expect(said).toEqual(["8.0 3.0 3.0 5.0 0", "Use a colour like color.RED"]);
  expect([...w.hub.graph!.entries()]).toEqual([[3, [[1, 1]]]]);
  // a program lets go of the motor, waits, and is still at work
  for (const [how, moves] of [["", false], [", stop=motor.COAST", true], [", stop=motor.SMART_COAST", true], [", stop=motor.HOLD", false]] as const) {
    w.resetToStart();
    let over = false; void go(`from hub import port\nimport motor, runloop\nasync def main():\n    motor.run(port.B, 300)\n    await runloop.sleep_ms(1000)\n    motor.stop(port.B${how})\n    await runloop.sleep_ms(1000)\nrunloop.run(main())`).then(() => { over = true; });
    let at = 0;
    for (let k = 0; !over && k < 600; k++) { w.frame(1 / 60); if (w.hub.time < 1.3) at = x(w); await new Promise(r => setTimeout(r, 0)); }
    expect(over).toBe(true);
    if (moves) expect(x(w) - at).toBeGreaterThan(3); else expect(Math.abs(x(w) - at)).toBeLessThan(0.5);
  }
}, 30000);
