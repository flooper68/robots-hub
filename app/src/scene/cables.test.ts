import { expect, test } from "bun:test";
import { createElement } from "react";
import { act, advance, createRoot, extend } from "@react-three/fiber";
import * as THREE from "three";
import { bendCable } from "../projects/route";
import type { V3 } from "../projects/types";
import xylophone from "../projects/xylophone";
import { World } from "../sim/World";
import { ModelView } from "./ModelView";

const make = () => new World(xylophone, xylophone.steps.length - 1, { atStart: true });

/** Where each cable has to leave its motor now. */
const exits = (w: World) => {
  const P = w.project.placements, at = (i: number) => w.bodyMatrix(w.mech.bodyOf.get(`${i}:main`) ?? w.mech.bodyOf.get(`${i}:housing`)!);
  const back = w.bodyMatrix(w.mech.root).clone().invert(), hub = back.clone().multiply(at(P.findIndex(p => p.part === "hub")));
  return P.filter(p => p.part === "cable").map(p => new THREE.Vector3(...bendCable(JSON.parse(p.args!.pts as string) as V3[], back.clone().multiply(at(P.findIndex(q => q.args?.port === p.args!.to))), hub)[0]));
};

test("a cable is drawn at its motor in the same frame in which the motor moves, and old shapes are thrown away", async () => {
  const g = globalThis as Record<string, unknown>;
  g.IS_REACT_ACT_ENVIRONMENT = true; g.matchMedia ??= () => ({ matches: true });
  const fetched = globalThis.fetch; g.fetch = () => new Promise(() => {}); // the shapes of the bricks are files of the site: here they never come
  const shapes = new Set<THREE.BufferGeometry>(), drawn: THREE.Vector3[] = [];
  // draws nothing, but notes which cables it would have to draw, and where they begin
  const gl = {
    shadowMap: {}, xr: { addEventListener() {}, removeEventListener() {} }, setPixelRatio() {}, setSize() {},
    render(scene: THREE.Scene) {
      drawn.length = 0;
      scene.traverse(o => {
        const m = o as THREE.Mesh; if (!m.isMesh || m.geometry.type !== "TubeGeometry" || m.parent!.children.length !== 3) return;
        drawn.push(m.parent!.children[1].position.clone());
        if (!shapes.has(m.geometry)) { const shape = m.geometry; shapes.add(shape); shape.addEventListener("dispose", () => shapes.delete(shape)); }
      });
    },
  };
  extend(THREE);
  const canvas = { style: {}, addEventListener() {}, removeEventListener() {} }, root = createRoot(canvas as unknown as HTMLCanvasElement);
  root.configure({ gl: gl as unknown as THREE.WebGLRenderer, frameloop: "never", size: { width: 100, height: 100, top: 0, left: 0 } });
  let t = 0;
  const show = (w: World | null) => act(async () => { root.render(w && createElement(ModelView, { world: w, highlight: false, labels: false, showProps: true })); });
  const off = async (w: World) => { await act(async () => { advance(t += 1 / 60); }); return Math.max(...exits(w).map(p => Math.min(...drawn.map(q => q.distanceTo(p))))); };

  const w = make(); await show(w);
  expect(await off(w)).toBeLessThan(0.02);
  expect(drawn).toHaveLength(2);
  for (let a = 0; a <= 35; a += 5) { w.setMotor("A", a); w.setMotor("C", a / 2); w.tick(1 / 60); expect(await off(w)).toBeLessThan(0.02); }
  expect(shapes.size).toBe(2);
  const next = make(); await show(next); // another world, with everything back in its place
  expect(await off(next)).toBeLessThan(0.02);
  expect(shapes.size).toBe(2);
  await show(null);
  expect(shapes.size).toBe(0);
  g.fetch = fetched;
});
