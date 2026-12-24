import { RoundedBox } from "@react-three/drei";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { cached, lathe } from "./geometry";
import { PLASTIC, MM, useMat } from "./materials";
import { HUB_SIZE, MOTOR, SENSOR } from "./specs";
import { glyph, picture } from "./font5x5";

const Q = Math.PI / 2;

/** Cross-shaped outline (axle hole), centred, in the x/y plane. */
function crossShape(a = 0.9 * MM, b = 2.4 * MM) {
  const s = new THREE.Shape();
  s.moveTo(a, b); s.lineTo(-a, b); s.lineTo(-a, a); s.lineTo(-b, a); s.lineTo(-b, -a); s.lineTo(-a, -a);
  s.lineTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, -a); s.lineTo(b, -a); s.lineTo(b, a); s.lineTo(a, a); s.lineTo(a, b);
  return s;
}

/**
 * A pin hole (or cross hole) seen on a flat face, drawn just on top of the
 * surface: a countersink ring in the face colour, shaded darker, and a dark
 * opening. Face normal = local +y.
 */
export function HoleMark({ pos, rot, color, axle = false, rim = true }: { pos: [number, number, number]; rot: [number, number, number]; color: string; axle?: boolean; rim?: boolean }) {
  const opening = useMemo(() => cached("holeopen", () => new THREE.CircleGeometry(2.4 * MM, 32)), []);
  const inner = useMemo(() => cached("holeinner", () => new THREE.CircleGeometry(1.9 * MM, 32)), []);
  const sink = useMemo(() => cached("holesink", () => new THREE.RingGeometry(2.4 * MM, 3.1 * MM, 32)), []);
  const cross = useMemo(() => cached("holecross", () => new THREE.ShapeGeometry(crossShape())), []);
  const shade = useMemo(() => "#" + new THREE.Color(color).multiplyScalar(0.72).getHexString(), [color]);
  const dark = useMat("#2b2e30", "decal");
  const deep = useMat("#0c0d0e", "decal");
  const ring = useMat(shade, "decal");
  return (
    <group position={pos} rotation={rot}>
      <group rotation={[-Q, 0, 0]}>
        {axle ? <mesh geometry={cross} material={dark} position={[0, 0, 0.002]} /> : <>
          {rim && <mesh geometry={sink} material={ring} position={[0, 0, 0.001]} />}
          <mesh geometry={opening} material={dark} position={[0, 0, 0.002]} />
          <mesh geometry={inner} material={deep} position={[0.25 * MM, -0.25 * MM, 0.003]} />
        </>}
      </group>
    </group>
  );
}

/** Show the hub's light matrix text, one character at a time like the real hub. */
function useMatrixText(text: string | undefined) {
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(0);
    if (!text || text.length < 2) return;
    const t = setInterval(() => setI(x => (x + 1) % text.length), 550);
    return () => clearInterval(t);
  }, [text]);
  return text ? text[i % text.length] : "";
}

/**
 * Hub lying flat, face up (+y). Length 11 along x with the
 * Bluetooth button and USB at +x, width 7 along z. White top cap, yellow body.
 * Ports A C E on the left (−z) from front to back, B D F on the right.
 */
/** What the hub's light matrix shows (set by the 3D view from the simulated hub). */
export const MatrixContext = createContext<{ text: string; pixels: number[] | null; top: number }>({ text: "", pixels: null, top: 0 });
/** Where the i-th light is, row by row from the top left, when this side of the hub is the top (0 the USB end, 1 right, 2 the other end, 3 left). */
export function lightAt(i: number, top: number): [x: number, z: number] {
  const up = 2 - Math.floor(i / 5), right = (i % 5) - 2;
  return [[up, right], [-right, up], [-up, -right], [right, -up]][top] as [number, number];
}

/** The lights that are on, just above the white face at this height. Their brightness is how much of the colour shows. */
export function MatrixLights({ y }: { y: number }) {
  const { text, pixels, top } = useContext(MatrixContext), drawn = pixels ?? picture(text), ch = useMatrixText(drawn ? "" : text);
  const lit = drawn ?? glyph(ch).map(on => (on ? 100 : 0));
  return (
    <group>
      {lit.map((bright, i) => bright > 0 && (
        <mesh key={i} position={[lightAt(i, top)[0], y, lightAt(i, top)[1]]} rotation={[-Q, 0, 0]} material={lightOf(bright)}>
          <planeGeometry args={[0.72, 0.72]} />
        </mesh>
      ))}
    </group>
  );
}
const LIGHTS = new Map<number, THREE.Material>();
/** Orange, deeper than the real warm white so that it reads on the white face, and not washed out by the scene's lamps. Ten steps of brightness, the dim ones still clearly orange. */
function lightOf(bright: number) {
  const step = Math.ceil(bright / 10);
  if (!LIGHTS.has(step)) LIGHTS.set(step, new THREE.MeshBasicMaterial({ color: new THREE.Color("#f6ead8").lerp(new THREE.Color("#ff7a12"), (step / 10) ** 0.75), toneMapped: false }));
  return LIGHTS.get(step)!;
}

export function Hub() {
  const { L, H, W } = HUB_SIZE;
  const top = H / 2;
  const white = useMat(PLASTIC.white);
  const yellow = useMat(PLASTIC.yellow);
  const portMat = useMat("#1d1f21", "matte");
  const insert = useMat("#8d9296", "matte");
  const frame = useMat("#2a2c2e", "matte");
  const btn = useMat("#fbfbfb");
  const ringGlow = useMat("#d9f6ff", "glow");
  const bt = useMat("#3aa0ff", "glow");
  const emboss = useMat("#c9cccd", "matte");
  const logo = useMat("#fafafa");
  const holes: { p: [number, number, number]; r: [number, number, number] }[] = [];
  for (const s of [-1, 1]) {
    for (const x of [-4, 4]) for (const y of [top - 0.5, top - 1.5, top - 2.5]) holes.push({ p: [x, y, s * (W / 2 + 0.004)], r: [s * Q, 0, 0] });
    for (const x of [-2, 2]) holes.push({ p: [x, top - 2.5, s * (W / 2 + 0.004)], r: [s * Q, 0, 0] });
    for (const z of [-2, 2]) for (const y of [top - 0.5, top - 1.5, top - 2.5]) holes.push({ p: [s * (L / 2 + 0.004), y, z], r: [0, 0, -s * Q] });
  }
  return (
    <group>
      {/* yellow body (with the battery as its bottom) */}
      <RoundedBox args={[L, H - 0.9, W]} radius={0.35} smoothness={5} position={[0, -0.45, 0]} material={yellow} castShadow receiveShadow />
      {/* white top cap, 1 stud thick, edges softly rounded */}
      <RoundedBox args={[L + 0.02, 1.1, W + 0.02]} radius={0.3} smoothness={5} position={[0, top - 0.55, 0]} material={white} castShadow receiveShadow />
      {/* embossed badge, top left */}
      <RoundedBox args={[0.9, 0.05, 0.9]} radius={0.02} smoothness={3} position={[4, top + 0.015, -2]} material={logo} />
      {/* light matrix: invisible when off, orange squares when lit */}
      <MatrixLights y={top + 0.004} />
      {/* centre button with its light ring, in a pill-shaped recess with the left/right buttons */}
      {/* pill recess in two halves, either side of the centre button */}
      {[-1, 1].map(s => <RoundedBox key={s} args={[0.9, 0.06, 1.45]} radius={0.02} position={[-4, top - 0.005, s * 1.72]} material={emboss} />)}
      <mesh position={[-4, top + 0.01, 0]} rotation={[-Q, 0, 0]} material={ringGlow}><ringGeometry args={[0.92, 1.02, 48]} /></mesh>
      {/* domed button, profile from the rim up so its faces point outwards */}
      <mesh geometry={useMemo(() => lathe("hubbtn2", [[0.92, 0], [0.86, 0.1], [0.6, 0.15], [0, 0.16]], 48), [])} position={[-4, top + 0.02, 0]} material={btn} castShadow />
      {[-1, 1].map(s => (
        <group key={s} position={[-4, top + 0.025, s * 2.0]}>
          <mesh material={btn}><boxGeometry args={[0.75, 0.05, 0.75]} /></mesh>
          <mesh position={[0, 0.03, 0]} rotation={[-Q, 0, s > 0 ? -Q : Q]} material={emboss}><circleGeometry args={[0.18, 3]} /></mesh>
        </group>
      ))}
      {/* Bluetooth button (top right) */}
      <mesh position={[4, top + 0.02, 2]} material={bt}><cylinderGeometry args={[0.62, 0.62, 0.05, 32]} /></mesh>
      <mesh position={[4, top + 0.05, 2]} material={btn}><cylinderGeometry args={[0.5, 0.5, 0.08, 32]} /></mesh>
      {/* face corner holes */}
      {[[-5, -3], [-5, 3], [5, -3], [5, 3]].map(([x, z], i) => <HoleMark key={i} pos={[x, top + 0.004, z]} rot={[0, 0, 0]} color={PLASTIC.white} />)}
      {/* six ports high on the long sides, just under the white cap */}
      {[-1, 1].map(s => [2, 0, -2].map(x => (
        <group key={`${s}${x}`} position={[x, top - 1.35, s * (W / 2 - 0.14)]} rotation={[s > 0 ? 0 : Math.PI, 0, 0]}>
          <mesh material={frame}><boxGeometry args={[1.55, 0.85, 0.3]} /></mesh>
          <mesh position={[0, 0, 0.01]} material={portMat}><boxGeometry args={[1.42, 0.72, 0.3]} /></mesh>
          {Array.from({ length: 6 }, (_, k) => <mesh key={k} position={[-0.45 + k * 0.18, -0.1, 0.12]} material={insert}><boxGeometry args={[0.08, 0.2, 0.04]} /></mesh>)}
        </group>
      )))}
      {holes.map((h, i) => <HoleMark key={i} pos={h.p} rot={h.r} color={h.p[1] > top - 1.1 ? PLASTIC.white : PLASTIC.yellow} />)}
      {/* micro-USB on the Bluetooth end, near the top */}
      <RoundedBox args={[0.06, 0.4, 1.0]} radius={0.02} position={[L / 2 + 0.01, top - 1.25, 0]} material={portMat} />
    </group>
  );
}

/**
 * Angular motor. Rotor axis +z, housing top face at z = 0, rotor disc standing
 * 0.75 proud. Length 9 along x (front end +1.5, back −7.5): white front,
 * azure back. `body` draws just the housing or just the rotor.
 */
export function Motor({ size, body }: { size: "M" | "L"; body?: string }) {
  const { width } = MOTOR[size];
  const { length, front, height, rotorProud, rotorR, whiteLen } = MOTOR;
  const white = useMat(PLASTIC.white);
  const azure = useMat(PLASTIC.azure);
  const pointer = useMat("#3b3d3f", "decal");
  const markMat = useMat("#cfd2d4", "decal");
  const gap = useMat("#9aa0a3", "matte");
  // outer wall and raised lip, profile from the bottom up so the faces point outwards; the top is a separate disc
  const rotorGeo = useMemo(() => lathe("rotor2", [[rotorR, 0.12], [rotorR, rotorProud - 0.04], [rotorR - 0.04, rotorProud], [rotorR - 0.07, rotorProud], [rotorR - 0.12, rotorProud - 0.05]], 64), [rotorR, rotorProud]);
  const rotorTop = useMemo(() => cached("rotortop", () => new THREE.CircleGeometry(rotorR - 0.115, 64)), [rotorR]);
  const cable = useMat(PLASTIC.white, "matte");
  const hw = Math.floor(width / 2);
  const back = front - length;
  const split = front - whiteLen;
  const housing = (
    <group>
      <RoundedBox args={[length, width, height]} radius={size === "M" ? 0.55 : 0.6} smoothness={5} position={[(front + back) / 2, 0, -height / 2]} material={azure} castShadow receiveShadow />
      <RoundedBox args={[whiteLen, width + 0.01, height + 0.01]} radius={size === "M" ? 0.55 : 0.6} smoothness={5} position={[front - whiteLen / 2 + 0.003, 0, -height / 2]} material={white} castShadow receiveShadow />
      {/* slim collar the rotor turns on, with a dark gap */}
      <mesh position={[0, 0, 0.06]} rotation={[Q, 0, 0]} material={white}><cylinderGeometry args={[rotorR + 0.04, rotorR + 0.08, 0.12, 64]} /></mesh>
      <mesh position={[0, 0, 0.121]} material={gap}><ringGeometry args={[rotorR - 0.01, rotorR + 0.04, 64]} /></mesh>
      {/* zero-position mark on the front end face */}
      <mesh position={[front + 0.003, 0, -0.5]} rotation={[0, Q, 0]} material={markMat}><ringGeometry args={[0.07, 0.12, 20]} /></mesh>
      {/* top face holes (large motor) */}
      {size === "L" && [-4, -6].flatMap(x => [-2, 2].map(y => <HoleMark key={`t${x}${y}`} pos={[x, y, 0.004]} rot={[Q, 0, 0]} color={x > split ? PLASTIC.white : PLASTIC.azure} />))}
      {/* bottom face */}
      {[[0, -hw], [0, hw], [1, 0], [-7, 0]].map(([x, y], i) => <HoleMark key={`b${i}`} pos={[x, y, -height - 0.004]} rot={[-Q, 0, 0]} color={x > split ? PLASTIC.white : PLASTIC.azure} />)}
      <HoleMark pos={[0, 0, -height - 0.004]} rot={[-Q, 0, 0]} color={PLASTIC.white} axle />
      {/* side faces */}
      {[-1, 1].flatMap(s => [[-1, -0.5], [1, -0.5], [-1, -2.5], [1, -2.5], [-7, -0.5], [-7, -2.5]].map(([x, z], i) => (
        <HoleMark key={`s${s}${i}`} pos={[x, s * (width / 2 + 0.004), z]} rot={[s > 0 ? 0 : Math.PI, 0, 0]} color={x > split ? PLASTIC.white : PLASTIC.azure} />
      )))}
      {/* back end holes and the cable */}
      {[-1, 1].map(y => <HoleMark key={`e${y}`} pos={[back - 0.004, y * (size === "L" ? 2 : 1), -1.5]} rot={[0, 0, Q]} color={PLASTIC.azure} rim={size === "L"} />)}
      <mesh position={[back - 0.3, 0, -1.2]} rotation={[0, 0, Q]} material={cable}><boxGeometry args={[0.18, 0.6, 0.9]} /></mesh>
    </group>
  );
  const rotor = (
    <group>
      <mesh geometry={rotorGeo} rotation={[Q, 0, 0]} material={azure} castShadow />
      <mesh geometry={rotorTop} position={[0, 0, rotorProud - 0.05]} material={azure} />
      <HoleMark pos={[0, 0, rotorProud - 0.05]} rot={[Q, 0, 0]} color={PLASTIC.azure} axle />
      {[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y], i) => <HoleMark key={i} pos={[x, y, rotorProud - 0.05]} rot={[Q, 0, 0]} color={PLASTIC.azure} />)}
      {/* printed pointer toward the front, between the centre and the front hole */}
      <mesh position={[0.4, 0, rotorProud - 0.045]} material={pointer}><planeGeometry args={[0.45, 0.12]} /></mesh>
    </group>
  );
  if (body === "housing") return housing;
  if (body === "rotor") return rotor;
  return <group>{housing}{rotor}</group>;
}

/** Distance sensor: eyes look +x. White front shell with a black face, black back block. */
export function DistanceSensor() {
  const { w, h, front, back, block, eyeZ } = SENSOR;
  const white = useMat(PLASTIC.white);
  const black = useMat(PLASTIC.black);
  const mesh = useMat("#1e2326", "matte");
  const dots = useMat("#3a4247", "decal");
  const ring = useMat("#d7dde0", "frosted");
  const facePlate = useMat("#151618");
  const logoMat = useMat("#2a2b2e");
  const led = useMat("#ffffff", "glow");
  const split = back + block;
  return (
    <group>
      <RoundedBox args={[front - split, h, w]} radius={0.35} smoothness={4} position={[(front + split) / 2, 0, 0]} material={white} castShadow receiveShadow />
      <RoundedBox args={[block + 0.004, h, w]} radius={0.35} smoothness={4} position={[back + block / 2, 0, 0]} material={black} castShadow receiveShadow />
      {/* black face plate, recessed into the white shell */}
      <RoundedBox args={[0.12, h - 0.5, w - 0.8]} radius={0.05} position={[front - 0.03, 0, 0]} material={facePlate} />
      <RoundedBox args={[0.04, 0.32, 0.32]} radius={0.01} position={[front + 0.04, 0, 0]} material={logoMat} />
      {[-eyeZ, eyeZ].map(z => (
        <group key={z} position={[front + 0.05, 0, z]} rotation={[0, 0, -Q]}>
          {/* clear light ring standing 1.5 mm proud, dark transducer with a mesh look */}
          <mesh position={[0, 0.09, 0]} material={ring}><cylinderGeometry args={[0.77, 0.77, 0.19, 48]} /></mesh>
          <mesh position={[0, 0.17, 0]} material={mesh}><cylinderGeometry args={[0.55, 0.55, 0.06, 48]} /></mesh>
          {Array.from({ length: 19 }, (_, k) => {
            const ring2 = k === 0 ? 0 : k < 7 ? 0.2 : 0.4, n = k === 0 ? 1 : k < 7 ? 6 : 12, j = k === 0 ? 0 : k < 7 ? k - 1 : k - 7;
            const a = (j / n) * Math.PI * 2;
            return <mesh key={k} position={[Math.cos(a) * ring2, 0.201, Math.sin(a) * ring2]} rotation={[-Q, 0, 0]} material={dots}><circleGeometry args={[0.045, 10]} /></mesh>;
          })}
          {/* LED arcs above and below each eye */}
          {[1, -1].map(a => (
            <mesh key={a} position={[0, 0.19, 0]} rotation={[-Q, 0, 0]} material={led}>
              {/* in this frame "up" is −x, i.e. 180° on the ring */}
              <ringGeometry args={[0.62, 0.7, 24, 1, (a > 0 ? Math.PI : 0) - 0.5, 1.0]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* end holes, stacked; back holes */}
      {[-1, 1].flatMap(s => [-1, 1].map(y => <HoleMark key={`${s}${y}`} pos={[back + block / 2, y, s * (w / 2 + 0.004)]} rot={[s > 0 ? Q : -Q, 0, 0]} color={PLASTIC.black} rim={false} />))}
      {[-3, 3].map(z => <HoleMark key={z} pos={[back - 0.004, 0, z]} rot={[0, 0, Q]} color={PLASTIC.black} />)}
    </group>
  );
}
