import { Canvas, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import { PartView, partReady, trayRotation } from "../parts/catalog";
import { partKey } from "../projects/bom";
import type { PartRef, Placement } from "../projects/types";
import { placementMatrix } from "../kinematics/assemble";
import { GearWait } from "../components/ui";

/**
 * Part pictures for cards and lists. One hidden canvas renders each requested
 * part once and keeps the image, so a grid of 20 cards needs no 20 WebGL views.
 */
const cache = new Map<string, string>();
const subs = new Set<() => void>();
interface Job { key: string; node: () => ReactNode; rot?: [number, number, number]; dir?: [number, number, number]; ready: () => Promise<unknown> }
const queue: Job[] = [];
/** How many places are waiting for each picture. One that nobody waits for any more isn't drawn. */
const waiting = new Map<string, number>();
let wake = () => {};

function useImage(job: Job, wanted = true): string | undefined {
  const url = useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => cache.get(job.key));
  useEffect(() => {
    if (!wanted || cache.has(job.key)) return;
    waiting.set(job.key, (waiting.get(job.key) ?? 0) + 1);
    if (!queue.some(j => j.key === job.key)) queue.push(job);
    wake();
    return () => { waiting.set(job.key, (waiting.get(job.key) ?? 1) - 1); };
  }, [job.key, wanted]); // eslint-disable-line react-hooks/exhaustive-deps
  return url;
}

export function useThumb(p: PartRef): string | undefined {
  const ref = { part: p.part, args: p.args };
  return useImage({ key: partKey(p), node: () => <PartView part={ref.part} args={ref.args} />, rot: trayRotation(ref), ready: () => partReady(ref) });
}

const Img = ({ url, size }: { url?: string; size?: number }) =>
  url ? <img src={url} alt="" style={size ? { width: size, height: size * 0.75, objectFit: "contain" } : undefined} /> : <span className="thumb-wait"><GearWait size={28} /></span>;

export function Thumb({ part, size }: { part: PartRef; size?: number }) {
  return <Img url={useThumb(part)} size={size} />;
}

/** A picture of a whole model (its parts as built, nothing moving), drawn when it is about to come into view. */
export function ModelThumb({ id, placements, dir = [1, 0.85, 1.3] }: { id: string; placements: Placement[]; dir?: [number, number, number] }) {
  const mark = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const seen = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { setNear(true); seen.disconnect(); } }, { rootMargin: "300px" });
    if (mark.current) seen.observe(mark.current);
    return () => seen.disconnect();
  }, []);
  const url = useImage({
    key: "model:" + id, dir, ready: () => Promise.all(placements.map(p => partReady(p))),
    node: () => placements.map((p, i) => (
      <group key={i} matrix={placementMatrix(p)} matrixAutoUpdate={false}><PartView part={p.part} args={p.args} /></group>
    )),
  }, near);
  return <><span ref={mark} style={{ position: "absolute", width: 1, height: 1 }} /><Img url={url} /></>;
}

/** Mount once. Renders queued pictures one at a time. */
export function ThumbFactory() {
  const [cur, setCur] = useState<Job | null>(null);
  const busy = useRef(false);
  useEffect(() => {
    wake = () => {
      if (busy.current) return;
      let next: Job | undefined;
      while (!next && queue.length) { const j = queue.shift()!; if (!cache.has(j.key) && waiting.get(j.key)) next = j; }
      if (next) { busy.current = true; setCur(next); }
    };
    wake();
    return () => { wake = () => {}; };
  }, []);
  const done = (url: string) => {
    if (cur) cache.set(cur.key, url);
    subs.forEach(f => f());
    busy.current = false;
    setCur(null);
    setTimeout(() => wake(), 0);
  };
  return (
    <div style={{ position: "fixed", left: -10000, top: 0, width: 320, height: 240, pointerEvents: "none" }} aria-hidden="true">
      <Canvas dpr={2} gl={{ preserveDrawingBuffer: true, alpha: true, antialias: true, toneMapping: THREE.NeutralToneMapping }} camera={{ fov: 30, near: 0.1, far: 500 }}>
        <PartLights />
        {cur && <Shot key={cur.key} job={cur} onDone={done} />}
      </Canvas>
    </div>
  );
}

export function PartLights() {
  return (
    <>
      <hemisphereLight args={["#ffffff", "#b9c2c8", 0.5]} />
      <directionalLight position={[-20, 40, 25]} intensity={1.6} />
      <directionalLight position={[25, 15, -20]} intensity={0.45} color="#e6f4ff" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={1.2} position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[-12, 4, 6]} rotation-y={Math.PI / 2} scale={[12, 6, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[12, 3, -6]} rotation-y={-Math.PI / 2} scale={[12, 6, 1]} />
      </Environment>
    </>
  );
}

function Shot({ job, onDone }: { job: Job; onDone: (url: string) => void }) {
  const { gl, scene, camera } = useThree();
  const [loaded, setLoaded] = useState(false);
  // the very first one also waits for the canvas to get its size
  useEffect(() => { let alive = true; job.ready().then(() => requestAnimationFrame(() => requestAnimationFrame(() => alive && setLoaded(true)))); return () => { alive = false; }; }, [job]);
  if (!loaded) return null;
  return (
    <Fitted rot={job.rot} dir={job.dir} tight={!!job.dir} onFit={() => {
      // a few frames so materials and the environment map are ready
      let n = 0;
      const tick = () => {
        gl.render(scene, camera);
        if (++n < 3) requestAnimationFrame(tick); else onDone(gl.domElement.toDataURL("image/png"));
      };
      requestAnimationFrame(tick);
    }}>
      {job.node()}
    </Fitted>
  );
}

/**
 * Centres its children on the floor and points the camera (and orbit controls,
 * if any) at them from the front-left-above, close enough to fill the view.
 */
export function Fitted({ children, rot = [0, 0, 0], onFit, dir = [1, 0.85, 1.3], margin = 1.15, tight }: {
  children: ReactNode; rot?: [number, number, number]; onFit?: () => void; dir?: [number, number, number]; margin?: number;
  /** Fill the picture from this one side, instead of leaving room to turn. */
  tight?: boolean;
}) {
  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const { camera, controls, size } = useThree() as unknown as { camera: THREE.PerspectiveCamera; controls: { target: THREE.Vector3; update: () => void } | null; size: { width: number; height: number } };
  // an effect (not layout effect) so it runs after the Stage camera rig has placed the camera
  useEffect(() => {
    const g = outer.current!, i = inner.current!;
    g.position.set(0, 0, 0); g.updateWorldMatrix(true, true);
    const b = new THREE.Box3().setFromObject(i);
    if (b.isEmpty()) { onFit?.(); return; }
    const c = b.getCenter(new THREE.Vector3());
    g.position.set(-c.x, -b.min.y, -c.z);
    const h = b.max.y - b.min.y;
    const r = b.getSize(new THREE.Vector3()).length() / 2;
    const fov = (camera.fov * Math.PI) / 180;
    const aspect = size.width / Math.max(1, size.height);
    const fit = Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * aspect));
    const target = new THREE.Vector3(0, h / 2, 0), towards = new THREE.Vector3(...dir).normalize();
    let dist = (r * margin) / Math.sin(fit / 2);
    if (tight) {
      // every part's own box has to be inside the picture
      const right = new THREE.Vector3(0, 1, 0).cross(towards).normalize(), up = towards.clone().cross(right), t = Math.tan(fov / 2) * 0.94, q = new THREE.Vector3(), part = new THREE.Box3();
      dist = 0;
      for (const child of i.children) {
        part.setFromObject(child);
        if (!part.isEmpty()) for (let k = 0; k < 8; k++) {
          q.set(k & 1 ? part.max.x : part.min.x, k & 2 ? part.max.y : part.min.y, k & 4 ? part.max.z : part.min.z).sub(c);
          dist = Math.max(dist, Math.abs(q.dot(right)) / (t * aspect) + q.dot(towards), Math.abs(q.dot(up)) / t + q.dot(towards));
        }
      }
    }
    camera.position.copy(target).addScaledVector(towards, dist);
    camera.near = dist / 50; camera.far = dist * 10; camera.updateProjectionMatrix();
    camera.lookAt(target);
    if (controls) { controls.target.copy(target); controls.update(); }
    onFit?.();
  }, [controls]); // eslint-disable-line react-hooks/exhaustive-deps
  return <group ref={outer}><group ref={inner} rotation={rot}>{children}</group></group>;
}

/** True once the part's shape has loaded (so it can be measured and framed). */
export function usePartReady(p: PartRef) {
  const [ok, setOk] = useState(p.part !== "ld");
  const id = String(p.args?.id ?? p.part);
  useEffect(() => {
    let alive = true;
    if (p.part === "ld") { setOk(false); partReady(p).then(() => alive && setOk(true)); }
    else setOk(true);
    return () => { alive = false; };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return ok;
}
