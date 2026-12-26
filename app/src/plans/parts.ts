import { KIT } from "../library/kit";
import { partInfo, PART_CATS, type PartCat } from "../library/parts";
import { partLdraw, partName } from "../parts/catalog";
import { PLASTIC } from "../parts/materials";
import { MORE } from "../parts/more";
import { AXLE_ID, BEAM_ID, GEAR_ID, LBEAM_ID } from "../parts/real";
import { cableLength } from "../projects/route";
import type { PartRef, V3 } from "../projects/types";

type Args = Record<string, string | number>;

/** Parts that plug into the hub, and the hub. */
export const DEVICES = new Set(["hub", "motorM", "motorL", "distance", "colour", "force"]);
export const needsPort = (part: string) => DEVICES.has(part) && part !== "hub";
export const PORTS = ["A", "B", "C", "D", "E", "F"];
/** Small parts you add several of in a row. */
export const SMALL = new Set(["pin", "longPin", "axlePin", "bush", "smoothPin", "smoothLongPin", "smoothAxlePin", "axlePin3", "halfBush"]);

export const nameOf = (p: PartRef) => partName(p);
/** "2 × black pin", "beam 15 (black)" … each different part once. */
export function countNames(parts: PartRef[]): string[] {
  const n = new Map<string, number>();
  for (const p of parts) n.set(nameOf(p), (n.get(nameOf(p)) ?? 0) + 1);
  return [...n].map(([name, k]) => (k > 1 ? `${k} × ${name}` : name));
}

// --- what the editor offers ----------------------------------------------------------
const beam = (n: number, color: string): PartRef => ({ part: "beam", args: { n, color } });
const axle = (length: number): PartRef => ({ part: "axle", args: { length } });
const gear = (teeth: number): PartRef => ({ part: "gear", args: { teeth } });
/** Every part whose connectors the app knows, in the set's own colours. */
export const PALETTE_PARTS: PartRef[] = [
  { part: "hub" }, { part: "motorM" }, { part: "motorL" }, { part: "distance" },
  beam(3, PLASTIC.yellow), beam(5, PLASTIC.magenta), beam(7, PLASTIC.azure), beam(9, PLASTIC.black), beam(11, PLASTIC.magenta), beam(13, PLASTIC.azure), beam(15, PLASTIC.black),
  { part: "lbeam", args: { a: 2, b: 4, color: PLASTIC.yellow } }, { part: "lbeam", args: { a: 3, b: 5, color: PLASTIC.azure } }, { part: "beam2", args: { color: PLASTIC.azure } }, { part: "link" }, { part: "hframe", args: { color: PLASTIC.lightGrey } },
  { part: "pin" }, { part: "longPin" }, { part: "axlePin" }, { part: "bush" }, { part: "smoothPin" }, { part: "smoothLongPin" }, { part: "smoothAxlePin" }, { part: "axlePin3" }, { part: "halfBush" },
  ...[2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 32].map(axle),
  gear(12), gear(20), gear(28), gear(36), { part: "rack", args: { n: 13 } }, { part: "rack", args: { n: 7 } }, { part: "qrack", args: { color: PLASTIC.black } },
  { part: "wheel", args: { d: 24, w: 7 } }, { part: "wheel", args: { d: 56, w: 14 } }, { part: "wheel", args: { d: 88, w: 14 } }, { part: "pulley" },
  ...Object.entries(MORE).flatMap(([part, m]) => m.sizes.map(s => (Object.keys(s.args).length ? { part, args: s.args } : { part }))),
];
export const paletteCat = (p: PartRef): PartCat => (p.part === "beam2" || p.part === "link" ? "Beams" : p.part === "hframe" ? "Frames" : p.part === "qrack" ? "Gears" : p.part === "pulley" ? "Wheels" : partInfo(p).cat);
export const paletteCats = PART_CATS.filter(c => PALETTE_PARTS.some(p => paletteCat(p) === c));

export const COLOURS: [string, string][] = [["black", PLASTIC.black], ["white", PLASTIC.white], ["grey", PLASTIC.lightGrey], ["dark grey", PLASTIC.darkGrey], ["yellow", PLASTIC.yellow], ["azure", PLASTIC.azure], ["blue", PLASTIC.blue], ["magenta", PLASTIC.magenta], ["red", PLASTIC.red]];
export const hasColour = (part: string) => ["beam", "lbeam", "beam2", "hframe", "qrack", "tbeam", "block3"].includes(part);

/** The sizes a part can be changed to, as [label, args]. */
export function sizesOf(p: PartRef): [string, Args][] {
  switch (p.part) {
    case "beam": return Object.keys(BEAM_ID).map(n => [`${n} holes`, { n: +n }]);
    case "lbeam": return Object.keys(LBEAM_ID).map(k => { const [a, b] = k.split("x"); return [`${a} × ${b} holes`, { a: +a, b: +b }]; });
    case "axle": return Object.keys(AXLE_ID).map(n => [`${n} long`, { length: +n }]);
    case "gear": return Object.keys(GEAR_ID).map(n => [`${n} teeth`, { teeth: +n }]);
    case "wheel": return [["24 mm", { d: 24, w: 7 }], ["56 mm", { d: 56, w: 14 }], ["88 mm", { d: 88, w: 14 }]];
    case "rack": return [["13 long", { n: 13 }], ["7 long", { n: 7 }]];
    default: { const s = Object.hasOwn(MORE, p.part) ? MORE[p.part].sizes : []; return s.length > 1 ? s.map(x => [x.label, x.args]) : []; }
  }
}

/** How many of a part's shape the two sets hold together, in any colour; null when it isn't listed. */
export function inSets(p: PartRef): number | null {
  const id = partLdraw(p).ids[0];
  const items = KIT.filter(k => k.ldraw === id);
  return items.length ? items.reduce((n, k) => n + k.qty.core + k.qty.expansion, 0) : null;
}
export const shapeKey = (p: PartRef) => partLdraw(p).ids[0] ?? p.part;

// --- reading a part from a file --------------------------------------------------------
const HEX = /^#[0-9a-f]{6}$/i;
type Rule = (v: unknown) => string | number | undefined;
const oneOf = (list: (string | number)[]): Rule => v => (list.includes(v as string) ? (v as string | number) : undefined);
const num = (min: number, max: number): Rule => v => (typeof v === "number" && v >= min && v <= max ? v : undefined);
const hex: Rule = v => (typeof v === "string" && HEX.test(v) ? v : undefined);
const text: Rule = v => (typeof v === "string" && v.length <= 80 ? v : undefined);
const cablePts: Rule = v => {
  if (typeof v !== "string" || v.length > 4000) return undefined;
  try {
    const p = JSON.parse(v) as unknown;
    return Array.isArray(p) && p.length >= 2 && p.length <= 60 && p.every(q => Array.isArray(q) && q.length === 3 && q.every(n => typeof n === "number" && Math.abs(n) <= 400)) && cableLength(p as V3[]) > 0.1 ? v : undefined;
  } catch { return undefined; }
};
/** Between which two places along the cable, as shares of its length, it winds round. */
const cableGives: Rule = v => {
  if (typeof v !== "string" || v.length > 80) return undefined;
  try {
    const p = JSON.parse(v) as unknown;
    return Array.isArray(p) && p.length === 2 && p.every(n => typeof n === "number" && n >= 0 && n <= 1) && p[0] < p[1] ? v : undefined;
  } catch { return undefined; }
};
const nums = (o: object) => Object.keys(o).map(Number);
const colour = { "color?": hex };
/** The arguments each part takes; "name?" may be left out. */
const RULES: Record<string, Record<string, Rule>> = {
  hub: {}, motorM: { "port?": oneOf(PORTS) }, motorL: { "port?": oneOf(PORTS) }, distance: { "port?": oneOf(PORTS) },
  beam: { n: oneOf([...nums(BEAM_ID), 4]) /* some of the library's arms are 4 holes long; checkPlan says no set has one */, "density?": num(0.1, 20), ...colour }, lbeam: { a: oneOf([2, 3]), b: oneOf([4, 5]), ...colour }, beam2: colour, link: {}, hframe: colour,
  colour: { "port?": oneOf(PORTS) }, force: { "port?": oneOf(PORTS) },
  pin: {}, longPin: {}, smoothPin: {}, smoothLongPin: {}, smoothAxlePin: {}, axlePin3: {}, halfBush: {}, axlePin: {}, bush: {}, axle: { length: oneOf(nums(AXLE_ID)), "rail?": oneOf([0, 1]), ...colour },
  gear: { teeth: oneOf(nums(GEAR_ID)), "clutch?": oneOf([0, 1]), "ratchet?": oneOf([0, 1]) }, rack: { n: oneOf([13, 7]) }, qrack: colour,
  wheel: { d: oneOf([24, 56, 88]), w: num(1, 40) }, pulley: {}, belt: { len: num(1, 60), "r?": num(0.2, 5), "crossed?": oneOf([0, 1]), ...colour },
  ball: {}, cable: { pts: cablePts, "gives?": cableGives, "to?": oneOf(["A", "B", "C", "D", "E", "F"]) },
  ld: { id: v => (KIT.some(k => k.ldraw && k.ldraw === v) ? (v as string) : undefined), "hex?": hex, "code?": num(0, 100000), "name?": text, "cat?": oneOf(PART_CATS) },
};

for (const [part, m] of Object.entries(MORE)) if (!RULES[part]) RULES[part] = { ...Object.fromEntries(Object.keys(m.sizes[0].args).map(k => [k, oneOf(m.sizes.map(s => s.args[k]))])), ...colour };

/** A part read from outside: only known parts with sensible arguments get in. Returns what is wrong instead, as text. */
export function readPart(part: unknown, args: unknown): PartRef | string {
  if (typeof part !== "string" || !Object.hasOwn(RULES, part)) return `“${String(part).slice(0, 40)}” isn't a part this version knows`;
  const from = (args && typeof args === "object" && !Array.isArray(args) ? args : {}) as Record<string, unknown>;
  const out: Args = {};
  for (const [k, rule] of Object.entries(RULES[part])) {
    const name = k.replace("?", ""), given = Object.hasOwn(from, name) ? from[name] : undefined;
    if (given === undefined && k.endsWith("?")) continue;
    const ok = rule(given);
    if (ok === undefined) return `“${part}” has a ${name} that doesn't exist (${String(given).slice(0, 30)})`;
    out[name] = ok;
  }
  if (part === "lbeam" && !LBEAM_ID[`${out.a}x${out.b}`]) return `there is no ${out.a} × ${out.b} L-beam`;
  if (part === "frame" && !MORE.frame.sizes.some(s => s.args.l === out.l && s.args.w === out.w)) return `there is no ${out.w} × ${out.l} frame`;
  return Object.keys(out).length ? { part, args: out } : { part };
}
