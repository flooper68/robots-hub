import { expect, test } from "bun:test";
import * as THREE from "three";
import { World } from "../sim/World";
import beetle from "./beetle";
import type { Project } from "./types";

/** The beetle in front of one wall, turned by `yaw` degrees to the left before it sets off. */
function drive(yaw: number, wall: { pos: [number, number, number]; x: number; z: number }) {
  const placements = [...beetle.placements.filter(p => !p.prop), { step: beetle.steps.length - 1, part: "block", pos: wall.pos, args: { x: wall.x, y: 7, z: wall.z }, prop: true }];
  const w = new World({ ...beetle, placements } as Project, beetle.steps.length - 2);
  const go = (left: number, right: number) => { void w.hub.runForDegrees("A", -left, 300); void w.hub.runForDegrees("B", right, 300); };
  const yawOf = () => { const e = w.bodyMatrix(w.mech.root).elements; return (Math.atan2(-e[2], e[0]) * 180) / Math.PI; };
  if (yaw) { const by = (yaw * 151) / 56; go(-by, by); for (let i = 0; i < 180; i++) w.tick(1 / 60); expect(yawOf()).toBeCloseTo(yaw, -1); }
  expect(w.force("D")).toBe(0);
  go(1500, 1500);
  for (let i = 0; i < 400; i++) { w.tick(1 / 60); if (w.force("D") > 0.2) return { w, nose: new THREE.Vector3(15.5, 3.5, 0).applyMatrix4(w.bodyMatrix(w.mech.root)) }; }
  return { w, nose: null };
}

test("the feelers feel a wall straight ahead", () => {
  const { nose } = drive(0, { pos: [31, 3.5, 0], x: 2, z: 60 });
  expect(nose!.x).toBeGreaterThan(29.9);
  expect(nose!.x).toBeLessThan(30.3);
});

test("one feeler is enough: at an angle its tip touches long before the middle does", () => {
  const { nose } = drive(30, { pos: [41, 3.5, 0], x: 2, z: 100 });
  expect(40 - nose!.x).toBeGreaterThan(2.5);
});

test("a post beside the middle is found, one that the feelers just miss is not", () => {
  expect(drive(0, { pos: [31, 3.5, 6], x: 2, z: 1 }).nose).not.toBeNull();
  expect(drive(0, { pos: [31, 3.5, 10], x: 2, z: 1 }).nose).toBeNull();
});

test("a wall ahead pushes the button, a post that slides past the side of a feeler doesn't", () => {
  const at = (pos: [number, number, number], x: number, z: number, turned = 0) => {
    const block = { step: beetle.steps.length - 1, part: "block", pos, args: { x, y: 7, z }, rot: [0, 0, turned] as [number, number, number], prop: true };
    return new World({ ...beetle, placements: [...beetle.placements.filter(p => !p.prop), block] } as Project, beetle.steps.length - 2).force("D");
  };
  expect(at([16.4, 3.5, 0], 2, 40)).toBeCloseTo(2, 0); // 0.1 of a hole into both feelers' way: 2 newtons
  for (const thick of [0.5, 1, 2]) expect(at([15.2 + thick / 2, 3.5, -5], thick, 4)).toBeGreaterThan(4); // 0.3 into one tip, also past the middle of a thin wall
  for (const lean of [40, 45, 50]) expect(at([19, 3.5, 0], 7, 40, (lean * Math.PI) / 180)).toBeGreaterThan(1); // a slope
  for (const deep of [1, 2, 6, 20]) expect(at([14, 3.5, 9.4], deep, 2)).toBeLessThan(0.2); // 0.1 into the tip from the side
});
