import type { DialDef } from "../projects/types";

/** Degrees a second at which a hand turns the dial, and how fast it gets up to that and slows down. */
const SPEED = 270, RAMP = 1500;
/** So near to a number, in degrees, the dial points at it. */
const NEAR = 3;
/** A program looks at the dial for as long as it last asked less than this many seconds ago. */
export const SEEN = 0.3;
/** Seconds a program has to have been looking at the dial before a hand turns it on. */
const LOOKS = 0.3;
/** Seconds the dial has to stand at a number before that counts as dialled. */
const STOOD = 0.25;

/**
 * Somebody who turns a dial on a motor. The dial has numbers all round it, 0 at the motor's zero. A hand turns it from
 * number to number, the short way round, and rests at each. Visitors do it by themselves while a program reads the motor;
 * whoever uses the page can choose the numbers instead. The hand waits while a program at work doesn't look at the dial,
 * and stays away while a program drives the motor. Once the motor has dialled a number other than 0 itself, no visitors come.
 */
export class Dial {
  /** The numbers the dial has stood at since the start, whoever turned it, and when it came to stand there. The 0 where it starts doesn't count, and neither does one that a program at work didn't look at. */
  was: { no: number; at: number; hand: boolean }[] = [];
  /** The times of a second or more in which a program at work didn't look at the dial, once it had: after how many numbers dialled by hand, and how many seconds. */
  away: { after: number; s: number }[] = [];
  /** How many numbers a hand had dialled each time the door opened. */
  opened: number[] = [];
  /** The numbers somebody at the page still wants, the one on its way first. */
  want: number[] = [];
  private own = false;
  private visits = 0;
  private rest = 0;
  private v = 0;
  /** Seconds the hand still rests at the number it has come to. */
  private hold = 0;
  private moving = false;
  /** Seconds since a program looked at it, or -1 before the first time. */
  private unread = -1;
  private at = { no: 0, for: 0, told: true, seen: false };
  private open = false;
  /** Whether a hand or a slider turned the dial last, and not the motor. */
  private hand = true;
  /** Nothing has turned the dial since the start. */
  private fresh = true;
  /** A program at work looked at the dial's first 0, before anything turned it. */
  zero = false;
  constructor(private readonly def: DialDef) {}
  /** How many numbers a hand has dialled. */
  private get dialled() { return this.was.filter(x => x.hand).length; }

  /** Which number it points at, or null between two. */
  number(angle: number): number | null {
    const step = 360 / this.def.numbers, k = Math.round(angle / step);
    return Math.abs(angle - k * step) > NEAR ? null : ((k % this.def.numbers) + this.def.numbers) % this.def.numbers;
  }
  /** Turn it to this number, after those already chosen. The visitors stay away until the next start. */
  to(no: number) { if (!this.own) { this.own = true; this.want = []; } if (this.want[this.want.length - 1] !== no) this.want.push(no); }

  /** One step. `angle` is where the motor is, `work` whether a program is at work or about to start, `read` whether it looks at the motor, `driven` whether it is turning it. Returns the motor's new angle and speed. */
  step(dt: number, time: number, angle: number, work: boolean, read: boolean, driven: boolean, door: number): { angle: number; v: number } {
    const { def } = this, step = 360 / def.numbers;
    this.rest = read ? this.rest + dt : 0;
    if (read) { if (this.unread >= 1) this.away.push({ after: this.dialled, s: this.unread }); this.unread = SEEN; }
    else if (this.unread > 0 && work) this.unread += dt;
    if (!this.own && !this.want.length && this.rest >= (this.visits ? def.wait : def.first) && this.visits < def.visitors.length && !this.was.some(x => !x.hand && x.no)) this.want = [def.visitors[this.visits++]];
    let v = 0;
    this.hold -= dt;
    if (driven) { this.v = 0; this.moving = false; this.hand = false; this.rest = 0; this.hold = def.wait; } // what somebody chose waits until the motor has stopped
    else if (this.want.length && (this.moving || (this.hold <= 0 && (!work || this.rest >= LOOKS)))) {
      this.moving = this.hand = true;
      // the short way round, and slower towards the end
      const turns = (this.want[0] * step - angle) / 360, d = (turns - Math.round(turns)) * 360, most = Math.min(SPEED, Math.sqrt(2 * RAMP * Math.abs(d)));
      this.v = Math.min(this.v + RAMP * dt, most);
      this.rest = 0;
      if (Math.abs(d) <= Math.max(0.05, this.v * dt)) { angle += d; this.v = 0; this.moving = false; this.want.shift(); this.hold = def.wait; }
      else { v = Math.sign(d) * this.v; angle += v * dt; }
    }
    const no = this.number(angle);
    if (no !== null && no === this.at.no) {
      this.at.for += dt; this.at.seen ||= !work || read || !this.hand;
      if (!this.at.told && this.at.seen && this.at.for >= STOOD) { this.at.told = true; this.was.push({ no, at: time - this.at.for, hand: this.hand }); }
    } else this.at = { no: no ?? -1, for: 0, told: no === null, seen: false };
    if (no !== 0 || this.was.length) this.fresh = false;
    else if (this.fresh && work && read) this.zero = true;
    const open = door / def.door.open > 0.8;
    if (open && !this.open) this.opened.push(this.dialled);
    this.open = open ? true : door / def.door.open > 0.1 && this.open;
    return { angle, v };
  }

  reset() { this.was = []; this.away = []; this.unread = -1; this.opened = []; this.want = []; this.own = false; this.visits = 0; this.rest = 0; this.v = 0; this.hold = 0; this.moving = false; this.at = { no: 0, for: 0, told: true, seen: false }; this.open = false; this.hand = true; this.fresh = true; this.zero = false; }
}
