import type { TrackDef } from "../projects/types";

/**
 * The clock of a race track: it starts when the nose of the robot goes over the first line and stops when it goes
 * over the second one. It reads the nose between two pictures too, so that the time doesn't depend on how often the page draws.
 */
export class Track {
  /** When the nose was on each line, in seconds of the program, or null. */
  left: number | null = null;
  done: number | null = null;
  private before: { t: number; x: number; z: number } | null = null;
  constructor(readonly def: TrackDef) {}

  reset() { this.left = this.done = this.before = null; }

  /** The nose is at `x` and `z`, in holes from the middle of the page, at `t` seconds. */
  step(t: number, x: number, z: number) {
    const b = this.before, over = (line: number) => (b && b.x < line && x >= line ? b.t + ((t - b.t) * (line - b.x)) / (x - b.x) : null);
    if (this.left === null) this.left = over(this.def.from);
    if (this.left !== null && this.done === null) {
      const done = over(this.def.to), side = done === null ? 0 : b!.z + ((z - b!.z) * (done - b!.t)) / (t - b!.t);
      if (done !== null && Math.abs(side - this.def.nose[2]) <= this.def.width / 2) this.done = done; // beside the end of the track it doesn't count
    }
    this.before = { t, x, z };
  }

  /** How long the whole track took, in seconds. Null before the robot has been over the second line. */
  get time() { return this.left === null || this.done === null ? null : this.done - this.left; }
}
