/**
 * Simulated hub. Holds the state of the six ports and steps it
 * forward in simulation time. Motor angles feed the mechanism solver; nothing
 * else moves the model.
 *
 * Conventions follow the real hub's Python API: angles in degrees, velocity in
 * degrees per second, positive = clockwise looking at the motor face.
 */
export const PORTS = ["A", "B", "C", "D", "E", "F"] as const;
export type Port = (typeof PORTS)[number];

interface Motor {
  angle: number;
  mode: "idle" | "run" | "target";
  /** The speed it was told, and the speed it has got to so far. */
  speed: number;
  v: number;
  /** Degrees per second, each second. */
  acc: number;
  dec: number;
  target: number;
  done?: () => void;
  stalledFor: number;
  /** Where it was when it was last blocked. */
  stuckAt: number;
  /** Where the motor really is, when that isn't where it should be by now; and how long a move has waited for it. */
  real?: number;
  late: number;
  /** The angle the program calls 0. */
  zero: number;
  /** How many degrees it has turned since the start, this way and that. */
  gone: number;
  /** A program has turned it and hasn't let go of it. Until then, nothing holds it but its own friction. */
  told?: boolean;
}

interface Timer { at: number; done: () => void }

export interface HubDevices {
  /** Called when a program asks where a motor is. */
  read?: (port: Port) => void;
  /** Whether this motor turns freely once a program lets go of it. The others hold their place then. */
  coasts?: (port: Port) => boolean;
  /** Ports with a motor plugged in. */
  motors: Port[];
  /** The fastest a port's motor turns, in degrees per second. */
  fastest?: (port: Port) => number;
  /** Distance sensor reading in mm (-1 = nothing in range) for a port. */
  distance?: (port: Port) => number;
  /** What the colour sensor sees: the hub's colour number (−1 nothing), light thrown back 0–100, red, green and blue 0–255. */
  colour?: (port: Port) => { colour: number; light: number; rgb: number[] };
  /** Newtons on the force sensor's button, 0–10. */
  force?: (port: Port) => number;
  /** For how many milliseconds the hub's own left or right button has been pressed, 0 when it isn't. */
  button?: (which: "left" | "right") => number;
  /** How the hub is turned from where it started, in degrees: yaw (left is positive), pitch (front up), roll (left side up). */
  tilt?: () => [number, number, number];
}

const DEFAULT_SPEED = 360;
/** How fast a motor speeds up and slows down unless the program says otherwise, and the most it takes: the real hub's own numbers. */
export interface Ramp { acc?: number; dec?: number }
const RAMP = 1000, RAMP_MAX = 10000, ramp = (x?: number) => Math.max(1, Math.min(RAMP_MAX, x ?? RAMP));

/** What the program asked the hub to do, for the console. */
export type HubEvent =
  | { type: "pair"; left: Port; right: Port }
  | { type: "move"; steering: number; velocity: number }
  | { type: "stopPair" }
  | { type: "drove"; degrees: number; steering: number; velocity: number }
  | { type: "turned"; port: Port; degrees: number; velocity: number }
  | { type: "write"; text: string }
  | { type: "beep"; freq: number; /** It takes over from another tone that had only just begun: one of the many small steps of a glide. */ glides: boolean };

/** One beep: how high in hertz, how long it sounds in milliseconds (less than the program asked for when the next beep or a stop ended it), how loud from 0 to 100, when it began, in seconds, and how many degrees each motor had turned by then. */
export interface Beep { freq: number; ms: number; volume: number; t: number; gone: Record<string, number> }
/** A tone that sounds in the browser. `keep` has to be called again and again, or it ends by itself AHEAD seconds later. */
interface Voice { keep: () => void; end: () => void }
const AHEAD = 0.3;
/** Whether anybody could hear it. */
export const audible = (b: Beep) => b.freq > 0 && b.ms > 0 && b.volume > 0;

export class SimHub {
  time = 0;
  /** Goes up whenever something a program may be waiting for has happened. */
  woke = 0;
  /** Goes up whenever a program starts waiting for something. */
  asked = 0;
  motors: Partial<Record<Port, Motor>> = {};
  pairs = new Map<number, [Port, Port]>();
  matrix = "";
  /** How bright each of the 25 lights is, 0 to 100, row by row from the top left. Null while the matrix shows text or nothing. */
  pixels: number[] | null = null;
  /** Which side of the hub is the top of the light matrix: 0 the end with the USB socket, 1 right, 2 the other end, 3 left. */
  top = 0;
  log: string[] = [];
  /** Every beep since the start, also the silent ones. */
  played: Beep[] = [];
  listeners = new Set<() => void>();
  /** Called for each command the program gives (console messages). */
  onEvent: ((e: HubEvent) => void) | null = null;
  /** Callback registered by a program via hub.config["module_tunnel"].callback(fn). */
  private tunnelReceiver: ((bytes: Uint8Array) => void) | null = null;
  /** Called when a program calls hub.config["module_tunnel"].send(bytes). */
  onTunnelOut: ((bytes: Uint8Array) => void) | null = null;
  private timers: Timer[] = [];
  /** Whether a program has something going on: a motor on its way, or a wait. */
  get busy() { return this.timers.length > 0 || Object.values(this.motors).some(m => m.mode !== "idle"); }
  devices: HubDevices;
  private audio?: AudioContext;
  /** The tone that sounds now: the hub's speaker plays one at a time. */
  private tone: { beep: Beep; timer: Timer; voice?: Voice } | null = null;

  constructor(devices: HubDevices) {
    this.devices = devices;
    for (const p of devices.motors) this.motors[p] = { angle: 0, mode: "idle", speed: 0, v: 0, acc: RAMP, dec: RAMP, target: 0, stalledFor: 0, stuckAt: 0, late: 0, zero: 0, gone: 0 };
  }

  private m(port: Port) {
    const m = this.motors[port];
    if (!m) throw new Error(`ENODEV: no motor on port ${port}`);
    return m;
  }
  private emit() { this.listeners.forEach(f => f()); }

  /** Angles for the solver. */
  angles(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const p of PORTS) if (this.motors[p]) out[p] = this.motors[p]!.angle;
    return out;
  }

  /** How many degrees each motor has turned since the start, this way and that. */
  gone(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const p of PORTS) if (this.motors[p]) out[p] = this.motors[p]!.gone;
    return out;
  }

  /** Advance time. `reached` is what the mechanism allowed last frame (stalls). */
  tick(dt: number, reached?: Record<string, number>, stalled?: Record<string, boolean>, now?: Record<string, number>) {
    this.time += dt;
    for (const p of PORTS) {
      const m = this.motors[p]; if (!m) continue;
      // stalled: the mechanism says so (physics), or it couldn't follow by more than half a degree (kinematics)
      if (reached && reached[p] !== undefined && (stalled?.[p] ? m.mode !== "idle" : Math.abs(reached[p] - m.angle) > 0.5)) {
        m.gone = Math.max(0, m.gone - Math.abs(m.angle - reached[p])); // it never got that far
        m.angle = m.stuckAt = reached[p];
        m.stalledFor += dt;
      } else if (m.stalledFor && m.mode !== "idle" && reached?.[p] !== undefined && Math.abs(reached[p] - m.angle) > 0.01 && Math.abs(reached[p] - m.stuckAt) < 0.5) {
        m.stalledFor += dt; // a slow order takes a few steps to be half a degree ahead again: the motor is still blocked
      } else m.stalledFor = 0;
      m.real = now && Math.abs(now[p] - m.angle) > 3 ? now[p] : undefined;
      const was = m.v, from = m.angle, toward = (want: number) => { const by = (Math.abs(want) > Math.abs(m.v) || want * m.v < 0 ? m.acc : m.dec) * dt; m.v += Math.max(-by, Math.min(by, want - m.v)); };
      if (m.mode === "run") { toward(m.speed); m.angle += ((was + m.v) / 2) * dt; }
      else if (m.mode === "target") {
        // as fast as it was told, but never faster than it can still stop in time
        const d = m.target - m.angle, most = Math.sqrt(2 * m.dec * Math.abs(d));
        toward(Math.sign(d) * Math.min(m.speed, most));
        if (m.v * d > 0) m.v = Math.sign(d) * Math.min(Math.abs(m.v), Math.max(most, 1));
        const step = ((was + m.v) / 2) * dt;
        if (Math.abs(d) <= Math.max(0.02, step * Math.sign(d))) {
          m.angle = m.target; m.v = 0;
          // done when the motor is there too, not just the order; one that can't get there gives up
          if (m.real === undefined || (m.late += dt) > 0.6) this.finish(m);
        }
        else m.angle += step;
      } else m.v = 0;
      m.gone += Math.abs(m.angle - from);
      // a blocked motor gives up after a moment, like the real one
      if (m.mode === "target" && m.stalledFor > 0.35) { m.target = m.angle; this.finish(m); }
    }
    const due = this.timers.filter(t => t.at <= this.time);
    this.timers = this.timers.filter(t => t.at > this.time);
    if (this.tone && due.includes(this.tone.timer)) { this.tone.voice?.end(); this.tone = null; } else this.tone?.voice?.keep();
    this.woke += due.length;
    due.forEach(t => t.done());
  }

  private finish(m: Motor) { m.mode = "idle"; m.speed = 0; const d = m.done; m.done = undefined; if (d) { this.woke++; d(); } }

  // --- motor ---------------------------------------------------------------
  private limit(port: Port, v: number) { const top = this.devices.fastest?.(port) ?? 1110; return Math.max(-top, Math.min(top, v)); }
  /** Already turning, it goes on from the speed it has. */
  run(port: Port, velocity: number, r: Ramp = {}) { const m = this.m(port); this.finish(m); m.told = true; m.stalledFor = 0; m.mode = "run"; m.speed = this.limit(port, velocity); m.acc = m.dec = ramp(r.acc); }
  /** `coast`: let go of it, so that it can roll on. */
  stop(port: Port, coast = false) { const m = this.m(port); this.finish(m); if (coast && this.devices.coasts?.(port)) m.told = false; else m.v = 0; }
  runForDegrees(port: Port, degrees: number, velocity = DEFAULT_SPEED, r: Ramp = {}) {
    const m = this.m(port);
    const from = m.angle;
    return this.toTarget(port, m.angle + degrees * Math.sign(velocity || 1), Math.abs(velocity), r)
      .then(() => this.onEvent?.({ type: "turned", port, degrees: Math.round(m.angle - from), velocity }));
  }
  runForTime(port: Port, ms: number, velocity = DEFAULT_SPEED, r: Ramp = {}) {
    this.run(port, velocity, r);
    return this.sleep(ms).then(() => this.stop(port));
  }
  runToRelativePosition(port: Port, position: number, velocity = DEFAULT_SPEED, r: Ramp = {}) {
    return this.toTarget(port, position + this.m(port).zero, Math.abs(velocity), r);
  }
  relativePosition(port: Port) { const m = this.m(port); this.devices.read?.(port); return Math.round((m.real ?? m.angle) - m.zero); }
  resetRelativePosition(port: Port, position = 0) { const m = this.m(port); m.zero = (m.real ?? m.angle) - position; }
  absolutePosition(port: Port) { this.devices.read?.(port); const a = ((Math.round(this.m(port).real ?? this.m(port).angle) % 360) + 540) % 360 - 180; return a; }
  velocity(port: Port) { const m = this.m(port); this.devices.read?.(port); return Math.round(m.v); }

  private toTarget(port: Port, target: number, speed: number, r: Ramp) {
    const m = this.m(port);
    this.finish(m);
    m.told = true; m.stalledFor = 0; m.mode = "target"; m.late = 0; m.target = target; m.speed = this.limit(port, speed || DEFAULT_SPEED); m.acc = ramp(r.acc); m.dec = ramp(r.dec);
    this.asked++;
    return new Promise<void>(res => { m.done = res; });
  }

  // --- motor_pair -----------------------------------------------------------
  pair(id: number, left: Port, right: Port) { this.m(left); this.m(right); this.pairs.set(id, [left, right]); this.onEvent?.({ type: "pair", left, right }); }
  private getPair(id: number) {
    const p = this.pairs.get(id);
    if (!p) throw new Error("Pair the motors first: motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)");
    return p;
  }
  /** Steering: 0 straight, +100 spin right, −100 spin left. */
  private split(steering: number, v: number): [number, number] {
    const s = Math.max(-100, Math.min(100, steering));
    return [v * (s >= 0 ? 1 : 1 + s / 50), v * (s >= 0 ? 1 - s / 50 : 1)];
  }
  /** The left motor is mounted mirrored, so it turns the other way to drive forwards. */
  moveTank(id: number, left: number, right: number, by: Ramp = {}) {
    const [l, r] = this.getPair(id), a = ramp(by.acc);
    // both get to their new speed at the same moment
    const dl = Math.abs(-left - this.m(l).v), dr = Math.abs(right - this.m(r).v), most = Math.max(dl, dr) || 1;
    this.run(l, -left, { acc: (a * dl) / most }); this.run(r, right, { acc: (a * dr) / most });
  }
  move(id: number, steering: number, velocity = DEFAULT_SPEED, by: Ramp = {}) { const [vl, vr] = this.split(steering, velocity); this.moveTank(id, vl, vr, by); this.onEvent?.({ type: "move", steering, velocity }); }
  moveTankForDegrees(id: number, degrees: number, left: number, right: number, by: Ramp = {}) {
    const [l, r] = this.getPair(id);
    const fast = Math.max(Math.abs(left), Math.abs(right)) || 1;
    const dl = degrees * (left / fast), dr = degrees * (right / fast);
    // in step from start to stop: each speeds up and slows down in proportion to its own speed
    const share = (v: number): Ramp => ({ acc: (ramp(by.acc) * Math.abs(v)) / fast, dec: (ramp(by.dec) * Math.abs(v)) / fast });
    return Promise.all([
      this.toTarget(l, this.m(l).angle - dl, Math.abs(left), share(left)),
      this.toTarget(r, this.m(r).angle + dr, Math.abs(right), share(right)),
    ]).then(() => undefined);
  }
  moveForDegrees(id: number, degrees: number, steering: number, velocity = DEFAULT_SPEED, by: Ramp = {}) {
    const [vl, vr] = this.split(steering, velocity);
    return this.moveTankForDegrees(id, degrees, vl, vr, by).then(() => this.onEvent?.({ type: "drove", degrees, steering, velocity }));
  }
  moveForTime(id: number, ms: number, steering: number, velocity = DEFAULT_SPEED, by: Ramp = {}) {
    this.move(id, steering, velocity, by);
    return this.sleep(ms).then(() => this.stopPair(id));
  }
  stopPair(id: number) { const [l, r] = this.getPair(id); this.stop(l); this.stop(r); this.onEvent?.({ type: "stopPair" }); }

  // --- sensors, lights, sound, time ------------------------------------------
  distance(port: Port) {
    if (!this.devices.distance) throw new Error(`ENODEV: no distance sensor on port ${port}`);
    return this.devices.distance(port);
  }
  colour(port: Port) {
    if (!this.devices.colour) throw new Error(`ENODEV: no colour sensor on port ${port}`);
    return this.devices.colour(port);
  }
  button(which: "left" | "right") { return this.devices.button?.(which) ?? 0; }
  force(port: Port) {
    if (!this.devices.force) throw new Error(`ENODEV: no force sensor on port ${port}`);
    return this.devices.force(port);
  }
  /** The motion sensor inside the hub, in tenths of a degree. */
  tilt(): [number, number, number] {
    const [yaw, pitch, roll] = this.devices.tilt?.() ?? [0, 0, 0], y = Math.round((yaw - this.yawZero) * 10);
    return [((y + 1800) % 3600 + 3600) % 3600 - 1800, Math.round(pitch * 10), Math.round(roll * 10)];
  }
  resetYaw(angle = 0) { this.yawZero = (this.devices.tilt?.()[0] ?? 0) - angle / 10; }
  private yawZero = 0;
  write(text: string) { this.matrix = String(text); this.pixels = null; this.emit(); this.onEvent?.({ type: "write", text: String(text) }); }
  clear() { this.matrix = ""; this.pixels = null; this.emit(); }
  /** Set all 25 lights, or some of them: the others keep what they have. Takes the place of a text. */
  light(lights: [i: number, bright: number][]) {
    const p = this.pixels ? [...this.pixels] : Array<number>(25).fill(0);
    for (const [i, bright] of lights) p[i] = Math.max(0, Math.min(100, bright));
    this.matrix = ""; this.pixels = p; this.emit();
  }
  orient(top: number) { this.top = ((Math.round(top) % 4) + 4) % 4; this.emit(); }
  // --- the line graph of the app ---------------------------------------------
  /** The lines by the hub's colour numbers, each a list of points. Null while the graph is hidden. */
  graph: ReadonlyMap<number, [x: number, y: number][]> | null = null;
  private lines = new Map<number, [x: number, y: number][]>();
  plot(colour: number, x: number, y: number) { const l = this.lines.get(colour); if (l) l.push([x, y]); else this.lines.set(colour, [[x, y]]); }
  showGraph(on: boolean) { this.graph = on ? this.lines : null; }
  /** Rub out one line, or all of them. */
  clearGraph(colour?: number) { if (colour === undefined) this.lines.clear(); else this.lines.delete(colour); }
  /** The heights of a line's points, one after the other. */
  heights(colour: number) { return (this.lines.get(colour) ?? []).map(p => p[1]); }
  // --- the bar graph of the app ----------------------------------------------
  /** How high the bar of each of the hub's colours is, in the order in which the program named them. Null while the graph is hidden. */
  bars: ReadonlyMap<number, number> | null = null;
  private heaps = new Map<number, number>();
  setBar(colour: number, value: number) { this.heaps.set(colour, value); }
  /** The height of one bar: 0 when there is none yet. */
  bar(colour: number) { return this.heaps.get(colour) ?? 0; }
  showBars(on: boolean) { this.bars = on ? this.heaps : null; }
  clearBars() { this.heaps.clear(); }
  print(text: string) { this.log.push(text); this.emit(); }
  sleep(ms: number) { this.asked++; return new Promise<void>(res => this.timers.push({ at: this.time + ms / 1000, done: res })); }
  beep(freq = 440, ms = 500, volume = 100) {
    const { tone } = this, glides = this.hush() && this.time - tone!.beep.t < 0.08, beep: Beep = { freq, ms, volume, t: this.time, gone: this.gone() };
    this.played.push(beep);
    this.onEvent?.({ type: "beep", freq, glides });
    const done = this.sleep(ms);
    this.tone = { beep, timer: this.timers[this.timers.length - 1], voice: audible(beep) ? this.voice(freq, volume) : undefined };
    return done;
  }
  /** A tone in the browser. The clock of the simulation says when it ends, so that it is right at double speed too; and when that clock stands still, in a tab that nobody sees, the tone stops soon as well. */
  private voice(freq: number, volume: number): Voice | undefined {
    try {
      const audio = (this.audio ||= new AudioContext()), g = audio.createGain();
      g.gain.value = 0.08 * (volume / 100); g.connect(audio.destination);
      let o: OscillatorNode, until = 0;
      const ahead = () => { until = audio.currentTime + AHEAD; o.stop(until); }, start = () => { o = audio.createOscillator(); o.frequency.value = freq; o.connect(g); o.start(); ahead(); };
      start();
      return {
        keep: () => { const left = until - audio.currentTime; if (left <= 0) start(); else if (left < AHEAD - 0.02) ahead(); },
        end: () => { if (audio.currentTime >= until) return; g.gain.setTargetAtTime(0, audio.currentTime, 0.004); o.stop(audio.currentTime + 0.03); }, // a tone that is cut off at once clicks
      };
    } catch { return undefined; /* no audio */ }
  }
  /** Silence. Whoever waited for the end of the tone goes on. True when something was sounding. */
  hush(): boolean {
    const { tone } = this;
    this.tone = null;
    if (!tone) return false;
    tone.beep.ms = Math.max(0, (this.time - tone.beep.t) * 1000);
    tone.timer.at = this.time; // its end comes with the next tick, as if it had been that short
    tone.voice?.end();
    return audible(tone.beep);
  }

  /** The sound of a stick on a drum: a tone that drops and fades. */
  knock(freq: number) {
    try {
      this.audio ||= new AudioContext();
      const now = this.audio.currentTime, o = this.audio.createOscillator(), g = this.audio.createGain();
      o.type = "triangle"; o.frequency.setValueAtTime(freq * 1.6, now); o.frequency.exponentialRampToValueAtTime(freq, now + 0.03);
      g.gain.setValueAtTime(0.25, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      o.connect(g).connect(this.audio.destination); o.start(now); o.stop(now + 0.17);
    } catch { /* no audio */ }
  }

  /** Register the active Python program's tunnel callback (`module_tunnel.callback`). */
  setTunnelCallback(fn: ((bytes: Uint8Array) => void) | null) { this.tunnelReceiver = fn; }
  /** Deliver an incoming tunnel message (e.g. PS5 controller packet) into the simulated hub program. */
  deliverTunnel(bytes: Uint8Array) { this.tunnelReceiver?.(bytes); }
  /** Called by the simulated program via `module_tunnel.send(bytes)`. */
  emitTunnelOut(bytes: Uint8Array) { this.onTunnelOut?.(bytes); }

  stopAll() {
    this.hush();
    this.tunnelReceiver = null;
    // when a program ends, the hub lets go of the motors that may turn freely
    for (const p of PORTS) { const m = this.motors[p]; if (m) { this.finish(m); if (this.devices.coasts?.(p)) m.told = false; } }
    this.timers = [];
  }
  reset() {
    this.stopAll();
    for (const p of PORTS) if (this.motors[p]) Object.assign(this.motors[p]!, { angle: 0, stalledFor: 0, real: undefined, late: 0, zero: 0, v: 0, gone: 0, told: false });
    this.time = 0; this.yawZero = 0; this.matrix = ""; this.pixels = null; this.top = 0; this.log = []; this.played = []; this.clearGraph(); this.graph = null; this.clearBars(); this.bars = null; this.emit();
  }
}
