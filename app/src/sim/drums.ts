/** In holes. A knock: the stick is this close above its drum, and not further than `NEAR` to the side. It can knock again when it was lifted by `LIFT`. */
export const TOUCH = 0.15, NEAR = 0.6, LIFT = 0.64;

/** Counts knocks: when a stick comes down on its drum. It has to be lifted before it can knock again. */
export class Drums {
  /** Every knock since the start: on which drum, and when, in seconds. */
  readonly knocks: { drum: number; t: number }[] = [];
  /** The moment it listened last: the strip of the knocks stands still when the program has ended. */
  now = 0;
  private lifted: boolean[];

  constructor(count: number) { this.lifted = Array<boolean>(count).fill(false); }

  /** For each drum how high its stick is above it now, and how far to the side. Returns the drums that are knocked on at this moment. */
  step(t: number, sticks: { above: number; aside: number }[]): number[] {
    this.now = t;
    return sticks.map(({ above, aside }, i) => {
      if (above > LIFT) this.lifted[i] = true;
      if (above > TOUCH || !this.lifted[i]) return -1;
      // down it is, on the drum or beside it. From there it can only slide onto the drum, which is no knock
      this.lifted[i] = false;
      if (aside > NEAR) return -1;
      this.knocks.push({ drum: i, t });
      return i;
    }).filter(i => i >= 0);
  }
  /** When each knock on this drum was. */
  times(drum: number) { return this.knocks.filter(k => k.drum === drum).map(k => k.t); }
  reset() { this.now = 0; this.knocks.length = 0; this.lifted.fill(false); }
}
