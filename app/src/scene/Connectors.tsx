import { useMemo } from "react";
import * as THREE from "three";
import { specOf } from "../parts/catalog";
import type { PartRef } from "../projects/types";

const COLOR: Record<string, string> = { hole: "#00b4af", axleHole: "#ff8a00", pin: "#e0245e", axle: "#e0245e", gear: "#7c3aed", rack: "#7c3aed", wheel: "#2563eb", sensor: "#16a34a", slide: "#94a3b8" };

/**
 * Draws a part's connectors (from specs.ts) over its model: rings for holes,
 * rods for pins and axles, circles for gears and wheels, an arrow for sensors.
 * Used to check that the physics connectors sit exactly on the real geometry.
 */
export function ConnectorOverlay({ part }: { part: PartRef }) {
  const items = useMemo(() => {
    const spec = specOf(part);
    if (!spec) return [];
    return spec.connectors.map((c, i) => {
      const axis = new THREE.Vector3(...c.axis).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
      return { c, q, i, color: COLOR[c.kind] ?? "#000" };
    });
  }, [part]);
  return (
    <group>
      {items.map(({ c, q, i, color }) => {
        const m = <meshBasicMaterial color={color} depthTest={false} transparent opacity={0.85} />;
        if (c.kind === "hole" || c.kind === "axleHole")
          return <mesh key={i} position={c.pos} quaternion={q} renderOrder={10}><cylinderGeometry args={[0.32, 0.32, c.len ?? 1, 20, 1, true]} />{m}</mesh>;
        if (c.kind === "pin" || c.kind === "axle")
          return <mesh key={i} position={c.pos} quaternion={q} renderOrder={10}><cylinderGeometry args={[0.12, 0.12, c.len ?? 1, 8]} />{m}</mesh>;
        if (c.kind === "gear" || c.kind === "wheel")
          return <mesh key={i} position={c.pos} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...c.axis).normalize())} renderOrder={10}><torusGeometry args={[c.r ?? 1, 0.03, 6, 48]} />{m}</mesh>;
        if (c.kind === "sensor")
          return <arrowHelper key={i} args={[new THREE.Vector3(...c.axis), new THREE.Vector3(...c.pos), 2, color]} />;
        if (c.kind === "rack" || c.kind === "slide") {
          const d = new THREE.Vector3(...(c.kind === "rack" ? c.dir! : c.axis)).normalize();
          const len = c.len ?? 1;
          const mid = new THREE.Vector3(...c.pos).addScaledVector(d, c.kind === "rack" ? len / 2 : len / 2);
          const qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
          return <mesh key={i} position={mid} quaternion={qq} renderOrder={10}><cylinderGeometry args={[0.04, 0.04, len, 6]} />{m}</mesh>;
        }
        return null;
      })}
    </group>
  );
}
