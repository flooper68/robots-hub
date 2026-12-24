import { useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { createRoot } from "react-dom/client";
import * as THREE from "three";
import { partLdraw, partReady } from "../src/parts/catalog";
import { loadPiece } from "../src/parts/ldraw";
import type { Project, V3 } from "../src/projects/types";
import { ModelView } from "../src/scene/ModelView";
import { Stage } from "../src/scene/Stage";
import { World } from "../src/sim/World";

/** Draws one model from several sides, for scripts/look.ts. The poses are worked out there. */
export interface LookView { name: string; pos: V3; target: V3; poses: [number, number[]][]; props: [number, number[]][]; payload: number[]; pen?: [number, number][]; toast?: number; card?: number | null; gone?: number[] }
export interface Look { project: Project; step: number; views: LookView[]; mark?: number[]; paths: number[][] }

let ready = 0;
function Count() { useFrame(() => { ready++; }); return null; }
/** A line through these points: x, y, z, x, y, z… */
const path = (p: number[], color: string) => { const l = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true })); l.renderOrder = 10; return l; };
function View({ look, v }: { look: Look; v: LookView }) {
  const world = new World(look.project, look.step), poses = new Map(v.poses.map(([b, e]) => [b, new THREE.Matrix4().fromArray(e)])), props = new Map(v.props.map(([b, e]) => [b, new THREE.Matrix4().fromArray(e)]));
  world.bodyMatrix = b => poses.get(b) ?? new THREE.Matrix4();
  world.propMatrix = i => props.get(i) ?? null;
  if (v.pen && world.pen) { world.pen.points = v.pen.map(p => new THREE.Vector2(...p)); world.pen.version++; }
  if (v.toast && world.toast) world.toast.seconds = v.toast;
  world.shows = i => !v.gone?.includes(i);
  if (v.card != null) world.hold(v.card);
  world.payload = new THREE.Matrix4().fromArray(v.payload);
  return <div className="v"><Stage camera={{ pos: v.pos, target: v.target }} resetKey={v.name}><ModelView world={world} showProps highlight={false} labels={false} options={look.mark ? { select: new Set(look.mark), focus: true } : {}} /><Count />{look.paths.map((p, k) => <primitive key={k} object={path(p, k ? "#2569C2" : "#E5484D")} />)}</Stage><span>{v.name}</span></div>;
}
function Sheet({ look }: { look: Look }) {
  useEffect(() => { const t = setInterval(() => { if (ready > look.views.length * 18) { clearInterval(t); document.title = "done"; } }, 50); return () => clearInterval(t); }, [look]);
  return <>{look.views.map(v => <View key={v.name} look={look} v={v} />)}</>;
}
(window as unknown as { show: (l: Look) => void }).show = async look => {
  // only the parts in it; a piece that needs a second file fetches it by itself
  await Promise.all(look.project.placements.flatMap(p => [partReady(p), ...partLdraw(p).ids.map(id => { const t = performance.now(); return loadPiece(id).then(() => console.log(id, Math.round(performance.now() - t)), () => null); })]));
  createRoot(document.getElementById("root")!).render(<Sheet look={look} />);
};
document.title = "ready";
