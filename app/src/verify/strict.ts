import * as THREE from "three";
import { assemble, placementMatrix, type Mechanism } from "../kinematics/assemble";
import { Collider, sample, shapesOf, within } from "../kinematics/collide";
import { Solver } from "../kinematics/solve";
import { pitchRadius } from "../parts/gears";
import { FASTENERS } from "../parts/more";
import { SPECS } from "../parts/specs";
import { coloursInSets } from "../library/colours";
import { hasColour, inSets, nameOf, needsPort, shapeKey } from "../plans/parts";
import { joinsWith, mayTouch, overlap, overlapOf, solid, worldConns, type WConn } from "../plans/snap";
import { CABLE_LENGTH, cableLength } from "../projects/route";
import type { Placement } from "../projects/types";
import { grams, TORQUE } from "./weights";

/**
 * Could somebody build this from the two sets, on a real table, and would it work?
 * Everything here is worked out from the parts and where they are, not from what a model says about itself.
 */
export interface Finding { rule: string; level: "error" | "warn"; text: string; parts: number[] }
export interface Sweep { port: string; min: number; max: number }
export interface StrictOptions {
  sweeps: Sweep[];
  /** Moved by gravity and contact: how it moves is tested by running it, not by its joints alone. */
  dynamic?: boolean;
  /** A robot: needs a hub. */
  robot?: boolean;
  /** Bodies (by a part in them) that are meant to swing or slide by hand, or to hang by their own weight. */
  free?: number[];
  /** Light parts a friction pin holds where they are put. */
  still?: number[];
  /** One part of everything that lies or sits loose on the rest, and may fall off. */
  loose?: number[];
}

const V = THREE.Vector3;
const SIDES = 0.35;

export function strict(P: Placement[], o: StrictOptions): Finding[] {
  const out: Finding[] = [], found = new Set<string>();
  const label = (i: number) => `#${i} ${nameOf(P[i])}`;
  const some = (list: number[]) => list.slice(0, 4).map(label).join(", ") + (list.length > 4 ? ` and ${list.length - 4} more` : "");
  const add = (rule: string, text: string, parts: number[] = [], level: Finding["level"] = "error") => { const k = rule + parts.join(); if (!found.has(k)) { found.add(k); out.push({ rule, level, text, parts }); } };
  const mine = (i: number) => !P[i].prop && P[i].part !== "cable";
  const specOf = (p: Placement) => SPECS[p.part]?.(p.args ?? {});
  const mech = assemble(P, specOf, () => true), solver = new Solver(mech);
  const membersOf = (b: number) => (mech.members.get(b) ?? []).filter(mine);
  const naming = (b: number) => some([...membersOf(b)].sort((a, c) => +FASTENERS.has(P[a].part) - +FASTENERS.has(P[c].part)));

  // --- the parts exist, and there are enough of them ----------------------------------
  const byShape = new Map<string, number[]>();
  P.forEach((p, i) => { if (mine(i)) byShape.set(shapeKey(p), [...(byShape.get(shapeKey(p)) ?? []), i]); });
  for (const list of byShape.values()) {
    const have = inSets(P[list[0]]);
    if (have === null) add("kit", `${label(list[0])}: neither set has this part.`, list);
    else if (list.length > have) add("kit", `${list.length} × ${nameOf(P[list[0]]).replace(/ \(.*\)$/, "")}, but the two sets have ${have}.`, list);
  }

  // most shapes come in one colour: a step that asks for another one can't be followed
  P.forEach((p, i) => { const have = mine(i) && p.args?.color ? coloursInSets(p) : []; if (have.length && hasColour(p.part) && !have.some(h => h.hex === String(p.args!.color).toLowerCase())) add("colour", `The sets have no ${nameOf(p)}.`, [i], "warn"); });
  // the thin link's ends are sockets for ball pins, which aren't in the app
  // cross holes on one axle: the parts can only stand at quarter turns to each other
  const ROUNDISH = new Set(["bush", "halfBush", "joiner", "motorL", "motorM", "wheel", "pulley", "gear"]);
  const crosses = P.flatMap((p, i) => !mine(i) || ROUNDISH.has(p.part) ? [] : (SPECS[p.part]?.(p.args ?? {}).connectors ?? []).flatMap((c, _, all) => {
    if (c.kind !== "axleHole") return [];
    const m = placementMatrix(p), a = new THREE.Vector3(...c.axis), at = new THREE.Vector3(...c.pos);
    // a bent beam's cross stands along its own end
    const near = p.part === "bent" ? all.filter(x => x !== c).map(x => new THREE.Vector3(...x.pos).sub(at)).sort((x, y) => x.length() - y.length())[0] : Math.abs(a.x) > 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    return [{ i, p: at.applyMatrix4(m), a: a.transformDirection(m), u: near.transformDirection(m) }];
  }));
  P.forEach((p, k) => {
    if (!mine(k) || p.part !== "axle") return;
    const m = placementMatrix(p), q = new THREE.Vector3().applyMatrix4(m), a = new THREE.Vector3(0, 0, 1).transformDirection(m);
    const on = crosses.filter(h => { const d = h.p.clone().sub(q), t = d.dot(a); return Math.abs(h.a.dot(a)) > 0.98 && Math.abs(t) < +p.args!.length / 2 && d.addScaledVector(a, -t).length() < 0.09; });
    for (const h of on.slice(1)) { const r = ((h.u.angleTo(on[0].u) * 180) / Math.PI) % 90, off = Math.min(r, 90 - r); if (off > 3) add("cross", `${label(on[0].i)} and ${label(h.i)} share an axle, but stand ${off.toFixed(0)}° away from a quarter turn to each other: an axle's cross doesn't allow that.`, [on[0].i, h.i, k]); }
  });
  P.forEach((p, i) => { if (mine(i) && p.part === "link") add("link", `${label(i)}: its ends are sockets for ball pins, so an ordinary pin doesn't hold in them. Use a beam.`, [i]); });

  // weights come from the real parts; a model that only works with a made-up one doesn't work
  P.forEach((p, i) => { if (mine(i) && !p.prop && p.args?.density !== undefined) add("weight", `${label(i)} is given a weight of its own. Parts weigh what they weigh: put a heavier part there.`, [i]); });

  // --- everything is joined ------------------------------------------------------------
  for (const f of mech.faults) add("fit", f.kind === "empty" ? `${label(f.parts[0])} isn't in a hole.` : `${label(f.parts[0])}, a round pin, is in a cross hole of ${label(f.parts[1])}.`, f.parts);
  const mayFall = new Set(o.loose), apart = new Set(mech.floating.filter(b => membersOf(b).some(i => mayFall.has(i))).flatMap(membersOf));
  /** All parts that hang together with this one, by any joint. */
  const figureOf = (part: number) => {
    const set = new Set(mech.floating.filter(b => membersOf(b).includes(part)));
    for (let n = -1; n !== set.size;) { n = set.size; for (const j of mech.joints) if (set.has(j.parent) !== set.has(j.child)) { set.add(j.parent); set.add(j.child); } }
    return new Set([...set].flatMap(membersOf));
  };
  for (const b of mech.floating) if (membersOf(b).length && !membersOf(b).every(i => P[i].part === "ball" || apart.has(i))) add("loose", `Not joined to the rest: ${naming(b)}.`, membersOf(b));
  for (const x of mech.issues) if (/^Belt/.test(x)) add("belt", x);
  const conns = worldConns(P.map(p => p as never)).filter(c => mine(c.part)), touches = new Map<number, { me: WConn; c: WConn; by: number }[]>();
  for (let i = 0; i < conns.length; i++) for (let j = i + 1; j < conns.length; j++) {
    const a = conns[i], b = conns[j];
    if (a.part === b.part || !joinsWith(a.kind, b.kind)) continue;
    const by = overlapOf(a, b);
    if (by < 0.2) continue;
    for (const [me, c] of [[a, b], [b, a]]) (touches.get(me.part) ?? touches.set(me.part, []).get(me.part)!).push({ me, c, by });
  }
  P.forEach((p, i) => {
    if (!mine(i)) return;
    const t = touches.get(i) ?? [], others = new Set(t.map(x => x.c.part));
    if (["pin", "longPin", "smoothPin", "smoothLongPin", "axlePin", "smoothAxlePin", "axlePin3"].includes(p.part) && others.size === 1) add("pin", `${label(i)} is only in ${label([...others][0])}: it joins nothing.`, [i], "warn");
    if (p.part === "axle") {
      if (!others.size) add("fit", `${label(i)} isn't in any hole.`, [i]);
      // an axle needs about a hole of depth in whatever it holds
      for (const x of t) if (x.by < 0.45 && !["bush", "halfBush"].includes(P[x.c.part].part)) add("shallow", `${label(i)} is only ${(x.by * 8).toFixed(0)} mm deep in ${label(x.c.part)}.`, [i, x.c.part]);
    }
    // only friction holds a pin: half in is not in
    else if (/[pP]in/.test(p.part)) for (const x of t) if (x.by < (P[x.c.part].part === "halfBush" ? 0.45 : 0.8)) add("shallow", `${label(i)} is only ${(x.by * 8).toFixed(0)} mm deep in ${label(x.c.part)}.`, [i, x.c.part]);
  });
  // two pins or axles in the same place in one hole
  for (const h of conns.filter(c => c.kind === "hole" || c.kind === "axleHole")) {
    const males = (touches.get(h.part) ?? []).filter(x => x.me === h).map(x => x.c);
    for (let i = 0; i < males.length; i++) for (let j = i + 1; j < males.length; j++) {
      const a = males[i], b = males[j]; if (a.part === b.part) continue;
      const along = (a.len + b.len) / 2 - Math.abs(b.P.clone().sub(a.P).dot(a.A));
      if (along > 0.15) add("sameHole", `${label(a.part)} and ${label(b.part)} are in the same hole of ${label(h.part)}, ${(along * 8).toFixed(0)} mm into each other.`, [a.part, b.part]);
    }
  }

  // --- it can be built in the order of its steps ----------------------------------------------
  const last = Math.max(...P.map((p, i) => (mine(i) ? p.step : 0)));
  for (let k = 1; k < last && !mech.floating.some(b => !membersOf(b).every(i => apart.has(i))); k++) {
    const m = assemble(P, specOf, i => P[i].step <= k), loose = m.floating.flatMap(b => (m.members.get(b) ?? []).filter(mine)).filter(i => P[i].part !== "ball" && !apart.has(i));
    const fresh = loose.filter(i => P[i].step === k);
    // a figure that sits loose grows piece by piece too: at each step the new parts join the older ones, by more than parts that could slide apart
    for (const f of o.loose ?? []) {
      const own = figureOf(f), alone = assemble(P, specOf, i => P[i].step <= k && own.has(i));
      const piece = new Map(alone.bodies.map(b => [b, b])), ties = [...alone.joints.map(j => ({ a: j.parent, b: j.child, weak: j.weak })), ...alone.loops].filter(j => !j.weak);
      for (const { a, b } of ties) { const from = piece.get(b)!, to = piece.get(a)!; piece.forEach((x, body) => { if (x === from) piece.set(body, to); }); }
      const pieces = [...new Set(piece.values())].map(x => alone.bodies.filter(b => piece.get(b) === x).flatMap(b => alone.members.get(b) ?? [])), first = (x: number[]) => Math.min(...x.map(i => P[i].step));
      pieces.sort((x, y) => first(x) - first(y) || y.length - x.length); // the oldest one is what the others have to join
      fresh.push(...pieces.slice(1).flat().filter(i => P[i].step === k));
    }
    if (fresh.length) add("order", `After step ${k} these aren't joined to the rest yet: ${some(fresh)}.`, fresh, o.robot ? "warn" : "error");
  }

  // --- nothing is in the same place as something else -------------------------------------
  const solids = P.map((p, i) => (mine(i) ? solid(p, placementMatrix(p)) : null));
  for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) if (solids[a] && solids[b] && !mayTouch(P[a], P[b]) && overlap(solids[a]!, solids[b]!)) add("overlap", `${label(a)} and ${label(b)} are in the same place.`, [a, b]);
  // axles and pins where there is no hole for them
  P.forEach((p, i) => {
    if (!mine(i) || !FASTENERS.has(p.part) || ["bush", "halfBush", "joiner"].includes(p.part)) return;
    const m = placementMatrix(p), pts = shapesOf(p).flatMap(s => { const L = s.kind === "cyl" ? s.h : 0, n = Math.ceil(L * 8); return Array.from({ length: 2 * n + 1 }, (_, k) => new V(0, 0, -L + 0.08 + ((2 * L - 0.16) * k) / (2 * n)).applyMatrix4(m)); });
    solids.forEach((s, k) => {
      if (!s || k === i || (P[k].part === "gear" && touches.get(i)?.some(t => t.c.part === k))) return;
      const holes = conns.filter(c => c.part === k && (c.kind === "hole" || c.kind === "axleHole") && Math.abs(c.A.dot(new V(0, 0, 1).transformDirection(m))) > 0.98);
      for (const q of pts) {
        const l = q.clone().applyMatrix4(s.inv);
        if (!s.shapes.some(sh => insideBy(sh, l, 0.12))) continue;
        // (the connector block's side holes are blind: there is a wall half a hole in)
        if (holes.some(h => { const d = q.clone().sub(h.P), t = d.dot(h.A); return (P[k].part !== "block3" || Math.abs(t) < 0.62) && d.addScaledVector(h.A, -t).length() < 0.12; })) continue;
        return add("through", `${label(i)} goes through ${label(k)} where it has no hole.`, [i, k]);
      }
    });
  });
  // gears that rub, and gears that nearly mesh
  const gears = P.map((p, i) => ({ p, i })).filter(x => mine(x.i) && x.p.part === "gear").map(x => { const m = placementMatrix(x.p); return { i: x.i, r: pitchRadius(+(x.p.args?.teeth ?? 12)), P: new V().applyMatrix4(m), A: new V(0, 0, 1).transformDirection(m) }; });
  for (let a = 0; a < gears.length; a++) for (let b = a + 1; b < gears.length; b++) {
    const g = gears[a], h = gears[b];
    if (Math.abs(g.A.dot(h.A)) < 0.98) continue;
    const d = h.P.clone().sub(g.P), z = Math.abs(d.dot(g.A)), gap = d.addScaledVector(g.A, -d.dot(g.A)).length() - g.r - h.r;
    if (z > 0.85) continue;
    if (gap < -0.12) add("gears", `${label(g.i)} and ${label(h.i)} run into each other: their axles are ${(-gap * 8).toFixed(1)} mm too close.`, [g.i, h.i]);
    else if (z > 0.15 && gap < 0.12) add("gears", `${label(g.i)} and ${label(h.i)} mesh, but aren't in line: ${(z * 8).toFixed(0)} mm apart along the axles.`, [g.i, h.i], z > 0.45 ? "error" : "warn");
    else if (gap > 0.12 && gap < 0.3) add("gears", `${label(g.i)} and ${label(h.i)} nearly mesh, with ${(gap * 8).toFixed(1)} mm of gap.`, [g.i, h.i], "warn");
  }
  // teeth and cross hole are one piece: a gear can't be turned on its axle to fit
  P.forEach((p, i) => { if (p.part !== "gear" || p.prop) return; const t = 360 / +(p.args?.teeth ?? 12), a = (+(p.args?.phase ?? 0) * 180) / Math.PI % t, off = a > t / 2 ? a - t : a; if (Math.abs(off) > 1) add("teeth", `${label(i)}: its teeth don't fit into the next gear's as it stands. Turned ${off.toFixed(1)}° about its axle, with what is locked to it, they would.`, [i], "warn"); });
  for (const c of solver.coupled.unheld) add("unheld", `Nothing keeps the distance between the gears of ${naming(c.driver)} and ${naming(c.follower)}.`, [...membersOf(c.driver), ...membersOf(c.follower)]);
  if (solver.coupled.locked) add("locked", "The gears work against each other: nothing can turn.");

  // --- things stay where they are: axles in their holes, slides on their rails ------------------
  const at = new Map<string, number>(); mech.bodyOf.forEach((b, k) => at.set(k, b));
  const subOf = (c: WConn) => { const part = P[c.part], spec = specOf(part)!; if (!spec.bodies) return "main"; const M = placementMatrix(part); const own = spec.connectors.find(k => k.kind === c.kind && new V(...k.pos).applyMatrix4(M).distanceTo(c.P) < 1e-6); return own?.body ?? spec.bodies[0]; };
  const bodyOfConn = (c: WConn) => at.get(`${c.part}:${subOf(c)}`)!;
  const hasRotor = new Set(mech.joints.filter(j => j.type === "motor").flatMap(j => [j.child, j.parent])), hinges = new Set<string>(), inHoles = new Map<number, { axis: THREE.Vector3; to: Set<number> }>();
  for (const [part, list] of touches) for (const { me, c } of list) {
    if (me.kind !== "pin" && me.kind !== "axle") continue;
    const a = bodyOfConn(me), b = bodyOfConn(c); if (a === b) continue;
    if (me.kind === "pin") { hinges.add(`${a}:${b}`); hinges.add(`${b}:${a}`); }
    else { const e = inHoles.get(a) ?? inHoles.set(a, { axis: me.A, to: new Set() }).get(a)!; e.to.add(b); }
    void part;
  }
  // an axle in one hole can lean: what it carries needs it held in two places
  for (const b of mech.bodies) {
    if (b === mech.root || hasRotor.has(b) || !membersOf(b).some(i => ["gear", "pulley", "wheel"].includes(P[i].part))) continue;
    const spots = membersOf(b).filter(i => P[i].part === "axle").flatMap(i => (touches.get(i) ?? []).filter(x => x.c.kind === "hole" && bodyOfConn(x.c) !== b).map(x => ({ at: x.c.P.dot(x.me.A), len: x.c.len })));
    if (!spots.length) continue;
    const span = Math.max(...spots.map(s => s.at + s.len / 2)) - Math.min(...spots.map(s => s.at - s.len / 2));
    if (span < 1.4) add("leans", `Its axle is held in one hole only, so it can lean: ${naming(b)}.`, membersOf(b), "warn");
  }
  for (const j of mech.joints) if (!j.weak && j.type === "revolute" && P.some((p, i) => p.part === "turntable" && at.get(`${i}:base`) !== undefined && [j.parent, j.child].includes(at.get(`${i}:base`)!) && [j.parent, j.child].includes(at.get(`${i}:top`)!))) { hinges.add(`${j.parent}:${j.child}`); hinges.add(`${j.child}:${j.parent}`); }
  const solidOfBody = (b: number) => (mech.bodyOf.size ? [...mech.bodyOf].filter(([, x]) => x === b).flatMap(([k]) => { const [i, sub] = k.split(":"); if (!mine(+i)) return []; return shapesOf(P[+i], sub === "main" ? undefined : sub).map(s => ({ i: +i, s, m: placementMatrix(P[+i]) })); }) : []);
  const cacheSolid = new Map<number, ReturnType<typeof solidOfBody>>();
  const bodySolid = (b: number) => cacheSolid.get(b) ?? cacheSolid.set(b, solidOfBody(b)).get(b)!;
  /** Moved a little this way, does a body meet another one? Pins and axles sit in holes, so they don't stop it; only what is on them does. */
  const blocked = (group: number[], d: THREE.Vector3, sideways: boolean) => {
    const shift = new THREE.Matrix4().makeTranslation(d.x, d.y, d.z), others = mech.bodies.filter(b => !group.includes(b));
    for (const b of group) for (const x of bodySolid(b)) {
      const fx = FASTENERS.has(P[x.i].part) && !["bush", "halfBush"].includes(P[x.i].part), pts = sample(x.s, 0.25).map(q => q.applyMatrix4(x.m));
      for (const o of others) for (const y of bodySolid(o)) {
        const fy = FASTENERS.has(P[y.i].part) && !["bush", "halfBush"].includes(P[y.i].part);
        if (!sideways && (fx || fy)) continue;
        const there = shift.clone().multiply(x.m), back = y.m.clone().invert();
        const hit = (pt: THREE.Vector3, inv: THREE.Matrix4, s: typeof y.s) => insideBy(s, pt.clone().applyMatrix4(inv), 0.02);
        const rest = pts.some(q => hit(q, back, y.s));
        if (!rest && pts.some(q => hit(q.clone().add(d), back, y.s))) return true;
        const thereInv = there.clone().invert(), ptsY = sample(y.s, 0.25).map(q => q.applyMatrix4(y.m)), xInv = x.m.clone().invert();
        if (!ptsY.some(q => hit(q, xInv, x.s)) && ptsY.some(q => hit(q, thereInv, x.s))) return true;
      }
    }
    return false;
  };
  for (const [b, e] of inHoles) {
    if (hasRotor.has(b) || b === mech.root) continue;
    if ([...mech.bodies].some(x => hinges.has(`${b}:${x}`))) continue; // a pin holds it
    const ways = [1, -1].filter(s => !blocked([b], e.axis.clone().multiplyScalar(s * 0.6), false));
    if (ways.length) add("slides out", `Can slide out along its axle (${ways.map(s => dirName(e.axis.clone().multiplyScalar(s))).join(" and ")}): ${naming(b)}.`, membersOf(b));
  }
  for (const r of [...mech.joints.map(j => ({ a: j.child, b: j.parent, weak: j.weak, dir: j.dir })), ...mech.loops]) {
    if (!r.weak) continue;
    const [u, w] = across(r.dir), ways = [u, u.clone().negate(), w, w.clone().negate()].filter(d => !blocked([r.a], d.clone().multiplyScalar(SIDES), true));
    if (ways.length) add("not held", `Lies beside its guide, but nothing keeps it there; it can come off ${ways.map(dirName).join(", ")}: ${naming(r.a)}.`, membersOf(r.a));
  }

  // --- bushes take up room too: the general overlap rule leaves them out, because an axle goes through them ------
  const round = ["bush", "halfBush"], bulk = P.map((p, i) => (!mine(i) || (FASTENERS.has(p.part) && !round.includes(p.part)) ? null : { m: placementMatrix(p), inv: placementMatrix(p).invert(), shapes: p.part === "wheel" ? [{ kind: "cyl" as const, c: new V(), r: 1, h: 0.5 }] : shapesOf(p) })); // (a wheel's tyre is wider than its hub: a bush goes in as far as that)
  P.forEach((p, i) => {
    const a = bulk[i]; if (!a || !round.includes(p.part)) return;
    bulk.forEach((b, k) => {
      if (!b || k === i || (round.includes(P[k].part) && k < i)) return;
      const into = (x: typeof a, y: typeof a) => x.shapes.some(s => sample(s, 0.2).some(q => { const w = q.applyMatrix4(x.m).applyMatrix4(y.inv); return y.shapes.some(t => insideBy(t, w, 0.08)); }));
      if (into(a, b) || into(b, a)) add("overlap", `${label(i)} sits inside ${label(k)}.`, [i, k]);
    });
  });

  // --- it stands ---------------------------------------------------------------------------------
  const pts: { p: THREE.Vector3; b: number }[] = [], mass: { c: THREE.Vector3; g: number; b: number }[] = [];
  for (const b of mech.bodies) for (const x of bodySolid(b)) for (const q of sample(x.s, 0.4)) pts.push({ p: q.applyMatrix4(x.m), b });
  P.forEach((p, i) => { if (!mine(i)) return; const all = shapesOf(p).length ? shapesOf(p) : []; const c = all.length ? all.reduce((s, x) => s.add(x.c), new V()).divideScalar(all.length) : new V(); mass.push({ c: c.applyMatrix4(placementMatrix(p)), g: grams(p), b: at.get(`${i}:main`) ?? at.get(`${i}:housing`) ?? at.get(`${i}:base`) ?? mech.root }); });
  const total = mass.reduce((s, m) => s + m.g, 0), pose = (b: number) => solver.matrix.get(b) ?? new THREE.Matrix4();
  const lowest = () => pts.reduce((m, q) => Math.min(m, q.p.clone().applyMatrix4(pose(q.b)).y), Infinity);
  const low = lowest();
  if (low > 0.2) add("floats", `Nothing touches the table: the lowest part is ${(low * 8).toFixed(0)} mm above it.`);
  if (low < -0.08) add("floor", `It goes ${(-low * 8).toFixed(0)} mm into the table as built.`);
  const balance = () => {
    const feet = pts.map(q => q.p.clone().applyMatrix4(pose(q.b))).filter(q => q.y < Math.max(0, low) + 0.12).map(q => [q.x, q.z] as [number, number]);
    const c = mass.reduce((s, m) => s.addScaledVector(m.c.clone().applyMatrix4(pose(m.b)), m.g), new V()).divideScalar(total);
    return insideHull(hull(feet), [c.x, c.z]);
  };
  const steady = balance();
  if (low <= 0.2 && steady < 0.25) add("tips", steady < 0 ? `It falls over: its weight is ${(-steady * 8).toFixed(0)} mm outside its feet.` : `It barely stands: its weight is only ${(steady * 8).toFixed(0)} mm inside its feet.`);

  // --- ports --------------------------------------------------------------------------------------
  const plugs = P.map((p, i) => ({ p, i })).filter(x => mine(x.i) && needsPort(x.p.part)), ports = new Map<string, number>();
  for (const { p, i } of plugs) { const port = String(p.args?.port ?? ""); if (!port) add("port", `${label(i)} has no port.`, [i]); else if (ports.has(port)) add("port", `Port ${port} is used twice.`, [i, ports.get(port)!]); ports.set(port, i); }
  P.forEach((p, i) => { if (p.part === "cable" && p.args?.to) { const n = cableLength(JSON.parse(String(p.args.pts))); if (n > CABLE_LENGTH) add("cable", `The cable to port ${p.args.to} would have to be ${Math.round(n * 0.8)} cm long; they are 25 cm.`, [i], n > CABLE_LENGTH * 1.15 ? "error" : "warn"); } });
  if (o.robot && !P.some(p => p.part === "hub")) add("hub", "A robot needs a hub.");

  // --- it moves, all the way, without hitting itself --------------------------------------------------
  // (on the physics engine floor, balance and load are what the engine is for; here only whether parts run into each other)
  const free = new Set((o.free ?? []).map(i => at.get(`${i}:main`)!));
  const collider = new Collider(mech, P, () => true), moved = new Set<number>();
  let idle: Set<number> | null = null, worst = 0, worstAt = "", tip = Infinity, tipAt = "";
  const loads = new Map<string, number>();
  // on the physics engine a part that is pushed gets out of the way or stops the motor, and is often meant to. What the motor
  // carries and what stands still can't.
  const driven = (i: number) => !P[i].prop && [at.get(`${i}:main`) ?? at.get(`${i}:housing`)].some(b => b !== undefined && (b === mech.root || mech.joints.some(j => j.type === "motor" && j.child === b)));
  const energy = () => mass.reduce((s, m) => s + m.g * m.c.clone().applyMatrix4(pose(m.b)).y, 0);
  for (const s of o.sweeps) {
    const lo = Math.max(s.min, -1080), hi = Math.min(s.max, 1080), others = Object.fromEntries(o.sweeps.filter(x => x !== s).map(x => [x.port, 0]));
    let hit = 0, last = 0, stuck = false;
    for (const [from, to] of [[0, hi], [hi, lo], [lo, 0]]) {
      const n = Math.max(1, Math.ceil(Math.abs(to - from) / 3));
      for (let k = 1; k <= n; k++) {
        const a = from + ((to - from) * k) / n, e0 = energy(), got = solver.update({ ...others, [s.port]: a }), e1 = energy(), where = `at ${s.port} = ${Math.round(a)}°`;
        if (got[s.port] !== undefined && Math.abs(got[s.port] - a) > 0.5) { if (!stuck) o.dynamic || add("runs out", `Motor ${s.port} stops at ${Math.round(got[s.port])}°: the rack runs out of teeth, or something meets the floor. The slider goes to ${a > 0 ? s.max : s.min}°.`, [], "warn"); stuck = true; }
        const step = Math.abs(a - last) * (Math.PI / 180); last = a;
        if (step > 1e-6 && !stuck) loads.set(s.port, Math.max(loads.get(s.port) ?? 0, ((e1 - e0) / step) * 9.81e-3 * 0.8)); // g·stud per radian → N·cm
        const err = solver.loopError(); if (err > worst) { worst = err; worstAt = where; }
        if (k % 4 === 0) {
          for (const b of mech.bodies) { const m = pose(b).elements; if (m.some((v, i) => Math.abs(v - (i % 5 === 0 ? 1 : 0)) > 0.01)) moved.add(b); }
          if (hit < 3) for (const h of collider.check(pose)) { if (o.dynamic && !(driven(h.a) && driven(h.b))) continue; if (hit++ < 3) add("hits", `${label(h.a)} runs into ${label(h.b)} ${where}.`, [h.a, h.b]); }
          if (k % 12 === 0 && !o.dynamic) {
            const l = lowest(); if (l < -0.1) add("floor", `It goes ${(-l * 8).toFixed(0)} mm into the table ${where}.`, []);
            const t = balance(); if (t < tip) { tip = t; tipAt = where; }
            const f = new Set(solver.freedom()); idle = idle === null ? f : new Set([...(idle as Set<number>)].filter(b => f.has(b)));
          }
        }
      }
    }
  }
  if (o.dynamic) return out;
  if (worst > 0.02) add("doesn't close", `The linkage comes apart by ${(worst * 8).toFixed(1)} mm ${worstAt}.`);
  if (steady >= 0.25 && tip < 0.1 && low <= 0.2) add("tips", `It falls over ${tipAt}: its weight is ${(-tip * 8).toFixed(0)} mm outside its feet.`);
  const held = new Set((o.still ?? []).filter(i => frictionHolds(P, i)).map(i => at.get(`${i}:main`)!));
  for (const b of (idle as Set<number> | null) ?? solver.freedom()) if (!free.has(b) && !held.has(b) && membersOf(b).length) add("hangs", `Nothing decides where this is: it swings or slides by itself: ${naming(b)}.`, membersOf(b));
  for (const s of o.sweeps) { const j = mech.joints.find(x => x.type === "motor" && x.port === s.port); if (!j) add("motor", `There is no motor on port ${s.port}.`); }
  if (o.sweeps.length && ![...moved].some(b => membersOf(b).some(i => !FASTENERS.has(P[i].part)))) add("still", "Turning the motors moves nothing.");
  for (const [port, ncm] of loads) { const kind = P.find(p => p.args?.port === port)?.part ?? "motorL", can = TORQUE[kind] ?? 18; if (ncm > can) add("too heavy", `Motor ${port} would need ${ncm.toFixed(0)} N·cm to lift this; it has about ${can}.`); }
  return out;
}

export function insideBy(s: { kind: "box"; c: THREE.Vector3; h: THREE.Vector3 } | { kind: "cyl"; c: THREE.Vector3; r: number; h: number; hollow?: number } | { kind: "sphere"; c: THREE.Vector3; r: number }, p: THREE.Vector3, by: number) {
  if (s.kind === "box") return Math.abs(p.x - s.c.x) < s.h.x - by && Math.abs(p.y - s.c.y) < s.h.y - by && Math.abs(p.z - s.c.z) < s.h.z - by;
  if (s.kind === "cyl") return Math.abs(p.z - s.c.z) < s.h - by && within(s, Math.hypot(p.x - s.c.x, p.y - s.c.y), by);
  return p.distanceTo(s.c) < s.r - by;
}
const across = (d: THREE.Vector3) => { const u = Math.abs(d.y) < 0.9 ? new V(0, 1, 0) : new V(1, 0, 0); u.addScaledVector(d, -u.dot(d)).normalize(); return [u, u.clone().cross(d).normalize()]; };
function dirName(d: THREE.Vector3) {
  const names: [string, THREE.Vector3][] = [["to the right (+x)", new V(1, 0, 0)], ["to the left (−x)", new V(-1, 0, 0)], ["up", new V(0, 1, 0)], ["down", new V(0, -1, 0)], ["to the front (+z)", new V(0, 0, 1)], ["to the back (−z)", new V(0, 0, -1)]];
  return names.sort((a, b) => b[1].dot(d) - a[1].dot(d))[0][0];
}
/** The outline round a set of points on the table. */
export function hull(pts: [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const turn = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => { const h: [number, number][] = []; for (const q of list) { while (h.length >= 2 && turn(h[h.length - 2], h[h.length - 1], q) <= 1e-9) h.pop(); h.push(q); } h.pop(); return h; };
  return [...half(p), ...half([...p].reverse())];
}
/** How far a point is inside an outline; negative when outside. */
export function insideHull(h: [number, number][], p: [number, number]): number {
  if (h.length < 3) return -1;
  let best = Infinity, near = Infinity, out = false;
  h.forEach((a, i) => { const b = h[(i + 1) % h.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); const d = (dx * (p[1] - a[1]) - dy * (p[0] - a[0])) / L; if (d < 0) out = true; best = Math.min(best, d); const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (L * L))); near = Math.min(near, Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t)); });
  return out ? -near : best;
}
export type { Mechanism };

/** A pin with friction ridges in one of its holes holds a part of up to 2 g still, as long as nothing pushes it. */
function frictionHolds(P: Placement[], i: number): boolean {
  if (grams(P[i]) > 2) return false;
  const m = placementMatrix(P[i]), holes = (SPECS[P[i].part]?.(P[i].args ?? {}).connectors ?? []).filter(c => c.kind === "hole").map(c => new THREE.Vector3(...c.pos).applyMatrix4(m));
  // a pin's middle is half a hole from the middle of each part it joins
  return P.some(p => ["pin", "axlePin"].includes(p.part) && holes.some(h => Math.abs(h.distanceTo(new THREE.Vector3(...p.pos)) - 0.5) < 0.05));
}
