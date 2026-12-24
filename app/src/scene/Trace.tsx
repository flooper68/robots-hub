import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";

const MAX = 1500, BEND = 0.4;

/**
 * From b to c, on a curve that comes from a and goes on to d. A fast ball moves far from one picture to
 * the next, and straight pieces would give its path corners. A real corner, such as a bounce, stays one.
 */
function bend(a: THREE.Vector3 | undefined, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3): THREE.Vector3[] {
  const along = c.clone().sub(b), size = along.length();
  const leave = (from: THREE.Vector3 | undefined, mid: THREE.Vector3, to: THREE.Vector3) => {
    if (!from) return along;
    const one = mid.clone().sub(from), two = to.clone().sub(mid);
    return one.angleTo(two) > 1 ? along : to.clone().sub(from).multiplyScalar(size / (one.length() + two.length()));
  };
  const m = leave(a, b, c), n = leave(b, c, d), k = Math.min(8, Math.ceil(size / BEND));
  return Array.from({ length: k }, (_, i) => {
    const t = (i + 1) / k, u = 1 - t;
    return new THREE.Vector3().addScaledVector(b, (1 + 2 * t) * u * u).addScaledVector(m, t * u * u).addScaledVector(c, t * t * (3 - 2 * t)).addScaledVector(n, -t * t * u);
  });
}

/**
 * The path a moving point has drawn: a line that grows as the model moves.
 * `at()` says where the point is now; `resetKey` changing wipes the line.
 */
export function Trace({ at, color, resetKey, under = false }: { at: () => THREE.Vector3; color: string; /** The line starts again when this changes. A function is asked at every picture, so no old line is left for one. */ resetKey: unknown; /** Behind the parts in front of it. */ under?: boolean }) {
  const { line, geo, path } = useMemo(() => {
    // one piece after another, each with its start and its end; plain lines are one pixel wide on most computers
    const path = { ends: new THREE.InstancedInterleavedBuffer(new Float32Array(MAX * 6), 6, 1), n: 0, last: [] as THREE.Vector3[], key: undefined as unknown };
    const geo = new LineSegmentsGeometry();
    geo.setAttribute("instanceStart", new THREE.InterleavedBufferAttribute(path.ends, 3, 0));
    geo.setAttribute("instanceEnd", new THREE.InterleavedBufferAttribute(path.ends, 3, 3));
    geo.instanceCount = 0;
    const line = new LineSegments2(geo, new LineMaterial({ color: new THREE.Color(color).getHex(), linewidth: 2.5, depthTest: under, transparent: true, opacity: 0.9 }));
    line.renderOrder = 10;
    line.frustumCulled = false;
    line.raycast = () => {};
    return { line, geo, path };
  }, [color, under]);
  const value = typeof resetKey === "function" ? undefined : resetKey;
  useEffect(() => { path.n = 0; path.last = []; geo.instanceCount = 0; }, [value, geo, path]);
  useEffect(() => () => { geo.dispose(); line.material.dispose(); }, [geo, line]);
  useFrame(() => {
    const key = typeof resetKey === "function" ? resetKey() : undefined;
    if (key !== path.key) { path.key = key; path.n = 0; path.last = []; geo.instanceCount = 0; }
    const p = at(), c = path.last.at(-1);
    if (c && c.distanceTo(p) < 0.02) return;
    const draw = (from: THREE.Vector3, to: THREE.Vector3) => {
      const a = path.ends.array as Float32Array;
      if (path.n >= MAX) { a.copyWithin(0, 6); path.n = MAX - 1; }
      from.toArray(a, path.n * 6); to.toArray(a, path.n * 6 + 3); path.n++;
    };
    const next = p.clone(), a = path.last.at(-3), b = path.last.at(-2);
    // now that the point after it is known, the last piece can be bent
    if (b && c && b.distanceTo(c) > BEND) { path.n--; let from = b; for (const to of bend(a, b, c, next)) { draw(from, to); from = to; } }
    if (c) draw(c, next);
    path.last = [...path.last.slice(-2), next];
    path.ends.needsUpdate = true; geo.instanceCount = path.n;
  });
  return <primitive object={line} />;
}
