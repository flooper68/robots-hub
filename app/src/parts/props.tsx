import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useContext, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { boxSides, DART_R, dartRings } from "../kinematics/collide";
import { LookContext, PLASTIC, useMat } from "./materials";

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

/** A wooden cube with a piece of coloured sticky paper on each side: +x, -x, +y, -y, +z, -z. */
export function StickerCube({ x, sides }: { x: number; sides: string[] }) {
  const Q = Math.PI / 2, turns: [number, number, number][] = [[0, Q, 0], [0, -Q, 0], [-Q, 0, 0], [Q, 0, 0], [0, 0, 0], [0, 2 * Q, 0]];
  return (
    <group>
      <Block x={x} y={x} z={x} />
      {sides.map((c, i) => <group key={i} rotation={turns[i]}><mesh position={[0, 0, x / 2 + 0.012]} castShadow receiveShadow><planeGeometry args={[x * 0.92, x * 0.92]} /><meshStandardMaterial color={c} roughness={0.7} /></mesh></group>)}
    </group>
  );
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

/** The pictures for rock, paper, scissors, one hole high and wide. What is cut out shows the card. */
const SIGNS: Record<string, () => THREE.Shape[]> = {
  rock: () => {
    const s = new THREE.Shape([[-0.5, -0.22], [-0.42, 0.12], [-0.2, 0.34], [0.12, 0.38], [0.4, 0.2], [0.5, -0.12], [0.36, -0.34], [-0.3, -0.36]].map(([x, y]) => new THREE.Vector2(x, y)));
    // the edges between its sides: three lines that meet in the middle
    const mid = [0.04, 0.02];
    for (const [x, y] of [[-0.32, 0.12], [0.2, 0.25], [0.1, -0.27]]) {
      const l = Math.hypot(x - mid[0], y - mid[1]), dx = (x - mid[0]) / l, dy = (y - mid[1]) / l, w = 0.025, c = (t: number, n: number) => new THREE.Vector2(mid[0] + dx * t - dy * n, mid[1] + dy * t + dx * n);
      s.holes.push(new THREE.Path([c(0.05, w), c(l, w), c(l, -w), c(0.05, -w)]));
    }
    return [s];
  },
  paper: () => {
    const s = new THREE.Shape([[-0.38, -0.5], [-0.38, 0.5], [0.16, 0.5], [0.38, 0.28], [0.38, -0.5]].map(([x, y]) => new THREE.Vector2(x, y)));
    for (const y of [0.16, -0.04, -0.24]) s.holes.push(new THREE.Path([[-0.24, y], [0.24, y], [0.24, y - 0.07], [-0.24, y - 0.07]].map(([a, b]) => new THREE.Vector2(a, b))));
    return [s];
  },
  scissors: () => [-1, 1].flatMap(k => {
    // a blade from the handle's ring at the bottom across the middle to its point at the top
    const blade = new THREE.Shape([[-0.17, -0.2], [0.13, 0.52], [0.21, 0.5], [0.2, 0.36], [-0.06, -0.24]].map(([x, y]) => new THREE.Vector2(x * k, y)));
    const ring = new THREE.Shape().absarc(-0.2 * k, -0.34, 0.17, 0, Math.PI * 2, false) as THREE.Shape;
    ring.holes.push(new THREE.Path().absarc(-0.2 * k, -0.34, 0.09, 0, Math.PI * 2, true) as THREE.Path);
    return [blade, ring];
  }),
};
/** A playing card, upright, as big as a block and thin along x. Its picture is on the side that looks along +x. */
export function Card({ x, y, z, color, sign }: { x: number; y: number; z: number; color?: string; sign?: string }) {
  const card = useMat(color ?? PLASTIC.wood, "matte"), size = z * 0.72;
  const flat = useMemo(() => new THREE.ShapeGeometry(SIGNS[sign ?? ""]?.() ?? [], 24), [sign]);
  useEffect(() => () => flat.dispose(), [flat]);
  return (
    <group>
      <RoundedBox args={[x, y, z]} radius={x * 0.45} material={card} castShadow receiveShadow />
      <mesh geometry={flat} position={[x / 2 + 0.02, 0, 0]} rotation={[0, Math.PI / 2, 0]} scale={size}><meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

/** The tip of a finger that points down, as big as a block. */
export function Finger({ x, y, z, color, nail = false }: { x: number; y: number; z: number; color?: string; nail?: boolean }) {
  const skin = useMat(color ?? "#e8b48f", "matte"), pale = useMat("#f8ddcd", "matte"), r = x / 2;
  return <group scale={[1, 1, z / x]}><mesh position={[0, -y / 2 + r, 0]} material={skin} castShadow><sphereGeometry args={[r, 28, 20]} /></mesh><mesh position={[0, r / 2, 0]} material={skin} castShadow><cylinderGeometry args={[r, r, y - r, 28]} /></mesh>{nail && <mesh position={[0, -y / 2 + r * 1.15, r * 0.72]} rotation={[-0.12, 0, 0]} scale={[0.68, 1, 0.4]} material={pale}><sphereGeometry args={[r * 0.86, 24, 16]} /></mesh>}</group>;
}

/** A hand that reaches along −z, in a sleeve, as big as a block. */
export function Hand({ x, y, z, color }: { x: number; y: number; z: number; color?: string }) {
  const skin = useMat(color ?? "#e8b48f", "matte"), sleeve = useMat(PLASTIC.blue, "matte"), r = x / 9, reach = z * 0.3, palm = z * 0.27, wrist = -z / 2 + reach + palm, arm = z / 2 - wrist + 14; // the sleeve goes on behind the block, out of the picture
  return (
    <group>
      {[-1.5, -0.5, 0.5, 1.5].map(k => <mesh key={k} position={[k * r * 2.05, -y * 0.1, -z / 2 + reach / 2 + (Math.abs(k - 0.3) > 1 ? 0.45 : 0.15)]} rotation={[Math.PI / 2 - 0.12, 0, 0]} material={skin} castShadow><capsuleGeometry args={[r * 0.95, reach, 6, 16]} /></mesh>)}
      <RoundedBox args={[r * 8.2, y * 0.62, palm + 0.6]} radius={y * 0.28} position={[0, 0, wrist - palm / 2]} material={skin} castShadow />
      <mesh position={[-r * 4.6, -y * 0.1, wrist - palm * 0.8]} rotation={[Math.PI / 2, 0, 0.45]} material={skin} castShadow><capsuleGeometry args={[r, palm * 0.55, 6, 16]} /></mesh>
      <mesh position={[0, 0, wrist + arm / 2]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, y / x]} material={sleeve} castShadow><cylinderGeometry args={[x * 0.62, x * 0.42, arm, 32]} /></mesh>
    </group>
  );
}

/** A cat that walks along its own x, whichever way that points. As big as a block. Its legs swing as it moves. */
export function Cat({ x, y, z, color }: { x: number; y: number; z: number; color?: string }) {
  const fur = useMat(color ?? "#e08a3c", "matte"), pale = useMat("#f7ead8", "matte"), dark = useMat("#2b2f31", "matte"), legs = useRef<(THREE.Group | null)[]>([]), at = useMemo(() => new THREE.Vector3(), []), nose = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => legs.current.forEach((l, k) => { if (l) l.rotation.z = 0.45 * Math.sin(l.parent!.getWorldPosition(at).dot(nose.setFromMatrixColumn(l.parent!.matrixWorld, 0)) * 1.1 + (k % 3 ? 0 : Math.PI)); }));
  const leg = y * 0.42, belly = -y / 2 + leg, r = y * 0.19;
  const tail = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.3, 0.12], [-0.42, 0.2], [-0.47, 0.36], [-0.43, 0.48]].map(([a, b]) => new THREE.Vector3(a * x, b * y, 0))), 24, y * 0.045, 10), [x, y]);
  useEffect(() => () => tail.dispose(), [tail]);
  return (
    <group>
      <mesh position={[-x * 0.04, belly + r * 0.8, 0]} rotation={[0, 0, Math.PI / 2]} material={fur} castShadow><capsuleGeometry args={[r, x * 0.42, 10, 24]} /></mesh>
      {[-0.26, -0.2, 0.16, 0.22].map((k, i) => <group key={k} ref={el => { legs.current[i] = el; }} position={[k * x, belly + r * 0.5, (i % 2 ? 1 : -1) * z * 0.22]}><mesh position={[0, -(leg + r * 0.5) / 2, 0]} material={fur} castShadow><capsuleGeometry args={[y * 0.055, leg + r * 0.5 - y * 0.11, 6, 12]} /></mesh></group>)}
      <mesh geometry={tail} material={fur} castShadow />
      <group position={[x * 0.35, y * 0.24, 0]}>
        <mesh material={fur} castShadow><sphereGeometry args={[y * 0.2, 28, 20]} /></mesh>
        <mesh position={[y * 0.15, -y * 0.05, 0]} material={pale}><sphereGeometry args={[y * 0.09, 20, 14]} /></mesh>
        <mesh position={[y * 0.24, -y * 0.025, 0]} material={dark}><sphereGeometry args={[y * 0.022, 10, 8]} /></mesh>
        {[-1, 1].map(s => <group key={s}><mesh position={[0, y * 0.2, s * y * 0.1]} rotation={[s * 0.25, 0, 0]} material={fur} castShadow><coneGeometry args={[y * 0.075, y * 0.15, 4]} /></mesh><mesh position={[y * 0.165, y * 0.045, s * y * 0.085]} material={dark}><sphereGeometry args={[y * 0.026, 12, 8]} /></mesh></group>)}
      </group>
    </group>
  );
}

/** A wooden peg person who looks along +x, as big as a block. */
export function Person({ x, y, color }: { x: number; y: number; color?: string }) {
  const coat = useMat(color ?? PLASTIC.blue, "matte"), wood = useMat("#ecc89a", "matte"), dark = useMat("#2b2f31", "matte"), r = x / 2, head = r * 0.86, neck = y / 2 - 2 * head;
  return (
    <group>
      <mesh position={[0, (neck - y / 2) / 2, 0]} material={coat} castShadow><cylinderGeometry args={[r * 0.72, r, neck + y / 2, 32]} /></mesh>
      <mesh position={[0, y / 2 - head, 0]} material={wood} castShadow><sphereGeometry args={[head, 32, 24]} /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[head * 0.9, y / 2 - head * 0.9, s * head * 0.36]} material={dark}><sphereGeometry args={[head * 0.13, 12, 10]} /></mesh>)}
    </group>
  );
}

/** Which of the seven bars are lit in each digit: top, the two on the right, bottom, the two on the left, middle. */
const BARS = ["111111", "011", "1101101", "1111001", "0110011", "1011011", "1011111", "111", "1111111", "1111011"];
/** A digit out of bars, upright, facing along z: `a` is half its width and `b` half its height. */
function Digit({ no, a, b, w, color }: { no: number; a: number; b: number; w: number; color: string }) {
  const bars: [number, number, boolean][] = [[0, b, false], [a, b / 2, true], [a, -b / 2, true], [0, -b, false], [-a, -b / 2, true], [-a, b / 2, true], [0, 0, false]];
  return <>{bars.map(([h, v, tall], i) => BARS[no]?.[i] === "1" && <mesh key={i} position={[h, v, 0]}><planeGeometry args={tall ? [w, b + w] : [2 * a + w, w]} /><meshBasicMaterial color={color} /></mesh>)}</>;
}
/** A paper ring with the numbers from 0 to `n` − 1, clockwise, 0 at the top. Upright, facing along z, `r` its radius and `hole` that of the hole in it. */
export function Numbers({ r, hole, n }: { r: number; hole: number; n: number }) {
  const paper = useMat("#ffffff", "matte"), at = r - 0.45;
  return (
    <group>
      <mesh material={paper} receiveShadow><ringGeometry args={[hole, r, 64]} /></mesh>
      {Array.from({ length: n }, (_, k) => { const t = (2 * Math.PI * k) / n; return <group key={k} position={[Math.sin(t) * at, Math.cos(t) * at, 0.02]}><Digit no={k} a={0.2} b={0.32} w={0.12} color="#1b1d20" /></group>; })}
    </group>
  );
}
/** A number out of bars, its middle on the origin, `h` high. */
export function Figure({ no, h, color }: { no: number; h: number; color: string }) {
  const s = String(no), a = h * 0.26, step = h * 0.85;
  return <group>{[...s].map((c, k) => <group key={k} position={[(k - (s.length - 1) / 2) * step, 0, 0]}><Digit no={+c} a={a} b={h * 0.42} w={h * 0.16} color={color} /></group>)}</group>;
}
/** An open box of cardboard, as big as a block, its middle on the origin. */
export function OpenBox({ x, y, z, color }: { x: number; y: number; z: number; color?: string }) {
  const m = useMat(color ?? PLASTIC.cardboard, "matte");
  return <group>{boxSides({ x, y, z }).map(({ c, h }, k) => <mesh key={k} position={c} material={m} castShadow receiveShadow><boxGeometry args={[2 * h.x, 2 * h.y, 2 * h.z]} /></mesh>)}</group>;
}
/** A coloured sheet of paper on the floor with a white edge, for things to land on. */
export function Mat({ x, z }: { x: number; z: number }) {
  const paper = useMat("#ffffff", "matte"), inner = useMat(PLASTIC.azure, "matte");
  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      <mesh position={[0, 0, 0.02]} material={paper} receiveShadow><planeGeometry args={[x, z]} /></mesh>
      <mesh position={[0, 0, 0.03]} material={inner} receiveShadow><planeGeometry args={[x - 0.8, z - 0.8]} /></mesh>
    </group>
  );
}
/** A dart rolled from a strip of paper: `l` holes long along x, its nose towards +x, with one fin that stands up at the back. */
export function Dart({ l }: { l: number }) {
  const paper = useMat("#fdfdfb", "matte"), nose = useMat(PLASTIC.magenta, "matte"), rings = dartRings(l);
  const fin = useMemo(() => { const g = new THREE.ExtrudeGeometry(new THREE.Shape([[0.6, 0], [2.7, 0], [1.3, 1.35], [0.6, 1.35]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.08, bevelEnabled: false }); return g.translate(-l / 2, DART_R - 0.05, -0.04); }, [l]);
  return (
    <group>
      {rings.slice(1).map(([x, r], k) => { const [from, thick] = rings[k]; return <mesh key={k} rotation={[0, 0, -Math.PI / 2]} position={[(from + x) / 2, 0, 0]} material={k === 2 ? nose : paper} castShadow receiveShadow><cylinderGeometry args={[r, thick, x - from, 28]} /></mesh>; })}
      <mesh geometry={fin} material={nose} castShadow />
    </group>
  );
}
/** A paper ruler that lies on the floor along x, `cm` long, 0 on the origin. Its numbers are read from the side towards +z. */
export function Ruler({ cm, w = 2.6 }: { cm: number; w?: number }) {
  const paper = useMat("#ffffff", "matte"), ink = "#1b1d20", U = 1.25;
  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      <mesh position={[(cm * U) / 2, 0, 0.03]} material={paper} receiveShadow><planeGeometry args={[cm * U + 1.6, w]} /></mesh>
      {Array.from({ length: cm + 1 }, (_, k) => { const l = k % 5 ? 0.45 : 0.9; return <mesh key={k} position={[k * U, w / 2 - l / 2, 0.05]}><planeGeometry args={[k % 5 ? 0.08 : 0.14, l]} /><meshBasicMaterial color={ink} /></mesh>; })}
      {Array.from({ length: Math.floor(cm / 5) + 1 }, (_, k) => <group key={k} position={[k * 5 * U, -w / 2 + 0.75, 0.05]}><Figure no={k * 5} h={1.05} color={ink} /></group>)}
    </group>
  );
}
const circle = (x: number, y: number, r: number) => new THREE.Shape().absarc(x, y, r, 0, Math.PI * 2, false) as THREE.Shape;
/** A line from one point to another, as a flat shape. */
const stroke = (a: [number, number], b: [number, number], w: number) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / l) * (w / 2), ny = ((b[0] - a[0]) / l) * (w / 2);
  return new THREE.Shape([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]].map(([x, y]) => new THREE.Vector2(x, y)));
};
/** The fruit on a reel, one hole high and wide: flat shapes with their colours, the one at the back first. */
const FRUIT: Record<string, () => [color: string, shapes: THREE.Shape[]][]> = {
  cherry: () => [
    ["#2f7d3b", [stroke([-0.24, -0.1], [0.08, 0.46], 0.07), stroke([0.25, -0.16], [0.08, 0.46], 0.07), new THREE.Shape().moveTo(0.08, 0.46).quadraticCurveTo(0.26, 0.62, 0.48, 0.42).quadraticCurveTo(0.26, 0.28, 0.08, 0.46) as THREE.Shape]],
    ["#d3202c", [circle(-0.25, -0.2, 0.24), circle(0.25, -0.27, 0.24)]],
    ["#ffffff", [circle(-0.33, -0.12, 0.055), circle(0.17, -0.19, 0.055)]],
  ],
  lemon: () => {
    const body = new THREE.Shape().moveTo(-0.54, -0.04).quadraticCurveTo(-0.42, 0, -0.38, 0.12).bezierCurveTo(-0.22, 0.42, 0.22, 0.42, 0.38, 0.12).quadraticCurveTo(0.42, 0, 0.54, -0.04).quadraticCurveTo(0.42, -0.08, 0.38, -0.2).bezierCurveTo(0.22, -0.5, -0.22, -0.5, -0.38, -0.2).quadraticCurveTo(-0.42, -0.08, -0.54, -0.04) as THREE.Shape;
    return [["#f5c400", [body]], ["#fff3a8", [circle(-0.16, 0.1, 0.06)]]];
  },
  blueberry: () => [
    ["#2b59c3", [circle(0, -0.04, 0.42)]],
    ["#16337d", [new THREE.Shape(Array.from({ length: 10 }, (_, k) => { const r = k % 2 ? 0.09 : 0.22, t = (Math.PI * k) / 5; return new THREE.Vector2(Math.sin(t) * r, 0.06 + Math.cos(t) * r); }))]],
    ["#a9c0f5", [circle(-0.24, 0.12, 0.05)]],
  ],
};
/** One picture on a reel. */
function Fruit({ name, size }: { name: string; size: number }) {
  const faint = useContext(LookContext) === "ghost";
  const parts = useMemo(() => (FRUIT[name]?.() ?? []).map(([color, shapes]) => ({ color, flat: new THREE.ShapeGeometry(shapes, 20) })), [name]);
  useEffect(() => () => parts.forEach(p => p.flat.dispose()), [parts]);
  return <group scale={size}>{parts.map((p, k) => <mesh key={k} geometry={p.flat} position={[0, 0, k * 0.012]}><meshBasicMaterial key={String(faint)} color={p.color} transparent={faint} opacity={faint ? 0.12 : 1} depthWrite={!faint} /></mesh>)}</group>;
}
/**
 * A strip of paper round a wheel, its axis along z, with pictures on the outside. The first picture is at the side that
 * looks along y, its top towards x; each next one comes to that place when the wheel has turned on clockwise.
 */
export function Reel({ r, w, pictures }: { r: number; w: number; pictures: string[] }) {
  const white = useMat("#ffffff", "matte"), line = useMat("#9aa3ab", "matte"), step = (2 * Math.PI) / pictures.length;
  // the strip is wider than the tyre, so its inside shows at the edges
  const paper = useMemo(() => { const m = white.clone(); m.side = THREE.DoubleSide; return m; }, [white]);
  useEffect(() => () => paper.dispose(), [paper]);
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={paper} castShadow receiveShadow><cylinderGeometry args={[r, r, w, 96, 1, true]} /></mesh>
      {pictures.map((name, k) => (
        <group key={k} rotation={[0, 0, k * step]}>
          <group position={[0, r + 0.1, 0]} rotation={new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)))}><Fruit name={name} size={w * 0.86} /></group>
          <group rotation={[0, 0, step / 2]}><mesh position={[0, r + 0.01, 0]} material={line}><boxGeometry args={[0.08, 0.03, w]} /></mesh></group>
        </group>
      ))}
    </group>
  );
}
/** A toy brick with two by two studs, as big as a block without its studs. Where none lies, only the outline of its place is there. */
export function Brick({ x, y, z, color, empty }: { x: number; y: number; z: number; color?: string; empty?: boolean }) {
  const m = useMat(color ?? PLASTIC.red, "plastic"), line = useMat("#c3c7cc", "matte");
  if (empty) return <>{[-1, 1].flatMap(s => [
    <mesh key={`x${s}`} position={[(s * (x - 0.12)) / 2, 0.01 - y / 2, 0]} material={line}><boxGeometry args={[0.12, 0.02, z]} /></mesh>,
    <mesh key={`z${s}`} position={[0, 0.01 - y / 2, (s * (z - 0.12)) / 2]} material={line}><boxGeometry args={[x, 0.02, 0.12]} /></mesh>,
  ])}</>;
  return (
    <group>
      <RoundedBox args={[x, y, z]} radius={0.05} material={m} castShadow receiveShadow />
      {[-0.25, 0.25].flatMap(i => [-0.25, 0.25].map(k => <mesh key={`${i}${k}`} position={[i * x, y / 2 + 0.11, k * z]} material={m} castShadow><cylinderGeometry args={[x * 0.15, x * 0.15, 0.22, 20]} /></mesh>))}
    </group>
  );
}
/** A round piece of card, flat across its z, with a mark at its edge along its y. */
export function Disc({ r, h, color }: { r: number; h: number; color?: string }) {
  const m = useMat(color ?? "#ffffff", "matte"), ink = useMat("#5b6168", "matte");
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={m} castShadow receiveShadow><cylinderGeometry args={[r, r, h, 96]} /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[0, r - 0.25, s * (h / 2 + 0.01)]} material={ink}><boxGeometry args={[0.22, 0.5, 0.02]} /></mesh>)}
    </group>
  );
}
/** A small wooden chest with a gold clasp, as big as a block. Its front looks along z. */
export function Chest({ x, y, z, color }: { x: number; y: number; z: number; color?: string }) {
  const wood = useMat(color ?? "#a86a3a", "matte"), gold = useMat("#e8b923", "plastic"), low = y - z / 2;
  return (
    <group>
      <RoundedBox args={[x, low, z]} radius={0.1} position={[0, (low - y) / 2, 0]} material={wood} castShadow receiveShadow />
      <mesh position={[0, low - y / 2, 0]} rotation={[0, 0, Math.PI / 2]} material={wood} castShadow><cylinderGeometry args={[z / 2, z / 2, x, 32, 1, false, 0, Math.PI]} /></mesh>
      {[-0.36, 0.36].map(k => <group key={k}><mesh position={[k * x, low - y / 2, 0]} rotation={[0, 0, Math.PI / 2]} material={gold}><cylinderGeometry args={[z / 2 + 0.05, z / 2 + 0.05, 0.4, 32, 1, false, 0, Math.PI]} /></mesh><mesh position={[k * x, (low - y) / 2, z / 2 + 0.02]} material={gold}><boxGeometry args={[0.4, low, 0.06]} /></mesh></group>)}
      <RoundedBox args={[0.9, 1, 0.3]} radius={0.1} position={[0, low - y / 2, z / 2 + 0.05]} material={gold} />
    </group>
  );
}
/** The sign of a bus stop: a post with a square plate, and the stop's number on both sides (along x). */
export function StopSign({ y, z, color, no }: { y: number; z: number; color?: string; no: number }) {
  const post = useMat("#8d9499", "matte"), plate = useMat(color ?? PLASTIC.blue, "matte"), up = y / 2 - z / 2, a = z * 0.17, b = z * 0.3;
  return (
    <group>
      <mesh position={[0, -z / 2, 0]} material={post} castShadow><cylinderGeometry args={[0.18, 0.18, y - z, 12]} /></mesh>
      <RoundedBox args={[0.4, z, z]} radius={0.15} position={[0, up, 0]} material={plate} castShadow />
      {[-1, 1].map(s => <group key={s} position={[s * 0.22, up, 0]} rotation={[0, (s * Math.PI) / 2, 0]}><Digit no={no} a={a} b={b} w={z * 0.09} color="#ffffff" /></group>)}
    </group>
  );
}

/** A water bottle with a cap and a label, standing up, as big as a block. */
export function Bottle({ x, y, color }: { x: number; y: number; color?: string }) {
  const skin = useMat(color ?? "#5aa9d6", "plastic"), cap = useMat("#ffffff", "plastic"), label = useMat("#f4f6f8", "matte"), r = x / 2, neck = 0.8, lid = 0.75, slope = 1.1, body = y - neck - lid - slope;
  return (
    <group position={[0, -y / 2, 0]}>
      <mesh position={[0, body / 2, 0]} material={skin} castShadow receiveShadow><cylinderGeometry args={[r, r, body, 48]} /></mesh>
      <mesh position={[0, body * 0.5, 0]} material={label}><cylinderGeometry args={[r + 0.015, r + 0.015, body * 0.42, 48]} /></mesh>
      <mesh position={[0, body + slope / 2, 0]} material={skin} castShadow><cylinderGeometry args={[r * 0.4, r, slope, 48]} /></mesh>
      <mesh position={[0, body + slope + neck / 2, 0]} material={skin}><cylinderGeometry args={[r * 0.36, r * 0.36, neck, 32]} /></mesh>
      <mesh position={[0, y - lid / 2, 0]} material={cap} castShadow><cylinderGeometry args={[r * 0.46, r * 0.46, lid, 32]} /></mesh>
    </group>
  );
}
/** An empty paper cup, a little wider at its rim, as big as a block. */
export function Cup({ x, y, color }: { x: number; y: number; color?: string }) {
  const paper = useMat("#fbfaf6", "matte"), band = useMat(color ?? "#f08c2e", "matte"), inside = useMat("#e3ded2", "matte"), r = x / 2, foot = r * 0.86, at = (t: number) => foot + (r - foot) * t;
  return (
    <group position={[0, -y / 2, 0]}>
      <mesh position={[0, y / 2, 0]} material={paper} castShadow receiveShadow><cylinderGeometry args={[r, foot, y, 48, 24, true]} /></mesh>
      <mesh position={[0, y * 0.45, 0]} material={band}><cylinderGeometry args={[at(0.65) + 0.02, at(0.25) + 0.02, y * 0.4, 48, 12, true]} /></mesh>
      <mesh position={[0, y - 0.35, 0]} rotation={[-Math.PI / 2, 0, 0]} material={inside}><circleGeometry args={[at(0.95), 48]} /></mesh>
      <mesh position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={paper}><torusGeometry args={[r - 0.04, 0.09, 12, 48]} /></mesh>
    </group>
  );
}
/** A small drink carton with a straw, as big as a block, its straw on top. */
export function Carton({ x, y, z, color }: { x: number; y: number; z: number; color?: string }) {
  const card = useMat(color ?? "#6ab04a", "matte"), fruit = useMat("#f5a623", "matte"), white = useMat("#ffffff", "matte"), straw = useMat("#f4f6f8", "plastic");
  return (
    <group>
      <mesh material={card} castShadow receiveShadow><boxGeometry args={[x, y, z, 10, 24, 10]} /></mesh>
      <mesh position={[0, -y * 0.05, z / 2 + 0.01]} material={white}><circleGeometry args={[x * 0.36, 40]} /></mesh>
      <mesh position={[0, -y * 0.05, z / 2 + 0.02]} material={fruit}><circleGeometry args={[x * 0.28, 40]} /></mesh>
      <mesh position={[x * 0.18, y / 2 + 0.7, 0]} rotation={[0, 0, -0.25]} material={straw} castShadow><cylinderGeometry args={[0.14, 0.14, 1.8, 16]} /></mesh>
    </group>
  );
}

/** A round biscuit with chocolate drops, lying flat. */
export function Biscuit({ x, y }: { x: number; y: number }) {
  const dough = useMat("#d9a25f", "matte"), drop = useMat("#4a2a18", "matte");
  return <group><mesh material={dough} castShadow receiveShadow><cylinderGeometry args={[x / 2, x / 2, y, 28]} /></mesh>{[[0.2, 0.15], [-0.25, 0.1], [0.02, -0.28], [-0.05, 0.3], [0.3, -0.15]].map(([a, b]) => <mesh key={a} position={[a * x, y / 2, b * x]} material={drop}><sphereGeometry args={[x * 0.07, 12, 8]} /></mesh>)}</group>;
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
