import * as THREE from "three";

/** So many holes from its place in the saddle, the figure has fallen off. */
const OFF = 3;
/** Degrees from where it stood at the start: from there on the ride has begun. */
const BEGUN = 2;
/** Degrees a second: slower than this it stands still. */
const STILL = 4;
/** Tipped this many degrees to one side, it counts as having gone over to that side. */
const SIDE = 4;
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
  /** The furthest it has turned, in degrees, to the right (below 0) and to the left, seen from above. A whole turn is 360. */
  turned = { right: 0, left: 0 };
  /** Where it is now. */
  now = { tip: 0, turn: 0 };
  /** When somebody pressed a button. */
  presses: number[] = [];
  /** The longest rest during the ride, in seconds: the bull moved again after it, or somebody pressed. */
  paused = 0;
  /** When it last tipped over to the other side, or when the ride began. */
  swung = 0;
  /** The longest it took to tip over to the other side, before anybody pressed, in seconds. */
  onOneSide = 0;
  private side = 0;
  private down = false;
  private was: { t: number; tip: number; turn: number }[] = [];

  reset() { Object.assign(this, new Saddle()); }

  /** Seconds the figure has been on since the ride began: until it fell off, or until now. */
  stayed(t: number) { return this.began === null ? 0 : (this.fell ?? t) - this.began; }

  /** `on`: where the part it sits on has gone, seen from the root. `rider`: where the figure has gone, seen from that part, and `seat`, its place at rest. */
  step(t: number, on: THREE.Matrix4, rider: THREE.Matrix4, seat: THREE.Vector3, pressed: boolean) {
    const riding = this.began !== null && !this.presses.length, nose = new THREE.Vector3(1, 0, 0).transformDirection(on);
    const tip = THREE.MathUtils.radToDeg(Math.asin(Math.max(-1, Math.min(1, nose.y)))), way = THREE.MathUtils.radToDeg(Math.atan2(-nose.z, nose.x));
    const turn = way + 360 * Math.round((this.now.turn - way) / 360); // it goes on past half a turn
    this.now = { tip, turn };
    this.tipped = { down: Math.min(this.tipped.down, tip), up: Math.max(this.tipped.up, tip) };
    this.turned = { right: Math.min(this.turned.right, turn), left: Math.max(this.turned.left, turn) };
    if (this.began === null && Math.max(Math.abs(tip), Math.abs(turn)) > BEGUN) this.began = this.moved = this.swung = t;
    if (this.fell === null && seat.clone().applyMatrix4(rider).distanceTo(seat) > OFF) this.fell = t;
    const rest = () => { if (riding) this.paused = Math.max(this.paused, t - this.moved); };
    if (pressed && !this.down) { rest(); this.presses.push(t); }
    this.down = pressed;
    this.was.push({ t, tip, turn });
    while (this.was.length > 1 && t - this.was[1].t >= SPAN) this.was.shift();
    const a = this.was[0];
    if (t > a.t && Math.max(Math.abs(tip - a.tip), Math.abs(turn - a.turn)) / (t - a.t) > STILL) { rest(); this.moved = t; }
    const side = Math.abs(tip) < SIDE ? this.side : Math.sign(tip);
    if (side !== this.side && this.began !== null && !this.presses.length) { this.onOneSide = Math.max(this.onOneSide, t - this.swung); this.swung = t; this.side = side; }
  }
}
