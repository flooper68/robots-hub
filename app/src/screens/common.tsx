import { ReactNode, useMemo } from "react";
import { PROJECTS } from "../projects";
import { planById, projectOf, usePlans } from "../plans/store";
import { isPlanId } from "../plans/plan";
import type { Project, V3 } from "../projects/types";
import { ModelView, type ViewOptions } from "../scene/ModelView";
import { Stage } from "../scene/Stage";
import { World } from "../sim/World";
import { useStore } from "../state";
import { CAT_COLOR, mechanismById } from "../library/mechanisms";
import { Dot } from "../components/ui";

/** A built-in robot or one of the plans in this browser. */
export function robotById(id?: string): Project | undefined {
  const plan = id && isPlanId(id) ? planById(id) : undefined;
  return plan && !plan.mech ? projectOf(plan) : PROJECTS.find(p => p.id === id);
}
export const isPlan = (p: Project) => isPlanId(p.id);
/** In a sentence: "the forklift", or a plan by its name. */
export const theRobot = (p: Project) => (isPlan(p) ? `“${p.name}”` : `the ${p.name.toLowerCase()}`);
/** The robot being built and programmed. A live binding: useRobot() (called by App) sets it before the screens render. */
export let project: Project = PROJECTS[0];
export function useRobot(skip = false) {
  const [id, setId] = useStore("robot", PROJECTS[0].id);
  usePlans(); // a plan is a robot too, and it changes
  if (!skip) project = robotById(id) ?? PROJECTS[0];
  return [project, setId] as const;
}
/** The build step with the programming world, and a camera that frames the start and the scenery. */
export const programStep = (p: Project = project) => p.steps.findIndex(s => s.program);
export function programCamera(p: Project = project) {
  const dx = (p.start?.x ?? 0) / 2;
  return { pos: [p.camera.pos[0] + dx, p.camera.pos[1] + 4, p.camera.pos[2] + 10] as V3, target: [p.camera.target[0] + dx, p.camera.target[1], p.camera.target[2]] as V3 };
}
export const go = (hash: string) => { location.hash = hash; };
/** Steps are numbered across the whole build, from 1 (step 0 is finding the parts). */
export const stepNo = (s: number) => String(s).padStart(2, "0");

/** A still 3D view of the robot as it is after a given build step. */
export function ModelPreview({ step, options, camera, children, showProps, atStart }: {
  step: number; options?: ViewOptions; camera?: { pos: V3; target: V3 }; children?: ReactNode; showProps?: boolean; atStart?: boolean;
}) {
  const world = useMemo(() => new World(project, step, { atStart }), [step, atStart]);
  return (
    <Stage camera={camera ?? project.camera} resetKey={step}>
        <ModelView world={world} options={options} showProps={showProps} />
        {children}
    </Stage>
  );
}

export function MechChip({ id }: { id: string }) {
  const m = mechanismById(id);
  if (!m) return null;
  return <span className="chip"><Dot color={CAT_COLOR[m.cat]} />{m.name}</span>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><b>{title}</b>{children && <span>{children}</span>}</div>;
}

/** "Robots / Forklift / Program": where you are inside a robot. */
export function RobotCrumb({ here }: { here: string }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <a href="#/build" className="muted">Robots</a><span className="sep">/</span>
      <a href={`#/robot/${project.id}`} className="muted">{project.name}</a><span className="sep">/</span>
      <span style={{ fontWeight: 500 }}>{here}</span>
    </nav>
  );
}
