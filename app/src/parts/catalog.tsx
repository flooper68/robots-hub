import type { ReactNode } from "react";
import type { PartRef, V3 } from "../projects/types";
import { Axle, AxlePin, Beam, Cable, LBeam } from "./basic";
import { MORE } from "./more";
import { Bread, Brick, Biscuit, Bottle, Card, Carton, Cup, Cat, Finger, Hand, Block, Chest, Crate, Disc, FeltPen, Glass, Numbers, OpenBox, Dart, Mat, Reel, Pallet, Person, StickerCube, Ruler, StopSign, Tape } from "./props";
import { PLASTIC } from "./materials";
import { Gear } from "./gears";
import { SPECS } from "./specs";
import { AXLE_ID, BEAM_ID, GEAR_ID, LBEAM_ID, PALETTE, RealAny, RealFastener, RealMore, RealAxle, RealBeam2, RealLink, RealPulley, RealBeam, RealBush, RealDistanceSensor, RealGear, RealHub, RealLBeam, RealLongPin, RealMotor, RealPin, RealHFrame, RealQuarterRack, RealRack, RealWheel } from "./real";
import { AXLE_COLOR, Belt } from "./basic";
import type { PartSpec } from "../kinematics/assemble";
import { loadPiece } from "./ldraw";

type Args = Record<string, string | number>;
const Q = Math.PI / 2;

interface Entry {
  name: (a: Args) => string;
  render: (a: Args, body?: string) => ReactNode;
  /** How the part lies on the parts mat. */
  tray?: V3;
  /** Sort order in parts lists: electronics first, small bits last. */
  order: number;
}

const colourName: Record<string, string> = {
  [PLASTIC.black]: "black", [PLASTIC.white]: "white", [PLASTIC.lightGrey]: "grey", [PLASTIC.darkGrey]: "dark grey",
  [PLASTIC.yellow]: "yellow", [PLASTIC.azure]: "azure", [PLASTIC.magenta]: "magenta", [PLASTIC.red]: "red", [PLASTIC.blue]: "blue", [PLASTIC.tan]: "tan",
};
const col = (a: Args) => (a.color ? ` (${colourName[a.color as string] ?? "any colour"})` : "");

// Parts use their real CAD geometry (LDraw) where we have it; the hand-built models are the fallback.
export const CATALOG: Record<string, Entry> = {
  hub: { name: () => "Hub", render: () => <RealHub />, order: 0 },
  motorM: { name: () => "Medium motor", render: (_, b) => <RealMotor size="M" body={b} />, tray: [-Q, 0, 0], order: 1 },
  motorL: { name: () => "Large motor", render: (_, b) => <RealMotor size="L" body={b} />, tray: [-Q, 0, 0], order: 2 },
  distance: { name: () => "Distance sensor", render: () => <RealDistanceSensor />, tray: [0, -Q, 0], order: 3 },
  wheel: { name: a => (+a.d >= 80 ? "Wheel 88 mm" : +a.d >= 40 ? "Wheel 56 mm" : "Small wheel"), render: a => <RealWheel d={+a.d} />, tray: [Q, 0, 0], order: 4 },
  beam: {
    name: a => `Beam ${a.n}${col(a)}`, tray: [-Q, 0, 0], order: 10,
    render: a => BEAM_ID[+a.n] ? <RealBeam n={+a.n} color={a.color as string | undefined} /> : <Beam n={+a.n} color={a.color as string | undefined} />,
  },
  lbeam: {
    name: a => `L-beam ${a.a}×${a.b}${col(a)}`, tray: [-Q, 0, 0], order: 12,
    render: a => LBEAM_ID[`${a.a}x${a.b}`] ? <RealLBeam a={+a.a} b={+a.b} color={a.color as string | undefined} /> : <LBeam a={+a.a} b={+a.b} color={a.color as string | undefined} />,
  },
  gear: { name: a => `Gear ${a.teeth} teeth${a.clutch ? " with clutch teeth, turning freely on its axle" : ""}`, render: a => (GEAR_ID[+a.teeth] ? <RealGear teeth={+a.teeth} phase={+(a.phase ?? 0)} clutch={!!a.clutch} /> : <Gear teeth={+a.teeth} />), tray: [Q, 0, 0], order: 15 },
  ball: { name: () => "Ball", render: () => <RealAny id="52629" hex={PLASTIC.white} />, order: 40 },
  beam2: { name: () => "Beam 2 (cross + round hole)", render: a => <RealBeam2 color={a.color as string | undefined} />, tray: [-Q, 0, 0], order: 13 },
  link: { name: () => "Link 6", render: () => <RealLink />, tray: [-Q, 0, 0], order: 14 },
  pulley: { name: () => "Pulley", render: () => <RealPulley />, tray: [Q, 0, 0], order: 17 },
  belt: { name: () => "Rubber belt", render: a => <Belt len={+a.len} r={+(a.r ?? 1.47)} color={(a.color as string) ?? PLASTIC.yellow} crossed={!!a.crossed} />, order: 18 },
  rack: { name: a => `Gear rack ${a.n}`, render: a => <RealRack n={+a.n} />, tray: [0, 0, Q], order: 16 },
  hframe: { name: () => "H-frame 3×5", render: a => <RealHFrame color={a.color as string | undefined} />, order: 12 },
  qrack: { name: () => "Quarter-circle gear rack", render: a => <RealQuarterRack color={a.color as string | undefined} />, order: 16 },
  axle: {
    name: a => `Axle ${a.length}`, tray: [0, Q, 0], order: 20,
    render: a => AXLE_ID[+a.length] ? <RealAxle length={+a.length} color={(a.color as string) ?? AXLE_COLOR[+a.length] ?? PLASTIC.lightGrey} /> : <Axle length={+a.length} />,
  },
  bush: { name: () => "Bush", render: () => <RealBush />, tray: [Q, 0, 0], order: 21 },
  pin: { name: () => "Black pin", render: () => <RealPin />, tray: [0, Q, 0], order: 30 },
  longPin: { name: () => "Long pin (3)", render: () => <RealLongPin />, tray: [0, Q, 0], order: 32 },
  cable: { name: () => "Cable", render: a => <Cable pts={a.pts as string} />, order: 98 },
  axlePin: { name: () => "Blue axle-pin", render: () => <AxlePin />, tray: [0, Q, 0], order: 31 },
  smoothPin: { name: () => "Smooth pin", render: () => <RealFastener part="smoothPin" />, tray: [0, Q, 0], order: 30 },
  smoothLongPin: { name: () => "Smooth long pin (3)", render: () => <RealFastener part="smoothLongPin" />, tray: [0, Q, 0], order: 32 },
  smoothAxlePin: { name: () => "Smooth axle-pin", render: () => <RealFastener part="smoothAxlePin" />, tray: [0, Q, 0], order: 31 },
  axlePin3: { name: () => "Long axle-pin (3)", render: () => <RealFastener part="axlePin3" />, tray: [0, Q, 0], order: 31 },
  halfBush: { name: () => "Half bush", render: () => <RealFastener part="halfBush" />, tray: [Q, 0, 0], order: 21 },
  ...Object.fromEntries(Object.entries(MORE).map(([part, m]): [string, Entry] => [part, { name: a => (a.color && hasColours(part) ? m.name(a) + col(a) : m.name(a)), render: (a, body) => <RealMore part={part} args={a} body={body} />, tray: m.tray, order: m.order }])),
  // a line or a coloured patch on the floor (scenery)
  tape: { name: () => "Tape", render: a => <Tape {...(a as Record<string, number>)} color={a.color as string | undefined} />, order: 99 },
  // a paper ruler on the floor (scenery)
  ruler: { name: () => "Ruler", render: a => <Ruler cm={+a.cm} />, order: 99 },
  // a rolled paper dart and a flat target (scenery), see `throws` in projects/types.ts
  dart: { name: () => "Paper dart", render: a => <Dart l={+a.l} />, order: 99 },
  mat: { name: () => "Landing mat", render: a => <Mat x={+a.x} z={+a.z} />, order: 99 },
  // an open box (scenery) to throw something into
  box: { name: () => "Box", render: a => <OpenBox x={+a.x} y={+a.y} z={+a.z} color={a.color as string | undefined} />, order: 99 },
  // a pen of your own (scenery): it leaves a line, see `pen` in projects/types.ts
  pen: { name: () => "Pen", render: a => <FeltPen length={a.length ? +a.length : undefined} color={a.color as string | undefined} />, order: 99 },
  // a slice of bread (scenery) that browns, see `toast` in projects/types.ts
  toast: { name: () => "Slice of bread", render: a => <Bread x={+a.x} y={+a.y} color={a.color as string | undefined} />, order: 99 },
  // any other part of the set, drawn straight from the LDraw library
  ld: { name: a => String(a.name ?? a.id), render: a => <RealAny id={String(a.id)} hex={(a.hex as string) || undefined} />, order: 60 },
  pallet: { name: () => "Pallet", render: () => <Pallet />, order: 99 },
  crate: { name: () => "Crate", render: () => <Crate />, order: 99 },
  // scenery for the dynamic models: a ramp, a bin wall, a table edge (not a set part)
  glass: { name: () => "Glass", render: a => <Glass x={+a.x} y={+a.y} />, order: 99 },
  block: { name: a => (a.sides ? "Cube" : "Block"), render: a => (a.sides ? <StickerCube x={+a.x} sides={String(a.sides).split(",")} /> : a.shape === "card" ? <Card x={+a.x} y={+a.y} z={+a.z} color={a.color as string | undefined} sign={a.sign as string | undefined} /> : a.shape === "cat" ? <Cat x={+a.x} y={+a.y} z={+a.z} color={a.color as string | undefined} /> : a.shape === "hand" ? <Hand x={+a.x} y={+a.y} z={+a.z} color={a.color as string | undefined} /> : a.shape === "bottle" ? <Bottle x={+a.x} y={+a.y} color={a.color as string | undefined} /> : a.shape === "cup" ? <Cup x={+a.x} y={+a.y} color={a.color as string | undefined} /> : a.shape === "carton" ? <Carton x={+a.x} y={+a.y} z={+a.z} color={a.color as string | undefined} /> : a.shape === "biscuit" ? <Biscuit x={+a.x} y={+a.y} /> : a.shape === "person" ? <Person x={+a.x} y={+a.y} color={a.color as string | undefined} /> : a.shape === "stop" ? <StopSign y={+a.y} z={+a.z} color={a.color as string | undefined} no={+(a.no ?? 1)} /> : a.shape === "numbers" ? <Numbers r={+a.x / 2} hole={+(a.hole ?? 1.6)} n={+(a.n ?? 10)} /> : a.shape === "reel" ? <Reel r={+a.x / 2} w={+a.z} pictures={String(a.pictures).split(",")} /> : a.shape === "brick" ? <Brick x={+a.x} y={+a.y} z={+a.z} color={a.color as string | undefined} empty={!!a.empty} /> : a.shape === "disc" ? <Disc r={+a.x / 2} h={+a.z} color={a.color as string | undefined} /> : a.shape === "chest" ? <Chest x={+a.x} y={+a.y} z={+a.z} color={a.color as string | undefined} /> : a.shape === "finger" ? <Finger x={+a.x} y={+a.y} z={+a.z} color={a.color as string | undefined} nail={!!a.nail} /> : <Block x={+a.x} y={+a.y} z={+a.z} color={a.color as string | undefined} />), order: 99 },
};

/** Extra parts that come in more than one colour. */
const hasColours = (part: string) => part === "tbeam" || part === "block3";

/** The LDraw files that draw a part, and its LDraw colour (when it comes in several). */
const CODE_OF = Object.fromEntries(Object.entries(PALETTE).map(([code, hex]) => [hex, +code]));
export function partLdraw(p: PartRef): { ids: string[]; code?: number } {
  const a = p.args ?? {};
  const code = a.color ? CODE_OF[a.color as string] : undefined;
  switch (p.part) {
    case "hub": return { ids: ["45601c01"] };
    case "motorM": return { ids: ["54696p01"] };
    case "motorL": return { ids: ["54675"] };
    case "distance": return { ids: ["37316"] };
    case "wheel": return { ids: +a.d >= 80 ? ["49295p01"] : +a.d >= 40 ? ["39367p01", "39367"] : ["56903", "61254"] };
    case "beam": return { ids: [BEAM_ID[+a.n]], code: code ?? 0 };
    case "lbeam": return { ids: [LBEAM_ID[`${a.a}x${a.b}`]], code };
    case "axle": return { ids: [AXLE_ID[+a.length]] };
    case "gear": return { ids: [a.clutch ? "35185" : GEAR_ID[+a.teeth]?.[0] ?? ""] };
    case "ball": return { ids: ["52629"] };
    case "beam2": return { ids: ["60483"], code };
    case "link": return { ids: ["2739a"] };
    case "pulley": return { ids: ["4185b"] };
    case "belt": return { ids: ["85546"] };
    case "rack": return { ids: [+(a.n ?? 13) === 7 ? "87761" : "64781"] };
    case "smoothPin": return { ids: ["3673"] };
    case "smoothLongPin": return { ids: ["39888"] };
    case "smoothAxlePin": return { ids: ["3749"] };
    case "axlePin3": return { ids: ["18651"] };
    case "axlePin": return { ids: ["43093"] };
    case "halfBush": return { ids: ["32123b"] };
    case "qrack": return { ids: ["24121"] };
    case "hframe": return { ids: ["14720"] };
    case "pin": return { ids: ["61332", "2780"] };
    case "longPin": return { ids: ["6558"] };
    case "bush": return { ids: ["3713"] };
    case "ld": return { ids: [String(a.id)], code: a.code !== undefined ? +a.code : undefined };
    default: {
      const m = Object.hasOwn(MORE, p.part) ? MORE[p.part] : undefined;
      return { ids: m ? [m.id(a)] : [], code };
    }
  }
}

/** Resolves once a part's shape is loaded (most are loaded up front, see preloadRealParts). */
export function partReady(p: PartRef): Promise<unknown> {
  const { ids } = partLdraw(p);
  return p.part === "ld" || Object.hasOwn(MORE, p.part) ? loadPiece(ids[0]).catch(() => undefined) : Promise.resolve();
}

/** Draw a part, or just one of its sub-bodies (a motor's housing or rotor). */
export function PartView({ part, args, body }: PartRef & { body?: string }) {
  const e = CATALOG[part];
  if (!e) return null;
  return <>{e.render(args ?? {}, body)}</>;
}

/** How a placed part connects to others (undefined: decoration that rides on the chassis). */
export const specOf = (p: PartRef): PartSpec | undefined => SPECS[p.part]?.(p.args ?? {});
export const partName = (p: PartRef) => CATALOG[p.part]?.name(p.args ?? {}) ?? p.part;
export const trayRotation = (p: PartRef): V3 => CATALOG[p.part]?.tray ?? [0, 0, 0];
export const catalogOrder = (p: PartRef) => (CATALOG[p.part]?.order ?? 50) * 1000 + (+(p.args?.n ?? 0) ? 100 - +(p.args!.n) : 0);

/** One of each part for the gallery, posed and framed. */
export const CATALOG_SAMPLES: (PartRef & { view?: { pos: V3; target: V3 }; offset?: V3; rot?: V3 })[] = [
  { part: "hub", offset: [0, 2, 0], view: { pos: [11, 12, 12], target: [0, 1.5, 0] } },
  { part: "motorM", offset: [3, 1.5, 0], rot: [-Q, 0, 0], view: { pos: [8, 8, 10], target: [0, 1.5, 0] } },
  { part: "motorL", offset: [3, 2.5, 0], rot: [-Q, 0, 0], view: { pos: [9, 9, 11], target: [0, 2, 0] } },
  { part: "distance", offset: [1, 1.45, 0], view: { pos: [9, 5, 6], target: [0, 1.45, 0] } },
  { part: "wheel", args: { d: 56, w: 14 }, offset: [0, 3.5, 0], view: { pos: [5, 5, 8], target: [0, 3.5, 0] } },
  { part: "wheel", args: { d: 24, w: 7 }, offset: [0, 1.5, 0], view: { pos: [2.5, 2.5, 4], target: [0, 1.5, 0] } },
  { part: "beam", args: { n: 15, color: PLASTIC.black }, offset: [-7, 0.5, 0], view: { pos: [3, 7, 12], target: [0, 0.5, 0] } },
  { part: "beam", args: { n: 5, color: PLASTIC.black }, offset: [-2, 0.5, 0], view: { pos: [2, 3, 5], target: [0, 0.5, 0] } },
  { part: "lbeam", args: { a: 3, b: 5, color: PLASTIC.azure }, offset: [-1, 0.5, 0], view: { pos: [3, 5, 9], target: [0, 2, 0] } },
  { part: "lbeam", args: { a: 2, b: 4, color: PLASTIC.yellow }, offset: [-1, 0.5, 0], view: { pos: [3, 5, 8], target: [0, 1.5, 0] } },
  { part: "gear", args: { teeth: 12 }, offset: [0, 0.9, 0], view: { pos: [1.5, 2.5, 3], target: [0, 0.9, 0] } },
  { part: "gear", args: { teeth: 20 }, offset: [0, 1.4, 0], view: { pos: [2, 3, 3.5], target: [0, 1.3, 0] } },
  { part: "rack", args: { n: 13 }, offset: [0, 0.5, 0], rot: [0, 0, -Q], view: { pos: [3, 6, 10], target: [0, 0.5, 0] } },
  { part: "axle", args: { length: 7 }, offset: [0, 0.5, 0], view: { pos: [4, 3, 6], target: [0, 0.5, 0] } },
  { part: "axle", args: { length: 4 }, offset: [0, 0.5, 0], view: { pos: [3, 2.5, 4], target: [0, 0.5, 0] } },
  { part: "bush", offset: [0, 0.5, 0], view: { pos: [1.2, 1.2, 1.6], target: [0, 0.5, 0] } },
  { part: "pin", offset: [0, 0.5, 0], view: { pos: [1.6, 1.4, 2.2], target: [0, 0.5, 0] } },
];
