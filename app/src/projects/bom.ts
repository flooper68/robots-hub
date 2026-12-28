import { partName } from "../parts/catalog";
import type { TrayEntry } from "../scene/Tray";
import type { PartRef, Project } from "./types";

/** Identity of an element for parts lists: same part + same shape/colour (the port it's plugged into doesn't matter). */
export const partKey = (p: PartRef) => p.part + (p.args ? JSON.stringify(Object.entries(p.args).filter(([k]) => k !== "port" && k !== "phase").sort()) : "");

/** Count the parts in a set of placements, grouped by exact element. */
export function billOfMaterials(project: Project, onlyStep?: number): TrayEntry[] {
  if (!project.shapes) return count(project, onlyStep);
  // a choice of shapes: enough parts for each of them, one after the other
  const most = new Map<string, TrayEntry>();
  for (const { project: p } of project.shapes.list) for (const e of count(p, onlyStep)) if ((most.get(e.key)?.qty ?? 0) < e.qty) most.set(e.key, e);
  return [...most.values()];
}
function count(project: Project, onlyStep?: number): TrayEntry[] {
  const map = new Map<string, TrayEntry>();
  for (const p of project.placements) {
    if (p.prop || p.part === "cable") continue; // cables come attached to motors and sensors
    if (onlyStep !== undefined && p.step !== onlyStep) continue;
    const key = partKey(p);
    const e = map.get(key);
    if (e) e.qty++;
    else map.set(key, { key, part: p.part, args: p.args, name: partName(p), qty: 1 });
  }
  return [...map.values()];
}
