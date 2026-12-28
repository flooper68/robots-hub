import * as THREE from "three";
import { assemble, placementMatrix, type Mechanism } from "../kinematics/assemble";
import { Solver } from "../kinematics/solve";
import { specOf } from "../parts/catalog";
import type { Project } from "../projects/types";
import { SimHub, type Port } from "./hub";
import { MOTORS } from "../verify/weights";
import type { Dynamics } from "./dynamics";
import { Collider, sample, shapesOf } from "../kinematics/collide";
import { Grip } from "./grip";
import { Passers } from "./passers";
import { Pen } from "./pen";
import { Rain, type Blade } from "./rain";
import { Senses } from "./sense";
import { Calls } from "./calls";
import { Loader } from "./loader";
import { Pan } from "./pan";
import { Dial, SEEN } from "./dial";
import { Reels } from "./reels";
import { Towers } from "./towers";
import { Die, sliding } from "./die";
import { Rounds } from "./rounds";
import { Throws } from "./throws";
import { Track } from "./track";
import { Trail } from "./trail";
import { Pusher } from "./pusher";
import { Drums } from "./drums";
import { Riders } from "./riders";
import { Finger } from "./finger";
import { BUTTON, Hold, type Hand } from "./hold";
import { Slide } from "./slide";
import { Saddle } from "./saddle";
import { Tiles } from "./tiles";
import { Toast } from "./toast";

/** Distance sensor limits, like the real one. */
const SENSOR_MIN_MM = 50, SENSOR_MAX_MM = 2000;
/** The hub's colour numbers, in words. */
export const COLOUR_NAMES: Record<number, string> = { 0: "black", 1: "magenta", 2: "purple", 3: "blue", 4: "azure", 5: "turquoise", 6: "green", 7: "yellow", 8: "orange", 9: "red", 10: "white" };
/** Height of a pallet's deck underside above the floor (studs). */
const DECK_BOTTOM = 2.2;

export interface PartBox { body: number; placement: number; box: THREE.Box3; /** surface points, body rest frame */ pts?: Float32Array }

/** Seconds a card takes to slide in or out. */
const SLIDE = 0.3;

/**
 * Everything that moves, for one project at one build step:
 * the mechanism (from connectors), the solver (from motor angles), the
 * simulated hub (motor commands over time) and loose scenery like the pallet.
 */
export class World {
  readonly project: Project;
  readonly step: number;
  readonly mech: Mechanism;
  readonly solver: Solver;
  readonly hub: SimHub;
  /** Pallet + crate pose in the world. */
  payload = new THREE.Matrix4();
  private carriedBy: number | null = null;
  private carryOffset = new THREE.Matrix4();
  /** Parts that were under the pallet deck last frame. */
  private wasUnder = new Set<number>();
  /** Rest-pose boxes of every part, filled in by the 3D view after it mounts. */
  boxes: PartBox[] = [];
  payloadBox = new THREE.Box3();
  private reached: Record<string, number> = {};
  private senses: Senses;
  /** For each force sensor (by placement): how far its button reaches, with what is on it, and those parts. */
  private buttons = new Map<number, { len: number; parts: Set<number>; front: THREE.Vector3[] }>();

  /** Parts can't pass through each other: a move that would make them is refused, like a jam. */
  private collider: Collider | null = null;
  private lastGood: Record<string, number> = {};
  /** The block a hand can grip, on a robot without the physics engine. */
  private grip: Grip | null = null;

  constructor(project: Project, step: number, opts: { atStart?: boolean; solid?: boolean } = {}) {
    this.project = project;
    this.step = step;
    this.mech = assemble(project.placements, specOf, i => project.placements[i].step <= step);
    this.solver = new Solver(this.mech);
    const motors: Port[] = [];
    project.placements.forEach(p => {
      if (p.step <= step && (p.part === "motorM" || p.part === "motorL") && p.args?.port) motors.push(p.args.port as Port);
    });
    this.hub = new SimHub({ motors, coasts: port => !!project.coasts?.includes(port), read: port => { this.asked.set(port, this.hub.time); const f = this.flick; if (port === project.lever?.port) { if (f.read < 0) f.since = this.hub.time; f.read = this.hub.time; } }, fastest: port => MOTORS[project.placements.find(p => p.args?.port === port && p.part in MOTORS)?.part ?? "motorL"].fastest, distance: port => { this.lookedOut ??= this.hub.time; this.looksOut = this.hub.time; return this.distance(port); }, colour: port => { this.lookedAt ??= this.hub.time; this.notice(); const c = this.colour(port); this.saw(port, c.colour); return c; }, force: port => { this.lookedAt ??= this.hub.time; this.looked = this.hub.time; if (this.calls) { const n = this.force(port); this.calls.felt(n, this.hub.time); return n; } if (port === project.passers?.touch) { this.lookedOut ??= this.hub.time; this.looksOut = this.hub.time; return this.passers!.read(this.force(port), this.hub.matrix); } return port === project.finger?.port && this.finger ? this.finger.read(this.force(port)) : this.force(port); }, tilt: () => { this.leaned = this.hub.time; return this.tilt(); }, button: which => this.calls?.hub(which, this.hub.time) ?? 0 });
    const here = (i: number) => project.placements[i].step <= step;
    this.senses = new Senses(project.placements, here, (i, s, prop) => prop ? this.propMatrix(i) ?? this.payload : this.solver.matrix.get(this.mech.bodyOf.get(`${i}:${s}`) ?? this.mech.root) ?? new THREE.Matrix4(), i => (i === project.cards?.at ? this.card()?.color ?? null : this.shows(i) ? this.tiles?.colour(i) : null));
    project.placements.forEach((p, i) => { if (p.part === "force" && here(i)) this.buttons.set(i, this.button(i)); });
    if (opts.solid) this.collider = new Collider(this.mech, project.placements, i => project.placements[i].step <= step, project.drums?.map(d => [d.by, d.on]));
    else if (project.solid) this.collider = new Collider(this.mech, project.placements, i => project.solid!.includes(i) && project.placements[i].step <= step);
    this.setBoxes(this.solidBoxes(here));
    const block = project.placements.findIndex(p => p.prop && p.part === "block" && p.args?.grip);
    if (block >= 0) this.grip = new Grip(block, project.placements, this.mech, here);
    project.placements.forEach(p => { if (p.prop && (p.part === "crate" || p.part === "pallet")) { const [x, y, z] = p.part === "crate" ? [1.5, 8, 7] : [3, 2.6, 7.25]; this.payloadBox.union(new THREE.Box3(new THREE.Vector3(-x, 0, -z), new THREE.Vector3(x, y, z)).applyMatrix4(placementMatrix(p))); } });
    if (project.rain) { const p = project.placements[project.rain.at]; this.rain = new Rain(placementMatrix(p), +p.args!.x, +p.args!.y, project.rain.perSecond, project.rain.first); }
    if (project.pen) this.pen = new Pen();
    if (project.toast) this.toast = new Toast();
    if (project.drums) this.drums = new Drums(project.drums.length);
    if (project.loader) this.loader = new Loader(project.loader);
    if (project.calls) this.calls = new Calls(project.calls);
    if (project.pan) this.pan = new Pan(project.pan);
    if (project.throws) { const [ball, box] = [project.throws.ball, project.throws.box].map(i => project.placements[i]), a = box.args!; this.throws = new Throws(project.throws, new THREE.Vector3(+a.x, +(a.y ?? 0), +a.z), new THREE.Vector3(...ball.pos), new THREE.Vector3(...box.pos)); }
    if (project.rounds) { const { balls, tray } = project.rounds, at = (i: number) => new THREE.Vector3(...project.placements[i].pos); this.rounds = new Rounds(project.rounds, balls.map(at), at(tray)); }
    if (project.die) this.die = new Die();
    if (project.dial) this.dial = new Dial(project.dial);
    if (project.finger && project.placements.some((p, i) => p.part === "force" && p.args?.port === project.finger!.port && here(i))) this.finger = new Finger(project.finger);
    if (opts.atStart && project.hold && here(project.hold.tip) && project.placements.some((p, i) => p.part === "force" && p.args?.port === project.hold!.port && here(i))) {
      const { port, list } = project.hold, out = new THREE.Vector3(1, 0, 0).transformDirection(placementMatrix(project.placements.find(p => p.part === "force" && p.args?.port === port)!));
      this.things = new Hold(project.hold, list.map(t => new THREE.Vector3(...project.placements[t.at].pos).dot(out)));
    }
    if (project.slide && here(project.slide.on)) this.slide = new Slide(project.slide);
    if (project.reels) this.reels = new Reels(project.reels);
    if (project.trail) this.trail = new Trail(project.trail);
    if (project.track) this.track = new Track(project.track);
    this.stuck = new Map(project.stuck?.filter(([prop, part]) => here(prop) && here(part)));
    if (project.push) this.pusher = new Pusher(project.push);
    if (project.passers) this.passers = new Passers(project.passers);
    if (project.tiles) this.tiles = new Tiles(project.tiles, project.tiles.at.map(i => project.placements[i].pos));
    if (project.riders) this.riders = new Riders(project.riders);
    if (project.saddle && [project.saddle.rider, project.saddle.on].every(here)) this.saddle = new Saddle();
    if (project.towers?.every(here)) this.towers = new Towers(project.towers.map(i => new THREE.Vector3(...project.placements[i].pos)));
    if (opts.atStart) this.resetToStart(); else { this.solver.update({}); this.draw(); }
  }
  /** Every part's box and surface points from its solid shapes, until the 3D view has measured the drawn ones. */
  private solidBoxes(here: (i: number) => boolean): PartBox[] {
    const out: PartBox[] = [];
    for (const [key, body] of this.mech.bodyOf) {
      const [si, sub] = key.split(":"), i = +si, p = this.project.placements[i];
      if (!here(i) || p.prop) continue;
      const m = placementMatrix(p);
      for (const s of shapesOf(p, sub === "main" ? undefined : sub)) {
        const pts = sample(s).map(q => q.applyMatrix4(m));
        out.push({ body, placement: i, box: new THREE.Box3().setFromPoints(pts), pts: new Float32Array(pts.flatMap(q => [q.x, q.y, q.z])) });
      }
    }
    return out;
  }

  /** When a program last had something going on. Between two short waits it has nothing for a moment. */
  private worked = -1;
  /** The same for a strip of what has happened: it stands still from then on. In seconds, -1 before a program has started. */
  get workedAt() { return this.worked; }
  /** The longest picture while a program was at work, in seconds: a program goes on once in each, so its waits may end that much late. A check allows for it. */
  coarse = 0;
  /** Whether a program is at work. */
  private get atWork() { return this.worked >= 0 && this.hub.time - this.worked < 0.1; }

  // --- rain on a pane of glass --------------------------------------------------------
  /** What is on the glass. It rains while a program is at work. */
  rain: Rain | null = null;
  private rained = 0;
  private rainOn() {
    const { rain, project } = this;
    if (!rain) return;
    const t = this.hub.time, blades = project.rain!.blades.filter(i => project.placements[i].step <= this.step).map((i): Blade => {
      const p = project.placements[i], m = this.bodyMatrix(this.mech.bodyOf.get(`${i}:main`) ?? this.mech.root).clone().multiply(placementMatrix(p));
      return [new THREE.Vector3().applyMatrix4(m), new THREE.Vector3(+(p.args?.n ?? 1) - 1, 0, 0).applyMatrix4(m)];
    });
    rain.step(this.atWork ? Math.max(0, t - this.rained) : 0, blades); this.rained = t;
  }

  // --- a pen --------------------------------------------------------------------------
  /** The line it has drawn since the start. */
  pen: Pen | null = null;
  /** The pen goes where the part that carries it goes. */
  private penMatrix() { const { mech, project } = this; return this.bodyMatrix(mech.bodyOf.get(`${project.pen!.on}:main`) ?? mech.root); }
  /** Where the paper has gone since the start, and the line with it. A sheet on the floor stays. */
  paperMatrix() { const { mech, project } = this, on = project.pen?.paper?.on; return on === undefined ? new THREE.Matrix4() : this.bodyMatrix(mech.bodyOf.get(`${on}:main`) ?? mech.root); }
  private draw() {
    if (!this.pen) return;
    const p = new THREE.Vector3(...this.project.placements[this.project.pen!.at].pos).applyMatrix4(this.penMatrix()).applyMatrix4(this.paperMatrix().clone().invert());
    this.pen.to(p.x, p.z);
  }

  /** Coloured tiles on the floor, and which of them the robot has stood on. */
  tiles: Tiles | null = null;
  private stand() { const point = this.project.tiles?.point; if (this.tiles && point) { const p = new THREE.Vector3(...point).applyMatrix4(this.bodyMatrix(this.mech.root)); this.tiles.at(p.x, p.z); } }

  /** Things that stand loose on the robot, and when they fell. */
  towers: Towers | null = null;
  private topple() { if (this.towers && this.dyn) this.towers.step(this.hub.time, this.project.towers!.map(i => this.dyn!.matrix.get(this.mech.bodyOf.get(`${i}:main`)!)!)); }

  /** A figure in a saddle, and when it fell off. */
  saddle: Saddle | null = null;
  private ride() {
    const { saddle, dyn, mech, project: { saddle: def, placements: P } } = this;
    if (!saddle || !dyn) return;
    const [rider, on] = [def!.rider, def!.on].map(i => dyn.matrix.get(mech.bodyOf.get(`${i}:main`)!)!), back = dyn.matrix.get(mech.root)!.clone().invert();
    saddle.step(this.hub.time, back.multiply(on), on.clone().invert().multiply(rider), new THREE.Vector3(...P[def!.rider].pos), this.cardNo() !== null);
    // a visitor who has seen the fall comes to press
    const wait = this.project.cards?.afterFall;
    if (wait !== undefined && saddle.fell !== null && !this.called && !saddle.presses.length && this.lookedAt !== null) {
      const from = Math.max(saddle.fell + wait, this.hub.time + SLIDE) - this.lookedAt;
      this.called = [from, from + (this.project.cards!.tap ?? 1), 0];
    }
  }
  /** The press of the visitor who has seen the fall, in the same form as the others. */
  private called: [from: number, to: number, card: number] | null = null;
  private get visitors() { const c = this.project.cards; return [...(c?.visitors ?? []), ...(this.called ? [this.called] : [])]; }

  /** Somebody who puts in the next block. */
  loader: Loader | null = null;
  /** The buttons somebody can press. */
  calls: Calls | null = null;

  /** Where the balls came down that the robot has thrown, and somebody who brings the ball back. */
  throws: Throws | null = null;
  rounds: Rounds | null = null;
  /** How a cube that is thrown about has landed. */
  die: Die | null = null;
  /** The cube lies where it was built, a little to one side. */
  private putDown(d: Dynamics) { const def = this.project.die; if (!def || !this.die) return; this.die.reset(); const { by, turn } = this.die.putDown(def.room); d.hold(def.at, by.add(new THREE.Vector3(...this.project.placements[def.at].pos)), turn); d.letGo(def.at); }

  /** Somebody who puts things on the pan of a scale. */
  pan: Pan | null = null;
  /** When a program last read how the hub leans. */
  private leaned = -1;
  private weigh(dt: number) {
    const { pan, dyn } = this;
    if (!pan || !dyn) return;
    const body = this.mech.bodyOf.get(`${this.project.pan!.on}:main`) ?? this.mech.root;
    pan.step(dt, this.atWork && this.leaned >= 0, dyn.at(), dyn, dyn.matrix.get(body)!, dyn.spin(body));
  }

  // --- a hand that pushes, and motors that turn freely ---------------------------------
  pusher: Pusher | null = null;
  /** When a program last asked where a motor is, or how fast. */
  private asked = new Map<string, number>();
  /** Motors turned by a slider: for so many seconds more they stay where they are put. */
  private slid = new Map<string, number>();
  /** The motors that turn freely now: a project says which ones may, and nothing drives them. */
  private coasting(dt: number): string[] {
    return (this.project.coasts ?? []).filter(p => {
      const left = (this.slid.get(p) ?? 0) - dt;
      this.slid.set(p, left);
      const m = this.hub.motors[p as Port];
      return !!m && !m.told && left <= 0;
    });
  }
  private coasted(ports: string[]) {
    if (!ports.length) return;
    const at = this.dyn!.at(), v = this.dyn!.turning();
    for (const p of ports) Object.assign(this.hub.motors[p as Port]!, { angle: at[p], v: v[p] });
  }
  private push(dt: number, free: string[]) {
    const { pusher, dyn } = this, d = this.project.push;
    if (!pusher || !d || !dyn) return;
    pusher.step(dt, this.hub.time - (this.asked.get(d.port) ?? -1) < 0.2, free.includes(d.port), dyn, this.mech.root);
  }

  // --- somebody who turns a dial --------------------------------------------------------
  dial: Dial | null = null;
  /** The page is starting a program: until that is at work, the hand at the dial waits for it. */
  starting = false;
  private turnDial(dt: number) {
    const { dial, hub } = this, d = this.project.dial, m = d && hub.motors[d.port as Port];
    if (!dial || !m || dt <= 0) return;
    const now = dial.step(dt, hub.time, m.angle, this.atWork || this.starting, hub.time - (this.asked.get(d.port) ?? -1) < SEEN, m.mode !== "idle", hub.angles()[d.door.port as Port] ?? 0);
    if (m.mode === "idle") Object.assign(m, now);
  }

  // --- a slide that somebody pulls ------------------------------------------------------
  slide: Slide | null = null;
  private pull(dt: number) {
    const { slide } = this, d = this.project.slide;
    if (!slide || !d) return;
    const first = (this.project.cards ? this.lookedAt : Math.min(this.lookedAt ?? Infinity, this.lookedOut ?? Infinity)) ?? Infinity, j = this.mech.jointOfChild.get(this.mech.bodyOf.get(`${d.on}:main`)!);
    slide.step(dt, first === Infinity ? -1 : this.hub.time - first);
    if (j?.type === "prismatic") this.solver.value.set(j.child, (slide.mm / 8) * Math.sign(j.dir.dot(new THREE.Vector3(...d.way))));
    if (this.atWork) slide.note(this.hub.time, this.cardNo() !== null);
  }
  /** Somebody at the page moves the slide, to so many mm out. Whoever plays by themselves stops. */
  slideTo(mm: number) { this.slide?.to(mm); if (this.hand === undefined) this.hand = null; }

  // --- a finger that pushes an arm ------------------------------------------------------
  finger: Finger | null = null;
  private poke(dt: number) {
    const { finger, hub } = this, d = this.project.finger;
    if (!finger || !d) return;
    finger.step(dt, this.lookedAt === null || !this.atWork || hub.time - this.looked > 1 ? null : hub.time - this.lookedAt, hub.angles()[d.arm as Port] ?? 0, this.atWork);
  }
  /** An arm that comes down on the table stops there, and its motor stalls. */
  private onTable(want: Record<string, number>) {
    const d = this.finger && this.project.finger; if (!d) return;
    const at = Math.min(d.table[1], Math.max(d.table[0], want[d.arm] ?? 0));
    if (at !== want[d.arm]) this.reached = this.solver.update({ ...want, [d.arm]: at });
  }
  /** It goes along with the sensor, and in and out along its button. */
  private fingerAt() {
    const i = this.project.placements.findIndex(p => p.part === "force" && p.args?.port === this.project.finger!.port), out = new THREE.Vector3(1, 0, 0).transformDirection(placementMatrix(this.project.placements[i]));
    return this.bodyMatrix(this.mech.bodyOf.get(`${i}:main`) ?? this.mech.root).clone().multiply(new THREE.Matrix4().makeTranslation(...out.multiplyScalar(this.finger!.gap).toArray()));
  }

  // --- a hand that picks things up ------------------------------------------------------
  /** Only in a world where a program can run: the pages for building don't show what stands on the table. */
  things: Hold | null = null;
  /** Where the two sides of the grip are, which way the button points, and the way from the finger's motor to its tip that the push works on, in holes. */
  private handAt() {
    const d = this.project.hold!, P = this.project.placements, { eyes: [{ from, dir }] } = this.eyes("force", "force", d.port as Port), m = P.findIndex(p => p.part in MOTORS && p.args?.port === d.finger);
    const at = (i: number, sub = "main") => new THREE.Vector3(...P[i].pos).applyMatrix4(this.bodyMatrix(this.mech.bodyOf.get(`${i}:${sub}`) ?? this.mech.root));
    const tip = at(d.tip), arm = tip.clone().sub(at(m, "housing")), axis = new THREE.Vector3(0, 0, 1).transformDirection(placementMatrix(P[m])).transformDirection(this.bodyMatrix(this.mech.bodyOf.get(`${m}:housing`) ?? this.mech.root));
    return { dir, lever: Math.abs(arm.cross(dir).dot(axis)), at: { x: from.dot(dir), y: from.y, low: tip.y - d.radius + BUTTON, gap: tip.sub(from).dot(dir) - d.radius } satisfies Hand };
  }
  /** The table and a thing under the hand stop the arm, and a thing that pushes back stops the finger: then their motors stall. */
  private grasp(dt: number, want: Record<string, number>) {
    const { things } = this, d = this.project.hold; if (!things || !d) return;
    const go = { ...want }, set = (port: string, to: number) => { if (go[port] === to) return; go[port] = to; this.reached = this.solver.update(go); };
    set(d.arm, Math.min(d.table[1], Math.max(d.table[0], go[d.arm] ?? 0)));
    set(d.finger, Math.max(d.shut, go[d.finger] ?? 0));
    if (things.onTop(this.handAt().at)) set(d.arm, this.lastGood[d.arm] ?? go[d.arm]);
    const { lever, at } = this.handAt(), most = MOTORS[this.project.placements.find(p => p.args?.port === d.finger && p.part in MOTORS)!.part].hold / (lever * 0.8), back = things.back(at, most);
    if (back > 0) set(d.finger, go[d.finger] + THREE.MathUtils.radToDeg(back / lever));
    this.lastGood = go;
    things.step(dt, this.handAt().at, most, this.atWork);
  }

  // --- where the motors have been ----------------------------------------------------------
  trail: Trail | null = null;
  /** The lines on the floor and the clock between them. */
  track: Track | null = null;

  // --- reels with pictures ----------------------------------------------------------------
  /** The plays since the start: what each reel showed when all of them stood still. */
  reels: Reels | null = null;
  private countPlays() {
    const { reels, hub } = this;
    if (!reels) return;
    const m = this.project.reels!.ports.map(p => hub.motors[p as Port]);
    reels.step(hub.time, m.map(x => x?.angle ?? 0), m.every(x => !x || x.mode === "idle"), this.atWork, this.pulls, hub.matrix);
  }
  /** How many parcels lie on the robot. It stays like that at a new start. */
  loaded = 0;
  /** Somebody puts so many parcels on it, from now on. */
  load(count: number) {
    const f = this.project.freight; if (!f) return;
    this.loaded = Math.max(0, Math.min(f.parcels.length, count));
    f.parcels.forEach((p, k) => this.dyn?.freight(p.at, f.on, k < this.loaded ? p.grams : 0));
  }
  /** Scenery that is stuck to a part, by placement. */
  private stuck = new Map<number, number>();

  // --- sticks and drums -----------------------------------------------------------------
  /** Which drum was knocked on, and when. */
  drums: Drums | null = null;
  private knock() {
    // a stick moved by hand or by a slider makes no sound
    if (!this.drums || !this.atWork) return;
    const list = this.project.drums!, sticks = list.map(d => {
      const p = new THREE.Vector3(...d.tip).applyMatrix4(placementMatrix(this.project.placements[d.by])).applyMatrix4(this.bodyMatrix(this.mech.bodyOf.get(`${d.by}:main`) ?? this.mech.root));
      const at = new THREE.Vector3(...d.at).applyMatrix4(this.bodyMatrix(this.mech.root));
      return { above: p.y - at.y - (d.radius ?? 0), aside: Math.hypot(p.x - at.x, p.z - at.z) }; // nothing stops a stick: it can go through its drum
    });
    for (const i of this.drums.step(this.hub.time, sticks)) this.hub.knock(list[i].tone);
  }

  // --- a slice of bread in a toaster --------------------------------------------------
  /** How brown it is. The toaster is on while a program is at work. */
  toast: Toast | null = null;
  private toasted = 0;
  private toastMatrix() { const { mech, project } = this; return this.bodyMatrix(mech.bodyOf.get(`${project.toast!.on}:main`) ?? mech.root); }
  private brown() {
    if (!this.toast) return;
    const t = this.hub.time, at = new THREE.Vector3(...this.project.placements[this.project.toast!.at].pos);
    this.toast.step(this.atWork ? Math.max(0, t - this.toasted) : 0, at.clone().applyMatrix4(this.toastMatrix()).y - at.y); this.toasted = t;
  }

  // --- somebody who comes past ----------------------------------------------------------
  passers: Passers | null = null;
  /** When the program first looked at a distance sensor: the visits start there. */
  private lookedOut: number | null = null;
  /** When it last did. Nobody comes by themselves when no program has looked for a second. */
  private looksOut = -1;
  /** Passengers who get on and off. */
  riders: Riders | null = null;
  private pass(dt: number) {
    this.riders?.step(dt, this.bodyMatrix(this.mech.root), this.hub.angles()[this.project.riders!.door.port as Port] ?? 0);
    this.passers?.step(dt, this.lookedOut === null || this.hub.time - this.looksOut > 1 ? null : this.hub.time - this.lookedOut, this.hub.angles(), (who, at) => this.inTheWay(this.project.passers!.list[who].at, at));
    const touch = this.project.passers?.touch as Port | undefined;
    if (touch && this.project.placements.some(p => p.part === "force" && p.args?.port === touch && p.step <= this.step)) this.passers!.feel(dt, this.force(touch), this.hub.matrix, this.hub.angles());
  }
  /** Whether a moving part of the robot is where this block of scenery would be. */
  private inTheWay(i: number, by: [number, number, number]) {
    const p = this.project.placements[i], a = p.args!, here = new THREE.Matrix4().makeTranslation(...by).multiply(placementMatrix(p)), inv = here.clone().invert(), h = new THREE.Vector3(+a.x / 2, +a.y / 2, +a.z / 2);
    const box = new THREE.Box3(h.clone().negate(), h), wide = box.clone().applyMatrix4(here), q = new THREE.Vector3();
    return this.boxes.some(pb => {
      if (pb.body === this.mech.root || !pb.pts) return false;
      const m = this.bodyMatrix(pb.body);
      if (!pb.box.clone().applyMatrix4(m).intersectsBox(wide)) return false;
      for (let k = 0; k < pb.pts.length; k += 3) if (box.containsPoint(q.set(pb.pts[k], pb.pts[k + 1], pb.pts[k + 2]).applyMatrix4(m).applyMatrix4(inv))) return true;
      return false;
    });
  }
  /** Where somebody who passes is, or what they took. Null for anything else. */
  private passing(i: number): THREE.Matrix4 | "gone" | null {
    if (i === this.project.finger?.at) return this.finger && this.finger.seen() > 0 ? this.fingerAt() : "gone";
    if (this.slide && i === this.project.slide!.hand) return this.slide.seen() > 0 ? this.bodyMatrix(this.mech.bodyOf.get(`${this.project.slide!.on}:main`)!) : "gone";
    if (this.pusher && i === this.project.push!.hand) return this.pusher.hand(this.bodyMatrix(this.mech.root)) ?? "gone";
    const caller = this.project.calls?.list.findIndex(c => c.finger === i) ?? -1;
    if (caller >= 0) { const up = this.calls?.above(caller, this.hub.time) ?? null; return up === null ? "gone" : new THREE.Matrix4().makeTranslation(0, up, 0); }
    const thing = this.project.hold?.list.findIndex(t => t.at === i) ?? -1;
    if (thing >= 0) {
      const now = this.things?.pose(thing); if (!now) return "gone";
      const { dir } = this.handAt(), p = this.project.placements[i].pos, flat = now.dent === undefined ? now.wide : 1, thick = 1 + (1 - flat) * 0.3;
      return new THREE.Matrix4().makeTranslation(p[0] + dir.x * now.by, now.up, p[2] + dir.z * now.by).multiply(new THREE.Matrix4().makeScale(...(Math.abs(dir.x) > 0.5 ? [flat, 1, thick] : [thick, 1, flat]) as [number, number, number])).multiply(new THREE.Matrix4().makeTranslation(-p[0], 0, -p[2]));
    }
    const rider = this.riders ? this.project.riders!.list.findIndex(p => p.at === i) : -1;
    if (rider >= 0) {
      const now = this.riders!.pose(rider), p = this.project.placements[i];
      return now ? new THREE.Matrix4().makeRotationY(now.yaw).setPosition(now.at).multiply(new THREE.Matrix4().makeTranslation(-p.pos[0], +p.args!.y / 2 - p.pos[1], -p.pos[2])) : "gone";
    }
    const list = this.project.passers?.list;
    if (!list || !this.passers) return null;
    const who = list.findIndex(p => p.at === i), by = who >= 0 ? this.passers.offset(who) ?? "gone" : this.passers.carried(list.findIndex(p => p.takes === i));
    return by && by !== "gone" ? new THREE.Matrix4().makeTranslation(...by) : by as "gone" | null;
  }
  /** Whether this piece of scenery is there now. */
  shows(i: number) { const parcel = this.project.freight?.parcels.findIndex(p => p.at === i) ?? -1; return parcel < 0 ? this.passing(i) !== "gone" : parcel < this.loaded; }
  /** Where a thing in the hand was pressed in, and how wide it is there, as a part of its own width. `dir`: the way the button points. Null when it is whole. */
  dented(i: number): { up: number; wide: number; dir: THREE.Vector3 } | null {
    const now = this.things?.pose(this.project.hold!.list.findIndex(t => t.at === i));
    return now?.dent === undefined ? null : { up: now.dent, wide: now.wide, dir: this.handAt().dir };
  }
  /** How much of it can be seen, 0 to 1: a hand that pushes or pulls fades in and out. */
  seen(i: number) { const thing = this.project.hold?.list.findIndex(t => t.at === i) ?? -1; return thing >= 0 ? this.things?.seen(thing) ?? 0 : this.finger && i === this.project.finger!.at ? this.finger.seen() : this.slide && i === this.project.slide!.hand ? this.slide.seen() : this.pusher && i === this.project.push!.hand ? this.pusher.seen() : 1; }

  // --- cards somebody holds in front of a sensor ------------------------------------
  /** When the program first looked at a colour or a force sensor: the visitors' time starts there. */
  private lookedAt: number | null = null;
  /** When it last looked at a force sensor. A visitor who comes to press goes away again when no program has looked for a second. */
  private looked = -1;
  private away = new Set<number>();
  private visitorsCome() {
    const c = this.project.cards;
    if (!c?.tap || this.lookedAt === null) return;
    const t = this.hub.time - this.lookedAt;
    this.visitors.forEach(([from], k) => { if (!this.came.has(k) && t >= from - SLIDE) { this.came.add(k); if (this.hub.time - this.looked > 1) this.away.add(k); } });
  }
  private came = new Set<number>();
  /** The card held by hand (its place in the list, null for none). Undefined: the visitors come by themselves. */
  private hand: number | null | undefined;
  /** Which card is held now, by its place in the list, or null. */
  cardNo(): number | null {
    if (this.hand !== undefined) return this.project.cards?.tap ? this.taps.find(([from, to]) => this.hub.time >= from && this.hub.time < to)?.[2] ?? null : this.hand;
    const t = this.lookedAt === null ? -1 : this.hub.time - this.lookedAt;
    return this.visitors.find(([from, to], i) => !this.away.has(i) && t >= from && t < to)?.[2] ?? null;
  }
  /** The cards that the program has seen with a colour sensor, one after the other: when it first saw each, and its place in the list. */
  cardsSeen: { t: number; no: number }[] = [];
  private cardBefore: number | null = null;
  /** The colours that the program has read with its colour sensors, in the hub's numbers, −1 for nothing near enough: each time one read another colour than before. */
  coloursSeen: { t: number; port: Port; colour: number }[] = [];
  private colourBefore = new Map<Port, number>();
  private saw(port: Port, colour: number) {
    if (this.colourBefore.get(port) !== colour) this.coloursSeen.push({ t: this.hub.time, port, colour });
    this.colourBefore.set(port, colour);
  }
  private notice() {
    const no = this.cardNo();
    if (no !== null && no !== this.cardBefore) this.cardsSeen.push({ t: this.hub.time, no });
    this.cardBefore = no;
  }
  card() { const k = this.cardNo(); return k === null ? null : this.project.cards?.list[k] ?? null; }
  /** Which card is in the picture, and how far it still is from its place: 0 is there, 1 is a whole `from` away. */
  cardShown(): { no: number; away: number } | null {
    const no = this.cardNo(), c = this.project.cards;
    if (no !== null) return { no, away: 0 };
    if (!c?.from || this.lookedAt === null || this.hand !== undefined) return null;
    const t = this.hub.time - this.lookedAt;
    for (const [i, [from, to, k]] of this.visitors.entries()) {
      if (this.away.has(i)) continue;
      if (t >= from - SLIDE && t < from) return { no: k, away: (from - t) / SLIDE };
      if (t >= to && t < to + SLIDE && !c.list[k].kept) return { no: k, away: (t - to) / SLIDE };
    }
    return null;
  }
  /** Hold up a card, or none. The visitors stay away until the next start. With `tap` it is a press, and quick clicks are pressed one after the other. */
  hold(card: number | null) {
    this.hand = card;
    this.slide?.hold();
    const { tap } = this.project.cards ?? {}, last = this.taps[this.taps.length - 1];
    if (!tap || card === null) return;
    const from = last ? Math.max(this.hub.time, last[1] + 0.1) : this.hub.time;
    this.taps.push([from, from + tap, card]);
  }
  /** The presses by hand: from when to when, and with which card. */
  private taps: [from: number, to: number, card: number][] = [];
  private noCards() { this.calls?.reset(); this.cardsSeen = []; this.coloursSeen = []; this.colourBefore.clear(); this.cardBefore = null; this.passers?.reset(); this.lookedOut = null; this.looksOut = -1; this.lookedAt = null; this.hand = undefined; this.looked = -1; this.came.clear(); this.away.clear(); this.taps = []; this.called = null; }

  // --- a lever for somebody to flip ----------------------------------------------------
  /** How long the lever was on each time, in seconds. The last one still counts while it is on. */
  leverOn: number[] = [];
  /** How often a hand has pulled it, counted from when the hand begins. When the motor turns it over, that is none. */
  pulls = 0;
  /** Whether the lever is over on its "on" side now, since when it has been so, when a program last looked, what the hand is doing to it, and how long ago the motor let go. */
  private flick = { on: false, since: 0, read: -1, own: false, push: false, pulling: false, rest: 1, held: 0 };
  /** Somebody flips the lever. The visitors stay away until the next start. */
  flip() { this.flick.own = true; this.flick.push = true; }
  private noLever() { this.leverOn = []; this.pulls = 0; this.flick = { on: false, since: 0, read: -1, own: false, push: false, pulling: false, rest: 1, held: 0 }; }
  /** Before a step: the visitor or the hand. Returns the port when nothing holds the lever's motor. */
  private leverBefore(dt: number): string | undefined {
    const l = this.project.lever, m = l && this.hub.motors[l.port as Port];
    // with the physics engine the lever's motor lets go for good only when no program drives it; without it a hand waits until the motor stands still
    if (!l || !m || (this.dyn ? m.told : m.mode !== "idle")) {
      // the motor has taken over from the hand: that pull is done. One asked for since then waits until the motor stands still
      if (this.flick.pulling) this.flick.pulling = this.flick.push = false;
      this.flick.rest = 0;
      return undefined;
    }
    const f = this.flick, turn = this.leverOn.length;
    if (f.read >= 0 && this.hub.time - f.read < 0.2 && !f.own && !f.on && !f.push && turn < l.visitors.length && this.hub.time - f.since >= l.visitors[turn]) f.push = true;
    // nobody grabs a lever in the moment in which the motor lets go of it
    if ((f.rest += dt) >= 0.2 && f.push) {
      if (!f.pulling && !f.on) this.pulls++;
      f.pulling = true;
      const d = l.on - m.angle, by = 300 * dt;
      m.angle += Math.max(-by, Math.min(by, d)); f.held = 0.05;
      if (Math.abs(d) <= by) f.push = f.pulling = false;
    }
    return (f.held -= dt) > 0 ? undefined : l.port;
  }
  private leverAfter(dt: number, loose: string | undefined) {
    const l = this.project.lever, m = l && this.hub.motors[l.port as Port];
    if (!l || !m) return;
    const now = this.dyn ? this.dyn.at()[l.port] ?? 0 : m.angle, f = this.flick, on = now / l.on > 0.5;
    if (loose) m.angle = now;
    if (on && !f.on) this.leverOn.push(0);
    if (on) this.leverOn[this.leverOn.length - 1] += dt;
    if (on !== f.on) { f.on = on; f.since = this.hub.time; }
  }

  /** Put the robot at the program's start position with all motors at 0. */
  resetToStart() {
    this.hub.reset(); this.noCards(); this.noLever(); this.rained = 0; this.rain?.reset(); this.pen?.reset(); this.toast?.reset(); this.drums?.reset(); this.loader?.reset(); this.pan?.reset(); this.pusher?.reset(); this.dial?.reset(); this.slide?.reset(); this.finger?.reset(); this.things?.reset(); this.coarse = 0; this.reels?.reset(); this.trail?.reset(); this.track?.reset(); this.starting = false; this.tiles?.reset(); this.riders?.reset(); this.saddle?.reset(); this.towers?.reset(); this.asked.clear(); this.leaned = -1; this.toasted = 0; this.worked = -1;
    if (this.dyn) { this.dyn.reset(); this.throws?.reset(this.dyn); this.rounds?.reset(this.dyn); this.putDown(this.dyn); this.reached = {}; this.copyDyn(); this.draw(); return; }
    const s = this.project.start ?? {};
    this.solver.value.clear();
    this.solver.place(s.x ?? 0, s.z ?? 0, s.yaw ?? 0, s.y ?? 0);
    this.payload.identity(); this.carriedBy = null; this.grip?.reset(); this.lastGood = {};
    this.reached = {};
    const arm = (this.finger && this.project.finger) || (this.things && this.project.hold), m = arm && this.hub.motors[arm.arm as Port];
    if (m) m.angle = arm.table[0]; // no motor holds it yet, so it lies there
    this.solver.update(m ? this.hub.angles() : {});
    this.draw();
  }
  resetToBuilt() {
    this.hub.reset(); this.noCards(); this.noLever(); this.rained = 0; this.rain?.reset(); this.pen?.reset(); this.toast?.reset(); this.drums?.reset(); this.loader?.reset(); this.pan?.reset(); this.pusher?.reset(); this.dial?.reset(); this.slide?.reset(); this.finger?.reset(); this.things?.reset(); this.coarse = 0; this.reels?.reset(); this.trail?.reset(); this.track?.reset(); this.starting = false; this.tiles?.reset(); this.riders?.reset(); this.saddle?.reset(); this.towers?.reset(); this.asked.clear(); this.leaned = -1; this.toasted = 0; this.worked = -1;
    this.lastGood = {};
    if (this.dyn) { this.dyn.reset(); this.throws?.reset(this.dyn); this.rounds?.reset(this.dyn); this.putDown(this.dyn); this.reached = {}; this.copyDyn(); this.draw(); return; }
    this.solver.value.clear();
    this.solver.place(0);
    this.payload.identity(); this.carriedBy = null; this.grip?.reset(); this.lastGood = {};
    this.reached = {};
    this.solver.update({});
    this.draw();
  }

  /** Called by the 3D view once it has measured every part. */
  setBoxes(boxes: PartBox[]) {
    this.boxes = boxes;
    const minY = new Map<number, number>();
    for (const b of boxes) minY.set(b.body, Math.min(minY.get(b.body) ?? Infinity, b.box.min.y));
    this.solver.restMinY = minY;
  }

  /** Real dynamics (gravity, contact), for the mechanisms that need it; null: exact kinematics. */
  dyn: Dynamics | null = null;
  useDynamics(d: Dynamics | null) {
    this.dyn?.free();
    this.dyn = d;
    this.hub.reset(); this.reached = {};
    this.pen?.reset(); this.toast?.reset(); this.drums?.reset(); this.loader?.reset(); this.pan?.reset(); this.pusher?.reset(); this.dial?.reset(); this.slide?.reset(); this.finger?.reset(); this.things?.reset(); this.coarse = 0; this.reels?.reset(); this.trail?.reset(); this.track?.reset(); this.starting = false; this.tiles?.reset(); this.riders?.reset(); this.saddle?.reset(); this.towers?.reset(); this.asked.clear(); this.leaned = -1; this.toasted = 0; this.worked = -1;
    this.throws?.reset(d); this.rounds?.reset(d); if (d) this.putDown(d); this.load(this.loaded);
    if (d) this.copyDyn();
    this.draw();
  }
  private copyDyn() {
    const d = this.dyn!;
    for (const [b, m] of d.matrix) this.solver.matrix.set(b, m);
    for (const j of this.mech.joints) this.solver.value.set(j.child, d.angle(j));
  }

  /** Advance by one picture of dt seconds, in steps of at most 1/240 s: the page and the checks both do it this way. */
  frame(dt: number) {
    if (this.atWork) this.coarse = Math.max(this.coarse, dt);
    const n = Math.max(1, Math.ceil(dt * 240 - 1e-6));
    for (let i = 0; i < n; i++) this.tick(dt / n);
  }
  /** Advance the simulation by dt seconds. */
  tick(dt: number) {
    if (this.hub.busy) { this.worked = this.hub.time; this.starting = false; }
    this.visitorsCome();
    this.move(dt);
    if (this.atWork) this.trail?.step(this.hub.time, { ...this.hub.angles(), ...this.reached }); // where they are, not where they were told to be
    if (this.track && this.atWork) { const n = new THREE.Vector3(...this.track.def.nose).applyMatrix4(this.bodyMatrix(this.mech.root)); this.track.step(this.hub.time, n.x, n.z); }
    this.pass(dt); // last, so that a hand feels the lid where it is now
    this.stand();
  }
  private move(dt: number) {
    if (this.dyn) {
      this.hub.tick(dt, this.reached, this.dyn.stalledPorts(), this.dyn.at());
      const loose = this.leverBefore(dt), free = this.coasting(dt);
      this.reached = this.dyn.step(dt, this.hub.angles(), loose ? [loose, ...free] : free);
      this.leverAfter(dt, loose);
      this.coasted(free);
      this.push(dt, free);
      this.loader?.step(dt, this.dyn.at(), this.atWork, this.dyn, this.dyn.matrix.get(this.mech.root));
      this.weigh(dt);
      this.throws?.step(dt, this.dyn.at(), this.atWork, this.dyn);
      if (this.rounds) this.rounds.step(dt, this.hub.time, this.dyn.matrix.get(this.mech.bodyOf.get(`${this.project.rounds!.tray}:main`)!)!, this.dyn);
      if (this.die) { const i = this.project.die!.at, d = this.dyn; this.die.step(dt, this.hub.time, d.propAt(i), d.propTurn(i), d.propPace(i).length(), d.propSpin(i)); }
      this.copyDyn();
      this.ride(); this.topple();
      this.brown();
      this.knock();
      this.draw();
      return;
    }
    this.hub.tick(dt, this.reached);
    this.turnDial(dt);
    this.pull(dt); this.poke(dt);
    // a robot that needs the physics engine waits for it: a flip asked for before that comes afterwards
    if (this.project.engine !== "dynamic") this.leverAfter(dt, this.leverBefore(dt));
    this.countPlays();
    const want = this.hub.angles(), last = this.lastGood;
    this.reached = this.solver.update(want);
    this.onTable(want); this.grasp(dt, want);
    if (this.collider) {
      const moved = Object.keys(want).some(p => Math.abs((want[p] ?? 0) - (this.lastGood[p] ?? 0)) > 1e-6);
      const hits = () => this.collider!.check(b => this.solver.matrix.get(b) ?? new THREE.Matrix4(), true).length > 0;
      // it would hit something: the motor that turns it there stays where it was and reads short (stalled), the others go on
      if (moved && hits() && !Object.keys(want).some(p => { this.reached = this.solver.update({ ...want, [p]: this.lastGood[p] ?? 0 }); return !hits(); })) {
        this.solver.update(this.lastGood);
        this.reached = { ...this.lastGood };
      } else this.lastGood = { ...want, ...this.reached };
    }
    if (this.grip) {
      const pose = (b: number) => this.bodyMatrix(b);
      if (this.grip.blocked(pose)) {
        // a finger is up against the block: the motor that closes it stops, the others go on
        const one = Object.keys(want).find(p => { this.reached = this.solver.update({ ...want, [p]: last[p] ?? 0 }); return !this.grip!.blocked(pose); });
        if (one === undefined) this.reached = this.solver.update(last);
      }
      this.lastGood = { ...want, ...this.reached };
      this.grip.step(pose, dt);
    }
    this.updatePayload();
    this.rainOn();
    this.brown();
    this.knock();
    this.draw();
  }

  /** Turn a motor by hand (sliders). */
  setMotor(port: string, deg: number) {
    const m = this.hub.motors[port as Port];
    if (m) { m.angle = deg; m.mode = "idle"; this.reached[port] = deg; if (port === this.project.lever?.port) this.flick.held = 0.2; this.slid.set(port, 0.2); } // a turn by hand isn't a stall
  }

  /** Turn a motor all the way to an angle, outside of time. In small steps, so a linkage keeps to its side. True when nothing was in the way. */
  turnTo(port: string, deg: number): boolean {
    const from = this.hub.angles()[port] ?? 0, n = Math.max(1, Math.ceil(Math.abs(deg - from) / 3));
    for (let i = 1; i <= n; i++) { this.setMotor(port, from + ((deg - from) * i) / n); this.tick(0); }
    return Math.abs((this.reached[port] ?? 0) - deg) < 0.5;
  }

  /** A loose prop moved by the physics (a ball) or by a hand (a block): its pose, rest → now; null when it doesn't move on its own. */
  propMatrix(i: number) {
    const by = this.passing(i), on = this.stuck.get(i), die = this.project.die;
    if (i === die?.at && !this.dyn) {
      const [a, b, c] = [...die.ends, i].map(k => new THREE.Vector3(...this.project.placements[k].pos)), middle = c.clone().setY((a.y + b.y) / 2);
      return sliding(this.bodyMatrix(this.mech.bodyOf.get(`${die.ends[0]}:main`) ?? this.mech.root), middle, c);
    }
    if (on !== undefined) return this.bodyMatrix(this.mech.bodyOf.get(`${on}:main`) ?? this.mech.root);
    return (by instanceof THREE.Matrix4 ? by : null) ?? (i === this.project.pen?.at ? this.penMatrix() : i === this.project.pen?.paper?.at ? this.paperMatrix() : i === this.project.toast?.at ? this.toastMatrix() : null) ?? this.dyn?.propMatrix(i) ?? (this.grip?.placement === i ? this.grip.matrix() : null);
  }

  bodyMatrix(body: number) { return this.solver.matrix.get(body) ?? new THREE.Matrix4(); }

  // --- pallet: lies on the floor until something lifts it from underneath -------
  private updatePayload() {
    if (this.payloadBox.isEmpty()) return;
    if (this.carriedBy !== null) {
      const m = this.bodyMatrix(this.carriedBy).clone().multiply(this.carryOffset);
      const y = new THREE.Vector3().setFromMatrixPosition(m).y;
      if (y <= 0.002) {
        // back on the floor: keep where it is, drop any height
        m.elements[13] = 0;
        this.payload.copy(m);
        this.carriedBy = null;
      } else this.payload.copy(m);
      return;
    }
    const pal = this.payloadBox.clone().applyMatrix4(this.payload);
    const deck = pal.min.y + DECK_BOTTOM;
    const under = new Set<number>();
    const v = new THREE.Vector3();
    this.boxes.forEach((pb, k) => {
      if (pb.body === this.mech.root || !pb.pts) return;
      const M = this.bodyMatrix(pb.body);
      if (!pb.box.clone().applyMatrix4(M).intersectsBox(pal.clone().expandByScalar(0.5))) return;
      // highest and lowest points of this part that are inside the pallet's footprint
      let top = -Infinity, bottom = Infinity;
      for (let i = 0; i < pb.pts.length; i += 3) {
        v.set(pb.pts[i], pb.pts[i + 1], pb.pts[i + 2]).applyMatrix4(M);
        if (v.x < pal.min.x + 0.2 || v.x > pal.max.x - 0.2 || v.z < pal.min.z + 0.2 || v.z > pal.max.z - 0.2) continue;
        top = Math.max(top, v.y); bottom = Math.min(bottom, v.y);
      }
      if (!isFinite(top)) return;
      if (top <= deck + 0.01) { under.add(k); return; }
      // it was under the deck a moment ago and has risen into it: it lifts the pallet
      if (this.wasUnder.has(k) && bottom < deck && this.carriedBy === null) {
        this.payload.premultiply(new THREE.Matrix4().makeTranslation(0, top - deck, 0));
        this.carriedBy = pb.body;
        this.carryOffset = this.bodyMatrix(pb.body).clone().invert().multiply(this.payload);
      }
    });
    this.wasUnder = under;
  }

  // --- sensors (sim/sense.ts) ------------------------------------------------------
  /** The eyes of the sensor on a port, where they are now. */
  private eyes(part: string, name: string, port: Port) {
    const at = this.project.placements.findIndex(p => p.part === part && p.args?.port === port && p.step <= this.step);
    const eyes = this.mech.sensors.filter(x => x.placement === at);
    if (!eyes.length) throw new Error(`ENODEV: no ${name} sensor on port ${port}`);
    return { at, eyes: eyes.map(s => { const M = this.bodyMatrix(s.body); return { from: s.pos.clone().applyMatrix4(M), dir: s.dir.clone().transformDirection(M) }; }) };
  }
  /** Millimetres to what is in front, −1 when nothing is in range. */
  /** How the hub is turned from where it started (degrees): yaw to the left, front up, left side up. x is forward. */
  tilt(): [number, number, number] {
    const at = this.project.placements.findIndex(p => p.part === "hub"), e = this.bodyMatrix(this.mech.bodyOf.get(`${at}:main`) ?? this.mech.root).elements, deg = THREE.MathUtils.radToDeg;
    return [deg(Math.atan2(-e[2], e[0])), deg(Math.asin(THREE.MathUtils.clamp(e[1], -1, 1))), deg(Math.asin(THREE.MathUtils.clamp(-e[9], -1, 1)))];
  }
  distance(port: Port): number {
    const { at, eyes } = this.eyes("distance", "distance", port);
    const best = Math.min(...eyes.map(e => (this.senses.look(e.from, e.dir, SENSOR_MAX_MM / 8, new Set([at]))?.d ?? Infinity) * 8));
    return !isFinite(best) || best < SENSOR_MIN_MM ? -1 : Math.round(best);
  }
  colour(port: Port) { const { at, eyes } = this.eyes("colour", "colour", port); return this.senses.colour(eyes[0].from, eyes[0].dir, new Set([at])); }
  /** Newtons on the button, 0 to 10. It gives way by 4 mm at most. */
  force(port: Port): number {
    const { at, eyes } = this.eyes("force", "force", port), b = this.buttons.get(at)!, dir = eyes[0].dir, finger = this.finger && this.project.finger!.port === port ? this.project.finger!.at : -1, held = this.project.hold?.port === port ? this.project.hold.list.map(t => t.at) : [];
    const deep = this.senses.push(eyes[0].from.clone().addScaledVector(dir, -0.5), dir, b.len + 0.5, new Set([at, finger, ...held, ...b.parts]));
    const wide = b.front.length ? this.senses.bump(b.front.map(p => p.clone().applyMatrix4(this.bodyMatrix(this.mech.sensors.find(x => x.placement === at)!.body))), dir) : 0;
    return Math.min(10, Math.max(0, deep * 20, wide * 20, finger < 0 ? 0 : this.finger!.newtons, held.length ? this.things?.newtons ?? 0 : 0)); // the finger says itself how hard it pushes, however it is held, and so does a thing in the hand
  }
  /** What sits on a force sensor's button: an axle in it, and anything locked to that axle. */
  private button(i: number) {
    const P = this.project.placements, M = placementMatrix(P[i]), tip = new THREE.Vector3(3.5, 0, 0).applyMatrix4(M), dir = new THREE.Vector3(1, 0, 0).transformDirection(M);
    let len = 0; const parts = new Set<number>();
    const reach = (p: THREE.Vector3) => { const d = p.clone().sub(tip), t = d.dot(dir); return d.addScaledVector(dir, -t).length() < 0.1 ? t : null; };
    P.forEach((p, k) => {
      if (p.part !== "axle" || p.step > this.step) return;
      const m = placementMatrix(p), half = +(p.args?.length ?? 2) / 2, ends = [-half, half].map(z => reach(new THREE.Vector3(0, 0, z).applyMatrix4(m)));
      if (ends[0] === null || ends[1] === null || Math.min(ends[0], ends[1]) > -0.4 || Math.max(ends[0], ends[1]) < 0) return;
      parts.add(k); len = Math.max(len, ends[0], ends[1]);
    });
    if (parts.size) P.forEach((p, k) => {
      if (k === i || parts.has(k) || p.step > this.step || p.prop) return;
      for (const c of specOf(p)?.connectors ?? []) {
        if (c.kind !== "axleHole") continue;
        const t = reach(new THREE.Vector3(...c.pos).applyMatrix4(placementMatrix(p)));
        if (t !== null && t > -0.5 && t < len + 0.5) { parts.add(k); len = Math.max(len, t + 0.5); }
      }
    });
    // a bumper: the foremost points of what is on the axle, one in every square of 0.4
    const side = new THREE.Vector3(0, 1, 0).transformDirection(M), up = new THREE.Vector3(0, 0, 1).transformDirection(M), first = new Map<string, { t: number; p: THREE.Vector3 }>();
    for (const k of parts) if (P[k].part !== "axle") for (const s of shapesOf(P[k])) for (const q of sample(s, 0.4)) {
      const p = q.applyMatrix4(placementMatrix(P[k])), d = p.clone().sub(tip), t = d.dot(dir), key = `${Math.round(d.dot(side) / 0.4)},${Math.round(d.dot(up) / 0.4)}`;
      if (t > (first.get(key)?.t ?? -Infinity)) first.set(key, { t, p });
    }
    return { len, parts, front: [...first.values()].map(x => x.p) };
  }

  /** Carriage height above its rest position, in mm (0 if there is no lift). */
  liftMM(): number {
    for (const j of this.mech.joints) {
      if (j.type !== "prismatic") continue;
      return (this.solver.value.get(j.child) ?? 0) * Math.sign(j.dir.y || 1) * 8;
    }
    return 0;
  }

  /** Where the pallet is: how far it moved (mm), how high it is, whether something holds it. */
  payloadState() {
    const e = this.payload.elements;
    return { moved: Math.hypot(e[12], e[14]) * 8, height: e[13] * 8, carried: this.carriedBy !== null };
  }

  /** Live numbers for the readout box: every motor, every slide, every sensor. */
  readouts(): { label: string; value: string }[] {
    const out: { label: string; value: string }[] = [];
    for (const [port, a] of Object.entries(this.hub.angles())) out.push({ label: `Motor ${port}`, value: `${Math.round(a)}°` });
    if (this.project.readouts) out.push(...this.project.readouts(this));
    else for (const j of this.mech.joints) {
      if (j.type !== "prismatic") continue;
      const v = (this.solver.value.get(j.child) ?? 0) * Math.sign(j.dir.y || 1);
      out.push({ label: "Carriage height", value: `${Math.round(v * 8)} mm` });
    }
    this.project.placements.forEach(p => {
      if (p.part === "distance" && p.step <= this.step && p.args?.port) {
        const d = this.distance(p.args.port as Port);
        out.push({ label: `Distance ${p.args.port}`, value: d < 0 ? "nothing" : `${d} mm` });
      }
      if (p.part === "colour" && p.step <= this.step && p.args?.port) { const c = this.colour(p.args.port as Port); out.push({ label: `Colour ${p.args.port}`, value: `${COLOUR_NAMES[c.colour] ?? "nothing"}, ${c.light} %` }); }
      if (p.part === "force" && p.step <= this.step && p.args?.port) out.push({ label: `Force ${p.args.port}`, value: `${this.force(p.args.port as Port).toFixed(1)} N` });
    });
    return out;
  }
}
