import * as THREE from "three";
import type { GearCoupling, Mechanism, TreeJoint } from "./assemble";

/**
 * Gears, belts and racks as equations between joint values.
 *
 * Two meshing gears turn at a fixed ratio *as seen from the part that holds both axles*. When that part
 * itself turns (a planet carrier, a differential's cage), its own turn comes in too. So each mesh is one
 * linear equation  Σ c·value = 0  over the joints between the gears and their holder, and all of them
 * together say how far every joint moves for a turn of each motor: one matrix, worked out once.
 *
 * Joints the motors don't settle on their own are left open: `open` ones that sit in a linkage are
 * found together with it (Solver.closeLoops); the rest share the motion evenly, as a differential
 * does when both its wheels are free.
 */
export interface Row { c: Map<number, number>; coupling: GearCoupling; rack: boolean }
export interface Coupled {
  /** Child body of a joint → how far it moves (rad or studs) per radian of each motor joint (by its child body). */
  gain: Map<number, Map<number, number>>;
  /** Equations with a joint the motors don't settle by themselves. */
  open: Row[];
  /** Joints in an equation whose value isn't settled by the motors. */
  loose: Set<number>;
  racks: Row[];
  /** Meshes whose gears aren't held at a fixed distance from each other: their teeth would come apart. */
  unheld: GearCoupling[];
  /** Meshes that contradict each other: nothing can turn. */
  locked: boolean;
}

export function couple(m: Mechanism): Coupled {
  const chain = (b: number) => { const out: TreeJoint[] = []; for (let j = m.jointOfChild.get(b); j; j = m.jointOfChild.get(j.parent)) out.push(j); return out; };
  const between = (a: number, b: number) => { const A = chain(a), B = chain(b); return [...A.filter(j => !B.includes(j)), ...B.filter(j => !A.includes(j))]; };
  const turning = (j: TreeJoint) => j.type === "revolute" || j.type === "motor";
  const onAxis = (p: THREE.Vector3, j: TreeJoint) => { const d = p.clone().sub(j.p); return d.addScaledVector(j.dir, -d.dot(j.dir)).length() < 0.05; };
  /** Does a gear's centre keep its place on this body? */
  const holds = (holder: number, gear: number, centre: THREE.Vector3) => between(gear, holder).every(j => turning(j) && onAxis(centre, j));
  const ancestors = (b: number) => [b, ...chain(b).map(j => j.parent)];

  const rows: Row[] = [], unheld: GearCoupling[] = [], done = new Set<string>();
  for (const c of m.couplings) {
    const rack = c.kind === "rack", key = [c.driver, c.follower].sort((a, b) => a - b).join(":") + (rack ? "r" : "");
    if (done.has(key)) continue;
    const row = new Map<number, number>();
    const add = (list: TreeJoint[], sign: number, axis: THREE.Vector3, slide: boolean) => {
      for (const j of list) if (slide ? !turning(j) : turning(j)) { const v = sign * j.dir.dot(axis); if (Math.abs(v) > 1e-6) row.set(j.child, (row.get(j.child) ?? 0) + v); }
    };
    /** + the turn (or slide) of `a` as seen from `b`, about an axis, times k. */
    const relative = (a: number, b: number, axis: THREE.Vector3, k: number, slide = false) => { const A = chain(a), B = chain(b); add(A.filter(j => !B.includes(j)), k, axis, slide); add(B.filter(j => !A.includes(j)), -k, axis, slide); };
    if (rack) {
      const holder = m.jointOfChild.get(c.driver)?.parent ?? c.driver;
      if (between(c.follower, holder).some(j => turning(j))) { unheld.push(c); done.add(key); continue; }
      relative(c.follower, holder, c.followerAxis, 1, true);
      relative(c.driver, holder, c.driverAxis, -c.k);
    } else {
      const holder = [...new Set([...ancestors(c.follower).slice(1), ...ancestors(c.driver).slice(1)])].find(h => holds(h, c.driver, c.at) && holds(h, c.follower, c.to));
      if (holder === undefined) { unheld.push(c); done.add(key); continue; }
      relative(c.follower, holder, c.followerAxis, 1);
      relative(c.driver, holder, c.driverAxis, -c.k);
    }
    done.add(key);
    if (row.size) rows.push({ c: row, coupling: c, rack });
  }

  const motors = m.joints.filter(j => j.type === "motor").map(j => j.child), isMotor = new Set(motors);
  const unknown = [...new Set(rows.flatMap(r => [...r.c.keys()]))].filter(j => !isMotor.has(j)), at = new Map(unknown.map((j, i) => [j, i]));
  const n = unknown.length, k = motors.length;
  // each row: Σ a·x = Σ b·motor. Make the rows orthogonal one after another; what is left of a row is what it adds.
  const basis: { a: number[]; b: number[] }[] = [];
  let locked = false;
  for (const r of rows) {
    const a = new Array<number>(n).fill(0), b = new Array<number>(k).fill(0);
    r.c.forEach((v, j) => { if (isMotor.has(j)) b[motors.indexOf(j)] -= v; else a[at.get(j)!] += v; });
    const size = Math.hypot(...a, ...b);
    for (let twice = 0; twice < 2; twice++) for (const e of basis) { const d = a.reduce((s, v, i) => s + v * e.a[i], 0); if (d) { for (let i = 0; i < n; i++) a[i] -= d * e.a[i]; for (let i = 0; i < k; i++) b[i] -= d * e.b[i]; } }
    const len = Math.hypot(...a);
    if (len < 1e-6 * size) { if (Math.hypot(...b) > 1e-6 * size) locked = true; continue; }
    basis.push({ a: a.map(v => v / len), b: b.map(v => v / len) });
  }
  const gain = new Map<number, Map<number, number>>(), loose = new Set<number>();
  unknown.forEach((j, i) => {
    // settled when no direction left open by the equations has a part along it
    if (1 - basis.reduce((s, e) => s + e.a[i] * e.a[i], 0) > 1e-6) loose.add(j);
    const g = new Map<number, number>();
    motors.forEach((mj, q) => { const v = basis.reduce((s, e) => s + e.a[i] * e.b[q], 0); if (Math.abs(v) > 1e-9) g.set(mj, v); });
    gain.set(j, g);
  });
  return { gain, loose, open: rows.filter(r => [...r.c.keys()].some(j => loose.has(j))), racks: rows.filter(r => r.rack), unheld, locked };
}
