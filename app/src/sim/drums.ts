/** Holes from the middle of a stick's tip to the drum: this close is a knock, and this far away it can knock again. */
export const NEAR = 0.6, AWAY = 1.1;

/** Counts knocks: when a stick comes down on its drum. It has to be lifted before it can knock again. */
export class Drums {
  /** Every knock since the start: on which drum, and when, in seconds. */
  readonly knocks: { drum: number; t: number }[] = [];
  /** The moment it listened last: the strip of the knocks stands still when the program has ended. */
  now = 0;
  private lifted: boolean[];

  constructor(count: number) { this.lifted = Array<boolean>(count).fill(false); }

  /** `far`: how far each stick is from its drum now. Returns the drums that are knocked on at this moment. */
  step(t: number, far: number[]): number[] {
    this.now = t;
    return far.map((d, i) => {
      if (d > AWAY) this.lifted[i] = true;
      if (d > NEAR || !this.lifted[i]) return -1;
      this.lifted[i] = false;
      this.knocks.push({ drum: i, t });
      return i;
    }).filter(i => i >= 0);
  }
  /** When each knock on this drum was. */
  times(drum: number) { return this.knocks.filter(k => k.drum === drum).map(k => k.t); }
  reset() { this.now = 0; this.knocks.length = 0; this.lifted.fill(false); }
}
