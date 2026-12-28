import { beforeAll, expect, test } from "bun:test";
import { Matrix4, Vector3 } from "three";
import type { Model } from "../library/build";
import { Dynamics, loadRapier, robotOptions } from "../sim/dynamics";
import { usePython } from "../sim/python";
import { World } from "../sim/World";
import { runHeadless } from "../verify/run";
import robot from "./seesaw";

const P = robot.placements, step = robot.steps.findIndex(s => s.program) - 1, model = { tags: {} } as unknown as Model;
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => {
  R = await loadRapier();
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
});
const make = (balls = 1) => {
  const w = new World(robot, step, { atStart: true });
  w.rounds!.want(balls);
  w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, robotOptions(robot)));
  return w;
};
/** Tips the tray, waits and lets the time go by. */
const tip = (w: World, deg: number, seconds: number, hz = 60) => { void w.hub.runToRelativePosition("A", deg, 100); for (const end = w.hub.time + seconds; w.hub.time < end - 1e-6;) w.frame(1 / hz); };
const place = (w: World, i: number) => (P[i].prop && P[i].part === "ball" ? w.dyn!.propAt(i) : new Vector3(...P[i].pos).applyMatrix4(w.bodyMatrix(w.mech.bodyOf.get(`${i}:main`)!)));
const [BALL, SPARE] = robot.rounds!.balls;
/** Runs a program with pieces of its code changed. `buttons`: at its second somebody wants so many balls. */
const run = async (k: number, { balls = 1, swaps = [], hz = 30, buttons = [], limit = 45 }: { balls?: number; swaps?: [string, string][]; hz?: number; buttons?: [at: number, count: number][]; limit?: number } = {}) => {
  const w = make(balls), left = [...buttons], frame = w.frame.bind(w);
  w.frame = (dt: number) => { while (left.length && w.hub.time >= left[0][0]) w.rounds!.want(left.shift()![1]); return frame(dt === 0 ? 0 : 1 / hz); };
  let code = robot.programs[k].code;
  for (const [a, b] of swaps) { expect(code).toContain(a); code = code.replace(a, b); }
  const r = await runHeadless(w, code, () => "", limit);
  expect(r.error).toBeUndefined();
  return { w, printed: r.printed, finished: r.finished, seconds: r.seconds, says: robot.programs[k].check?.(w, model) };
};

test("the tray is level at the motor's zero, and tips with it", () => {
  const w = make(), tray = robot.rounds!.tray, up = () => new Vector3(1, 0, 0).transformDirection(w.bodyMatrix(w.mech.bodyOf.get(`${tray}:main`)!));
  tip(w, 0, 0.3); expect(up().y).toBeCloseTo(0, 2);
  tip(w, 8, 0.6); expect(Math.asin(-up().y) * (180 / Math.PI)).toBeCloseTo(8, 0); // the right end goes down
});

test("tipped to the right the ball rolls to the back right corner, and to the left to the front left one", () => {
  const w = make(); expect(place(w, BALL).x).toBeLessThan(-5);
  tip(w, 8, 2); expect(place(w, BALL).x).toBeGreaterThan(4.5); expect(place(w, BALL).z).toBeLessThan(-2.5);
  tip(w, -8, 2); expect(place(w, BALL).x).toBeLessThan(-4.5); expect(place(w, BALL).z).toBeGreaterThan(2.5);
  expect(w.rounds!.laps[0].turns).toBeCloseTo(1, 1); expect(w.rounds!.laps[1].since).toBeNull();
  expect(place(w, SPARE).x).toBeCloseTo(P[SPARE].pos[0], 1); // it stays beside the robot
  expect(robot.readouts!(w, model)).toEqual([{ label: "Rounds", value: "1" }]);
});

test("a sensor sees the ball only when it has arrived at its end", () => {
  const w = make(), WHITE = 10;
  expect(w.hub.colour("C").colour).not.toBe(WHITE);
  tip(w, 8, 2); expect(w.hub.colour("C").colour).toBe(WHITE); expect(w.hub.colour("E").colour).not.toBe(WHITE);
  tip(w, -8, 2); expect(w.hub.colour("E").colour).toBe(WHITE); expect(w.hub.colour("C").colour).not.toBe(WHITE);
});

test("the unchanged first and second program reach their goals, with one ball and with two, on slow and fast screens", async () => {
  for (const k of [0, 1]) for (const [balls, hz] of [[1, 15], [2, 30], [1, 60]]) {
    const { w, says, finished } = await run(k, { balls, hz }); expect(says).toBeUndefined(); expect(finished).toBe(true);
    for (const lap of w.rounds!.laps.slice(0, balls)) expect(lap.turns).toBeGreaterThan((k ? 10 : 5) - 0.2);
    expect(Math.abs(w.hub.angles().A!)).toBeLessThan(2);
  }
}, 60000);

test("the third program finds a shorter wait, and it is the shortest that works", async () => {
  for (const [balls, hz] of [[1, 60], [2, 15]]) {
    const { w, says, finished } = await run(2, { balls, hz }); expect(says).toBeUndefined(); expect(finished).toBe(true);
    expect(Number(w.hub.matrix)).toBeGreaterThanOrEqual(3); expect(Number(w.hub.matrix)).toBeLessThanOrEqual(7);
  }
  const slow = await run(2, { swaps: [["wait = wait - 100", "wait = 1000"], ["while in_time and wait > 200:", "for n in range(3):"]] });
  expect(slow.says).toStartWith("The last five rounds took 13.");
}, 60000);

test("at a small tilt the third program says that its longest wait is too short", async () => {
  // at a small tilt even the first wait is too short, and the program doesn't print a result it hasn't tried
  const gentle = await run(2, { swaps: [["TILT = 8", "TILT = 3"]] });
  expect(gentle.printed).toEqual(["One second is too short. Make TILT larger."]); expect(gentle.says).toEndWith("or tip the tray further.");
}, 60000);

test("the last program counts on until somebody stops it", async () => {
  const { w, finished } = await run(3, { balls: 2, limit: 8 });
  expect(finished).toBe(false); expect(Number(w.hub.matrix)).toBeGreaterThan(3); expect(Math.abs(Number(w.hub.matrix) - w.rounds!.laps[0].turns)).toBeLessThan(1.2);
}, 60000);

test("the buttons don't spoil a program that runs: a ball that came later has nothing to reach", async () => {
  for (const buttons of [[[0.4, 2]], [[1.6, 2], [2, 1], [4.4, 2]], [[2.7, 2], [6, 1]]] as [number, number][][]) expect((await run(0, { buttons })).says).toBeUndefined();
  const { w, says } = await run(0, { balls: 2, buttons: [[3, 1]] }); expect(says).toBeUndefined(); expect(w.rounds!.laps[1].since).toBeNull(); expect(place(w, SPARE).x).toBeCloseTo(P[SPARE].pos[0], 0);
}, 60000);

test("a round counts wherever the ball passes, and rocking to and fro counts as none", async () => {
  // the second ball comes in the way just then, and the first one passes close to the middle of the tray
  expect((await run(0, { buttons: [[6.5, 2]], hz: 30 })).says).toBeUndefined();
  const rock = await run(0, { swaps: [["TILT = 8", "TILT = 5"], ["WAIT = 700", "WAIT = 300"], ["range(5)", "range(30)"]], hz: 60 });
  expect(Math.abs(rock.w.rounds!.laps[0].turns)).toBeLessThan(0.5); expect(rock.says).toStartWith("The ball made no whole round, not 5.");
}, 60000);

test("a tray that turns right over throws the ball off, and the message says so", async () => {
  const { w, says } = await run(0, { swaps: [["for n in range(5):", "motor.run(port.A, 100)\n    await runloop.sleep_ms(3000)\n    for n in range(0):"]] });
  expect(w.rounds!.laps[0].fell).toBe(true); expect(says).toStartWith("The ball fell off the tray.");
}, 60000);

test("the messages say what went wrong", async () => {
  expect((await run(0, { swaps: [["WAIT = 700", "WAIT = 100"]] })).says).toStartWith("The ball made no whole round, not 5. Tip the tray to one side");
  expect((await run(0, { swaps: [["range(5)", "range(1)"]] })).says).toStartWith("The ball made only 1 round, not 5.");
  expect((await run(0, { swaps: [["range(5)", "range(4)"]] })).says).toStartWith("The ball made only 4 rounds, not 5.");
  expect((await run(0, { swaps: [["TILT = 8", "TILT = 35"]] })).says).toBe("The ball fell off the tray. Tip it less far, or more slowly.");
  const w = make(2), laps = w.rounds!.laps; laps[0].at = [1, 2, 3, 4, 5]; laps[1].at = [1, 2];
  expect(robot.programs[0].check!(w, model)).toStartWith("The second ball made only 2 rounds, not 5.");
  laps[1].at = []; laps[1].turns = -1; expect(robot.programs[0].check!(w, model)).toStartWith("The second ball went round the wrong way.");
  laps[1].fell = true; expect(robot.programs[0].check!(w, model)).toStartWith("The second ball fell off the tray.");
}, 60000);

test("a gentle tilt takes longer, and the sensors wait for it, also with two balls", async () => {
  const [fast, slow] = [await run(1), await run(1, { balls: 2, hz: 60, swaps: [["TILT = 8", "TILT = 3"]] })];
  expect(slow.says).toBeUndefined(); expect(slow.seconds).toBeGreaterThan(fast.seconds * 1.2);
}, 60000);

test("the world moves the paper with the tray, and a new start puts everything back", () => {
  const w = make(); tip(w, 10, 1.5); const m = w.propMatrix(P.findIndex(p => p.args?.shape === "sheet")); expect(m).not.toBeNull(); expect(m!.equals(new Matrix4())).toBe(false);
  w.rounds!.want(2); w.resetToStart(); expect(w.rounds!.laps.map(l => l.since)).toEqual([0, 0]); expect(place(w, BALL).x).toBeCloseTo(P[BALL].pos[0], 1); expect(place(w, SPARE).x).toBeCloseTo(P[BALL].pos[0] + 2.6, 1);
});
