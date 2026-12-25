import type { ReelsDef } from "../projects/types";

/** So near to a picture, in degrees, a reel shows it. */
const NEAR = 5;
/** Degrees each reel has to turn before it counts as a play. */
const TURNED = 30;

export interface Play {
  at: number;
  /** The picture in front on each reel, or null where a reel stopped between two. A turn of less than 30° afterwards, to put it right, changes this. */
  shown: (string | null)[];
  /** How many degrees each reel turned. */
  turned: number[];
  /** How often a hand had pulled the lever when the reels began to turn. */
  pulls: number;
  /** The texts on the hub's lights from then until a reel had turned by 30° again, in order. */
  said: string[];
}

/**
 * Reels with pictures round them, each on its own motor. A play is over when every reel has turned and all of them stand
 * still, whether they turned together or one after the other.
 */
export class Reels {
  plays: Play[] = [];
  private turned: number[];
  private last: number[] | null = null;
  /** The pulls when they last began to turn. */
  private begun = 0;
  constructor(private readonly def: ReelsDef) { this.turned = def.ports.map(() => 0); }

  /** The picture in front when the motor is at this angle, or null between two. */
  picture(angle: number): string | null {
    const { pictures } = this.def, step = 360 / pictures.length, k = Math.round(angle / step);
    return Math.abs(angle - k * step) > NEAR ? null : pictures[((k % pictures.length) + pictures.length) % pictures.length];
  }

  /** One step. `angles` of the reels' motors, `still` when no program is turning any of them, `work` while a program is at work. */
  step(time: number, angles: number[], still: boolean, work: boolean, pulls: number, text: string) {
    // a slider or a reset turns a reel too, but that is no play
    if (work && this.last) angles.forEach((a, k) => { this.turned[k] += Math.abs(a - this.last![k]); });
    this.last = angles;
    if (still && this.turned.every(t => t >= TURNED)) {
      this.plays.push({ at: time, shown: [], turned: this.turned, pulls: this.begun, said: [] });
      this.turned = angles.map(() => 0);
    }
    // until they have turned that far, everything belongs to the play before, also a small turn that puts a reel right
    if (this.turned.some(t => t >= TURNED)) return;
    if (still) this.begun = pulls;
    const play = this.plays[this.plays.length - 1];
    if (!play) return;
    if (still) play.shown = angles.map(a => this.picture(a));
    if (play.said[play.said.length - 1] !== text) play.said.push(text);
  }

  reset() { this.plays = []; this.last = null; this.begun = 0; this.turned = this.def.ports.map(() => 0); }
}
