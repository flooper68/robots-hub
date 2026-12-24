import { MECHANISMS } from "../library/mechanisms";
import { modelOf } from "../library/models";
import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { OBB } from "three/examples/jsm/math/OBB.js";
import type { RelType } from "../kinematics/assemble";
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

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const SMALL = new Set(["pin", "longPin", "axlePin", "bush", "cable"]);
const JOINT: Record<RelType, string> = { motor: "Motor", revolute: "Turns", cylindrical: "Turns and slides", prismatic: "Slides" };

function ProjectAudit({ project }: { project: Project }) {
  const world = useMemo(() => new World(project, project.steps.length - 1), [project]);
  const [clashes, setClashes] = useState<Clash[] | null>(null);
  const m = world.mech;
  // two gears are written down in both directions
  const pairs = new Set(m.couplings.map(c => [c.driver, c.follower].sort((a, b) => a - b).join())).size;
  /** The parts of a body, without the small ones that only hold it together. A motor is in both of its bodies: its housing in one, its rotor in the other. */
  const name = (b: number, rotor = false) => {
    const all = (m.members.get(b) ?? []).map(i => project.placements[i]), big = all.filter(p => !SMALL.has(p.part) && !(rotor && /^motor/.test(p.part)));
    const names = [...new Set((big.length ? big : all).map(p => partName(p)))];
    return names.slice(0, 4).join(", ") + (names.length > 4 ? ` and ${names.length - 4} more` : "");
  };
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
        <div className="eyebrow">What can move, and on what</div>
        <p>{count(m.bodies.length, "rigid body", "rigid bodies")}, {count(m.joints.length, "joint")}, {count(pairs, "pair of gears, racks or belts", "pairs of gears, racks or belts")}, {count(m.wheels.filter(w => w.grounded).length, "wheel")} on the floor.</p>
        <ul data-audit="joints" style={{ margin: "8px 0 0", paddingLeft: 18 }}>
          {m.joints.map((j, i) => (
            <li key={i} title={`${j.type}, along ${j.dir.toArray().map(v => v.toFixed(2)).join(", ")}`}><b>{JOINT[j.type]}{j.port ? `, port ${j.port}` : ""}:</b> {name(j.child, !!j.port)} <span className="muted">on {name(j.parent)}</span></li>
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
