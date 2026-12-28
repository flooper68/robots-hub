import * as THREE from "three";
import type { RoundsDef } from "../projects/types";
import type { Dynamics } from "./dynamics";

/** Seconds the hand takes to carry a ball, and how high above the tray it lets go of it, in holes. */
const CARRY = 0.9, ABOVE = 0.4;
/** Nearer to the middle of the tray than this, in holes, it can't be said on which side of it a ball is. */
const NEAR = 0.05;
/** So far below the tray's middle, in holes, a ball is no longer on it. */
const BELOW = 3;
/** So far from the tray's middle, in holes, a ball is no longer on it either: even the corners of a base plate are nearer. A tipped tray is higher on one side, so a ball on the table can be above its plane. */
const BESIDE = 12;
/** Holes from ball to ball when several lie on the tray at the start. */
const APART = 2.6;
/** So much of a round may be missing: a ball doesn't come to rest exactly where it began, above all behind another ball. */
const SHORT = 0.3;

/** What one ball has done since the start. */
export interface Lap {
  /** How many rounds it has made about the middle of the tray, against the clock seen from above: 1.5 is one and a half. Going back makes it less. */
  turns: number;
  /** When each round was full for the first time, in the hub's seconds. Three tenths of a round may be missing. */
  at: number[];
  /** Since when it has been on the tray, in the hub's seconds: 0 from the start, null when it isn't there. */
  since: number | null;
  /** It has come off the tray, and nobody has taken it off. */
  fell: boolean;
}

/**
 * Balls that go round on a tray, and somebody who puts more of them on it or takes them off, as whoever uses the page
 * chooses. That stays chosen after a new start. The first ball is built on the tray, the others lie beside the robot.
 */
export class Rounds {
  laps: Lap[];
  /** How many balls are to be on the tray. */
  count = 1;
  private hand: { ball: number; from: THREE.Vector3; to: THREE.Vector3 | null; gone: number } | null = null;
  private was: (number | null)[];
  constructor(private readonly def: RoundsDef, private readonly built: THREE.Vector3[], private readonly middle: THREE.Vector3) { this.laps = built.map((_, k) => fresh(k)); this.was = built.map(() => null); }

  /** This many balls on the tray, please. */
  want(count: number) { this.count = Math.max(1, Math.min(this.built.length, count)); }

  /** A new start: everything is where it was built, and as many balls as were chosen lie on the tray in a row. */
  reset(dyn: Dynamics | null) {
    this.laps = this.built.map((_, k) => fresh(k)); this.was = this.built.map(() => null); this.hand = null;
    const first = this.built[0];
    for (let k = 1; dyn && k < this.count; k++) {
      dyn.hold(this.def.balls[k], first.clone().setX(first.x - Math.sign(first.x - this.middle.x) * APART * k), new THREE.Quaternion());
      dyn.letGo(this.def.balls[k]);
      this.laps[k].since = 0;
    }
  }

  /** Advance by dt seconds. `t` is the hub's time, `tray` where the tray has gone from where it was built. */
  step(dt: number, t: number, tray: THREE.Matrix4, dyn: Dynamics) {
    const back = tray.clone().invert(), { balls } = this.def;
    balls.forEach((i, k) => {
      const lap = this.laps[k];
      if (lap.since === null || lap.fell) return;
      const p = dyn.propAt(i).applyMatrix4(back).sub(this.middle);
      if (p.y < -BELOW || p.length() > BESIDE) { lap.fell = true; return; }
      if (Math.hypot(p.x, p.z) < NEAR) return;
      const angle = Math.atan2(-p.z, p.x) / (2 * Math.PI), last = this.was[k];
      if (last !== null) { const by = angle - last; lap.turns += by - Math.round(by); while (lap.turns >= lap.at.length + 1 - SHORT) lap.at.push(t); }
      this.was[k] = angle;
    });
    if (!this.hand) {
      const k = this.laps.findIndex((lap, k) => (lap.since !== null) !== k < this.count);
      if (k < 0) return;
      const on = k < this.count;
      if (!on) { this.laps[k] = fresh(k); this.was[k] = null; } // the hand has it
      this.hand = { ball: k, from: dyn.propAt(balls[k]), to: on ? null : this.built[k], gone: 0 };
    }
    // up first, then over, then down. The tray may tip meanwhile, so the place above its middle moves
    const h = this.hand, s = THREE.MathUtils.smoothstep, g = h.gone = Math.min(1, h.gone + dt / CARRY);
    const to = h.to ?? this.middle.clone().setY(this.built[0].y + ABOVE).applyMatrix4(tray), top = Math.max(h.from.y, to.y) + 3;
    dyn.hold(balls[h.ball], h.from.clone().lerp(to, s(g, 0.3, 0.8)).setY(h.from.y + (top - h.from.y) * s(g, 0, 0.45) + (to.y - top) * s(g, 0.75, 1)), new THREE.Quaternion());
    if (g < 1) return;
    dyn.letGo(balls[h.ball]);
    if (!h.to) this.laps[h.ball].since = t;
    this.hand = null;
  }
}
const fresh = (k: number): Lap => ({ turns: 0, at: [], since: k === 0 ? 0 : null, fell: false });
