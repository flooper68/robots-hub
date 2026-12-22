import * as THREE from "three";
import { placementMatrix } from "../src/kinematics/assemble";
import { mechanismToPlan, motorOnFrame } from "../src/library/copy";
import { CATS, type Cat } from "../src/library/mech/kit";
import { MECHANISMS } from "../src/library/mechanisms";
import { partInfo, partSize } from "../src/library/parts";
import { SPECS } from "../src/parts/specs";
import { checkPlan } from "../src/plans/checks";
import { newLibrary, PlanFileError, readLibrary, readPlan, writeLibrary, type LibraryInfo } from "../src/plans/file";
import { LONG_LINK, openLink, pack } from "../src/plans/link";
import { hasColour, nameOf, needsPort, PALETTE_PARTS, PORTS, readPart, sizesOf } from "../src/plans/parts";
import { emptyMechanism, emptyPlan, emptyStep, planToProject, projectToPlan, raise, boxOf, type Plan, type PlanPart } from "../src/plans/plan";
import { connsOf, fitAt, mayTouch, nearestSpot, onTable, overlap, quatOf, solid, spotsFor, worldConns, joinsWith, overlapOf, type Spot } from "../src/plans/snap";
import { PROJECTS } from "../src/projects";
import type { PartRef, Placement, V3 } from "../src/projects/types";
import { World } from "../src/sim/World";
import guide from "./guide.md" with { type: "text" };

/**
 * What an agent can do: the editor's own snapping and checks, without the screen.
 * The same tools work on a file (local.ts), on a library the site keeps (hosted.ts)
 * and on your own things in the open page (src/webmcp.ts). Each is a shelf.
 */
class Say extends Error {}
export const no = (m: string): never => { throw new Say(m); };
export const messageOf = (e: unknown) => (e instanceof Say || e instanceof PlanFileError ? e.message : `Something went wrong: ${(e as Error)?.message ?? e}`);

export type Obj = Record<string, unknown>;
export interface Lib { info: LibraryInfo; plans: Plan[] }
export interface Shelf {
  kind: "local" | "hosted" | "page";
  /** The argument that says which library, where there can be more than one. */
  key?: { name: string; about: string };
  /** The library, or an error that says how to get one. */
  open(ref: unknown): Lib;
  save(ref: unknown, l: Lib, change: { changed?: Plan; removed?: Plan }): void;
  /** The shelf's own tools: starting a library, and handing it over. */
  own(k: { key: Obj; need: string[]; ref(a: Obj): unknown }): Tool[];
}

/** Also reads a library that has nothing in it yet, which the app itself has no use for. */
export function parse(text: string): Lib {
  const o = JSON.parse(text) as { format?: string; plans?: unknown[]; library?: { id?: string; name?: string; by?: string; about?: string } };
  if (o?.format === "robots-hub-plans" && Array.isArray(o.plans) && !o.plans.length) return { info: { ...newLibrary(o.library?.name || "Untitled library", o.library?.by, o.library?.about), ...(o.library?.id && { id: o.library.id }) }, plans: [] };
  const { info, plans } = readLibrary(text);
  return { info: { ...info, id: info.id || newLibrary("").id }, plans };
}

function itemOf(l: Lib, which: unknown): Plan {
  const p = l.plans.find(p => p.id === which || p.name.toLowerCase() === String(which).toLowerCase()) ?? l.plans[Number(which) - 1];
  return p ?? no(`There is no “${which}” here. There is: ${l.plans.map((p, i) => `${i + 1}. ${p.name}`).join(", ") || "nothing yet"}.`);
}

// --- describing things --------------------------------------------------------------------
const r = (x: number) => Math.round(x * 1000) / 1000 + 0;
const vec = (a: { x: number; y: number; z: number }): V3 => [r(a.x), r(a.y), r(a.z)];
const V = (a: V3) => new THREE.Vector3(...a);
function v3(x: unknown, what: string): V3 {
  return Array.isArray(x) && x.length === 3 && x.every(n => typeof n === "number" && Number.isFinite(n)) ? [x[0], x[1], x[2]] : no(`${what} should be three numbers, like [0, 4, 0].`);
}
const holes = (p: PlanPart) => connsOf(p, placementMatrix(p as Placement)).map((c, i) => ({ n: i, kind: c.kind, at: vec(c.P), along: vec(c.A), ...(c.len !== 1 && { length: r(c.len) }) }));
const partLine = (p: PlanPart, i: number) => ({ index: i, name: nameOf(p), part: p.part, ...(p.args && { args: p.args }), pos: p.pos, ...(p.rot && { rot: p.rot }), step: p.step + 1, ...(p.trace && { trace: p.trace }) });
export const summary = (p: Plan, i: number) => ({ item: i + 1, name: p.name, kind: p.mech ? "mechanism" : "robot", ...(p.mech && { category: p.mech.cat }), parts: p.parts.length, steps: p.steps.length, about: p.blurb });

/** The ports a program names that have nothing on them. */
function deadPorts(plan: Plan): string[] {
  const on = new Set(plan.parts.map(p => p.args?.port));
  const codes = plan.mech ? plan.mech.programs.map(p => [p.title, p.code]) : plan.code ? [["The program", plan.code]] : [];
  return codes.flatMap(([title, code]) => [...new Set([...code.matchAll(/\bport\.([A-F])\b/g)].map(m => m[1]))].filter(p => !on.has(p)).map(p => `${title} uses port ${p}, and nothing is plugged in there.`));
}
export function check(plan: Plan) {
  if (!plan.parts.length) return { ok: false, problems: [{ text: "It has no parts yet.", parts: [] as number[] }], notes: [] as string[] };
  const found = checkPlan(plan), motors = plan.parts.flatMap(p => (p.part.startsWith("motor") && p.args?.port ? [String(p.args.port)] : [])), hand = plan.mech?.hand?.port;
  const codes = plan.mech ? plan.mech.programs.map(p => [p.title, p.code]) : [["The program", plan.code ?? ""]];
  const dead = [...deadPorts(plan), ...codes.flatMap(([title, code]) => { const w = unclosed(code); return w ? [`${title}: ${w}.`] : []; }), ...(hand && !motors.includes(hand) ? [`The slider (hand) turns port ${hand}, and there is no motor there.`] : [])];
  const problems = [...found.filter(f => f.level === "problem").map(f => ({ text: f.text, parts: f.parts })), ...dead.map(text => ({ text, parts: [] as number[] }))];
  const empty = plan.steps.flatMap((_, i) => (plan.parts.some(p => p.step === i) ? [] : [i + 1]));
  const notes = [...found.filter(f => f.level === "note").map(f => f.text), ...(empty.length ? [`No parts in step ${empty.join(", ")}.`] : []),
    ...(!plan.blurb ? ["It has no one-line description (blurb)."] : []), ...(plan.mech && !plan.mech.how.length ? ["It doesn't say how it works (how)."] : [])];
  return { ok: !problems.length, problems, notes };
}

// --- moving it ----------------------------------------------------------------------------
const SWEEP = 10, FAR = 3600;
/** What a part is joined to, and by how many of its own holes, pins and axles. */
function jointsOf(parts: PlanPart[], i: number) {
  const all = worldConns(parts), others = all.filter(c => c.part !== i), to = new Set<number>();
  const joins = all.filter(c => c.part === i).filter(c => others.filter(o => joinsWith(c.kind, o.kind) && overlapOf(c, o) >= 0.2).map(o => to.add(o.part)).length).length;
  return { joins, joinedTo: [...to].sort((a, b) => a - b).map(n => `${n} ${nameOf(parts[n])}`) };
}
/** How much one call may turn where others wait for it: steps on the way, times parts squared. About ten seconds. */
const MAX_WORK = 2_200_000;
function motion(plan: Plan, a: Obj, max = Infinity) {
  const project = planToProject(plan), last = project.steps.length - 2, world = new World(project, last), blocked = new World(project, last, { solid: true });
  const ports = project.controls.map(c => c.port), port = String(a.port ?? plan.mech?.hand?.port ?? ports[0] ?? "");
  if (!ports.includes(port)) return no(ports.length ? `There is no motor on port ${port || "?"}. Motors are on ${ports.join(", ")}.` : "There is no motor with a port to turn.");
  // left out: the range of its own slider
  const hand = plan.mech?.hand?.port === port ? plan.mech.hand : { min: 0, max: 360 }, lo = Math.max(hand.min, -FAR), hi = Math.min(hand.max, FAR);
  const angles = (Array.isArray(a.angles) ? (a.angles as number[]).slice(0, 72) : Array.from({ length: 9 }, (_, i) => Math.round(lo + ((hi - lo) * i) / 8))).sort((x, y) => x - y);
  if (angles.some(x => Math.abs(x) > FAR)) no(`Angles go up to ${FAR}°.`);
  const way = Math.max(0, ...angles) - Math.min(0, ...angles), far = Math.floor(max / plan.parts.length ** 2) * SWEEP;
  if (way > far) no(far < SWEEP ? "This has too many parts to turn here. Copy the parts that move into one of its own, and turn that." : `This has ${plan.parts.length} parts, so one call can turn it ${far}° at most. Ask for angles closer to 0.`);
  const points = ((a.points ?? []) as Obj[]).map(o => (plan.parts[Number(o.part)] ? { part: Number(o.part), hole: v3(o.at ?? [0, 0, 0], "A point's `at`") } : no(`There is no part ${o.part}.`)));
  const bodyOf = (i: number) => world.mech.bodyOf.get(`${i}:main`) ?? world.mech.bodyOf.get(`${i}:housing`) ?? world.mech.root;
  const at = project.placements.map(p => placementMatrix(p));
  const now = () => { const R = world.bodyMatrix(world.mech.root).clone().invert(); return at.map((m, i) => R.clone().multiply(world.bodyMatrix(bodyOf(i))).multiply(m)); };
  const spin = (m: THREE.Matrix4) => new THREE.Quaternion().setFromRotationMatrix(m), place = (m: THREE.Matrix4) => new THREE.Vector3().setFromMatrixPosition(m);
  const name = (i: number) => `${i} ${nameOf(plan.parts[i])}`;
  // what is at each angle asked for, by angle
  const frames = new Map<number, object>(), movers = new Set<number>(), low = new Set<number>(), stops: number[] = [], hits = new Map<string, number[]>();
  // Everything on the way counts, not only the angles asked for: something can move and be back, or hit and be past.
  const go = (stopsAt: number[]) => {
    world.resetToBuilt(); blocked.resetToBuilt();
    const start = now(), turned = start.map(() => 0);
    let prev = start, was = 0, held = false;
    for (const goal of [0, ...stopsAt]) {
      const n = Math.max(1, Math.ceil(Math.abs(goal - was) / SWEEP)), from = was;
      for (let k = 1; k <= n; k++) {
        const angle = from + ((goal - from) * k) / n;
        world.turnTo(port, angle);
        if (!held && !blocked.turnTo(port, angle)) { held = true; stops.push(Math.round(angle)); }
        const ms = now();
        ms.forEach((m, i) => {
          const d = spin(m).multiply(spin(prev[i]).invert()); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
          const main = [d.x, d.y, d.z].reduce((x, y) => (Math.abs(y) > Math.abs(x) + 1e-9 ? y : x));
          turned[i] += Math.sign(main) * 2 * Math.acos(Math.min(1, d.w)) * 180 / Math.PI;
          if (place(m).distanceTo(place(start[i])) > 0.01 || spin(m).angleTo(spin(start[i])) > 0.01) { movers.add(i); if (boxOf(plan.parts[i], m).min.y < -0.1) low.add(i); }
        });
        const solids = plan.parts.map((p, i) => solid(p, ms[i]));
        for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) {
          const A = solids[i], B = solids[j];
          if (!A || !B || bodyOf(i) === bodyOf(j) || mayTouch(plan.parts[i], plan.parts[j]) || !overlap(A, B)) continue;
          const key = `${name(i)} and ${name(j)}`; hits.set(key, [...(hits.get(key) ?? []), Math.round(angle)]);
        }
        prev = ms; was = angle;
      }
      if (angles.includes(goal)) frames.set(goal, {
        motor: goal, ...(points.length && { points: points.map(p => vec(V(p.hole).applyMatrix4(prev[p.part]))) }),
        parts: prev.flatMap((m, i) => (points.length && !points.some(p => p.part === i) ? [] : place(m).distanceTo(place(start[i])) > 0.01 || Math.abs(turned[i]) > 0.5 ? [{ part: i, pos: vec(place(m)), turned: Math.round(turned[i]) }] : [])),
      });
    }
  };
  go(angles.filter(x => x > 0));
  if (angles[0] < 0) go(angles.filter(x => x < 0).reverse());
  const span = (when: number[]) => { const w = [...new Set(when)].sort((x, y) => x - y); return w.length > 6 ? `${w.length} places between ${w[0]}° and ${w[w.length - 1]}°` : w.map(x => `${x}°`).join(", "); };
  return {
    port, looked: `every ${SWEEP}° from ${Math.min(0, angles[0])}° to ${Math.max(0, angles[angles.length - 1])}°`,
    moves: [...movers].sort((x, y) => x - y).map(name), stays: plan.parts.flatMap((_, i) => (movers.has(i) ? [] : [name(i)])),
    runsInto: [...hits].map(([pair, when]) => `${pair} are in the same place at ${span(when)}`),
    ...(low.size && { belowFloor: [...low].map(name) }), ...(stops.length && { stops: `In the app something is in the way at ${stops.join("° and ")}°, and the motor doesn't get further.` }),
    angles: angles.map(x => frames.get(x)),
    note: `${plan.mech?.dynamic ? "Gravity and contact aren't part of this: it shows only what pins, axles, gears and belts do. " : ""}“turned” adds up from the start, in degrees. Seen from the front, + is anticlockwise.`,
  };
}

/** The mistakes in a program that can be found without running it: a bracket or a quote that isn't closed. */
export function unclosed(code: string): string | null {
  const open: { c: string; line: number }[] = [], pair: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  let line = 1;
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (c === "\n") line++;
    else if (c === "#") { while (i + 1 < code.length && code[i + 1] !== "\n") i++; }
    else if (c === '"' || c === "'") {
      const q = code.startsWith(c.repeat(3), i) ? c.repeat(3) : c, from = line;
      for (i += q.length; !code.startsWith(q, i); i++) {
        if (i >= code.length || (code[i] === "\n" && q.length === 1)) return `the quote in line ${from} isn't closed`;
        if (code[i] === "\\") i++;
        if (code[i] === "\n") line++;
      }
      i += q.length - 1;
    } else if ("([{".includes(c)) open.push({ c, line });
    else if (pair[c] && open.pop()?.c !== pair[c]) return `there is a “${c}” in line ${line} that closes nothing`;
  }
  return open.length ? `the “${open[open.length - 1].c}” in line ${open[open.length - 1].line} isn't closed` : null;
}

/** Arguments that don't exist or have the wrong shape are said, not skipped: a typo would go unnoticed. */
interface Shape { type?: string; properties?: Record<string, Shape>; required?: string[]; items?: Shape; enum?: readonly string[]; minItems?: number }
function wrong(x: unknown, s: Shape, at: string): string | null {
  const is = Array.isArray(x) ? "array" : x === null ? "null" : typeof x;
  if (s.type && is !== s.type) return `${at} should be ${s.type === "array" ? "a list" : s.type === "object" ? "an object" : s.type === "boolean" ? "true or false" : `a ${s.type}`}`;
  if (is === "number" && !Number.isFinite(x)) return `${at} should be a number`;
  if (s.enum && !s.enum.includes(x as string)) return `${at} can be ${s.enum.join(", ")}`;
  if (is === "array") {
    if (s.minItems && (x as unknown[]).length !== s.minItems) return `${at} should be three numbers, like [0, 4, 0]`;
    for (const [i, y] of (x as unknown[]).entries()) { const w = s.items && wrong(y, s.items, `${at}[${i}]`); if (w) return w; }
  }
  if (is === "object" && s.properties) {
    const o = x as Obj, name = (k: string) => (at === "" ? k : `${at}.${k}`);
    for (const k of s.required ?? []) if (o[k] === undefined) return `${name(k)} is missing`;
    for (const [k, y] of Object.entries(o)) { const p = s.properties[k]; if (!p) return `there is no “${name(k)}”. It takes ${Object.keys(s.properties).join(", ")}`; const w = wrong(y, p, name(k)); if (w) return w; }
  }
  return null;
}

// --- the tools ------------------------------------------------------------------------------
export const S = (description: string) => ({ type: "string", description });
const N = (description: string) => ({ type: "number", description });
const XYZ = (description: string) => ({ type: "array", items: { type: "number" }, minItems: 3, maxItems: 3, description });
const ITEM = { description: "Its name, or its number in the list, from 1" };
const DETAILS = {
  blurb: S("What it does, in one sentence"), category: { type: "string", enum: CATS, description: "Mechanisms only" }, how: { type: "array", items: { type: "string" }, description: "Mechanisms: how it works, up to 6 short points" },
  formula: S("Mechanisms: for example ratio = 36 ÷ 12 = 3"), tryThis: S("Mechanisms: something to try"), gravity: { type: "boolean", description: "Mechanisms: parts also fall and push what they touch" },
  hand: { type: "object", description: "Mechanisms: the motor the slider turns, and how far in degrees", properties: { port: S("A–F"), min: N("degrees"), max: N("degrees") } },
  programs: { type: "array", description: "Mechanisms: all of its programs, replacing the ones it has", items: { type: "object", properties: { title: S("Title"), desc: S("What it does"), code: S("Python for the hub") }, required: ["title", "code"] } },
  code: S("Robots: its program, Python for the hub"),
  steps: { type: "array", description: "All build steps in order, replacing the ones it has. Parts keep their step number", items: { type: "object", properties: { title: S("Title"), goal: S("What this step makes"), do: { type: "array", items: { type: "string" }, description: "Instructions; left out, the step lists its parts" }, tip: S("A tip"), check: S("What to check before moving on") }, required: ["title"] } },
};
export interface Tool { name: string; description: string; inputSchema: { type: "object"; properties: Obj; required?: string[] }; /** It changes nothing. */ reads: boolean; /** It takes something away. */ removes?: boolean; run: (a: Obj) => unknown }
export const tool = (name: string, description: string, properties: Obj, required: string[], run: Tool["run"], what: "reads" | "writes" | "removes" = "writes"): Tool => ({ name, description, reads: what === "reads", ...(what === "removes" && { removes: true }), inputSchema: { type: "object", properties, ...(required.length && { required }) }, run: a => { const w = wrong(a, { type: "object", properties: properties as Record<string, Shape>, required }, ""); return w ? no(`${w[0].toUpperCase()}${w.slice(1)}.`) : run(a); } });

function details(plan: Plan, a: Obj): Plan {
  const m = plan.mech;
  for (const k of ["category", "how", "formula", "tryThis", "gravity", "hand", "programs"]) if (a[k] !== undefined && !m) no(`${k} is for mechanisms, and “${plan.name}” is a robot.`);
  if (a.code !== undefined && m) no("A mechanism has `programs`, not `code`.");
  const old = plan.steps;
  return {
    ...plan, ...(a.blurb !== undefined && { blurb: a.blurb as string }), ...(a.code !== undefined && { code: a.code as string }),
    ...(Array.isArray(a.steps) && { steps: (a.steps as Plan["steps"]).map((s, i) => ({ ...old[i] && { mechanism: old[i].mechanism }, ...s })) }),
    ...(m && { mech: {
      ...m, ...(a.category !== undefined && { cat: a.category as Cat }), ...(a.how !== undefined && { how: a.how as string[] }), ...(a.formula !== undefined && { formula: a.formula as string }), ...(a.tryThis !== undefined && { tryThis: a.tryThis as string }),
      ...(a.gravity !== undefined && { dynamic: a.gravity === true || undefined }), ...(a.hand !== undefined && { hand: a.hand as NonNullable<Plan["mech"]>["hand"] }),
      ...(Array.isArray(a.programs) && { programs: (a.programs as { title: string; desc?: string; code: string }[]).map((p, i) => ({ id: String(i + 1), title: p.title, desc: p.desc ?? "", code: p.code })) }),
    } }),
  };
}
/** Steps are numbered from 1 for people. A step that isn't there yet is added. */
function stepFor(plan: Plan, step: unknown): { steps: Plan["steps"]; step: number } {
  const n = step === undefined ? plan.steps.length : Number(step);
  if (!Number.isInteger(n) || n < 1 || n > plan.steps.length + 20) return no("Steps are numbered from 1.");
  return { steps: [...plan.steps, ...Array.from({ length: Math.max(0, n - plan.steps.length) }, (_, i) => emptyStep(plan.steps.length + i + 1))], step: n - 1 };
}
/** The turn, in the plane of the holes, that puts one hole of a part at a point and another one at a second point. */
function aimed(ref: PartRef, at: THREE.Vector3, to: THREE.Vector3, hold?: number): { q: THREE.Quaternion; conn: number } {
  const dx = to.x - at.x, dy = to.y - at.y, d = Math.hypot(dx, dy);
  const own = (SPECS[ref.part]?.(ref.args ?? {}).connectors ?? []).map((c, n) => ({ n, c })).filter(({ c }) => (c.kind === "hole" || c.kind === "axleHole") && Math.abs(c.axis[2]) > 0.9);
  const pairs = own.filter(o => hold === undefined || o.n === hold).flatMap(o => own.filter(x => x !== o).map(x => ({ conn: o.n, x: x.c.pos[0] - o.c.pos[0], y: x.c.pos[1] - o.c.pos[1] }))).map(p => ({ ...p, d: Math.hypot(p.x, p.y) }));
  const fit = pairs.find(p => Math.abs(p.d - d) < 0.06);
  if (!fit) return no(`Those two places are ${r(d)} apart, seen from the front, and no two holes of “${nameOf(ref)}” are. Its holes are ${[...new Set(pairs.map(p => r(p.d)))].sort((x, y) => x - y).join(", ") || "not in line with them"} apart.`);
  return { q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(dy, dx) - Math.atan2(fit.y, fit.x)), conn: fit.conn };
}
function refOf(a: Obj, plan?: Plan): PartRef {
  const ref = readPart(a.part, a.args);
  if (typeof ref === "string") return no(`${ref[0].toUpperCase()}${ref.slice(1)}. The parts tool lists what there is.`);
  if (plan && needsPort(ref.part) && !ref.args?.port) {
    const free = PORTS.find(p => !plan.parts.some(q => q.args?.port === p));
    if (free) return { ...ref, args: { ...ref.args, port: free } };
  }
  return ref;
}
const spotLine = (s: Spot, parts: PlanPart[]) => ({ at: vec(s.at), kind: s.conn.kind, on: `${s.conn.part} ${nameOf(parts[s.conn.part])}`, ...(s.out ? { side: vec(s.out) } : { along: vec(s.conn.A) }) });

export function toolsFor(shelf: Shelf): Tool[] {
  const { key: by } = shelf, need = by ? [by.name] : [], key: Obj = by ? { [by.name]: S(by.about) } : {};
  const ref = (a: Obj) => (by ? a[by.name] : undefined), load = (a: Obj) => shelf.open(ref(a));
  /** Checks a changed plan the way the app will when it reads it, then saves it. */
  const put = (a: Obj, l: Lib, plan: Plan): Plan => {
    const next = { ...readPlan(JSON.parse(JSON.stringify({ ...plan, updated: Date.now() }))), id: plan.id };
    const i = l.plans.findIndex(p => p.id === plan.id);
    if (i < 0) l.plans.push(next); else l.plans[i] = next;
    shelf.save(ref(a), l, { changed: next });
    return next;
  };
  return [
  tool("guide", "Read this first: how libraries, positions, parts and programs work, with a worked example.", {}, [], () => guideFor(shelf.kind), "reads"),
  tool("parts", "Every part that can be used. With a search, also its arguments, its size and where its holes, pins and axles are.", { search: S("Only parts whose name or category has this in it, for example gear") }, [], a => {
    const q = String(a.search ?? "").toLowerCase(), seen = new Set<string>();
    return PALETTE_PARTS.filter(p => !q || `${nameOf(p)} ${p.part} ${partInfo(p).cat}`.toLowerCase().includes(q)).filter(p => !seen.has(p.part) && seen.add(p.part)).map(p => ({
      part: p.part, example: { ...(p.args && { args: p.args }) }, name: nameOf(p), category: partInfo(p).cat, about: partInfo(p).desc, ...(partSize(p) && { size: partSize(p) }), connects: partInfo(p).connects, ...(q && {
      ...(sizesOf(p).length && { sizes: sizesOf(p).map(([, s]) => s) }), ...(hasColour(p.part) && { colour: "args.color, like #F2C230" }), ...(needsPort(p.part) && { port: "args.port, A–F; a free one is chosen when left out" }),
      connectors: (SPECS[p.part]?.(p.args ?? {}).connectors ?? []).map((c, n) => ({ n, kind: c.kind, at: c.pos, along: c.axis, ...(c.len !== undefined && { length: r(c.len) }), ...(c.r !== undefined && { radius: r(c.r) }) })).slice(0, 40),
      }) }));
  }, "reads"),
  tool("examples", "The built-in mechanisms and robots: working models to copy or learn from. With an id, all of its parts and programs.", { id: S("For example gear or forklift") }, [], a => {
    if (a.id === undefined) return { mechanisms: MECHANISMS.map(m => ({ id: m.id, name: m.name, category: m.cat, about: m.oneLiner })), robots: PROJECTS.map(p => ({ id: p.id, name: p.name, about: p.blurb })) };
    const p = fromExample(String(a.id), "Example");
    return { ...summary(p, 0), steps: p.steps, parts: p.parts.map(partLine), ...(p.mech ? { how: p.mech.how, formula: p.mech.formula, programs: p.mech.programs } : { code: p.code }) };
  }, "reads"),
  ...shelf.own({ key, need, ref }),
  tool("show", "What there is, or everything about one item: its parts with positions and connectors, steps and programs.", { ...key, item: ITEM, connectors: { type: "boolean", description: "Also list where every hole, pin and axle of each part is now" } }, [...need], a => {
    const l = load(a);
    if (a.item === undefined) return { ...l.info, items: l.plans.map(summary) };
    const p = itemOf(l, a.item);
    return { ...summary(p, l.plans.indexOf(p)), steps: p.steps, ...(p.mech ? { mechanism: p.mech } : { code: p.code }), parts: p.parts.map((q, i) => ({ ...partLine(q, i), ...(a.connectors === true && { connectors: holes(q) }) })) };
  }, "reads"),
  tool("add_item", "Add a mechanism or a robot: a copy of a built-in one, a motor on a frame, or empty.", { ...key, name: S("Its name"), kind: { type: "string", enum: ["mechanism", "robot"] }, from: S("The id of an example, “motor” for a large motor on a beam (mechanisms), or left out for nothing"), ...DETAILS }, [...need, "name", "kind"], a => {
    const l = load(a), name = String(a.name);
    if (l.plans.some(p => p.name.toLowerCase() === name.toLowerCase())) no(`There is already a “${name}”.`);
    const robot = a.kind === "robot", from = a.from === undefined ? "" : String(a.from);
    const base = from && from !== "motor" ? fromExample(from, name) : robot ? emptyPlan(name) : emptyMechanism(name, (a.category as Cat) ?? CATS[0], from === "motor" ? motorOnFrame() : []);
    if (robot !== !base.mech) no(`“${from}” is a ${base.mech ? "mechanism" : "robot"}.`);
    const p = put(a, l, details(base, a));
    return { ...summary(p, l.plans.indexOf(l.plans.find(q => q.id === p.id)!)), parts: p.parts.map(partLine), check: check(p) };
  }),
  tool("spots", "Where a part fits: every free hole, pin or axle end that takes it, nearest first.", { ...key, item: ITEM, part: S("The kind of part, as in the parts tool"), args: { type: "object" }, near: XYZ("Nearest to this point first"), on: N("Only on this part (its index)") }, [...need, "item", "part"], a => {
    const p = itemOf(load(a), a.item), at = a.near === undefined ? null : V(v3(a.near, "near"));
    let s = spotsFor(refOf(a, p), p.parts);
    if (a.on !== undefined) s = s.filter(x => x.conn.part === Number(a.on));
    if (at) s.sort((x, y) => x.at.distanceTo(at) - y.at.distanceTo(at));
    return { free: s.length, spots: s.slice(0, 40).map(x => spotLine(x, p.parts)) };
  }, "reads"),
  tool("place", "Put a part in. With `at` it snaps to the nearest free hole, pin or axle there, turned so that as much as possible joins. With `pos` it goes exactly there. With neither it is laid on the table.", {
    ...key, item: ITEM, part: S("The kind of part, as in the parts tool"), args: { type: "object", description: "Its size, colour or port" }, at: XYZ("Snap to the free spot nearest to this point"), side: XYZ("With at: the side of the hole the part should be on: [0, 0, 1] is the front, [0, 0, -1] the back"),
    to: XYZ("With at: turn the part so that another of its holes comes to this point. For links and slanting beams"),
    hold: N("With at: which of the part's own connectors goes there: its n in the parts tool, from 0"), slide: N("With at: how many holes further along, + is towards `side` (away from the hole), − is deeper in"), pos: XYZ("Exact position of the part's origin"), rot: XYZ("Rotation in radians. With at: how it is turned. Left out, the turn that joins most is chosen, which can be upside down"),
    step: N("The build step it belongs to, from 1. Left out: the last one"), trace: { type: "array", items: { type: "array", items: { type: "number" } }, description: "Points of the part, in its own holes, whose path is drawn as it moves" },
  }, [...need, "item", "part"], a => {
    const l = load(a), p = itemOf(l, a.item), ref = refOf(a, p), { steps, step } = stepFor(p, a.step);
    const rot = a.rot === undefined ? undefined : v3(a.rot, "rot");
    let part: PlanPart, spot: Spot | null = null;
    if (a.pos !== undefined) part = { ...ref, pos: v3(a.pos, "pos"), ...(rot && { rot }), step };
    else if (a.at !== undefined) {
      const at = V(v3(a.at, "at")), side = a.side === undefined ? null : V(v3(a.side, "side")).normalize();
      const aim = a.to === undefined ? null : aimed(ref, at, V(v3(a.to, "to")), a.hold as number | undefined);
      const conns = worldConns(p.parts), free = spotsFor(ref, p.parts, conns).filter(s => !side || !s.out || s.out.dot(side) > 0.7);
      spot = nearestSpot(free, at, side ? side.clone().negate() : new THREE.Vector3(0, 0, -1), 1.3);
      if (!spot) {
        const near = free.sort((x, y) => x.at.distanceTo(at) - y.at.distanceTo(at)).slice(0, 5).map(s => vec(s.at).join(", "));
        return no(near.length ? `There is no free place for “${nameOf(ref)}” near [${vec(at)}]. The nearest places are ${near.map(n => `[${n}]`).join(", ")}.` : `Nothing in “${p.name}” has a free place for “${nameOf(ref)}”. A beam needs a pin or axle to hang on, and a gear needs an axle.`);
      }
      const fit = fitAt(ref, spot, p.parts, conns, quatOf(rot), { ...(aim ?? { ...(rot && { q: quatOf(rot) }), ...(a.hold !== undefined && { conn: Number(a.hold) }) }), ...(a.slide !== undefined && { shift: Number(a.slide) }) }) ?? no("It doesn't fit there.");
      part = { ...ref, pos: fit.pos, ...(fit.rot.some(x => x) && { rot: fit.rot }), step };
    } else { const fit = onTable(ref, new THREE.Vector3(), quatOf(rot)); part = { ...ref, pos: fit.pos, ...(fit.rot.some(x => x) && { rot: fit.rot }), step }; }
    if (Array.isArray(a.trace)) part.trace = a.trace.map(t => v3(t, "A trace point"));
    const before = p.parts.length, all = raise([...p.parts, part]), up = all[0].pos[1] - (p.parts[0] ?? part).pos[1];
    const next = put(a, l, { ...p, steps, parts: all }), c = check(next);
    return { placed: partLine(next.parts[before], before), ...jointsOf(next.parts, before), connectors: holes(next.parts[before]),
      ...(spot && /^axle$|[pP]in/.test(ref.part) && { where: "pos is its middle. It goes one hole deep and sticks out on the side; slide moves it." }), ...(Math.abs(up) > 1e-6 && { note: `It reached below the table, so the whole model moved up by ${r(up)}. Positions you had are ${r(up)} higher now.` }), problems: c.problems.filter(x => x.parts.includes(before)).map(x => x.text) };
  }),
  tool("change", "Change an item: its details, steps or programs, or single parts by index. Removing parts moves the later ones up in the list.", {
    ...key, item: ITEM, rename: S("A new name"), ...DETAILS,
    set: { type: "array", description: "Changes to single parts", items: { type: "object", properties: { index: N("Which part"), args: { type: "object", description: "New size or colour, for example {\"n\": 11} for a longer beam. The rest stays" }, pos: XYZ("New position"), rot: XYZ("New rotation"), move: XYZ("Move by this much"), step: N("Build step, from 1"), trace: { type: "array", items: { type: "array", items: { type: "number" } } } }, required: ["index"] } },
    remove: { type: "array", items: { type: "number" }, description: "Indexes of parts to take out" },
  }, [...need, "item"], a => {
    const l = load(a), p = itemOf(l, a.item);
    let next = details(p, a);
    if (a.rename !== undefined) next = { ...next, name: String(a.rename) };
    const parts = [...next.parts];
    for (const s of (Array.isArray(a.set) ? a.set : []) as Obj[]) {
      const i = Number(s.index), q = parts[i] ?? no(`There is no part ${s.index}.`);
      const ref = s.args === undefined ? {} : refOf({ part: q.part, args: { ...q.args, ...(s.args as object) } });
      const at = stepFor(next, s.step ?? q.step + 1);
      next = { ...next, steps: at.steps };
      const by = s.move === undefined ? [0, 0, 0] : v3(s.move, "move"), pos = s.pos === undefined ? q.pos : v3(s.pos, "pos");
      parts[i] = { ...q, ...ref, pos: [pos[0] + by[0], pos[1] + by[1], pos[2] + by[2]], ...(s.rot !== undefined && { rot: v3(s.rot, "rot") }), step: at.step, ...(Array.isArray(s.trace) && { trace: s.trace.map(t => v3(t, "A trace point")) }) };
    }
    const out = new Set((Array.isArray(a.remove) ? a.remove : []).map(Number));
    for (const i of out) if (!parts[i]) no(`There is no part ${i}.`);
    const last = next.steps.length - 1, kept = parts.filter((_, i) => !out.has(i));
    if (kept.some(q => q.step > last)) no(`Some parts belong to a step after ${last + 1}. Give them another step first.`);
    const done = put(a, l, { ...next, parts: raise(kept) });
    return { ...summary(done, l.plans.findIndex(q => q.id === done.id)), ...(out.size ? { parts: done.parts.map(partLine) } : a.set ? { changed: (a.set as Obj[]).map(s => partLine(done.parts[Number(s.index)], Number(s.index))) } : {}), check: check(done) };
  }),
  tool("remove_item", "Take a mechanism or robot away.", { ...key, item: ITEM }, [...need, "item"], a => { const l = load(a), p = itemOf(l, a.item); l.plans = l.plans.filter(q => q !== p); shelf.save(ref(a), l, { removed: p }); return { removed: p.name, items: l.plans.map(summary) }; }, "removes"),
  tool("check", "What is wrong with everything there is: loose parts, parts in the same place, ports. An item is ready when it has no problems.", { ...key, item: ITEM }, [...need], a => {
    const l = load(a), list = a.item === undefined ? l.plans : [itemOf(l, a.item)];
    return { ready: list.length > 0 && list.every(p => check(p).ok), items: list.map(p => ({ name: p.name, ...check(p) })) };
  }, "reads"),
  tool("motion", "Turn a motor from 0 and see what moves and where it goes, and which parts run into each other on the way. Use it to make sure a mechanism does what it says.", { ...key, item: ITEM, port: S("The motor's port. Left out: the first"), angles: { type: "array", items: { type: "number" }, description: "Motor angles in degrees to report. Left out: nine across the slider's range (hand). Everything between them is looked at too" }, points: { type: "array", description: "Report where these points are, and only their parts: [{\"part\": 5, \"at\": [4, 0, 0]}]", items: { type: "object", properties: { part: N("Index of a part"), at: XYZ("A point of it, in its own holes") }, required: ["part"] } } }, [...need, "item"], a => motion(itemOf(load(a), a.item), a, shelf.kind === "local" ? undefined : MAX_WORK), "reads"),
  ];
}
function fromExample(id: string, name: string): Plan {
  const m = MECHANISMS.find(m => m.id === id), p = PROJECTS.find(p => p.id === id);
  return m ? mechanismToPlan(m, name) : p ? projectToPlan(p, name) : no(`There is no example “${id}”. The examples tool lists them.`);
}

/** A link that has these in it, whole. */
export async function packedLink(info: LibraryInfo, plans: Plan[], site?: string) {
  const full = plans.filter(p => p.parts.length), bad = full.filter(p => !check(p).ok).map(p => p.name);
  if (!full.length) no("There is nothing to open yet.");
  // without spaces and dates it is shorter
  const link = openLink({ packed: await pack(JSON.stringify(JSON.parse(writeLibrary(info, full.map(p => ({ ...p, created: 1, updated: 1 })))))) }, site);
  return { link, length: link.length, ...(link.length > LONG_LINK && { note: "Some chat apps and mail programs cut links this long. To share it, put the file online, for example on GitHub, and share a link with its address." }), ...unready(bad) };
}
export const unready = (names: string[]) => (names.length ? { warning: `These still have problems: ${names.join(", ")}.` } : {});

/** The guide has parts that are only true for one shelf, between <!-- local --> and <!-- /local -->. */
export function guideFor(kind: Shelf["kind"], text: string = guide): string {
  const own = text.replace(/<!-- ([a-z ]+) -->\n([\s\S]*?)<!-- \/\1 -->\n/g, (_, kinds: string, inner: string) => (kinds.split(" ").includes(kind) ? inner : ""));
  return kind === "local" ? own : own.replace(/"file": "library\.json"(, )?/g, (_, comma = "") => (kind === "hosted" ? `"library": "lib_…"${comma}` : ""));
}

/** JSON with everything short on one line: a part is a line, not twenty. */
function json(x: unknown, pad = ""): string {
  const flat = JSON.stringify(x);
  if (x === null || typeof x !== "object" || flat.length + pad.length < 170) return flat;
  const more = pad + " ", list = Array.isArray(x);
  const rows = list ? x.map(y => more + json(y, more)) : Object.entries(x).filter(([, y]) => y !== undefined).map(([k, y]) => `${more}${JSON.stringify(k)}: ${json(y, more)}`);
  return `${list ? "[" : "{"}\n${rows.join(",\n")}\n${pad}${list ? "]" : "}"}`;
}
export const asText = (x: unknown) => (typeof x === "string" ? x : json(x));
