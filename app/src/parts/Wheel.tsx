import { useMemo } from "react";
import * as THREE from "three";
import { BEAM, cached, holedSlab, lathe, stadium } from "./geometry";
import { HoleMark } from "./electronics";
import { PLASTIC, MM, useMat } from "./materials";

const Q = Math.PI / 2;

/** Rounded tyre cross-section revolved around the axle (axis y before rotation). */
function tyreProfile(R: number, rIn: number, W: number): [number, number][] {
  const s = Math.min(W * 0.45, (R - rIn) * 0.8), p: [number, number][] = [[rIn, -W / 2 + 0.1 * MM]];
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Q; p.push([R - s + Math.sin(a) * s, -W / 2 + s - Math.cos(a) * s]); }
  for (let i = 8; i >= 0; i--) { const a = (i / 8) * Q; p.push([R - s + Math.sin(a) * s, W / 2 - s + Math.cos(a) * s]); }
  p.push([rIn, W / 2 - 0.1 * MM]);
  return p;
}

/**
 * Wheel, axis along z, centred. d × w is the tyre size in mm.
 * 56 × 14: black rim with 4 liftarm-like spokes (pin holes at 1 and 2 studs), thin Medium Azure rubber tyre.
 * 24 × 7: dished white Ø18 rim with a hub boss, black tyre.
 */
export function Wheel({ d, w }: { d: number; w: number }) {
  const big = d >= 40;
  const R = (d / 2) * MM, W = w * MM;
  const rimR = big ? 24.25 * MM : 9 * MM;
  const tyre = useMat(big ? PLASTIC.azure : PLASTIC.rubber, "rubber");
  const rimMat = useMat(big ? PLASTIC.black : PLASTIC.white);
  const tyreGeo = useMemo(() => lathe(`tyre${d}x${w}`, tyreProfile(R, rimR - 0.2 * MM, W), 96), [d, w, R, rimR, W]);
  // rim ring with a lip on each side
  const rimGeo = useMemo(() => {
    const t = big ? 3 * MM : 2 * MM, lip = 0.6 * MM;
    return lathe(`rim${d}x${w}`, [
      [rimR - t, -W / 2 + 0.4 * MM], [rimR + lip, -W / 2 + 0.4 * MM], [rimR + lip, -W / 2 + 1.1 * MM], [rimR, -W / 2 + 1.1 * MM],
      [rimR, W / 2 - 1.1 * MM], [rimR + lip, W / 2 - 1.1 * MM], [rimR + lip, W / 2 - 0.4 * MM], [rimR - t, W / 2 - 0.4 * MM],
      [rimR - t, -W / 2 + 0.4 * MM],
    ], 96);
  }, [d, w, rimR, W, big]);
  // big wheel: 4 spokes shaped like short liftarms, with real pin holes at 1 and 2 studs
  const spokeGeo = useMemo(() => cached(`spoke${d}`, () => {
    const len = (rimR - 2 * MM) + 1; // from the centre to just inside the rim
    return holedSlab(inset => stadium(len, BEAM.width / 2 - 0.4 * MM - inset), [[1, 0], [2, 0]], W * 0.6);
  }), [d, rimR, W]);
  const hubGeo = useMemo(() => cached(`whub${d}`, () => new THREE.CylinderGeometry(4.6 * MM, 4.6 * MM, W * 0.75, 40)), [d, W]);
  // small wheel: dished face and a hub boss
  const dishGeo = useMemo(() => lathe(`dish2${d}x${w}`, [
    [0.01, -W / 2 + 0.2 * MM], [3.2 * MM, -W / 2 + 0.2 * MM], [3.2 * MM, -W / 2 + 0.9 * MM], [rimR - 2 * MM, -W / 2 + 1.6 * MM],
    [rimR - 2 * MM, W / 2 - 1.6 * MM], [3.2 * MM, W / 2 - 0.9 * MM], [3.2 * MM, W / 2 - 0.2 * MM], [0.01, W / 2 - 0.2 * MM],
  ], 64), [d, w, rimR, W]);
  return (
    <group>
      <mesh geometry={tyreGeo} material={tyre} rotation={[Q, 0, 0]} castShadow receiveShadow />
      <mesh geometry={rimGeo} material={rimMat} rotation={[Q, 0, 0]} castShadow receiveShadow />
      {big ? (
        <>
          <mesh geometry={hubGeo} material={rimMat} rotation={[Q, 0, 0]} castShadow />
          {[0, 1, 2, 3].map(i => <mesh key={i} geometry={spokeGeo} material={rimMat} rotation={[0, 0, (i * Math.PI) / 2]} castShadow receiveShadow />)}
          {[1, -1].map(f => <HoleMark key={f} pos={[0, 0, f * W * 0.375]} rot={[f * Q, 0, 0]} color={PLASTIC.black} axle />)}
        </>
      ) : (
        <>
          <mesh geometry={dishGeo} material={rimMat} rotation={[Q, 0, 0]} castShadow receiveShadow />
          {[1, -1].map(f => <HoleMark key={f} pos={[0, 0, f * (W / 2 - 0.2 * MM)]} rot={[f * Q, 0, 0]} color={PLASTIC.white} axle />)}
        </>
      )}
    </group>
  );
}
