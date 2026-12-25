import * as THREE from "three";
import type { Project } from "../projects/types";
import type { Dynamics } from "./dynamics";

/** Seconds from when the fingers are open until the hand comes, how long it takes from the pile to a point in front of them, and from there in. */
const WAIT = 0.4, CARRY = 0.6, IN = 0.4;

/** An angle from -180 to 180: a finger that has gone once round is where it was. */
const turned = (deg: number) => deg - 360 * Math.round(deg / 360);

/**
 * Somebody who gives a machine the next block. The blocks lie in a pile. When a program has opened the fingers, a hand
 * takes the next one, brings it to its place between them, and holds it there until they have closed under it. When the
 * program ends before that, the hand puts the block back.
 */
export class Loader {
  /** How many blocks have been let go in their place, the ones that were there at the start among them. */
  given = 0;
  /** The block in the hand, how many seconds of its way in it has gone, and where it lay. */
  private held: { i: number; gone: number; pile: THREE.Vector3 } | null = null;
  /** For how long all the fingers have been open. */
  private open = 0;
  constructor(private readonly def: NonNullable<Project["loader"]>) { this.reset(); }

  reset() { this.given = this.def.first; this.held = null; this.open = 0; }

  /** Advance by dt seconds. `at` has the motors' angles in degrees, `working` says whether a program is at work, `robot` is where the robot stands now. */
  step(dt: number, at: Record<string, number>, working: boolean, dyn: Dynamics, robot = new THREE.Matrix4()) {
    const { blocks, closed } = this.def, shut = Object.entries(closed).map(([p, [lo, hi]]) => { const a = turned(at[p]); return a >= lo && a <= hi; });
    if (this.held) {
      const { i, pile } = this.held, gone = this.held.gone = THREE.MathUtils.clamp(this.held.gone + (working ? dt : -dt), 0, CARRY + IN);
      dyn.hold(i, ...this.way(pile, gone, robot));
      const there = working && gone === CARRY + IN && shut.every(Boolean);
      if (there) this.given++;
      if (there || gone === 0) { dyn.letGo(i); this.held = null; this.open = 0; }
      return;
    }
    this.open = working && !shut.some(Boolean) ? this.open + dt : 0;
    if (this.open < WAIT || this.given >= blocks.length) return;
    this.held = { i: blocks[this.given], gone: 0, pile: dyn.propAt(blocks[this.given]) };
  }
  /** Where the hand is after so many seconds, and how far it has turned the block to suit the robot: over to the front of the fingers, then in. */
  private way(pile: THREE.Vector3, t: number, robot: THREE.Matrix4): [THREE.Vector3, THREE.Quaternion] {
    const { place, from } = this.def, to = new THREE.Vector3(...place), front = to.clone().add(new THREE.Vector3(...from)).applyMatrix4(robot), smooth = (x: number) => THREE.MathUtils.smoothstep(x, 0, 1);
    to.applyMatrix4(robot);
    const over = smooth(t / CARRY), turn = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromRotationMatrix(robot), over);
    return [t < CARRY ? pile.clone().lerp(front, over) : front.lerp(to, smooth((t - CARRY) / IN)), turn];
  }
}
