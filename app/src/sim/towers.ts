import * as THREE from "three";

/** Tipped by this many degrees it has fallen: nothing gets up again from there. */
const OVER = 45;
/** So many holes lower than it was built, it has gone over the edge. */
const DOWN = 2;

/** Things that stand loose on a robot: how far each one leans, and when it fell. Times are the hub's, in seconds. */
export class Towers {
  /** When each one fell, or null while it stands. */
  fell: (number | null)[];
  /** How far each one leans, in degrees. */
  leans: number[];
  constructor(private readonly built: THREE.Vector3[]) { this.fell = built.map(() => null); this.leans = built.map(() => 0); }

  /** `poses`: where each one has gone from where it was built. */
  step(t: number, poses: THREE.Matrix4[]) {
    poses.forEach((M, k) => {
      const up = new THREE.Vector3(0, 1, 0).transformDirection(M);
      this.leans[k] = THREE.MathUtils.radToDeg(Math.acos(Math.max(-1, Math.min(1, up.y))));
      if (this.fell[k] === null && (this.leans[k] > OVER || this.built[k].y - this.built[k].clone().applyMatrix4(M).y > DOWN)) this.fell[k] = t;
    });
  }

  reset() { this.fell = this.built.map(() => null); this.leans = this.built.map(() => 0); }
}
