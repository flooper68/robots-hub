import { expect, test } from "bun:test";
import { createElement } from "react";
import { act, advance, createRoot, extend } from "@react-three/fiber";
import * as THREE from "three";
import { placementMatrix } from "../kinematics/assemble";
import { shapesOf, type Shape } from "../kinematics/collide";
import dancer from "../projects/dancer";
import helpinghand from "../projects/helpinghand";
import { alongCable, bendCable, cableLength } from "../projects/route";
import type { Project, V3 } from "../projects/types";
import seesaw from "../projects/seesaw";
import sleddog from "../projects/sleddog";
import xylophone from "../projects/xylophone";
import { World } from "../sim/World";
import { ModelView } from "./ModelView";

const make = (p = xylophone) => new World(p, p.steps.length - 1, { atStart: true });

/** Where each cable has to lie now, as points along it. `kept`: one for each, to remember which way round it went. */
const laid = (w: World, kept: THREE.Quaternion[] = []) => {
  const P = w.project.placements, at = (i: number) => w.bodyMatrix(w.mech.bodyOf.get(`${i}:main`) ?? w.mech.bodyOf.get(`${i}:housing`)!);
  const back = w.bodyMatrix(w.mech.root).clone().invert(), hub = back.clone().multiply(at(P.findIndex(p => p.part === "hub")));
  return P.filter(p => p.part === "cable").map((p, i) => bendCable(JSON.parse(p.args!.pts as string) as V3[], back.clone().multiply(at(P.findIndex(q => q.args?.port === p.args!.to))), hub, p.args!.gives ? (JSON.parse(p.args!.gives as string) as [number, number]) : undefined, kept[i]).map(q => new THREE.Vector3(...q)));
};

/** The real 3D view, without a screen: `off` says how far the cables that it draws are from where they have to lie. */
const view = () => {
  const g = globalThis as Record<string, unknown>;
  g.IS_REACT_ACT_ENVIRONMENT = true; g.matchMedia ??= () => ({ matches: true });
  const fetched = globalThis.fetch; g.fetch = () => new Promise(() => {}); // the shapes of the bricks are files of the site: here they never come
  const shapes = new Set<THREE.BufferGeometry>(), drawn: THREE.Vector3[][] = [], stuck = { count: 0 };
  // draws nothing, but notes which cables it would have to draw, and where they begin
  const gl = {
    shadowMap: {}, xr: { addEventListener() {}, removeEventListener() {} }, setPixelRatio() {}, setSize() {},
    render(scene: THREE.Scene) {
      drawn.length = 0; stuck.count = 0;
      scene.traverse(o => {
        if (o.userData.stuck) stuck.count++;
        const m = o as THREE.Mesh; if (!m.isMesh || m.geometry.type !== "TubeGeometry" || m.parent!.children.length !== 3) return;
        drawn.push((((m.geometry as THREE.TubeGeometry).parameters.path) as THREE.CatmullRomCurve3).points);
        if (!shapes.has(m.geometry)) { const shape = m.geometry; shapes.add(shape); shape.addEventListener("dispose", () => shapes.delete(shape)); }
      });
    },
  };
  extend(THREE);
  const canvas = { style: {}, addEventListener() {}, removeEventListener() {} }, root = createRoot(canvas as unknown as HTMLCanvasElement);
  root.configure({ gl: gl as unknown as THREE.WebGLRenderer, frameloop: "never", size: { width: 100, height: 100, top: 0, left: 0 } });
  let t = 0;
  const show = (w: World | null, showProps = true) => act(async () => { root.render(w && createElement(ModelView, { world: w, highlight: false, labels: false, showProps })); });
  const off = async (w: World, kept?: THREE.Quaternion[]) => {
    await act(async () => { advance(t += 1 / 60); });
    return Math.max(...laid(w, kept).map(line => Math.min(...drawn.map(d => (d.length === line.length ? Math.max(...d.map((q, i) => q.distanceTo(line[i]))) : Infinity)))));
  };
  return { show, off, shapes, drawn, stuck, end: () => { g.fetch = fetched; } };
};

test("a cable is drawn at its motor in the same frame in which the motor moves, and old shapes are thrown away", async () => {
  const { show, off, shapes, drawn, end } = view(), w = make(); await show(w);
  expect(await off(w)).toBeLessThan(0.02);
  expect(drawn).toHaveLength(2);
  for (let a = 0; a <= 35; a += 5) { w.setMotor("A", a); w.setMotor("C", a / 2); w.tick(1 / 60); expect(await off(w)).toBeLessThan(0.02); }
  expect(shapes.size).toBe(2);
  const next = make(); await show(next); // another world, with everything back in its place
  expect(await off(next)).toBeLessThan(0.02);
  expect(shapes.size).toBe(2);
  await show(null);
  expect(shapes.size).toBe(0);
  end();
});

test("the 3D view winds a cable only where it gives, and keeps it on its side past half a turn", async () => {
  const { show, off, drawn, end } = view(), w = make(dancer), kept = [0, 1, 2].map(() => new THREE.Quaternion()); await show(w);
  expect(await off(w, kept)).toBeLessThan(0.03); expect(drawn).toHaveLength(3);
  for (const a of [60, 120, 170, 180, 190, 210, 190, 120, 60]) { w.setMotor("A", a); w.tick(0); expect(await off(w, kept)).toBeLessThan(0.03); }
  await show(null); end();
});

test("what is stuck to a part shows on the building page from its own step, not from that of the part", async () => {
  const { show, off, stuck, end } = view(), paper = seesaw.placements.find(p => p.args?.shape === "sheet")!, tray = seesaw.placements[seesaw.rounds!.tray];
  expect(paper.step).toBeGreaterThan(tray.step);
  for (const [step, there] of [[tray.step, 0], [paper.step - 1, 0], [paper.step, 1], [seesaw.steps.length - 1, 1]]) { const w = new World(seesaw, step, {}); await show(w); await off(w); expect([step, stuck.count]).toEqual([step, there]); await show(null); }
  end();
});

test("parcels are on the program page, and not on the building page, where they would catch the pointer", async () => {
  const { show, off, stuck, end } = view(), w = new World(sleddog, sleddog.steps.length - 1, {});
  await show(w, true); await off(w); expect(stuck.count).toBe(sleddog.freight!.parcels.length);
  await show(w, false); await off(w); expect(stuck.count).toBe(0);
  await show(null); end();
});

const REST: V3[] = [[3, 9, 0], [3, 8, 0], [3, 6, 0], [3, 4, 0], [5, 3, 0], [6, 3, 0], [7, 3, 0]], still = new THREE.Matrix4();
/** Something that has turned round the upright line through x = `x`. */
const turned = (deg: number, x = 0) => new THREE.Matrix4().makeTranslation(x, 0, 0).multiply(new THREE.Matrix4().makeRotationY((deg * Math.PI) / 180)).multiply(new THREE.Matrix4().makeTranslation(-x, 0, 0));
const near = (a: V3, b: V3) => { for (const c of [0, 1, 2]) expect(a[c]).toBeCloseTo(b[c], 4); };

test("a cable winds round the axis that its motor turns about, and doesn't cut across it", () => {
  for (const x of [0, 1.5]) for (const deg of [-170, -90, 45, 90, 170]) {
    const now = bendCable(REST, turned(deg, x), still);
    now.forEach((p, i) => { expect(Math.hypot(p[0] - x, p[2])).toBeCloseTo(REST[i][0] - x, 4); expect(p[1]).toBeCloseTo(REST[i][1], 4); });
    near(now[6], REST[6]); near(now[0], new THREE.Vector3(...REST[0]).applyMatrix4(turned(deg, x)).toArray());
  }
  // a motor that also rises along the axis, like a screw, lifts its end of the cable and less and less of the rest
  const lifted = bendCable(REST, new THREE.Matrix4().makeTranslation(0, 2, 0).multiply(turned(90)), still).map((p, i) => p[1] - REST[i][1]);
  expect(lifted[0]).toBeCloseTo(2, 4); expect(lifted[2]).toBeGreaterThan(0.5); expect(lifted[2]).toBeLessThan(1.9); expect(lifted[6]).toBeCloseTo(0, 4);
  // the hub may turn as well, and what only slides stays straight
  const both = bendCable(REST, turned(120), turned(120)); both.forEach((p, i) => near(p, new THREE.Vector3(...REST[i]).applyMatrix4(turned(120)).toArray()));
  const slid = bendCable(REST, new THREE.Matrix4().makeTranslation(0, 2, 0), still); near(slid[0], [3, 11, 0]); near(slid[6], [7, 3, 0]); slid.forEach((p, i) => { expect(p[0]).toBe(REST[i][0]); expect(p[2]).toBeCloseTo(0, 9); });
});

test("points on top of each other make no cable that can't be drawn", () => {
  for (const gives of [undefined, [0, 1] as [number, number]]) for (const p of bendCable([[1, 1, 1], [1, 1, 1]], turned(90), still, gives)) expect(p.every(Number.isFinite)).toBe(true);
});

test("where a cable gives, it is wound; before that it goes with the motor and after that it lies still", () => {
  const total = cableLength(REST), gives: [number, number] = [alongCable(REST, [3, 6, 0]), alongCable(REST, [3, 4, 0])];
  expect(gives[0]).toBeCloseTo(3 / total, 6); expect(gives[1]).toBeCloseTo(5 / total, 6);
  const now = bendCable(REST, turned(180), still, gives);
  expect(now.length).toBeGreaterThan(15);
  for (const p of now) { if (p[1] > 6.01) near(p, [-3, p[1], 0]); if (p[1] < 3.99) expect(p[2]).toBeCloseTo(0, 6); }
  const wound = now.filter(p => p[1] <= 6 && p[1] >= 4);
  for (const p of wound) expect(Math.hypot(p[0], p[2])).toBeCloseTo(3, 4);
  expect(Math.max(...wound.map(p => Math.abs(p[2])))).toBeGreaterThan(2.9);
});

test("a cable stays on its side when the motor goes a little past half a turn, and comes back when everything is reset", () => {
  const kept = new THREE.Quaternion(), side = (deg: number) => Math.sign(bendCable(REST, turned(deg), still, undefined, kept)[3][2]);
  const way = side(90); for (const a of [150, 180, 185, 200, 180, 170]) expect(side(a)).toBe(way);
  for (const a of [90, 0, -90, -150, -180, -185, -200, -175]) if (a) expect(side(a)).toBe(a > 0 ? way : -way); else side(a);
  side(0); expect(side(90)).toBe(way); // from half a turn straight back to the start
  for (const a of [40, 80, 100]) side(a); expect(side(-100)).toBe(-way); // a slider was put there at once: the shorter way
  // it follows for three quarters of a turn and no further
  const half = (deg: number) => { const p = bendCable(REST, turned(deg), still, undefined, kept)[3], q = bendCable(REST, turned(deg), still)[3]; return Math.hypot(p[0] - q[0], p[2] - q[2]) < 1e-6; }; // whether it goes the shorter way
  side(0); for (const a of [90, 170]) expect(half(a)).toBe(true); for (const a of [200, 265]) expect(half(a)).toBe(false); expect(half(275)).toBe(true);
});

/** What the cables of a robot go through while this motor turns to all these angles, one after the other. */
const through = (robot: Project, port: "A" | "B", count: number, angles: number[]) => {
  const w = new World(robot, robot.steps.length - 1, { atStart: true }), P = robot.placements, hit: string[] = [], bodies = (i: number) => ["main", "housing", "rotor"].flatMap(sub => { const b = w.mech.bodyOf.get(`${i}:${sub}`); return b === undefined ? [] : [{ b, sub }]; });
  const outside = (s: Shape, p: THREE.Vector3) => (s.kind === "sphere" ? p.distanceTo(s.c) - s.r : s.kind === "cyl" ? Math.max(Math.hypot(p.x - s.c.x, p.y - s.c.y) - s.r, Math.abs(p.z - s.c.z) - s.h) : Math.max(Math.abs(p.x - s.c.x) - s.h.x, Math.abs(p.y - s.c.y) - s.h.y, Math.abs(p.z - s.c.z) - s.h.z));
  const cables = P.filter(p => p.part === "cable").map(p => ({ to: p.args!.to, rest: JSON.parse(p.args!.pts as string) as V3[], gives: p.args!.gives ? (JSON.parse(p.args!.gives as string) as [number, number]) : undefined, kept: new THREE.Quaternion() }));
  expect(cables).toHaveLength(count);
  for (const a of angles) {
    w.setMotor(port, a); w.tick(0);
    const back = w.bodyMatrix(w.mech.root).clone().invert(), at = (i: number) => back.clone().multiply(w.bodyMatrix(bodies(i)[0].b));
    for (const c of cables) {
      const curve = new THREE.CatmullRomCurve3(bendCable(c.rest, at(P.findIndex(p => p.args?.port === c.to)), at(P.findIndex(p => p.part === "hub")), c.gives, c.kept).map(p => new THREE.Vector3(...p)), false, "chordal"), long = curve.getLength();
      // without its two ends, which are in the motor and in the hub
      const dots = curve.getSpacedPoints(120).filter((_, k) => (k / 120) * long > 0.7 && (1 - k / 120) * long > 1.3);
      P.forEach((p, i) => { if (!p.prop && p.part !== "cable") for (const { b, sub } of bodies(i)) { const inv = back.clone().multiply(w.bodyMatrix(b)).multiply(placementMatrix(p)).invert(); for (const s of shapesOf(p, sub === "main" ? undefined : sub)) if (dots.some(d => outside(s, d.clone().applyMatrix4(inv)) < 0.1)) hit.push(`${c.to} at ${a}: ${p.part} ${i}`); } });
    }
  }
  return hit;
};

test("no cable goes through a part of the break dancer, however it is turned", () => {
  expect(through(dancer, "A", 3, [0, 45, 90, 135, 180, 135, 90, 45, 0, -45, -90, -135, -180])).toEqual([]);
});

test("in the helping hand the cables turn aside in the gap behind the sensor and the motor, and not in the frame, wherever the arm is", () => {
  expect(through(helpinghand, "A", 3, [0, -10, -20, -25, -10, 10, 25])).toEqual([]);
});
