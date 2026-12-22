import type { World } from "../sim/World";
import { nameOf } from "../plans/parts";
import type { Plan } from "../plans/plan";
import { planById, projectOf } from "../plans/store";
import { deg, motor, r0, r1, type Mechanism, type Readout } from "./mech/kit";
import type { Model } from "./models";

/** Your own mechanisms: plans with a `mech` part, shown on the same screens as the library's. */
const made = new WeakMap<Plan, Mechanism>();
export function ownMechanism(id: string): Mechanism | undefined {
  const plan = planById(id);
  if (!plan?.mech) return undefined;
  return made.get(plan) ?? made.set(plan, fromPlan(plan, plan.mech)).get(plan)!;
}

function fromPlan(plan: Plan, k: NonNullable<Plan["mech"]>): Mechanism {
  const tag = (i: number) => `p${i}`;
  const ports = plan.parts.filter(p => p.part.startsWith("motor") && p.args?.port).map(p => String(p.args!.port)).sort();
  const hand = k.hand && ports.includes(k.hand.port) ? k.hand : { port: ports[0] ?? "A", min: -720, max: 720 };
  return {
    id: plan.id, name: plan.name, cat: k.cat, oneLiner: plan.blurb || "A mechanism you made.",
    how: k.how, formula: k.formula, tryThis: k.tryThis, engine: k.dynamic ? "dynamic" : "kinematic",
    hand: { ...hand, label: `Motor ${hand.port}` }, programs: k.programs,
    readouts: readings(),
    dynamics: { clutch: plan.parts.flatMap((p, i) => (p.args?.clutch ? [tag(i)] : [])) },
    trace: plan.parts.flatMap((p, i) => (p.trace ?? []).map(hole => ({ tag: tag(i), hole }))),
    build: () => {
      const project = projectOf(plan);
      return { project, step: project.steps.length - 2, camera: project.camera, tags: Object.fromEntries(plan.parts.map((_, i) => [tag(i), i])) };
    },
  };
}

/** What says most about a moving body, first. */
const TELLING = ["wheel", "rack", "gear", "pulley", "hframe", "beam", "lbeam", "beam2", "link"];

/**
 * Live numbers for a mechanism nobody wrote any for: the motors, then the last two
 * things they move (what a motor turns itself isn't news).
 */
function readings(): Mechanism["readouts"] {
  let of: World | null = null, watched: { body: number; name: string; slides: boolean }[] = [];
  const find = (w: World, m: Model) => {
    of = w;
    const seen = new Set<string>();
    watched = w.mech.joints.filter(j => j.type !== "motor").flatMap(j => {
      const parts = (w.mech.members.get(j.child) ?? []).map(i => m.project.placements[i]).filter(p => TELLING.includes(p.part));
      const p = parts.sort((a, b) => TELLING.indexOf(a.part) - TELLING.indexOf(b.part))[0];
      return p ? [{ body: j.child, name: nameOf(p).replace(/ \(.*\)$/, ""), slides: j.type === "prismatic" }] : [];
    }).filter(x => !seen.has(x.name) && seen.add(x.name)).slice(-2);
  };
  return (w, m): Readout[] => {
    if (of !== w) find(w, m);
    const ports = Object.keys(w.hub.angles()).filter(p => m.project.controls.some(c => c.port === p)).sort();
    return [
      ...ports.slice(0, 4 - watched.length).map((p): Readout => ({ k: `Motor ${p}`, v: `${r0(motor(w, p))}°`, c: "in" })),
      ...watched.map((x): Readout => { const v = w.solver.value.get(x.body) ?? 0; return { k: x.name, v: x.slides ? `${r1(v * 8)} mm` : `${r0(deg(v))}°`, c: "out" }; }),
    ];
  };
}
