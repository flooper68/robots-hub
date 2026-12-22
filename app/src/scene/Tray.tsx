import { Html } from "@react-three/drei";
import { useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { PartView, trayRotation } from "../parts/catalog";
import type { PartRef, V3 } from "../projects/types";

export interface TrayEntry extends PartRef { key: string; name: string; qty: number }

const GAP = 2.4;

/**
 * Every part of a project laid out on the mat, one of each kind, labelled with
 * how many you need. Items are measured after mount and packed into rows.
 */
export function Tray({ entries, maxWidth = 42, onLayout }: { entries: TrayEntry[]; maxWidth?: number; onLayout?: (size: { w: number; d: number }) => void }) {
  const outer = useRef<(THREE.Group | null)[]>([]);
  const inner = useRef<(THREE.Group | null)[]>([]);
  const [labels, setLabels] = useState<V3[]>([]);

  useLayoutEffect(() => {
    const boxes = entries.map((_, i) => {
      const g = inner.current[i]!;
      g.position.set(0, 0, 0);
      outer.current[i]!.position.set(0, 0, 0);
      g.updateWorldMatrix(true, true);
      const b = new THREE.Box3().setFromObject(g);
      const c = b.getCenter(new THREE.Vector3());
      // centre on x/z, sit on the mat
      g.position.set(-c.x, -b.min.y, -c.z);
      return b.getSize(new THREE.Vector3());
    });
    // pack into rows
    const rows: number[][] = [[]];
    let w = 0;
    boxes.forEach((s, i) => {
      if (w > 0 && w + s.x > maxWidth) { rows.push([]); w = 0; }
      rows[rows.length - 1].push(i); w += s.x + GAP;
    });
    const rowDepth = rows.map(r => Math.max(...r.map(i => boxes[i].z)));
    const totalD = rowDepth.reduce((a, d) => a + d, 0) + (rows.length - 1) * (GAP + 1.2);
    let z = -totalD / 2;
    const lbl: V3[] = [];
    rows.forEach((r, ri) => {
      const rowW = r.reduce((a, i) => a + boxes[i].x, 0) + (r.length - 1) * GAP;
      let x = -rowW / 2;
      r.forEach(i => {
        const s = boxes[i];
        outer.current[i]!.position.set(x + s.x / 2, 0, z + rowDepth[ri] / 2);
        lbl[i] = [0, s.y + 0.5, s.z / 2 + 0.3];
        x += s.x + GAP;
      });
      z += rowDepth[ri] + GAP + 1.2;
    });
    setLabels(lbl);
    onLayout?.({ w: maxWidth, d: totalD });
  }, [entries, maxWidth, onLayout]);

  return (
    <group>
      {entries.map((e, i) => (
        <group key={e.key} ref={el => (outer.current[i] = el)}>
          <group ref={el => (inner.current[i] = el)}>
            <group rotation={trayRotation(e)}>
              <PartView part={e.part} args={e.args} />
            </group>
          </group>
          {labels[i] && (
            <Html position={labels[i]} center zIndexRange={[10, 0]}>
              <span className="lbl">{e.name} <b>×{e.qty}</b></span>
            </Html>
          )}
        </group>
      ))}
    </group>
  );
}
