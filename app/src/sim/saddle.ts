import * as THREE from "three";

/** So many holes from its place in the saddle, the figure has fallen off. */
const OFF = 3;
/** Degrees from where it stood at the start: from there on the ride has begun. */
const BEGUN = 2;
/** Degrees a second: slower than this it stands still. */
const STILL = 4;
/** Seconds over which the speed is measured. */
const SPAN = 0.1;

/**
 * What a figure in a saddle goes through: how far the part it sits on has tipped and turned, seen from the rest of the
 * robot, and when the figure fell off. Times are the hub's, in seconds.
 */
export class Saddle {
  /** When the ride began, or null. */
  began: number | null = null;
  /** When the figure fell off, or null while it sits there. */
  fell: number | null = null;
  /** When it last moved. */
  moved = 0;
  /** The furthest it has tipped, in degrees: nose down is below 0, nose up above it. */
  tipped = { down: 0, up: 0 };
  /** The furthest it has turned, in degrees, to the right (below 0) and to the left, seen from above. */
  turned = { right: 0, left: 0 };
  /** Where it is now. */
  now = { tip: 0, turn: 0 };
  /** When somebody pressed a button. */
  presses: number[] = [];
  /** The longest it stood still during the ride, before anybody pressed, in seconds. */
  paused = 0;
  private down = false;
  private was: { t: number; tip: number; turn: number }[] = [];

  reset() { Object.assign(this, new Saddle()); }

  /** Seconds the figure has been on since the ride began: until it fell off, or until now. */
  stayed(t: number) { return this.began === null ? 0 : (this.fell ?? t) - this.began; }

  /** `on`: where the part it sits on has gone, seen from the root. `rider`: where the figure has gone, seen from that part, and `seat`, its place at rest. */
  step(t: number, on: THREE.Matrix4, rider: THREE.Matrix4, seat: THREE.Vector3, pressed: boolean) {
    const nose = new THREE.Vector3(1, 0, 0).transformDirection(on);
    const tip = THREE.MathUtils.radToDeg(Math.asin(Math.max(-1, Math.min(1, nose.y)))), turn = THREE.MathUtils.radToDeg(Math.atan2(-nose.z, nose.x));
    this.now = { tip, turn };
    this.tipped = { down: Math.min(this.tipped.down, tip), up: Math.max(this.tipped.up, tip) };
    this.turned = { right: Math.min(this.turned.right, turn), left: Math.max(this.turned.left, turn) };
    if (this.began === null && Math.max(Math.abs(tip), Math.abs(turn)) > BEGUN) this.began = this.moved = t;
    if (this.fell === null && seat.clone().applyMatrix4(rider).distanceTo(seat) > OFF) this.fell = t;
    if (pressed && !this.down) this.presses.push(t);
    this.down = pressed;
    this.was.push({ t, tip, turn });
    while (this.was.length > 1 && t - this.was[1].t >= SPAN) this.was.shift();
    const a = this.was[0];
    if (t > a.t && Math.max(Math.abs(tip - a.tip), Math.abs(turn - a.turn)) / (t - a.t) > STILL) this.moved = t;
    else if (this.began !== null && !this.presses.length) this.paused = Math.max(this.paused, t - this.moved);
  }
}
