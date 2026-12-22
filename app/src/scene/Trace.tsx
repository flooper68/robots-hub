import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";

const MAX = 1500;

/**
 * The path a moving point has drawn: a line that grows as the model moves.
 * `at()` says where the point is now; `resetKey` changing wipes the line.
 */
export function Trace({ at, color, resetKey }: { at: () => THREE.Vector3; color: string; resetKey: unknown }) {
  const { line, geo } = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
    geo.setDrawRange(0, 0);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.9 }));
    line.renderOrder = 10;
    line.frustumCulled = false;
    return { line, geo };
  }, [color]);
  useEffect(() => { geo.setDrawRange(0, 0); }, [resetKey, geo]);
  useEffect(() => () => { geo.dispose(); (line.material as THREE.Material).dispose(); }, [geo, line]);
  useFrame(() => {
    const p = at(), pos = geo.getAttribute("position") as THREE.BufferAttribute;
    let n = geo.drawRange.count;
    if (n > 0 && Math.hypot(p.x - pos.getX(n - 1), p.y - pos.getY(n - 1), p.z - pos.getZ(n - 1)) < 0.02) return;
    if (n >= MAX) { (pos.array as Float32Array).copyWithin(0, 3); n = MAX - 1; }
    pos.setXYZ(n, p.x, p.y, p.z);
    pos.needsUpdate = true;
    geo.setDrawRange(0, n + 1);
  });
  return <primitive object={line} />;
}
