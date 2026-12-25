import type { TilesDef } from "../projects/types";

/** The coloured tiles on the floor: which kind lies at each place now. They stay as somebody laid them when a program starts again. */
export class Tiles {
  /** The kind at each place, or null where the floor is bare. */
  now: (number | null)[];
  constructor(private def: TilesDef) { this.now = [...def.lie]; }
  /** Puts the next kind at a place: after the last one the place is empty, and then comes the first again. */
  next(place: number) { const k = this.now[place]; this.now[place] = k === null ? 0 : k + 1 < this.def.kinds.length ? k + 1 : null; }
  /** Lays them as they were at first. */
  back() { this.now = [...this.def.lie]; }
  get moved() { return this.now.some((k, i) => k !== this.def.lie[i]); }
  /** The colour at the place of this placement, null where the floor is bare, undefined when it isn't a tile. */
  colour(placement: number) { const i = this.def.at.indexOf(placement); if (i < 0) return undefined; const k = this.now[i]; return k === null ? null : this.def.kinds[k].color; }
}
