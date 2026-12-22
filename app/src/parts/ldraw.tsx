import { useContext, useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { LDrawLoader } from "three/examples/jsm/loaders/LDrawLoader.js";
import { getMaterial, LookContext, type Finish } from "./materials";

/** Where the app is served from ("/" in development; a sub-folder when built for a site). */
const BASE = import.meta.env.BASE_URL;

/**
 * Real part geometry from the LDraw library (packed by scripts/fetch-ldraw.mjs
 * into public/ldraw/<part>.mpd). LDraw units: 20 LDU = 1 stud, −y is up.
 * The parts are © their LDraw authors, CC BY 2.0 / 4.0.
 */


interface Template {
  meshes: { geometry: THREE.BufferGeometry; slots: { code: string; hex: string; start: number; count: number }[] }[];
  edges: THREE.BufferGeometry[];
  conditional: THREE.LineSegments[];
}

let loaderPromise: Promise<LDrawLoader> | null = null;
function getLoader() {
  if (!loaderPromise) {
    loaderPromise = (async () => {
      const loader = new LDrawLoader();
      loader.smoothNormals = true;
      (loader as unknown as { setPartsLibraryPath: (p: string) => void }).setPartsLibraryPath(`${BASE}ldraw/lib/`); // sub-files, for the ones it asks for before reading them from the pack
      await loader.preloadMaterials(`${BASE}ldraw/LDConfig.ldr`);
      return loader;
    })();
  }
  return loaderPromise;
}

/** Keep only triangles / lines whose centre passes `keep` (LDraw coordinates, LDU). */
function filterGeometry(g: THREE.BufferGeometry, keep: (c: THREE.Vector3) => boolean, per: 2 | 3) {
  const src = g.index ? g.toNonIndexed() : g;
  const pos = src.getAttribute("position");
  const attrs = Object.keys(src.attributes);
  const keepIdx: number[] = [];
  const c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += per) {
    c.set(0, 0, 0);
    for (let k = 0; k < per; k++) c.add(v.fromBufferAttribute(pos, i + k));
    c.divideScalar(per);
    if (keep(c)) for (let k = 0; k < per; k++) keepIdx.push(i + k);
  }
  const out = new THREE.BufferGeometry();
  for (const name of attrs) {
    const a = src.getAttribute(name) as THREE.BufferAttribute;
    const arr = new (a.array.constructor as Float32ArrayConstructor)(keepIdx.length * a.itemSize);
    keepIdx.forEach((j, n) => { for (let k = 0; k < a.itemSize; k++) arr[n * a.itemSize + k] = a.array[j * a.itemSize + k]; });
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
  }
  // remap material groups
  if (per === 3 && g.groups.length) {
    const groupOf = (i: number) => g.groups.findIndex(gr => i >= gr.start && i < gr.start + gr.count);
    let cur = -1, start = 0;
    keepIdx.forEach((j, n) => {
      if (n % 3) return;
      const gi = groupOf(g.index ? n : j);
      if (gi !== cur) { if (cur >= 0) out.addGroup(start, n - start, g.groups[cur].materialIndex ?? 0); cur = gi; start = n; }
    });
    if (cur >= 0) out.addGroup(start, keepIdx.length - start, g.groups[cur].materialIndex ?? 0);
  }
  return out;
}

/** Split a template, e.g. a motor's rotor from its housing. */
function splitTemplate(t: Template, keep: (c: THREE.Vector3) => boolean): Template {
  return {
    meshes: t.meshes.map(m => {
      const g = filterGeometry(m.geometry, keep, 3);
      // groups were remapped onto the same slot list
      return { geometry: g, slots: m.slots };
    }).filter(m => m.geometry.getAttribute("position").count > 0),
    edges: t.edges.map(e => filterGeometry(e, keep, 2)),
    conditional: [],
  };
}

const templates = new Map<string, Promise<Template>>();
/** Templates that have finished loading, for synchronous rendering. */
const ready = new Map<string, Template>();
const keyOf = (id: string, select?: { name: string }) => (select ? id + "#" + select.name : id);
/** "<part>" or "<part>#<select>" for a split piece. */
export function loadPiece(id: string, select?: { name: string; keep: (c: THREE.Vector3) => boolean }): Promise<Template> {
  if (!select) return loadTemplate(id).then(t => (ready.set(id, t), t));
  const key = id + "#" + select.name;
  let t = templates.get(key);
  if (!t) { t = loadTemplate(id).then(base => { const piece = splitTemplate(base, select.keep); ready.set(key, piece); return piece; }); templates.set(key, t); }
  return t;
}

/**
 * Load a packed part. The loader looks for references like s\\x.dat and 48\\x.dat under
 * parts/ and p/, where the sub-files inside the pack aren't, and would ask the server for
 * hundreds of files that don't exist. Mapping those names to themselves keeps it in the pack.
 */
async function loadPack(loader: LDrawLoader, url: string): Promise<THREE.Group> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const text = await res.text();
  const { fileMap } = loader as unknown as { fileMap: Record<string, string> };
  for (const [, ref] of text.matchAll(/^\s*1(?:\s+\S+){13}\s+((?:s|48)[\\/].*?)\s*$/gm)) {
    const name = ref.replace(/\\/g, "/");
    fileMap[name] = name;
  }
  return new Promise((resolve, reject) => (loader as unknown as { parse: (t: string, ok: (g: THREE.Group) => void, fail: (e: unknown) => void) => void }).parse(text, resolve, reject));
}

function loadTemplate(id: string): Promise<Template> {
  let t = templates.get(id);
  if (!t) {
    t = getLoader().then(loader => loadPack(loader, `${BASE}ldraw/${id}.mpd`).then(group => {
        group.updateMatrixWorld(true);
        const tpl: Template = { meshes: [], edges: [], conditional: [] };
        group.traverse(o => {
          const m = o as THREE.Mesh & THREE.LineSegments;
          if ((m as THREE.Mesh).isMesh) {
            const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            const groups = g.groups.length ? g.groups : [{ start: 0, count: g.index ? g.index.count : g.getAttribute("position").count, materialIndex: 0 }];
            tpl.meshes.push({
              geometry: g,
              slots: groups.map(gr => {
                const mat = mats[gr.materialIndex ?? 0] as THREE.MeshStandardMaterial;
                return { code: String(mat.userData.code ?? "16"), hex: "#" + mat.color.getHexString(), start: gr.start, count: gr.count };
              }),
            });
          } else if ((m as THREE.LineSegments).isLineSegments) {
            const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
            if ((m as unknown as { isConditionalLine?: boolean }).isConditionalLine || (m.material as THREE.Material).type === "ShaderMaterial") {
              const c = new THREE.LineSegments(g, m.material);
              (c as unknown as { isConditionalLine: boolean }).isConditionalLine = true;
              tpl.conditional.push(c);
            } else tpl.edges.push(g);
          }
        });
        return tpl;
      }));
    templates.set(id, t);
  }
  return t;
}

function useTemplate(id: string, select?: { name: string; keep: (c: THREE.Vector3) => boolean }) {
  // already loaded (see preloadParts): render straight away, so the scene can be measured on mount
  const [tpl, setTpl] = useState<Template | null>(() => ready.get(keyOf(id, select)) ?? null);
  const selName = select?.name;
  useEffect(() => {
    let alive = true;
    loadPiece(id, select).then(t => alive && setTpl(t)).catch(e => console.warn("LDraw", id, e));
    return () => { alive = false; };
  }, [id, selName]); // eslint-disable-line react-hooks/exhaustive-deps
  return tpl;
}

/** Selected / new parts: blue outlines, always shown. */
const edgeMatSel = new THREE.LineBasicMaterial({ color: "#2569c2", transparent: true, opacity: 1 });

/**
 * An LDraw part in our part frame. `align` maps LDraw space into it: LDU→studs,
 * LDraw's −y up to our +y up, then the part's own rotation/offset.
 */
export function LDrawPart({ id, color, finish = "plastic", align, colors = {}, select }: {
  id: string;
  /** Draw only part of the model (e.g. a motor's rotor). */
  select?: { name: string; keep: (c: THREE.Vector3) => boolean };
  /** Colour for LDraw code 16 ("main colour"), e.g. a beam's colour. */
  color?: string;
  finish?: Finish;
  align: THREE.Matrix4;
  /** Override other LDraw colour codes (e.g. "322" medium azure) with our palette. */
  colors?: Record<string, string>;
}) {
  const tpl = useTemplate(id, select);
  const look = useContext(LookContext);
  const meshes = useMemo(() => {
    if (!tpl) return [];
    return tpl.meshes.map(m => {
      const mats = m.slots.map(s => {
        const hex = s.code === "16" ? color ?? s.hex : colors[s.code] ?? s.hex;
        return getMaterial(hex, finish, look);
      });
      const g = m.geometry;
      if (!g.groups.length) g.addGroup(0, g.index ? g.index.count : g.getAttribute("position").count, 0);
      return { g, mats };
    });
  }, [tpl, color, colors, finish, look]);
  if (!tpl) return null;
  return (
    <group matrix={align} matrixAutoUpdate={false}>
      {meshes.map((m, i) => <mesh key={i} geometry={m.g} material={m.mats} castShadow receiveShadow />)}
      {/* blue edges mark the parts being added or selected */}
      {look === "highlight" && tpl.edges.map((g, i) => <lineSegments key={"e" + i} geometry={g} material={edgeMatSel} />)}
    </group>
  );
}

/**
 * LDraw → our part frame. `ex`, `ey`, `ez` say where LDraw's x, up (−y) and
 * toward-viewer (−z) axes point in our frame; `offset` is in studs.
 */
export function ldrawBasis(ex: [number, number, number], ey: [number, number, number], ez: [number, number, number], offset: [number, number, number] = [0, 0, 0]) {
  const base = new THREE.Matrix4().makeScale(1 / 20, -1 / 20, -1 / 20); // LDU → studs, −y up → +y up
  const r = new THREE.Matrix4().makeBasis(new THREE.Vector3(...ex), new THREE.Vector3(...ey), new THREE.Vector3(...ez));
  return new THREE.Matrix4().makeTranslation(...offset).multiply(r).multiply(base);
}

/** Load a list of parts before showing a scene that needs their exact shapes. */
export function preloadParts(list: { id: string; select?: { name: string; keep: (c: THREE.Vector3) => boolean } }[], onProgress?: (done: number, total: number) => void) {
  let done = 0;
  return Promise.all(list.map(x => loadPiece(x.id, x.select).then(t => { onProgress?.(++done, list.length); return t; })));
}
