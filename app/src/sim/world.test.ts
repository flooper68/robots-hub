import type { RigidBody } from "@dimforge/rapier3d-compat";
import { expect, test } from "bun:test";
import * as THREE from "three";
import { dynOptions } from "../library/mech/kit";
import { MECHANISMS } from "../library/mechanisms";
import { modelOf } from "../library/models";
import { PROJECTS } from "../projects";
import { PLASTIC } from "../parts/materials";
import { orient } from "../library/orient";
import { robot } from "../projects/build";
import { Dynamics, loadRapier, NCM } from "./dynamics";
import { World } from "./World";

const world = (id: string) => { const m = modelOf(id)!, def = MECHANISMS.find(x => x.id === id)!; return { m, def, w: new World(m.project, m.step) }; };
const run = (w: World, seconds: number) => { for (let i = 0; i < seconds * 60; i++) w.tick(1 / 60); };

test("after a reset the motors stay at zero", () => {
  const { w } = world("gear");
  void w.hub.runForDegrees("A", 360, 720);
  run(w, 2);
  expect(w.hub.angles().A).toBeCloseTo(360, 0);
  w.resetToBuilt();
  run(w, 0.2);
  expect(w.hub.angles().A).toBeCloseTo(0, 3);
});

test("a clutch that has slipped takes the arm back at once", async () => {
  const { m, def, w } = world("clutch"), P = m.project.placements;
  w.useDynamics(new Dynamics(await loadRapier(), w.mech, P, i => P[i].step <= m.step, dynOptions(def, m)));
  const arm = () => parseFloat(def.readouts!(w, m).find(r => r.k === "Arm")!.v.replace("−", "-"));
  void w.hub.runForDegrees("A", 360, 240);
  run(w, 2);
  const stopped = arm();
  expect(stopped).toBeGreaterThan(55); expect(stopped).toBeLessThan(70);
  void w.hub.runForDegrees("A", -60, 240);
  run(w, 0.8);
  expect(stopped - arm()).toBeGreaterThan(45);
});

test("a hand pushes a block, holds it, carries it and lets it fall", async () => {
  const p = PROJECTS.find(p => p.id === "arm")!, w = new World(p, Math.max(...p.placements.map(x => x.step)), { atStart: true });
  const block = p.placements.findIndex(x => x.args?.grip), at = () => new THREE.Vector3(...p.placements[block].pos).applyMatrix4(w.propMatrix(block)!);
  const go = async (to: Partial<Record<"A" | "B" | "C" | "E", number>>, seconds = 2) => {
    for (const [port, deg] of Object.entries(to) as ["A", number][]) void w.hub.runForDegrees(port, deg - w.hub.angles()[port]!, 200);
    for (let i = 0; i < seconds * 60; i++) { w.tick(1 / 60); await Promise.resolve(); }
  };
  /** The arm's own sum: shoulder and elbow for a hand 133 mm out and this many mm up. */
  const hand = (up: number) => {
    const x = 125, y = up - 92, far = Math.hypot(x, y), upper = Math.atan2(y, x) + Math.acos((64 ** 2 + far ** 2 - 127 ** 2) / (128 * far)), fore = Math.atan2(y - 64 * Math.sin(upper), x - 64 * Math.cos(upper));
    return { B: THREE.MathUtils.radToDeg(upper) - 90, C: -THREE.MathUtils.radToDeg(fore) - 22.8 };
  };
  const from = at(), low = hand(3), high = hand(45);
  for (const up of [45, 30, 20, 10]) await go(hand(up), 1); // step by step, as its program does
  await go(low);
  expect(at().distanceTo(from)).toBeLessThan(0.01); // the open hand goes round it
  await go({ E: 60 });
  expect(at().x - from.x).toBeGreaterThan(0.1); // one finger pushed it to the other
  expect(w.hub.angles().E).toBeLessThan(45); // and couldn't close further
  await go(high); await go({ A: -270 });
  expect(at().y).toBeGreaterThan(3);
  expect(Math.abs(at().x - 4)).toBeLessThan(0.1); // a quarter turn to the right
  const before = at();
  await go({ E: 0 });
  expect(at().y).toBeCloseTo(1.2, 5); // straight down onto the table
  expect(Math.hypot(at().x - before.x, at().z - before.z)).toBeLessThan(0.3);
  w.resetToStart();
  expect(at().distanceTo(from)).toBeLessThan(1e-9);
});

/** How far a light arm on a motor sags, in degrees, when so many N·cm turn it for a second and a half. */
async function sag(part: "motorM" | "motorL", load: number) {
  const m = robot({
    id: "arm-on-a-motor", name: "", time: "", level: "Beginner", engine: "dynamic", blurb: "", done: "", camera: { pos: [9, 9, 9], target: [0, 0, 0] },
    build: b => { b.step("Arm", "", [""]); b.add("hub", [-3, 9.5, -6.5]).pin([1, 9, -3]).pin([-7, 9, -3]).add(part, [0, 9, 0], { args: { port: "A" } }); b.axle(3, [0, 9, 1]).add("lbeam", [0, 6, 1.5], { args: { a: 2, b: 4 } }, "arm"); },
    controls: [], components: [], programs: [{ title: "", goal: "", desc: "", ideas: [], uses: [], code: "" }],
  });
  const w = new World(m, m.steps.length - 1, { atStart: true }), P = m.placements, d = new Dynamics(await loadRapier(), w.mech, P, () => true);
  const beam = P.findIndex(p => p.part === "lbeam"), at = [...w.mech.members].find(([, parts]) => [...parts].includes(beam))![0];
  const body = (d as unknown as { bodies: Map<number, RigidBody> }).bodies.get(at)!, arm = 3;
  for (let i = 0; i < 90; i++) {
    const a = THREE.MathUtils.degToRad(d.at().A), out = new THREE.Vector3(Math.sin(a), -Math.cos(a), 0), push = (load * NCM) / arm; // along the turn, at the arm's far end
    body.resetForces(true); body.resetTorques(true);
    body.addForceAtPoint({ x: Math.cos(a) * push, y: Math.sin(a) * push, z: 0 }, { x: out.x * arm, y: 9 + out.y * arm, z: 1.5 }, true);
    d.step(1 / 60, { A: 0 });
  }
  return Math.abs(d.at().A);
}
test("a motor holds as much as the makers say, and no more, also with a light arm on it", async () => {
  expect(await sag("motorM", 7)).toBeLessThan(5);
  expect(await sag("motorM", 10)).toBeGreaterThan(20);
  expect(await sag("motorL", 16)).toBeLessThan(10);
  expect(await sag("motorL", 22)).toBeGreaterThan(20);
});

test("a motor that jams stays where it is, and its program goes on", async () => {
  const { m, def, w } = world("ratchet"), P = m.project.placements;
  w.useDynamics(new Dynamics(await loadRapier(), w.mech, P, i => P[i].step <= m.step, dynOptions(def, m)));
  let over = false;
  void w.hub.runForDegrees("A", -180, 200).then(() => { over = true; });
  for (let i = 0; i < 180 && !over; i++) { w.tick(1 / 60); await Promise.resolve(); }
  expect(over).toBe(true);
  expect(w.hub.angles().A!).toBeGreaterThan(-60); // the pawl holds the wheel
});

test("a slow motor that is blocked gives up, whatever the length of a step", async () => {
  const { m } = world("linkgrip"), w = new World(m.project, m.step, { solid: true });
  for (const hz of [60, 240]) {
    void w.hub.runForDegrees("A", -55 - w.hub.angles().A!, 700); run(w, 0.4);
    let over = false; const from = w.hub.time;
    void w.hub.runForDegrees("A", -25, 60).then(() => { over = true; }); // the fingers meet after about 58°
    while (w.hub.time - from < 0.7 && !over) { w.tick(1 / hz); await Promise.resolve(); }
    expect(over).toBe(true);
    expect(w.hub.angles().A!).toBeGreaterThan(-60);
    // however long it was blocked, it turns back when it is told to
    w.hub.run("A", -60); for (let i = 0; i < hz / 2; i++) w.tick(1 / hz);
    const shut = w.hub.angles().A!;
    void w.hub.runForDegrees("A", 20, 60); for (let i = 0; i < hz / 2; i++) w.tick(1 / hz);
    expect(w.hub.angles().A! - shut).toBeGreaterThan(18);
  }
});

test("a colour sensor sees tape on a box and on a slope, and nothing of it beside it", () => {
  const steep = 0.2, up = (d: number, h: number): [number, number, number] => [30 + d * Math.cos(steep) - h * Math.sin(steep), d * Math.sin(steep) + h * Math.cos(steep), 0];
  const p = robot({ id: "t", name: "t", time: "", level: "Beginner", blurb: "", camera: { pos: [1, 1, 1], target: [0, 0, 0] }, programs: [{ title: "", desc: "", code: "" }], build: b => {
    b.step("One", "", [], {}); b.add("hub", [0, 20, 0], {}, "hub");
    b.add("block", [10, 1, 0], { args: { x: 10, y: 2, z: 10, color: "#e6d3a3" }, prop: true });
    b.add("tape", [10, 2.03, 0], { args: { x: 4, z: 6, color: PLASTIC.blue }, prop: true });
    b.add("tape", [11, 2.05, 0], { args: { x: 2, z: 6, color: PLASTIC.red }, prop: true });
    b.add("block", [-10, 1, 0], { args: { x: 4, y: 2, z: 10, color: "#e6d3a3" }, prop: true }); b.add("block", [-13, 0.5, 0], { args: { x: 2, y: 1, z: 10, color: "#e6d3a3" }, prop: true });
    b.add("tape", [-10, 2.03, 0], { args: { x: 8, z: 6, color: PLASTIC.blue }, prop: true }); b.beam(3, [-11, 5, 2], [0, 0, 0], PLASTIC.yellow); b.beam(3, [-11, 1.6, -2], [0, 0, 0], PLASTIC.yellow);
    b.add("block", up(10, -0.5), { rot: [0, 0, steep], args: { x: 20, y: 1, z: 10, color: "#e6d3a3" }, prop: true });
    b.add("tape", up(10, 0.03), { rot: [0, 0, steep], args: { x: 4, z: 6, color: PLASTIC.blue }, prop: true });
  } });
  const w = new World(p, p.steps.length - 1), down = new THREE.Vector3(0, -1, 0), at = (x: number, z = 0) => w.senses.look(new THREE.Vector3(x, 10, z), down, 30, new Set())!.colour;
  expect(at(9)).toBe(PLASTIC.blue); expect(at(11)).toBe(PLASTIC.red); // the one laid last
  expect(at(7)).toBe("#e6d3a3"); expect(at(9, 4)).toBe("#e6d3a3");
  expect(at(up(10, 0)[0])).toBe(PLASTIC.blue); expect(at(up(7, 0)[0])).toBe("#e6d3a3"); expect(at(up(13, 0)[0])).toBe("#e6d3a3");
  expect(at(10, 7)).toBe(at(-20)); // beside the box: the floor
  // a tape that reaches over the edge colours neither the lower box nor the floor under it, and not a part above it either
  expect(at(-10)).toBe(PLASTIC.blue); expect(at(-13)).toBe("#e6d3a3"); expect(at(-7)).toBe(at(-20)); expect(at(-10.5, 2)).toBe(PLASTIC.yellow); expect(at(-10.5, -2)).toBe(PLASTIC.yellow);
});

test("the colours a program has seen are kept for each sensor", () => {
  const p = robot({ id: "t", name: "t", time: "", level: "Beginner", blurb: "", components: [], camera: { pos: [1, 1, 1], target: [0, 0, 0] }, programs: [{ title: "", desc: "", code: "" }], build: b => {
    b.step("One", "", [], {}); b.add("hub", [0, 20, 0], {}, "hub");
    for (const [port, x] of [["C", -8], ["D", 8]] as const) b.add("colour", [x, 3, 0], { rot: orient([0, -1, 0], [1, 0, 0]), args: { port } });
    b.add("tape", [-8, 0.03, 0], { args: { x: 6, z: 6, color: PLASTIC.blue }, prop: true });
  } });
  const w = new World(p, p.steps.length - 1), [c, d] = ["C", "D"].map(port => w.colour(port as "C").colour);
  expect(c).toBe(3); expect(d).not.toBe(3);
  for (const port of ["C", "D", "C", "D"] as const) w.hub.colour(port);
  expect(w.coloursSeen.map(x => [x.port, x.colour])).toEqual([["C", c], ["D", d]]);
});
