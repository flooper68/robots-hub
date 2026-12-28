import type { HoldDef } from "../projects/types";

/** Newtons for each gram. */
const G = 0.00981;
/** How fast a thing that nothing holds gets faster, in holes a second, every second. */
const FALLS = 9810 / 8;
/** Seconds in which a thing comes and goes. */
const COMES = 0.25;
/** A thing that has given way can be pressed in until this part of its width is left. */
const FLAT = 0.6;
/** Half the height of the button, in holes. */
export const BUTTON = 0.4;
/** How far the sensor's housing hangs below the middle of the button, in holes. */
const HOUSING = 1.6;
/** As much room as somebody wants on both sides of a thing to put it between the fingers, in holes. */
const ROOM = 0.1;
/** Below this many holes over the table a thing isn't lifted, it only slides. */
const UP = 0.5;
/** From this height on it counts as held, in mm. */
export const HIGH = 30;

/** Where the hand is: the middle of the button, `x` along the way the button points, and how far the finger's tip is from it. `low`: the lowest place of that tip, plus half the height of the button. In holes. */
export interface Hand { x: number; y: number; gap: number; low: number }

/** One squeeze, from the first touch until the finger lets go. */
export interface Try {
  /** The hardest it was squeezed, in newtons. */
  most: number;
  /** The highest it stood over the table, in mm, and how many seconds it was held at 30 mm or higher. */
  high: number; held: number;
  /** How far it fell when it slipped or when the hand let go of it in the air, in mm. */
  fell: number;
  /** How far the hand went up without it, because the grip was too loose, in mm. */
  slid: number;
}
/** One thing, from when it was put on the table until the next one. */
export interface Stay { who: number; tries: Try[]; crushed: boolean }

/** How hard a thing has to be squeezed so that it doesn't slip, in newtons. Two sides rub, each with half of the push, so together that is the thing's own weight. */
export const needs = (grams: number) => grams * G;

/**
 * Things on a table, for a hand with one finger that closes against the button of a force sensor. A thing between the two pushes
 * back like a spring. When the hand squeezes it hard enough, it goes where the hand goes. Otherwise it slips down, or
 * stays where it stands. Squeezed too hard, it gives way: the finger presses it in, and it stays like that. It never tips over.
 */
export class Hold {
  /** The thing on the table by its place in the list, null when there is none. */
  private now: number | null = null;
  private chosen: number | null = null;
  private turn = 0;
  private near = 0;
  private x = 0; private y = 0; private v = 0; private width = 0;
  private crushed = false; private dent = 0; private used = false; private was: Hand | null = null;
  private stay: Stay | null = null; private grip: Try | null = null;
  /** How hard the finger squeezes the thing, in newtons. */
  newtons = 0;
  /** One entry for each thing that was there while a program was at work. */
  stays: Stay[] = [];
  /** `places`: where the middle of each thing is put, along the way the button points, in holes. */
  constructor(private readonly def: HoldDef, private readonly places: number[]) {}

  /** All as at the start. What somebody chose at the page stays chosen. */
  reset() { this.now = null; this.turn = 0; this.near = 0; this.newtons = 0; this.stays = []; this.stay = null; this.grip = null; this.was = null; this.used = this.crushed = false; }
  /** Somebody at the page chooses what is put on the table. Null: one after the other. It changes while the hand is up, but not when a program has tried to lift this one and hasn't done it yet. */
  want(who: number | null) { this.chosen = who; }
  get wants() { return this.chosen; }
  private get next() { return this.chosen ?? this.turn; }
  get thing() { return this.now === null ? null : this.def.list[this.now]; }
  /** How high it is over the table, in mm. */
  get mm() { return this.now === null ? 0 : this.y * 8; }
  get flat() { return this.now !== null && this.crushed; }

  private beside(h: Hand) { return this.thing !== null && h.y - BUTTON < this.y + this.thing.tall && h.y + BUTTON > this.y; }
  /** How hard a finger would squeeze the thing if it were there, in newtons, however strong it is. */
  push(h: Hand) { return this.thing && this.beside(h) ? Math.max(0, this.width - h.gap) * this.thing.stiff : 0; }
  /** How far the finger has to open again, in holes, so that it squeezes with only so many newtons. */
  back(h: Hand, most: number) { return this.thing ? Math.max(0, this.push(h) - most) / this.thing.stiff : 0; }
  /** Whether the button or the finger's tip comes down on top of the thing, because the hand isn't open wide enough. */
  onTop(h: Hand) {
    const t = this.thing, was = this.was; if (!t || !was || h.gap >= this.width) return false;
    const top = this.y + t.tall; return [[was.y, h.y], [was.low, h.low]].some(([from, to]) => from - BUTTON >= top && to - BUTTON < top);
  }

  /** Advance by dt seconds, with the hand here. `most`: what the finger's motor can push, in newtons. */
  step(dt: number, h: Hand, most: number, working: boolean) {
    const was = this.was ?? h; this.was = { ...h };
    this.change(dt, h, working);
    const t = this.thing;
    if (!t) { this.newtons = 0; this.grip = null; return; }
    if (!this.crushed && Math.min(most, this.push(h)) > t.breaks) { this.crushed = true; this.dent = h.y - this.y; }
    // while it gives way, it pushes back with what it could bear
    if (this.crushed && this.push(h) > t.breaks) this.width = Math.min(this.width, Math.max(t.width * FLAT, h.gap + t.breaks / t.stiff));
    this.newtons = Math.min(most, this.push(h));
    const from = this.y;
    if (this.newtons >= needs(t.grams)) { this.y = Math.max(0, this.y + h.y - was.y); this.v = 0; }
    else if (this.y > 0) { this.v += FALLS * (1 - this.newtons / needs(t.grams)) * dt; this.y = Math.max(0, this.y - this.v * dt); }
    if (this.y < 1e-6) this.y = this.v = 0;
    if (this.newtons > 0) this.x = h.x + h.gap / 2;
    else if (this.beside(h)) this.x = Math.max(h.x + this.width / 2, Math.min(h.x + h.gap - this.width / 2, this.x));
    if (this.y > UP || this.crushed) this.used = true;
    this.note(dt, from, this.newtons > 0 && this.newtons < needs(t.grams) ? Math.max(0, h.y - was.y) * 8 : 0, working);
  }
  private note(dt: number, from: number, slid: number, working: boolean) {
    if (!working) { this.stay = this.grip = null; return; }
    if (!this.stay) this.stays.push(this.stay = { who: this.now!, tries: [], crushed: false });
    this.stay.crushed ||= this.crushed;
    if (this.newtons > 0 && !this.grip) this.stay.tries.push(this.grip = { most: 0, high: 0, held: 0, fell: 0, slid: 0 });
    const g = this.grip; if (!g) return;
    g.slid += slid;
    if (this.v > 0 || (this.y === 0 && from > 0 && this.newtons < needs(this.thing!.grams))) g.fell += (from - this.y) * 8;
    if (this.newtons > 0) { g.most = Math.max(g.most, this.newtons); g.high = Math.max(g.high, this.mm); if (this.mm >= HIGH && this.v === 0) g.held += dt; }
    else if (this.y === 0) this.grip = null;
  }

  /** Somebody takes a thing away and puts the next one there. */
  private change(dt: number, h: Hand, working: boolean) {
    const { list } = this.def, high = (tall: number) => h.y - HOUSING >= tall;
    if (this.now !== null) {
      const t = list[this.now], tried = !!this.stay?.tries.length, done = working && this.used, other = this.chosen !== null && this.chosen !== this.now && !tried;
      const goes = (other || done) && this.y === 0 && high(t.tall);
      this.near = Math.min(1, Math.max(0, this.near + (goes ? -dt : dt) / COMES));
      if (goes && this.near === 0) { if (!other) this.turn = (this.now + 1) % list.length; this.now = null; this.stay = this.grip = null; }
      return;
    }
    const k = this.next, t = list[k], w = t.width, x = this.places[k], between = x - w / 2 - ROOM >= h.x && x + w / 2 + ROOM <= h.x + h.gap;
    if (h.gap < w + 2 * ROOM || !(high(t.tall) || between)) return;
    this.now = k; this.x = x; this.y = this.v = 0; this.width = w; this.near = 0; this.used = this.crushed = false;
  }

  /** Where the thing with this place in the list is: how far it has moved, how high, and how wide it is where it is held, as a part of its own width. `dent`: how high over its foot it was pressed in. Null when it isn't there. */
  pose(k: number): { by: number; up: number; wide: number; dent?: number } | null {
    if (k !== this.now) return null;
    const t = this.def.list[k], wide = this.newtons > 0 && this.was ? Math.min(this.width, this.was.gap) : this.width;
    return { by: this.x - this.places[k], up: this.y, wide: wide / t.width, dent: this.crushed ? this.dent : undefined };
  }
  /** How much of it can be seen, 0 to 1. */
  seen(k: number) { return k === this.now ? this.near : 0; }
}
