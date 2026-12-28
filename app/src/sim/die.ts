import * as THREE from "three";

/** So long, in the hub's seconds, it has to lie still before it counts as having landed. */
const STILL = 0.15;
/** Slower than this, in holes a second and radians a second, it lies still. */
const SLOW = 0.4;
/** It has to have moved so far, in holes, or turned so far, in radians, before it can land again. */
const AWAY = 2, TURNED = 1;
/** One side points down when it is less than about 11 degrees out of level. */
const FLAT = 0.98;

/** Chances that are the same every time, for a film, a check or a test. */
export const sameChances = (seed = 1) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** One landing: when, in the hub's seconds, and which side was down, or null when it leaned against something. */
export interface Landing { at: number; side: number | null }

/** A cube with a different colour on each side, that somebody or something throws about. */
export class Die {
  /** Every time it came to rest after it had moved. */
  landed: Landing[] = [];
  /** Where somebody has put it at the start: nobody puts a cube down twice in the same way. From 0 to 1. A test or a film gives its own. */
  chance: () => number = Math.random;
  /** Whether it lies still, and which side is down while it does: null when it leans against something. */
  lies = false; side: number | null = null;
  private still = 0;
  private from: { at: THREE.Vector3; turn: THREE.Quaternion } | null = null;
  /** Whether it has moved from where it last lay, and hasn't landed since. */
  away = false;
  reset() { this.landed = []; this.lies = false; this.side = null; this.still = 0; this.from = null; this.away = false; }
  /** Any side down, turned a little, and up to `room` holes to one side. */
  putDown(room: number): { by: THREE.Vector3; turn: THREE.Quaternion } {
    const r = () => this.chance() * 2 - 1, quarter = Math.PI / 2, side = Math.min(5, Math.floor(this.chance() * 6)), up = new THREE.Vector3(0, 1, 0);
    const by = new THREE.Vector3(r() * room, 0, r() * room), about = Math.floor(this.chance() * 4) * quarter + (r() * 8 * Math.PI) / 180;
    const roll = side < 4 ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), side * quarter) : new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), side === 4 ? quarter : -quarter);
    return { by, turn: new THREE.Quaternion().setFromAxisAngle(up, about).multiply(roll) };
  }
  /** Advance by dt seconds. `t` is the hub's time, `pace` how fast its middle goes and `spin` how fast it turns. */
  step(dt: number, t: number, at: THREE.Vector3, turn: THREE.Quaternion, pace: number, spin: number) {
    this.from ??= { at: at.clone(), turn: turn.clone() };
    this.away ||= at.distanceTo(this.from.at) > AWAY || turn.angleTo(this.from.turn) > TURNED;
    this.still = pace < SLOW && spin < SLOW ? this.still + dt : 0;
    this.lies = this.still >= STILL; this.side = this.lies ? down(turn) : null;
    if (!this.away || !this.lies) return;
    this.landed.push({ at: t, side: this.side }); this.from = null; this.away = false;
  }
}
/** Without the physics, as on the building page: the cube lies at the lower end of its cage, and slides over while the cage passes the level. `cage` is how the cage has moved, `middle` its middle and `from` where the cube was built. */
export function sliding(cage: THREE.Matrix4, middle: THREE.Vector3, from: THREE.Vector3): THREE.Matrix4 {
  const out = from.clone().sub(middle), low = -out.clone().normalize().transformDirection(cage).y, over = out.multiplyScalar(Math.max(-1, Math.min(1, low * 4)) - 1);
  return cage.clone().multiply(new THREE.Matrix4().makeTranslation(over));
}

/** The side that points down: 0 and 1 are +x and -x, 2 and 3 +y and -y, 4 and 5 +z and -z. */
export function down(turn: THREE.Quaternion): number | null {
  const d = new THREE.Vector3(0, -1, 0).applyQuaternion(turn.clone().invert()), all = [d.x, -d.x, d.y, -d.y, d.z, -d.z], most = Math.max(...all);
  return most > FLAT ? all.indexOf(most) : null;
}
