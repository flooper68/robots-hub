import * as THREE from "three";
import type { Mechanism, TreeJoint } from "./assemble";

/**
 * Moves a mechanism from its motors' angles. Nothing else is an input:
 * - motor joints turn by the motor angle (positive = clockwise looking at the rotor face, like the real motors)
 * - gears and racks follow the gear that drives them
 * - wheels touching the floor that are turned by motors move the chassis
 * - free wheels roll with the chassis
 * - slides stop where the rack runs out of teeth; a blocked motor stalls
 * - linkages (loops of joints) close: the free joints in a loop take whatever
 *   values keep every pin in its hole (solved numerically each frame)
 */
export interface MotorAngles { [port: string]: number }

const down = new THREE.Vector3(0, -1, 0);

export class Solver {
  readonly mech: Mechanism;
  /** Current joint value per child body (radians or studs). */
  value = new Map<number, number>();
  /** Body pose in the world, relative to its rest pose in the model. */
  matrix = new Map<number, THREE.Matrix4>();
  /** Chassis pose: pivot position on the floor and heading. */
  chassis = { x: 0, z: 0, yaw: 0 };
  private start = { x: 0, z: 0 };
  /** Straight-line distance the chassis has moved since it was placed (studs). */
  travelled() { return Math.hypot(this.chassis.x - this.start.x, this.chassis.z - this.start.z); }
  private pivot = new THREE.Vector3();
  private drive: { body: number; joint: TreeJoint; r: number; lateral: number; fwd: number }[] = [];
  private free: { body: number; joint: TreeJoint; r: number; lateral: number; fwd: number }[] = [];
  private lastDrive = new Map<number, number>();
  /** Joints with no input of their own that sit in a loop: solved to close it. */
  private passive: TreeJoint[] = [];
  /** Lowest point of every body at rest, for "can't go through the floor". */
  restMinY = new Map<number, number>();

  constructor(mech: Mechanism) {
    this.mech = mech;
    const driveWheels = mech.wheels.filter(w => w.grounded && this.chainHasMotor(w.body));
    if (driveWheels.length) {
      this.pivot.set(0, 0, 0);
      driveWheels.forEach(w => this.pivot.add(w.center));
      this.pivot.divideScalar(driveWheels.length).setY(0);
    }
    this.chassis.x = this.pivot.x; this.chassis.z = this.pivot.z;
    this.start = { x: this.pivot.x, z: this.pivot.z };
    for (const w of mech.wheels) {
      if (!w.grounded) continue;
      const j = mech.jointOfChild.get(w.body);
      if (!j) continue;
      // forward travel of the chassis per radian of wheel turn about the joint axis
      const fwd = -new THREE.Vector3().crossVectors(j.dir, down).x * w.r;
      const entry = { body: w.body, joint: j, r: w.r, lateral: w.center.z - this.pivot.z, fwd };
      (this.chainHasMotor(w.body) ? this.drive : this.free).push(entry);
    }
    // free joints on the way from each loop to the chassis
    const set = new Set<TreeJoint>();
    for (const r of mech.loops) for (const b0 of [r.a, r.b]) {
      for (let j = mech.jointOfChild.get(b0); j; j = mech.jointOfChild.get(j.parent)) if (j.type !== "motor") set.add(j);
    }
    const followers = new Set(mech.couplings.map(c => c.follower));
    this.passive = [...set].filter(j => !followers.has(j.child) && !mech.wheels.some(w => w.body === j.child));
    this.update({});
  }

  private chainHasMotor(body: number) {
    for (let j = this.mech.jointOfChild.get(body); j; j = this.mech.jointOfChild.get(j.parent)) if (j.type === "motor") return true;
    return false;
  }

  /** Move the chassis to a start position (in studs, relative to where it was built). */
  place(dx: number, dz = 0, yaw = 0) {
    this.chassis = { x: this.pivot.x + dx, z: this.pivot.z + dz, yaw };
    this.start = { x: this.chassis.x, z: this.chassis.z };
    this.lastDrive.clear();
  }

  /**
   * Set every joint from the motor angles (degrees) and advance the chassis.
   * Returns the motor angles actually reached (a stalled motor stops short).
   */
  update(motors: MotorAngles): MotorAngles {
    // a linkage follows a big jump (a click on a slider) in small steps, so it stays on the same branch
    const was = this.lastMotors;
    if (was && this.passive.length && this.mech.loops.length) {
      const ports = Object.keys(motors);
      const jump = Math.max(0, ...ports.map(p => Math.abs((motors[p] ?? 0) - (was[p] ?? 0))));
      const n = Math.min(360, Math.ceil(jump / 3));
      for (let k = 1; k < n; k++) this.step(Object.fromEntries(ports.map(p => [p, (was[p] ?? 0) + ((motors[p] ?? 0) - (was[p] ?? 0)) * (k / n)])));
    }
    this.lastMotors = { ...motors };
    return this.step(motors);
  }
  private lastMotors: MotorAngles | null = null;

  private step(motors: MotorAngles): MotorAngles {
    const m = this.mech;
    const reached: MotorAngles = { ...motors };
    // motors
    for (const j of m.joints) {
      if (j.type === "motor") this.value.set(j.child, -THREE.MathUtils.degToRad(motors[j.port ?? ""] ?? 0) * j.sign);
    }
    // gears, belts and racks: each follows a gear whose angle is already known, outward from the motors
    const known = new Set([m.root, ...m.joints.filter(j => j.type === "motor").map(j => j.child)]);
    for (let pass = 0; pass < m.couplings.length + 1; pass++) {
      let moved = false;
      for (const c of m.couplings) {
        if (!known.has(c.driver) || known.has(c.follower)) continue;
        const jd = m.jointOfChild.get(c.driver), jf = m.jointOfChild.get(c.follower);
        if (!jf) continue;
        const ff = Math.sign(c.followerAxis.dot(jf.dir)) || 1;
        const fd = jd ? Math.sign(c.driverAxis.dot(jd.dir)) || 1 : 1;
        const driverAngle = jd ? (this.value.get(c.driver) ?? 0) * fd : 0; // a gear fixed to the frame doesn't turn
        let theta: number;
        if (jd && jd.parent === jf.parent) theta = driverAngle; // both axles in the same frame
        else {
          // a planet: its axle is on a carrier that turns about the driver's frame; it meshes with
          // the driver, so it turns by the driver's angle relative to the carrier (sun and planet)
          const jc = m.jointOfChild.get(jf.parent);
          const frame = jd ? jd.parent : c.driver;
          if (!jc || jc.parent !== frame || !known.has(jf.parent) || c.kind === "rack") continue;
          const carrierAngle = (this.value.get(jf.parent) ?? 0) * (Math.sign(c.driverAxis.dot(jc.dir)) || 1);
          theta = driverAngle - carrierAngle;
        }
        known.add(c.follower); moved = true;
        let s = c.k * theta; // follower motion along / about its own axis
        if (c.kind === "rack") {
          // can't leave the teeth, can't push the carriage through the floor
          let lo = c.slideMin ?? -Infinity, hi = c.slideMax ?? Infinity;
          const minY = this.restMinY.get(c.follower);
          if (minY !== undefined && Math.abs(c.followerAxis.y) > 0.9) {
            if (c.followerAxis.y > 0) lo = Math.max(lo, -minY); else hi = Math.min(hi, minY);
          }
          if (s < lo || s > hi) {
            s = Math.min(hi, Math.max(lo, s));
            const th = s / c.k / fd;
            if (jd) {
              this.value.set(c.driver, th);
              if (jd.type === "motor" && jd.port) reached[jd.port] = -THREE.MathUtils.radToDeg(th * jd.sign);
            }
          }
        }
        const v = s * ff;
        this.value.set(c.follower, v);
      }
      if (!moved) break;
    }
    // chassis from the driven wheels
    if (this.drive.length >= 2) {
      // (two wheels can share a body, e.g. on one axle: keep their history apart)
      const d = this.drive.map((w, i) => {
        const now = this.value.get(w.body) ?? 0;
        const was = this.lastDrive.get(i) ?? now;
        this.lastDrive.set(i, now);
        return { travel: (now - was) * w.fwd, lateral: w.lateral };
      });
      // travel_i = v + ω·z_i  (least squares)
      const n = d.length, sz = d.reduce((a, x) => a + x.lateral, 0), szz = d.reduce((a, x) => a + x.lateral * x.lateral, 0);
      const st = d.reduce((a, x) => a + x.travel, 0), szt = d.reduce((a, x) => a + x.travel * x.lateral, 0);
      const det = n * szz - sz * sz;
      const omega = det ? (n * szt - sz * st) / det : 0;
      const v = (st - omega * sz) / n;
      const yawMid = this.chassis.yaw + omega / 2;
      this.chassis.x += Math.cos(yawMid) * v;
      this.chassis.z -= Math.sin(yawMid) * v;
      this.chassis.yaw += omega;
      // free wheels roll with the chassis
      for (const w of this.free) {
        const travel = v + omega * w.lateral;
        this.value.set(w.body, (this.value.get(w.body) ?? 0) + travel / w.fwd);
      }
    }
    this.poses();
    if (this.passive.length && m.loops.length) { this.closeLoops(); this.poses(); }
    return reached;
  }

  /** Every body's pose from the joint values, parents first. */
  private poses() {
    const m = this.mech;
    const root = new THREE.Matrix4()
      .makeTranslation(this.chassis.x, 0, this.chassis.z)
      .multiply(new THREE.Matrix4().makeRotationY(this.chassis.yaw))
      .multiply(new THREE.Matrix4().makeTranslation(-this.pivot.x, 0, -this.pivot.z));
    this.matrix.set(m.root, root);
    for (const j of m.joints) {
      const parent = this.matrix.get(j.parent) ?? new THREE.Matrix4();
      const v = this.value.get(j.child) ?? 0;
      let J: THREE.Matrix4;
      if (j.type === "prismatic" || j.type === "cylindrical") {
        J = new THREE.Matrix4().makeTranslation(j.dir.x * v, j.dir.y * v, j.dir.z * v);
      } else {
        J = new THREE.Matrix4().makeTranslation(j.p.x, j.p.y, j.p.z)
          .multiply(new THREE.Matrix4().makeRotationAxis(j.dir, v))
          .multiply(new THREE.Matrix4().makeTranslation(-j.p.x, -j.p.y, -j.p.z));
      }
      this.matrix.set(j.child, parent.clone().multiply(J));
    }
    for (const b of m.floating) this.matrix.set(b, new THREE.Matrix4());
  }

  /** How far the loops are from closing, all together (studs): 0 when every pin sits in its hole. */
  loopError() { return Math.hypot(...this.residual([])); }

  /** How far each loop joint is from closing (two numbers per loop: pins stay in their holes). */
  private residual(out: number[]) {
    out.length = 0;
    const pa = new THREE.Vector3(), pb = new THREE.Vector3();
    for (const r of this.mech.loops) {
      pa.copy(r.p).applyMatrix4(this.matrix.get(r.a)!);
      pb.copy(r.p).applyMatrix4(this.matrix.get(r.b)!);
      const d = pa.sub(pb);
      if (r.type === "prismatic" || r.type === "cylindrical") { const dir = r.dir.clone().transformDirection(this.matrix.get(r.b)!); d.sub(dir.multiplyScalar(d.dot(dir))); }
      out.push(d.x, d.y, d.z);
    }
    return out;
  }

  /** Damped Gauss-Newton on the free joints, starting from last frame's values. */
  private closeLoops() {
    const J = this.passive, n = J.length, h = 1e-4;
    const r0: number[] = [], r1: number[] = [];
    for (let it = 0; it < 12; it++) {
      this.residual(r0);
      const err = Math.hypot(...r0);
      if (err < 1e-6) return;
      const m = r0.length;
      const jac: number[][] = [];
      for (let k = 0; k < n; k++) {
        const ch = J[k].child, v = this.value.get(ch) ?? 0;
        this.value.set(ch, v + h); this.poses(); this.residual(r1);
        this.value.set(ch, v);
        jac.push(r1.map((x, i) => (x - r0[i]) / h));
      }
      // (JᵀJ + λI) Δ = −Jᵀ r
      const A = Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => jac[a].reduce((s, x, i) => s + x * jac[b][i], 0) + (a === b ? 1e-6 : 0)));
      const g = Array.from({ length: n }, (_, a) => -jac[a].reduce((s, x, i) => s + x * r0[i], 0));
      const dx = solveLinear(A, g);
      if (!dx) return;
      void m;
      // take the step, or a shorter one, only if it brings the pins closer together
      const was = J.map(j => this.value.get(j.child) ?? 0);
      let t = 1, ok = false;
      for (let tries = 0; tries < 8 && !ok; tries++, t /= 2) {
        for (let k = 0; k < n; k++) this.value.set(J[k].child, was[k] + t * dx[k]);
        this.poses();
        ok = Math.hypot(...this.residual(r1)) < err;
      }
      if (!ok) { J.forEach((j, k) => this.value.set(j.child, was[k])); this.poses(); return; }
    }
  }
}

/** Gaussian elimination with partial pivoting (tiny systems). */
function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}
