import { projectToPlan, type Plan, type PlanPart } from "../plans/plan";
import type { V3 } from "../projects/types";
import type { Mechanism } from "./mech/kit";
import { Build, modelOf, view } from "./models";

/** A mechanism of the library as one of your own, to change. */
export function mechanismToPlan(m: Mechanism, name: string): Plan {
  const model = modelOf(m.id)!, plan = projectToPlan(model.project, name);
  // points whose path is drawn belong to a part, by its place in the list; scenery isn't copied
  const kept = model.project.placements.map((p, i) => ({ p, i })).filter(x => !x.p.prop).map(x => x.i);
  for (const t of m.trace ?? []) {
    const p = plan.parts[kept.indexOf(model.tags[t.tag])];
    if (p) p.trace = [...(p.trace ?? []), [...t.hole] as V3];
  }
  return {
    ...plan, blurb: m.oneLiner, code: undefined,
    mech: {
      cat: m.cat, how: [...m.how], formula: m.formula, tryThis: m.tryThis, ...(m.engine === "dynamic" && { dynamic: true }),
      hand: { port: m.hand.port, min: m.hand.min, max: m.hand.max }, programs: m.programs.map(({ title, desc, code }, i) => ({ id: String(i + 1), title, desc, code })),
    },
  };
}

/** What most of the library starts from: a beam on edge, a large motor behind it and an axle through both. */
export function motorOnFrame(): PlanPart[] {
  return projectToPlan(new Build().frame(3, 9).driveAxle(3, 2).done("frame", "Frame", view(4)).project, "").parts.map(p => ({ ...p, step: 0 }));
}
