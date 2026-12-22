import { isPlanId } from "../../plans/plan";
import type { Mechanism } from "../mech/kit";
import { ownMechanism } from "../own";
import { MECHANISMS } from "./all";

/**
 * The mechanism library: small building blocks of motion. Each one is a working model from the sets'
 * parts, moved by the same physics as the robots, with short programs and live readouts. One file per
 * mechanism in this folder; all.ts lists them in the order of the course (bun scripts/index-models.ts).
 */
export { CATS, CAT_COLOR } from "../mech/kit";
export type { Cat, Mechanism, MechProgram, PieceDef, Readout } from "../mech/kit";
export { MECHANISMS };
/** One from the library, or one of your own. */
export const mechanismById = (id: string): Mechanism | undefined => (isPlanId(id) ? ownMechanism(id) : MECHANISMS.find(m => m.id === id));
