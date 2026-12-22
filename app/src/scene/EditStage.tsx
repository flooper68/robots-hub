import { Grid } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { memo, MutableRefObject, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { placementMatrix } from "../kinematics/assemble";
import { PartView } from "../parts/catalog";
import { LookContext, type Look } from "../parts/materials";
import type { PlanPart } from "../plans/plan";
import type { Fit, Spot } from "../plans/snap";
import type { PartRef, Placement } from "../projects/types";

/** One placed part. Parts that didn't change aren't drawn again when others do. */
const EditPart = memo(function EditPart({ p, index, look, phase }: { p: PlanPart; index: number; look: Look; phase?: number }) {
  const m = useMemo(() => placementMatrix(p as Placement), [p]);
  const args = useMemo(() => (phase === undefined ? p.args : { ...p.args, phase }), [p, phase]);
  return (
    <group matrix={m} matrixAutoUpdate={false} userData={{ placement: index }}>
      <LookContext.Provider value={look}><PartView part={p.part} args={args} /></LookContext.Provider>
    </group>
  );
});

/** What the pointer is over: a part, the point on it, and the point on the table behind. */
export interface Hit { part: number | null; point: THREE.Vector3 | null; table: THREE.Vector3 | null; view: THREE.Vector3 }

/** Reads the pointer over the 3D view: moving, and clicking without dragging the camera. */
function Pointer({ model, onMove, onClick, onLeave, view, again }: { /** look again when this changes, even if the pointer rests */ again: unknown; model: MutableRefObject<THREE.Group | null>; onMove: (h: Hit) => void; onClick: (h: Hit) => void; onLeave: () => void; view: MutableRefObject<THREE.Vector3> }) {
  const { gl, camera } = useThree();
  const at = useRef<THREE.Vector2 | null>(null);
  const moved = useRef(false);
  const fns = useRef({ onMove, onClick, onLeave });
  fns.current = { onMove, onClick, onLeave };
  useEffect(() => { if (at.current) moved.current = true; }, [again]);
  const cast = useMemo(() => {
    const ray = new THREE.Raycaster(), table = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    return (xy: THREE.Vector2): Hit => {
      ray.setFromCamera(xy, camera);
      const h = model.current ? ray.intersectObject(model.current, true)[0] : undefined;
      let part: number | null = null;
      for (let o: THREE.Object3D | null = h?.object ?? null; o && part === null; o = o.parent) part = o.userData.placement ?? null;
      return { part, point: h?.point ?? null, table: ray.ray.intersectPlane(table, new THREE.Vector3()), view: ray.ray.direction.clone() };
    };
  }, [camera, model]);
  useEffect(() => {
    const el = gl.domElement;
    let down: { x: number; y: number } | null = null;
    const pos = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); };
    const move = (e: PointerEvent) => { if (e.buttons && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return; at.current = pos(e); moved.current = true; };
    const press = (e: PointerEvent) => { down = e.button === 0 ? { x: e.clientX, y: e.clientY } : null; };
    const up = (e: PointerEvent) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 5) { moved.current = false; fns.current.onClick(cast(pos(e))); }
      down = null;
    };
    const leave = () => { at.current = null; moved.current = false; fns.current.onLeave(); };
    el.addEventListener("pointermove", move); el.addEventListener("pointerdown", press); el.addEventListener("pointerup", up); el.addEventListener("pointerleave", leave);
    return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerdown", press); el.removeEventListener("pointerup", up); el.removeEventListener("pointerleave", leave); };
  }, [gl, cast]);
  useFrame(() => {
    camera.getWorldDirection(view.current);
    // at most one look per frame, however fast the pointer moves
    if (moved.current && at.current) { moved.current = false; fns.current.onMove(cast(at.current)); }
  });
  return null;
}

/** Every free place for the part in hand, as rings on the holes and pins. */
function Spots({ spots, active }: { spots: Spot[]; active: Spot | null }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const n = Math.max(1, spots.length), pins = !spots[0]?.out; // rings go round a pin, or lie on the rim of a hole
  useLayoutEffect(() => {
    const g = mesh.current;
    if (!g) return;
    const q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(1, 1, 1);
    spots.forEach((s, i) => {
      const dir = s.out ?? s.conn.A;
      q.setFromUnitVectors(z, dir);
      g.setMatrixAt(i, new THREE.Matrix4().compose(s.at.clone().addScaledVector(dir, s.out ? 0.03 : 0), q, one));
    });
    g.count = spots.length;
    g.instanceMatrix.needsUpdate = true;
    g.computeBoundingSphere();
  }, [spots]);
  const turn = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), active?.out ?? active?.conn.A ?? new THREE.Vector3(0, 0, 1)), [active]);
  return (
    <>
      <instancedMesh key={n} ref={mesh} args={[undefined, undefined, n]}>
        <ringGeometry args={[pins ? 0.4 : 0.3, pins ? 0.52 : 0.42, 28]} />
        <meshBasicMaterial color="#2f7be0" side={THREE.DoubleSide} toneMapped={false} />
      </instancedMesh>
      {active && (
        <mesh position={active.at} quaternion={turn} renderOrder={12}>
          <ringGeometry args={[0.44, 0.58, 32]} />
          <meshBasicMaterial color="#2f7be0" side={THREE.DoubleSide} depthTest={false} transparent toneMapped={false} />
        </mesh>
      )}
    </>
  );
}

export interface InHand { ref: PartRef; fit: Fit }

/** The plan on the table while it is edited: its parts, the part in hand and where that can go. */
export function EditScene({ parts, upTo, phases, marked, hidden, hand, spots, spot, holding, again, onMove, onClick, onLeave, view }: {
  parts: PlanPart[]; upTo: number; phases: (number | undefined)[]; marked: Set<number>; hidden: number | null;
  hand: InHand | null; holding: boolean; again: unknown; spots: Spot[]; spot: Spot | null;
  onMove: (h: Hit) => void; onClick: (h: Hit) => void; onLeave: () => void; view: MutableRefObject<THREE.Vector3>;
}) {
  const model = useRef<THREE.Group>(null);
  const m = useMemo(() => hand && placementMatrix({ part: hand.ref.part, step: 0, pos: hand.fit.pos, rot: hand.fit.rot }), [hand]);
  return (
    <>
      <Grid position={[0, 0.004, 0]} args={[80, 80]} cellSize={1} cellThickness={0.6} cellColor="#d2d6dd" sectionSize={8} sectionThickness={0.9} sectionColor="#bcc2cb" fadeDistance={90} fadeStrength={1.6} infiniteGrid />
      <group ref={model}>
        {parts.map((p, i) => i !== hidden && p.step <= upTo && <EditPart key={i} p={p} index={i} look={marked.has(i) ? "highlight" : "normal"} phase={phases[i]} />)}
      </group>
      {parts.map((p, i) => i !== hidden && p.step > upTo && p.part !== "cable" && <EditPart key={i} p={p} index={i} look="ghost" phase={phases[i]} />)}
      {hand && m && (
        <group matrix={m} matrixAutoUpdate={false}>
          <LookContext.Provider value="highlight"><PartView part={hand.ref.part} args={hand.ref.args} /></LookContext.Provider>
        </group>
      )}
      {holding && spots.length > 0 && <Spots spots={spots} active={spot} />}
      <Pointer model={model} onMove={onMove} onClick={onClick} onLeave={onLeave} view={view} again={again} />
    </>
  );
}
