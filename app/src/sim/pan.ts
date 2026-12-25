import * as THREE from "three";
import type { Project } from "../projects/types";
import type { Dynamics } from "./dynamics";

/** Seconds a hand takes from the table to the pan or back, how high it lifts above the higher of the two (and above the pan, wherever that swings), in holes, and how far above the pan it lets go. */
const CARRY = 1, LIFT = 3, DROP = 0.08;
/** Slower than this, in degrees a second, a visitor takes the scale and its motors to be at rest. */
const REST = 1.5;

/**
 * Somebody who puts things on the pan of a scale, one at a time, and takes them off again. A hand carries a loose block
 * from its place on the table to the pan. There it lets go, and from then on gravity decides. Visitors do it by themselves while
 * a program reads how the hub leans: they wait until the scale has come to rest. Whoever uses the page can choose what goes on.
 */
export class Pan {
  /** What has been put on the pan, by its place in the list. Null for nothing. */
  on: number | null = null;
  /** Everything that has been put on the pan since the start, one after the other. */
  was: number[] = [];
  private visits = 0;
  private hand: { k: number; gone: number; from: THREE.Vector3; turn: THREE.Quaternion; home: boolean } | null = null;
  private want: number | null | undefined;
  private rest = 0;
  private at: Record<string, number> = {};
  private homes: THREE.Vector3[] | null = null;
  constructor(private readonly def: NonNullable<Project["pan"]>) {}

  reset() { this.on = null; this.was = []; this.visits = 0; this.hand = null; this.want = undefined; this.rest = 0; this.at = {}; this.homes = null; }

  /** What is on the pan or on its way there. */
  get chosen() { return this.hand ? (this.hand.home ? null : this.hand.k) : this.on; }
  /** Put this one on the pan, or take off what is there. Visitors stay away until the next start. */
  put(k: number | null) { this.want = k; }

  /** Advance by dt seconds. `reading`: a program is at work and reads how the hub leans. `at` has the motors' angles, `pan` is where the pan is now and `spin` how fast it turns, in degrees a second. */
  step(dt: number, reading: boolean, at: Record<string, number>, dyn: Dynamics, pan: THREE.Matrix4, spin: number) {
    const { things, place, visitors, wait } = this.def;
    this.homes ??= things.map(t => dyn.propAt(t.at));
    const moving = Object.entries(at).some(([p, a]) => Math.abs(a - (this.at[p] ?? a)) > REST * dt);
    this.at = { ...at };
    this.rest = reading && !this.hand && !moving && spin < REST ? this.rest + dt : 0;
    if (this.hand) {
      const h = this.hand, t = h.gone = Math.min(CARRY, h.gone + dt), s = THREE.MathUtils.smoothstep(t / CARRY, 0, 1);
      // up first, then over, then down: not through the side of the pan.
      const over = THREE.MathUtils.smoothstep(t / CARRY, 0.25, 0.75), up = THREE.MathUtils.smoothstep(t / CARRY, 0, 0.35), down = THREE.MathUtils.smoothstep(t / CARRY, 0.65, 1);
      const there = new THREE.Vector3(...place).add(new THREE.Vector3(0, DROP, 0)).applyMatrix4(pan), to = h.home ? this.homes[h.k] : there;
      const level = new THREE.Quaternion(), end = h.home ? level : new THREE.Quaternion().setFromRotationMatrix(pan);
      const top = Math.max(h.from.y, to.y, there.y) + LIFT;
      dyn.hold(things[h.k].at, h.from.clone().lerp(to, over).setY(h.from.y + (top - h.from.y) * up + (to.y - top) * down), h.turn.clone().slerp(end, s));
      if (t < CARRY) return;
      dyn.letGo(things[h.k].at);
      if (!h.home) { this.on = h.k; this.was.push(h.k); }
      this.hand = null;
      return;
    }
    if (this.want === undefined && this.rest >= wait) {
      if (this.on !== null) this.take(this.on, dyn);
      else if (this.visits < visitors.length) this.bring(visitors[this.visits++], dyn);
    } else if (this.want !== undefined && this.want !== this.on) {
      if (this.on !== null) this.take(this.on, dyn); else this.bring(this.want!, dyn);
    }
  }
  private bring(k: number, dyn: Dynamics) { this.go(k, false, dyn); }
  private take(k: number, dyn: Dynamics) { this.on = null; this.go(k, true, dyn); }
  private go(k: number, home: boolean, dyn: Dynamics) {
    const i = this.def.things[k].at;
    this.hand = { k, home, gone: 0, from: dyn.propAt(i), turn: dyn.propTurn(i) };
  }
}
