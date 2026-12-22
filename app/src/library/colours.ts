import { PLASTIC } from "../parts/materials";
import type { Placement } from "../projects/types";
import { hasColour, shapeKey } from "../plans/parts";
import kit from "./kit.json";

const HEX: Record<number, string> = { 0: PLASTIC.black, 1: PLASTIC.blue, 4: PLASTIC.red, 14: PLASTIC.yellow, 15: PLASTIC.white, 19: PLASTIC.tan, 26: PLASTIC.magenta, 71: PLASTIC.lightGrey, 72: PLASTIC.darkGrey, 322: PLASTIC.azure };
const SETS = new Map<string, { hex: string; n: number }[]>();
for (const k of (kit as { items: { ldraw: string; code: number; qty: { core: number; expansion: number } }[] }).items) if (HEX[k.code]) SETS.set(k.ldraw, [...(SETS.get(k.ldraw) ?? []), { hex: HEX[k.code], n: k.qty.core + k.qty.expansion }]);

/** The colours the two sets have a part in, and how many of each. */
export const coloursInSets = (p: { part: string; args?: Placement["args"] }) => SETS.get(shapeKey(p as Placement)) ?? [];

/**
 * Gives every beam a colour the sets really have it in, so that the step list names parts you can find: most
 * lengths come in one colour only. The colour that was asked for stays when there are enough of it.
 */
export function realColours(P: Placement[]) {
  const left = new Map<string, Map<string, number>>();
  for (const p of P) {
    if (p.prop || !hasColour(p.part)) continue;
    const key = shapeKey(p), have = coloursInSets(p);
    if (!have.length) continue;
    const rest = left.get(key) ?? left.set(key, new Map(have.map(h => [h.hex, h.n]))).get(key)!, want = String(p.args?.color ?? "").toLowerCase();
    const hex = (rest.get(want) ?? 0) > 0 ? want : [...rest].sort((a, b) => b[1] - a[1])[0][0];
    rest.set(hex, rest.get(hex)! - 1);
    if (p.args?.color !== hex) p.args = { ...p.args, color: hex };
  }
}
