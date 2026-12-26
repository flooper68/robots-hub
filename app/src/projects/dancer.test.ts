import { expect, test } from "bun:test";
import { World } from "../sim/World";
import { Trail } from "../sim/trail";
import dancer from "./dancer";

const make = () => new World(dancer, dancer.steps.length - 1, { atStart: true });
const run = (w: World, seconds: number, dt = 1 / 60) => { for (let i = 0; i < Math.round(seconds / dt); i++) w.frame(dt); };
const quick = { acc: 5000, dec: 5000 };
const [three, beat, spin, own] = dancer.programs.map(p => (w: World) => p.check!(w));
type Legs = [left: number, right: number, turn?: number];
const send = (w: World, [left, right, turn]: Legs, v = 500) => {
  void w.hub.runToRelativePosition("C", -left, v, quick); void w.hub.runToRelativePosition("E", right, v, quick);
  if (turn !== undefined) void w.hub.runToRelativePosition("A", turn, 500, quick);
};
/** One pose after the other, 0.5 s each. */
const moves = (list: Legs[], dt?: number) => { const w = make(); for (const m of list) { send(w, m); void w.hub.sleep(500); run(w, 0.5, dt); } return w; };
/** The same with a beep at the start of each. `late`: seconds that one beep comes late. `lead`: seconds between a beep and the move after it. */
const danced = (list: Legs[], { late = {}, gap = 0.5, lead = 0, v = 500, end = 0.5, dt }: { late?: Record<number, number>; gap?: number; lead?: number; v?: number; end?: number; dt?: number } = {}) => {
  const w = make();
  list.forEach((m, i) => {
    const begun = w.hub.time, off = late[i] ?? 0;
    void w.hub.sleep(gap * 1000);
    if (off) run(w, off, dt);
    w.hub.beep(440, 50);
    if (lead) run(w, lead, dt);
    send(w, m, v); run(w, gap - (w.hub.time - begun), dt);
  });
  void w.hub.sleep(end * 1000); run(w, end, dt);
  return w;
};
const KICKS: Legs[] = [[85, 0], [0, 0], [0, 85], [0, 0]], EIGHT = [...KICKS, ...KICKS];
const FOUR: Legs[] = [[85, 0], [0, 85], [85, 85], [0, 0]], SIXTEEN = [...FOUR, ...FOUR, ...FOUR, ...FOUR];

test("three moves: each leg alone, both at once, in any order and at any speed of the screen", () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) expect(three(moves([[85, 0], [0, 0], [0, 85], [0, 0], [85, 85], [0, 0]], dt))).toBeUndefined();
  expect(three(moves([[70, 70], [70, 0], [0, 70], [0, 0]]))).toBeUndefined();
  expect(three(make())).toContain("left leg hasn't swung out");
  expect(three(moves([[0, 85], [0, 0], [85, 85], [0, 0]]))).toContain("left leg hasn't swung out");
  expect(three(moves([[85, 0], [0, 0], [85, 85], [0, 0]]))).toContain("right leg hasn't swung out");
  expect(three(moves([[85, 0], [0, 0], [0, 85], [0, 0]]))).toContain("both been 60° out");
  expect(three(moves([[60, 0], [0, 60], [60, 60], [0, 0]]))).toBeUndefined();
  expect(three(moves([[50, 0], [0, 50], [50, 50], [0, 0]]))).toContain("left leg hasn't");
  expect(three(moves([[85, 0], [0, 85], [85, 85], [0, 40]]))).toBe("At the end the right leg leans 40° to the right. It should point straight up.");
  expect(three(moves([[85, 0], [0, 85], [85, 85], [40, 0]]))).toBe("At the end the left leg leans 40° to the left. It should point straight up.");
  expect(three(moves([[85, 0], [0, 85], [85, 85], [0, -8]]))).toBe("At the end the right leg leans 8° to the left. It should point straight up.");
  expect(three(moves([[85, 0], [0, 85], [85, 85], [0, 0, 90]]))).toContain("turned 90° away from the front");
});

test("slow and fast screens make no difference to the beat", () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) expect(beat(danced(EIGHT, { dt }))).toBeUndefined();
});

test("a dance is on the beat when it moves away from each beep, or arrives at it", () => {
  expect(beat(danced(EIGHT))).toBeUndefined();
  expect(beat(danced(EIGHT, { gap: 1, lead: 0.5 }))).toBeUndefined();
  expect(beat(danced(EIGHT, { gap: 0.4 }))).toBeUndefined();
  expect(beat(danced(EIGHT.slice(1)))).toBe("The hub beeped 7 times. The dance needs 8 beeps or more.");
  expect(beat(danced(EIGHT, { late: { 3: 0.15 } }))).toBe("Between beeps 3 and 4 there were 0.65 s, but between beeps 5 and 6 there were 0.50 s. It should always be the same time.");
  expect(beat(danced(EIGHT, { late: { 3: 0.03 } }))).toBeUndefined();
  expect(beat(danced([[85, 0], [85, 0], ...EIGHT]))).toBe("At beep 3 the dancer stood almost as it did at beep 2. A leg or the whole dancer should have turned by 20° or more.");
  expect(beat(danced([[20, 0], [0, 0], ...EIGHT]))).toBeUndefined();
  expect(beat(danced([[15, 0], [0, 0], ...EIGHT]))).toBe("At beep 2 the dancer stood almost as it did at beep 1. A leg or the whole dancer should have turned by 20° or more.");
  expect(beat(danced(EIGHT, { v: 180 }))).toContain("the left leg was still on its way");
  expect(beat(danced(EIGHT.map(([left, right]): Legs => [right, left]), { v: 180 }))).toContain("the right leg was still on its way");
  expect(beat(danced([...EIGHT, [0, 60]]))).toContain("right leg leans 60°");
  expect(beat(danced([[0, 0, 90], [0, 0, 0], ...EIGHT]))).toBeUndefined(); // the whole dancer may move instead
});

test("legs that wave without listening to the beat don't pass", () => {
  const w = make();
  for (let i = 0; i < 90; i++) { if (i % 5 === 0) w.hub.beep(440, 50); if (i % 7 === 0) send(w, i % 14 ? [0, 0] : [85, 85], 250); void w.hub.sleep(100); run(w, 0.1); }
  send(w, [0, 0]); void w.hub.sleep(500); run(w, 0.5);
  expect(beat(w)).toContain("was still on its way");
});

test("a leg that goes to and fro without ever standing still doesn't pass, however slow it is", () => {
  for (const gap of [0.5, 1, 1.5, 2]) for (const out of [22, 30, 45]) for (const side of [0, 1]) {
    // it turns round at each beep
    const list = Array.from({ length: 10 }, (_, i): Legs => { const a = i % 2 ? 0 : out; return side ? [0, a] : [a, 0]; });
    expect(beat(danced(list, { gap, v: out / gap }))).toContain(`the ${side ? "right" : "left"} leg was still on its way`);
  }
  // told to turn round at the beep, it runs on a little, brakes and comes back: at some moment it is where it was
  const w = make();
  for (let i = 0; i < 10; i++) { w.hub.beep(440, 50); void w.hub.runToRelativePosition("C", i % 2 ? 0 : -50, 50); void w.hub.sleep(1000); run(w, 1); }
  expect(beat(w)).toContain("the left leg was still on its way");
  expect(beat(danced(EIGHT, { gap: 2, v: 60 }))).toBeUndefined(); // slow, but it stands before the next beep
});

test("a leg that arrives and then waits for the next move stands still, also when the beep comes right after it has arrived", () => {
  for (const wait of [0.1, 0.3, 0.7, 1.5]) for (const how of [quick, {}]) for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
    const w = make();
    for (const [left, right] of EIGHT) {
      const there = [w.hub.runToRelativePosition("C", -left, 500, how), w.hub.runToRelativePosition("E", right, 500, how)]; let done = false;
      void Promise.all(there); void w.hub.sleep(3000);
      while (!done) { run(w, dt, dt); done = Math.abs(w.hub.angles().C! + left) < 0.01 && Math.abs(w.hub.angles().E! - right) < 0.01; }
      w.hub.beep(440, 50); run(w, wait, dt);
    }
    expect(beat(w)).toBeUndefined();
  }
});

test("silent beeps don't count", () => {
  const w = danced(EIGHT);
  w.hub.played.forEach(b => (b.volume = 0));
  expect(beat(w)).toContain("beeped 0 times");
});

/** Winds up, makes a turn of `whole` with the legs going `out` and in, and unwinds. */
const headspin = ({ from = -180, to = 180, out = 70, stop = false, pause = false, home = 0, still = false }: { from?: number; to?: number; out?: number; stop?: boolean; pause?: boolean; home?: number; still?: boolean } = {}) => {
  const w = make(), turn = (a: number, s: number) => { void w.hub.runToRelativePosition("A", a, 300); void w.hub.sleep(s * 1000); };
  turn(from, 1); run(w, 1); turn(stop || pause ? 0 : to, 1.8);
  for (let k = 0; k < 3; k++) { if (!still) send(w, [out, out]); run(w, 0.3); if (!still) send(w, [10, 10]); run(w, 0.3); }
  if (stop) { turn(-20, 0.5); run(w, 0.5); turn(to, 1.5); run(w, 1.5); }
  if (pause) { turn(to, 1.5); run(w, 1.5); }
  send(w, [0, 0]); turn(home, 1.5); run(w, 1.5);
  return w;
};
test("a headspin is one whole turn with moving legs, and never winds up the cables", () => {
  expect(spin(headspin())).toBeUndefined();
  expect(spin(headspin({ from: 180, to: -180 }))).toBeUndefined();
  expect(spin(headspin({ from: 0, to: 180 }))).toBe("The dancer turned 180° in one go. A whole turn is 360°.");
  expect(spin(headspin({ stop: true }))).toBe("The dancer turned 200° in one go. A whole turn is 360°."); // it turns back a little on the way
  expect(spin(headspin({ pause: true }))).toBe("The dancer turned 180° in one go. A whole turn is 360°.");
  expect(spin(headspin({ still: true }))).toContain("leg moved only 0°");
  expect(spin(headspin({ out: 41 }))).toBeUndefined();
  expect(spin(headspin({ out: 35 }))).toContain("leg moved only");
  expect(spin(headspin({ from: 0, to: 360 }))).toBe("The dancer turned 360° away from the front. More than half a turn winds up the cables of the legs.");
  expect(spin(headspin({ home: 90 }))).toBe("At the end the dancer is turned 90° away from the front.");
  expect(spin(make())).toContain("turned 0°");
});

test("the message names the leg that moved too little, and how far that one went", () => {
  const w = make(), turn = (a: number, s: number) => { void w.hub.runToRelativePosition("A", a, 300); void w.hub.sleep(s * 1000); };
  turn(-180, 1); run(w, 1); turn(180, 1.8); send(w, [30, 10]); run(w, 0.9); send(w, [0, 0]); run(w, 0.9); turn(0, 1); run(w, 1);
  expect(spin(w)).toBe("During the whole turn the left leg moved only 30°. Both legs should move by 40° or more.");
});

test("a whole turn with still legs doesn't spoil another one with moving legs", () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) for (const v of [250, 300, 400]) for (const first of [-180, 180]) for (const lively of [1, 2]) {
    const w = make();
    [first, -first, first, 0].forEach((a, i) => { void w.hub.runToRelativePosition("A", a, v); const s = (i === 1 || i === 2 ? 360 : 180) / v + 0.6; void w.hub.sleep(s * 1000); if (i === lively) { send(w, [70, 70]); run(w, 0.4, dt); send(w, [0, 0]); run(w, s - 0.4, dt); } else run(w, s, dt); });
    expect(spin(w)).toBeUndefined();
  }
});

test("legs that move only before or after the whole turn don't count as during it", () => {
  const w = make();
  send(w, [70, 70]); void w.hub.sleep(500); run(w, 0.5); send(w, [0, 0]); void w.hub.sleep(500); run(w, 0.5);
  for (const [a, s] of [[-180, 1], [180, 1.8], [0, 1]]) { void w.hub.runToRelativePosition("A", a, 300); void w.hub.sleep(s * 1000); run(w, s); }
  expect(spin(w)).toContain("leg moved only 0°");
});

test("a dance of your own needs 16 beeps and four different poses", () => {
  expect(own(danced(SIXTEEN))).toBeUndefined();
  expect(own(danced(SIXTEEN.slice(4)))).toContain("beeped 12 times. The dance needs 16 beeps");
  expect(own(danced([...EIGHT, ...EIGHT]))).toBe("At the beeps the dancer stood in 3 different poses. It needs 4 or more.");
  expect(own(danced([...EIGHT, ...EIGHT.slice(2), [0, 0, 90], [0, 0, 0]]))).toBeUndefined(); // facing another way is a pose too
  // half a turn one way looks like half a turn the other way
  const halves: Legs[] = [[0, 0, 180], [0, 0, 0], [0, 0, -180], [85, 0, 0]], round = [...halves, ...halves, ...halves, ...halves];
  expect(own(danced([...round, [0, 0, 0]], { gap: 0.8, end: 0.8 }))).toBe("At the beeps the dancer stood in 3 different poses. It needs 4 or more.");
  expect(own(danced([...round, [0, 85, 0], [0, 0, 0]], { gap: 0.8, end: 0.8 }))).toBeUndefined();
  // the first of these lies between two others and is no help
  const between: Legs[] = [[85, 15], [0, 0], [85, 30], [0, 0], [85, 0], [0, 0], [0, 85], [0, 0]];
  expect(own(danced([...between, ...between]))).toBeUndefined();
});

test("a program that ran for longer than the trail remembers isn't judged", () => {
  const w = danced(EIGHT);
  for (const check of [three, beat, spin, own]) { w.trail!.full = true; expect(check(w)).toContain("ran for so long"); }
});

test("the legs stop each other instead of going through each other", () => {
  const w = moves([[-60, 0]]);
  expect(w.hub.angles().C!).toBeGreaterThan(5); expect(w.hub.angles().C!).toBeLessThan(40);
  const both = moves([[-45, 45]]); // to the same side together there is room
  expect(both.hub.angles().C!).toBeCloseTo(45, 0); expect(both.hub.angles().E!).toBeCloseTo(45, 0);
  // the trail says where the leg was, not where it was sent
  expect(Math.max(...w.trail!.stands.map(s => s.at[1]))).toBeLessThanOrEqual(w.hub.angles().C! + 0.6);
});

test("the trail knows where the motors were at any moment, and forgets it when the robot goes back to its start", () => {
  const t = new Trail(["A", "B"]);
  expect(t.when(3)).toEqual([0, 0]);
  t.step(1, { A: 0, B: 5 }); t.step(2, { A: 0.4, B: 5 }); t.step(3, { A: 10, B: 5 }); t.step(4, { A: 10, B: 6 });
  expect(t.stands).toHaveLength(3); // less than half a degree is no new place
  expect(t.when(0)).toEqual([0, 5]); expect(t.when(2.9)).toEqual([0, 5]); expect(t.when(3)).toEqual([10, 5]); expect(t.when(99)).toEqual([10, 6]);
  for (let i = 0; i < 90000; i++) t.step(5 + i, { A: i });
  expect(t.full).toBe(false); expect(t.when(80005)).toEqual([80000, 0]);
  for (let i = 90000; i < 110000; i++) t.step(5 + i, { A: i });
  expect(t.stands).toHaveLength(100000); expect(t.full).toBe(true); expect(t.when(80005)).toEqual([80000, 0]); // it says so when there is no more room, and loses nothing
  t.reset(); expect(t.full).toBe(false); expect(t.stands).toHaveLength(0);
  const w = moves([[85, 0]]);
  expect(w.trail!.stands.length).toBeGreaterThan(50);
  w.resetToStart(); expect(w.trail!.stands).toHaveLength(0);
  w.setMotor("C", -50); run(w, 1); expect(w.trail!.stands).toHaveLength(0); // a slider is no program
  for (const again of [(x: World) => x.resetToBuilt(), (x: World) => x.useDynamics(null)]) { const x = moves([[85, 0]]); expect(x.trail!.stands.length).toBeGreaterThan(50); again(x); expect(x.trail!.stands).toHaveLength(0); }
});
