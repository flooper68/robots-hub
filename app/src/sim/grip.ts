import * as THREE from "three";
import { placementMatrix, type Mechanism } from "../kinematics/assemble";
import { sample, shapesOf } from "../kinematics/collide";
import type { Placement } from "../projects/types";

/** Closer than this counts as touching, in holes (8 mm). */
const TOUCH = 0.04;
/** The block is let go when a finger is this far off it. */
const OFF = 0.08;
/** 9.81 m/s², in holes. */
const G = 1226;

type Pose = (body: number) => THREE.Matrix4;
/** A part of the robot against a side of the block: which side, and how deep it is in there. */
interface Press { body: number; axis: "x" | "z"; sign: 1 | -1; depth: number }

/**
 * A block that a hand can grip, for the robots without gravity and contact: a prop `block` with `grip: 1`.
 * One finger pushes it along the table. Two, from opposite sides, hold it: it goes where the hand goes, and the
 * finger can't close further. When a finger opens, the block drops straight down. It doesn't tip, slip or hit anything.
 */
export class Grip {
  /** Where the block's middle is, and how it is turned. */
  private now: THREE.Matrix4;
  private rest: THREE.Matrix4;
  private half: THREE.Vector3;
  private held: { by: number; other: Press; offset: THREE.Matrix4 } | null = null;
  private fall = 0;
  private before = new Map<number, THREE.Matrix4>();
  private parts = new Map<number, { pts: THREE.Vector3[]; ball: THREE.Sphere }>();

  constructor(readonly placement: number, placements: Placement[], mech: Mechanism, here: (i: number) => boolean) {
    const p = placements[placement], a = p.args ?? {};
    this.half = new THREE.Vector3(+a.x! / 2, +a.y! / 2, +a.z! / 2);
    this.rest = placementMatrix(p); this.now = this.rest.clone();
    for (const [key, body] of mech.bodyOf) {
      const [i, sub] = key.split(":"), q = placements[+i];
      if (body === mech.root || !here(+i) || q.prop) continue;
      const m = placementMatrix(q), has = this.parts.get(body) ?? { pts: [], ball: new THREE.Sphere() };
      for (const s of shapesOf(q, sub === "main" ? undefined : sub)) has.pts.push(...sample(s).map(v => v.applyMatrix4(m)));
      this.parts.set(body, has);
    }
    for (const x of this.parts.values()) x.ball.setFromPoints(x.pts);
  }

  reset() { this.now.copy(this.rest); this.held = null; this.fall = 0; this.before.clear(); }
  /** From where the block was put to where it is. */
  matrix() { return this.now.clone().multiply(this.rest.clone().invert()); }
  get isHeld() { return this.held !== null; }

  /** How deep a part is in each side of the block; a little below 0 when it only just touches. */
  private presses(body: number, pose: Pose, block: THREE.Matrix4, near = TOUCH): Press[] {
    const { pts, ball } = this.parts.get(body)!, M = pose(body), h = this.half;
    const c = new THREE.Vector3().setFromMatrixPosition(block);
    if (ball.center.clone().applyMatrix4(M).distanceTo(c) > ball.radius + h.length() + near) return [];
    const into = block.clone().invert().multiply(M), v = new THREE.Vector3(), out = new Map<string, Press>();
    for (const p of pts) {
      v.copy(p).applyMatrix4(into);
      const dx = h.x - Math.abs(v.x), dy = h.y - Math.abs(v.y), dz = h.z - Math.abs(v.z);
      if (dy < 0 || dx < -near || dz < -near || (dy < dx && dy < dz)) continue; // beside it, or on top
      const axis = dx < dz ? "x" : "z", sign = v[axis] < 0 ? -1 : 1, depth = Math.min(dx, dz), was = out.get(axis + sign);
      if (!was || depth > was.depth) out.set(axis + sign, { body, axis, sign, depth });
    }
    return [...out.values()];
  }

  /** True when a finger would have to go into the block it holds. */
  blocked(pose: Pose): boolean {
    if (!this.held) return false;
    const { by, other, offset } = this.held;
    return this.presses(other.body, pose, pose(by).clone().multiply(offset)).some(p => p.axis === other.axis && p.sign === other.sign && p.depth > other.depth + 0.01);
  }

  /** After the robot has moved: push the block, take it, carry it or let it fall. */
  step(pose: Pose, dt: number) {
    if (this.held) {
      const { by, other, offset } = this.held;
      this.now.copy(pose(by)).multiply(offset);
      if (!this.presses(other.body, pose, this.now, OFF).some(p => p.axis === other.axis && p.sign === other.sign)) {
        // let go: it stands upright again, turned as it was
        const x = new THREE.Vector3().setFromMatrixColumn(this.now, 0), at = new THREE.Vector3().setFromMatrixPosition(this.now);
        this.now.makeRotationY(Math.atan2(-x.z, x.x)).setPosition(at);
        this.held = null; this.fall = 0;
      }
    }
    if (!this.held) {
      const y = this.now.elements[13];
      if (y > this.half.y) { this.fall += G * dt; this.now.elements[13] = Math.max(this.half.y, y - this.fall * dt); } else { this.fall = 0; this.now.elements[13] = this.half.y; }
      const all = [...this.parts.keys()].flatMap(b => this.presses(b, pose, this.now));
      for (const axis of ["x", "z"] as const) {
        const deepest = (sign: 1 | -1) => all.filter(p => p.axis === axis && p.sign === sign).sort((a, b) => b.depth - a.depth)[0] as Press | undefined;
        const a = deepest(-1), b = deepest(1);
        if (a && b && a.body !== b.body && Math.max(a.depth, b.depth) > 0) {
          // the finger that moves less carries it, the other one squeezes
          const moved = (p: Press) => { const was = this.before.get(p.body); return was ? this.middle().applyMatrix4(was.clone().invert()).applyMatrix4(pose(p.body)).distanceTo(this.middle()) : 0; };
          const [by, other] = moved(a) <= moved(b) ? [a, b] : [b, a];
          this.held = { by: by.body, other, offset: pose(by.body).clone().invert().multiply(this.now) };
          break;
        }
        const push = a && a.depth > 0 ? a.depth : b && b.depth > 0 ? -b.depth : 0;
        if (push) this.now.multiply(new THREE.Matrix4().makeTranslation(axis === "x" ? push : 0, 0, axis === "z" ? push : 0));
      }
    }
    for (const b of this.parts.keys()) this.before.set(b, pose(b).clone());
  }
  private middle() { return new THREE.Vector3().setFromMatrixPosition(this.now); }
}
