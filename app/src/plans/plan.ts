import * as THREE from "three";
import { shapesOf, type Shape } from "../kinematics/collide";
import { placementMatrix } from "../kinematics/assemble";
import { phaseGears } from "../kinematics/phase";
import { SENSOR } from "../parts/specs";
import type { Cat, MechProgram } from "../library/mech/kit";
import type { Component, MotorControl, PartRef, Placement, Project, Step, V3 } from "../projects/types";
import { countNames, DEVICES, nameOf } from "./parts";

/**
 * A build plan somebody made in the app: the same steps and placed parts as a
 * built-in robot, as plain data, so it can be saved and written to a file.
 */
export interface PlanStep {
  title: string;
  goal: string;
  do: string[];
  tip?: string;
  check?: string;
  mechanism?: string;
}
export interface PlanPart extends PartRef {
  /** Index into Plan.steps. */
  step: number;
  pos: V3;
  rot?: V3;
  /** In a mechanism: points of this part, in its own holes, whose path is drawn as it moves. */
  trace?: V3[];
}
/** What makes a plan a mechanism for the library instead of a robot. */
export interface PlanMechanism {
  cat: Cat;
  how: string[];
  formula: string;
  tryThis: string;
  /** Moved by gravity and contact too, not only by its joints. */
  dynamic?: boolean;
  /** The motor turned by the slider, and how far. */
  hand?: { port: string; min: number; max: number };
  programs: (MechProgram & { id: string })[];
}
export interface Plan {
  id: string;
  name: string;
  blurb: string;
  created: number;
  updated: number;
  steps: PlanStep[];
  parts: PlanPart[];
  /** Its program, when it isn't the starter one. */
  code?: string;
  mech?: PlanMechanism;
}

export const LIMITS = { plans: 200, programs: 12, how: 6, turn: 7200, name: 60, blurb: 240, title: 80, text: 600, lines: 20, steps: 100, parts: 1500, reach: 400, code: 60_000 };

export const newId = () => "plan-" + Array.from(crypto.getRandomValues(new Uint8Array(6)), b => (b % 36).toString(36)).join("");
export const isPlanId = (id: string) => id.startsWith("plan-");
export const emptyStep = (n: number): PlanStep => ({ title: `Step ${n}`, goal: "", do: [] });
export const emptyPlan = (name: string): Plan => ({ id: newId(), name, blurb: "", created: Date.now(), updated: Date.now(), steps: [emptyStep(1)], parts: [] });

// --- geometry -----------------------------------------------------------------------
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Solid shapes of a part, including the ones the physics doesn't need. */
export function solidOf(p: PartRef, sub?: string): Shape[] {
  if (p.part === "distance") return [{ kind: "box", c: v((SENSOR.front + SENSOR.back) / 2, 0, 0), h: v((SENSOR.front - SENSOR.back) / 2 - 0.05, SENSOR.h / 2 - 0.05, SENSOR.w / 2 - 0.05) }];
  if (p.part === "rack") return [{ kind: "box", c: v(0.1, 0, 0), h: v(0.35, 6.45, 0.45) }];
  if (p.part === "axlePin") return [{ kind: "cyl", c: v(0, 0, 0), r: 0.22, h: 0.95 }];
  return shapesOf(p as Placement, sub);
}
/** All solids: a motor's housing and its rotor. */
export const allSolids = (p: PartRef) => p.part === "motorM" || p.part === "motorL" ? [...solidOf(p), ...solidOf(p, "rotor")] : solidOf(p);

const AXES = [v(1, 0, 0), v(0, 1, 0), v(0, 0, 1)];
/** A placed part's box in the world, from its solid shapes (exact for round parts, however they are turned). */
export function boxOf(p: PartRef, m: THREE.Matrix4): THREE.Box3 {
  const out = new THREE.Box3(), R = new THREE.Matrix3().setFromMatrix4(m);
  for (const s of allSolids(p)) {
    const c = s.c.clone().applyMatrix4(m);
    const reach = AXES.map(d => {
      if (s.kind === "sphere") return s.r;
      const l = d.clone().applyMatrix3(R.clone().transpose()); // the direction, seen from the part
      if (s.kind === "box") return Math.abs(l.x) * s.h.x + Math.abs(l.y) * s.h.y + Math.abs(l.z) * s.h.z;
      return Math.abs(l.z) * s.h + s.r * Math.sqrt(Math.max(0, 1 - l.z * l.z));
    });
    const e = v(reach[0], reach[1], reach[2]);
    out.expandByPoint(c.clone().sub(e)).expandByPoint(c.add(e));
  }
  if (out.isEmpty()) out.expandByPoint(v(0, 0, 0).applyMatrix4(m));
  return out;
}
export function boundsOf(parts: PlanPart[]): THREE.Box3 {
  const b = new THREE.Box3();
  for (const p of parts) if (p.part !== "cable") b.union(boxOf(p, placementMatrix(p as Placement)));
  return b;
}

const r4 = (x: number) => Math.round(x * 1e4) / 1e4 + 0;
export const v3 = (a: { x: number; y: number; z: number }): V3 => [r4(a.x), r4(a.y), r4(a.z)];
const moved = (p: PlanPart, dy: number): PlanPart => ({ ...p, pos: [p.pos[0], r4(p.pos[1] + dy), p.pos[2]] });

/** Nothing goes through the table: if a part reaches below it, the whole model moves up. */
export function raise(parts: PlanPart[]): PlanPart[] {
  const low = parts.length ? boundsOf(parts).min.y : 0;
  // solids are a hair smaller than the parts, so land on the half-hole grid when that is what is meant
  if (low > -0.06) return parts;
  const dy = Math.abs(Math.round(-low * 2) / 2 + low) < 0.12 ? Math.round(-low * 2) / 2 : -low;
  return parts.map(p => moved(p, dy));
}
/** Stand the model on the table (it may have been built in the air). */
export function settle(parts: PlanPart[]): PlanPart[] {
  if (!parts.length) return parts;
  const low = boundsOf(parts).min.y;
  return Math.abs(low) < 0.12 ? parts : parts.map(p => moved(p, -low));
}

/** A camera that frames these parts. */
export function cameraFor(parts: PlanPart[]): { pos: V3; target: V3 } {
  const b = boundsOf(parts);
  if (b.isEmpty()) return { pos: [-9, 14, 24], target: [0, 2, 0] };
  const c = b.getCenter(v(0, 0, 0)), r = Math.max(7, b.getSize(v(0, 0, 0)).length() / 2);
  const p = c.clone().add(v(-0.38, 0.42, 0.82).normalize().multiplyScalar(r * 3.3));
  return { pos: v3(p), target: v3(c) };
}

// --- plan → project --------------------------------------------------------------------
const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const programId = (planId: string) => `${planId}-program`;

/** What a step says when nobody has written anything: its parts, and where to plug them in. */
export function writtenFor(parts: PlanPart[]): { goal: string; do: string[] } {
  const list = parts.filter(p => p.part !== "cable");
  if (!list.length) return { goal: "No parts in this step.", do: [] };
  const names = countNames(list), last = names.pop();
  return {
    goal: list.length === 1 ? "One part." : `${list.length} parts.`,
    do: [`Add ${names.length ? `${names.join(", ")} and ${last}` : last} as the model shows.`, ...list.filter(p => p.args?.port).map(p => `Plug the ${nameOf(p).toLowerCase()} into port ${p.args!.port}.`)],
  };
}

export function starterCode(parts: PlanPart[]): string {
  const motor = parts.filter(p => p.part.startsWith("motor") && p.args?.port).map(p => p.args!.port as string).sort()[0];
  return motor
    ? `from hub import port\nimport motor, runloop\n\nasync def main():\n    # one turn of motor ${motor}\n    await motor.run_for_degrees(port.${motor}, 360, 360)\n\nrunloop.run(main())\n`
    : `from hub import light_matrix\nimport runloop\n\nasync def main():\n    await light_matrix.write("HELLO")\n\nrunloop.run(main())\n`;
}

const day = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** A plan as a robot, so every screen of the app can show it. */
export function planToProject(plan: Plan, opts: { settle?: boolean } = {}): Project {
  // a mechanism keeps its height, so what swings down has room to
  const src = opts.settle === false || plan.mech ? plan.parts : settle(plan.parts);
  // step 0 is the parts tray, the plan's own steps follow, the last one is the program
  const placements: Placement[] = src.map(p => ({ ...p, args: p.args && { ...p.args }, step: p.step + 1 }));
  phaseGears(placements);
  const devices = src.map((p, i) => ({ p, i })).filter(x => DEVICES.has(x.p.part));
  const steps: Step[] = [
    { title: "Find all the parts", tray: true, goal: "", do: [] },
    ...plan.steps.map((s, i): Step => {
      const auto = writtenFor(plan.parts.filter(p => p.step === i));
      return { ...s, title: s.title || `Step ${i + 1}`, goal: s.goal || auto.goal, do: s.do.length ? s.do : auto.do, tip: s.tip && escape(s.tip) };
    }),
    { title: "Program it", program: true, goal: "", do: [] },
  ];
  const taken = new Set(devices.map(d => d.i));
  const components: Component[] = [
    ...devices.map(({ p, i }, k): Component => ({
      ref: `D-${String(k + 1).padStart(2, "0")}`, name: nameOf(p), group: "Electronics", device: nameOf(p), port: p.args?.port as string | undefined,
      job: p.part === "hub" ? "Runs the program and powers the motors." : p.part === "distance" ? "Measures the distance to what is in front of it." : "Turns what is on its axle.",
      match: (_, j) => j === i,
    })),
    ...plan.steps.map((s, k): Component => ({ ref: `S-${String(k + 1).padStart(2, "0")}`, name: s.title || `Step ${k + 1}`, group: "Build steps", job: s.goal || writtenFor(plan.parts.filter(p => p.step === k)).goal, match: (p, j) => p.step === k + 1 && !taken.has(j) }))
      .filter(c => placements.some((p, j) => c.match(p, j))),
  ];
  const seen = new Set<string>();
  const controls = devices.filter(({ p }) => p.part !== "hub" && p.part !== "distance" && p.args?.port && !seen.has(String(p.args.port)) && seen.add(String(p.args.port)))
    .map(({ p }): MotorControl => ({ port: String(p.args!.port), label: `Motor ${p.args!.port}`, min: -360, max: 360, fromStep: p.step + 1 }))
    .sort((a, b) => a.port.localeCompare(b.port));
  return {
    id: plan.id, name: plan.name, blurb: plan.blurb || "A plan you made.", time: `edited ${day(plan.updated)}`, level: "Your plan",
    steps, placements, controls, components,
    labels: devices.filter(d => d.p.args?.port).map(({ p, i }) => ({ step: p.step + 1, text: String(p.args!.port), pos: v3(boxOf(p, placementMatrix(placements[i])).getCenter(v(0, 0, 0)).add(v(0, 2.4, 0))), kind: "port" as const })),
    camera: cameraFor(src),
    done: "Every part is in. Next, write a program for it.",
    programs: [{
      id: programId(plan.id), title: `Program for ${plan.name}`, type: "Sandbox", needs: "", desc: "Your own program, on the finished model.", goal: "Whatever you like.",
      ideas: [], uses: [{ sig: "motor.run_for_degrees(port, degrees, velocity)", desc: "turn a motor by an angle" }, { sig: "motor.run(port, velocity)", desc: "keep turning until stopped" }],
      code: plan.code ?? starterCode(src),
    }],
  };
}

// --- project → plan ----------------------------------------------------------------------
const zero = (a: V3): V3 => [a[0] + 0, a[1] + 0, a[2] + 0]; // no -0
const plain = (html: string) => html.replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

export const starterProgram = (parts: PlanPart[], id = "1") => ({ id, title: parts.some(p => p.part.startsWith("motor")) ? "One turn" : "Hello", desc: "", code: starterCode(parts) });
export const emptyMechanism = (name: string, cat: Cat, parts: PlanPart[] = []): Plan => ({ ...emptyPlan(name), parts, mech: { cat, how: [], formula: "", tryThis: "", programs: [starterProgram(parts)] } });

/** An editable copy of a robot: its steps and parts, without the scenery. */
export function projectToPlan(project: Project, name: string): Plan {
  const own = project.steps.map((s, i) => ({ s, i })).filter(x => !x.s.tray && !x.s.program);
  const at = new Map(own.map((x, k) => [x.i, k]));
  return {
    ...emptyPlan(name), blurb: project.blurb,
    steps: own.map(({ s }) => ({ title: s.title, goal: s.goal, do: [...s.do], ...(s.tip && { tip: plain(s.tip) }), ...(s.check && { check: plain(s.check) }), ...(s.mechanism && { mechanism: s.mechanism }) })),
    parts: project.placements.filter(p => !p.prop && at.has(p.step)).map(({ part, args, pos, rot, step }) => {
      const { phase: _phase, ...rest } = args ?? {}; // worked out again whenever the plan is shown
      return { part, ...(Object.keys(rest).length && { args: rest }), pos: zero(pos), ...(rot && { rot: zero(rot) }), step: at.get(step)! };
    }),
    code: project.programs[0]?.code,
  };
}
