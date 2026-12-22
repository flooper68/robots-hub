import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MM } from "./materials";

// Liftarm dimensions (see docs/part-spec.md)
export const BEAM = {
  width: 7.2 * MM, // across the beam, in its plane
  thickness: 7.8 * MM, // along the hole axis
  hole: 4.8 * MM, // pin hole diameter
  sink: 6.2 * MM, // countersink diameter at each face
  sinkDepth: 1.0 * MM,
};

const memo = new Map<string, THREE.BufferGeometry>();
export function cached<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = memo.get(key) as T | undefined;
  if (!g) memo.set(key, (g = make()));
  return g;
}

/** Stadium outline from hole 0 to hole n-1 along +x, centred on y = 0. */
export function stadium(n: number, r: number) {
  const s = new THREE.Shape();
  const L = n - 1;
  s.moveTo(0, -r);
  s.lineTo(L, -r);
  s.absarc(L, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(0, r);
  s.absarc(0, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  return s;
}

function withHoles(shape: THREE.Shape, centres: [number, number][], r: number, axle = new Set<number>()) {
  centres.forEach(([x, y], i) => {
    const h = new THREE.Path();
    if (axle.has(i)) {
      // cross-shaped axle hole
      const a = 0.9 * MM, b = 2.4 * MM;
      h.moveTo(x + a, y + b);
      h.lineTo(x - a, y + b); h.lineTo(x - a, y + a); h.lineTo(x - b, y + a); h.lineTo(x - b, y - a);
      h.lineTo(x - a, y - a); h.lineTo(x - a, y - b); h.lineTo(x + a, y - b); h.lineTo(x + a, y - a);
      h.lineTo(x + b, y - a); h.lineTo(x + b, y + a); h.lineTo(x + a, y + a); h.lineTo(x + a, y + b);
    } else {
      h.absarc(x, y, r, 0, Math.PI * 2, true);
    }
    shape.holes.push(h);
  });
  return shape;
}

/**
 * Countersunk plate: a core slab with pin-sized holes, plus thin face slabs
 * with wider holes so each hole shows the moulded recess.
 */
export function holedSlab(outline: (inset: number) => THREE.Shape, centres: [number, number][], depth: number, axle = new Set<number>()) {
  const sd = BEAM.sinkDepth, bt = 0.2 * MM;
  const coreDepth = depth - 2 * sd;
  const core = new THREE.ExtrudeGeometry(withHoles(outline(0), centres, BEAM.hole / 2, axle), {
    depth: coreDepth, bevelEnabled: false, curveSegments: 32,
  });
  core.translate(0, 0, -coreDepth / 2);
  // face slab: drawn inset by the bevel so its rounded edge lands flush with the core (no lip)
  // countersink 3.1 mm vs outline 3.4 mm: always a wall between them, so every hole is cut
  const face = new THREE.ExtrudeGeometry(withHoles(outline(bt), centres, BEAM.sink / 2, axle), {
    depth: sd, bevelEnabled: true, bevelThickness: bt, bevelSize: bt, bevelSegments: 2, curveSegments: 32,
  });
  face.translate(0, 0, depth / 2 - sd - bt);
  const g = mergeGeometries([core.toNonIndexed(), face.toNonIndexed(), mirrorZ(face.toNonIndexed())]);
  // smooth round bores and ends, keep the flat faces crisp
  return toCreasedNormals(g, Math.PI / 5);
}

/** Mirror a non-indexed geometry through z = 0, keeping faces pointing outwards. */
export function mirrorZ(g: THREE.BufferGeometry) {
  const m = g.clone();
  m.scale(1, 1, -1);
  for (const name of Object.keys(m.attributes)) {
    const a = m.getAttribute(name) as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i += 3) {
      for (let k = 0; k < a.itemSize; k++) {
        const t = a.getComponent(i + 1, k);
        a.setComponent(i + 1, k, a.getComponent(i + 2, k));
        a.setComponent(i + 2, k, t);
      }
    }
  }
  return m;
}

/** Thick straight liftarm, first hole at origin, running along +x, holes along z. */
export function beamGeometry(n: number) {
  return cached(`beam${n}`, () => {
    const centres: [number, number][] = Array.from({ length: n }, (_, i) => [i, 0]);
    return holedSlab(inset => stadium(n, BEAM.width / 2 - inset), centres, BEAM.thickness);
  });
}

/** Cross-section of an axle (a plus sign), extruded along z. */
export function axleGeometry(length: number) {
  return cached(`axle${length}`, () => {
    const bv = 0.12 * MM, a = 0.9 * MM - bv, b = 2.4 * MM - bv;
    const s = new THREE.Shape();
    s.moveTo(a, b);
    s.lineTo(-a, b); s.lineTo(-a, a); s.lineTo(-b, a); s.lineTo(-b, -a);
    s.lineTo(-a, -a); s.lineTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, -a);
    s.lineTo(b, -a); s.lineTo(b, a); s.lineTo(a, a); s.lineTo(a, b);
    const L = length - 0.06;
    const g = new THREE.ExtrudeGeometry(s, { depth: L - 2 * 0.15 * MM, bevelEnabled: true, bevelThickness: 0.15 * MM, bevelSize: bv, bevelSegments: 2 });
    g.translate(0, 0, -(L - 2 * 0.15 * MM) / 2);
    return toCreasedNormals(g, Math.PI / 5);
  });
}

/** Cross-shaped hole path (axle hole) centred at (x, y). */
export function crossPath(x = 0, y = 0, a = 0.9 * MM, b = 2.4 * MM) {
  const h = new THREE.Path();
  h.moveTo(x + a, y + b);
  h.lineTo(x - a, y + b); h.lineTo(x - a, y + a); h.lineTo(x - b, y + a); h.lineTo(x - b, y - a);
  h.lineTo(x - a, y - a); h.lineTo(x - a, y - b); h.lineTo(x + a, y - b); h.lineTo(x + a, y - a);
  h.lineTo(x + b, y - a); h.lineTo(x + b, y + a); h.lineTo(x + a, y + a); h.lineTo(x + a, y + b);
  return h;
}

/** A shape with straight-sided lathe-style ring outline turned into an extrusion with a cross hole (bushes). */
export function crossHoleRing(key: string, r: number, depth: number) {
  return cached(key, () => {
    const s = new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI * 2, false);
    s.holes.push(crossPath());
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.15 * MM, bevelSize: 0.15 * MM, bevelSegments: 2, curveSegments: 40 });
    g.translate(0, 0, -depth / 2);
    return toCreasedNormals(g, Math.PI / 5);
  });
}

/** Lathe around y from a list of [radius, y] points. */
export function lathe(key: string, pts: [number, number][], segments = 32) {
  // creased normals: smooth around the axis, sharp at the profile's corners
  // creased normals keep profile corners sharp; skip them for profiles that touch the axis
  // (the pole's thin triangles give broken normals)
  const lat = () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  return cached(key, () => (pts.some(([r]) => r < 0.02) ? lat() : toCreasedNormals(lat(), Math.PI / 4)));
}

/** L-shaped liftarm outline: `a` holes along +x and `b` up +y sharing the corner hole at the origin. */
function lOutline(a: number, b: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(0, -r);
  s.lineTo(a - 1, -r);
  s.absarc(a - 1, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(r + 0.12, r);
  s.quadraticCurveTo(r, r, r, r + 0.12); // small fillet in the inner corner
  s.lineTo(r, b - 1);
  s.absarc(0, b - 1, r, 0, Math.PI, false);
  s.lineTo(-r, 0);
  s.absarc(0, 0, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** Thick L-shaped liftarm as one solid (no overlapping legs). */
export function lBeamGeometry(a: number, b: number) {
  return cached(`lbeam${a}x${b}`, () => {
    const centres: [number, number][] = [...Array.from({ length: a }, (_, i) => [i, 0] as [number, number]), ...Array.from({ length: b - 1 }, (_, j) => [0, j + 1] as [number, number])];
    return holedSlab(inset => lOutline(a, b, BEAM.width / 2 - inset), centres, BEAM.thickness);
  });
}
