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
  speed: number;
  target: number;
  done?: () => void;
  stalledFor: number;
}

interface Timer { at: number; done: () => void }

export interface HubDevices {
  /** Ports with a motor plugged in. */
  motors: Port[];
  /** Distance sensor reading in mm (-1 = nothing in range) for a port. */
  distance?: (port: Port) => number;
  /** What the colour sensor sees: the hub's colour number (−1 nothing), light thrown back 0–100, red, green and blue 0–255. */
  colour?: (port: Port) => { colour: number; light: number; rgb: number[] };
  /** Newtons on the force sensor's button, 0–10. */
  force?: (port: Port) => number;
}

const DEFAULT_SPEED = 360;

/** What the program asked the hub to do, for the console. */
export type HubEvent =
  | { type: "pair"; left: Port; right: Port }
  | { type: "move"; steering: number; velocity: number }
  | { type: "stopPair" }
  | { type: "drove"; degrees: number; steering: number; velocity: number }
  | { type: "turned"; port: Port; degrees: number; velocity: number }
  | { type: "write"; text: string }
  | { type: "beep"; freq: number };

export class SimHub {
  time = 0;
  /** Goes up whenever something a program may be waiting for has happened. */
  woke = 0;
  motors: Partial<Record<Port, Motor>> = {};
  pairs = new Map<number, [Port, Port]>();
  matrix = "";
  log: string[] = [];
  listeners = new Set<() => void>();
  /** Called for each command the program gives (console messages). */
  onEvent: ((e: HubEvent) => void) | null = null;
  private timers: Timer[] = [];
  devices: HubDevices;
  private audio?: AudioContext;

  constructor(devices: HubDevices) {
    this.devices = devices;
    for (const p of devices.motors) this.motors[p] = { angle: 0, mode: "idle", speed: 0, target: 0, stalledFor: 0 };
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

  /** Advance time. `reached` is what the mechanism allowed last frame (stalls). */
  tick(dt: number, reached?: Record<string, number>, stalled?: Record<string, boolean>) {
    this.time += dt;
    for (const p of PORTS) {
      const m = this.motors[p]; if (!m) continue;
      // stalled: the mechanism says so (physics), or it couldn't follow by more than half a degree (kinematics)
      if (reached && reached[p] !== undefined && (stalled?.[p] ? m.mode !== "idle" : Math.abs(reached[p] - m.angle) > 0.5)) {
        m.angle = reached[p];
        m.stalledFor += dt;
      } else m.stalledFor = 0;
      if (m.mode === "run") m.angle += m.speed * dt;
      else if (m.mode === "target") {
        const step = Math.abs(m.speed) * dt, d = m.target - m.angle;
        if (Math.abs(d) <= step) { m.angle = m.target; this.finish(m); }
        else m.angle += Math.sign(d) * step;
      }
      // a blocked motor gives up after a moment, like the real one
      if (m.mode === "target" && m.stalledFor > 0.35) { m.target = m.angle; this.finish(m); }
    }
    const due = this.timers.filter(t => t.at <= this.time);
    this.timers = this.timers.filter(t => t.at > this.time);
    this.woke += due.length;
    due.forEach(t => t.done());
  }

  private finish(m: Motor) { m.mode = "idle"; m.speed = 0; const d = m.done; m.done = undefined; if (d) { this.woke++; d(); } }

  // --- motor ---------------------------------------------------------------
  run(port: Port, velocity: number) { const m = this.m(port); this.finish(m); m.mode = "run"; m.speed = velocity; }
  stop(port: Port) { this.finish(this.m(port)); }
  runForDegrees(port: Port, degrees: number, velocity = DEFAULT_SPEED) {
    const m = this.m(port);
    const from = m.angle;
    return this.toTarget(m, m.angle + degrees * Math.sign(velocity || 1), Math.abs(velocity))
      .then(() => this.onEvent?.({ type: "turned", port, degrees: Math.round(m.angle - from), velocity }));
  }
  runForTime(port: Port, ms: number, velocity = DEFAULT_SPEED) {
    this.run(port, velocity);
    return this.sleep(ms).then(() => this.stop(port));
  }
  runToRelativePosition(port: Port, position: number, velocity = DEFAULT_SPEED) {
    return this.toTarget(this.m(port), position, Math.abs(velocity));
  }
  relativePosition(port: Port) { return Math.round(this.m(port).angle); }
  resetRelativePosition(port: Port, position = 0) { const m = this.m(port); const d = m.angle - position; m.angle -= d; m.target -= d; }
  absolutePosition(port: Port) { const a = ((Math.round(this.m(port).angle) % 360) + 540) % 360 - 180; return a; }
  velocity(port: Port) { return Math.round(this.m(port).speed); }

  private toTarget(m: Motor, target: number, speed: number) {
    this.finish(m);
    m.mode = "target"; m.target = target; m.speed = speed || DEFAULT_SPEED;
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
  moveTank(id: number, left: number, right: number) {
    const [l, r] = this.getPair(id);
    this.run(l, -left); this.run(r, right);
  }
  move(id: number, steering: number, velocity = DEFAULT_SPEED) { const [vl, vr] = this.split(steering, velocity); this.moveTank(id, vl, vr); this.onEvent?.({ type: "move", steering, velocity }); }
  moveTankForDegrees(id: number, degrees: number, left: number, right: number) {
    const [l, r] = this.getPair(id);
    const fast = Math.max(Math.abs(left), Math.abs(right)) || 1;
    const dl = degrees * (left / fast), dr = degrees * (right / fast);
    return Promise.all([
      this.toTarget(this.m(l), this.m(l).angle - dl, Math.abs(left)),
      this.toTarget(this.m(r), this.m(r).angle + dr, Math.abs(right)),
    ]).then(() => undefined);
  }
  moveForDegrees(id: number, degrees: number, steering: number, velocity = DEFAULT_SPEED) {
    const [vl, vr] = this.split(steering, velocity);
    return this.moveTankForDegrees(id, degrees, vl, vr).then(() => this.onEvent?.({ type: "drove", degrees, steering, velocity }));
  }
  moveForTime(id: number, ms: number, steering: number, velocity = DEFAULT_SPEED) {
    this.move(id, steering, velocity);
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
  force(port: Port) {
    if (!this.devices.force) throw new Error(`ENODEV: no force sensor on port ${port}`);
    return this.devices.force(port);
  }
  write(text: string) { this.matrix = String(text); this.emit(); this.onEvent?.({ type: "write", text: String(text) }); }
  clear() { this.matrix = ""; this.emit(); }
  print(text: string) { this.log.push(text); this.emit(); }
  sleep(ms: number) { return new Promise<void>(res => this.timers.push({ at: this.time + ms / 1000, done: res })); }
  beep(freq = 440, ms = 500, volume = 100) {
    this.onEvent?.({ type: "beep", freq });
    try {
      this.audio ||= new AudioContext();
      const o = this.audio.createOscillator(), g = this.audio.createGain();
      o.frequency.value = freq; g.gain.value = 0.08 * (volume / 100);
      o.connect(g).connect(this.audio.destination); o.start(); o.stop(this.audio.currentTime + ms / 1000);
    } catch { /* no audio */ }
    return this.sleep(ms);
  }

  stopAll() {
    for (const p of PORTS) if (this.motors[p]) this.finish(this.motors[p]!);
    this.timers = [];
  }
  reset() {
    this.stopAll();
    for (const p of PORTS) if (this.motors[p]) Object.assign(this.motors[p]!, { angle: 0, stalledFor: 0 });
    this.time = 0; this.matrix = ""; this.log = []; this.emit();
  }
}
