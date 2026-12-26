import * as THREE from "three";
import { RACK_SCALE } from "../parts/gears";
import type { Placement } from "../projects/types";
import type { Connector, InternalJoint } from "./connectors";

/**
 * Turns a list of placed parts into a mechanism: rigid bodies and the joints
 * between them, found purely from which connectors line up.
 *
 *   axle in cross hole ............ locked (same body)
 *   pin in round hole ............. hinge about the pin
 *   axle in round hole ............ turns and slides (a bush, gear or wheel
 *                                   next to the hole stops the sliding)
 *   two hinges on different lines . locked
 *   two parallel sliding axles .... slide (prismatic) along them
 *   motor rotor ................... driven hinge (the only inputs)
 *   gear teeth on gear / rack ..... coupled motion
 *   wheel touching the floor ...... rolls
 */

export interface PartSpec {
  connectors: Connector[];
  internal?: InternalJoint[];
  /** Sub-bodies of the part; default ["main"]. */
  bodies?: string[];
  /** The body that is the robot's chassis. */
  root?: boolean;
  /** Only pins, axles and bushes: may be folded into the parts they join. */
  fastener?: boolean;
  /** Rides on the chassis without joints of its own (a belt). */
  ride?: boolean;
  /** A loose thing (a ball): its own body, not an error when nothing holds it. */
  loose?: boolean;
}

export type RelType = "revolute" | "cylindrical" | "prismatic" | "motor";

export interface Relation {
  a: number; b: number; type: RelType;
  p: THREE.Vector3; dir: THREE.Vector3;
  port?: string;
  /** Two beams lying side by side: they can slide only if nothing else holds them. */
  weak?: boolean;
}

export interface TreeJoint extends Relation { parent: number; child: number; sign: 1 | -1 }

export interface GearCoupling {
  /** Body whose joint angle drives the coupling. */
  driver: number;
  /** Body whose joint value follows. */
  follower: number;
  /** follower value = k × driver angle (slide in studs for racks, angle for gears). */
  k: number;
  kind: "rack" | "gear" | "belt";
  /** For racks: limits of the slide (along followerAxis) so the teeth stay meshed. */
  slideMin?: number; slideMax?: number;
  /** k is for a turn about driverAxis moving the follower along / about followerAxis. */
  driverAxis: THREE.Vector3; followerAxis: THREE.Vector3;
  /** Where the driver's and the follower's centres are, at rest. */
  at: THREE.Vector3; to: THREE.Vector3;
}

export interface WheelInfo { body: number; center: THREE.Vector3; axis: THREE.Vector3; r: number; grounded: boolean }
export interface SensorInfo { body: number; pos: THREE.Vector3; dir: THREE.Vector3; placement: number }

export interface Mechanism {
  /** Body id of every (placement, sub-body). Key `${index}:${sub}`. */
  bodyOf: Map<string, number>;
  bodies: number[];
  root: number;
  /** Joints in tree order (parents before children). */
  joints: TreeJoint[];
  jointOfChild: Map<number, TreeJoint>;
  couplings: GearCoupling[];
  wheels: WheelInfo[];
  sensors: SensorInfo[];
  /** Bodies not connected to the chassis at all. */
  floating: number[];
  /** Joints that close a loop (a linkage): kept by the solver, not by the tree. */
  loops: Relation[];
  issues: string[];
  /** The same issues that point at single parts, for screens that name them. */
  faults: { kind: "unfit" | "empty"; parts: number[] }[];
  /** Placement indices in each body. */
  members: Map<number, number[]>;
}

const EPS_LINE = 0.09, EPS_PAR = 0.985;

interface WConn extends Connector { node: number; placement: number; P: THREE.Vector3; A: THREE.Vector3; D?: THREE.Vector3 }

class UF {
  p: number[] = [];
  add() { this.p.push(this.p.length); return this.p.length - 1; }
  find(x: number): number { while (this.p[x] !== x) { this.p[x] = this.p[this.p[x]]; x = this.p[x]; } return x; }
  union(a: number, b: number) { a = this.find(a); b = this.find(b); if (a !== b) this.p[b] = a; return a !== b; }
}

const parallel = (a: THREE.Vector3, b: THREE.Vector3) => Math.abs(a.dot(b)) > EPS_PAR;
function lineDist(p1: THREE.Vector3, a1: THREE.Vector3, p2: THREE.Vector3) {
  const d = p2.clone().sub(p1);
  return d.sub(a1.clone().multiplyScalar(d.dot(a1))).length();
}
const colinear = (p1: THREE.Vector3, a1: THREE.Vector3, p2: THREE.Vector3, a2: THREE.Vector3) => parallel(a1, a2) && lineDist(p1, a1, p2) < EPS_LINE;

export function placementMatrix(p: Placement) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...p.pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0]))),
    new THREE.Vector3(1, 1, 1),
  );
}

export function assemble(placements: Placement[], specOf: (p: Placement) => PartSpec | undefined, include: (i: number) => boolean): Mechanism {
  const uf = new UF();
  const nodeKey = new Map<string, number>();
  const nodePlacement: number[] = [];
  const issues: string[] = [];
  const faults: Mechanism["faults"] = [];
  const conns: WConn[] = [];
  const raw: Relation[] = [];
  let rootNode = -1;
  const fastenerNode = new Set<number>();
  const riders: number[] = [];

  placements.forEach((pl, i) => {
    if (!include(i) || pl.prop) return;
    const spec = specOf(pl);
    const subs = spec?.bodies ?? ["main"];
    const ids: Record<string, number> = {};
    subs.forEach(s => { const n = uf.add(); ids[s] = n; nodeKey.set(`${i}:${s}`, n); nodePlacement[n] = i; if (spec?.fastener) fastenerNode.add(n); });
    if (!spec) return;
    if (spec.root && rootNode < 0) rootNode = ids[subs[0]];
    if (spec.ride) riders.push(ids[subs[0]]);
    const M = placementMatrix(pl);
    const R = new THREE.Matrix3().setFromMatrix4(M);
    for (const c of spec.connectors) {
      const node = ids[c.body ?? "main"] ?? ids[subs[0]];
      conns.push({
        ...c, node, placement: i,
        P: new THREE.Vector3(...c.pos).applyMatrix4(M),
        A: new THREE.Vector3(...c.axis).applyMatrix3(R).normalize(),
        D: c.dir ? new THREE.Vector3(...c.dir).applyMatrix3(R).normalize() : undefined,
      });
    }
    for (const j of spec.internal ?? []) {
      raw.push({ a: ids[j.a], b: ids[j.b], type: j.kind === "motor" ? "motor" : "revolute", p: new THREE.Vector3(...j.pos).applyMatrix4(M), dir: new THREE.Vector3(...j.axis).applyMatrix3(R).normalize(), port: pl.args?.port as string | undefined });
    }
  });

  // without a hub, the first part is the frame
  if (rootNode < 0) { const first = placements.findIndex((pl, i) => include(i) && !pl.prop && specOf(pl)); if (first >= 0) rootNode = nodeKey.get(`${first}:${(specOf(placements[first])?.bodies ?? ["main"])[0]}`)!; }
  riders.forEach(n => rootNode >= 0 && uf.union(rootNode, n));
  // parts with no connectors (cables…) ride on the chassis
  if (rootNode >= 0) placements.forEach((pl, i) => { if (include(i) && !pl.prop && !specOf(pl)) uf.union(rootNode, nodeKey.get(`${i}:main`)!); });

  // --- 1. pins and axles in holes -------------------------------------------
  const males = conns.filter(c => c.kind === "pin" || c.kind === "axle");
  const females = conns.filter(c => c.kind === "hole" || c.kind === "axleHole");
  const maleHits = new Map<WConn, Set<number>>();
  const cylContacts: { m: WConn; f: WConn }[] = [];
  for (const m of males) {
    for (const f of females) {
      if (f.placement === m.placement) continue;
      if (!colinear(m.P, m.A, f.P, f.A)) continue;
      const t = f.P.clone().sub(m.P).dot(m.A);
      const overlap = (m.len ?? 1) / 2 + (f.len ?? 1) / 2 - Math.abs(t);
      if (overlap < 0.2) continue;
      (maleHits.get(m) ?? maleHits.set(m, new Set()).get(m)!).add(f.placement);
      if (m.kind === "axle" && f.kind === "axleHole") uf.union(m.node, f.node);
      else if (m.kind === "pin" && f.kind === "axleHole") faults.push({ kind: "unfit", parts: [m.placement, f.placement] }), issues.push(`A round pin of part #${m.placement} is in a cross-shaped hole of part #${f.placement}; it won't fit.`);
      else if (m.kind === "pin") raw.push({ a: m.node, b: f.node, type: "revolute", p: m.P.clone(), dir: m.A.clone() });
      else cylContacts.push({ m, f });
    }
  }
  for (const m of males) {
    const pl = placements[m.placement];
    if (m.optional || pl.part === "axle" || pl.part === "cable") continue;
    const hits = maleHits.get(m)?.size ?? 0;
    if (hits < 1) faults.push({ kind: "empty", parts: [m.placement] }), issues.push(`Pin #${m.placement} (${pl.part}) isn't in any hole.`);
  }

  // --- 2. axles turning in round holes: does something stop them sliding? ----
  for (const { m, f } of cylContacts) {
    // a bush, gear, wheel or rotor locked onto the axle keeps it from sliding out
    const axleBody = uf.find(m.node);
    // a rail is long and bare: what has round holes on it slides, up to whatever is in the way
    const stopped = !placements[m.placement].args?.rail && conns.some(c => c.kind === "axleHole" && uf.find(c.node) === axleBody && c.placement !== m.placement && c.placement !== f.placement);
    raw.push({ a: m.node, b: f.node, type: stopped ? "revolute" : "cylindrical", p: m.P.clone(), dir: m.A.clone() });
  }

  // --- 2b. beams side by side can slide along each other ----------------------
  const slides = conns.filter(c => c.kind === "slide");
  for (let i = 0; i < slides.length; i++) for (let j = i + 1; j < slides.length; j++) {
    const a = slides[i], b = slides[j];
    if (a.placement === b.placement || !parallel(a.A, b.A)) continue;
    const d = lineDist(a.P, a.A, b.P);
    if (Math.abs(d - 1) > 0.12) continue;
    // overlap along the run
    const t0 = 0, t1 = a.len ?? 0;
    const u0 = b.P.clone().sub(a.P).dot(a.A), u1 = u0 + (b.len ?? 0) * Math.sign(b.A.dot(a.A));
    const overlap = Math.min(t1, Math.max(u0, u1)) - Math.max(t0, Math.min(u0, u1));
    if (overlap < 0.5) continue;
    raw.push({ a: a.node, b: b.node, type: "prismatic", p: a.P.clone(), dir: a.A.clone(), weak: true });
  }

  // --- 3. reduce: lock, fold fasteners, find slides -------------------------
  let rels = raw;
  for (let pass = 0; pass < 5000; pass++) {
    let changed = false;
    rels = rels.map(r => ({ ...r, a: uf.find(r.a), b: uf.find(r.b) })).filter(r => r.a !== r.b);
    // group by pair
    const pairs = new Map<string, Relation[]>();
    for (const r of rels) { const k = r.a < r.b ? `${r.a}-${r.b}` : `${r.b}-${r.a}`; (pairs.get(k) ?? pairs.set(k, []).get(k)!).push(r); }
    const next: Relation[] = [];
    for (const list of pairs.values()) {
      const c = combine(list);
      if (c === "fixed") { uf.union(list[0].a, list[0].b); changed = true; }
      else next.push(c);
    }
    rels = next;
    if (changed) continue;
    // fold a fastener body whose joints all lie on one line into its first neighbour
    const byBody = new Map<number, Relation[]>();
    for (const r of rels) { for (const x of [r.a, r.b]) (byBody.get(x) ?? byBody.set(x, []).get(x)!).push(r); }
    // (the ones between two bodies first: what they join is what a longer one through both belongs to)
    for (const [body, list] of [...byBody].sort((x, y) => x[1].length - y[1].length)) {
      if (body === uf.find(rootNode)) continue;
      const nodes = nodePlacement.map((_, n) => n).filter(n => uf.find(n) === body);
      if (!nodes.every(n => fastenerNode.has(n))) continue;
      if (list.some(r => r.type === "motor" || r.type === "prismatic")) continue;
      const l0 = list[0];
      if (!list.every(r => colinear(r.p, r.dir, l0.p, l0.dir))) continue;
      const other = (r: Relation) => (r.a === body ? r.b : r.a);
      const with_ = new Set(list.map(other)), ties = (r: Relation) => rels.filter(q => !list.includes(q) && ((q.a === other(r) && with_.has(q.b)) || (q.b === other(r) && with_.has(q.a)))).length;
      const la = list.reduce((x, y) => (ties(y) > ties(x) ? y : x)), anchor = other(la);
      for (const r of list) {
        if (r === la) continue;
        const type: RelType = la.type === "cylindrical" || r.type === "cylindrical" ? "cylindrical" : "revolute";
        rels.push({ a: anchor, b: other(r), type, p: la.p, dir: la.dir });
      }
      rels = rels.filter(r => !list.includes(r));
      uf.union(anchor, body);
      changed = true;
      break;
    }
    if (changed) continue;
    // two bodies sliding the same way on a common body, hinged to each other, can't turn: lock them
    const prism = rels.filter(r => r.type === "prismatic");
    for (const r of rels) {
      if (r.type !== "revolute" && r.type !== "cylindrical") continue;
      const slideOf = (x: number) => prism.filter(p => p.a === x || p.b === x).map(p => ({ other: p.a === x ? p.b : p.a, dir: p.dir }));
      const sa = slideOf(r.a), sb = slideOf(r.b);
      if (sa.some(x => sb.some(y => x.other === y.other && parallel(x.dir, y.dir) && Math.abs(r.dir.dot(x.dir)) < 0.2))) {
        uf.union(r.a, r.b); changed = true; break;
      }
    }
    if (!changed) break;
  }

  // --- 4. bodies --------------------------------------------------------------
  const bodyOf = new Map<string, number>();
  const members = new Map<number, number[]>();
  nodeKey.forEach((n, k) => {
    const b = uf.find(n); bodyOf.set(k, b);
    const pi = +k.split(":")[0];
    const m = members.get(b) ?? members.set(b, []).get(b)!;
    if (!m.includes(pi)) m.push(pi);
  });
  const bodies = [...members.keys()];
  const root = rootNode >= 0 ? uf.find(rootNode) : bodies[0];
  rels = rels.map(r => ({ ...r, a: uf.find(r.a), b: uf.find(r.b) })).filter(r => r.a !== r.b);

  // --- 5. spanning tree from the chassis ----------------------------------------
  const joints: TreeJoint[] = [];
  const jointOfChild = new Map<number, TreeJoint>();
  const seen = new Set([root]);
  const queue = [root];
  const used = new Set<Relation>();
  while (queue.length) {
    const b = queue.shift()!;
    for (const r of rels) {
      if (r.a !== b && r.b !== b) continue;
      const child = r.a === b ? r.b : r.a;
      if (seen.has(child)) continue;
      used.add(r);
      seen.add(child); queue.push(child);
      // motor joints are defined housing (a) → rotor (b); flip the sign if we walk them backwards
      const j: TreeJoint = { ...r, parent: b, child, sign: r.type === "motor" && r.a !== b ? -1 : 1 };
      joints.push(j); jointOfChild.set(child, j);
    }
  }
  const floating = bodies.filter(b => !seen.has(b));
  const loops = rels.filter(r => !used.has(r) && seen.has(r.a) && seen.has(r.b) && (r.type === "revolute" || r.type === "prismatic" || r.type === "cylindrical"));
  floating.filter(b => !members.get(b)!.every(i => specOf(placements[i])?.loose))
    .forEach(b => issues.push(`Parts ${members.get(b)!.map(i => "#" + i).join(", ")} aren't connected to the robot.`));

  // --- 6. gears, wheels, sensors ---------------------------------------------
  const find = (c: WConn) => uf.find(c.node);
  const couplings: GearCoupling[] = [];
  const gears = conns.filter(c => c.kind === "gear");
  const racks = conns.filter(c => c.kind === "rack");
  for (const g of gears) {
    for (const rk of racks) {
      const gb = find(g), rb = find(rk);
      if (gb === rb || !rk.D) continue;
      // gear axis must be perpendicular to the rack's run and its tooth direction
      if (Math.abs(g.A.dot(rk.D)) > 0.05 || Math.abs(g.A.dot(rk.A)) > 0.05) continue;
      // rack's pitch line: through rk.P along D; distance from gear centre ≈ r
      const toC = g.P.clone().sub(rk.P);
      const along = toC.dot(rk.D);
      const perp = toC.clone().sub(rk.D.clone().multiplyScalar(along));
      if (Math.abs(perp.length() - (g.r ?? 0)) > 0.12) continue;
      if (Math.abs(g.P.clone().sub(rk.P).dot(g.A)) > 0.6) continue; // same plane
      const len = rk.len ?? 1;
      if (along < -0.1 || along > len + 0.1) continue;
      // contact point velocity for a unit gear turn about its axis, along the rack
      const contact = g.P.clone().sub(perp);
      const v = g.A.clone().cross(contact.clone().sub(g.P));
      const k = v.dot(rk.D) * RACK_SCALE; // one tooth of the gear moves the rack one 3.2 mm tooth
      // rack slides by s ⇒ contact param = along − s, must stay on the teeth
      couplings.push({ driver: gb, follower: rb, k, kind: "rack", slideMin: along - len + 0.3, slideMax: along - 0.3, driverAxis: g.A.clone(), followerAxis: rk.D.clone(), at: g.P.clone(), to: rk.P.clone() });
    }
    for (const g2 of gears) {
      if (g2 === g || find(g2) === find(g)) continue;
      const k = meshRatio(g, g2);
      if (k !== null) couplings.push({ driver: find(g), follower: find(g2), k, kind: "gear", driverAxis: g.A.clone(), followerAxis: g2.A.clone(), at: g.P.clone(), to: g2.P.clone() });
    }
  }
  // belts: the two pulleys at a belt's ends turn the same way
  const pulleys = conns.filter(c => c.kind === "pulley");
  const beltEnds = conns.filter(c => c.kind === "belt");
  const at = (e: WConn) => pulleys.find(p => p.P.distanceTo(e.P) < 0.3 && parallel(p.A, e.A));
  for (let i = 0; i < beltEnds.length; i++) for (let j = 0; j < beltEnds.length; j++) {
    const e1 = beltEnds[i], e2 = beltEnds[j];
    if (i === j || e1.placement !== e2.placement) continue;
    const p1 = at(e1), p2 = at(e2);
    if (!p1 || !p2 || find(p1) === find(p2)) { if (i < j && (!p1 || !p2)) issues.push(`Belt #${e1.placement} isn't on two pulleys.`); continue; }
    // a crossed belt (a figure of eight) turns the second pulley the other way
    const crossed = placements[e1.placement].args?.crossed ? -1 : 1;
    couplings.push({ driver: find(p1), follower: find(p2), k: ((p1.r ?? 1) / (p2.r ?? 1)) * Math.sign(p1.A.dot(p2.A)) * crossed, kind: "belt", driverAxis: p1.A.clone(), followerAxis: p2.A.clone(), at: p1.P.clone(), to: p2.P.clone() });
  }
  const wheels: WheelInfo[] = conns.filter(c => c.kind === "wheel").map(c => ({ body: find(c), center: c.P.clone(), axis: c.A.clone(), r: c.r ?? 1, grounded: Math.abs(c.P.y - (c.r ?? 1)) < 0.2 }));
  const sensors: SensorInfo[] = conns.filter(c => c.kind === "sensor").map(c => ({ body: find(c), pos: c.P.clone(), dir: c.A.clone(), placement: c.placement }));

  return { bodyOf, bodies, root, joints, jointOfChild, couplings, wheels, sensors, floating, loops, issues, faults, members };
}

/**
 * Do two gears mesh, and how fast does the second turn for a turn of the first (about each
 * one's own axis)? Side by side (parallel axes, pitch circles touching) or at a right angle
 * (bevel: axes meet, each gear about the other's pitch radius from where they meet). The ratio
 * comes from the contact point: both gears' teeth move together there.
 */
function meshRatio(g: WConn, h: WConn): number | null {
  const r1 = g.r ?? 1, r2 = h.r ?? 1;
  let q1: THREE.Vector3, q2: THREE.Vector3; // contact point, from each centre
  if (parallel(g.A, h.A)) {
    if (Math.abs(h.P.clone().sub(g.P).dot(g.A)) > 0.6) return null; // same plane
    const d = g.P.distanceTo(h.P);
    if (Math.abs(d - r1 - r2) > 0.12) return null;
    const u = h.P.clone().sub(g.P).normalize();
    q1 = u.clone().multiplyScalar(r1); q2 = u.clone().multiplyScalar(-r2);
  } else if (Math.abs(g.A.dot(h.A)) < 0.05) {
    // where the two axle lines come closest: they must meet
    const w0 = g.P.clone().sub(h.P), b = g.A.dot(h.A), dd = g.A.dot(w0), e = h.A.dot(w0);
    const den = 1 - b * b;
    const s = (b * e - dd) / den, t = (e - b * dd) / den;
    const c1 = g.P.clone().add(g.A.clone().multiplyScalar(s)), c2 = h.P.clone().add(h.A.clone().multiplyScalar(t));
    if (c1.distanceTo(c2) > 0.15) return null;
    const d1 = g.P.distanceTo(c1), d2 = h.P.distanceTo(c1);
    if (Math.abs(d1 - r2) > 0.35 || Math.abs(d2 - r1) > 0.35) return null;
    q1 = h.P.clone().sub(c1).normalize().multiplyScalar(r1);
    q2 = g.P.clone().sub(c1).normalize().multiplyScalar(r2);
  } else return null;
  const v = g.A.clone().cross(q1), w = h.A.clone().cross(q2);
  return v.dot(w) / w.lengthSq();
}

/** Collapse all joints between one pair of bodies into one, or "fixed". */
function combine(all: Relation[]): Relation | "fixed" {
  // beams lying side by side only slide if nothing else joins them
  const strong = all.filter(r => !r.weak);
  const list = strong.length && strong.length < all.length && !all.every(r => r.type === "prismatic" || r.type === "cylindrical") ? strong : all;
  const motor = list.find(r => r.type === "motor");
  const ref = motor ?? list[0];
  const allColinear = list.every(r => colinear(r.p, r.dir, ref.p, ref.dir));
  if (motor) return allColinear ? motor : "fixed";
  if (list.length === 1) return list[0];
  if (allColinear) return { ...ref, type: list.some(r => r.type === "revolute") ? "revolute" : list.every(r => r.type === "prismatic") ? "prismatic" : "cylindrical" };
  const allParallel = list.every(r => parallel(r.dir, ref.dir));
  if (allParallel && list.every(r => r.type === "cylindrical" || r.type === "prismatic")) return { ...ref, type: "prismatic" };
  return "fixed";
}
