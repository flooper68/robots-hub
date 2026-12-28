import { beforeAll, expect, test } from "bun:test";
import { Matrix4, Vector3 } from "three";
import type { Model } from "../library/build";
import { usePython } from "../sim/python";
import { World } from "../sim/World";
import { runHeadless } from "../verify/run";
import robot from "./strongarm";

beforeAll(async () => {
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
});

const step = robot.steps.findIndex(s => s.program) - 1, make = () => new World(robot, step, { atStart: true });
const model = { tags: Object.fromEntries(robot.placements.flatMap((p, i) => (p.part === "beam" && p.args?.n === 15 ? [["arm", i]] : []))) } as unknown as Model;
/** Lets the time go by while a program is at work and looks at the sensor. */
const wait = (w: World, seconds: number, { look = true, hz = 60 } = {}) => { for (let k = 0; k < seconds * hz; k++) { if (!w.hub.busy) void w.hub.sleep(50); if (look) w.hub.force("E"); w.frame(1 / hz); } };
const angle = (w: World) => w.hub.angles().A;
const number = (w: World, label: string) => parseFloat(robot.readouts!(w, model).find(r => r.label === label)!.value);
/** Runs a program of the robot, with pieces of its code changed, and says what its check says. */
const run = (k: number, ...swaps: [string, string][]) => press(k, [], ...swaps);
/** The same, and somebody at the page presses the buttons, each at its second. */
const press = async (k: number, buttons: [at: number, who: number | null][], ...swaps: [string, string][]) => {
  const w = make(), left = [...buttons], frame = w.frame.bind(w);
  w.frame = (dt: number) => { while (left.length && w.hub.time >= left[0][0]) w.finger!.want(left.shift()![1]); return frame(dt); };
  let code = robot.programs[k].code;
  for (const [a, b] of swaps) { expect(code).toContain(a); code = code.replace(a, b); }
  const r = await runHeadless(w, code, () => "", 60);
  expect(r.error).toBeUndefined(); expect(r.finished).toBe(true);
  return { w, says: robot.programs[k].check!(w, model) };
};

test("the arm lies on the table until the motor lifts it, and the table stops it", () => {
  const w = make();
  expect(angle(w)).toBeCloseTo(-19.5, 1); // asin((9.5 − 5.5) / 12)
  w.hub.run("A", -100); wait(w, 1);
  expect(Math.abs(angle(w) + 19.7)).toBeLessThan(0.4); expect(w.hub.motors.A!.stalledFor).toBeGreaterThan(0.5);
  w.hub.run("A", 200); wait(w, 2);
  expect(Math.abs(angle(w) - 194.9)).toBeLessThan(0.9); // over on the other side, on the plate: asin((9.5 − 5.5 − 1) / 12)
  w.resetToBuilt(); expect(angle(w)).toBe(0); // while somebody builds, it is level
  w.resetToStart(); expect(angle(w)).toBeCloseTo(-19.5, 1);
});

test("without the motor the finger would need nearly 5 newtons, and less when the arm is up", () => {
  const w = make(), needs = (a: number) => { w.hub.run("A", 100); while (angle(w) < a) wait(w, 1 / 60, { look: false }); return number(w, "Without the motor"); };
  const level = needs(0), up = needs(60);
  expect(level).toBe(4.7); // the clip says so too
  expect(up).toBeGreaterThan(1.8); expect(up).toBeLessThan(2.8);
});

test("the program reads what the finger pushes, in tenths of a newton, and the finger goes along with the arm", () => {
  const w = make(), tip = () => w.passing(robot.finger!.at), height = () => new Vector3(...robot.placements[robot.finger!.at].pos).applyMatrix4(tip() as Matrix4).y;
  expect(w.hub.force("E")).toBe(0);
  w.finger!.want(1); wait(w, 1);
  expect(w.hub.force("E")).toBeCloseTo(2.5, 1); expect(number(w, "Finger")).toBe(2.5);
  const low = height();
  w.hub.run("A", 40); wait(w, 1); w.hub.run("A", 0);
  expect(height() - low).toBeGreaterThan(1.5); // 40 degrees, 3 holes from the elbow
  expect(w.hub.force("E")).toBeCloseTo(2.5, 1);
  w.finger!.want(null); wait(w, 1);
  expect(w.hub.force("E")).toBe(0); expect(tip()).toBe("gone");
});

test("the finger comes by itself when a program looks, at any number of pictures a second", () => {
  for (const hz of [30, 60, 144]) {
    const w = make(); wait(w, 2, { look: false, hz }); expect(w.finger!.wants).toBeNull();
    wait(w, 1.5, { hz }); expect(w.finger!.wants).toBe(0); expect(w.finger!.newtons).toBeCloseTo(1, 1);
    w.resetToStart(); expect(w.finger!.wants).toBeNull(); expect(w.finger!.newtons).toBe(0); expect(w.finger!.wishes).toEqual([]);
    wait(w, 1.5, { hz }); expect(w.finger!.wants).toBe(0); // and it comes again
  }
});

test("press and it lifts: the check sees an arm that doesn't stay, and one that stays up", async () => {
  expect((await run(0)).says).toBeUndefined();
  expect((await run(0, ["port.A, 25)", "port.A, 57)"])).says).toBeUndefined(); // it goes on 9 degrees while the finger comes away
  expect((await run(0, ["port.A, 25)", "port.A, 90)"])).says).toMatch(/didn't let go for long enough/);
  expect((await run(0, ["port.A, 0)", "port.A, 25)"])).says).toMatch(/already gone up to -?\d+ degrees before the finger pushed/);
  expect((await run(0, ["port.A, 0)", "port.A, 15 if motor.absolute_position(port.A) > -15 else 0)"])).says).toMatch(/let go at \d+ degrees, but the arm didn't stay there: it went to [2-5]\d/);
  // one press, and it goes all the way up without looking again
  expect((await run(0, ["motor.run(port.A, 25)", "await motor.run_to_absolute_position(port.A, TOP, 25)"])).says).toMatch(/didn't stay there: it went to 5\d/);
  expect((await press(0, [[0.5, 0], [1.1, null]], ["motor.run(port.A, 0)\n        await", "pass\n        await"])).says).toMatch(/let go at -1\d degrees, but the arm didn't stay there: it went to [45]\d/);
  expect((await run(0, ["port.A, 0)", "port.A, -15)"])).says).toMatch(/let go at \d+ degrees, but the arm didn't stay/);
  expect((await run(0, ["await motor.run_to_absolute_position(port.A, FLOOR, 40)", "pass"])).says).toMatch(/still up, at 5\d degrees/);
  expect((await run(0, ["while motor.absolute_position(port.A) < TOP", "for k in range(20)"])).says).toMatch(/Nobody has pushed/);
  expect((await run(0, ["while motor.absolute_position(port.A) < TOP", "for k in range(100)"], ["port.A, 25)", "port.A, 0)"])).says).toMatch(/went up by less than 8 degrees\./);
}, 60000);

test("press and it lifts: a push while the program lowers the arm in the end changes nothing, and a slow arm gets there too", async () => {
  expect((await press(0, [[0.5, 0], [2, null], [3, 0], [4.7, null], [5.4, 0]])).says).toBeUndefined();
  expect((await press(0, [[0.5, 0]])).says).toMatch(/didn't let go for long enough/);
  expect((await press(0, [[0.5, 0], [1.1, null], [3, 0]])).says).toBeUndefined(); // a short push counts too
  expect((await press(0, [[0.5, 0], [1.1, null], [2, 1], [2.6, null], [3.6, 0], [4.2, null], [5, 0]])).says).toBeUndefined();
  expect((await press(0, [[0.5, 1], [0.96, null], [2, 0]], ["port.A, 25)", "port.A, 100)"])).says).toBeUndefined(); // over before the push was steady
  expect((await run(0, ["while motor.absolute_position(port.A) < TOP", "for k in range(145)"], ["port.A, 0)\n    await runloop.sleep_ms(1000)", "port.A, 25)\n    await runloop.sleep_ms(1500)"])).says).toBeUndefined(); // it stayed once, and at the end the program lifts the arm by itself
  expect((await run(0, ["port.A, 25)", "port.A, 10)"])).says).toBeUndefined(); // the visits begin again
}, 60000);

test("the harder, the faster: the check compares the two pushes", async () => {
  const { w, says } = await run(1);
  expect(says).toBeUndefined();
  const [light, hard] = [0, 1].map(k => w.finger!.wishes.find(x => x.who === k)!);
  expect(light.fast).toBeCloseTo(20, 0); expect(hard.fast).toBeCloseTo(50, 0);
  expect((await run(1, ["2 * force", "20"])).says).toMatch(/hard push lifted the arm at \d+ degrees a second, the light one at 20/);
  expect((await run(1, ["speed = -20", "speed = 0"])).says).toMatch(/didn't sink/);
  expect((await run(1, ["10500", "3000"])).says).toMatch(/no Hard push yet/);
  expect((await run(1, ["2 * force", "2 * (force - 10)"])).says).toMatch(/pushed lightly, but the arm went up by less than 8/);
}, 60000);

test("the harder, the faster: with the buttons, in any order, and with an eager arm", async () => {
  expect((await press(1, [[0.5, 1], [1.2, 0], [3, null]])).says).toBeUndefined(); // the light push begins while the arm is still fast
  expect((await run(1, ["2 * force", "10 * force"])).says).toBeUndefined();
  expect((await press(1, [[0.5, 0], [2, 1], [8.5, null]], ["speed = -20", "speed = 0"])).says).toMatch(/didn't sink/); // only the end of the program lowers it
  expect((await press(1, [[0.5, 2], [3, 1], [5, null]])).says).toMatch(/no Light push yet/);
  expect((await press(1, [[0.5, 1], [1.2, 0], [1.35, null]], ["2 * force", "100"])).says).toMatch(/Light push was too short to compare/);
}, 60000);

test("it follows your finger: the check wants it to come from below and from above", async () => {
  expect((await run(2)).says).toBeUndefined();
  expect((await run(2, ["QUICK * (force - TOUCH)", "20 if force > TOUCH else -20"])).says).toBeUndefined(); // up or down, nothing between
  expect((await run(2, ["QUICK * (force - TOUCH)", "max(0, QUICK * (force - TOUCH))"])).says).toMatch(/waited at 20 degrees, and the arm ended up at \d+/);
  expect((await run(2, ["TOUCH = 5", "TOUCH = 12"])).says).toMatch(/ended up at -\d+/);
  expect((await run(2, ["20000", "9000"])).says).toMatch(/hasn't waited/);
  expect((await run(2, ["20000", "14000"])).says).toMatch(/from above/);
}, 60000);

test("it follows your finger: what the arm does after the program has stopped looking doesn't count", async () => {
  expect((await press(2, [[0.5, 2], [6, 0], [9, 2]])).says).toBeUndefined(); // it waits until the end, and then the program lowers the arm
  expect((await run(2, ["20000", "17000"])).says).toMatch(/from above/);
  expect((await press(2, [[0.5, 2], [1.5, 0], [4, 2], [5, null]])).says).toMatch(/hasn't waited long enough/);
}, 60000);

test("your own workout counts each lift once", async () => {
  const w = make(), r = await runHeadless(w, robot.programs[3].code, () => "", 24);
  expect(r.error).toBeUndefined();
  expect(w.hub.played.length).toBe(2); // the hard push, and the light one after the middle
}, 60000);
