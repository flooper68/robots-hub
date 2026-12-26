import { forwardRef, useEffect, useMemo } from "react";
import * as THREE from "three";
import { axleGeometry, beamGeometry, crossHoleRing, lathe, lBeamGeometry } from "./geometry";
import { PLASTIC, MM, useMat } from "./materials";

const Q = Math.PI / 2;

/** Thick straight liftarm (1 × n). First hole at the origin, length along +x, holes along z. */
export function Beam({ n, color = PLASTIC.black }: { n: number; color?: string }) {
  const mat = useMat(color);
  return <mesh geometry={beamGeometry(n)} material={mat} castShadow receiveShadow />;
}

/** Axle colours by length. */
export const AXLE_COLOR: Record<number, string> = { 2: PLASTIC.red, 3: PLASTIC.yellow, 4: PLASTIC.black, 5: PLASTIC.lightGrey, 6: PLASTIC.red, 7: PLASTIC.yellow, 8: PLASTIC.black, 9: PLASTIC.lightGrey, 11: PLASTIC.yellow, 12: PLASTIC.red, 32: PLASTIC.black };

/** Axle along z, centred. `length` in studs. */
export function Axle({ length, color }: { length: number; color?: string }) {
  const mat = useMat(color ?? AXLE_COLOR[length] ?? PLASTIC.lightGrey);
  return <mesh geometry={axleGeometry(length)} material={mat} castShadow receiveShadow />;
}

// Friction pin, 2 long, hollow, with a collar in the middle. Profile drawn along y, then laid along z.
const pinProfile: [number, number][] = (() => {
  const r = 2.4 * MM, rTip = 2.15 * MM, rRidge = 2.7 * MM, rCollar = 3.0 * MM, rIn = 1.7 * MM, half = 7.9 * MM;
  return [
    [rIn, -half + 1.2 * MM], [rIn, -half], [rTip, -half], [rRidge, -half + 0.5 * MM], [rRidge, -half + 0.9 * MM], [r, -half + 1.2 * MM],
    [r, -0.5 * MM], [rCollar, -0.5 * MM], [rCollar, 0.5 * MM], [r, 0.5 * MM],
    [r, half - 1.2 * MM], [rRidge, half - 0.9 * MM], [rRidge, half - 0.5 * MM], [rTip, half], [rIn, half], [rIn, half - 1.2 * MM],
  ];
})();

/** Friction pin along z, centred at the collar. Each half has a lengthwise slot. */
export function Pin({ color = PLASTIC.black }: { color?: string }) {
  const mat = useMat(color, "matte");
  const slot = useMat("#000000", "decal");
  return (
    <group>
      <mesh geometry={lathe("pin2", pinProfile, 32)} material={mat} rotation={[Q, 0, 0]} castShadow />
      {[-1, 1].map(s => (
        <group key={s} rotation={[0, 0, s > 0 ? 0 : Q]}>
          {[1, -1].map(f => <mesh key={f} position={[f * 2.42 * MM, 0, s * 4.6 * MM]} material={slot}><boxGeometry args={[0.04 * MM, 0.7 * MM, 5.4 * MM]} /></mesh>)}
        </group>
      ))}
    </group>
  );
}

/** Axle pin: round friction half toward -z, cross half toward +z. */
export function AxlePin({ color = PLASTIC.blue }: { color?: string }) {
  const mat = useMat(color, "matte");
  const round = useMemo(() => lathe("axlepinRound", pinProfile.filter(([, y]) => y <= 0.5 * MM), 32), []);
  return (
    <group>
      <mesh geometry={round} material={mat} rotation={[Q, 0, 0]} castShadow />
      <mesh geometry={axleGeometry(1)} material={mat} position={[0, 0, 0.5]} scale={[1, 1, 0.95]} castShadow />
    </group>
  );
}

/** Full bush along z, centred: grey, cross hole, a ridged flange at one end. */
export function Bush({ color = PLASTIC.lightGrey }: { half?: boolean; color?: string }) {
  const mat = useMat(color);
  const L = 7.6 * MM;
  return (
    <group>
      <mesh geometry={crossHoleRing("bushbody", 3.2 * MM, L - 0.3 * MM)} material={mat} castShadow />
      <mesh geometry={crossHoleRing("bushflange", 3.5 * MM, 1.3 * MM)} material={mat} position={[0, 0, -L / 2 + 0.8 * MM]} castShadow />
    </group>
  );
}

/** Simple placeholder box used in docs and tests. */
export function Block({ size, color }: { size: [number, number, number]; color: string }) {
  const mat = useMat(color, "matte");
  const g = useMemo(() => new THREE.BoxGeometry(...size), [size]);
  return <mesh geometry={g} material={mat} castShadow receiveShadow />;
}

/** L-shaped thick liftarm: `a` holes along +x, `b` holes up +y, sharing the corner hole at the origin. */
export function LBeam({ a, b, color = PLASTIC.white }: { a: number; b: number; color?: string }) {
  const mat = useMat(color);
  return <mesh geometry={lBeamGeometry(a, b)} material={mat} castShadow receiveShadow />;
}

/** 3-long friction pin along z, centred. */
export function LongPin({ color = PLASTIC.blue }: { color?: string }) {
  const mat = useMat(color, "matte");
  const geo = useMemo(() => {
    const r = 2.4 * MM, rTip = 2.15 * MM, half = 11.9 * MM, rC = 2.95 * MM;
    return lathe("pin3", [[0, -half], [rTip, -half], [r, -half + 0.6 * MM], [r, -4.4 * MM], [rC, -4.35 * MM], [rC, -3.6 * MM], [r, -3.55 * MM], [r, half - 0.6 * MM], [rTip, half], [0, half]], 20);
  }, []);
  return <mesh geometry={geo} material={mat} rotation={[Q, 0, 0]} castShadow />;
}

/** Where a cable along these points lies, and how its two ends are turned. */
function cableShape(pts: number[][]) {
  const v = pts.map(p => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(v, false, "chordal");
  // the plug points along the last stretch of cable, its wide side horizontal (the hub's sockets are). Straight down into a hub on its side: along x
  const dIn = v[v.length - 1].clone().sub(v[v.length - 2]).normalize();
  const side = Math.abs(dIn.y) > 0.9 ? new THREE.Vector3(1, 0, 0).addScaledVector(dIn, -dIn.x).normalize() : new THREE.Vector3(0, 1, 0).cross(dIn).normalize();
  const up = dIn.clone().cross(side).normalize();
  const q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, dIn));
  const q0 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangent(0));
  return { tube: new THREE.TubeGeometry(curve, 96, 1.6 * MM, 10, false), start: v[0], end: v[v.length - 1].clone().add(dIn.clone().multiplyScalar(0.7)), q0, q1 };
}

/** Motor or sensor cable: a white round lead along a list of points, with a dark plug at the end. */
export const Cable = forwardRef<THREE.Group, { pts: string }>(function Cable({ pts }, ref) {
  const mat = useMat(PLASTIC.white, "matte");
  const plugMat = useMat("#2b2f31", "matte");
  const { tube, start, end, q0, q1 } = useMemo(() => cableShape(JSON.parse(pts)), [pts]);
  useEffect(() => () => tube.dispose(), [tube]);
  return (
    <group ref={ref}>
      <mesh geometry={tube} material={mat} castShadow />
      {/* strain relief where the cable leaves the motor */}
      <mesh position={start} quaternion={q0} material={mat}><cylinderGeometry args={[2.4 * MM, 2.4 * MM, 0.5, 12]} /></mesh>
      {/* the plug: 14 × 6 mm face, 1.4 studs long, half of it in the socket */}
      <mesh position={end} quaternion={q1} material={plugMat} castShadow><boxGeometry args={[1.6, 0.66, 1.4]} /></mesh>
    </group>
  );
});
/** Lays a drawn cable along other points, at once: a new drawing by React would come a frame or more after the motor has moved. Returns its new shape, to be thrown away at the end. */
export function layCable(cable: THREE.Group, pts: number[][]) {
  const { tube, start, end, q0, q1 } = cableShape(pts), [lead, relief, plug] = cable.children as THREE.Mesh[];
  lead.geometry.dispose(); lead.geometry = tube;
  relief.position.copy(start); relief.quaternion.copy(q0);
  plug.position.copy(end); plug.quaternion.copy(q1);
  return tube;
}

/** A rubber belt stretched round two pulleys `len` apart along x (groove radius r): a stadium-shaped band. */
export function Belt({ len, r, color, crossed = false }: { len: number; r: number; color: string; crossed?: boolean }) {
  const mat = useMat(color, "rubber");
  const geo = useMemo(() => {
    // straight runs top and bottom, half circles round each pulley; crossed: the runs cross in the middle,
    // one a little in front of the other
    const pts: THREE.Vector3[] = [];
    // (crossed runs leave the pulleys later: each arc goes on to where the straight run touches it)
    const N = 24, dz = crossed ? 0.14 : 0, on = crossed ? Math.asin(Math.min(1, (2 * r) / len)) : 0, half = Math.PI / 2 + on;
    // right pulley: bottom → right side → top
    for (let k = 0; k <= N; k++) { const a = -half + (k / N) * 2 * half; pts.push(new THREE.Vector3(len + Math.cos(a) * r, Math.sin(a) * r, k === 0 ? -dz / 2 : k === N ? dz / 2 : 0)); }
    if (crossed) pts.push(new THREE.Vector3(len / 2, 0, dz));
    // left pulley: top → left side → bottom, or crossed: bottom → left side → top
    for (let k = 0; k <= N; k++) {
      const a = Math.PI + (crossed ? 1 : -1) * (half - (k / N) * 2 * half);
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, k === 0 ? dz / 2 : k === N ? -dz / 2 : 0));
    }
    if (crossed) pts.push(new THREE.Vector3(len / 2, 0, -dz));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, "centripetal"), 240, 0.1, 8, true);
  }, [len, r, crossed]);
  return <mesh geometry={geo} material={mat} castShadow />;
}
