import { beforeAll, expect, test } from "bun:test";
import { Matrix4, Vector3 } from "three";
import type { Model } from "../library/build";
import { usePython } from "../sim/python";
import { World } from "../sim/World";
import { runHeadless } from "../verify/run";
import robot from "./helpinghand";

beforeAll(async () => {
  const { loadPyodide } = await import("../../public/pyodide/pyodide.mjs" as string);
  usePython(await loadPyodide({ indexURL: new URL("../../public/pyodide/", import.meta.url).pathname }));
});

const step = robot.steps.findIndex(s => s.program) - 1, make = () => new World(robot, step, { atStart: true }), model = { tags: {} } as unknown as Model;
const [BOTTLE, CUP, CARTON] = [0, 1, 2];
/** Lets the time go by while a program is at work. */
const wait = (w: World, seconds: number, hz = 60) => { for (let k = 0; k < seconds * hz; k++) { if (!w.hub.busy) void w.hub.sleep(50); w.frame(1 / hz); } };
const angle = (w: World, port: "A" | "C") => w.hub.angles()[port];
/** Turns a motor to about this angle. */
const to = (w: World, port: "A" | "C", goal: number, hz = 60) => { const s = Math.sign(goal - angle(w, port)); w.hub.run(port, s * 60); for (let k = 0; k < 5 * hz && s * (goal - angle(w, port)) > 0; k++) wait(w, 1 / hz, hz); w.hub.run(port, 0); wait(w, 0.2, hz); };
const close = (w: World, newtons: number, hz = 60) => { w.hub.run("C", -20); for (let k = 0; k < 4 * hz && w.hub.force("E") < newtons; k++) wait(w, 1 / hz, hz); w.hub.run("C", 0); wait(w, 0.2, hz); };
/** The open hand is down around the thing. */
const around = (w: World, hz = 60) => { to(w, "A", 25, hz); to(w, "C", 58, hz); wait(w, 0.5, hz); to(w, "A", -24, hz); };
/** How high the lowest place of the finger's wheels is: the finger's motor is at 13.5 when the arm is level, 8 holes above them, and a wheel is 1.5 thick from its middle. */
const tip = (w: World) => 13.5 + 8 * Math.sin((angle(w, "A") * Math.PI) / 180) - 8 * Math.cos((angle(w, "C") * Math.PI) / 180) - 1.5;
const middle = (w: World, k: number) => new Vector3(...robot.placements[robot.hold!.list[k].at].pos).applyMatrix4((w as unknown as { passing: (i: number) => Matrix4 }).passing(robot.hold!.list[k].at));
/** Runs a program of the robot, with pieces of its code changed, and says what its check says. `chosen`: the thing somebody has put on the table; `buttons`: at its second somebody chooses another one. */
const run = async (k: number, chosen: number | null, swaps: [string, string][] = [], buttons: [at: number, who: number | null][] = [], hz = 30) => {
  const w = make(), left = [...buttons], frame = w.frame.bind(w); w.things!.want(chosen);
  w.frame = (dt: number) => { while (left.length && w.hub.time >= left[0][0]) w.things!.want(left.shift()![1]); return frame(dt === 0 ? 0 : 1 / hz); };
  let code = robot.programs[k].code;
  for (const [a, b] of swaps) { expect(code).toContain(a); code = code.replace(a, b); }
  const r = await runHeadless(w, code, () => "", 60);
  expect(r.error).toBeUndefined(); expect(r.finished).toBe(true);
  return { w, says: robot.programs[k].check!(w, model) };
};

test("the hand lies on the table until the motor lifts it, and nothing stands there yet", () => {
  const w = make(); expect(angle(w, "A")).toBe(-29); expect(robot.hold!.list.map(t => w.shows(t.at))).toEqual([false, false, false]);
  w.hub.run("A", -100); wait(w, 1); expect(Math.abs(angle(w, "A") + 29)).toBeLessThan(1.8); expect(w.hub.motors.A!.stalledFor).toBeGreaterThan(0.5);
  w.hub.run("A", 100); wait(w, 3); expect(Math.abs(angle(w, "A") - 75)).toBeLessThan(1.8);
  w.resetToBuilt(); expect(angle(w, "A")).toBe(0); w.resetToStart(); expect(angle(w, "A")).toBe(-29);
});

test("the program reads what the hand feels, the hand carries the bottle, and it stays upright", () => {
  for (const hz of [30, 60, 144]) {
    const w = make(); around(w, hz); expect(w.hub.force("E")).toBe(0);
    close(w, 1, hz); expect(w.hub.force("E")).toBeGreaterThanOrEqual(1); expect(w.hub.force("E")).toBeLessThan(1.45);
    const low = middle(w, BOTTLE); to(w, "A", 25, hz); const high = middle(w, BOTTLE);
    expect(low.y).toBeCloseTo(4, 3); expect(high.y - low.y).toBeGreaterThan(6); expect(high.y - low.y).toBeLessThan(7.5); // 8 holes · (sin 25° + sin 24°)
    expect(robot.readouts!(w, model)[1]).toEqual({ label: "Lifted", value: `${Math.round((high.y - low.y) * 8)} mm` });
  }
});

test("the finger's motor stalls when it can't press any harder, at about 1.5 newtons", () => {
  const w = make(); around(w); w.hub.run("C", -20); wait(w, 3);
  expect(w.hub.force("E")).toBeGreaterThan(1.4); expect(w.hub.force("E")).toBeLessThan(1.6); expect(w.hub.motors.C!.stalledFor).toBeGreaterThan(0.5);
  expect(angle(w, "C")).toBeGreaterThan(30); // the bottle keeps it open
  to(w, "C", 58); expect(w.hub.force("E")).toBe(0);
});

test("with nothing in the hand the finger stops at the sensor", () => {
  const w = make(); w.hub.run("C", -60); wait(w, 1); expect(Math.abs(angle(w, "C") + 5)).toBeLessThan(1.1); expect(w.hub.motors.C!.stalledFor).toBeGreaterThan(0.5); expect(w.hub.force("E")).toBe(0);
});

test("a closed hand can't go down through the bottle", () => {
  const w = make(); to(w, "A", 25); to(w, "C", 58); wait(w, 0.5); to(w, "C", 20); w.hub.run("A", -60); wait(w, 2);
  expect(tip(w)).toBeGreaterThan(5.1); expect(tip(w)).toBeLessThan(5.6); expect(w.hub.motors.A!.stalledFor).toBeGreaterThan(0.5);
  to(w, "C", 58); w.hub.run("A", -60); wait(w, 2); expect(angle(w, "A")).toBeLessThan(-28);
});

test("nothing on the table is as high as the finger's motor when the hand is down", () => {
  const under = 13.5 - 8 * Math.sin((25 * Math.PI) / 180) - 1.5; // the motor's middle when the arm is level, the arm's 8 holes, and half of the motor
  for (const t of robot.hold!.list) { const p = robot.placements[t.at], straw = p.args!.shape === "carton" ? 1.6 : 0; expect(+p.args!.y + straw).toBeLessThan(under); expect(p.pos[1]).toBe(+p.args!.y / 2); expect(t.tall).toBeLessThanOrEqual(+p.args!.y); expect(+p.args!.x).toBe(t.width); }
});

test("the bottle fades in when the hand is up and open", () => {
  const w = make(), at = robot.hold!.list[BOTTLE].at; to(w, "A", 25); expect(w.seen(at)).toBe(0); w.hub.run("C", 60);
  const seen: number[] = []; for (let k = 0; k < 120; k++) { wait(w, 1 / 60); seen.push(w.seen(at)); }
  expect(seen.filter(x => x > 0 && x < 1).length).toBeGreaterThan(10); expect(seen.at(-1)).toBe(1); expect(w.seen(robot.hold!.list[CUP].at)).toBe(0);
});

test("a squashed cup is narrower, and a new one comes afterwards", () => {
  const w = make(); w.things!.want(CUP); around(w); close(w, 0.7);
  expect(w.things!.flat).toBe(true); const at = robot.hold!.list[CUP].at, scale = () => new Vector3().setFromMatrixScale((w as unknown as { passing: (i: number) => Matrix4 }).passing(at)).x;
  expect(w.dented(at)!.wide).toBeLessThan(1); expect(w.dented(at)!.dir.x).toBeCloseTo(-1, 5); expect(scale()).toBe(1); // the picture dents it, so the whole of it isn't made narrow as well
  close(w, 1.2); const wide = w.dented(at)!.wide; expect(wide).toBeLessThan(0.6); to(w, "C", 58); expect(w.dented(at)!.wide).toBeCloseTo(0.6, 5); expect(w.dented(at)!.up).toBeGreaterThan(3); expect(w.dented(at)!.up).toBeLessThan(5);
  to(w, "A", 25); wait(w, 0.5); expect(w.dented(at)).toBeNull(); expect(w.shows(at)).toBe(true);
});

test("pick it up: the bottle needs a firm grip, and the check says what went wrong", async () => {
  expect((await run(0, null)).says).toBeUndefined();
  expect((await run(0, null, [["GRIP = 12", "GRIP = 30"]])).says).toBeUndefined(); // the finger gives its best and goes on
  expect((await run(0, null, [["GRIP = 12", "GRIP = 5"]])).says).toMatch(/^The bottle slipped and stayed on the table. The finger pressed with only 0\.[5-8] newtons/);
  expect((await run(0, CUP)).says).toMatch(/^The paper cup is squashed\. It gives way at 0\.5 newtons/);
  expect((await run(0, CARTON)).says).toMatch(/^The juice carton is squashed\. It gives way at 1\.1/);
  expect((await run(0, CUP, [["GRIP = 12", "GRIP = 2"]])).says).toBeUndefined();
  expect((await run(0, null, [["sleep_ms(2000)", "sleep_ms(500)"]])).says).toMatch(/held the bottle up for only 1\.\d seconds\. Hold it for 2 seconds/);
}, 60000);

test("pick it up: every way to end it badly has its own words", async () => {
  const down = "    await motor.run_to_absolute_position(port.A, DOWN, 50)\n    await motor.run_to_absolute_position(port.C, OPEN, 100)\n    await motor.run_to_absolute_position(port.A, UP, 50)\n\n";
  expect((await run(0, null, [[down, "\n"]])).says).toMatch(/still up in the air/);
  expect((await run(0, null, [[down, "    await motor.run_to_absolute_position(port.C, OPEN, 100)\n\n"]])).says).toMatch(/finger opened while the bottle was in the air, and it fell/);
  expect((await run(0, null, [[down, "    await motor.run_to_absolute_position(port.C, OPEN, 100)\n\n"], ["await close(GRIP)\n    await motor.run_to_absolute_position(port.A, UP", "await close(GRIP)\n    await motor.run_to_absolute_position(port.A, -5"]])).says).toMatch(/finger opened while/); // from below 30 mm too
  expect((await run(0, null, [[down, "    await motor.run_to_absolute_position(port.A, DOWN, 50)\n\n"]])).says).toMatch(/finger still holds it/);
  expect((await run(0, null, [["    await close(GRIP)\n", ""]])).says).toMatch(/hasn't closed on anything/);
  expect((await run(0, null, [["    await motor.run_to_absolute_position(port.C, OPEN, 100)\n", ""]])).says).toMatch(/Lower the open hand first/);
  expect((await run(0, null, [["OPEN = 60 ", "OPEN = 20 "]])).says).toMatch(/Nothing stands on the table/);
  expect((await run(0, null, [["await close(GRIP)\n    await motor.run_to_absolute_position(port.A, UP", "await close(GRIP)\n    await motor.run_to_absolute_position(port.A, -10"]])).says).toMatch(/came up by only 1\d mm/);
}, 60000);

test("pick it up: the buttons under the picture never spoil a run", async () => {
  for (const at of [0.1, 2.5, 5, 7.5, 10]) expect((await run(0, null, [], [[at, BOTTLE], [at + 0.3, null]])).says).toBeUndefined();
  expect((await run(0, null, [], [[6.5, CUP]])).says).toBeUndefined(); // it has to wait until the bottle is back
  expect((await run(0, null, [["sleep_ms(500)", "sleep_ms(1500)"], ["GRIP = 12", "GRIP = 2"]], [[2.8, CUP]])).says).toBeUndefined(); // in time
}, 60000);

test("firmer until it holds: it tries again and again, with each of the three", async () => {
  const { w, says } = await run(1, null); expect(says).toBeUndefined();
  const { tries } = w.things!.stays[0]; expect(tries.length).toBeGreaterThan(2); expect(tries[0].high).toBe(0); expect(tries.at(-1)!.high).toBeGreaterThan(50);
  expect((await run(1, CARTON)).says).toBeUndefined(); expect((await run(1, CUP)).says).toBeUndefined();
  expect((await run(1, null, [["grip = 2", "grip = 12"]])).says).toMatch(/^The bottle didn't slip at the first try/);
  expect((await run(1, CARTON, [["grip = 2", "grip = 10"]])).says).toMatch(/didn't slip|squashed|would do/);
}, 60000);

test("firmer until it holds: how big the steps may be", async () => {
  expect((await run(1, null, [["grip = grip + 3", "grip = grip + 13"]], [], 60)).says).toMatch(/^The hand held the bottle with 1\.5 newtons, and 1\.0 newtons would do/);
  for (const more of [2, 4, 5]) expect((await run(1, null, [["grip = grip + 3", `grip = grip + ${more}`]])).says).toBeUndefined();
  expect((await run(1, null, [["grip < 16", "grip < 6"]])).says).toMatch(/slipped and stayed/);
}, 60000);

test("the right grip for each: all three, whole", async () => {
  const { w, says } = await run(2, null); expect(says).toBeUndefined();
  expect(w.things!.stays.filter(s => s.tries.length).map(s => s.who)).toEqual([BOTTLE, CUP, CARTON]);
  expect((await run(2, null, [["return 2 ", "return 12 "]])).says).toMatch(/paper cup is squashed/);
  expect((await run(2, null, [["return 7 ", "return 3 "]])).says).toMatch(/juice carton slipped/);
  expect((await run(2, null, [["range(3)", "range(2)"]])).says).toMatch(/Still missing: the juice carton\. The next thing comes/);
  expect((await run(2, BOTTLE)).says).toMatch(/Still missing: the paper cup and the juice carton\. Press In turn/);
}, 60000);

test("every program reaches its goal, however many pictures there are in a second", async () => {
  for (const hz of [15, 60]) for (const k of [0, 1, 2]) expect([hz, k, (await run(k, null, [], [], hz)).says]).toEqual([hz, k, undefined]);
  for (const who of [CUP, CARTON]) expect((await run(1, who, [], [], 15)).says).toBeUndefined();
  expect((await run(1, null, [["grip = 2", "grip = 3"]], [], 15)).says).toBeUndefined(); // on a slow screen the finger goes further before the program sees it
}, 60000);

test("firmer until it holds: a button pressed while it tries doesn't spoil it, and a quick finger gets good advice", async () => {
  for (const [at, who] of [[0.1, CUP], [3, CARTON], [6, CUP], [8, CARTON], [10, CUP]]) expect([at, (await run(1, null, [], [[at, who]])).says]).toEqual([at, undefined]);
  const { says } = await run(1, null, [["port.C, -10)", "port.C, -100)"]]); expect(says).toMatch(/didn't slip at the first try, when the finger pressed with 1\.[0-5] newtons\. Start with a gentler grip or close the finger more slowly|with 1\.5 newtons, and 1\.0 newtons would do\. Get firmer in smaller steps, or close the finger more slowly/);
}, 60000);

test("the right grip for each: it has to be right at the first try, and what is missing has a reason", async () => {
  const search = `grip = 2
        while True:
            await close(grip)
            await arm(UP)
            await runloop.sleep_ms(200)
            if force_sensor.force(port.E) > 0:
                break
            await finger(OPEN)
            await arm(DOWN)
            grip = grip + 2`;
  expect((await run(2, null, [["await close(grip_for(angle))\n        await arm(UP)", search]])).says).toMatch(/^The bottle slipped before the hand held it/);
  const touch = "await close(2)\n        await finger(OPEN)\n        ";
  expect((await run(2, null, [["await close(grip_for(angle))\n        await arm(UP)", `${touch}await close(grip_for(angle))\n        await arm(UP)`]])).says).toBeUndefined(); // it tried nothing with that touch
}, 60000);

test("the right grip for each: a finger that opens too little gets nothing new to hold", async () => {
  expect((await run(2, null, [["OPEN = 60 ", "OPEN = 45 "], ["range(500)", "range(150)"]])).says).toMatch(/Still missing: the paper cup and the juice carton\. .* turn motor C to 60/);
}, 60000);

test("where nobody can run a program, nothing invisible stands in the way", () => {
  const w = new World(robot, step); expect(w.things).toBeNull(); w.setMotor("C", 60); w.setMotor("A", -25); w.tick(0); w.setMotor("C", 0); w.tick(0); expect(w.solver.value.size).toBeGreaterThan(0); expect(w.force("E")).toBe(0);
});

test("a hand for your job goes on and on, and counts", async () => {
  const w = make(), r = await runHeadless(w, robot.programs[3].code, () => "", 25);
  expect(r.error).toBeUndefined(); expect(w.hub.matrix).toBe("3"); expect(w.things!.stays.every(s => !s.crushed)).toBe(true);
}, 60000);
