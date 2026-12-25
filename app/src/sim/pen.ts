import * as THREE from "three";

/** How far the tip goes before a bend can count (holes), and how far a line may be from what was really drawn. */
const STEP = 0.1, OFF = 0.03;

/**
 * A pen that leaves a line where its tip goes over the floor, or over paper that moves. The line is a row of points: a straight piece is kept
 * as its two ends, however long it is, and a bend as many short pieces.
 */
export class Pen {
  /** The corners of the line, in the world, or on paper that moves as it lay at the start: x, z. The last one is where the tip is now. */
  points: THREE.Vector2[] = [];
  /** Goes up whenever the line changes. */
  version = 0;
  /** Which way the last piece goes. */
  private along: THREE.Vector2 | null = null;

  reset() { this.points = []; this.along = null; this.version++; }

  /** The tip is here now. */
  to(x: number, z: number) {
    const p = new THREE.Vector2(x, z), P = this.points, last = P.at(-1);
    if (!last) { P.push(p); this.version++; return; }
    if (last.distanceTo(p) < 1e-4) return;
    this.version++;
    const from = P.length > 1 ? P[P.length - 2] : last;
    if (P.length === 1) { P.push(p); return; }
    const way = p.clone().sub(from);
    if (!this.along) { P[P.length - 1] = p; if (way.length() >= STEP) this.along = way.normalize(); return; }
    // still on the piece that was begun: as far along it as before or further, and not beside it
    if (way.dot(this.along) >= last.clone().sub(from).dot(this.along) && Math.abs(way.cross(this.along)) < OFF) { P[P.length - 1] = p; return; }
    P.push(p); this.along = null;
  }

  /** How long the line is, in holes. */
  get length() { return this.points.reduce((s, p, i) => (i ? s + p.distanceTo(this.points[i - 1]) : 0), 0); }

  /** The line's corners, without those that are less than `off` holes from the straight piece between their neighbours. */
  corners(off = 0.4): THREE.Vector2[] {
    const cut = (P: THREE.Vector2[]): THREE.Vector2[] => {
      const a = P[0], b = P[P.length - 1], d = b.clone().sub(a), size = d.lengthSq() || 1;
      let far = off, at = 0;
      for (let i = 1; i < P.length - 1; i++) { const q = P[i].clone().sub(a), h = q.addScaledVector(d, -Math.min(1, Math.max(0, q.dot(d) / size))).length(); if (h > far) { far = h; at = i; } }
      return at ? [...cut(P.slice(0, at + 1)), ...cut(P.slice(at)).slice(1)] : [a, b];
    };
    return this.points.length > 1 ? cut(this.points) : [...this.points];
  }
}
