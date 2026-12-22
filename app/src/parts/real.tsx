import { useContext } from "react";
import * as THREE from "three";
import { glyph } from "./font5x5";
import { MatrixContext } from "./electronics";
import { ldrawBasis, LDrawPart, preloadParts } from "./ldraw";
import { PLASTIC, useMat } from "./materials";
import { MORE } from "./more";
import { HUB_SIZE, MOTOR } from "./specs";

/**
 * Parts drawn from their real CAD geometry (LDraw library), placed in the same
 * frames as their connectors in specs.ts. Each `align` maps LDraw axes into
 * that frame: where LDraw x, up and toward-viewer point, plus an offset.
 */
type V = [number, number, number];
const X: V = [1, 0, 0], Y: V = [0, 1, 0], Z: V = [0, 0, 1];
const nX: V = [-1, 0, 0], nY: V = [0, -1, 0];

/** LDraw colour codes we restyle with our palette. */
export const PALETTE: Record<string, string> = { "322": PLASTIC.azure, "14": PLASTIC.yellow, "15": PLASTIC.white, "0": PLASTIC.black, "71": PLASTIC.lightGrey, "72": PLASTIC.darkGrey, "19": PLASTIC.tan, "4": PLASTIC.red, "1": PLASTIC.blue };

// liftarm: LDraw length along z (centred), holes along y, width x → ours: length +x from hole 0, holes z, width y
export const BEAM_ID: Record<number, string> = { 1: "18654", 3: "32523", 5: "32316", 7: "32524", 9: "40490", 11: "32525", 13: "41239", 15: "32278" };
export function RealBeam({ n, color }: { n: number; color?: string }) {
  return <LDrawPart id={BEAM_ID[n]} color={color ?? PLASTIC.black} colors={PALETTE} align={ldrawBasis(Y, Z, X, [(n - 1) / 2, 0, 0])} />;
}

// L-beams: LDraw origin is the far end of the long leg (along +z), the corner is at z = (b−1)·20
// with the short leg along +x; holes along y → ours: corner at the origin, short leg +x, long leg +y
export const LBEAM_ID: Record<string, string> = { "3x5": "32526", "2x4": "32140" };
export function RealLBeam({ a, b, color }: { a: number; b: number; color?: string }) {
  return <LDrawPart id={LBEAM_ID[`${a}x${b}`]} color={color ?? PLASTIC.azure} colors={PALETTE} align={ldrawBasis(X, [0, 0, -1], Y, [0, b - 1, 0])} />;
}

// pins and axles: LDraw along x → ours along z
const ALONG_Z = ldrawBasis(Z, X, Y);
export const AXLE_ID: Record<number, string> = { 2: "32062", 3: "4519", 4: "3705", 5: "32073", 6: "3706", 7: "44294", 8: "3707", 9: "60485", 11: "23948", 12: "3708" };
export function RealAxle({ length, color }: { length: number; color: string }) {
  return <LDrawPart id={AXLE_ID[length]} color={color} colors={PALETTE} align={ALONG_Z} />;
}
export function RealPin() { return <LDrawPart id="61332" color={PLASTIC.black} colors={PALETTE} align={ALONG_Z} finish="matte" />; }
export function RealLongPin() { return <LDrawPart id="6558" color={PLASTIC.blue} colors={PALETTE} align={ALONG_Z} finish="matte" />; }

// round things already turn about LDraw z → ours z
const SAME = ldrawBasis(X, Y, Z);
export function RealBush() { return <LDrawPart id="3713" color={PLASTIC.lightGrey} colors={PALETTE} align={SAME} />; }
/** Double-bevel gears in the set, and their colours. */
export const GEAR_ID: Record<number, [string, string]> = { 12: ["32270", PLASTIC.black], 20: ["18575", PLASTIC.tan], 28: ["46372", PLASTIC.lightGrey], 36: ["32498", PLASTIC.black] };
/** `phase` turns the gear on its axle (radians) so its teeth meet its partner's gaps. */
export function RealGear({ teeth, phase = 0, clutch = false }: { teeth: number; phase?: number; clutch?: boolean }) {
  const [id, color] = clutch ? ["35185", PLASTIC.blue] : GEAR_ID[teeth] ?? GEAR_ID[12];
  return <group rotation={[0, 0, phase]}><LDrawPart id={id} color={color} colors={PALETTE} align={SAME} /></group>;
}

// short things whose holes run along LDraw z: hole 0 at the origin → ours along +x, holes axis z
const ALONG_X = ldrawBasis(nY, Z, nX);
export function RealBeam2({ color }: { color?: string }) { return <LDrawPart id="60483" color={color ?? PLASTIC.azure} colors={PALETTE} align={ALONG_X} />; }
export function RealLink() { return <LDrawPart id="2739a" color={PLASTIC.black} colors={PALETTE} align={ALONG_X} />; }
export function RealPulley() { return <LDrawPart id="4185b" color={PLASTIC.black} colors={PALETTE} align={SAME} />; }
export function RealWheel({ d }: { d: number }) {
  if (d >= 80) return <LDrawPart id="49295p01" color={PLASTIC.black} colors={PALETTE} align={SAME} />;
  if (d >= 40) return <LDrawPart id="39367p01" color={PLASTIC.black} colors={PALETTE} align={SAME} />;
  return (
    <group>
      <LDrawPart id="56903" color={PLASTIC.white} colors={PALETTE} align={SAME} />
      <LDrawPart id="61254" color={PLASTIC.black} colors={PALETTE} align={SAME} finish="rubber" />
    </group>
  );
}

/** The pins that turn freely, and the axle-pins. */
const SMOOTH: Record<string, [string, string]> = { smoothPin: ["3673", PLASTIC.lightGrey], smoothLongPin: ["39888", PLASTIC.tan], smoothAxlePin: ["3749", PLASTIC.tan], axlePin3: ["18651", PLASTIC.black] };
export function RealFastener({ part }: { part: string }) {
  if (part === "halfBush") return <LDrawPart id="32123b" color={PLASTIC.yellow} colors={PALETTE} align={SAME} />;
  // LDraw draws the axle-pins with the axle end at −x, except the long one
  return <LDrawPart id={SMOOTH[part][0]} color={SMOOTH[part][1]} colors={PALETTE} align={ALONG_Z} finish="matte" />;
}
/** A part from parts/more.ts; a turntable is two files, one for each half. */
export function RealMore({ part, args, body }: { part: string; args: Record<string, string | number>; body?: string }) {
  const m = MORE[part], align = ldrawBasis(...m.basis(args)), color = (args.color as string | undefined) ?? (typeof m.color === "function" ? m.color(args) : m.color);
  const piece = (id: string, c = color) => <LDrawPart id={id} color={c} colors={PALETTE} align={align} />;
  if (part !== "turntable") return piece(m.id(args));
  const base = +args.teeth === 60 ? "18939" : "99009";
  return <group>{body !== "top" && piece(base, color ?? PLASTIC.lightGrey)}{body !== "base" && piece(m.id(args), color ?? PLASTIC.black)}</group>;
}

/** Any part from the library, as LDraw draws it (the parts library shows the whole set this way). */
export function RealAny({ id, hex }: { id: string; hex?: string }) {
  return <LDrawPart id={id} color={hex} colors={PALETTE} align={SAME} />;
}

// rack: LDraw runs along x with teeth up → ours runs along y, teeth toward −x
/**
 * Quarter-circle gear rack (24121): a quarter of a 140-tooth ring gear, teeth on the inside,
 * radius 10 to its holes. Ours: lying in the xy plane, holes along z, the ring's centre at the
 * origin, the arc from (0, 10) round to (−10, 0); the axle holes at both ends and the middle.
 */
export const QRACK = ldrawBasis(X, [0, 0, -1], [0, -1, 0]);
/**
 * H-frame 3×5 (14720), standing in the frame's plane: face holes (along z) in two rows of 3 at
 * y = ±2, x = −1…1, and three holes along x through its middle bar at x = 0, y = −1…1, so an axle
 * can run at right angles to everything else.
 */
export function RealHFrame({ color }: { color?: string }) { return <LDrawPart id="14720" color={color ?? PLASTIC.lightGrey} colors={PALETTE} align={QRACK} />; }
export function RealQuarterRack({ color }: { color?: string }) { return <LDrawPart id="24121" color={color ?? PLASTIC.black} colors={PALETTE} align={QRACK} />; }

export function RealRack({ n = 13 }: { n?: number }) {
  return <LDrawPart id={n === 7 ? "87761" : "64781"} color={PLASTIC.black} colors={PALETTE} align={ldrawBasis(Y, nX, Z)} />;
}

// hub: LDraw width x, length z (Bluetooth end at +z), bottom at y 0 → ours length x (Bluetooth +x), width z, centred
export function RealHub() {
  const { H } = HUB_SIZE;
  return (
    <group>
      <LDrawPart id="45601c01" color={PLASTIC.white} colors={PALETTE} align={ldrawBasis(Z, Y, nX, [0, -H / 2, 0])} />
      <HubMatrix />
    </group>
  );
}

/** The light matrix glows through the white face when the program writes to it. */
function HubMatrix() {
  const text = useContext(MatrixContext);
  const pixel = useMat("#ffd27a", "glow");
  const top = HUB_SIZE.H / 2;
  // first character only when static; scrolling handled by the hub view in electronics
  const lit = glyph(text ? text[0] : "");
  if (!text) return null;
  return (
    <group>
      {lit.map((on, i) => on && (
        <mesh key={i} position={[2 - Math.floor(i / 5), top + 0.01, -2 + (i % 5)]} rotation={[-Math.PI / 2, 0, 0]} material={pixel}>
          <planeGeometry args={[0.7, 0.7]} />
        </mesh>
      ))}
    </group>
  );
}

// motors: LDraw rotor up (−y), length along +z toward the back, width x, housing centred on y
// → ours rotor axis +z with the housing top at z = 0, front end +x, width y
const MOTOR_ALIGN = ldrawBasis(Y, Z, X, [0, 0, -MOTOR.height / 2]);
/** Rotor = everything above the housing top within the rotor's radius (LDraw coordinates). */
const isRotor = (c: THREE.Vector3) => c.y < -MOTOR.height / 2 * 20 - 0.5 && Math.hypot(c.x, c.z) < 31; // rotor Ø23.2 mm = 58 LDU
const ROTOR = { name: "rotor", keep: isRotor };
const HOUSING = { name: "housing", keep: (c: THREE.Vector3) => !isRotor(c) };
export function RealMotor({ size, body }: { size: "M" | "L"; body?: string }) {
  const id = size === "M" ? "54696p01" : "54675";
  if (body === "rotor") return <LDrawPart id={id} select={ROTOR} color={PLASTIC.white} colors={PALETTE} align={MOTOR_ALIGN} />;
  if (body === "housing") return <LDrawPart id={id} select={HOUSING} color={PLASTIC.white} colors={PALETTE} align={MOTOR_ALIGN} />;
  return <LDrawPart id={id} color={PLASTIC.white} colors={PALETTE} align={MOTOR_ALIGN} />;
}

// distance sensor: LDraw width x, eyes toward −z, back block at +z → ours eyes +x, width z
export function RealDistanceSensor() {
  return <LDrawPart id="37316" color={PLASTIC.white} colors={PALETTE} align={ldrawBasis([0, 0, -1], Y, X, [-2.65, 0, 0])} />;
}

/** Every real part this app uses, for loading up front. */
export function preloadRealParts(onProgress?: (done: number, total: number) => void) {
  const ids = ["45601c01", "37316", "39367p01", "49295p01", "24121", "14720", "35185", "52629", "56903", "61254", "61332", "6558", "3713", "32270", "18575", "46372", "32498", "64781", "60483", "4185b", "39790", "64179", "60484",
    ...Object.values(BEAM_ID), ...Object.values(LBEAM_ID), ...Object.values(AXLE_ID)];
  return preloadParts([
    ...ids.map(id => ({ id })),
    ...["54696p01", "54675"].flatMap(id => [{ id }, { id, select: ROTOR }, { id, select: HOUSING }]),
  ], onProgress);
}
