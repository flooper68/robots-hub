import { useSyncExternalStore } from "react";
import type { Project } from "../projects/types";
import { dropStore, readStore, writeStore } from "../state";
import { readPlan, writePlans } from "./file";
import { newId, planToProject, programId, type Plan } from "./plan";

/**
 * The plans kept in this browser: one localStorage entry each, so saving one
 * never touches the others. Every open tab sees the same list.
 */
const PREFIX = "rh:plan:";
let plans: Plan[] | null = null;
const subs = new Set<() => void>();
const byAge = (a: Plan, b: Plan) => b.created - a.created || a.id.localeCompare(b.id);

function load(): Plan[] {
  const out: Plan[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)!;
      if (!key.startsWith(PREFIX)) continue;
      // an entry that can't be read is left where it is, not deleted
      try { out.push({ ...readPlan(JSON.parse(localStorage.getItem(key)!)), id: key.slice(PREFIX.length) }); } catch { console.warn(`Skipped a saved plan that can't be read: ${key}`); }
    }
  } catch { /* storage is blocked: plans last until the tab closes */ }
  return out.sort(byAge);
}
const list = () => (plans ??= load());
function changed(next: Plan[]) { plans = next; subs.forEach(f => f()); }
if (typeof window !== "undefined") window.addEventListener("storage", e => { if (e.key === null || e.key.startsWith(PREFIX)) changed(load()); });

export const allPlans = list;
/** One of your own: it can be changed. */
export const ownPlan = (id: string) => list().find(p => p.id === id);
/** Plans of the libraries you have opened (libraries.ts). They are shown like your own, and only read. */
let shared = new Map<string, { plan: Plan; library: { id: string; name: string } }>();
export function setShared(next: typeof shared) { shared = next; changed([...list()]); }
export const libraryOf = (id: string) => (ownPlan(id) ? undefined : shared.get(id)?.library);
/** One of your own, or of a library you have opened. */
export const planById = (id: string) => ownPlan(id) ?? shared.get(id)?.plan;
export function usePlans(): Plan[] {
  return useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, list);
}

/** Save a plan. False when the browser refused: it is kept until the tab closes, and no longer. */
export function savePlan(plan: Plan): boolean {
  changed([plan, ...list().filter(p => p.id !== plan.id)].sort(byAge));
  try { localStorage.setItem(PREFIX + plan.id, JSON.stringify(plan)); return true; } catch { return false; }
}

/** The name a mechanism's program goes by in the code editor. */
export const mechProgramId = (id: string, program: string | number) => `m-${id}-${program}`;
const EXTRAS = (id: string) => [`missing:${id}`, ...[programId(id), ...(planById(id)?.mech?.programs ?? []).map(p => mechProgramId(id, p.id))].flatMap(p => [`code:${p}`, `prog:${p}`])];
/** Forget what was saved about a plan: ticked parts, edited code. */
export const dropExtras = (id: string) => EXTRAS(id).forEach(dropStore);
/** Forget code typed in the code editor: the plan itself has the newer one. */
export const dropCode = (plan: Plan) => [programId(plan.id), ...(plan.mech?.programs ?? []).map(p => mechProgramId(plan.id, p.id))].forEach(p => dropStore(`code:${p}`));
/** Delete a plan, with what was saved about it. Returns a function that puts everything back. */
export function deletePlan(id: string): () => void {
  const plan = ownPlan(id);
  const extras = EXTRAS(id).map(k => [k, readStore<unknown>(k, null)] as const);
  changed(list().filter(p => p.id !== id));
  try { localStorage.removeItem(PREFIX + id); } catch { /* blocked */ }
  extras.forEach(([k]) => dropStore(k));
  return () => { if (plan) savePlan(plan); extras.forEach(([k, v]) => v !== null && writeStore(k, v)); };
}

/** A name nobody has yet: "Crane", "Crane 2", "Crane 3" … */
export function freeName(name: string): string {
  const taken = new Set(list().map(p => p.name));
  const stem = name.replace(/ \d+$/, "");
  if (!taken.has(name)) return name;
  for (let n = 2; ; n++) if (!taken.has(`${stem} ${n}`)) return `${stem} ${n}`;
}

/** The plan as it is now, with its programs from the code editor. */
export function withCode(plan: Plan): Plan {
  if (plan.mech) return { ...plan, mech: { ...plan.mech, programs: plan.mech.programs.map(p => ({ ...p, code: readStore(`code:${mechProgramId(plan.id, p.id)}`, p.code) })) } };
  const code = readStore<string | null>(`code:${programId(plan.id)}`, null);
  return code === null ? plan : { ...plan, code };
}
/** Add plans from a file. They never replace what is there: each gets its own id, and a new name if it is taken. */
export function addPlans(from: Plan[]): { plans: Plan[]; saved: boolean } {
  let saved = true;
  const now = Date.now();
  const out = from.map((p, i) => { const q = { ...p, id: newId(), name: freeName(p.name), created: now + from.length - i }; saved = savePlan(q) && saved; return q; });
  return { plans: out, saved };
}
export const exportText = (which: Plan[]) => writePlans(which.map(withCode));

const projects = new WeakMap<Plan, Project>();
/** The plan as a robot; the same object until the plan changes. */
export function projectOf(plan: Plan): Project {
  const from = libraryOf(plan.id);
  return projects.get(plan) ?? projects.set(plan, { ...planToProject(plan), ...(from && { level: from.name }) }).get(plan)!;
}
