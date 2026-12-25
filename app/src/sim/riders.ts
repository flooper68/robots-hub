import * as THREE from "three";
import type { RidersDef, V3 } from "../projects/types";

/** Where a passenger wants to get on and off: the places of the stops in the list. `from` is null while they stay at home. */
export interface Trip { from: number | null; to: number }
/** A step on somebody's way: a place on the ground, or in the vehicle as it was built. */
interface Step { at: V3; inside: boolean }
/** Somebody who is walking: along `way`, `gone` holes so far. At step `sure` they are through the door. Before that they turn back when it shuts or the vehicle leaves. */
interface Walk { what: "on" | "off" | "press"; way: Step[]; gone: number; sure: number; stop: number; hold: number; through?: true }
interface Rider { trip: Trip | null; place: "stop" | "seat" | "out"; seat: number; out: number; walk: Walk | null; yaw: number }

/** How fast they walk (10 cm/s, and three times that when they jump back or hurry to the button), how high they hop in and out, and how many seconds behind each other they use the door. */
const PACE = 12.5, BACK = 3, HOP = 1.6, AFTER = 0.35;
/** How near the door has to stand to a stop, along the road and across it: 2 and 3 cm. */
const ALONG = 2.5, ACROSS = 3.75;
/** How long the vehicle has to stand before anybody moves, and how long a passenger leans on the button. */
const STILL = 0.1, PRESS = 0.4;

/**
 * Passengers who wait at stops, get on when the vehicle stands there with its door open, press the button on the way to
 * their own stop, and get off there. At the last stop everybody gets off. Who wants to go where stays as somebody chose it.
 */
export class Riders {
  trips: Trip[];
  /** Who has gone in or out through the door, and at which stop, in order. */
  was: { who: number; what: "on" | "off"; stop: number }[] = [];
  /** The stops where the vehicle has stood, in order, and those where its door was open too. */
  stood: number[] = [];
  halts: number[] = [];
  /** The stops the button was pressed for. */
  asked: number[] = [];
  /** What everybody wanted when the vehicle first moved. That counts for the whole ride. */
  private plan: Trip[] | null = null;
  private all: Rider[] = [];
  private last: V3 | null = null;
  private still = 0;
  private since = AFTER;
  private body = new THREE.Matrix4();

  constructor(private def: RidersDef) { this.trips = def.list.map(p => ({ ...p.trip })); this.reset(); }

  /** A program starts again: everybody is back at their stop, and keeps their wishes. */
  reset() {
    this.was = []; this.stood = []; this.halts = []; this.asked = []; this.plan = null; this.last = null; this.still = 0; this.since = AFTER; this.body.identity();
    this.all = this.def.list.map(() => ({ trip: null, place: "stop", seat: -1, out: -1, walk: null, yaw: Math.PI / 2 }));
  }
  /** Another place to get on: the next stop, and after the last but one they stay at home. */
  nextFrom(who: number) {
    const t = this.trips[who], end = this.def.stops.length - 1;
    t.from = t.from === null ? 0 : t.from + 1 < end ? t.from + 1 : null;
    if (t.from !== null && t.to <= t.from) t.to = t.from + 1;
  }
  /** Another place to get off: the next stop, and after the last one the first that is possible. */
  nextTo(who: number) { const t = this.trips[who]; if (t.from !== null) t.to = t.to + 1 < this.def.stops.length ? t.to + 1 : t.from + 1; }
  /** Everybody wants to go where they did at first. */
  back() { this.trips = this.def.list.map(p => ({ ...p.trip })); }
  get changed() { return this.trips.some((t, i) => t.from !== this.def.list[i].trip.from || t.to !== this.def.list[i].trip.to); }

  /** What somebody wants on this ride: once the vehicle has moved, or they have set off to get on, a new choice counts from the next start. */
  trip(who: number): Trip { return this.all[who].trip ?? (this.plan ?? this.trips)[who]; }
  /** Has somebody chosen something that counts only from the next start? */
  get later() { return this.trips.some((t, i) => { const now = this.trip(i); return t.from !== now.from || (t.from !== null && t.to !== now.to); }); }
  /** Who is on board now. */
  get aboard() { return this.all.flatMap((r, i) => ((r.place === "seat") !== !!r.walk?.through ? [i] : [])); }
  /** Who still waits at a stop. */
  waiting(stop: number) { return this.all.flatMap((r, i) => (r.place === "stop" && this.trip(i).from === stop ? [i] : [])); }

  /** Where somebody stands now, and which way they face (radians, to the left of the x axis). Null while they stay at home. */
  pose(who: number): { at: THREE.Vector3; yaw: number } | null {
    const r = this.all[who];
    if (r.place === "stop" && this.trip(who).from === null) return null;
    return { at: r.walk ? this.along(r.walk) : this.world(this.rest(who)), yaw: r.yaw };
  }
  private world(s: Step) { const v = new THREE.Vector3(...s.at); return s.inside ? v.applyMatrix4(this.body) : v; }
  /** Where they are when they don't walk. Those at one stop stand in a row, away from the road. */
  private rest(who: number): Step {
    const r = this.all[who], { stops, row, away } = this.def;
    if (r.place === "seat") return { at: this.def.seats[r.seat].at, inside: true };
    const s = stops[r.place === "out" ? r.out : this.trip(who).from ?? 0];
    if (r.place === "out") return { at: [s[0] + away[0] - who * row, s[1], s[2] + away[1]], inside: false };
    return { at: [s[0], s[1], s[2] + row * Math.max(0, this.waiting(this.trip(who).from!).indexOf(who))], inside: false };
  }
  private lengths(way: Step[]) { const p = way.map(s => this.world(s)); return p.slice(1).map((q, i) => q.distanceTo(p[i])); }
  private along(w: Walk) {
    const len = this.lengths(w.way); let left = w.gone, k = 0;
    while (k < len.length - 1 && left > len[k]) left -= len[k++];
    const f = len[k] > 0 ? Math.min(1, left / len[k]) : 1, a = w.way[k], b = w.way[k + 1], p = this.world(a).lerp(this.world(b), f);
    p.y += a.inside !== b.inside ? HOP * Math.sin(Math.PI * f) : 0.18 * Math.abs(Math.sin(w.gone * 1.3));
    return p;
  }

  /** `body` moves the vehicle from where it was built to where it is, `door` is the angle of the door's motor. */
  step(dt: number, body: THREE.Matrix4, door: number) {
    const { stops } = this.def, at = new THREE.Vector3(...this.def.door.at).applyMatrix4(body), now: V3 = [at.x, at.y, at.z];
    this.still = this.last && Math.hypot(now[0] - this.last[0], now[2] - this.last[2]) < 1e-4 ? this.still + dt : 0;
    if (this.last && this.still === 0) this.plan ??= this.trips.map(t => ({ ...t }));
    this.last = now; this.body.copy(body); this.since += dt;
    const here = stops.findIndex(s => Math.abs(at.x - s[0]) <= ALONG && Math.abs(at.z - s[2]) <= ACROSS), stands = this.still >= STILL ? here : -1, open = door >= this.def.door.open ? stands : -1;
    if (stands >= 0 && this.stood[this.stood.length - 1] !== stands) this.stood.push(stands);
    if (open >= 0 && this.halts[this.halts.length - 1] !== open) this.halts.push(open);
    if (open >= 0) this.useDoor(open);
    // the button: whoever wants to get off at the next stop, once the vehicle is on its way there
    const next = stops.findIndex(s => s[0] > at.x + ALONG);
    if (this.still === 0 && next > 0 && here < 0 && !this.asked.includes(next) && !this.all.some(r => r.walk)) {
      const who = this.all.findIndex((r, i) => r.place === "seat" && this.trip(i).to === next);
      if (who >= 0) this.go(who, "press", next);
    }
    this.all.forEach((r, who) => { if (r.walk) this.walk(who, r, r.walk, dt, open); });
  }
  /** One after the other: first those who get off, then those who get on. */
  private useDoor(stop: number) {
    if (this.since < AFTER) return;
    const end = stop === this.def.stops.length - 1, free = (what: Walk["what"]) => !this.all.some(r => r.walk && r.walk.what !== what && !r.walk.through);
    const off = this.all.findIndex((r, i) => r.place === "seat" && !r.walk && (end || this.trip(i).to === stop));
    if (off >= 0) { if (free("off")) this.go(off, "off", stop); return; }
    const on = this.waiting(stop).find(i => !this.all[i].walk);
    if (!end && on !== undefined && free("on")) this.go(on, "on", stop);
  }
  private go(who: number, what: Walk["what"], stop: number) {
    const r = this.all[who], { door, seats, aisle } = this.def, from = this.rest(who), inside = (at: V3): Step => ({ at, inside: true });
    this.since = 0;
    if (what === "press") { r.walk = { what, way: [from, ...seats[r.seat].toButton.map(inside)], gone: 0, sure: 0, stop, hold: PRESS }; return; }
    const s = this.def.stops[stop], step: Step = { at: [s[0], s[1], door.step], inside: false };
    if (what === "on") {
      r.trip = { ...this.trip(who) };
      const taken = this.all.flatMap(o => (o.seat >= 0 && o.place !== "out" ? [o.seat] : [])); r.seat = seats.findIndex((_, i) => !taken.includes(i));
      r.walk = { what, way: [from, step, inside(aisle), inside(seats[r.seat].at)], gone: 0, sure: 2, stop, hold: 0 };
    } else {
      const [ax, az] = this.def.away, out: Step = { at: [s[0] + ax - who * this.def.row, s[1], s[2] + az], inside: false };
      r.walk = { what, way: [from, inside(aisle), step, { at: [out.at[0], s[1], door.step], inside: false }, out], gone: 0, sure: 2, stop, hold: 0 };
    }
  }
  private walk(who: number, r: Rider, w: Walk, dt: number, open: number) {
    const len = this.lengths(w.way), all = len.reduce((a, b) => a + b, 0), before = this.along(w);
    if (w.what === "press") {
      if (w.hold > 0) { w.gone = Math.min(all, w.gone + BACK * PACE * dt); if (w.gone >= all) { if (w.hold === PRESS) this.asked.push(w.stop); w.hold -= dt; } }
      else if ((w.gone -= PACE * dt) <= 0) r.walk = null;
    } else if (!w.through && open !== w.stop) {
      if ((w.gone -= BACK * PACE * dt) <= 0) { r.walk = null; if (w.what === "on") { r.seat = -1; r.trip = null; } }
    } else if ((w.gone += PACE * dt) >= all) {
      r.walk = null; r.place = w.what === "on" ? "seat" : "out"; r.out = w.stop;
    } else if (!w.through && w.gone >= len.slice(0, w.sure).reduce((a, b) => a + b, 0)) {
      // through the door: from here on only what is on this side of it counts, wherever the vehicle goes
      w.through = true; w.way = w.way.slice(w.sure); w.gone = 0; this.was.push({ who, what: w.what, stop: w.stop });
    }
    // they look where they go, and ahead when they stand in the vehicle
    const p = r.walk ? this.along(r.walk) : this.world(this.rest(who)), dx = p.x - before.x, dz = p.z - before.z, ahead = -Math.atan2(this.body.elements[2], this.body.elements[0]);
    if (!r.walk) r.yaw = r.place === "seat" ? ahead : r.place === "out" ? -Math.PI / 2 : Math.PI / 2;
    else if (w.what !== "press" && Math.hypot(dx, dz) > 1e-5) r.yaw = Math.atan2(-dz, dx);
  }
}
