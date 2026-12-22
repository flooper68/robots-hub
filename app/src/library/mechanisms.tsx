import { GEARS } from "./mech/gears";
import { LIFT } from "./mech/lift";
import { LINKAGES } from "./mech/linkages";
import { MOVING } from "./mech/moving";
import { TURNING } from "./mech/turning";
import { TOOLS } from "./mech/tools";
import { DYNAMIC } from "./mech/dynamic";
import type { Mechanism } from "./mech/kit";
import { isPlanId } from "../plans/plan";
import { ownMechanism } from "./own";

/**
 * The mechanism library: small building blocks of motion. Each one is a working
 * model from the set's parts (src/library/models.ts), moved by the same physics
 * as the robots, with short programs and live readouts. One definition per
 * mechanism lives in src/library/mech/<category>.ts.
 */
export { CATS, CAT_COLOR } from "./mech/kit";
export type { Cat, Mechanism, MechProgram, PieceDef, Readout } from "./mech/kit";

export const MECHANISMS: Mechanism[] = [...GEARS, ...LIFT, ...LINKAGES, ...MOVING, ...TURNING, ...TOOLS, ...DYNAMIC];
/** One from the library, or one of your own. */
export const mechanismById = (id: string): Mechanism | undefined => (isPlanId(id) ? ownMechanism(id) : MECHANISMS.find(m => m.id === id));
