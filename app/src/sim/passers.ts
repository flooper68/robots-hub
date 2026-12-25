import type { PassersDef } from "../projects/types";

type At = [x: number, y: number, z: number];
/** Somebody on the way: how far along the path (seconds), which way, how long they still stay at its end, and whether they carry something off. */
interface Trip { u: number; dir: 1 | -1; stay: number; has?: true }
/** One touch of the force sensor that a program has noticed. What follows it counts for it until the program notices the next one. */
export interface Touch {
  who: number;
  /** The strongest push that the program read, in newtons. */
  most: number;
  /** The strongest push there was from then until the hand let go, read or not. If a second hand came meanwhile, only what was read. */
  felt: number;
  /** What was on the hub's lights when the program noticed it, and everything since. */
  before: string; shown: string[];
  /** How far each motor has turned since, in degrees, there and back added up. */
  moved: Record<string, number>;
}
/** Somebody the robot touches pulls back this many times as fast as they came. */
const FLINCH = 30;
/** Seconds. A program reads the sensor once a frame, so it may miss a shorter gap between two hands. */
const GAP = 0.1;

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

  /** The touches of the force sensor that a program has noticed, for `touch`. */
  touches: Touch[] = [];
  /** What the lights showed before the first of them. */
  first: string[] = [];
  private touching = false;
  private newtons = 0;
  private saw = "";
  private away = 0;
  /** A second hand has come while the first was still there. */
  private other = false;
  private was: Record<string, number> = {};

  constructor(private def: PassersDef) { this.trips = def.list.map(() => null); }

  reset() { this.trips.fill(null); this.next = 0; this.own = false; this.took.clear(); this.turned.clear(); this.left = []; this.touches = []; this.first = []; this.touching = false; this.newtons = 0; this.saw = ""; this.away = 0; this.other = false; this.was = {}; }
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
    // one after the other: a visitor who is still there comes again when they have left. There is room for one hand on a sensor
    const room = !this.def.touch || this.trips.every(t => !t);
    if (!this.own && room && since !== null && this.next < visits.length && since >= visits[this.next][0] && this.start(visits[this.next][1])) this.next++;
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
  /** A program has read this many newtons, while the lights showed this. */
  read(newtons: number, shows: string) {
    if (newtons <= 0) this.touching = false; // as far as the program knows, the hand has gone
    else if (this.newtons === 0) this.saw = shows; // what it writes next may already be its answer
    this.newtons = Math.max(this.newtons, newtons); return newtons;
  }
  /** After each step: notes a touch that a program has read, and what the robot does from then on. `now`: what the sensor feels, read or not. */
  feel(dt: number, now: number, shows: string, angles: Record<string, number>) {
    const read = this.newtons; this.newtons = 0;
    const note = (text: string) => { const t = this.touches.at(-1), all = t ? t.shown : this.first; if (text !== (all.at(-1) ?? t?.before ?? "")) all.push(text); };
    if (read > 0 && !this.touching) { note(this.saw); this.touching = true; this.other = this.trips.filter(t => t).length > 1; this.touches.push({ who: this.trips.findIndex(t => t), most: 0, felt: 0, before: this.saw, shown: [], moved: {} }); }
    // two hands with less than this between them are one touch, unless the program has read the gap
    this.away = now > 0 ? 0 : this.away + dt; if (this.away > GAP) this.touching = false;
    note(shows);
    const last = this.touches.at(-1);
    if (last) {
      last.most = Math.max(last.most, read);
      if (this.trips.some((t, who) => t && who !== last.who)) this.other = true;
      if (this.touching) last.felt = Math.max(last.felt, read, this.other ? 0 : now); // the program may be busy with its answer when the second one lands
      for (const [p, a] of Object.entries(angles)) last.moved[p] = (last.moved[p] ?? 0) + Math.abs(a - (this.was[p] ?? a));
    }
    this.was = { ...angles };
  }
  private leave(who: number, angles: Record<string, number>) { this.trips[who] = null; this.left.push({ who, angles: { ...angles } }); }
}
