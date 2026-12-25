import type { ReelsDef } from "../projects/types";

/** So near to a picture, in degrees, a reel shows it. */
const NEAR = 5;
/** Degrees each reel has to turn before it counts as a play. */
const TURNED = 30;

export interface Play {
  at: number;
  /** The picture in front on each reel, or null where a reel stopped between two. */
  shown: (string | null)[];
  /** How many degrees each reel turned. */
  turned: number[];
  /** How often the lever had been pulled by then. */
  pulls: number;
  /** The texts on the hub's lights from then until a reel turned again, in order. */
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
    if (!still) return;
    if (this.turned.every(t => t >= TURNED)) {
      this.plays.push({ at: time, shown: angles.map(a => this.picture(a)), turned: this.turned, pulls, said: [] });
      this.turned = angles.map(() => 0);
    }
    const play = this.plays[this.plays.length - 1];
    if (play && this.turned.every(t => t < 1) && play.said[play.said.length - 1] !== text) play.said.push(text);
  }

  reset() { this.plays = []; this.last = null; this.turned = this.def.ports.map(() => 0); }
}
