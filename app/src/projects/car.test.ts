import { expect, test } from "bun:test";
import * as THREE from "three";
import { World } from "../sim/World";
import car from "./car";

const P = car.placements, wheels = P.map((p, i) => ({ p, i })).filter(x => x.p.part === "wheel"), blocks = P.filter(p => p.part === "block");
const make = () => new World(car, car.steps.length - 2);
const bodyOf = (w: World, i: number) => w.mech.bodyOf.get([...w.mech.bodyOf.keys()].find(k => k.startsWith(`${i}:`))!)!;
/** Turn a motor this far, and look at the car sixty times a second. */
async function go(w: World, port: string, by: number, look: () => void = () => {}) {
  void w.hub.runForDegrees(port, by, 360);
  for (let i = 0; i < (Math.abs(by) / 360) * 60 + 60; i++) { w.tick(1 / 60); look(); }
}
/** The corners of a wheel on the plan. It rolls, so they come from its middle and the way its axle points. */
function corners(w: World, { p, i }: (typeof wheels)[number]) {
  const M = w.bodyMatrix(bodyOf(w, i)), c = new THREE.Vector3(...p.pos).applyMatrix4(M), a = new THREE.Vector3(0, 0, 1).transformDirection(M), f = new THREE.Vector3(a.z, 0, -a.x);
  return [-1, 1].flatMap(u => [-1, 1].map(v => c.clone().addScaledVector(f, u * 3.5).addScaledVector(a, v * 0.88)));
}

test("in a bend the outer front wheel rolls further, and the car turns to the side it steers to", async () => {
  for (const way of [1, -1]) {
    const w = make();
    await go(w, "B", way * 30);
    await go(w, "A", 720);
    const e = w.bodyMatrix(w.mech.root).elements, yaw = (Math.atan2(-e[2], e[0]) * 180) / Math.PI;
    expect(yaw * way).toBeGreaterThan(90);
    const [l, r] = ["Left", "Right"].map(s => parseFloat(car.readouts!(w).find(x => x.label.startsWith(s))!.value));
    expect(way > 0 ? r / l : l / r).toBeGreaterThan(1.4);
  }
});

test("no wheel touches a parked car or the kerb on the way into the gap", async () => {
  const w = make();
  let near = Infinity, kerb = Infinity;
  const look = () => {
    for (const x of wheels) for (const c of corners(w, x)) {
      kerb = Math.min(kerb, 27.5 - c.z);
      for (const b of blocks) near = Math.min(near, Math.hypot(Math.max(0, Math.abs(c.x - b.pos[0]) - +b.args!.x / 2), Math.max(0, Math.abs(c.z - b.pos[2]) - +b.args!.z / 2)));
    }
  };
  const code = car.programs[1].code, bend = +code.match(/BEND = (\d+)/)![1];
  for (const [port, by] of [["A", 614], ["B", -30], ["A", -bend], ["B", 60], ["A", -bend], ["B", -30], ["A", 100]] as const) await go(w, port, by, look);
  expect(near).toBeGreaterThan(1); // 8 mm
  expect(kerb).toBeGreaterThan(0.5);
});
