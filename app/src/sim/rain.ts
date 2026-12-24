import * as THREE from "three";

/** One drop on the glass, in the glass's own plane, and its radius. */
export interface Drop { x: number; y: number; r: number }
/** A wiper's blade now: its two ends, in the world. */
export type Blade = [THREE.Vector3, THREE.Vector3];

const HALF = 0.45; // half the width of a blade
const MOST = 400; // drops on one glass: after that it's wet all over

/** Rain on a pane of glass. Drops land by themselves and stay until a blade passes over them. The same rain falls each time. */
export class Rain {
  drops: Drop[] = [];
  /** Goes up whenever the drops change. */
  version = 0;
  private due = 0;
  private seed = 1;
  private last: [THREE.Vector2, THREE.Vector2][] = [];
  private toGlass: THREE.Matrix4;

  constructor(glass: THREE.Matrix4, private wide: number, private high: number, private perSecond: number, private first: number) {
    this.toGlass = glass.clone().invert();
    this.reset();
  }

  reset() {
    this.drops = []; this.due = 0; this.seed = 7; this.last = []; this.version++;
    for (let i = 0; i < this.first; i++) this.land();
  }

  /** `dt`: how long it has rained since the last step. The blades clear what they passed over, also when they were moved by hand. */
  step(dt: number, blades: Blade[]) {
    for (this.due += dt * this.perSecond; this.due >= 1; this.due--) this.land();
    const now = blades.map(b => b.map(p => { const q = p.clone().applyMatrix4(this.toGlass); return new THREE.Vector2(q.x, q.y); }) as [THREE.Vector2, THREE.Vector2]);
    now.forEach(([a, b], k) => {
      const [a0, b0] = this.last[k] ?? [a, b], n = Math.min(40, Math.max(1, Math.ceil(Math.max(a.distanceTo(a0), b.distanceTo(b0)) / HALF)));
      if (this.last[k] && a.distanceTo(a0) + b.distanceTo(b0) < 1e-6) { this.wipe(a, b); return; }
      for (let i = 1; i <= n; i++) this.wipe(a0.clone().lerp(a, i / n), b0.clone().lerp(b, i / n));
    });
    this.last = now;
  }

  private wipe(a: THREE.Vector2, b: THREE.Vector2) {
    const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy || 1, before = this.drops.length;
    this.drops = this.drops.filter(d => { const t = Math.min(1, Math.max(0, ((d.x - a.x) * dx + (d.y - a.y) * dy) / len)); return Math.hypot(d.x - a.x - t * dx, d.y - a.y - t * dy) > HALF; });
    if (this.drops.length !== before) this.version++;
  }

  private land() {
    const x = this.random(), y = this.random(), r = this.random();
    if (this.drops.length >= MOST) return;
    this.drops.push({ x: (x - 0.5) * (this.wide - 0.5), y: (y - 0.5) * (this.high - 0.5), r: 0.13 + 0.1 * r }); this.version++;
  }

  /** The next number from 0 to 1 of a fixed row, so every run gets the same rain (mulberry32). */
  private random() {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}
