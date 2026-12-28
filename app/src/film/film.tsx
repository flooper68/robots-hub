// Development only: the set where the tutorial videos are filmed. scripts/videos/record.mjs opens film.html?v=<id>,
// stops the page's clock and moves it one frame at a time. Opened by hand, it plays by itself.
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import * as THREE from "three";
import { Bars, Graph } from "../components/Graph";
import { Notes, Score } from "../components/Score";
import { hands } from "./hands";
import "../styles.css";
import "./film.css";
import { mechanismById, type Mechanism } from "../library/mechanisms";
import { dynOptions, pointAt } from "../library/mech/kit";
import { modelOf, type Model } from "../library/models";
import { placementMatrix } from "../kinematics/assemble";
import { PROJECTS } from "../projects";
import type { Placement, Project, V3 } from "../projects/types";
import { programStep } from "../screens/common";
import { ModelView } from "../scene/ModelView";
import { Stage } from "../scene/Stage";
import { Trace } from "../scene/Trace";
import { Dynamics, loadRapier, robotOptions } from "../sim/dynamics";
import { loadPython, runProgram, type RunHandle } from "../sim/python";
import { sameChances } from "../sim/die";
import { World } from "../sim/World";
import { preloadRealParts } from "../parts/real";
import { CLIPS } from "./clips";
import type { Act, Label, Look, Scene, Timing, Video } from "./types";

const W = 1280, H = 720, FPS = 30, LEAD = 0.5, OPEN = 2.9, APP = { w: 1440, h: 810 };
const COLOURS = { in: "#b5560b", out: "#2569c2", ink: "#18191b", warn: "#b42318" };
type Clocked = Window & { __clock?: { step(ms: number): Promise<void> }; __pending?: number };
const smooth = (k: number) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };
/** Where a turn is now. A turn that was meant as a jump counts as done, so the next one can start in the same moment. */
const at = (m: { from: number; to: number; start: number; over: number; steady?: boolean }) => { const k = m.over < 0.1 ? 1 : (st.t - m.start) / m.over; return lerp(m.from, m.to, m.steady ? Math.min(1, Math.max(0, k)) : smooth(k)); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// --- the model on the set ------------------------------------------------------------
interface Set3D { key: string; project: Project; world: World; mech?: Mechanism; model?: Model; camera: { pos: V3; target: V3 }; ready: boolean; /** When the physics engine is there: it sets the hub back, so no program may start before. */ arrives?: Promise<void>; ball: THREE.Sphere | null; /** Measure nothing: look at this. */ keep?: THREE.Sphere | null; /** The build step it is shown at, if not finished. */ step?: number; trace: number }
function place(show: string, step?: number): Set3D {
  const [kind, id] = show.split(":");
  if (kind === "mech") {
    const mech = mechanismById(id)!, model = modelOf(id)!, at = step ?? model.step;
    const set: Set3D = { key: `${show}/${at}`, project: model.project, world: new World(model.project, at, { solid: step === undefined }), mech, model, camera: model.camera, ready: mech.engine !== "dynamic" || step !== undefined, ball: null, trace: 0 };
    if (!set.ready) set.arrives = loadRapier().then(R => { const P = model.project.placements; set.world.useDynamics(new Dynamics(R, set.world.mech, P, i => P[i].step <= at, dynOptions(mech, model))); set.ready = true; });
    return set;
  }
  // "robot:hopper+1": the second one of its shapes
  const [name, shape] = id.split("+"), first = PROJECTS.find(p => p.id === name)!, project = shape ? first.shapes!.list[+shape].project : first, at = step ?? programStep(project);
  const set: Set3D = { key: `${show}/${at}`, step, project, world: new World(project, at, { atStart: step === undefined }), camera: project.camera, ready: project.engine !== "dynamic" || step !== undefined, ball: null, trace: 0 };
  if (set.world.die) set.world.die.chance = sameChances(3);
  if (!set.ready) set.arrives = loadRapier().then(R => { const P = project.placements; set.world.useDynamics(new Dynamics(R, set.world.mech, P, i => P[i].step <= at, robotOptions(project))); set.ready = true; });
  return set;
}
/** The placements a tag or a robot's component stands for. */
function membersOf(s: Set3D, tag: string): number[] {
  if (s.model) { const i = s.model.tags[tag]; return i === undefined ? [] : [i]; }
  const one = /^(\w+)@(\d+)(?:#(\d+))?$/.exec(tag), c = one ? { match: (p: Placement) => p.part === one[1] && p.step === +one[2] } : s.project.components.find(c => c.ref === tag);
  const all = c ? s.project.placements.map((p, i) => (p.step <= s.world.step && c.match(p, i) ? i : -1)).filter(i => i >= 0) : [];
  return one?.[3] ? all.slice(+one[3], +one[3] + 1) : all;
}
function spot(s: Set3D, tag: string, hole?: V3): THREE.Vector3 {
  if (s.model && s.model.tags[tag] !== undefined) {
    const p = s.project.placements[s.model.tags[tag]], n = Number(p.args?.n ?? 0);
    return pointAt(s.world, s.model, tag, hole ?? (p.part === "beam" && n ? [(n - 1) / 2, 0, 0] : [0, 0, 0]));
  }
  const list = membersOf(s, tag), v = new THREE.Vector3();
  if (!list.length) throw new Error(`${s.key} has no "${tag}"`);
  for (const i of list) { const b = s.world.mech.bodyOf.get(`${i}:main`) ?? s.world.mech.bodyOf.get(`${i}:housing`) ?? s.world.mech.root; v.add(new THREE.Vector3(...(hole ?? [0, 0, 0])).applyMatrix4(placementMatrix(s.project.placements[i])).applyMatrix4((s.project.placements[i].prop ? s.world.propMatrix(i) : null) ?? s.world.bodyMatrix(b))); }
  return v.divideScalar(list.length);
}

// --- what is on the picture now ------------------------------------------------------
interface View { tag?: Look["tag"]; hole?: V3; still?: boolean; zoom: number; az: number; el: number }
const st = {
  t: 0, scene: -1, set: null as Set3D | null, mode: "" as "" | "3d" | "app" | "card", card: undefined as Scene["card"], reveal: 0,
  labels: [] as (Label & { since: number })[], focus: null as string[] | null, big: null as React.ReactNode, tryit: null as React.ReactNode, readouts: false as boolean | string[], graph: undefined as Act["graph"],
  code: null as { file?: string; text: string } | null, mark: [] as number[],
  turns: new Map<string, { from: number; to: number; start: number; over: number; steady?: boolean }>(),
  from: { zoom: 1.12, az: 0, el: 0 } as View, to: { zoom: 1.12, az: 0, el: 0 } as View, lookAt: 0, lookOver: 1.6, shift: 0, lift: 0, since: 0, rate: 1, lines: Infinity, under: false, ink: "#E5484D",
  fadeAt: -9, unsettled: true, handle: null as RunHandle | null, running: false, starting: false, /** When the last program ended. */ ended: 0,
  // the workshop in its frame
  zoom: { s: W / APP.w, x: 0, y: 0 }, zoomFrom: { s: W / APP.w, x: 0, y: 0 }, zoomSel: null as string | null, zoomAt: -9,
  ptr: { x: 900, y: 760 }, ptrFrom: { x: 900, y: 760 }, ptrTo: null as null | { sel: string; then?: "click" | { to: number; over: number } }, ptrAt: 0, down: -9, dragging: null as null | { from: { x: number; y: number }; to: { x: number; y: number }; at: number; over: number }, spot: null as string | null, typing: "",
};
let input: unknown[] = [];
let camera: THREE.PerspectiveCamera | null = null, stage: THREE.Scene | null = null;

/** Films the model: a floor that only shows the shadow, plain paper behind, and the camera where the script wants it. */
function Director({ set }: { set: Set3D }) {
  const { scene, gl, controls } = useThree(), cam = useThree(s => s.camera) as THREE.PerspectiveCamera;
  const floor = useMemo(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.2 })); m.rotation.x = -Math.PI / 2; m.position.y = -0.02; m.receiveShadow = true; return m; }, []);
  const lastT = useRef(-1);
  useFrame(() => {
    camera = cam; stage = scene;
    scene.background = new THREE.Color("#ece6e1"); gl.toneMappingExposure = 1.75;
    scene.traverse(o => { if (o.userData.floor) o.visible = false; });
    // while a clip shows the build, the ball or the box that comes with the robot isn't there yet: it would hang in the air. A cube in its cage is
    if (video.silent && set.step !== undefined) scene.traverse(o => { const i = o.userData.placement ?? -1; if (set.project.placements[i]?.prop && i !== set.project.die?.at) o.visible = false; });
    const dt = lastT.current < 0 ? 0 : st.t - lastT.current; lastT.current = st.t;
    for (const [port, m] of st.turns) set.world.setMotor(port, at(m));
    if (dt > 0 && set.ready && st.rate) { const n = Math.max(8, Math.ceil(dt * st.rate * 240 - 1e-6)); for (let i = 0; i < n; i++) set.world.tick((dt * st.rate) / n); } // in fast motion too, steps as short as on the page
    else if (video.silent && dt === 0 && st.turns.size && set.mech?.engine !== "dynamic") set.world.tick(0); // a clip can begin with the model already turned
    if (!set.ball && set.keep) { set.ball = set.keep; return; }
    if (!set.ball) {
      const box = new THREE.Box3(); let n = 0;
      scene.traverse(o => { if (!(o as THREE.Mesh).isMesh) return; for (let q: THREE.Object3D | null = o; q; q = q.parent) if (q.userData.placement !== undefined) { if (!set.project.placements[q.userData.placement].prop) { box.expandByObject(o); n++; } break; } });
      if (n) set.ball = box.getBoundingSphere(new THREE.Sphere());
      return;
    }
    const root = set.model ? new THREE.Vector3() : new THREE.Vector3().setFromMatrixPosition(set.world.bodyMatrix(set.world.mech.root));
    const start = set.step === undefined ? set.project.start : undefined, home = set.model ? new THREE.Vector3() : new THREE.Vector3(start?.x ?? 0, 0, start?.z ?? 0);
    const moved = root.sub(home).multiply(new THREE.Vector3(1, 0, 1)), goal = (v: View) => (v.tag ? spot(set, v.tag, v.hole) : set.ball!.center.clone().add(v.still ? new THREE.Vector3() : moved).add(new THREE.Vector3(...(v.hole ?? [0, 0, 0]))));
    const k = smooth((st.t - st.lookAt) / st.lookOver), a = goal(st.from), b = goal(st.to), target = a.lerp(b, k);
    const zoom = lerp(st.from.zoom, st.to.zoom, k), az = THREE.MathUtils.degToRad(lerp(st.from.az, st.to.az, k)), el = THREE.MathUtils.degToRad(lerp(st.from.el, st.to.el, k));
    const dir = new THREE.Spherical().setFromVector3(new THREE.Vector3(...set.camera.pos).sub(new THREE.Vector3(...set.camera.target)));
    dir.theta += az; dir.phi = Math.min(1.5, Math.max(0.15, dir.phi - el)); dir.radius = set.ball.radius / Math.sin((cam.fov * Math.PI) / 360) / zoom / 0.98;
    cam.position.copy(target).add(new THREE.Vector3().setFromSpherical(dir)); cam.lookAt(target);
    (controls as unknown as { target: THREE.Vector3 } | null)?.target.copy(target);
    st.shift += ((st.code ? 0.235 : 0) - st.shift) * Math.min(1, dt * 5);
    // above the captions, and clear of whatever is written at the bottom
    if (video.silent && st.t < 0.05) st.lift = 0.075; // its line of text is there from the start
    st.lift += ((st.tryit ? 0.13 : st.big ? 0.075 : 0.035) - st.lift) * Math.min(1, dt * 4);
    cam.setViewOffset(W, H, -st.shift * W, st.lift * H, W, H);
    cam.updateMatrixWorld();
  });
  return <primitive object={floor} />;
}
const seen = new WeakSet<object>();
/** Says when the point of a label is behind another part: it would name the wrong one. */
function checkLabels() {
  const s = st.set; if (!s || !camera || !stage || st.mode !== "3d") return;
  for (const l of st.labels) {
    if (seen.has(l) || st.t - l.since < 1.2) continue;
    seen.add(l);
    const to = spot(s, l.tag, l.hole), from = camera.getWorldPosition(new THREE.Vector3()), own = new Set(membersOf(s, l.tag)), meshes: THREE.Mesh[] = [];
    stage.traverse(o => { const m = o as THREE.Mesh & { isLineSegments2?: boolean }; if (m.isMesh && !m.isLineSegments2 && m.visible) meshes.push(m); });
    // five rays, since one can slip through a hole
    const hits: number[] = [], right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    for (const [x, y] of [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]]) {
      const p = to.clone().addScaledVector(right, x).addScaledVector(up, y);
      for (const h of new THREE.Raycaster(from, p.clone().sub(from).normalize(), 0.1, from.distanceTo(p) - 0.7).intersectObjects(meshes, false)) {
        const m = [(h.object as THREE.Mesh).material].flat()[0] as THREE.Material; if (m.transparent && m.opacity < 0.8) continue;
        let at: number | undefined; for (let q: THREE.Object3D | null = h.object; q && at === undefined; q = q.parent) at = q.userData.placement;
        if (at === undefined || own.has(at)) continue;
        hits.push(at); break;
      }
    }
    if (hits.length >= 3) console.error(`at ${st.t.toFixed(1)} s the point of the label "${l.text}" is behind another part (${s.project.placements[hits[0]]?.part ?? hits[0]})`);
  }
}
const project = (v: THREE.Vector3) => { if (!camera) return null; const p = v.clone().project(camera); return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H }; };

const TOKEN = /(#.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`)|\b(\d+(?:\.\d+)?)\b|\b(from|import|as|async|await|def|while|for|in|if|elif|else|break|return|not|and|or|True|False|None|const|export|default)\b|([A-Za-z_]\w*)(?=\()/gm;
function paint(line: string) {
  const out: React.ReactNode[] = []; let at = 0;
  for (const m of line.matchAll(TOKEN)) { out.push(line.slice(at, m.index)); out.push(<span key={m.index} className={"tk-" + (m[1] ? "com" : m[2] ? "str" : m[3] ? "num" : m[4] ? "kw" : "fn")}>{m[0]}</span>); at = m.index + m[0].length; }
  out.push(line.slice(at)); return out;
}

function Picture({ v }: { v: Video }) {
  const s = st.set, opening = Math.min(smooth(st.t / 0.35), 1 - smooth((st.t - OPEN) / 0.4)), members = s && st.focus ? new Set(st.focus.flatMap(x => membersOf(s, x))) : null;
  const all = s && st.readouts ? (s.mech && s.model ? s.mech.readouts(s.world, s.model) : v.reads?.(s.world) ?? []) : [], only = Array.isArray(st.readouts) ? st.readouts : null;
  const reads = only ? only.map(n => { const r = all.find(x => x.k === n); if (s && !r) throw new Error(`no readout "${n}"; there are ${all.map(x => x.k).join(", ")}`); return r!; }).filter(Boolean) : all;
  const fade = Math.max(0, 1 - Math.abs(st.t - st.fadeAt) / 0.3);
  const box = st.spot ? rectOf(st.spot) : null, press = (st.t - st.down) / 0.45;
  return (
    <div className={v.silent ? "film silent" : "film"}>
      <div className="set" style={{ visibility: st.mode === "3d" ? "visible" : "hidden" }}>
        {s && <Stage key={s.key} camera={s.camera} resetKey={s.key} shadowSize={60} shadowAt={s.step === undefined ? s.project.programCamera?.middle ?? s.project.programCamera?.target : undefined}>
          <ModelView world={s.world} highlight={false} showProps labels={false} options={{ select: members, focus: !!members }} />
          {s.mech?.trace?.slice(0, st.lines).map((t, k) => <Trace key={t.tag + k} at={() => pointAt(s.world, s.model!, t.tag, t.hole)} color={k === 0 ? st.ink : "#2569C2"} resetKey={() => s.trace} under={st.under} />)}
          <Director set={s} />
        </Stage>}
      </div>
      <iframe id="app" className="app" title="The workshop" src="about:blank" style={{ visibility: st.mode === "app" ? "visible" : "hidden", transform: `translate(${st.zoom.x}px, ${st.zoom.y}px) scale(${st.zoom.s})` }} />
      {st.mode === "card" && <div className="paper">{st.card?.(st.reveal, st.t - st.since)}</div>}
      {st.mode === "3d" && s && <>
        <svg className="lines">{st.labels.map((l, i) => { const p = project(spot(s, l.tag, l.hole)); if (!p) return null; const [dx, dy] = l.by ?? [110, -90], k = smooth((st.t - l.since) / 0.35); return <g key={i} opacity={k}><line x1={p.x} y1={p.y} x2={Math.min(W - 130, Math.max(130, p.x + dx))} y2={Math.min(H - 110, Math.max(100, p.y + dy))} stroke="#18191b" strokeWidth="3" /><circle cx={p.x} cy={p.y} r="7" fill="#f2c94c" stroke="#18191b" strokeWidth="3" /></g>; })}</svg>
        {st.labels.map((l, i) => { const p = project(spot(s, l.tag, l.hole)); if (!p) return null; const [dx, dy] = l.by ?? [110, -90]; return <span key={i} className="tag" style={{ left: Math.min(W - 130, Math.max(130, p.x + dx)), top: Math.min(H - 110, Math.max(100, p.y + dy)), opacity: smooth((st.t - l.since) / 0.35) }}>{l.text}</span>; })}
      </>}
      {reads.length > 0 && <dl className="reads">{reads.map(r => [<dt key={r.k}>{r.k}</dt>, <dd key={r.k + "v"} style={{ color: COLOURS[r.c] }}>{r.v}</dd>])}</dl>}
      {s && !!st.readouts && s.world.drums && !s.world.project.notes && <div className="strip"><Score world={s.world} /></div>}
      {s && !!st.readouts && s.world.project.notes && <div className="strip"><Notes world={s.world} /></div>}
      {s && !!st.readouts && s.world.hub.graph && <div className="strip"><Graph world={s.world} names={st.graph} /></div>}
      {s && !!st.readouts && s.world.hub.bars && <div className="strip"><Bars world={s.world} /></div>}
      {st.code && <div className="codebox"><h4>{st.code.file ?? "program.py"}</h4><pre className={st.mark.length ? "dim" : ""}>{st.code.text.trimEnd().split("\n").map((l, i) => <div key={i} className={st.mark.includes(i + 1) ? "on" : ""}>{l ? paint(l) : " "}</div>)}</pre></div>}
      {box && <div className="spot" style={{ left: box.x - 8, top: box.y - 8, width: box.w + 16, height: box.h + 16 }} />}
      {st.big && <div className="big">{st.big}</div>}
      {st.tryit && <div className="tryit"><b>Try it</b>{st.tryit}</div>}
      {!v.silent && st.mode !== "app" && <div className="head" style={{ opacity: smooth((st.t - OPEN - 0.2) / 0.4) }}><span>{v.kicker}</span><b>{v.title}</b></div>}
      {st.mode === "app" && st.t > OPEN && <>
        {press > 0 && press < 1 && <div className="ring" style={{ left: st.ptr.x, top: st.ptr.y, width: 26 + 44 * press, height: 26 + 44 * press, opacity: 1 - press }} />}
        <svg className="ptr" viewBox="0 0 24 24" style={{ left: st.ptr.x - 4, top: st.ptr.y - 3 }}><path d="M4 2.5v17l4.6-4.3 3 6.6 3-1.4-3-6.5h6.4z" fill="#18191b" stroke="#fff" strokeWidth="1.6" /></svg>
      </>}
      <div className="fade" style={{ opacity: fade }} />
      {!v.silent && opening > 0 && st.t < OPEN + 0.5 && <div className="open" style={{ opacity: opening }}><span>{v.kicker}</span><b>{v.title}</b></div>}
    </div>
  );
}

// --- the workshop, in a frame ----------------------------------------------------------
const frame = () => document.getElementById("app") as HTMLIFrameElement;
/** The first element that matches: a CSS selector, or "text=…" for the smallest one with exactly those words (or that starts with them). */
function find(sel: string): Element | null {
  const doc = frame().contentDocument; if (!doc) return null;
  const m = /^text=(.*)$/.exec(sel); if (!m) return doc.querySelector(sel);
  const all = [...doc.querySelectorAll("button, a, label, summary, h1, h2, h3, span, b, td, dd, div, p, li")].filter(e => (e as HTMLElement).offsetParent !== null), text = (e: Element) => (e.textContent ?? "").replace(/\u00a0/g, " ").trim();
  return all.filter(e => text(e) === m[1]).pop() ?? all.filter(e => text(e).startsWith(m[1])).sort((a, b) => text(a).length - text(b).length)[0] ?? null;
}
/** Where an element is on the picture. "at=0.6,0.4 .editstage" is a point in it, as parts of its width and height. */
function rectOf(sel: string) { const at = /^at=([\d.]+),([\d.]+) (.*)$/.exec(sel), q = find(at ? at[3] : sel)?.getBoundingClientRect(), r = at && q ? new DOMRect(q.x + +at[1] * q.width, q.y + +at[2] * q.height, 0, 0) : q; return r ? { x: st.zoom.x + r.x * st.zoom.s, y: st.zoom.y + r.y * st.zoom.s, w: r.width * st.zoom.s, h: r.height * st.zoom.s } : null; }
function zoomTo(sel: string | null) {
  const base = W / APP.w; if (!sel) return { s: base, x: 0, y: 0 };
  const r = find(sel)?.getBoundingClientRect(); if (!r) throw new Error(`nothing to zoom to: ${sel}`);
  const s = Math.min(2.1, Math.max(base, Math.min((W * 0.86) / r.width, (H * 0.76) / r.height)));
  return { s, x: Math.min(0, Math.max(W - APP.w * s, W / 2 - (r.x + r.width / 2) * s)), y: Math.min(0, Math.max(H - APP.h * s, H * 0.46 - (r.y + r.height / 2) * s)) };
}
function moveApp() {
  if (st.mode !== "app") return;
  const z = smooth((st.t - st.zoomAt) / 0.9), to = zoomTo(st.zoomSel);
  st.zoom = { s: lerp(st.zoomFrom.s, to.s, z), x: lerp(st.zoomFrom.x, to.x, z), y: lerp(st.zoomFrom.y, to.y, z) };
  const before = { ...st.ptr };
  if (st.dragging) {
    const k = (st.t - st.dragging.at) / st.dragging.over; st.ptr = { x: lerp(st.dragging.from.x, st.dragging.to.x, smooth(k)), y: lerp(st.dragging.from.y, st.dragging.to.y, smooth(k)) };
    if (k >= 1) { input.push(["move", st.ptr.x, st.ptr.y], ["up"]); st.dragging = null; st.ptrTo = null; }
  } else if (st.ptrTo) {
    const r = rectOf(st.ptrTo.sel); if (!r) throw new Error(`no element ${st.ptrTo.sel}`);
    const then = st.ptrTo.then, range = (typeof then === "object" ? find(st.ptrTo.sel) : null) as HTMLInputElement, along = typeof then === "object" ? (+range.value - +range.min) / (+range.max - +range.min) : 0.5;
    const thumb = (f: number) => r.x + (8 + f * (r.w / st.zoom.s - 16)) * st.zoom.s;
    const goal = typeof then === "object" ? { x: thumb(along), y: r.y + r.h / 2 } : then || !r.w || r.h > 150 ? { x: r.x + Math.min(r.w / 2, r.h * 2.2 + 30), y: r.y + r.h / 2 }
      // beside or below what it points at, not on it
      : r.x + r.w + 40 < W ? { x: r.x + r.w + 16, y: r.y + r.h * 0.7 } : { x: r.x + Math.min(r.w / 2, 300), y: Math.min(H - 60, r.y + r.h + 14) };
    const k = (st.t - st.ptrAt) / 0.7; st.ptr = { x: lerp(st.ptrFrom.x, goal.x, smooth(k)), y: lerp(st.ptrFrom.y, goal.y, smooth(k)) };
    if (k >= 1) {
      if (then === "click") { input.push(["move", st.ptr.x, st.ptr.y], ["down"], ["up"]); st.down = st.t; st.ptrTo = null; }
      else if (!then) st.ptrTo = null;
      else { input.push(["move", st.ptr.x, st.ptr.y], ["down"]); st.down = st.t; st.dragging = { from: { ...st.ptr }, to: { x: thumb(then.to), y: goal.y }, at: st.t, over: then.over }; }
    }
  }
  if (before.x !== st.ptr.x || before.y !== st.ptr.y) input.push(["move", st.ptr.x, st.ptr.y]);
  if (st.typing) { input.push(["type", st.typing[0]]); st.typing = st.typing.slice(1); }
}

// --- the script ----------------------------------------------------------------------------
const wait = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
const clocks = () => [window as Clocked, frame()?.contentWindow as Clocked | null].filter((w): w is Clocked => !!w);
async function step(ms: number) {
  if (!(window as Clocked).__clock) { await new Promise(requestAnimationFrame); return; }
  for (const w of clocks()) await w.__clock?.step(ms);
}
/** Python starts in real time, however busy the computer is. The film's own time stands still until it has. */
async function started() {
  const real = (window as unknown as { __real?: typeof setTimeout }).__real; if (!real) return;
  for (let i = 0; i < 4000; i++) {
    if (!st.starting && !(st.mode === "app" && frame().contentDocument?.querySelector("header")?.textContent?.includes("Starting Python"))) return;
    await step(1000 / FPS); await new Promise(r => real(r, 4));
  }
  throw new Error("Python never started");
}
async function settle() {
  let calm = 0;
  for (let i = 0; i < 2500 && calm < 14; i++) {
    await step(1000 / FPS);
    if ((window as Clocked).__clock) await new Promise(r => { const f = (window as unknown as { __real: typeof setTimeout }).__real; f(r, 8); });
    const busy = clocks().some(w => (w.__pending ?? 0) > 0) || (st.mode === "3d" && st.set && (!st.set.ready || !st.set.ball)) || (st.mode === "app" && !frame().contentDocument?.querySelector("#root > *"));
    // the editor's help would cover the line that is pointed at
    const doc = frame().contentDocument; if (st.mode === "app" && doc?.head && !doc.getElementById("film")) { const c = doc.createElement("style"); c.id = "film"; c.textContent = ".monaco-hover, .monaco-editor .parameter-hints-widget { display: none !important; }"; doc.head.append(c); }
    calm = busy ? 0 : calm + 1;
    if (calm === 6 && st.set) st.set.ball = null; // measured again once every part is there
    draw();
  }
  if (calm < 14) throw new Error("the picture never settled");
  st.unsettled = false;
}

function act(a: Act) {
  if (a.go !== undefined) { st.ptrTo = null; st.spot = null; const w = frame().contentWindow!; if (w.location.pathname === "/app/") w.location.hash = a.go; else frame().src = `/app/${a.go}`; st.unsettled = true; }
  if (a.step !== undefined && st.set) { const ball = st.set.ball; st.handle?.stop(); st.turns.clear(); st.set = place(st.set.key.split("/")[0], a.step); if (a.keep) st.set.keep = ball; st.unsettled = true; }
  if (a.reset && st.set) { st.turns.clear(); st.handle?.stop(); if (st.set.model) st.set.world.resetToBuilt(); else st.set.world.resetToStart(); st.set.trace++; }
  if (a.rate !== undefined) st.rate = a.rate;
  if (a.lines !== undefined) st.lines = a.lines;
  if (a.under) st.under = true;
  if (a.ink) st.ink = a.ink;
  if (a.turn && st.set) { const port = a.turn.port ?? "A", now = st.turns.get(port); st.turns.set(port, { from: now ? at(now) : st.set.world.hub.angles()[port as "A"] ?? 0, to: a.turn.to, start: st.t, over: a.turn.over ?? 2, steady: a.turn.steady }); }
  if (a.program !== undefined && st.set) {
    st.turns.clear();
    const set = st.set, code = typeof a.program === "string" ? a.program : (set.mech?.programs ?? set.project.programs)[a.program].code;
    st.running = st.starting = true; void Promise.resolve(set.arrives).then(() => runProgram(code, set.world.hub, line => set.world.hub.print(line))).then(h => { st.handle = h; st.starting = false; return h.done; }).then(() => { st.running = false; st.ended = st.t; }).catch(e => { st.starting = false; console.error("program", String(e)); });
  }
  if (st.set) hands(st.set.world, a);
  if (a.unlabel) st.labels = [];
  if (a.label) st.labels = [...st.labels, ...[a.label].flat().map(l => ({ ...l, since: st.t }))];
  if (a.focus !== undefined) st.focus = a.focus;
  if (a.big !== undefined) st.big = a.big;
  if (a.tryit !== undefined) { st.tryit = a.tryit; st.big = null; }
  if (a.readouts !== undefined) st.readouts = a.readouts;
  if (a.graph) st.graph = a.graph;
  if (a.code !== undefined) { st.code = a.code; st.mark = []; }
  if (a.mark) st.mark = a.mark;
  if (a.reveal !== undefined) st.reveal = a.reveal;
  if (a.look) { const k = smooth((st.t - st.lookAt) / st.lookOver); st.from = k >= 1 ? st.to : { ...st.to, zoom: lerp(st.from.zoom, st.to.zoom, k), az: lerp(st.from.az, st.to.az, k), el: lerp(st.from.el, st.to.el, k) }; st.to = { tag: a.look.tag, hole: a.look.hole, still: a.look.still, zoom: a.look.zoom ?? 1.12, az: a.look.az ?? 0, el: a.look.el ?? 0 }; st.lookAt = st.t; st.lookOver = a.look.over || (a.look.over === 0 ? 1e-6 : 1.6); if (a.look.over === 0) st.from = st.to; }
  if (a.zoom !== undefined) { st.zoomFrom = { ...st.zoom }; st.zoomSel = a.zoom; st.zoomAt = st.t; }
  if (a.see !== undefined && !find(a.see)) throw new Error(`the page doesn't show ${a.see}`);
  const aim = a.click ?? a.point ?? a.drag?.sel;
  if (aim !== undefined && !aim.startsWith("at=")) find(aim)?.scrollIntoView({ block: "nearest", behavior: "instant" });
  if (aim !== undefined) { st.ptrFrom = { ...st.ptr }; st.ptrAt = st.t; st.ptrTo = { sel: aim, then: a.click ? "click" : a.drag ? { to: a.drag.to, over: a.drag.over ?? 2 } : undefined }; st.spot = a.point?.startsWith("at=") ? null : a.point ?? null; }
  if (a.type) st.typing += a.type;
  if (a.key) input.push(["key", a.key]);
  if (a.wheel) {
    const el = find(a.wheel.sel), by = a.wheel.by;
    // over a 3D view the wheel moves the camera: down is away
    if (el?.tagName === "CANVAS") { const r = el.getBoundingClientRect(), W = (el.ownerDocument.defaultView as Window & typeof globalThis).WheelEvent; for (let k = 0; k < Math.abs(by) / 100; k++) el.dispatchEvent(new W("wheel", { deltaY: 100 * Math.sign(by), clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, bubbles: true, cancelable: true })); }
    else el?.scrollBy({ top: by, behavior: "instant" });
  }
}

const files = import.meta.glob<{ default: Video }>("./videos/*.tsx"), id = new URLSearchParams(location.search).get("v") ?? "", file = files[`./videos/${id}.tsx`];
if (!file && !CLIPS[id]) throw new Error(`No video "${id}". There are: ${[...Object.keys(files).map(f => f.slice(9, -4)), ...Object.keys(CLIPS)].join(" ")}`);
const video = CLIPS[id] ?? (await file()).default;
const reactRoot = createRoot(document.getElementById("root")!);
const draw = () => flushSync(() => reactRoot.render(<Picture v={video} />));

/** Before there is a voice: how long the words will take, roughly. */
export function guess(v: Video): Timing {
  if (v.silent) return { scenes: v.scenes.map(() => ({ start: 0, end: 0, sentences: [] })), seconds: 0 };
  let t = LEAD; const scenes = v.scenes.map(s => { const start = t; const sentences = s.say.split(/(?<=[.?!:])\s+/).map(text => { const from = t; t += text.length / 15.5; const o = { start: from, end: t, text }; t += 0.35; return o; }); t += 0.25; return { start, end: t, sentences }; });
  return { scenes, seconds: t };
}
function plan(v: Video, timing: Timing) {
  const list: { t: number; run: () => void }[] = []; let extra = 0;
  const starts = timing.scenes.map((s, i) => { const at = s.start + extra; extra += v.scenes[i].hold ?? 0; return at; });
  v.scenes.forEach((s, i) => {
    const words = timing.scenes[i], shift = starts[i] - words.start;
    const opens = i ? starts[i] - 0.15 : 0;
    list.push({ t: opens, run: () => {
      st.scene = i; st.since = st.t; st.labels = []; st.big = null; st.tryit = null; st.spot = null; st.mark = [];
      if (s.show && s.show !== "card" && s.show !== "app" && st.set?.key.split("/")[0] !== s.show) { st.set = place(s.show); st.turns.clear(); st.focus = null; st.code = null; st.from = st.to = { zoom: 1.12, az: 0, el: 0 }; st.unsettled = true; }
      if (s.show) { const mode = s.show === "card" || s.show === "app" ? s.show : "3d"; if (mode !== st.mode) { st.mode = mode; if (mode !== "3d") { st.code = null; st.readouts = false; } st.unsettled = true; } }
      if (s.card) { st.card = s.card; st.reveal = 1; }
      if (s.show && i) st.fadeAt = st.t;
    } });
    for (const a of s.acts ?? []) {
      let at = a.wait ? starts[i] : opens;
      if (a.on) {
        const k = words.sentences.findIndex(x => x.text.includes(a.on!)); if (k < 0) throw new Error(`${v.id}, scene ${i + 1}: no words "${a.on}"`);
        const x = words.sentences[k]; at = shift + x.start + (x.text.indexOf(a.on) / x.text.length) * (x.end - x.start);
      }
      list.push({ t: Math.max(opens, at + (a.wait ?? 0)), run: () => act(a) });
    }
  });
  list.sort((a, b) => a.t - b.t);
  return { list, seconds: timing.seconds + extra + (v.silent ? 0 : 0.6), starts, extra };
}

let script: ReturnType<typeof plan>, next = 0;
const film = {
  video: { silent: !!video.silent, poster: video.poster ?? 1.6, id: video.id, title: video.title, kicker: video.kicker, scenes: video.scenes.map(s => ({ say: s.say, hold: s.hold ?? 0 })) },
  /** Everything ready, on the first picture. Returns how long the video is, and when each scene starts. */
  async load(timing?: Timing) {
    script = plan(video, timing ?? guess(video));
    draw();
    if (video.scenes.some(s => s.acts?.some(a => a.program !== undefined))) await loadPython();
    await document.fonts.ready;
    // a model is measured when it appears, for what touches the floor or lifts a pallet, so every shape has to be there
    await preloadRealParts();
    await film.tick(0);
    return { seconds: script.seconds, starts: script.starts };
  },
  /** One frame further. Returns what the mouse and the keyboard should do now. */
  async tick(dt: number) {
    st.t += dt; input = [];
    // a click or a drag is finished before anything else happens: a voice can be faster than the script expected
    while (next < script.list.length && script.list[next].t <= st.t + 1e-6 && !(st.mode === "app" && (st.dragging || st.ptrTo?.then))) script.list[next++].run();
    draw();
    if (st.unsettled) await settle();
    await started();
    moveApp();
    await step(1000 / FPS); await wait();
    draw(); checkLabels();
    return input;
  },
  state: st,
};
(window as unknown as { __film: typeof film }).__film = film;
if (!(window as Clocked).__clock) void (async () => { await film.load(); let last = performance.now(); for (;;) { const now = performance.now(); await film.tick((now - last) / 1000); last = now; } })();
