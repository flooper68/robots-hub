import type { Placement, TilesDef, V3 } from "../projects/types";

/** How near the robot's point has to come to the middle of a tile, and to its start, to have stood there: 2 and 5 cm. */
const ON = 2.5, HOME = 6.25;

/** A brick as it lies there now, in this colour, or the outline of its place. */
export const brickNow = (p: Placement, color?: string | null): Placement => ({ ...p, args: color ? { ...p.args, color } : { ...p.args, empty: 1 } });

/** The coloured tiles on the floor, or the bricks on a part of the robot: which kind lies at each place now. They stay as somebody laid them when a program starts again. */
export class Tiles {
  /** The kind at each place, or null where the floor is bare. */
  now: (number | null)[];
  /** Where the robot has stood since the program started, in order: the place, and the kind that lay there. Place -1 is where it started, when it comes back after it stood on a tile. */
  was: { place: number; kind: number | null }[] = [];
  /** Whether somebody has laid one differently since the program started. */
  changed = false;
  private start: [number, number] | null = null;
  /** `middles`: where each place is on the floor. */
  constructor(private def: TilesDef, private middles: V3[]) { this.now = [...def.lie]; }
  /** Puts the next kind at a place: after the last one the place is empty, and then comes the first again. */
  next(place: number) { const k = this.now[place]; this.lay(place, k === null ? 0 : k + 1 < this.def.kinds.length ? k + 1 : null); }
  /** Puts this kind at a place, or none. */
  lay(place: number, kind: number | null) { if (this.now[place] !== kind) this.changed = true; this.now[place] = kind; }
  /** Lays them as they were at first. */
  back() { if (this.moved) this.changed = true; this.now = [...this.def.lie]; }
  get moved() { return this.now.some((k, i) => k !== this.def.lie[i]); }
  /** The colour at the place of this placement, null where the floor is bare, undefined when it isn't a tile. */
  colour(placement: number) { const i = this.def.at.indexOf(placement); if (i < 0) return undefined; const k = this.now[i]; return k === null ? null : this.def.kinds[k].color; }

  /** The robot's point is here now. */
  at(x: number, z: number) {
    if (!this.start) { this.start = [x, z]; return; }
    const place = this.middles.findIndex((m, i) => this.now[i] !== null && Math.hypot(x - m[0], z - m[2]) <= ON), last = this.was[this.was.length - 1];
    if (place >= 0 ? last?.place !== place : last && last.place !== -1 && Math.hypot(x - this.start[0], z - this.start[1]) <= HOME) this.was.push({ place, kind: place < 0 ? null : this.now[place] });
  }
  /** A program starts again: the tiles stay. */
  reset() { this.changed = false; this.was = []; this.start = null; }
}
