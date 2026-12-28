import type { FingerDef } from "../projects/types";

/** The finger is soft: with every degree that the arm comes nearer to where the finger wants it, it pushes this much less, in newtons. */
const SOFT = 0.4;
/** Seconds in which a push grows and fades. */
const GROWS = 0.08;
/** Holes between the button and a finger that doesn't push. */
const NEAR = 0.15;
/** How far away it is before it comes and after it has gone, in holes, and how long that takes in seconds. */
const FAR = 2, COMES = 0.3;
/** It pushes as hard as it means to when it is as near to that as this part of it. */
const STEADY = 0.1;
/** Newtons. Less than this is no push. */
const NOTHING = 0.02;

/** What came of one wish of the finger, up to the next one. `who`: its place in the list, null when it let go. The arm's angles are the motor's. */
export interface Wish {
  who: number | null;
  /** Where the arm was when the finger began, and where it is now or was at the end. */
  from: number; to: number;
  /** The highest and the lowest it got meanwhile. */
  high: number; low: number;
  /** The hardest push, in newtons, and the hardest that a program read. */
  most: number; read: number;
  /** The fastest the arm went up while the finger pushed as hard as it means to, in degrees a second. What is left of the push before doesn't count. */
  fast: number;
  /** How long it lasted, in seconds. */
  time: number;
  /** Where the arm was when a program last read the sensor, and how many seconds after the start of this wish that was. 0: none has read it. */
  last: number; until: number;
  /** The highest it got up to then. */
  peak: number;
}

/**
 * Somebody's finger on a force sensor that rides on an arm. It wants the arm to be somewhere, and pushes with at most so many
 * newtons as long as the arm is lower. The closer it gets, the less the finger pushes, and an arm that is higher it doesn't
 * touch at all. It goes along with the arm. It only pushes the button: what the arm does is up to the program.
 */
export class Finger {
  /** What it wants now: a place in the list, or null when it lets go. */
  private now: number | null = null;
  private own = false;
  private next = 0;
  private near = 0;
  private was: number | null = null;
  /** How hard it pushes, in newtons. */
  newtons = 0;
  /** One entry for each wish while a program was at work, and one for each time it let go. */
  wishes: Wish[] = [];
  constructor(private readonly def: FingerDef) {}

  reset() { this.now = null; this.own = false; this.next = 0; this.near = 0; this.was = null; this.fresh = false; this.newtons = 0; this.wishes = []; }
  /** Somebody at the page decides. Nobody comes by themselves any more until the next start. Null: let go. */
  want(who: number | null) { this.own = true; this.wish(who); }
  get wants() { return this.now; }
  private wish(who: number | null) { if (who === this.now) return; this.now = who; this.fresh = true; }
  private fresh = false;

  /** Advance by dt seconds. `clock`: seconds since a program first looked at the sensor, null before that or when none looks any more. `angle`: of the arm's motor. */
  step(dt: number, clock: number | null, angle: number, working: boolean) {
    const { list, visits, again } = this.def;
    if (!this.own && clock === null) this.wish(null);
    if (!this.own && clock !== null) for (;;) {
      const round = Math.floor(this.next / visits.length), [at, who] = visits[this.next % visits.length] ?? [Infinity, null];
      if ((round && !again) || clock < at + round * (again ?? 0)) break;
      this.wish(who); this.next++;
    }
    const w = this.now === null ? null : list[this.now], there = this.near >= 1;
    const want = w && there ? Math.min(w.newtons, Math.max(0, (w.to - angle) * SOFT)) : 0;
    this.newtons += (want - this.newtons) * (1 - Math.exp(-dt / GROWS));
    if (want === 0 && this.newtons < NOTHING) this.newtons = 0;
    this.near = Math.min(1, Math.max(0, this.near + (w || this.newtons > 0 ? dt : -dt) / COMES));
    const pace = dt > 0 ? (angle - (this.was ?? angle)) / dt : 0, steady = !!w && Math.abs(this.newtons - w.newtons) < w.newtons * STEADY;
    if (dt > 0) this.was = angle;
    if (!working) return;
    if (this.fresh) { this.fresh = false; this.wishes.push({ who: this.now, from: angle, to: angle, high: angle, low: angle, most: 0, read: 0, fast: 0, time: 0, last: angle, until: 0, peak: angle }); }
    const last = this.wishes.at(-1);
    if (last) { last.to = angle; last.high = Math.max(last.high, angle); last.low = Math.min(last.low, angle); last.most = Math.max(last.most, this.newtons); if (steady) last.fast = Math.max(last.fast, pace); last.time += dt; }
  }
  /** A program has read this much. */
  read(newtons: number) { const last = this.wishes.at(-1); if (last) { last.read = Math.max(last.read, newtons); last.last = last.to; last.until = last.time; last.peak = last.high; } return newtons; }

  /** How far it is from where it just touches the button, in holes: below 0 it presses it in. */
  get gap() { return this.newtons > 0 ? -this.newtons / 20 : NEAR + (1 - this.near) * FAR; }
  /** How much of it can be seen, 0 to 1. */
  seen() { return this.near; }
}
