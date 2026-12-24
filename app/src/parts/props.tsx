import { RoundedBox } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { PLASTIC, useMat } from "./materials";

/** Wooden pallet, 6 deep × 14.5 wide studs, centred on x/z, deck underside 2.2 above the floor. */
export function Pallet() {
  const wood = useMat(PLASTIC.wood, "matte");
  const deck = Array.from({ length: 5 }, (_, i) => -2.4 + i * 1.2);
  return (
    <group>
      {deck.map(x => <RoundedBox key={x} args={[1.0, 0.4, 14.5]} radius={0.06} position={[x, 2.4, 0]} material={wood} castShadow receiveShadow />)}
      {/* blocks leave room for the forks to slide in between */}
      {[[-3.6, 1.4], [3.6, 1.4], [-6.6, 1.1], [6.6, 1.1]].map(([z, w]) => (
        <RoundedBox key={z} args={[6, 2.2, w]} radius={0.08} position={[0, 1.1, z]} material={wood} castShadow receiveShadow />
      ))}
    </group>
  );
}

/** A plain block of scenery (a ramp, a wall), centred on its origin. */
export function Block({ x, y, z, color }: { x: number; y: number; z: number; color?: string }) {
  const m = useMat(color ?? PLASTIC.wood, "matte");
  return <RoundedBox args={[x, y, z]} radius={Math.min(0.08, x / 4, y / 4, z / 4)} material={m} castShadow receiveShadow />;
}

/**
 * Coloured tape on the floor: a strip `x` by `z`, or a bend of a track: a ring of radius `r` and width `w`
 * from angle `from` to `to` (degrees, 0 along x, 90 along −z). Drawn just above the floor.
 */
export function Tape({ x, z, r, w = 2, from = 0, to = 360, color }: { x?: number; z?: number; r?: number; w?: number; from?: number; to?: number; color?: string }) {
  const m = useMat(color ?? PLASTIC.black, "matte"), rad = Math.PI / 180;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} material={m} receiveShadow>
      {r ? <ringGeometry args={[+r - +w / 2, +r + +w / 2, 48, 1, +from * rad, (+to - +from) * rad]} /> : <planeGeometry args={[+(x ?? 2), +(z ?? 2)]} />}
    </mesh>
  );
}

/** A felt-tip pen, upright, its tip on its origin: 1 hole thick and `length` holes long. */
export function FeltPen({ length = 17, color = PLASTIC.blue }: { length?: number; color?: string }) {
  const ink = useMat(color, "plastic"), body = useMat("#f4f4f2", "plastic");
  return (
    <group>
      <mesh position={[0, 0.25, 0]} material={ink} castShadow><cylinderGeometry args={[0.14, 0.07, 0.5, 16]} /></mesh>
      <mesh position={[0, 1.1, 0]} material={ink} castShadow><cylinderGeometry args={[0.47, 0.18, 1.2, 24]} /></mesh>
      <mesh position={[0, (length + 1.2) / 2, 0]} material={body} castShadow><cylinderGeometry args={[0.47, 0.47, length - 2.2, 24]} /></mesh>
      <mesh position={[0, length - 0.25, 0]} material={ink} castShadow><cylinderGeometry args={[0.47, 0.47, 0.5, 24]} /></mesh>
    </group>
  );
}

/** The outline of a slice of bread, `x` wide and `y` high, made smaller by `rim` all round. The middle of its bottom edge is the origin. */
function loaf(x: number, y: number, rim: number) {
  const w = x / 2 - rim, neck = w * 0.92, top = y - rim, ear = top - y * 0.3, r = Math.min(0.5, w / 4), s = new THREE.Shape();
  s.moveTo(-neck + r, rim).lineTo(neck - r, rim).quadraticCurveTo(neck, rim, neck, rim + r).lineTo(neck, ear)
    .bezierCurveTo(w * 1.08, ear + (top - ear) * 0.3, w, top, w * 0.55, top).lineTo(-w * 0.55, top)
    .bezierCurveTo(-w, top, -w * 1.08, ear + (top - ear) * 0.3, -neck, ear).lineTo(-neck, rim + r).quadraticCurveTo(-neck, rim, -neck + r, rim);
  return s;
}
/** A slice of bread, upright, 0.8 holes thick, with a darker crust. */
export function Bread({ x, y, color = "#f0dfb8" }: { x: number; y: number; color?: string }) {
  // its own two materials: it goes through more shades than are worth keeping
  const [crumb, crust] = useMemo(() => [0, 1].map(() => new THREE.MeshStandardMaterial({ roughness: 0.9 })), []);
  crumb.color.set(color); crumb.emissive.set(color).multiplyScalar(0.3); crust.color.set(color).multiplyScalar(0.55).lerp(new THREE.Color("#7a4a22").multiplyScalar(0.6), 0.35);
  const [outer, inner] = useMemo(() => [new THREE.ExtrudeGeometry(loaf(x, y, 0), { depth: 0.76, bevelEnabled: false, curveSegments: 16 }), new THREE.ExtrudeGeometry(loaf(x, y, 0.32), { depth: 0.8, bevelEnabled: false, curveSegments: 16 })], [x, y]);
  useEffect(() => () => { for (const x of [outer, inner, crumb, crust]) x.dispose(); }, [outer, inner, crumb, crust]);
  return <group><mesh geometry={outer} position={[0, 0, -0.38]} material={crust} castShadow receiveShadow /><mesh geometry={inner} position={[0, 0, -0.4]} material={crumb} receiveShadow /></group>;
}

/** The tip of a finger that points down, as big as a block. */
export function Finger({ x, y, z, color }: { x: number; y: number; z: number; color?: string }) {
  const skin = useMat(color ?? "#e8b48f", "matte"), r = x / 2;
  return <group scale={[1, 1, z / x]}><mesh position={[0, -y / 2 + r, 0]} material={skin} castShadow><sphereGeometry args={[r, 28, 20]} /></mesh><mesh position={[0, r / 2, 0]} material={skin} castShadow><cylinderGeometry args={[r, r, y - r, 28]} /></mesh></group>;
}

/** A pane of glass, upright, centred on its origin. */
export function Glass({ x, y }: { x: number; y: number }) {
  return <mesh><boxGeometry args={[x, y, 0.06]} /><meshBasicMaterial color="#8fb4c8" transparent opacity={0.2} depthWrite={false} /></mesh>;
}

/** Wide cardboard box (3 deep × 8 tall × 14 wide), centred on x/z, bottom at y = 0. */
export function Crate() {
  const card = useMat(PLASTIC.cardboard, "matte");
  const tape = useMat("#d9c27a", "matte");
  return (
    <group>
      <RoundedBox args={[3, 8, 14]} radius={0.12} position={[0, 4, 0]} material={card} castShadow receiveShadow />
      <mesh position={[0, 8.005, 0]} rotation={[-Math.PI / 2, 0, 0]} material={tape}><planeGeometry args={[1, 14]} /></mesh>
      <mesh position={[-1.505, 4, 0]} rotation={[0, -Math.PI / 2, 0]} material={tape}><planeGeometry args={[14, 1.4]} /></mesh>
    </group>
  );
}
