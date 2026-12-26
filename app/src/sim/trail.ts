/** A motor has moved on when it is this many degrees from where it was written down last. */
const STEP = 0.5;
/** So many places are kept, about nine minutes of a lively dance. After that nothing more is written down. */
const MOST = 100000;

/** Where every motor on the list stood, from `t` until the next one. In the order of the ports, in degrees. */
export interface Stand { t: number; at: number[] }

/** Where the motors were at every moment while a program was at work, so that a check can look back at a dance. */
export class Trail {
  stands: Stand[] = [];
  /** The program ran for so long that the rest of it isn't in here: a check can't judge it. */
  full = false;
  constructor(readonly ports: string[]) {}

  step(t: number, angles: Record<string, number>) {
    const at = this.ports.map(p => angles[p] ?? 0), last = this.stands[this.stands.length - 1];
    if (last && at.every((a, k) => Math.abs(a - last.at[k]) < STEP)) return;
    if (this.stands.length >= MOST) this.full = true; else this.stands.push({ t, at });
  }

  /** Where they stood at this moment, to half a degree. Before the start: as at the start. */
  when(t: number): number[] {
    let lo = 0, hi = this.stands.length - 1;
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (this.stands[mid].t <= t + 1e-9) lo = mid; else hi = mid - 1; }
    return this.stands[lo]?.at ?? this.ports.map(() => 0);
  }

  reset() { this.stands = []; this.full = false; }
}
