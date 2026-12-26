import type { SlideDef } from "../projects/types";

/** How fast a hand moves the slide, in mm a second, and how quickly it gets up to that and slows down. */
const SPEED = 400, RAMP = 3000;
/** Seconds it takes the hand to come and to go. */
const FADE = 0.3;
/** Seconds before the first place and after the last one in which a visitor's hand is on the slide. */
const EARLY = 0.6, LATE = 1;
/** So many places are kept, many minutes of playing. After that nothing more is written down. */
const MOST = 100000;

const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** From `t` until the next one the slide was `mm` out, and somebody blew or not. */
export interface Played { t: number; mm: number; blown: boolean }
/** One blow, from when to when. The last one may still be going on: then it ends where the program did. */
export interface Blow { from: number; to: number }

/**
 * Somebody who moves a slide that no motor drives. Visitors do it by themselves once a program has looked at a sensor;
 * whoever uses the page can move it instead. It also writes down what the player did while a program was at work.
 */
export class Slide {
  /** How far out it is, in mm. */
  mm = 0;
  private v = 0;
  /** Where somebody at the page wants it. Null: the visitors move it. */
  private want: number | null = null;
  private hand = 0;
  /** What the player did since the start. */
  log: Played[] = [];
  /** The program ran for so long that the rest of it isn't in here: a check can't judge it. */
  full = false;
  constructor(private readonly def: SlideDef) {}

  /** Move it to so many mm out. The visitors stay away until the next start. */
  to(mm: number) { this.want = Math.min(this.def.most, Math.max(0, mm)); }
  /** Nobody comes by themselves any more: it stays where it is until somebody moves it. */
  hold() { this.want ??= this.mm; }
  /** Whether somebody at the page has taken over. */
  get own() { return this.want !== null; }

  /** Advance by dt seconds. `clock`: seconds since a program first looked at a sensor, below 0 before that. */
  step(dt: number, clock: number) {
    const on = this.want !== null || (clock >= this.def.visitors[0][0] - EARLY && clock <= this.def.visitors[this.def.visitors.length - 1][0] + LATE);
    this.hand = Math.min(1, Math.max(0, this.hand + (on ? dt : -dt) / FADE));
    if (this.want === null) { this.mm = this.visited(clock); this.v = 0; return; }
    const d = this.want - this.mm, most = Math.min(SPEED, Math.sqrt(2 * RAMP * Math.abs(d)));
    this.v = Math.min(this.v + RAMP * dt, most);
    if (Math.abs(d) <= Math.max(0.05, this.v * dt)) { this.mm = this.want; this.v = 0; } else this.mm += Math.sign(d) * this.v * dt;
  }
  /** Where the visitors have the slide: gently from one place on their list to the next. */
  private visited(clock: number) {
    const list = this.def.visitors, k = list.findIndex(([t]) => t > clock);
    if (k === 0) return 0;
    if (k < 0) return list[list.length - 1][1];
    const [t0, a] = list[k - 1], [t1, b] = list[k];
    return a + (b - a) * smooth((clock - t0) / (t1 - t0));
  }
  /** How much of the hand can be seen, 0 to 1. */
  seen() { return this.hand; }

  /** Write down what the player does now. */
  note(t: number, blown: boolean) {
    const last = this.log[this.log.length - 1];
    if (last && last.blown === blown && Math.abs(last.mm - this.mm) < 0.25) return;
    if (this.log.length >= MOST) this.full = true; else this.log.push({ t, mm: this.mm, blown });
  }
  /** What the player did at this moment. Before the start: nothing, and the slide was in. */
  when(t: number): Played {
    let lo = 0, hi = this.log.length - 1;
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (this.log[mid].t <= t + 1e-9) lo = mid; else hi = mid - 1; }
    return this.log[lo] ?? { t: 0, mm: 0, blown: false };
  }
  /** Every blow, one after the other. `end`: when the program stopped. */
  blows(end: number): Blow[] {
    const out: Blow[] = [];
    let on = false;
    for (const { t, blown } of this.log) {
      if (blown && !on) out.push({ from: t, to: end });
      if (!blown && on) out[out.length - 1].to = t;
      on = blown;
    }
    return out;
  }

  reset() { this.mm = 0; this.v = 0; this.want = null; this.hand = 0; this.log = []; this.full = false; }
}
