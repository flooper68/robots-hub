import { MECHANISMS } from "../library/mechanisms";
import { modelOf } from "../library/models";
import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { OBB } from "three/examples/jsm/math/OBB.js";
import { partName } from "../parts/catalog";
import { PROJECTS } from "../projects";
import type { Project } from "../projects/types";
import { ModelView } from "../scene/ModelView";
import { World } from "../sim/World";

// Parts that are meant to sit inside other parts' holes.
const INSERTS = new Set(["ball", "pin", "longPin", "axlePin", "axle", "bush", "cable"]);

interface Clash { a: string; b: string; depth: number }

/** A part's box in its own frame (so a diagonal beam gets a tight box), shrunk a little, then placed in the world. */
function obbOf(o: THREE.Object3D) {
  const inv = o.matrixWorld.clone().invert(), local = new THREE.Box3(), m = new THREE.Matrix4();
  o.traverse(c => {
    const g = (c as THREE.Mesh).geometry;
    if (!(c as THREE.Mesh).isMesh || !g) return;
    if (!g.boundingBox) g.computeBoundingBox();
    local.union(g.boundingBox!.clone().applyMatrix4(m.multiplyMatrices(inv, c.matrixWorld)));
  });
  if (local.isEmpty()) return null;
  local.expandByScalar(-0.12);
  const w = o.matrixWorld, rot = new THREE.Matrix3().setFromMatrix4(w.clone().extractRotation(w));
  return new OBB(local.getCenter(new THREE.Vector3()).applyMatrix4(w), local.getSize(new THREE.Vector3()).multiplyScalar(0.5), rot);
}

/** Every pair of parts whose boxes overlap (pins, axles, bushes excluded). */
function Check({ project, onResult }: { project: Project; onResult: (c: Clash[]) => void }) {
  const { scene } = useThree();
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => {
      scene.updateMatrixWorld(true);
      const items: { i: number; name: string; box: THREE.Box3; obb: OBB | null }[] = [];
      scene.traverse(o => {
        const i = o.userData.placement;
        if (i === undefined) return;
        const p = project.placements[i];
        if (INSERTS.has(p.part) || p.prop) return;
        items.push({ i, name: `#${i} ${partName(p)} (step ${p.step})`, box: new THREE.Box3().setFromObject(o).expandByScalar(-0.12), obb: obbOf(o) });
      });
      const clashes: Clash[] = [];
      for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
        if (items[i].i === items[j].i) continue; // a motor's housing and its own rotor
        const pa = project.placements[items[i].i].part, pb = project.placements[items[j].i].part;
        if (TEETH.has(pa) && TEETH.has(pb)) continue; // meshing teeth interleave; a belt sits in its pulleys
        const a = items[i].box, b = items[j].box;
        if (!a.intersectsBox(b)) continue;
        const oa = items[i].obb, ob = items[j].obb;
        if (oa && ob && !oa.intersectsOBB(ob)) continue;
        const ov = a.clone().intersect(b).getSize(new THREE.Vector3());
        clashes.push({ a: items[i].name, b: items[j].name, depth: Math.min(ov.x, ov.y, ov.z) });
      }
      onResult(clashes.sort((x, y) => y.depth - x.depth));
    }));
    return () => cancelAnimationFrame(id);
  }, [scene, project, onResult]);
  return null;
}

const TEETH = new Set(["gear", "rack", "belt", "pulley"]); // parts that touch by design

function ProjectAudit({ project }: { project: Project }) {
  const world = useMemo(() => new World(project, project.steps.length - 1), [project]);
  const [clashes, setClashes] = useState<Clash[] | null>(null);
  const m = world.mech;
  const name = (b: number) => (m.members.get(b) ?? []).map(i => partName(project.placements[i])).slice(0, 3).join(", ") + ((m.members.get(b)?.length ?? 0) > 3 ? "…" : "");
  return (
    <section className="panel" style={{ marginBottom: 20 }}>
      <h2>{project.name}</h2>
      <div style={{ width: 1, height: 1, overflow: "hidden" }}>
        <Canvas frameloop="demand">
          <ModelView world={world} highlight={false} />
          <Check project={project} onResult={c => setClashes(x => x ?? c)} />
        </Canvas>
      </div>
      <div>
        <div className="eyebrow">Mechanism found from the connections</div>
        <p>{m.bodies.length} rigid bodies, {m.joints.length} joints, {m.couplings.length} gear meshes, {m.wheels.filter(w => w.grounded).length} wheels on the floor.</p>
        <ul data-audit="joints" style={{ margin: "8px 0 0", paddingLeft: 18 }}>
          {m.joints.map((j, i) => (
            <li key={i}><b>{j.type}{j.port ? ` (port ${j.port})` : ""}</b> along ({j.dir.toArray().map(v => v.toFixed(2)).join(", ")}): {name(j.parent)} → {name(j.child)}</li>
          ))}
        </ul>
      </div>
      <div>
        <div className="eyebrow">Connection problems</div>
        {m.issues.length === 0 ? <p data-audit="issues-ok">None: every pin is in a hole and everything is attached.</p>
          : <ul data-audit="issues" style={{ margin: 0, paddingLeft: 18 }}>{m.issues.map((x, i) => <li key={i}>{x}</li>)}</ul>}
      </div>
      <div>
        <div className="eyebrow">Parts passing through each other</div>
        {!clashes ? <p>Checking…</p> : clashes.length === 0 ? <p data-audit="ok">No overlaps found.</p> : (
          <ul data-audit="clashes" style={{ margin: 0, paddingLeft: 18 }}>
            {clashes.map((c, i) => <li key={i}><b>{c.depth.toFixed(2)}</b> studs deep: {c.a} ↔ {c.b}</li>)}
          </ul>
        )}
      </div>
    </section>
  );
}

export function Audit() {
  return (
    <>
      <h1 className="page-title">Model check</h1>
      <p className="note" style={{ marginBottom: 20 }}>How each robot moves is worked out from which connectors line up. This page shows what was found: the rigid bodies and joints, any pins that aren't in a hole, and parts that pass through each other.</p>
      {PROJECTS.map(p => <ProjectAudit key={p.id} project={p} />)}
      {MECHANISMS.map(m => modelOf(m.id)).filter(x => x && x.project.id.startsWith("m-")).map(x => <ProjectAudit key={x!.project.id} project={x!.project} />)}
    </>
  );
}
