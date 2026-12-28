import * as THREE from "three";
import { placementMatrix } from "../kinematics/assemble";
import { Build, type Model } from "../library/build";
import { realColours } from "../library/colours";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import { nameOf } from "../plans/parts";
import type { World } from "../sim/World";
import { alongCable, hasCable, routeCable, SOCKETS } from "./route";
import type { CallsDef, Cards, Component, DieDef, DrumDef, FingerDef, FreightDef, HoldDef, MechanicDemo, MotorControl, PanDef, PasserDef, PassersDef, Placement, ProgramDef, Project, PushDef, RainDef, RidersDef, RoundsDef, SlideDef, Step, ThrowsDef, TilesDef, V3 } from "./types";

/**
 * A robot, written the same way as a mechanism: a `build` that adds parts step by step (every helper of
 * `Build` works here too), and what to say about it. The tray at the start, the cables, the port letters
 * and the programming step at the end are made here.
 *
 * x is forward, z is right, y = 0 is the floor.
 */
export interface RobotDef {
  id: string; name: string; blurb: string; time: string; level: "Beginner" | "Beginner+" | "Intermediate" | "Advanced";
  /** `shape`: which one of `shapes` to build, from 0. */
  build: (b: Robot, shape: number) => void;
  /** A choice of shapes, such as four kinds of legs, that differ in the parts of one `step` (its title). Each must be a robot that can be built and works. */
  shapes?: { ask: string; step: string; names: string[] };
  /** Two lines with a clock between them. */
  track?: Project["track"];
  /** "dynamic": gravity, contact and friction decide what happens. Leave it out when wheels roll and nothing is pushed. */
  engine?: "dynamic";
  start?: Project["start"];
  /** Rain on a pane of `glass` (`tag`), and the beams that wipe it. */
  rain?: Omit<RainDef, "at" | "blades"> & { tag: string; blades: string[] };
  /** A `pen` (`tag`) that the part tagged `on` carries, and that leaves a line on the floor, or on `paper` that lies on another part and moves with it. */
  pen?: { tag: string; on: string; width?: number; paper?: { tag: string; on: string } };
  /** A slice of `toast` (`tag`) that the part tagged `on` carries, and that browns while it is down. */
  toast?: { tag: string; on: string };
  /** Somebody who puts the next loose block (`tags`, in this order) at `place` when a program has opened the fingers on the motors in `closed`. They come from `from` away, and let go when every one of those motors is between its two angles. */
  loader?: { tags: string[]; first?: number; place: V3; from: V3; closed: Record<string, [number, number]> };
  /** Buttons for somebody to press: the hub's left and right one, and the force sensor's. `finger`: the tag of the `block` of scenery that presses it. */
  calls?: Omit<CallsDef, "list"> & { list: { name: string; by: "left" | "right" | "force"; finger: string }[] };
  /** Somebody who puts things on the pan of a scale. `on`: the tag of the pan. Each thing is a loose `block` with a `tag`. */
  pan?: Omit<PanDef, "on" | "things"> & { on: string; things: { tag: string; name: string; color: string }[] };
  /** Pins that rub as they turn: the tag of one pin of the hinge, and how hard it rubs in N·cm. Other hinges turn without friction. */
  rubs?: Record<string, number>;
  /** Motors that turn freely, with their own drag, while no program drives them. The first gear on such a motor turns it. */
  coasts?: string[];
  /** Somebody who pushes the robot along and lets go. `hand`: the tag of the hand. */
  push?: Omit<PushDef, "hand"> & { hand: string };
  /** Somebody's finger that pushes a force sensor on an arm and goes along with it. `tag`: the `block` of scenery that is the finger. */
  finger?: Omit<FingerDef, "at"> & { tag: string };
  /** Things on the table, for a hand that closes one finger against the button of a force sensor. `tip`: the tag of the part at the tip of the finger. `tag`: the `block` of scenery that is the thing. */
  hold?: Omit<HoldDef, "tip" | "list"> & { tip: string; list: (Omit<HoldDef["list"][number], "at"> & { tag: string })[] };
  /** Tags of parts that stop each other, without the physics engine: a motor that turns one of them into another stalls. */
  solid?: string[];
  /** Scenery that is stuck to a part and goes where it goes: the tag of the scenery, and the tag of the part. */
  stuck?: Record<string, string>;
  /** Reels with pictures round them, each on its own motor. */
  reels?: Project["reels"];
  /** Tags of things in `loose` that stand on the robot, one part of each, for a check that asks when they fell: `w.towers`. Needs `engine: "dynamic"`. */
  towers?: string[];
  /** A ball or a paper dart that the robot throws (`ball`), and an open `box` or a flat mat to throw it into: `w.throws`. Somebody brings the ball back. Needs `engine: "dynamic"`. */
  throws?: Omit<ThrowsDef, "ball" | "box"> & { ball: string; box: string };
  /** Balls that go round on a tray that tips (`tray`, and the tags of the `balls`): `w.rounds`. The first is built on the tray, the others beside the robot, and buttons choose how many are on it. Needs `engine: "dynamic"`. */
  rounds?: Omit<RoundsDef, "tray" | "balls"> & { tray: string; balls: string[] };
  /** A loose cube with a colour on each side, by tag: `w.die` notes how it lands. Needs `engine: "dynamic"`. */
  die?: Omit<DieDef, "at" | "ends"> & { tag: string; ends: [string, string] };
  /** Parcels to load onto a part (`on`), by tag: buttons choose how many lie there, and `w.loaded` says it. Needs `engine: "dynamic"`. */
  freight?: Omit<FreightDef, "on" | "parcels"> & { on: string; parcels: { tag: string; grams: number }[] };
  /** Ports of motors that the world remembers all positions of, for a check that looks back: `w.trail`. */
  trail?: string[];
  /** A dial on a motor, for somebody to turn. */
  dial?: Project["dial"];
  /** A slide that no motor drives, for somebody to pull. `on`: the tag of a part of it. `hand`: the tag of the hand. */
  slide?: Omit<SlideDef, "on" | "hand"> & { on: string; hand?: string };
  /** What the sticks knock on: `on` is its tag and `by` the tag of the stick, `tip` the middle of its tip from its own origin, `at` where the two meet. */
  drums?: (Omit<DrumDef, "on" | "by"> & { on: string; by: string })[];
  /** A lever on a motor that no program drives, for somebody to flip. */
  lever?: Project["lever"];
  /** Coloured cards somebody holds in front of a sensor. `tag`: the `block` of scenery that is the card. */
  cards?: Omit<Cards, "at"> & { tag: string };
  /** Coloured tiles on the floor, that somebody can change. `tags`: the `tape` at each place, row by row, the farthest row first. */
  tiles?: Omit<TilesDef, "at"> & { tags: string[] };
  /** The notes it plays, from low to high, for the strip that shows what the hub beeps. */
  notes?: Project["notes"];
  /** Passengers who get on and off. `tag`: the `block` of scenery that is the passenger. */
  riders?: Omit<RidersDef, "list"> & { list: (Omit<RidersDef["list"][number], "at"> & { tag: string })[] };
  /** A figure that sits loose on a part and can be thrown off. `rider`: the tag of one of its parts. `on`: the tag of the part it sits on. The figure has to be in `loose` too. */
  saddle?: { rider: string; on: string };
  /** Somebody who comes past: `tag` is the `block` of scenery, `takes` the tag of what they carry off. */
  passers?: Omit<PassersDef, "list"> & { list: (Omit<PasserDef, "at" | "takes"> & { tag: string; takes?: string })[] };
  camera: Project["camera"];
  /** The camera of the program page, when the robot goes far: all of the place it drives in. */
  programCamera?: Project["programCamera"];
  /** What the finished-build screen says. */
  done: string;
  /** One slider for each motor. `from`: the title of the first step it makes sense in (default: when all is built). */
  controls: { port: string; label: string; min: number; max: number; from?: string }[];
  programs: (Omit<ProgramDef, "id" | "needs" | "type" | "check"> & { type?: ProgramDef["type"]; check?: (w: World, m: Model) => string | undefined })[];
  /** The pieces of the robot, each made in some steps (by title) or of some tagged parts. */
  components: { name: string; group: string; job: string; port?: string; steps?: string[]; tags?: string[] }[];
  demos?: { caption: string; code: string; from?: string }[];
  readouts?: (w: World, m: Model) => { label: string; value: string }[];
  /** Tags of parts that are meant to swing or roll freely. */
  free?: string[];
  /** Tags of light parts that a friction pin holds where they are put, because nothing pushes them: a mark, a flag. */
  still?: string[];
  /** Tags of parts that have to point exactly where `build` puts them, like the long hand of a clock. Without it, fitting the teeth of the gears may turn them by a few degrees. */
  upright?: string[];
  /** Tags of things that are built of parts, but lie or sit loose on the rest: one part of each. With `engine: "dynamic"` they can fall off. */
  loose?: string[];
}
type More = Partial<Omit<Step, "title" | "goal" | "do">>;

export class Robot extends Build {
  private more: More[] = [];
  private does: string[][] = [];
  private via: Record<string, { at: V3[]; exact?: boolean; gives?: [V3, V3] }> = {};
  /**
   * One build step: everything added until the next. `goal` says what is there at the end, `todo` what to do,
   * one instruction a line. Every part of it joins what is already there.
   */
  override step(title: string, goal: string, todo: string[] = [], more: More = {}) { super.step(title, goal); this.does.push(todo); this.more.push(more); return this; }
  /**
   * Places a port's cable has to pass, when the way it finds by itself is in the way of something that moves.
   * `gives`: two of these places. Before the first the cable goes with its motor, after the second it lies still, and in
   * between it winds round. Without them it gives all along.
   */
  cable(port: string, at: V3[], exact?: boolean, gives?: [V3, V3]) { this.via[port] = { at, exact, gives }; return this; }

  /**
   * A drive base in five steps: the hub between two Beam 15s, a medium motor along the outside of each (A left,
   * B right), wheels on their rotors at the back and, with `front`, two small free ones on legs at the front.
   *
   * With 56 mm wheels the side beams are at y = 3.5, z = ±4, their holes at x = −6 … 8. 88 mm wheels lift all of
   * it by 2. The drive wheels are at x = −4, the front ones at x = 8. The hub's middle is at (0, y + 1.5, 0), its
   * top 2 higher. Free for more: the insides of both beams at x = 5 … 7 (pins at z = ±3.5), and all of the hub's
   * other holes. Returns the height of the side beams.
   *
   * `hub: 2` puts the hub, and nothing else, 2 holes further forward. Its back is then right in front of the point
   * between the drive wheels, (-4, 0), which stays where it is when the robot turns on the spot. The hub's middle is
   * then at x = 2, and it covers the insides of the beams up to x = 7. Only with 56 mm wheels. `wheels: false` stops
   * after the motors, for something else on the rotors. With `front: true` as well it still gets the two small wheels.
   */
  base({ wheel = 56, wheels = true, front = wheels, hub = 0 }: { wheel?: 56 | 88; wheels?: boolean; front?: boolean; hub?: 0 | 2 } = {}): number {
    if (hub && wheel !== 56) throw new Error("base: with 88 mm wheels the hub stays at 0, or a pin of the hub and one of a front leg want the same hole");
    const y = wheel / 16, sides = [-1, 1], black = PLASTIC.black;
    this.step("Pins in the hub", "The hub is the body. Pins along its sides will hold the frame.",
      ["Lay the hub flat, light matrix up, the Bluetooth button to the front.", "Push 4 black pins into each long side: the lowest hole of each corner column, and the low hole between the column and the middle."],
      { check: "Eight pins, four on each long side.", tip: "<b>Two pins or more</b> between two parts lock them together. One pin alone would let them swivel." });
    this.add("hub", [hub, y + 1.5, 0], {}, "hub");
    for (const s of sides) for (const x of [-4, -2, 2, 4]) this.pin([hub + x, y, s * 3.5]);
    this.step("Side beams", "A long black beam on each side makes the chassis.", [`Press a black Beam 15 onto the pins on each side, sticking out ${hub ? "1 hole past the front of the hub and 3 past its back" : "3 holes past the front of the hub"}.`], { check: "The two beams end level with each other, at the front and at the back." });
    this.beam(15, [-6, y, -4], [0, 0, 0], black, "railA").beam(15, [-6, y, 4], [0, 0, 0], black, "railB");
    this.step("Drive motors", "A medium motor along the outside of each beam, rotors facing out at the back.",
      ["Push 2 black pins into the outside of each beam: holes 2 and 10 from the back.", "Lay a medium motor along each beam, white end at the back, rotor facing out, and press its bottom holes onto the pins."],
      { mechanism: "diff", check: "The two motors are mirror images.", tip: "<b>Mirror images</b> matter: to drive forwards the left motor turns one way and the right one the other. motor_pair handles that for you." });
    for (const s of sides) {
      for (const x of [-5, 3]) this.pin([x, y, s * 4.5]);
      this.add("motorM", [-4, y, s * 7.5], { rot: orient([-1, 0, 0], [0, -s, 0]), args: { port: s < 0 ? "A" : "B" } }, s < 0 ? "motorA" : "motorB");
    }
    if (wheels) {
    this.step("Drive wheels", "A wheel on each motor.", ["Push a grey Axle 5 into the cross hole in the middle of each rotor, 3 holes deep, so that 2 stick out.", "Press a wheel onto each axle, up to the motor."],
      { mechanism: "wheel", check: "Each wheel turns with its rotor and doesn't rub the motor." });
    for (const s of sides) { this.axle(5, [-4, y, s * 7.9]); this.add("wheel", [-4, y, s * 9.425], { args: { d: wheel, w: 14 } }, s < 0 ? "wheelA" : "wheelB"); }
    }
    if (!front) return y;
    this.step("Front wheels", "Two small wheels that turn freely keep the front up.",
      [wheel === 56 ? "Pin an azure L-beam 3×5 to the outside of each beam with 2 pins, in the second and the fourth hole from the front, long leg along the beam, short leg hanging down at the very front." : "Pin an azure L-beam 3×5 to the outside of each beam with 2 pins, short leg along the beam, long leg hanging down at the very front.",
        `From the inside, push the long end of a smooth long pin through the front hole of the beam and the leg's corner hole, up to the ring. Hang a ${wheel === 56 ? "yellow Beam 3" : "magenta Beam 5"} on its short end: a second leg.`,
        "Slide a small wheel onto an Axle 6 between two half bushes, at one end.", "Push the axle through the bottom holes of both legs from outside, and put a bush on its inner end.", "Do the same on the other side."],
      { check: wheels ? "All four wheels touch the table, and the small ones spin freely without sliding out." : "The two small wheels stand on the table and spin freely without sliding out. The back still lies on the motors.", tip: "<b>Free wheels</b> sit on axles in round holes, so they spin by themselves as the robot rolls. Two legs hold the axle in two places, so it can't lean." + (wheels ? " When it turns on the spot they have to skid a little: that is why they are small and narrow." : "") });
    for (const s of sides) {
      for (const x of wheel === 56 ? [5, 7] : [6, 7]) this.pin([x, y, s * 4.5]);
      if (wheel === 56) this.add("lbeam", [8, y, s * 5], { rot: orient([0, -1, 0], [-1, 0, 0]), args: { a: 3, b: 5, color: PLASTIC.azure } });
      else this.add("lbeam", [8, y, s * 5], { rot: orient([-1, 0, 0], [0, -1, 0]), args: { a: 3, b: 5, color: PLASTIC.azure } });
      this.add("longPin", [8, y, s * 4], { rot: orient([s, 0, 0], [0, 1, 0]) }).beam(wheel === 56 ? 3 : 5, [8, y, s * 3], [0, 0, -Math.PI / 2], PLASTIC.lightGrey);
      this.axle(6, [8, 1.5, s * 4.5]).bush([8, 1.5, s * 2]);
      for (const z of [5.75, 7.25]) this.add("halfBush", [8, 1.5, s * z]);
      this.add("wheel", [8, 1.5, s * 6.5], { args: { d: 24, w: 7 } }, s < 0 ? "frontA" : "frontB");
    }
    return y;
  }

  finish(def: RobotDef): Model & { cables: number } {
    if (!this.marks.length || this.marks[0].from > 0) throw new Error(`${def.id}: call step() before adding parts`);
    realColours(this.P);
    const steps: Step[] = [{ title: "Find all the parts", tray: true, goal: `Everything for the ${def.name.toLowerCase()}, laid out.`, do: ["Charge the hub first."] }];
    this.marks.forEach((m, k) => {
      this.P.slice(m.from, this.marks[k + 1]?.from).forEach(p => { p.step = steps.length; });
      steps.push({ title: m.title, goal: m.goal, do: this.does[k], ...this.more[k] });
    });
    // cables: one from every motor and sensor
    const devices = this.P.map((p, i) => ({ p, i })).filter(x => hasCable(x.p.part) && !x.p.prop), cables = steps.length, ports: Record<string, string> = { A: "", B: "", C: "", D: "", E: "", F: "" };
    // two motors can be the same part, so the words use the names from the anatomy: "left motor"
    const called = (p: Placement) => def.components.find(c => c.port === p.args?.port)?.name ?? nameOf(p);
    for (const { p, i } of devices) {
      const port = String(p.args?.port ?? "");
      if (!(port in SOCKETS)) throw new Error(`${def.id}: ${nameOf(p)} (#${i}) has no port`);
      if (ports[port]) throw new Error(`${def.id}: two things in port ${port}`);
      ports[port] = called(p);
      const { at, exact, gives } = this.via[port] ?? {}, pts = routeCable(this.P, i, port, at, exact);
      this.P.push({ step: cables, part: "cable", pos: [0, 0, 0], args: { to: port, pts: JSON.stringify(pts), ...(gives && { gives: JSON.stringify(gives.map(g => alongCable(pts, g))) }) } });
    }
    steps.push({ title: "Cables", goal: `Every ${devices.some(({ p }) => p.part.startsWith("motor")) ? "motor and " : ""}sensor plugged into its port.`, ports, do: devices.map(({ p }) => `Plug the ${called(p).toLowerCase()} into port ${p.args!.port}.`), check: `${devices.some(({ p }) => p.part.startsWith("motor")) ? "Turn everything that moves by hand, only as far as the programs turn it" : "Move everything that moves by hand, all the way"}: no cable gets caught or pulled tight.` });
    steps.push({ title: "Program it", program: true, goal: def.programs[0].goal, do: ["Press Run.", "Change one number and run it again."] });
    // scenery comes when the robot is done, but what is stuck to a part comes with it, and a cube goes into its cage before that is shut
    const stuck = new Set([...Object.keys(def.stuck ?? {}), ...(def.freight?.parcels.map(p => p.tag) ?? []), ...(def.die ? [def.die.tag] : [])].map(t => this.tags[t]));
    this.P.forEach((p, i) => { if (p.prop && !stuck.has(i)) p.step = steps.length - 1; });
    this.still = new Set((def.still ?? []).map(t => this.tags[t]));
    this.upright = (def.upright ?? []).map(t => this.tags[t]);
    this.hinges();
    this.mesh();
    const project = { id: def.id, name: def.name, blurb: def.blurb, time: def.time, level: def.level, placements: this.P, steps, camera: def.camera, controls: [], programs: [], components: [] } as Project;
    return { project, step: cables, camera: def.camera, tags: this.tags, cables };
  }
}

/** A robot for the library. It is only put together when somebody looks at it. */
export function robot(def: RobotDef): Project {
  if (!def.shapes) return one(def, 0);
  const { ask, step, names } = def.shapes, first = one(def, 0), list = names.map((name, k) => ({ name, project: one(def, k) }));
  first.shapes = { ask, get step() { return first.steps.findIndex(s => s.title === step); }, list };
  return first;
}
function one(def: RobotDef, shape: number): Project {
  let model: (Model & { cables: number }) | undefined;
  const make = () => { if (!model) { const b = new Robot(); def.build(b, shape); model = b.finish(def); } return model; };
  const stepOf = (title: string) => { const k = make().project.steps.findIndex(s => s.title === title); if (k < 0) throw new Error(`${def.id}: no step called "${title}"`); return k; };
  const tagged = (t: string) => { const i = make().tags[t]; if (i === undefined) throw new Error(`${def.id}: no part tagged "${t}"`); return i; };
  const lazy: { [K in keyof Project]?: () => Project[K] } = {
    placements: () => make().project.placements,
    steps: () => make().project.steps,
    controls: () => def.controls.map((c): MotorControl => ({ port: c.port, label: c.label, min: c.min, max: c.max, fromStep: c.from ? stepOf(c.from) : make().cables - 1 })),
    mechanics: () => def.demos?.map((d): MechanicDemo => ({ caption: d.caption, code: d.code, fromStep: d.from ? stepOf(d.from) : make().cables - 1 })),
    components: () => def.components.map((c, k): Component => {
      const steps = new Set((c.steps ?? []).map(stepOf)), parts = new Set((c.tags ?? []).map(tagged)), P = make().project.placements;
      const dev = c.port ? P.find(p => p.args?.port === c.port) : P.find((p, i) => p.part === "hub" && (parts.has(i) || steps.has(p.step)));
      return {
        ref: `${def.id.slice(0, 2).toUpperCase()}-${String(k + 1).padStart(2, "0")}`, name: c.name, group: c.group, job: c.job, port: c.port, device: dev && nameOf(dev),
        match: (p: Placement, i: number) => p.part !== "cable" && !p.prop && (parts.has(i) || steps.has(p.step) || (!!c.port && p.args?.port === c.port)),
      };
    }),
    labels: () => {
      const { project: { placements: P }, cables } = make(), H = placementMatrix(P.find(p => p.part === "hub")!), used = new Set(P.filter(p => p.part === "cable").map(p => p.args!.to));
      return Object.entries(SOCKETS).filter(([k]) => used.has(k)).map(([text, [x, y, z]]) => ({ step: cables, text, kind: "port" as const, pos: new THREE.Vector3(x, y + 1.1, z + Math.sign(z) * 0.6).applyMatrix4(H).toArray() as V3 }));
    },
    cards: () => def.cards && { at: tagged(def.cards.tag), ask: def.cards.ask, tap: def.cards.tap, from: def.cards.from, list: def.cards.list, visitors: def.cards.visitors, afterFall: def.cards.afterFall },
    tiles: () => { if (!def.tiles) return undefined; const { tags, ...t } = def.tiles; return { ...t, at: tags.map(tagged) }; },
    riders: () => def.riders && { ...def.riders, list: def.riders.list.map(({ tag, ...p }) => ({ ...p, at: tagged(tag) })) },
    passers: () => def.passers && { ...def.passers, list: def.passers.list.map(({ tag, takes, ...p }) => ({ ...p, at: tagged(tag), takes: takes === undefined ? undefined : tagged(takes) })) },
    rain: () => def.rain && { at: tagged(def.rain.tag), blades: def.rain.blades.map(tagged), perSecond: def.rain.perSecond, first: def.rain.first },
    pen: () => def.pen && { at: tagged(def.pen.tag), on: tagged(def.pen.on), width: def.pen.width ?? 0.2, paper: def.pen.paper && { at: tagged(def.pen.paper.tag), on: tagged(def.pen.paper.on) } },
    calls: () => def.calls && { ...def.calls, list: def.calls.list.map(c => ({ ...c, finger: tagged(c.finger) })) },
    loader: () => def.loader && { blocks: def.loader.tags.map(tagged), first: def.loader.first ?? 0, place: def.loader.place, from: def.loader.from, closed: def.loader.closed },
    pan: () => def.pan && { ...def.pan, on: tagged(def.pan.on), things: def.pan.things.map(({ tag, ...t }) => ({ ...t, at: tagged(tag) })) },
    slide: () => def.slide && { ...def.slide, on: tagged(def.slide.on), hand: def.slide.hand === undefined ? undefined : tagged(def.slide.hand) },
    finger: () => { if (!def.finger) return undefined; const { tag, ...f } = def.finger; return { ...f, at: tagged(tag) }; },
    hold: () => def.hold && { ...def.hold, tip: tagged(def.hold.tip), list: def.hold.list.map(({ tag, ...t }) => ({ ...t, at: tagged(tag) })) },
    throws: () => def.throws && { ...def.throws, ball: tagged(def.throws.ball), box: tagged(def.throws.box) },
    die: () => { if (!def.die) return undefined; const { tag, ...d } = def.die; return { ...d, at: tagged(tag), ends: [tagged(d.ends[0]), tagged(d.ends[1])] }; },
    rounds: () => def.rounds && { ...def.rounds, tray: tagged(def.rounds.tray), balls: def.rounds.balls.map(tagged) },
    push: () => def.push && { ...def.push, hand: tagged(def.push.hand) },
    rubs: () => def.rubs && Object.entries(def.rubs).map(([t, by]): [number, number] => [tagged(t), by]),
    drums: () => def.drums?.map(d => ({ ...d, on: tagged(d.on), by: tagged(d.by) })),
    toast: () => def.toast && { at: tagged(def.toast.tag), on: tagged(def.toast.on) },
    free: () => def.free?.map(tagged),
    saddle: () => def.saddle && { rider: tagged(def.saddle.rider), on: tagged(def.saddle.on) },
    loose: () => def.loose?.map(tagged),
    towers: () => def.towers?.map(tagged),
    still: () => def.still?.map(tagged),
    solid: () => def.solid?.map(tagged),
    stuck: () => (def.stuck || def.freight) && [...Object.entries(def.stuck ?? {}), ...(def.freight?.parcels.map(p => [p.tag, def.freight!.on]) ?? [])].map(([prop, part]): [number, number] => [tagged(prop), tagged(part)]),
    freight: () => def.freight && { ...def.freight, on: tagged(def.freight.on), parcels: def.freight.parcels.map(p => ({ at: tagged(p.tag), grams: p.grams })) },
  };
  const out = {
    id: def.id, name: def.name, blurb: def.blurb, time: def.time, level: def.level, engine: def.engine, start: def.start, lever: def.lever, dial: def.dial, reels: def.reels, trail: def.trail, track: def.track, notes: def.notes, coasts: def.coasts, camera: def.camera, programCamera: def.programCamera, done: def.done, code: def.programs[0].code,
    programs: def.programs.map((p, k): ProgramDef => ({ ...p, id: `${def.id}-${k + 1}`, needs: "", type: p.type ?? "Program", check: p.check && (w => p.check!(w, make())) })),
    readouts: def.readouts && ((w: World) => def.readouts!(w, make())),
  } as unknown as Project;
  for (const [k, get] of Object.entries(lazy)) Object.defineProperty(out, k, { get, enumerable: true });
  return out;
}
