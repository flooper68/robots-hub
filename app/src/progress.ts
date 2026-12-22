import { catalogOrder } from "./parts/catalog";
import { billOfMaterials } from "./projects/bom";
import type { Project } from "./projects/types";
import type { TrayEntry } from "./scene/Tray";
import { useStore } from "./state";

/**
 * The robot's parts and which of them are missing from your kit. Build
 * progress is not remembered: every visit starts the build fresh.
 */
export function useProgress(project: Project) {
  const [missing, setMissing] = useStore<Record<string, boolean>>(`missing:${project.id}`, {});
  const parts = billOfMaterials(project).sort((a, b) => catalogOrder(a) - catalogOrder(b));
  const partsFor = (steps: number[]): TrayEntry[] => {
    const map = new Map<string, TrayEntry>();
    for (const s of steps) for (const e of billOfMaterials(project, s)) {
      const m = map.get(e.key);
      if (m) m.qty += e.qty; else map.set(e.key, { ...e });
    }
    return [...map.values()].sort((a, b) => catalogOrder(a) - catalogOrder(b));
  };
  /** Build steps (1-based numbers as shown) that use a part. */
  const usedIn = (key: string) => project.steps.map((_, i) => i).filter(i => i > 0 && !project.steps[i].program && billOfMaterials(project, i).some(e => e.key === key));
  const readyParts = parts.filter(p => !missing[p.key]).length;
  return {
    missing, parts, partsFor, usedIn, readyParts,
    setMissing: (key: string, v: boolean) => setMissing(m => ({ ...m, [key]: v })),
  };
}

/** Build steps shown to the player: everything but the parts tray and the programming step. */
export const buildSteps = (project: Project) => project.steps.map((s, i) => ({ s, i })).filter(x => !x.s.tray && !x.s.program).map(x => x.i);
