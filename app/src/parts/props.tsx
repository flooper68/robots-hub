import { RoundedBox } from "@react-three/drei";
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
