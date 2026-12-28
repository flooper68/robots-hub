import type RAPIER_NS from "@dimforge/rapier3d-compat";
import * as THREE from "three";
import { placementMatrix, type Mechanism, type TreeJoint } from "../kinematics/assemble";
import { boxSides, dartRings, shapesOf as solidShapes } from "../kinematics/collide";
import { FASTENERS } from "../parts/more";
import type { Placement, Project } from "../projects/types";
import { grams, MOTORS } from "../verify/weights";

type R = typeof RAPIER_NS;
let rapier: Promise<R> | null = null;
/** The physics engine (WebAssembly), loaded once. */
export function loadRapier(): Promise<R> {
  if (!rapier) rapier = import("@dimforge/rapier3d-compat").then(async m => { const R = (m.default ?? m) as R; await R.init(); return R; });
  return rapier;
}

/**
 * Real dynamics for the mechanisms that need it: gravity, contact and friction.
 *
 * Units: 1 = one stud (8 mm), seconds, and a mass unit where a stud-sized cube of
 * plastic weighs 1. Every body starts at its rest pose with its frame at the world
 * origin, so a body's transform is exactly the "rest → now" matrix the kinematic
 * solver produces, and the 3D view draws both the same way.
 *
 * Joints come from the same connections as the kinematic solver (hinges, slides,
 * closed loops). Motors are stiff position servos. Gears and belts are followers
 * driven to the ratio; a clutch gear is a soft one that slips under load.
 * Every part is solid: parts collide with each other and the floor, except that pins and
 * axles pass through the holes of the parts they join.
 */
export const GRAVITY = 9.81 * 1000 / 8; // studs / s²
const DT = 1 / 600;
const G_FLOOR = 0x0001;
const groups = (member: number, filter: number) => (member << 16) | filter;
/** Servo gains: how hard a motor (and a gear follower) pulls toward its target. */
const KP = 40, VMAX = 15, MOTOR_GAIN = 2e5;
/** Motor servo: natural frequency (rad/s) and the most it can twist (a few times what it takes to swing a long beam arm up). */
const W_MOTOR = 40;
/** Within this many radians a second of the speed it wants, a motor pushes less than all it can. */
const SLACK = 0.5;
/** What an open box of cardboard weighs. */
const BOX_GRAMS = 40;
/** What a rolled paper dart weighs, and how it follows its nose: above this speed, in holes a second, the fin turns it round within about so many holes of its way. */
const DART_GRAMS = 4, FLIES = 30, FIN = 4;
const noseOf = (b: RAPIER_NS.RigidBody) => { const r = b.rotation(); return new THREE.Vector3(1, 0, 0).applyQuaternion(new THREE.Quaternion(r.x, r.y, r.z, r.w)); };
/** One unit of mass is a stud of plastic, 0.54 g; so 1 N·cm is 2.9e5 units of torque, and a motor stalls where the real one does. */
/** The edges of a wooden cube are rounded a little: by so much, in holes. */
const ROUND = 0.15;
export const GRAM = 1 / 0.54, NCM = 0.01 / (0.54e-3 * 0.008 * 0.008);
/** What it takes to turn a motor that nobody drives, and how far (radians) it gives before it turns. */
const DRAG = 1 * NCM, STICK = 0.02;
/** Slower than this (rad/s) a motor turned by its own gears drags less. With more, a cart that has stopped would rock to and fro on its tyres. */
const CREEP = 0.2;
/** Slower than this (rad/s) a rubbing pin rubs less. */
const GLIDE = 0.2;
/** How far (radians) a motor's set point may run ahead of its rotor. */
const LEAD = 0.35;
/** A clutch gear slips above a set torque: the real one at about 4 N·cm. */
const T_CLUTCH = 4 * NCM, W_CLUTCH = 200;
/** How far (radians) a clutch gives before it slides. More would wind it up like a spring, and it would let go late when the motor turns back. */
const GIVE = 0.05;
/** Rapier's motor turns the other way round to our joint values: set once, by the test. */
let SIGN = 1;
export const setMotorSign = (s: 1 | -1) => { SIGN = s; };

export interface DynOptions {
  /** Placement indices whose shapes touch each other (and the floor). */
  contact?: Set<number>;
  /** The root body is free (a walker), not bolted to the world. */
  freeRoot?: boolean;
  /** Placement indices of clutch gears: their mesh slips above a small torque. */
  clutch?: Set<number>;
  /** Extra fixed scenery: boxes (centre, half size) that contact parts land on. */
  scenery?: { c: [number, number, number]; h: [number, number, number]; rot?: [number, number, number]; rubs?: number }[];
  friction?: number;
  /** How often the engine goes over all contacts and joints in one step. A ball between two wheels is squeezed and thrown within a few steps: with 8 passes, where it lands depends on the order of the parts. */
  passes?: number;
  /** Where the robot starts (a free root): x, z along the floor, yaw about the vertical. */
  start?: { x?: number; y?: number; z?: number; yaw?: number };
  /** Pins that rub, by placement, and how hard in N·cm. */
  rubs?: [pin: number, by: number][];
}
/** A robot stands freely, at its start. */
export const robotOptions = (p: Project): DynOptions => ({ freeRoot: true, start: p.start, rubs: p.rubs, passes: p.throws ? 16 : undefined });

/**
 * The tread of the 56 and 88 mm tyres is round from side to side: so many mm from the middle, the tyre is so many mm
 * lower (measured on the part's drawing). A disc for each, so it rolls evenly, and something on two wheels can fall over.
 */
const TREAD = [[0.4, 0], [2.8, 0.4], [5.3, 1.3], [7, 2.4]];

/**
 * Colliders for a part, in its own frame: the same solid shapes the collision check uses
 * (src/kinematics/collide.ts), so what the check calls a collision, the physics prevents.
 * A ratchet gear gets one block per tooth, so a pawl can catch on them.
 */
function collidersOf(R: R, p: Placement, sub: string | undefined): { desc: RAPIER_NS.ColliderDesc; at: THREE.Vector3; rot?: THREE.Quaternion }[] {
  const a = p.args ?? {};
  const alongZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2); // Rapier's cylinders are along y
  if (p.part === "gear" && a.ratchet) {
    const T = +a.teeth, r = T / 16;
    const out = [{ desc: R.ColliderDesc.cylinder(0.4, r - 0.2), at: new THREE.Vector3(), rot: alongZ }];
    for (let k = 0; k < T; k++) {
      const th = (k / T) * Math.PI * 2;
      out.push({ desc: R.ColliderDesc.cuboid(0.18, 0.07, 0.4), at: new THREE.Vector3(Math.cos(th) * (r + 0.05), Math.sin(th) * (r + 0.05), 0), rot: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), th) });
    }
    return out;
  }
  if (p.part === "wheel" && +a.d >= 40) return TREAD.map(([half, less]) => ({ desc: R.ColliderDesc.cylinder(half / 8, (+a.d / 2 - less) / 8), at: new THREE.Vector3(), rot: alongZ }));
  return solidShapes(p, sub).map(s => s.kind === "box" ? { desc: R.ColliderDesc.cuboid(s.h.x, s.h.y, s.h.z), at: s.c }
    : s.kind === "cyl" ? { desc: R.ColliderDesc.cylinder(s.h, s.r), at: s.c, rot: alongZ }
    : { desc: R.ColliderDesc.ball(s.r), at: s.c });
}

/** How much room a collider takes. */
function volume(d: RAPIER_NS.ColliderDesc) {
  const s = d.shape as unknown as { halfExtents?: { x: number; y: number; z: number }; halfHeight?: number; radius?: number };
  if (s.halfExtents) return 8 * s.halfExtents.x * s.halfExtents.y * s.halfExtents.z;
  return s.halfHeight !== undefined ? 2 * Math.PI * s.radius! ** 2 * s.halfHeight : (4 / 3) * Math.PI * (s.radius ?? 0) ** 3;
}

export class Dynamics {
  readonly world: RAPIER_NS.World;
  private bodies = new Map<number, RAPIER_NS.RigidBody>();
  private motors: { j: TreeJoint; joint: RAPIER_NS.UnitImpulseJoint; set: number; told: number; can: { hold: number; stall: number; fastest: number }; stalled: boolean; since: number; from: number; dir: number }[] = [];
  private rubbing: { j: TreeJoint; joint: RAPIER_NS.UnitImpulseJoint; most: number }[] = [];
  private clock = 0;
  /** Ports whose motor is jammed right now. */
  stalledPorts() { return Object.fromEntries(this.motors.filter(m => m.j.port).map(m => [m.j.port!, m.stalled])); }
  private followers: { driver: TreeJoint | undefined; driverBody: number; j: TreeJoint; joint: RAPIER_NS.UnitImpulseJoint; k: number; clutch: boolean; prismatic: boolean; slip: number }[] = [];
  private acc = 0;
  /** Body → pose (rest → now). */
  readonly matrix = new Map<number, THREE.Matrix4>();
  private rest: { body: RAPIER_NS.RigidBody; t: THREE.Vector3; q: THREE.Quaternion }[] = [];

  constructor(R: R, mech: Mechanism, placements: Placement[], include: (i: number) => boolean, opts: DynOptions = {}) {
    const W = new R.World({ x: 0, y: -GRAVITY, z: 0 });
    W.timestep = DT;
    this.placed = placements; this.bodyOfPart = part => mech.bodyOf.get(`${part}:main`) ?? -1; this.boxes = R.ColliderDesc.cuboid;
    W.integrationParameters.numSolverIterations = opts.passes ?? 8;
    // more passes in each: a motor and the joint of the light arm it holds have to agree, or the arm gives way far below what the motor can do
    W.integrationParameters.numInternalPgsIterations = 4;
    // contacts are found a little before they touch (thin teeth against a pawl), and pushed apart firmly
    W.integrationParameters.normalizedPredictionDistance = 0.002;
    W.integrationParameters.contact_natural_frequency = 240;
    this.world = W;
    this.kinds = R.RigidBodyType; this.models = R.MotorModel;
    // two things that touch rub with the average of their two numbers: a tyre on the floor 0.9, hard plastic on plastic 0.3,
    // plastic on the floor a little under a half
    const RUBBER = 1.2, FLOOR = 0.6, PLASTIC = opts.friction ?? 0.3;

    // the floor, and any scenery
    W.createCollider(R.ColliderDesc.cuboid(400, 0.5, 400).setTranslation(0, -0.5, 0).setFriction(FLOOR).setCollisionGroups(groups(G_FLOOR, 0xffff)));
    // scenery blocks in the model (ramps, walls) are fixed obstacles, but not what somebody holds: a finger on a button, a card
    const scenery = [...(opts.scenery ?? [])];
    placements.forEach((p, i) => {
      if (p.part !== "block" || p.args?.loose || p.args?.shape || (!p.prop && !include(i))) return;
      const a = p.args ?? {};
      scenery.push({ c: p.pos, h: [+a.x / 2, +a.y / 2, +a.z / 2], rot: p.rot, rubs: a.rubs === undefined ? undefined : +a.rubs });
    });
    for (const s of scenery) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(s.rot ?? [0, 0, 0])));
      W.createCollider(R.ColliderDesc.cuboid(...s.h).setTranslation(...s.c).setRotation(q).setFriction(s.rubs ?? 0.6).setCollisionGroups(groups(G_FLOOR, 0xffff)));
    }

    // where the robot stands at the start (its parts are placed at rest around the origin)
    const st = opts.start ?? {};
    this.startPos = new THREE.Vector3(st.x ?? 0, st.y ?? 0, st.z ?? 0);
    this.startRot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), st.yaw ?? 0);
    this.freeRoot = !!opts.freeRoot;
    // bodies
    const all = [...new Set([...mech.bodies, ...mech.floating])];
    for (const b of all) {
      const fixed = b === mech.root && !opts.freeRoot;
      const desc = fixed ? R.RigidBodyDesc.fixed() : R.RigidBodyDesc.dynamic().setLinearDamping(0.05).setAngularDamping(0.05).setCanSleep(false);
      const body = W.createRigidBody(desc);
      this.bodies.set(b, body);
      this.rest.push({ body, t: new THREE.Vector3(), q: new THREE.Quaternion() });
    }
    // colliders: each part's shapes, placed where the part sits at rest
    // collision groups: bit 0 is the floor, one bit per body. Pins and axles pass through the holes
    // of the bodies they join, so they don't collide with those; every other pair of parts does.
    const all2 = [...this.bodies.keys()], bit = new Map(all2.map((b, k) => [b, 1 << (1 + (k % 15))]));
    const joinedTo = new Map<number, Set<number>>();
    for (const r of [...mech.joints.map(j => ({ a: j.parent, b: j.child })), ...mech.loops]) {
      for (const [x, y] of [[r.a, r.b], [r.b, r.a]]) { if (!joinedTo.has(x)) joinedTo.set(x, new Set()); joinedTo.get(x)!.add(y); }
    }
    const groupOf = (b: number, fastener: boolean) => {
      let filter = 0xffff & ~bit.get(b)!;
      if (fastener) for (const o of joinedTo.get(b) ?? []) filter &= ~bit.get(o)!;
      return groups(bit.get(b)!, filter);
    };
    const withMass = new Set<number>();
    for (const [key, b] of mech.bodyOf) {
      const [si, sub] = key.split(":"), i = +si;
      if (!include(i)) continue;
      const p = placements[i], body = this.bodies.get(b);
      if (!body) continue;
      const M = placementMatrix(p), pq = new THREE.Quaternion().setFromRotationMatrix(M);
      // every part is solid: parts only pass through each other where a pin or axle joins them
      const contact = true;
      const list = collidersOf(R, p, sub === "main" ? undefined : sub), room = list.reduce((t, s) => t + volume(s.desc), 0);
      // as heavy as the real part; a motor's rotor is a tenth of it
      const heavy = p.part === "ball" || !room ? 0.4 : (grams(p) * GRAM * (sub === "rotor" ? 0.1 : sub === "housing" ? 0.9 : sub === "top" || sub === "base" ? 0.5 : 1)) / room;
      for (const s of list) {
        const at = s.at.clone().applyMatrix4(M), q = pq.clone().multiply(s.rot ?? new THREE.Quaternion());
        s.desc.setTranslation(at.x, at.y, at.z).setRotation(q).setFriction(p.part === "wheel" ? RUBBER : PLASTIC).setRestitution(p.part === "ball" ? 0.3 : 0)
          .setDensity(heavy * +(p.args?.density ?? 1))
          .setCollisionGroups(groupOf(b, FASTENERS.has(p.part)));
        W.createCollider(s.desc, body);
        if (contact) body.enableCcd(true);
        // a ball on a table slows down as it rolls (Rapier has no rolling resistance)
        if (p.part === "ball") { body.setLinearDamping(0.4); body.setAngularDamping(1.5); }
        withMass.add(b);
      }
    }
    // loose things in the scene (a ball): real bodies, where the scene puts them
    placements.forEach((p, i) => {
      const flat = p.part === "block3" && p.args?.loose, block = flat || (p.part === "block" && p.args?.loose);
      if (!p.prop || (p.part !== "ball" && !block)) return; // scenery is there whatever the build step
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0]))), a = p.args ?? {};
      const body = W.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...p.pos).setRotation(q).setCanSleep(false).setLinearDamping(0.4).setAngularDamping(1.5));
      body.enableCcd(true);
      // A block falls up to a quarter of a hole in one step. Without this it is already inside the tray when the contact is found, one edge
      // deeper than the other, and it is pushed out sideways by up to a hole.
      if (flat) body.setSoftCcdPrediction(1);
      if (a.sides) { body.setLinearDamping(0.05); body.setAngularDamping(0.2); } // it flies and tumbles: only what it hits stops it
      const shape = flat ? R.ColliderDesc.cuboid(1.45, 1.45, 0.46).setDensity(grams(p) * GRAM / (8 * 1.45 * 1.45 * 0.46)) : a.sides ? R.ColliderDesc.roundCuboid(+a.x / 2 - ROUND, +a.y / 2 - ROUND, +a.z / 2 - ROUND, ROUND).setMass(+(a.grams ?? 10) * GRAM).setRestitution(0.3) : block ? R.ColliderDesc.cuboid(+a.x / 2, +a.y / 2, +a.z / 2).setDensity(+(a.density ?? 0.3)) : R.ColliderDesc.ball(19 / 16).setDensity(0.4).setRestitution(0.3);
      W.createCollider(shape.setFriction(p.part === "ball" || a.sides ? PLASTIC : FLOOR).setCollisionGroups(groups(1 << 15, 0xffff)), body);
      this.props.set(i, { body, rest: new THREE.Vector3(...p.pos), q });
    });
    // a dart of rolled paper: a round stick with a cone at the front, as heavy as the paper
    placements.forEach((p, i) => {
      if (!p.prop || p.part !== "dart") return;
      const l = +p.args!.l, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0])));
      const body = W.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...p.pos).setRotation(q).setCanSleep(false).setLinearDamping(0.05).setAngularDamping(1.5));
      body.enableCcd(true);
      const rings = dartRings(l), hull = rings.flatMap(([x, r]) => Array.from({ length: 24 }, (_, k) => [x, r * Math.cos((k * Math.PI) / 12), r * Math.sin((k * Math.PI) / 12)]).flat());
      W.createCollider(R.ColliderDesc.convexHull(new Float32Array(hull))!.setMass(DART_GRAMS * GRAM).setFriction(PLASTIC).setCollisionGroups(groups(1 << 15, 0xffff)), body);
      this.props.set(i, { body, rest: new THREE.Vector3(...p.pos), q });
      this.darts.push({ body, rings });
    });
    // an open box of cardboard: a floor and four walls in one loose body, so a ball that hits it can push it
    placements.forEach((p, i) => {
      if (!p.prop || p.part !== "box") return;
      const body = W.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...p.pos).setCanSleep(false).setLinearDamping(0.4).setAngularDamping(1.5)), sides = boxSides(p.args!), room = sides.reduce((t, s) => t + 8 * s.h.x * s.h.y * s.h.z, 0);
      for (const s of sides) W.createCollider(R.ColliderDesc.cuboid(s.h.x, s.h.y, s.h.z).setTranslation(s.c.x, s.c.y, s.c.z).setDensity((BOX_GRAMS * GRAM) / room).setFriction(FLOOR).setCollisionGroups(groups(1 << 15, 0xffff)), body);
      this.props.set(i, { body, rest: new THREE.Vector3(...p.pos), q: new THREE.Quaternion() });
    });
    // a mat is a sheet of paper: what comes down there touches the floor. Only the hand moves it
    placements.forEach((p, i) => {
      if (!p.prop || p.part !== "mat") return;
      this.props.set(i, { body: W.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(...p.pos)), rest: new THREE.Vector3(...p.pos), q: new THREE.Quaternion() });
    });
    // the scenery props are fixed obstacles
    placements.forEach(p => {
      if (!p.prop) return;
      const box = p.part === "crate" ? [3, 8, 14] : p.part === "pallet" ? [6, 2.6, 14.5] : null;
      if (box) W.createCollider(R.ColliderDesc.cuboid(box[0] / 2, box[1] / 2, box[2] / 2).setTranslation(p.pos[0], p.pos[1] + box[1] / 2, p.pos[2]).setFriction(0.6).setCollisionGroups(groups(G_FLOOR, 0xffff)));
    });
    // a body made only of pins and axles still needs some mass
    for (const [b, body] of this.bodies) if (!withMass.has(b) && body.isDynamic()) W.createCollider(R.ColliderDesc.ball(0.3).setCollisionGroups(0), body);

    // joints: the tree and the loops
    const add = (type: string, a: number, b: number, p: THREE.Vector3, dir: THREE.Vector3) => {
      const ba = this.bodies.get(a), bb = this.bodies.get(b);
      if (!ba || !bb) return null;
      const v = { x: p.x, y: p.y, z: p.z }, d = { x: dir.x, y: dir.y, z: dir.z };
      const data = type === "prismatic" ? R.JointData.prismatic(v, v, d) : R.JointData.revolute(v, v, d);
      const j = W.createImpulseJoint(data, ba, bb, true);
      // jointed parts still collide away from the joint (an arm against the frame it hangs from)
      j.setContactsEnabled(true);
      return j as RAPIER_NS.UnitImpulseJoint;
    };
    const jointOf = new Map<number, RAPIER_NS.UnitImpulseJoint>();
    for (const j of mech.joints) {
      const joint = add(j.type, j.parent, j.child, j.p, j.dir);
      if (!joint) continue;
      jointOf.set(j.child, joint);
      if (j.type === "motor") {
        joint.configureMotorModel(R.MotorModel.ForceBased);
        this.motors.push({ j, joint, set: 0, told: 0, can: MOTORS[[...(mech.members.get(j.child) ?? []), ...(mech.members.get(j.parent) ?? [])].map(i => placements[i]).find(p => p.part in MOTORS && (!j.port || p.args?.port === j.port))?.part ?? "motorL"], stalled: false, since: 0, from: 0, dir: 0 });
      }
    }
    // a pin that rubs: against any turn with the same torque, less when it hardly turns, so that it comes to rest without a jolt
    for (const [pin, by] of opts.rubs ?? []) {
      if (!include(pin)) continue;
      const at = new THREE.Vector3(...placements[pin].pos), body = mech.bodyOf.get(`${pin}:main`);
      const j = mech.joints.find(j => j.type === "revolute" && (j.child === body || j.parent === body) && at.clone().sub(j.p).cross(j.dir).length() < 0.1), joint = j && jointOf.get(j.child);
      if (!j || !joint) throw new Error("rubs: this pin is no hinge");
      joint.configureMotorModel(R.MotorModel.ForceBased);
      this.rubbing.push({ j, joint, most: by * NCM });
    }
    for (const l of mech.loops) add(l.type, l.a, l.b, l.p, l.dir);
    // gears, belts, racks: the follower is servoed to the driver
    // (couplings come in both directions: follow them outward from the motors, like the solver)
    const known = new Set([mech.root, ...mech.joints.filter(j => j.type === "motor").map(j => j.child)]);
    for (let pass = 0; pass <= mech.couplings.length; pass++) {
      let moved = false;
      for (const c of mech.couplings) {
        if (!known.has(c.driver) || known.has(c.follower)) continue;
        const jf = mech.jointOfChild.get(c.follower), joint = jointOf.get(c.follower);
        if (!jf || !joint) continue;
        const jd = mech.jointOfChild.get(c.driver);
        const ff = Math.sign(c.followerAxis.dot(jf.dir)) || 1, fd = jd ? Math.sign(c.driverAxis.dot(jd.dir)) || 1 : 1;
        const clutch = [...(opts.clutch ?? [])].some(i => mech.bodyOf.get(`${i}:main`) === c.follower || mech.bodyOf.get(`${i}:main`) === c.driver);
        this.followers.push({ driver: jd, driverBody: c.driver, j: jf, joint, k: c.k * ff * fd, clutch, prismatic: c.kind === "rack", slip: 0 });
        known.add(c.follower); moved = true;
      }
      if (!moved) break;
    }
    if (this.freeRoot) this.place();
    this.readPoses();
    this.settle();
  }

  private axisOf(j: TreeJoint) { return j.dir.clone().transformDirection(this.matrix.get(j.parent) ?? new THREE.Matrix4()); }
  /** Moment of inertia of a joint's child body about the joint's axis. */
  private inertiaAbout(j: TreeJoint) {
    const b = this.bodies.get(j.child)!;
    const e = b.effectiveAngularInertia().elements, a = this.axisOf(j);
    const I = new THREE.Matrix3().set(e[0], e[1], e[2], e[1], e[3], e[4], e[2], e[4], e[5]);
    const c = b.worldCom(), r = new THREE.Vector3(c.x, c.y, c.z).sub(j.p.clone().applyMatrix4(this.matrix.get(j.child) ?? new THREE.Matrix4()));
    return a.clone().applyMatrix3(I).dot(a) + b.mass() * r.cross(a).lengthSq();
  }
  /** How fast a joint's child turns against its parent, about the joint's axis (rad/s). */
  private relVel(j: TreeJoint) {
    const c = this.bodies.get(j.child)!.angvel(), pb = this.bodies.get(j.parent), p = pb ? pb.angvel() : { x: 0, y: 0, z: 0 };
    return new THREE.Vector3(c.x - p.x, c.y - p.y, c.z - p.z).dot(this.axisOf(j));
  }
  /** Twist a joint: torque on its child about the axis, and the opposite on its parent. */
  private twist(j: TreeJoint, tau: number) {
    const a = this.axisOf(j).multiplyScalar(tau * DT);
    this.bodies.get(j.child)!.applyTorqueImpulse({ x: a.x, y: a.y, z: a.z }, true);
    const pb = this.bodies.get(j.parent);
    if (pb?.isDynamic()) pb.applyTorqueImpulse({ x: -a.x, y: -a.y, z: -a.z }, true);
  }

  /** Relative turn (radians) or slide (studs) of a joint's child against its parent, like the kinematic solver's value. */
  value(j: TreeJoint) {
    const A = this.matrix.get(j.parent) ?? new THREE.Matrix4(), B = this.matrix.get(j.child) ?? new THREE.Matrix4();
    if (j.type === "prismatic") {
      const pa = j.p.clone().applyMatrix4(A), pb = j.p.clone().applyMatrix4(B);
      return pb.sub(pa).dot(j.dir.clone().transformDirection(A));
    }
    const qa = new THREE.Quaternion().setFromRotationMatrix(A), qb = new THREE.Quaternion().setFromRotationMatrix(B);
    const q = qa.invert().multiply(qb);
    return 2 * Math.atan2(q.x * j.dir.x + q.y * j.dir.y + q.z * j.dir.z, q.w);
  }

  private readPoses() {
    for (const [b, body] of this.bodies) {
      const t = body.translation(), r = body.rotation();
      const m = this.matrix.get(b) ?? new THREE.Matrix4();
      m.compose(new THREE.Vector3(t.x, t.y, t.z), new THREE.Quaternion(r.x, r.y, r.z, r.w), new THREE.Vector3(1, 1, 1));
      this.matrix.set(b, m);
    }
  }

  /** Unwrapped joint values, so a motor that has turned 720° reads 720°. */
  private unwrap = new Map<number, number>();
  angle(j: TreeJoint) {
    const raw = this.value(j);
    if (j.type === "prismatic") return raw;
    const was = this.unwrap.get(j.child);
    if (was === undefined) { this.unwrap.set(j.child, raw); return raw; }
    let d = raw - (((was + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI);
    d = ((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    const now = was + d;
    this.unwrap.set(j.child, now);
    return now;
  }

  /**
   * Advance by dt seconds with the motors aiming at these angles (degrees).
   * Returns where the motors actually are (a blocked motor stays short).
   * `loose`: the ports whose motors nobody drives. Such a motor stays where it is put, and whatever pushes hard enough
   * turns it, through its gears too.
   */
  step(dt: number, motors: Record<string, number>, loose: readonly string[] = []): Record<string, number> {
    this.acc = Math.min(this.acc + dt, 0.1);
    // a loose motor with a gear on it: the gear turns the motor, not the other way round
    const back = new Map(this.motors.flatMap(mt => { const f = loose.includes(mt.j.port ?? "") && this.followers.find(f => f.driver === mt.j && !f.clutch && !f.prismatic); return f ? [[mt, f] as const] : []; }));
    const turnedBy = new Set(back.values());
    // a drag is a force; a gear that follows its motor is told how fast to go, however heavy it is
    for (const f of this.followers) if (!f.clutch) f.joint.configureMotorModel(turnedBy.has(f) ? this.models.ForceBased : this.models.AccelerationBased);
    // each motor is asked to turn evenly from where it was told to be a moment ago to where it is told now
    const orders = new Map(this.motors.map(mt => {
      const to = -THREE.MathUtils.degToRad(motors[mt.j.port ?? ""] ?? 0) * mt.j.sign, from = dt > 0 ? mt.told : to;
      mt.told = to;
      return [mt, { to, speed: dt > 0 ? (to - from) / dt : 0 }];
    }));
    while (this.acc >= DT) {
      this.acc -= DT;
      // motors: a torque-limited PID on the rotor, its set point moving no faster than the motor
      // can turn. Being a force (not a constraint), a jam holds it, like a real stalled motor.
      for (const mt of this.motors) {
        const { j } = mt;
        const top = THREE.MathUtils.degToRad(mt.can.fastest), order = orders.get(mt)!;
        // where the order is at this very step: a frame is seldom a whole number of steps, and its rest comes with the next one
        const speed = Math.max(-top, Math.min(top, (order.to - order.speed * this.acc - mt.set) / DT));
        mt.set += speed * DT;
        // a held motor doesn't wind up: its set point stays within reach of where the rotor really is
        const f = back.get(mt), now = f ? (this.angle(f.j) - f.slip) / f.k : this.angle(j);
        if (loose.includes(j.port ?? "")) {
          mt.set = Math.max(now - STICK, Math.min(now + STICK, mt.set - speed * DT));
          // the motor's drag, felt where the push comes in: at a gear that turns three times as fast it is a third
          const r = f ? f.k : 1, slack = f ? CREEP : SLACK, v = this.relVel(f ? f.j : j) / r, want = W_MOTOR * (mt.set - now);
          (f ?? mt).joint.configureMotorVelocity(SIGN * r * (v + Math.max(-slack, Math.min(slack, want - v))), DRAG / slack / (r * r));
          if (f) mt.joint.configureMotorVelocity(SIGN * (v + (now - this.angle(j)) * KP), MOTOR_GAIN);
          continue;
        }
        mt.set = Math.max(now - LEAD, Math.min(now + LEAD, mt.set));
        // it speeds up toward where it should be with all its torque, and lets go as it gets there
        const v = this.relVel(j), want = Math.max(-top, Math.min(top, speed + W_MOTOR * (mt.set - now)));
        // the faster it already turns that way, the less it can push
        const most = NCM * Math.min(mt.can.hold, mt.can.stall * Math.max(0.02, 1 - Math.max(0, v * Math.sign(want - v)) / top));
        // it aims at the speed it wants, not at one a little nearer: a push that the solver leaves over in one step would add up in the next
        mt.joint.configureMotorVelocity(SIGN * want, most / Math.max(SLACK, Math.abs(want - v)));
      }
      // gears, belts, racks: the follower is servoed to the driver (stiff); a clutch gear is a
      // torque-capped spring between the two that slips, and forgets the slip, like the real one
      for (const f of this.followers) {
        if (!f.driver || turnedBy.has(f)) continue;
        let err = f.k * this.angle(f.driver) + f.slip - this.angle(f.j);
        if (!f.clutch) {
          // it catches up no faster than this, unless the gears themselves turn it faster
          const top = Math.max(VMAX * 4, 1.25 * Math.abs(f.k * this.relVel(f.driver)));
          f.joint.configureMotorVelocity(SIGN * Math.max(-top, Math.min(top, err * KP)), MOTOR_GAIN); continue;
        }
        const I = Math.max(0.5, Math.min(this.inertiaAbout(f.j), this.inertiaAbout(f.driver) / (f.k * f.k)));
        const kc = I * W_CLUTCH * W_CLUTCH, cap = Math.min(GIVE, T_CLUTCH / kc);
        // sliding, it pulls as hard as it grips; below that, a stiff spring with damping
        const slides = Math.abs(err) > cap;
        if (slides) { f.slip -= err - Math.sign(err) * cap; err = Math.sign(err) * cap; }
        const tau = slides ? Math.sign(err) * T_CLUTCH : Math.max(-T_CLUTCH, Math.min(T_CLUTCH, kc * err + 2 * 0.9 * I * W_CLUTCH * (f.k * this.relVel(f.driver) - this.relVel(f.j))));
        this.twist(f.j, tau);
        this.twist(f.driver, -f.k * tau);
      }
      for (const { j, joint, most } of this.rubbing) joint.configureMotorVelocity(0, most / Math.max(GLIDE, Math.abs(this.relVel(j))));
      this.shove(); this.aim();
      this.world.step();
      this.readPoses();
    }
    const reached: Record<string, number> = {};
    // A servo always trails its target a little; a stall is being well short of the target and
    // making no progress for a quarter of a second (a jammed rotor only jitters against what holds it).
    this.clock += dt;
    this.motors.forEach(mt => {
      const { j } = mt;
      if (!j.port) return;
      const at = -THREE.MathUtils.radToDeg(this.angle(j)) * j.sign, want = motors[j.port] ?? 0, lag = Math.abs(at - want);
      // from when it first fell well behind: has it moved since?
      if (!mt.stalled && (lag <= 4 || Math.sign(want - at) !== mt.dir)) { mt.since = this.clock; mt.from = at; mt.dir = Math.sign(want - at); }
      const progress = Math.abs(at - mt.from);
      if (progress > 3) { mt.since = this.clock; mt.from = at; } // moving: not jammed
      if (mt.stalled) mt.stalled = lag > 0.05 && progress < 3 && Math.sign(want - at) === mt.dir; // told to go the other way: free again
      else mt.stalled = lag > 4 && this.clock - mt.since > 0.25;
      if (mt.stalled) { reached[j.port] = at; mt.set = mt.told = this.angle(j); } // it forgets how far it was wound up, or it would kick back
    });
    return reached;
  }

  /** Back to the rest pose, everything still. */
  reset() {
    if (this.freeRoot) this.place(); else for (const body of this.bodies.values()) {
      body.setTranslation({ x: 0, y: 0, z: 0 }, true); body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true); body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
    for (const [i, { body, rest, q }] of this.props) {
      this.letGo(i);
      body.setTranslation(rest, true); body.setRotation(q, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true); body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
    this.unwrap.clear(); this.acc = 0; this.pushing = null;
    this.motors.forEach(mt => { mt.set = mt.told = 0; mt.stalled = false; mt.since = this.clock; mt.dir = 0; });
    this.readPoses();
    this.settle();
    this.followers.forEach(f => { f.slip = 0; });
    this.readPoses();
  }

  /** Put every body at its start: the robot's parts at rest, moved to the start position. */
  private place() {
    for (const body of this.bodies.values()) {
      const fixed = !body.isDynamic();
      const t = fixed ? new THREE.Vector3() : this.startPos, q = fixed ? new THREE.Quaternion() : this.startRot;
      body.setTranslation(t, true); body.setRotation(q, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true); body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
  }
  private startPos = new THREE.Vector3();
  private startRot = new THREE.Quaternion();
  private freeRoot = false;
  private props = new Map<number, { body: RAPIER_NS.RigidBody; rest: THREE.Vector3; q: THREE.Quaternion }>();
  /** A loose prop's pose (rest → now), or null if it isn't one. */
  propMatrix(i: number) {
    const p = this.props.get(i);
    if (!p) return null;
    const t = p.body.translation(), r = p.body.rotation();
    return new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y, t.z), new THREE.Quaternion(r.x, r.y, r.z, r.w), new THREE.Vector3(1, 1, 1))
      .multiply(new THREE.Matrix4().compose(p.rest, p.q, new THREE.Vector3(1, 1, 1)).invert());
  }
  /** So many grams lie firmly on a part, in the middle of this piece of scenery, or nothing any more. They have weight and touch nothing. */
  freight(i: number, part: number, grams: number) {
    const was = this.carried.get(i); if (was) { this.world.removeCollider(was, true); this.carried.delete(i); }
    const body = this.bodies.get(this.bodyOfPart(part)); if (!grams || !body) return;
    const p = this.placed[i], a = p.args!;
    this.carried.set(i, this.world.createCollider(this.boxes(+a.x / 2, +a.y / 2, +a.z / 2).setTranslation(...p.pos).setMass(grams * GRAM).setCollisionGroups(0), body));
  }
  /** What one body of the robot weighs with all that lies on it, in grams. */
  gramsOf(id: number) { const b = this.bodies.get(id)!; b.recomputeMassPropertiesFromColliders(); return b.mass() / GRAM; }
  private carried = new Map<number, RAPIER_NS.Collider>();
  private placed!: Placement[]; private bodyOfPart!: (part: number) => number; private boxes!: R["ColliderDesc"]["cuboid"];
  /** Where the middle of a loose prop is. */
  propAt(i: number) { const t = this.props.get(i)!.body.translation(); return new THREE.Vector3(t.x, t.y, t.z); }
  /** How fast a loose prop turns, in radians a second. */
  propSpin(i: number) { const v = this.props.get(i)!.body.angvel(); return Math.hypot(v.x, v.y, v.z); }
  /** How fast the middle of a loose prop goes, in holes a second. */
  propPace(i: number) { const v = this.props.get(i)!.body.linvel(); return new THREE.Vector3(v.x, v.y, v.z); }
  /** The lowest point of a loose ball or dart. */
  propLow(i: number) {
    const p = this.propAt(i), d = this.darts.find(d => d.body === this.props.get(i)!.body);
    if (!d) return p.setY(p.y - 19 / 16);
    // it is somewhere on one of the rings of its outline
    const along = noseOf(d.body), out = new THREE.Vector3(0, -1, 0).addScaledVector(along, along.y);
    if (out.length() > 1e-6) out.normalize();
    return d.rings.map(([x, r]) => p.clone().addScaledVector(along, x).addScaledVector(out, r)).reduce((a, b) => (b.y < a.y ? b : a));
  }
  private darts: { body: RAPIER_NS.RigidBody; rings: [x: number, r: number][] }[] = [];
  /** The one thing that the air does here: the fin of a fast dart turns its nose into the way it goes. */
  private aim() {
    for (const { body } of this.darts) {
      const v = body.linvel(), pace = Math.hypot(v.x, v.y, v.z);
      if (pace < FLIES) continue;
      const turn = noseOf(body).cross(new THREE.Vector3(v.x, v.y, v.z).divideScalar(pace)).multiplyScalar(pace / FIN);
      body.setAngvel({ x: turn.x, y: turn.y, z: turn.z }, true);
    }
  }
  /** How a loose prop is turned from how it was put into the scene. */
  propTurn(i: number) { const { body, q } = this.props.get(i)!, r = body.rotation(); return new THREE.Quaternion(r.x, r.y, r.z, r.w).multiply(q.clone().invert()); }
  /** A hand holds a loose prop at this place, turned by `turn` from how it was put into the scene. It passes through everything until the hand lets go. */
  hold(i: number, at: THREE.Vector3, turn: THREE.Quaternion) {
    const { body, q } = this.props.get(i)!;
    if (body.isDynamic()) { body.setBodyType(this.kinds.KinematicPositionBased, true); for (let k = 0; k < body.numColliders(); k++) body.collider(k).setCollisionGroups(0); }
    body.setTranslation(at, true); body.setRotation(turn.clone().multiply(q), true);
  }
  letGo(i: number) {
    const { body } = this.props.get(i)!;
    if (body.isDynamic()) return;
    body.setBodyType(this.kinds.Dynamic, true); for (let k = 0; k < body.numColliders(); k++) body.collider(k).setCollisionGroups(groups(1 << 15, 0xffff));
    body.setLinvel({ x: 0, y: 0, z: 0 }, true); body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
  private kinds!: R["RigidBodyType"];
  private models!: R["MotorModel"];

  /** A hand pushes a body along at this velocity (holes a second, level with the floor), until it is null. */
  pushing: { body: number; v: THREE.Vector3 } | null = null;
  private shove() {
    if (!this.pushing) return;
    const b = this.bodies.get(this.pushing.body)!, { v } = this.pushing;
    b.setLinvel({ x: v.x, y: b.linvel().y, z: v.z }, true);
  }
  /** A hand carries the whole robot: every part moves with `body`, which gets to this pose. Nothing in it turns, and it is still. */
  carry(body: number, to: THREE.Matrix4) {
    const by = to.clone().multiply(this.matrix.get(body)!.clone().invert()), t = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (const [b, rb] of this.bodies) {
      if (!rb.isDynamic()) continue;
      by.clone().multiply(this.matrix.get(b)!).decompose(t, q, s);
      rb.setTranslation(t, true); rb.setRotation(q, true);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true); rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
    this.readPoses();
  }
  /** How far the robot's root has moved along the floor from its start (studs). */
  travelled(root: number) {
    const b = this.bodies.get(root);
    if (!b) return 0;
    const t = b.translation();
    return Math.hypot(t.x - this.startPos.x, t.z - this.startPos.z);
  }

  /** Let loose parts come to rest under gravity (a pawl onto its teeth, a ball into its cup), motors held still. */
  settle(seconds = 0.5) {
    const ports = Object.fromEntries(this.motors.filter(m => m.j.port).map(m => [m.j.port!, 0]));
    for (let t = 0; t < seconds; t += 1 / 60) this.step(1 / 60, ports);
    this.motors.forEach(mt => { mt.stalled = false; mt.since = this.clock; mt.dir = 0; });
  }

  /** How fast a body turns, in degrees a second. */
  spin(body: number) { const v = this.bodies.get(body)?.angvel(); return v ? THREE.MathUtils.radToDeg(Math.hypot(v.x, v.y, v.z)) : 0; }

  /** How fast a body goes, in holes a second. */
  pace(body: number) { const v = this.bodies.get(body)?.linvel(); return v ? Math.hypot(v.x, v.y, v.z) : 0; }

  /** Where the motors really are, in degrees. */
  at(): Record<string, number> { return Object.fromEntries(this.motors.filter(m => m.j.port).map(m => [m.j.port!, -THREE.MathUtils.radToDeg(this.angle(m.j)) * m.j.sign])); }

  /** How fast the motors really turn, in degrees a second. */
  turning(): Record<string, number> { return Object.fromEntries(this.motors.filter(m => m.j.port).map(m => [m.j.port!, -THREE.MathUtils.radToDeg(this.relVel(m.j)) * m.j.sign])); }

  /** How far each clutch has slipped (radians of its follower). */
  slipped() { return this.followers.filter(f => f.clutch).map(f => Math.abs(f.slip)); }

  free() { this.world.free(); }
}
