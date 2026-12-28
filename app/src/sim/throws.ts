import * as THREE from "three";
import { CARD } from "../kinematics/collide";
import type { Project } from "../projects/types";
import type { Dynamics } from "./dynamics";

/** The ball's radius, in holes. */
const R = 19 / 16;
/** Seconds a ball lies where it came down before the hand comes, how long the hand waits for one that has stopped on the robot, and how long it takes to put a ball back. */
const LIE = 0.6, STOPPED = 1, CARRY = 0.9;
/** The ball is still in its place while it is no farther from there than this, in holes, and it has stopped when it goes slower than `SLOW`, in holes a second. */
const PLACE = 0.6, SLOW = 1;
/** A ball comes down when it is this near to the ground, in holes, or gets there within so many seconds: in slow motion the steps are too short to look only one ahead. */
const NEAR = 0.05, SOON = 1 / 160;
/** A box that is out of its place by less than this, in holes, is left alone. */
const NUDGE = 0.1;

/** Where one ball came down. Distances are in millimetres from the robot's zero line. */
export interface Thrown {
  /** How far from the line it touched the ground, or the bottom of the box. */
  mm: number;
  /** The front and the back of the box at that moment. */
  box: [front: number, back: number];
  /** Whether it is in the box. When the hand takes it out, this stays as it was. */
  in: boolean;
  /** The same place in the picture: x and z on the floor. */
  at: [x: number, z: number];
}

/**
 * A robot that throws a ball, a box that stands in front of it, and somebody who brings the ball back. The hand comes while
 * a program is at work and the arm is out of the way. After a ball has gone into the box, the hand stands the box in the
 * next place. Whoever uses the page can choose a place instead: then the box stays there, also after a new start.
 */
export class Throws {
  /** Every throw since the start, one after the other. */
  list: Thrown[] = [];
  /** How often a motor in `back` has turned forwards past its range since the start: the arm has pushed, with a ball or without one. Swinging back first doesn't count. */
  pushes = 0;
  private pushing = false;
  /** Which of the places the box stands at, or is on its way to. */
  place = 0;
  /** The page has chosen the place, so the box doesn't move after a hit. */
  chosen = false;
  /** Where the hand has put the box. */
  private stands = 0;
  /** The ball has come down and hasn't been fetched. */
  private down = false;
  /** For how long it has lain there, or has stood still on the robot. */
  private lain = 0;
  private hand: { gone: number; ball: THREE.Vector3 | null; box: { from: THREE.Vector3; to: THREE.Vector3 } | null } | null = null;
  constructor(private readonly def: NonNullable<Project["throws"]>, private readonly size: THREE.Vector3, private readonly home: THREE.Vector3, private readonly stood: THREE.Vector3) {}

  /** A new start: the ball is in its place, and the box is where it was built, or at the place that the page has chosen. */
  reset(dyn: Dynamics | null) {
    this.list = []; this.pushes = 0; this.pushing = false; this.down = false; this.lain = 0; this.hand = null; this.stands = 0;
    if (!this.chosen) this.place = 0;
    if (!dyn || !this.place) return;
    dyn.hold(this.def.box, this.spot(), new THREE.Quaternion()); dyn.letGo(this.def.box); this.stands = this.place;
  }

  /** Stand the box at this place and leave it there. Null: it moves on after each hit again. If a ball lies about, the hand takes that away first. */
  stand(k: number | null) { this.chosen = k !== null; if (k !== null) this.place = k; }

  /** Advance by dt seconds. `at` has the motors' angles in degrees, `working` says whether a program is at work. */
  step(dt: number, at: Record<string, number>, working: boolean, dyn: Dynamics) {
    const { ball, box, back } = this.def;
    const free = Object.entries(back).every(([port, [lo, hi]]) => at[port] >= lo && at[port] <= hi);
    const pushing = Object.entries(back).some(([port, [, hi]]) => at[port] > hi);
    if (pushing && !this.pushing && working) this.pushes++;
    this.pushing = pushing;
    // the box is on its way alone and the next ball leaves already: the box is put down at once, or nobody would see where the ball lands
    if (this.hand && !this.hand.ball && dyn.propAt(ball).distanceTo(this.home) > PLACE) this.hand.gone = 1;
    if (this.hand) { this.carry(dt, dyn); return; }
    const p = dyn.propAt(ball), v = dyn.propPace(ball), away = p.distanceTo(this.home) > PLACE, now = this.list[this.list.length - 1];
    const high = p.y - R - (this.inside(p, dyn) ? CARD : 0), falls = Math.max(0, -v.y);
    if (away && !this.down && high < Math.max(NEAR, falls * Math.max(SOON, dt * 1.5))) {
      // where it touches the ground follows from how it flies
      const left = falls > 0 ? Math.max(0, high) / falls : 0, x = p.x + v.x * Math.min(left, 2 * SOON), z = p.z + v.z * Math.min(left, 2 * SOON), front = dyn.propAt(box).x - this.size.x / 2;
      this.list.push({ mm: this.mm(x), box: [this.mm(front), this.mm(front + this.size.x)], in: this.inside(p, dyn), at: [x, z] });
      this.down = true; this.lain = 0;
      return;
    }
    if (this.down) now.in = this.inside(p, dyn);
    this.lain = this.down || (away && v.length() < SLOW) ? this.lain + dt : 0;
    // when the program is over the ball stays where it is, unless the box has to go somewhere else
    const fetch = away && this.lain >= (this.down ? LIE : STOPPED) && free && (working || this.place !== this.stands);
    if (!fetch && (away || this.place === this.stands)) return;
    if (fetch && this.down && now.in && !this.chosen) this.place = (this.place + 1) % this.def.places.length;
    const from = dyn.propAt(box), to = this.spot();
    // a ball may have pushed the box a little: then it goes back as well
    this.hand = { gone: 0, ball: fetch ? p : null, box: from.distanceTo(to) > NUDGE ? { from, to } : null };
    this.stands = this.place; this.down = false; this.lain = 0;
  }

  private mm(x: number) { return (x - this.def.zero) * 8; }
  /** Where the middle of the box belongs. */
  private spot() { return this.stood.clone().setX(this.stood.x + (this.def.places[this.place].mm - this.def.places[0].mm) / 8); }
  private inside(p: THREE.Vector3, dyn: Dynamics) {
    const q = p.clone().sub(dyn.propAt(this.def.box)).applyQuaternion(dyn.propTurn(this.def.box).invert());
    return Math.abs(q.x) < this.size.x / 2 && Math.abs(q.z) < this.size.z / 2 && Math.abs(q.y) < this.size.y / 2 + R;
  }
  /** The ball goes up first, then over, then down into its place. The box is pushed along the floor once the ball is out of it. */
  private carry(dt: number, dyn: Dynamics) {
    const h = this.hand!, t = h.gone = Math.min(1, h.gone + dt / CARRY), smooth = THREE.MathUtils.smoothstep, level = new THREE.Quaternion();
    if (h.ball) {
      const top = this.home.y + 3, up = smooth(t, 0, 0.45), over = smooth(t, 0.3, 0.8), down = smooth(t, 0.75, 1);
      dyn.hold(this.def.ball, h.ball.clone().lerp(this.home, over).setY(h.ball.y + (top - h.ball.y) * up + (this.home.y - top) * down), level);
    }
    if (h.box) dyn.hold(this.def.box, h.box.from.clone().lerp(h.box.to, smooth(t, 0.4, 1)), level);
    if (t < 1) return;
    if (h.ball) dyn.letGo(this.def.ball);
    if (h.box) dyn.letGo(this.def.box);
    this.hand = null;
  }
}
