import { CATS } from "../library/mech/kit";
import type { V3 } from "../projects/types";
import { PORTS, readPart } from "./parts";
import { LIMITS, newId, starterProgram, type Plan, type PlanMechanism, type PlanPart, type PlanStep } from "./plan";

/**
 * Plans as text: one JSON format for a file on disk and for the browser's
 * storage. Reading checks everything, because a file can come from anyone.
 */
export const FORMAT = "robots-hub-plans", VERSION = 1;
export const MAX_BYTES = 5_000_000;
export class PlanFileError extends Error {}
const bad = (m: string): never => { throw new PlanFileError(m); };

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj | null => (x && typeof x === "object" && !Array.isArray(x) ? (x as Obj) : null);
const text = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "");
const time = (x: unknown) => (typeof x === "number" && x > 0 && x < 8.64e15 ? x : Date.now());
function vec(x: unknown, max: number): V3 | null {
  return Array.isArray(x) && x.length === 3 && x.every(n => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= max) ? [x[0], x[1], x[2]] : null;
}

export function writePlans(plans: Plan[]): string {
  return JSON.stringify({ format: FORMAT, version: VERSION, plans }, null, 1);
}

function readMech(x: unknown, name: string, parts: PlanPart[]): PlanMechanism {
  const o = obj(x) ?? bad(`What “${name}” says about its mechanism can't be read.`);
  const cat = CATS.find(c => c === o.cat) ?? bad(`“${name}” has a category that doesn't exist.`);
  const seen = new Set<string>();
  const programs = (Array.isArray(o.programs) ? o.programs : []).slice(0, LIMITS.programs).map((p, i) => {
    const q = obj(p) ?? bad(`Program ${i + 1} of “${name}” can't be read.`);
    let id = typeof q.id === "string" && /^[a-z0-9]{1,12}$/.test(q.id) ? q.id : String(i + 1);
    for (let n = 1; seen.has(id); n++) id = `p${n}`;
    seen.add(id);
    return { id, title: text(q.title, LIMITS.title) || `Program ${i + 1}`, desc: text(q.desc, LIMITS.text), code: typeof q.code === "string" ? q.code.slice(0, LIMITS.code) : "" };
  });
  const h = obj(o.hand), turn = (n: unknown) => typeof n === "number" && Math.abs(n) <= LIMITS.turn;
  const hand = h && PORTS.includes(h.port as string) && turn(h.min) && turn(h.max) && (h.min as number) < (h.max as number) ? { port: h.port as string, min: h.min as number, max: h.max as number } : undefined;
  return {
    cat, how: (Array.isArray(o.how) ? o.how : []).slice(0, LIMITS.how).map(l => text(l, LIMITS.text)).filter(Boolean), formula: text(o.formula, LIMITS.blurb), tryThis: text(o.tryThis, LIMITS.text),
    ...(o.dynamic === true && { dynamic: true }), ...(hand && { hand }), programs: programs.length ? programs : [starterProgram(parts)],
  };
}

export function readPlan(x: unknown): Plan {
  const o = obj(x) ?? bad("A plan in it is empty.");
  const name = text(o.name, LIMITS.name) || "Untitled plan";
  const rawSteps = Array.isArray(o.steps) ? o.steps : bad(`“${name}” has no steps.`);
  const rawParts = Array.isArray(o.parts) ? o.parts : bad(`“${name}” has no list of parts.`);
  if (!rawSteps.length) bad(`“${name}” has no steps.`);
  if (rawSteps.length > LIMITS.steps) bad(`“${name}” has ${rawSteps.length} steps. The most is ${LIMITS.steps}.`);
  if (rawParts.length > LIMITS.parts) bad(`“${name}” has ${rawParts.length} parts. The most is ${LIMITS.parts}.`);
  const steps = rawSteps.map((s, i): PlanStep => {
    const t = obj(s) ?? bad(`Step ${i + 1} of “${name}” can't be read.`);
    const opt = (k: string, max: number) => { const y = text(t[k], max); return y ? { [k]: y } : {}; };
    return {
      title: text(t.title, LIMITS.title), goal: text(t.goal, LIMITS.text),
      do: (Array.isArray(t.do) ? t.do : []).slice(0, LIMITS.lines).map(d => text(d, LIMITS.text)).filter(Boolean),
      ...opt("tip", LIMITS.text), ...opt("check", LIMITS.text), ...opt("mechanism", 40),
    };
  });
  const parts = rawParts.map((p, i): PlanPart => {
    const where = `Part ${i + 1} of “${name}”`;
    const q = obj(p) ?? bad(`${where} can't be read.`);
    const ref = readPart(q.part, q.args);
    if (typeof ref === "string") return bad(`${where} can't be used: ${ref}.`);
    const pos = vec(q.pos, LIMITS.reach) ?? bad(`${where} has no usable position.`);
    const rot = q.rot === undefined ? undefined : vec(q.rot, 100) ?? bad(`${where} has no usable rotation.`);
    const step = q.step;
    if (typeof step !== "number" || !Number.isInteger(step) || step < 0 || step >= steps.length) return bad(`${where} belongs to a step that isn't there.`);
    const trace = Array.isArray(q.trace) ? q.trace.slice(0, 4).map(t => vec(t, 40)).filter(t => t !== null) : [];
    return { ...ref, pos, ...(rot && { rot }), step, ...(trace.length && { trace }), ...(q.loose === true && { loose: true }) };
  });
  const id = typeof o.id === "string" && /^plan-[a-z0-9]{1,20}$/.test(o.id) ? o.id : newId();
  const code = typeof o.code === "string" ? o.code.slice(0, LIMITS.code) : undefined;
  return { id, name, blurb: text(o.blurb, LIMITS.blurb), created: time(o.created), updated: time(o.updated), steps, parts, ...(code !== undefined && { code }), ...(o.mech !== undefined && { mech: readMech(o.mech, name, parts) }) };
}

function readFile(source: string): Obj & { plans: unknown[] } {
  let data: unknown;
  try { data = JSON.parse(source); } catch { bad("This isn't a plan file. It should be the .json file that Export saves."); }
  const o = obj(data);
  if (!o || o.format !== FORMAT || !Array.isArray(o.plans)) return bad("This isn't a plan file. It should be the .json file that Export saves.");
  if (typeof o.version !== "number" || o.version > VERSION) return bad("This file was made by a newer version of Robots Hub.");
  if (!o.plans.length) return bad("There are no plans in this file.");
  if (o.plans.length > LIMITS.plans) return bad(`There are ${o.plans.length} plans in this file. The most is ${LIMITS.plans}.`);
  return o as Obj & { plans: unknown[] };
}
/** The plans in a file. Throws a PlanFileError that says what is wrong. */
export const readPlans = (source: string): Plan[] => readFile(source).plans.map(readPlan);

/** Who made a collection of plans and mechanisms, and what is in it. The same file as any other, with a `library` part. */
export interface LibraryInfo { /** stays the same in every version of the library */ id: string; name: string; by: string; about: string }
export const newLibrary = (name: string, by = "", about = ""): LibraryInfo => ({ id: newId().slice(5), name, by, about });
export const writeLibrary = (library: LibraryInfo, plans: Plan[]) => JSON.stringify({ format: FORMAT, version: VERSION, library, plans }, null, 1);
/** A library, or any file with plans in it. */
export function readLibrary(source: string): { info: LibraryInfo; plans: Plan[] } {
  const o = readFile(source), l = obj(o.library) ?? {}, plans = o.plans.map(readPlan);
  return {
    info: {
      id: typeof l.id === "string" && /^[a-z0-9]{1,20}$/.test(l.id) ? l.id : "", name: text(l.name, LIMITS.name) || (plans.length === 1 ? plans[0].name : "Untitled library"),
      by: text(l.by, LIMITS.name), about: text(l.about, LIMITS.text),
    },
    plans,
  };
}

export const fileName = (name: string, mechanism = false) => `${name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "plan"}${mechanism ? ".mechanism" : ".robot-plan"}.json`;
