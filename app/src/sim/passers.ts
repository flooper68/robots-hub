import type { PassersDef } from "../projects/types";

type At = [x: number, y: number, z: number];
/** Somebody on the way: how far along the path (seconds), which way, how long they still stay at its end, and whether they carry something off. */
interface Trip { u: number; dir: 1 | -1; stay: number; has?: true }
/** Somebody the robot touches pulls back this many times as fast as they came. */
const FLINCH = 30;

/**
 * Scenery that comes past by itself: a cat, a hand. Each follows its path in, stays, and goes back the same way or is gone.
 * If a moving part of the robot is in their way, they pull back until they are clear of it, and leave. Whoever reaches the end takes what they came for.
 */
export class Passers {
  private trips: (Trip | null)[];
  private next = 0;
  private own = false;
  /** Who has got what they came for. */
  readonly took = new Set<number>();
  /** Whom the robot has made turn round. */
  readonly turned = new Set<number>();
  /** Everybody who has left, and where the motors were just then. */
  left: { who: number; angles: Record<string, number> }[] = [];

  constructor(private def: PassersDef) { this.trips = def.list.map(() => null); }

  reset() { this.trips.fill(null); this.next = 0; this.own = false; this.took.clear(); this.turned.clear(); this.left = []; }
  /** Sent by hand. The visits stop until the next start. Nothing happens when they are already there. */
  send(who: number) { if (this.start(who)) this.own = true; }
  there(who: number) { return this.trips[who] !== null; }
  private start(who: number) { if (this.trips[who]) return false; this.trips[who] = { u: 0, dir: 1, stay: this.def.list[who].stay ?? 0 }; return true; }

  /** How far somebody is from the place they were built at. Null when they aren't there. */
  offset(who: number): At | null { const t = this.trips[who]; return t && this.along(who, t.u); }
  /** Where the thing somebody took is now, from where it lay. Null while it lies there, and "gone" once it has left with them. */
  carried(who: number): At | "gone" | null {
    if (!this.took.has(who)) return null; // also for nobody, −1
    const at = this.trips[who]?.has ? this.offset(who) : null, end = this.along(who, Infinity);
    return at ? [at[0] - end[0], at[1] - end[1], at[2] - end[2]] : "gone";
  }
  private along(who: number, u: number): At {
    const P = this.def.list[who].path, k = P.findIndex(p => p[0] > u);
    if (k === 0) return [P[0][1], P[0][2], P[0][3]];
    if (k < 0) { const p = P[P.length - 1]; return [p[1], p[2], p[3]]; }
    const a = P[k - 1], b = P[k], f = (u - a[0]) / (b[0] - a[0]);
    return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f];
  }

  /** `since`: seconds since a program first looked out for somebody, null before that. `blocked`: whether the robot is in the way there. */
  step(dt: number, since: number | null, angles: Record<string, number>, blocked: (who: number, at: At) => boolean) {
    const { list, visits } = this.def;
    // one after the other: a visitor who is still there comes again when they have left
    if (!this.own && since !== null && this.next < visits.length && since >= visits[this.next][0] && this.start(visits[this.next][1])) this.next++;
    this.trips.forEach((t, who) => {
      if (!t) return;
      const d = list[who], end = d.path[d.path.length - 1][0];
      const hit = () => blocked(who, this.along(who, Math.max(0, Math.min(end, t.u + t.dir * dt))));
      if (hit()) { t.dir = -1; this.turned.add(who); for (let k = 0; k < FLINCH && t.u > 0 && hit(); k++) t.u -= dt; t.u = Math.max(0, t.u - dt); }
      else if (t.dir > 0 && t.u >= end) {
        if (d.takes !== undefined && !this.took.has(who)) { this.took.add(who); t.has = true; }
        if ((t.stay -= dt) <= 0) { if (d.back) t.dir = -1; else return this.leave(who, angles); }
      } else t.u = Math.min(end, t.u + t.dir * dt);
      if (t.u <= 0 && t.dir < 0) this.leave(who, angles);
    });
  }
  private leave(who: number, angles: Record<string, number>) { this.trips[who] = null; this.left.push({ who, angles: { ...angles } }); }
}
