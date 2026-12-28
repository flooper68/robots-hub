import * as THREE from "three";
import type { Mechanism, TreeJoint } from "./assemble";
import { couple, type Coupled } from "./couple";

/**
 * Moves a mechanism from its motors' angles. Nothing else is an input:
 * - motor joints turn by the motor angle (positive = clockwise looking at the rotor face, like the real motors)
 * - gears and racks follow the gear that drives them (couple.ts)
 * - wheels touching the floor that are turned by motors move the chassis; a wheel that has been
 *   steered pulls it round
 * - free wheels roll with the chassis
 * - slides stop where the rack runs out of teeth; a blocked motor stalls
 * - linkages (loops of joints) close: the free joints in a loop take whatever
 *   values keep every pin in its hole (solved numerically each frame)
 */
export interface MotorAngles { [port: string]: number }

const down = new THREE.Vector3(0, -1, 0);

const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
interface Roller { body: number; joint: TreeJoint; r: number; lateral: number; fwd: number; centre: THREE.Vector3; axis: THREE.Vector3; steered: boolean }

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
  private drive: Roller[] = [];
  private free: Roller[] = [];
  readonly coupled: Coupled;
  private lastDrive = new Map<number, number>();
  /** Joints with no input of their own that sit in a loop: solved to close it. */
  private passive: TreeJoint[] = [];
  /** Lowest point of every body at rest, for "can't go through the floor". */
  restMinY = new Map<number, number>();

  constructor(mech: Mechanism) {
    this.mech = mech;
    this.coupled = couple(mech);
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
      const steered = this.chain(w.body).some(q => q !== j && Math.abs(q.dir.y) > 0.9 && q.type !== "prismatic");
      const entry = { body: w.body, joint: j, r: w.r, lateral: w.center.z - this.pivot.z, fwd, centre: w.center.clone(), axis: w.axis.clone(), steered };
      (this.chainHasMotor(w.body) ? this.drive : this.free).push(entry);
    }
    // free joints on the way from each loop to the chassis, unless the gears settle them
    const set = new Set<TreeJoint>(), settled = (j: TreeJoint) => this.coupled.gain.has(j.child) && !this.coupled.loose.has(j.child);
    for (const r of mech.loops) for (const b0 of [r.a, r.b]) for (const j of this.chain(b0)) if (j.type !== "motor") set.add(j);
    // gears that a linkage moves come along: their joints and equations join the loop's
    for (let grew = true; grew;) {
      grew = false;
      for (const row of this.coupled.open) {
        const js = [...row.c.keys()].map(c => mech.jointOfChild.get(c)!);
        if (this.meshed.includes(row) || !js.some(j => set.has(j) && !settled(j))) continue;
        this.meshed.push(row); js.forEach(j => j.type !== "motor" && set.add(j)); grew = true;
      }
    }
    this.passive = [...set].filter(j => !settled(j) && !(mech.wheels.some(w => w.body === j.child && w.grounded) && !this.meshed.some(r => r.c.has(j.child))));
    this.update({});
  }

  /** The joints from a body up to the chassis. */
  private chain(body: number) { const out: TreeJoint[] = []; for (let j = this.mech.jointOfChild.get(body); j; j = this.mech.jointOfChild.get(j.parent)) out.push(j); return out; }
  /** Is this wheel's own turning driven: by a motor on its axle, or through gears? */
  private chainHasMotor(body: number) { const j = this.mech.jointOfChild.get(body); return !!j && (j.type === "motor" || (this.coupled.gain.get(body)?.size ?? 0) > 0); }
  /** Equations of gears that are moved by a linkage, solved with it. */
  private meshed: Coupled["open"] = [];
  /** The motor angles last used, in radians by motor joint: where a rack that runs out of teeth stops from. */
  private turned = new Map<number, number>();

  /** How high the chassis stands above where it was built. */
  private up = 0;
  /** Move the chassis to a start position (in studs, relative to where it was built). */
  place(dx: number, dz = 0, yaw = 0, up = 0) {
    this.up = up;
    this.chassis = { x: this.pivot.x + dx, z: this.pivot.z + dz, yaw };
    this.start = { x: this.chassis.x, z: this.chassis.z };
    this.lastDrive.clear();
    this.turned.clear();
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
    // motors, then everything geared to them
    const now = new Map<number, number>(), port = new Map<number, TreeJoint>();
    for (const j of m.joints) if (j.type === "motor") { now.set(j.child, -THREE.MathUtils.degToRad(motors[j.port ?? ""] ?? 0) * j.sign); port.set(j.child, j); }
    const { gain, racks, loose } = this.coupled;
    const settle = (turn: Map<number, number>, j: number) => turn.get(j) ?? [...(gain.get(j) ?? [])].reduce((s, [q, g]) => s + g * (turn.get(q) ?? 0), 0);
    for (const row of racks) {
      if ([...row.c.keys()].some(j => loose.has(j))) continue;
      // can't leave the teeth, can't push the carriage through the floor
      const c = row.coupling, slide = (turn: Map<number, number>) => [...row.c].reduce((s, [j, k]) => s + (m.jointOfChild.get(j)!.type === "prismatic" || m.jointOfChild.get(j)!.type === "cylindrical" ? k * settle(turn, j) : 0), 0);
      let lo = c.slideMin ?? -Infinity, hi = c.slideMax ?? Infinity;
      const minY = this.restMinY.get(c.follower);
      if (minY !== undefined && Math.abs(c.followerAxis.y) > 0.9) { if (c.followerAxis.y > 0) lo = Math.max(lo, -minY); else hi = Math.min(hi, minY); }
      const s = slide(now), stop = Math.min(hi, Math.max(lo, s));
      if (s === stop) continue;
      // the motors that move it get only as far as the teeth do
      const from = new Map([...now].map(([q]) => [q, this.turned.get(q) ?? 0])), s0 = slide(from), t = Math.abs(s - s0) < 1e-9 ? 0 : Math.max(0, Math.min(1, (stop - s0) / (s - s0)));
      const moves = new Set([...row.c.keys()].flatMap(j => (now.has(j) ? [j] : [...(gain.get(j)?.keys() ?? [])])));
      for (const q of moves) {
        const v = from.get(q)! + (now.get(q)! - from.get(q)!) * t, j = port.get(q)!;
        now.set(q, v);
        if (j.port) reached[j.port] = -THREE.MathUtils.radToDeg(v * j.sign);
      }
    }
    now.forEach((v, q) => { this.value.set(q, v); this.turned.set(q, v); });
    const looped = new Set(this.passive.map(j => j.child));
    for (const j of gain.keys()) if (!looped.has(j)) this.value.set(j, settle(now, j));
    this.poses();
    if (this.passive.length && (m.loops.length || this.meshed.length)) { this.closeLoops(); this.poses(); }
    if (this.drive.length && (this.drive.length >= 2 || this.free.some(w => w.steered) || this.drive[0].steered)) { this.roll(); this.poses(); }
    return reached;
  }

  /**
   * Move the chassis by what its wheels did since last time: a driven wheel moves it by its turn, and no
   * driven or steered wheel slides sideways. The best fit of (forward, sideways, turn) to all of them.
   */
  private roll() {
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], g = [0, 0, 0];
    const add = (row: number[], want: number, weight: number) => { for (let i = 0; i < 3; i++) { g[i] += weight * row[i] * want; for (let j = 0; j < 3; j++) A[i][j] += weight * row[i] * row[j]; } };
    const back = this.matrix.get(this.mech.root)!.clone().invert();
    const heading = (w: Roller) => {
      if (!w.steered) return { x: w.centre.x - this.pivot.x, z: w.lateral, a: w.axis };
      const M = back.clone().multiply(this.matrix.get(w.joint.parent)!); // where steering has turned it to
      const c = w.centre.clone().applyMatrix4(M);
      return { x: c.x - this.pivot.x, z: c.z - this.pivot.z, a: w.axis.clone().transformDirection(M) };
    };
    // a point (x, z) of the chassis moves by (vx + ω·z, vz − ω·x) for a turn ω about the vertical
    const along = (x: number, z: number, dx: number, dz: number) => [dx, dz, dx * z - dz * x];
    this.drive.forEach((w, i) => {
      const now = this.value.get(w.body) ?? 0, was = this.lastDrive.get(i) ?? now, h = heading(w);
      this.lastDrive.set(i, now); // (two wheels can share a body, e.g. on one axle: keep their history apart)
      const f = new THREE.Vector3().crossVectors(down, h.a).normalize(), rest = new THREE.Vector3().crossVectors(down, w.axis).normalize(); // which way it rolls
      const sign = Math.sign(rest.x * w.fwd) || 1;
      add(along(h.x, h.z, f.x, f.z), sign * Math.abs(w.fwd) * (now - was) * 1, 1);
      add(along(h.x, h.z, h.a.x, h.a.z), 0, 4);
    });
    for (const w of this.free) if (w.steered) { const h = heading(w); add(along(h.x, h.z, h.a.x, h.a.z), 0, 4); }
    for (let i = 0; i < 3; i++) A[i][i] += 1e-9;
    const d = solveLinear(A, g);
    if (!d) return;
    const [vx, vz, omega] = d, yaw = this.chassis.yaw + omega / 2, c = Math.cos(yaw), n = Math.sin(yaw);
    this.chassis.x += c * vx + n * vz; this.chassis.z += -n * vx + c * vz; this.chassis.yaw += omega;
    // free wheels roll with the chassis
    const turn = new Map<number, number[]>(); // two wheels locked to one axle turn together
    for (const w of this.free) {
      const h = heading(w), f = new THREE.Vector3().crossVectors(down, h.a).normalize(), rest = new THREE.Vector3().crossVectors(down, w.axis).normalize();
      const r = along(h.x, h.z, f.x, f.z), travel = r[0] * vx + r[1] * vz + r[2] * omega;
      (turn.get(w.body) ?? turn.set(w.body, []).get(w.body)!).push(travel / ((Math.sign(rest.x * w.fwd) || 1) * Math.abs(w.fwd)));
    }
    for (const [b, t] of turn) this.value.set(b, (this.value.get(b) ?? 0) + t.reduce((s, x) => s + x, 0) / t.length);
  }

  /** Every body's pose from the joint values, parents first. */
  private poses() {
    const m = this.mech;
    const root = new THREE.Matrix4()
      .makeTranslation(this.chassis.x, this.up, this.chassis.z)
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

  /**
   * Bodies that can still move with every motor held still, as the model stands now: a swinging bar, a
   * linkage with a joint too many. Wheels on the floor don't count.
   */
  freedom(): number[] {
    const held = new Set(this.passive.map(j => j.child)), J = this.passive, h = 1e-4, r0: number[] = [], r1: number[] = [];
    const out = this.mech.joints.filter(j => j.type !== "motor" && !held.has(j.child) && (!this.coupled.gain.has(j.child) || this.coupled.loose.has(j.child)) && !this.mech.wheels.some(w => w.body === j.child && w.grounded)).map(j => j.child);
    if (!J.length) return out;
    this.residual(r0);
    const cols = J.map(j => { const v = this.value.get(j.child) ?? 0; this.value.set(j.child, v + h); this.poses(); this.residual(r1); this.value.set(j.child, v); return r1.map((x, i) => (x - r0[i]) / h); });
    this.poses();
    const rank = (list: number[][]) => {
      const basis: number[][] = [];
      for (const c of list) {
        const a = [...c];
        for (let twice = 0; twice < 2; twice++) for (const b of basis) { const d = a.reduce((s, x, i) => s + x * b[i], 0); for (let i = 0; i < a.length; i++) a[i] -= d * b[i]; }
        const n = Math.hypot(...a);
        if (n > 2e-3) basis.push(a.map(x => x / n));
      }
      return basis.length;
    };
    const all = rank(cols);
    if (all < J.length) J.forEach((j, k) => { if (rank(cols.filter((_, i) => i !== k)) === all) out.push(j.child); });
    return out;
  }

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
      // a pin keeps its line, a slide doesn't turn at all
      const Ma = this.matrix.get(r.a)!, Mb = this.matrix.get(r.b)!;
      if (r.type === "prismatic") { for (const e of AXES) { const x = e.clone().transformDirection(Ma).cross(e.clone().transformDirection(Mb)); out.push(x.x, x.y, x.z); } }
      else { const x = r.dir.clone().transformDirection(Ma).cross(r.dir.clone().transformDirection(Mb)); out.push(x.x, x.y, x.z); }
    }
    for (const row of this.meshed) { let s = 0; row.c.forEach((k, j) => { s += k * (this.value.get(j) ?? 0); }); out.push(s); }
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
