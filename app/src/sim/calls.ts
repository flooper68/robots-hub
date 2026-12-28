import type { CallsDef } from "../projects/types";

/** One press: from when to when, on which button of the list, and when the program first saw it, if it did. */
export interface Call { from: number; to: number; who: number; seen: number | null; visitor?: true; /** The visitor whose place it took. */ instead?: { from: number; who: number } }

/** How long a finger stays on a button, how long it takes to come down to it, and from how high, in seconds and holes. */
const PRESS = 0.3, COMES = 0.15, HIGH = 2.5;

/**
 * Fingers that press buttons: the hub's own left and right one, and the force sensor's. Visitors press by themselves, with
 * the seconds counted from when the program first looks at any of the buttons. A press on the page takes the place
 * of the next visitor's, so that there are as many calls as a program waits for. A finger doesn't wait: a program that isn't looking just then never sees that press.
 * When the program has missed a press on the page, the visitor whose place it took comes after all.
 */
export class Calls {
  /** All presses, those still to come among them, in order of time. */
  private list: Call[] = [];
  private looked: number | null = null;
  constructor(private readonly def: CallsDef) {}

  reset() { this.list = []; this.looked = null; this.instead = 0; }

  /** The program looks at one of the buttons. */
  private look(t: number) {
    if (this.looked === null) {
      this.looked = t;
      for (const c of this.list) if (c.instead) c.instead.from += t;
      this.list.push(...this.def.visitors.slice(this.instead).map(([at, who]) => ({ from: t + at, to: t + at + PRESS, who, seen: null, visitor: true as const })));
    }
    const missed = this.list.filter(c => c.instead && c.seen === null && t > c.to + COMES);
    if (!missed.length) return;
    for (const c of missed) { const from = Math.max(c.instead!.from, t + 0.5); this.list.push({ from, to: from + PRESS, who: c.instead!.who, seen: null, visitor: true }); c.instead = undefined; }
    this.space();
  }
  /** For how many milliseconds a button of the hub has been pressed, 0 when it isn't. */
  hub(button: "left" | "right", t: number) {
    this.look(t);
    const now = this.list.find(c => this.def.list[c.who].by === button && t >= c.from && t < c.to);
    if (now) now.seen ??= t;
    return now ? Math.max(1, Math.round((t - now.from) * 1000)) : 0;
  }
  /** The program has read the force sensor: does it feel a finger? */
  felt(newtons: number, t: number) {
    this.look(t);
    const now = newtons > 0.2 && this.list.find(c => this.def.list[c.who].by === "force" && t >= c.from - COMES && t < c.to + COMES);
    if (now) now.seen ??= t;
  }
  /** How many visitors stay away because of presses before the program has looked at a button. */
  private instead = 0;
  /** Somebody presses a button on the page. Presses on the same button wait for each other, so that the finger is up in between. `alone`: no visitors come any more. */
  press(who: number, t: number, alone = false) {
    if (alone) { this.list = this.list.filter(c => !c.visitor || c.from - COMES <= t); this.instead = Infinity; }
    const next = this.list.findIndex(c => c.visitor && c.from - COMES > t);
    let instead: Call["instead"];
    if (next >= 0) { const [v] = this.list.splice(next, 1); instead = { from: v.from, who: v.who }; }
    else if (this.looked === null) { const v = this.def.visitors[this.instead++]; if (v) instead = { from: v[0], who: v[1] }; }
    this.list.push({ from: t + COMES, to: t + COMES + PRESS, who, seen: null, instead });
    this.space();
  }
  /** In order of time, and with the finger up between two presses on the same button. */
  private space() {
    this.list.sort((a, b) => a.from - b.from);
    const up = new Map<number, number>();
    for (const c of this.list) {
      const from = Math.max(c.from, (up.get(c.who) ?? -1) + 2 * COMES);
      c.to += from - c.from; c.from = from; up.set(c.who, c.to);
    }
    this.list.sort((a, b) => a.from - b.from);
  }
  /** The presses so far, those that nobody saw too. */
  was(t: number): readonly Call[] { return this.list.filter(c => c.from <= t); }
  /** Is a finger on this button now? */
  down(who: number, t: number) { return this.list.some(c => c.who === who && t >= c.from && t < c.to); }
  /** How far a finger is above its button, in holes. Null while it isn't there. */
  above(who: number, t: number): number | null {
    for (const c of this.list) if (c.who === who && t > c.from - COMES && t < c.to + COMES) return HIGH * Math.max(0, c.from - t, t - c.to) / COMES;
    return null;
  }
}
