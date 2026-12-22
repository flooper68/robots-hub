import { useMemo } from "react";
import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { cached, crossPath } from "./geometry";
import { PLASTIC, MM, useMat } from "./materials";

/** Gears use module 1 mm: pitch radius = teeth / 2 mm. Rack tooth pitch = π mm. */
export const GEAR_MODULE_MM = 1;
export const pitchRadius = (teeth: number) => (teeth * GEAR_MODULE_MM * MM) / 2;
export const RACK_PITCH = Math.PI * GEAR_MODULE_MM * MM;
/** Real racks have 10 teeth in 4 studs: 3.2 mm a tooth, a little more than π mm. One gear tooth
 *  still pushes the rack one rack tooth, so a rack moves 3.2 mm per tooth of the gear. */
export const RACK_TOOTH = 0.4;
export const RACK_SCALE = RACK_TOOTH / (Math.PI / 8);
/** How far a rack moves for one full turn of a gear with this many teeth (studs). */
export const rackTravelPerTurn = (teeth: number) => teeth * RACK_TOOTH;
/** The rack's teeth pitch line is a quarter stud in front of its centre line (LDraw 64781),
 *  so a 12-tooth gear (pitch radius 0.75) meshes with its axle exactly 1 stud away. */
export const RACK_HOLE_TO_PITCH = 0.25;

function toothedOutline(teeth: number) {
  const rp = pitchRadius(teeth), ra = rp + 1 * MM, rf = rp - 1.25 * MM;
  const s = new THREE.Shape();
  const N = teeth * 16;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    // rounded tooth profile from a gently clipped sine
    const ph = (i % 16) / 16;
    const k = Math.max(-1, Math.min(1, Math.cos(ph * Math.PI * 2) * 1.3));
    const r = rf + (ra - rf) * (k + 1) / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  // the hub boss fills the middle; leave a round opening for it
  const h = new THREE.Path(); h.absarc(0, 0, 3.3 * MM, 0, Math.PI * 2, true); s.holes.push(h);
  return s;
}

/**
 * Double-bevel gear (the kind in the set), axis along z, centred. The teeth
 * taper to both faces at 45°, around a round hub boss.
 */
export function Gear({ teeth = 20, color = PLASTIC.tan }: { teeth?: number; color?: string }) {
  const mat = useMat(color);
  const geo = useMemo(() => cached(`gear${teeth}`, () => {
    const w = 6.4 * MM, rp = pitchRadius(teeth), rf = rp - 1.25 * MM;
    const g = new THREE.ExtrudeGeometry(toothedOutline(teeth), { depth: w, steps: 8, bevelEnabled: false, curveSegments: 12 });
    g.translate(0, 0, -w / 2);
    // double bevel: the tips are cut back toward each face (45°)
    const p = g.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, y);
      if (r <= rf + 1e-4) continue;
      const t = Math.min(1, Math.max(0.1, 1 - (Math.abs(z) / (w / 2)) * 0.9));
      const r2 = rf + (r - rf) * t;
      p.setXY(i, (x / r) * r2, (y / r) * r2);
    }
    g.computeVertexNormals();
    return toCreasedNormals(g, Math.PI / 5);
  }), [teeth]);
  const boss = useMemo(() => cached("gearboss", () => {
    const s = new THREE.Shape(); s.absarc(0, 0, 3.5 * MM, 0, Math.PI * 2, false); s.holes.push(crossPath());
    const g = new THREE.ExtrudeGeometry(s, { depth: 7.4 * MM, bevelEnabled: true, bevelThickness: 0.2 * MM, bevelSize: 0.2 * MM, bevelSegments: 2, curveSegments: 32 });
    g.translate(0, 0, -3.7 * MM);
    return g;
  }), []);
  return (
    <group>
      <mesh geometry={geo} material={mat} castShadow receiveShadow />
      <mesh geometry={boss} material={mat} castShadow />
    </group>
  );
}

/**
 * Gear rack, `n` studs long, running along +y from the origin.
 * Pin holes (axis z) at y = 0, middle, n−1 on the line x = 0. The teeth face −x,
 * with their pitch line RACK_HOLE_TO_PITCH in front of the holes.
 */
export function GearRack({ n = 13, color = PLASTIC.black }: { n?: number; color?: string }) {
  const mat = useMat(color);
  const geo = useMemo(() => cached(`rack${n}`, () => {
    const L = n, depth = 7.6 * MM, pitchX = -RACK_HOLE_TO_PITCH;
    const root = pitchX + 1.25 * MM, tip = pitchX - 1 * MM, back = 3.4 * MM;
    const s = new THREE.Shape();
    s.moveTo(back, -0.5);
    s.lineTo(back, L - 0.5);
    s.lineTo(root, L - 0.5);
    const teeth = Math.floor(L / RACK_PITCH);
    for (let i = teeth - 1; i >= 0; i--) {
      const y0 = -0.5 + (i + 1) * RACK_PITCH, p = RACK_PITCH;
      s.lineTo(root, y0 - p * 0.1);
      s.lineTo(tip, y0 - p * 0.35);
      s.lineTo(tip, y0 - p * 0.65);
      s.lineTo(root, y0 - p * 0.9);
    }
    s.lineTo(root, -0.5);
    s.lineTo(back, -0.5);
    for (const j of [0, Math.floor((n - 1) / 2), n - 1]) {
      const h = new THREE.Path(); h.absarc(0, j, 2.4 * MM, 0, Math.PI * 2, true); s.holes.push(h);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.2 * MM, bevelSize: 0.2 * MM, bevelSegments: 2, curveSegments: 32 });
    g.translate(0, 0, -depth / 2);
    return toCreasedNormals(g, Math.PI / 5);
  }), [n]);
  return <mesh geometry={geo} material={mat} castShadow receiveShadow />;
}
