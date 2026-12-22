import type { V3 } from "../projects/types";

/**
 * A place where a part connects to other parts, in the part's own frame.
 *
 * Female: `hole` (round, lets a pin or axle turn), `axleHole` (cross-shaped,
 * locks an axle). Male: `pin` (turns in round holes), `axle` (locks in cross
 * holes, turns and slides in round ones). `gear` / `rack` are toothed edges
 * that mesh. `wheel` is a tyre that can roll on the floor. `sensor` is where
 * a sensor looks from. `slide` is a beam's long edge: two beams lying side by
 * side (1 stud apart, parallel) and not otherwise held can slide along each other.
 * `pulley` is a belt groove (radius `r`); `belt` marks where a belt wraps a pulley:
 * two pulleys under the ends of one belt turn the same way.
 */
export type ConnKind = "hole" | "axleHole" | "pin" | "axle" | "gear" | "rack" | "wheel" | "sensor" | "slide" | "pulley" | "belt";

export interface Connector {
  kind: ConnKind;
  /** Sub-body of the part (e.g. a motor's "housing" and "rotor"). Default "main". */
  body?: string;
  /** Centre of the connector. */
  pos: V3;
  /** Axis of the hole / pin / axle / gear / wheel, or the direction a sensor looks. */
  axis: V3;
  /** Length along the axis, centred on pos (studs). */
  len?: number;
  /** Pitch radius for gears, outer radius for wheels. */
  r?: number;
  /** A pin that is moulded onto a block: it may stay out of any hole. */
  optional?: boolean;
  /** Rack: direction the rack runs (its axis is the teeth's facing direction). */
  dir?: V3;
}

/** Joint between two sub-bodies of the same part: a motor's rotor, or the free halves of a turntable ("hinge"). */
export interface InternalJoint {
  kind: "motor" | "hinge";
  a: string;
  b: string;
  pos: V3;
  axis: V3;
}

// small helpers ----------------------------------------------------------------
export const holesAlong = (n: number, axis: V3 = [0, 0, 1], len = 1, body?: string, step: V3 = [1, 0, 0], start: V3 = [0, 0, 0]): Connector[] =>
  Array.from({ length: n }, (_, i) => ({
    kind: "hole" as const, body, axis, len,
    pos: [start[0] + step[0] * i, start[1] + step[1] * i, start[2] + step[2] * i] as V3,
  }));
