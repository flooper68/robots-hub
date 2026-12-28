import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { MutableRefObject, ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MatrixContext } from "../parts/electronics";
import * as THREE from "three";
import { placementMatrix } from "../kinematics/assemble";
import { Cable, layCable } from "../parts/basic";
import { PartView } from "../parts/catalog";
import { LookContext, PLASTIC } from "../parts/materials";
import { Figure } from "../parts/props";
import { bendCable } from "../projects/route";
import type { Placement, V3 } from "../projects/types";
import { brickNow } from "../sim/tiles";
import type { PartBox, World } from "../sim/World";

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The step's new parts fall into place from above. */
function DropIn({ children, stepKey }: { children: ReactNode; stepKey: number }) {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  const last = useRef(stepKey);
  useFrame((_, dt) => {
    if (last.current !== stepKey) { last.current = stepKey; t.current = 0; }
    if (!g.current) return;
    t.current = reduced() ? 1 : Math.min(1, t.current + dt / 0.7);
    g.current.position.y = (1 - ease(t.current)) * 6;
  });
  return <group ref={g}>{children}</group>;
}

/** Pulls a build step's parts away from the model centre (visual only). */
function Explode({ children, dir, amount }: { children: ReactNode; dir: THREE.Vector3; amount: MutableRefObject<number> }) {
  const g = useRef<THREE.Group>(null);
  const cur = useRef(0);
  useFrame((_, dt) => {
    if (!g.current) return;
    cur.current += (amount.current - cur.current) * (reduced() ? 1 : Math.min(1, dt * 6));
    g.current.position.copy(dir).multiplyScalar(cur.current);
  });
  return <group ref={g}>{children}</group>;
}

function Placed({ p, index, sub }: { p: Placement; index: number; sub?: string }) {
  const m = useMemo(() => placementMatrix(p), [p]);
  return (
    <group matrix={m} matrixAutoUpdate={false} userData={{ placement: index }}>
      <PartView part={p.part} args={p.args} body={sub} />
    </group>
  );
}

/** A cable from a device to its port (`to`): it bends along when the device moves away from the hub. Drawn in the frame's body. It is in `cables` while it is there, and has to be called when the bodies have got their places. */
function LiveCable({ p, index, world, cables }: { p: Placement; index: number; world: World; cables: Set<() => void> }) {
  const pts = p.args!.pts as string, gives = p.args!.gives as string | undefined, rest = useMemo(() => JSON.parse(pts) as V3[], [pts]), cable = useRef<THREE.Group>(null);
  const ends = useMemo(() => {
    const P = world.project.placements, body = (i: number) => world.mech.bodyOf.get(`${i}:main`) ?? world.mech.bodyOf.get(`${i}:housing`) ?? world.mech.root;
    return { device: body(P.findIndex(q => q.args?.port === p.args!.to)), hub: body(P.findIndex(q => q.part === "hub")) };
  }, [p, world]);
  useLayoutEffect(() => {
    let last = "", shape: THREE.BufferGeometry | undefined;
    const kept = new THREE.Quaternion(), where = gives ? (JSON.parse(gives) as [number, number]) : undefined;
    const lay = () => {
      if (!cable.current || (ends.device === ends.hub && ends.hub === world.mech.root)) return;
      const back = world.bodyMatrix(world.mech.root).clone().invert(), D = back.clone().multiply(world.bodyMatrix(ends.device)), H = back.multiply(world.bodyMatrix(ends.hub));
      const now = [...D.elements, ...H.elements].map(x => Math.round(x * 100)).join();
      if (now !== last) { last = now; shape = layCable(cable.current, bendCable(rest, D, H, where, kept)); }
    };
    cables.add(lay);
    return () => { cables.delete(lay); shape?.dispose(); };
  }, [cables, ends, gives, rest, world]);
  return <group userData={{ placement: index }}><Cable ref={cable} pts={pts} /></group>;
}

export interface ViewOptions {
  /** Fade everything that isn't highlighted. */
  focus?: boolean;
  explode?: MutableRefObject<number>;
  /** Steps whose parts are outlined blue (default: the current step). */
  newSteps?: number[];
  /** Placements to outline instead (Anatomy); `focus` then dims the rest. */
  select?: Set<number> | null;
  /** Also draw later steps' parts up to this step, ghosted, where they will go. */
  future?: number;
  /** Pointing at / clicking a part. */
  onHover?: (placement: number | null) => void;
  onPick?: (placement: number) => void;
}

const placementOf = (o: THREE.Object3D | null) => {
  for (let q = o; q; q = q.parent) if (q.userData.placement !== undefined) return q.userData.placement as number;
  return null;
};

/** Scenery a fork can lift. */
const PAYLOAD = new Set(["pallet", "crate"]);

/** The drops on a pane of glass, as they are now. */
const DROPS = 400, DROP = new THREE.SphereGeometry(1, 10, 8), WATER = new THREE.MeshStandardMaterial({ color: "#4a9fd8", roughness: 0.15 });
function Drops({ world, p }: { world: World; p: Placement }) {
  const mesh = useRef<THREE.InstancedMesh>(null), seen = useRef(-1);
  useFrame(() => {
    const rain = world.rain, m = mesh.current;
    if (!m || !rain || seen.current === rain.version) return;
    seen.current = rain.version; m.count = Math.min(DROPS, rain.drops.length);
    const at = new THREE.Matrix4();
    for (let i = 0; i < m.count; i++) { const d = rain.drops[i]; m.setMatrixAt(i, at.makeScale(d.r, d.r * 1.15, d.r * 0.6).setPosition(d.x, d.y, 0.05)); }
    m.instanceMatrix.needsUpdate = true;
  });
  useEffect(() => { seen.current = -1; }, [world]);
  return <group position={p.pos} rotation={p.rot ?? [0, 0, 0]}><instancedMesh ref={mesh} args={[DROP, WATER, DROPS]} frustumCulled={false} /></group>;
}

/** The line a pen has drawn: flat pieces just above the paper, with a round spot on every corner. It goes where the paper goes. */
const PIECES = 6000, STRIP = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), SPOT = new THREE.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2);
function Drawing({ world, color, width, y }: { world: World; color: string; width: number; y: number }) {
  const sheet = useRef<THREE.Group>(null), strips = useRef<THREE.InstancedMesh>(null), spots = useRef<THREE.InstancedMesh>(null), seen = useRef(-1);
  const ink = useMemo(() => new THREE.MeshBasicMaterial({ color, toneMapped: false }), [color]);
  useEffect(() => () => ink.dispose(), [ink]);
  useFrame(() => {
    const pen = world.pen, a = strips.current, b = spots.current;
    sheet.current?.matrix.copy(world.paperMatrix());
    if (!pen || !a || !b || seen.current === pen.version) return;
    seen.current = pen.version;
    const P = pen.points.slice(-PIECES), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3();
    a.count = Math.max(0, P.length - 1); b.count = P.length > 1 ? P.length : 0;
    P.forEach((p, i) => {
      b.setMatrixAt(i, m.compose(at.set(p.x, y, p.y), q.identity(), size.set(width, 1, width)));
      if (!i) return;
      const o = P[i - 1], dx = p.x - o.x, dz = p.y - o.y;
      a.setMatrixAt(i - 1, m.compose(at.set((p.x + o.x) / 2, y, (p.y + o.y) / 2), q.setFromAxisAngle(up, Math.atan2(-dz, dx)), size.set(Math.hypot(dx, dz), 1, width)));
    });
    a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true;
  });
  useEffect(() => { seen.current = -1; }, [world, width, y, ink]);
  return <group ref={sheet} matrixAutoUpdate={false}><instancedMesh ref={strips} args={[STRIP, ink, PIECES]} frustumCulled={false} /><instancedMesh ref={spots} args={[SPOT, ink, PIECES]} frustumCulled={false} /></group>;
}

/** Where the balls came down that missed the box: a spot on the floor with the number of the throw, and the same beside the ruler, where the box never hides it. */
const LANDED = new THREE.CircleGeometry(0.95, 32).rotateX(-Math.PI / 2);
function Landed({ world }: { world: World }) {
  const [spots, setSpots] = useState<{ no: number; at: [number, number] }[]>([]), seen = useRef(""), flat = world.project.placements[world.project.throws!.box].part === "mat"; // nobody could see a spot in a box
  useFrame(() => {
    const now = (world.throws?.list ?? []).flatMap((t, k) => (t.in && !flat ? [] : [{ no: k + 1, at: t.at }])), key = JSON.stringify(now);
    if (key !== seen.current) { seen.current = key; setSpots(now); }
  });
  const ruler = world.project.placements.find(p => p.part === "ruler"), places = spots.flatMap(({ no, at: [x, z] }) => [z, ...(ruler ? [ruler.pos[2] + 2.4] : [])].map(z => ({ no, x, z })));
  return <>{places.map(({ no, x, z }) => <group key={`${no} ${z}`} position={[x, 0.04 + no * 0.002, z]}><mesh geometry={LANDED}><meshBasicMaterial color={PLASTIC.magenta} toneMapped={false} /></mesh><group position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}><Figure no={no} h={1.1} color="#ffffff" /></group></group>)}</>;
}

/** A ring that spreads from where a stick has knocked. */
const RING = new THREE.RingGeometry(0.72, 1, 40).rotateX(-Math.PI / 2), SPREAD = 0.35;
function Knock({ world, drum }: { world: World; drum: number }) {
  const mesh = useRef<THREE.Mesh>(null), { at, color } = world.project.drums![drum];
  const ink = useMemo(() => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false }), [color]);
  useEffect(() => () => ink.dispose(), [ink]);
  useFrame(() => {
    const m = mesh.current, last = world.drums?.knocks.filter(k => k.drum === drum).pop(), k = last ? (world.hub.time - last.t) / SPREAD : 1;
    if (!m) return;
    m.visible = k >= 0 && k < 1;
    m.scale.setScalar(0.6 + 2.6 * k); ink.opacity = 0.9 * (1 - k);
  });
  return <mesh ref={mesh} geometry={RING} material={ink} position={[at[0], at[1] + 0.08, at[2]]} visible={false} />;
}

/** The card somebody holds in front of a sensor, in its colour and with its picture, while it is there. */
function HeldCard({ world, p, index }: { world: World; p: Placement; index: number }) {
  const [no, setNo] = useState<number | null>(null);
  const group = useRef<THREE.Group>(null), { from = [0, 0, 0], list } = world.project.cards!;
  useFrame(() => {
    const now = world.cardShown(), k = now && now.no;
    if (k !== no) setNo(k);
    if (now) group.current?.position.set(from[0] * now.away, from[1] * now.away, from[2] * now.away);
  });
  return <group ref={group}>{no !== null && <Placed p={{ ...p, args: { ...p.args, color: list[no].color, ...(list[no].sign && { sign: list[no].sign }) } }} index={index} />}</group>;
}

/** A tile on the floor, or a brick on a part, in the colour that lies there now. An empty place has a thin outline. `as`: the part it is pointed at with. */
function LaidTile({ world, p, index, as = index }: { world: World; p: Placement; index: number; as?: number }) {
  const [color, setColor] = useState(world.tiles?.colour(index));
  useFrame(() => { const now = world.tiles?.colour(index); if (now !== color) setColor(now); });
  if (p.part === "block") return <Placed p={brickNow(p, color)} index={as} />;
  if (color) return <Placed p={{ ...p, args: { ...p.args, color } }} index={as} />;
  const { x, z } = p.args as { x: number; z: number }, [px, py, pz] = p.pos, line = (dx: number, dz: number, w: number, d: number) => <Placed key={`${dx},${dz}`} p={{ ...p, pos: [px + dx, py, pz + dz], args: { x: w, z: d, color: "#d6d5cf" } }} index={as} />;
  return <>{[-1, 1].flatMap(s => [line((s * (x - 0.3)) / 2, 0, 0.3, z), line(0, (s * (z - 0.3)) / 2, x, 0.3)])}</>;
}

/** Somebody who comes past, or what they take away: drawn while it is there. */
function Passing({ world, p, index }: { world: World; p: Placement; index: number }) {
  const group = useRef<THREE.Group>(null);
  const seen = useRef(1), own = useRef(new Map<THREE.Mesh, THREE.Material>());
  useEffect(() => { const all = own.current; return () => all.forEach(m => m.dispose()); }, []);
  useFrame(() => {
    const g = group.current; if (!g) return;
    g.visible = world.shows(index);
    const now = world.seen(index);
    if (now === seen.current) return;
    seen.current = now;
    g.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      // materials are shared between parts of one colour, so what fades needs its own
      let m = own.current.get(o);
      if (!m) own.current.set(o, m = o.material = (o.material as THREE.Material).clone());
      o.castShadow = now > 0.5;
      if (m.transparent !== now < 1) { m.transparent = now < 1; m.needsUpdate = true; }
      m.opacity = now;
    });
  });
  useDents(group, world, p, index);
  return <group ref={group} visible={world.shows(index)}><Placed p={p} index={index} /></group>;
}
/** A thing that was squeezed too hard is pressed in where it was held, with creases, less so above and below. */
function useDents(group: React.RefObject<THREE.Group | null>, world: World, p: Placement, index: number) {
  const was = useRef(1), whole = useRef(new Map<THREE.BufferGeometry, Float32Array>());
  useFrame(() => {
    const g = group.current; if (!g || !world.things) return;
    const dent = world.dented(index), wide = dent?.wide ?? 1;
    if (wide === was.current) return;
    was.current = wide;
    const foot = p.pos[1] - +(p.args?.y ?? 0) / 2, back = g.matrixWorld.clone().invert(), v = new THREE.Vector3(), side = dent ? new THREE.Vector3(-dent.dir.z, 0, dent.dir.x) : v, middle = new THREE.Vector3(...p.pos);
    g.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const geometry = o.geometry as THREE.BufferGeometry, at = geometry.attributes.position as THREE.BufferAttribute;
      let from = whole.current.get(geometry);
      if (!from) whole.current.set(geometry, from = Float32Array.from(at.array));
      const there = back.clone().multiply(o.matrixWorld), here = there.clone().invert();
      for (let k = 0; k < at.count; k++) {
        v.fromArray(from, k * 3);
        if (dent) {
          v.applyMatrix4(there);
          const off = v.y - foot - dent.up, part = (1 - wide) * (0.25 + 0.75 * Math.exp(-((off / 2.2) ** 2))), q = v.clone().sub(middle), along = q.dot(dent.dir), across = q.dot(side);
          v.addScaledVector(dent.dir, -along * part + Math.sin(off * 2.6 + across * 1.3) * 0.32 * part).addScaledVector(side, across * part * 0.35);
          v.applyMatrix4(here);
        }
        at.setXYZ(k, v.x, v.y, v.z);
      }
      at.needsUpdate = true; geometry.computeVertexNormals();
    });
  });
}

/** A slice of bread, as brown as it is by now. */
function Browning({ world, p, index }: { world: World; p: Placement; index: number }) {
  const [color, setColor] = useState(world.toast!.color);
  useFrame(() => { const c = world.toast!.color; if (c !== color) setColor(c); });
  return <Placed p={{ ...p, args: { ...p.args, color } }} index={index} />;
}

/**
 * Draws the model as rigid bodies. Each body's pose comes from the World's
 * solver every frame; nothing here decides how anything moves.
 */
export function ModelView({ world, options = {}, showProps = false, highlight = true, labels = true }: {
  world: World; options?: ViewOptions; showProps?: boolean; highlight?: boolean; labels?: boolean;
}) {
  const { project, step, mech } = world;
  const bodyRefs = useRef(new Map<number, THREE.Group>()), cables = useRef(new Set<() => void>()).current;
  const payloadRef = useRef<THREE.Group>(null);
  const ghostRef = useRef<THREE.Group>(null);
  const propRefs = useRef(new Map<number, THREE.Group>());
  const zero = useRef(0);
  const explode = options.explode ?? zero;

  // which (placement, sub-body) goes in which body
  const byBody = useMemo(() => {
    const m = new Map<number, { i: number; sub?: string }[]>();
    mech.bodyOf.forEach((b, key) => {
      const [i, sub] = key.split(":");
      (m.get(b) ?? m.set(b, []).get(b)!).push({ i: +i, sub: sub === "main" ? undefined : sub });
    });
    return m;
  }, [mech]);

  // explode direction per build step: from the model's centre toward the step's parts
  const explodeDir = useMemo(() => {
    const placed = project.placements.filter(p => !p.prop && p.step <= step);
    const c = new THREE.Vector3();
    placed.forEach(p => c.add(new THREE.Vector3(...p.pos)));
    c.divideScalar(Math.max(1, placed.length));
    const dirs = new Map<number, THREE.Vector3>();
    for (let s = 0; s <= step; s++) {
      const pts = placed.filter(p => p.step === s);
      if (!pts.length) continue;
      const m = new THREE.Vector3();
      pts.forEach(p => m.add(new THREE.Vector3(...p.pos)));
      m.divideScalar(pts.length).sub(c);
      m.y = m.y * 0.6 + s * 0.9;
      if (m.length() < 0.5) m.set(0, 1, 0);
      dirs.set(s, m.normalize().multiplyScalar(7));
    }
    return dirs;
  }, [project, step]);

  // measure every part at rest once, for floor and pallet contacts
  useLayoutEffect(() => {
    const boxes: PartBox[] = [];
    bodyRefs.current.forEach((g, body) => {
      g.matrix.identity(); g.updateMatrixWorld(true);
      const inv = g.matrixWorld.clone().invert();
      // one box per mesh: an L-beam's two legs are separate boxes, not one big one
      g.traverse(o => {
        if (!(o as THREE.Mesh).isMesh) return;
        let pi: number | undefined, paper = false;
        for (let q: THREE.Object3D | null = o; q && !paper; q = q.parent) { pi ??= q.userData.placement; paper = !!q.userData.stuck; }
        if (paper) return;
        if (pi === undefined || project.placements[pi].step > step) return; // not built yet (ghosts)
        const box = new THREE.Box3().setFromObject(o).applyMatrix4(inv);
        if (box.isEmpty()) return;
        // a few hundred surface points, for contacts finer than a bounding box (an L-beam's two legs)
        const pos = (o as THREE.Mesh).geometry.getAttribute("position");
        const stride = Math.max(1, Math.floor(pos.count / 300));
        const m = inv.clone().multiply(o.matrixWorld);
        const pts: number[] = [];
        const v = new THREE.Vector3();
        for (let k = 0; k < pos.count; k += stride) { v.fromBufferAttribute(pos, k).applyMatrix4(m); pts.push(v.x, v.y, v.z); }
        boxes.push({ body, placement: pi, box, pts: new Float32Array(pts) });
      });
    });
    world.setBoxes(boxes);
    if (payloadRef.current) {
      payloadRef.current.matrix.identity(); payloadRef.current.updateMatrixWorld(true);
      world.payloadBox = new THREE.Box3().setFromObject(payloadRef.current);
    }
  }, [world, showProps, project, step]);

  useFrame(() => {
    bodyRefs.current.forEach((g, body) => { g.matrix.copy(world.bodyMatrix(body)); });
    if (ghostRef.current) ghostRef.current.matrix.copy(world.bodyMatrix(mech.root));
    if (payloadRef.current) payloadRef.current.matrix.copy(world.payload);
    // a ball and other loose props follow the physics
    propRefs.current.forEach((g, i) => { const m = world.propMatrix(i); if (m) g.matrix.copy(m); else g.matrix.identity(); });
    cables.forEach(lay => lay());
  });

  const props = project.placements.map((p, i) => ({ p, i })).filter(x => x.p.prop), stuck = new Map(project.stuck);
  // parts of steps not built yet, shown as ghosts where they will go
  const futureParts = useMemo(() => options.future === undefined ? [] :
    project.placements.map((p, i) => ({ p, i })).filter(x => !x.p.prop && x.p.step > step && x.p.step <= options.future! && x.p.part !== "cable").map(x => x.i),
  [project, step, options.future]);
  const pointer = (options.onHover || options.onPick) ? {
    onPointerMove: (e: { stopPropagation: () => void; object: THREE.Object3D }) => { e.stopPropagation(); options.onHover?.(placementOf(e.object)); },
    onPointerOut: () => options.onHover?.(null),
    onClick: (e: { stopPropagation: () => void; object: THREE.Object3D }) => { e.stopPropagation(); const i = placementOf(e.object); if (i !== null) options.onPick?.(i); },
  } : {};
  // the hub's light matrix shows what the program writes
  const [matrix, setMatrix] = useState({ text: world.hub.matrix, pixels: world.hub.pixels, top: world.hub.top });
  useEffect(() => {
    const on = () => setMatrix(m => (m.text === world.hub.matrix && m.pixels === world.hub.pixels && m.top === world.hub.top ? m : { text: world.hub.matrix, pixels: world.hub.pixels, top: world.hub.top }));
    on();
    world.hub.listeners.add(on);
    return () => { world.hub.listeners.delete(on); };
  }, [world]);

  return (
    <MatrixContext.Provider value={matrix}>
    <group {...pointer}>
      {[...byBody.entries()].map(([body, list]) => {
        // group this body's parts by build step for highlight / explode
        const steps = new Map<number, typeof list>();
        list.forEach(x => { const s = project.placements[x.i].step; steps.set(s, [...(steps.get(s) ?? []), x]); });
        return (
          <group key={body} ref={el => { if (el) bodyRefs.current.set(body, el); else bodyRefs.current.delete(body); }} matrixAutoUpdate={false} userData={{ body }}>
            {[...steps.entries()].map(([s, xs]) => {
              const isCur = highlight && !options.select && (options.newSteps ? options.newSteps.includes(s) : s === step);
              const lookOf = (i: number) => options.select
                ? (options.select.has(i) ? "highlight" : options.focus ? "ghost" : "normal")
                : isCur ? "highlight" : options.focus ? "ghost" : "normal";
              const parts = xs.map(x => (
                <LookContext.Provider key={`${x.i}:${x.sub}`} value={lookOf(x.i)}>
                  {project.placements[x.i].args?.to ? <LiveCable p={project.placements[x.i]} index={x.i} world={world} cables={cables} /> : <Placed p={project.placements[x.i]} index={x.i} sub={x.sub} />}
                  {/* what is stuck to a part looks like it and is pointed at with it. It isn't measured: a part of a robot is, paper isn't. Parcels aren't there while someone builds: even unseen they would catch the pointer */}
                  {!x.sub && [...stuck].filter(([k, on]) => on === x.i && project.placements[k].step <= step && (showProps || !project.freight?.parcels.some(q => q.at === k))).map(([k]) => <group key={k} userData={{ stuck: true }}>{project.cards?.at === k ? <HeldCard world={world} p={project.placements[k]} index={k} /> : project.tiles?.at.includes(k) ? <LaidTile world={world} p={project.placements[k]} index={k} as={x.i} /> : project.freight?.parcels.some(q => q.at === k) ? <Passing world={world} p={project.placements[k]} index={k} /> : <Placed p={project.placements[k]} index={x.i} />}</group>)}
                </LookContext.Provider>
              ));
              const drop = isCur && !options.newSteps && s === step;
              return (
                <Explode key={s} dir={explodeDir.get(s) ?? new THREE.Vector3()} amount={explode}>
                  {drop ? <DropIn stepKey={step}>{parts}</DropIn> : parts}
                </Explode>
              );
            })}
          </group>
        );
      })}
      {/* parts still to come, faint where they will go (even before anything is built), moving with the frame */}
      {futureParts.length > 0 && (
        <group ref={ghostRef} matrixAutoUpdate={false}>
          <LookContext.Provider value="ghost">
            {futureParts.map(i => <Placed key={"f" + i} p={project.placements[i]} index={i} />)}
          </LookContext.Provider>
        </group>
      )}
      {/* scenery that stays where it is, or that the physics moves: tape, blocks, a ball. Glass comes when the build is done */}
      {props.filter(x => (showProps || x.i === project.die?.at) && !stuck.has(x.i) && !PAYLOAD.has(x.p.part) && !(x.p.part === "glass" && step < project.steps.length - 2) && !(x.i === project.die?.at && x.p.step > step)).map(({ p, i }) => (
        <group key={"s" + i} ref={el => { if (el) propRefs.current.set(i, el); else propRefs.current.delete(i); }} matrixAutoUpdate={false}>
          {project.cards?.at === i ? <HeldCard world={world} p={p} index={i} /> : project.tiles?.at.includes(i) ? <LaidTile world={world} p={p} index={i} /> : project.toast?.at === i ? <Browning world={world} p={p} index={i} /> : project.push?.hand === i || project.calls?.list.some(c => c.finger === i) || project.slide?.hand === i || project.finger?.at === i || project.hold?.list.some(x => x.at === i) || project.riders?.list.some(x => x.at === i) || project.passers?.list.some(x => x.at === i || x.takes === i) ? <Passing world={world} p={p} index={i} /> : <Placed p={p} index={i} />}
          {project.rain?.at === i && <Drops world={world} p={p} />}
        </group>
      ))}
      {showProps && project.drums?.map((d, i) => <Knock key={d.name} world={world} drum={i} />)}
      {showProps && project.throws && <Landed world={world} />}
      {showProps && project.pen && <Drawing world={world} color={String(project.placements[project.pen.at].args?.color ?? PLASTIC.blue)} width={project.pen.width} y={project.placements[project.pen.at].pos[1] + 0.05} />}
      {showProps && props.some(x => PAYLOAD.has(x.p.part)) && (
        <group ref={payloadRef} matrixAutoUpdate={false} userData={{ body: "payload" }}>
          {props.filter(x => PAYLOAD.has(x.p.part)).map(({ p, i }) => (
            <group key={i} ref={el => { if (el) propRefs.current.set(i, el); else propRefs.current.delete(i); }} matrixAutoUpdate={false}>
              <Placed p={p} index={i} />
            </group>
          ))}
        </group>
      )}
      {labels && (project.labels ?? []).filter(l => l.step === step).map((l, i) => (
        <Html key={i} position={l.pos} center zIndexRange={[10, 0]}>
          <span className={"lbl" + (l.kind === "port" ? " port" : "")}>{l.text}</span>
        </Html>
      ))}
    </group>
    </MatrixContext.Provider>
  );
}

/** Steps the world every frame (put it inside the Canvas). */
export function WorldTicker({ world, running = true, speed = 1 }: { world: World; running?: boolean; speed?: number }) {
  useFrame((_, dt) => {
    if (!running) return;
    // Python only runs between frames, so never jump far ahead of it: at most
    // 1/30 s of simulated time per frame (real time at 30+ fps, slow motion below).
    world.frame(Math.min(dt, 1 / 30) * speed);
  });
  return null;
}
