import { project as currentProject } from "../screens/common";
import { useLibraries } from "../plans/libraries";
import { libraryOf, ownPlan, usePlans } from "../plans/store";
import { modelKey } from "./PlanList";
import { useProgress } from "../progress";
import { PROJECTS } from "../projects";
import { LESSONS } from "../library/course";
import { MECHANISMS } from "../library/mechanisms";
import { ModelThumb } from "../scene/Thumbs";
import { useGamepadRelay } from "../gamepad/dualsense";
import { useSpikeHub } from "../hub/spike";
import { Icon, Mark } from "./ui";

export type Section = "course" | "robots" | "overview" | "edit" | "build" | "program" | "anatomy" | "checklist" | "mechanisms" | "parts" | "libraries" | "controller" | "audit";
const ROBOT_SECTIONS: Section[] = ["overview", "build", "program", "anatomy", "checklist"];

/** Back to the site around the app: its home page, docs and credits. */
const SiteLinks = () => (
  <nav className="sitelinks" aria-label="Website">
    <a href="/">About</a><a href="/docs/">Docs</a><a href="/credits/">Credits</a>
  </nav>
);

/**
 * Left navigation. Outside a robot: the robots and the library. Inside one:
 * a view of its own (build, programs, anatomy, parts) with a way back.
 */
export function Sidebar({ section }: { section: Section }) {
  const project = currentProject, all = usePlans();
  const plans = all.filter(p => !p.mech);
  const pr = useProgress(project), libraries = useLibraries().length, from = libraryOf(project.id);
  const hub = useSpikeHub(), pad = useGamepadRelay();
  const liveTag = hub.state !== "disconnected" || pad.connected ? "Live" : undefined;
  const item = (to: string, name: string, icon: string, sec: Section, count?: string) => (
    <a href={to} className="navitem" aria-current={section === sec ? "page" : undefined}>
      <Icon name={icon} />{name}{count && <span className="count">{count}</span>}
    </a>
  );
  if (ROBOT_SECTIONS.includes(section)) {
    return (
      <aside className="side" aria-label={`${project.name} sidebar`}>
        <a href={from ? `#/library/${from.id}` : "#/build"} className="btn ghost sideback"><Icon name="back" />{from?.name ?? "Robots"}</a>
        <div className="robothead">
          <span className="img"><ModelThumb id={modelKey(project)} placements={project.placements.filter(p => !p.prop && p.part !== "cable" && !project.steps[p.step]?.program)} /></span>
          <b>{project.name}</b>
          <span className="muted" style={{ fontSize: 12 }}>{project.time} · {project.level}</span>
        </div>
        <nav className="navgroup" aria-label={project.name}>
          {item(`#/robot/${project.id}`, "Overview", "model", "overview")}
          {item(`#/build/${project.id}`, "Build", "build", "build", `${project.steps.filter(s => !s.tray && !s.program).length} steps`)}
          {ownPlan(project.id) && item(`#/edit/${project.id}`, "Edit plan", "pencil", "edit")}
          {item("#/program", "Program", "program", "program", `${project.programs.length}`)}
          {item("#/anatomy", "Anatomy", "anatomy", "anatomy", `${project.components.length}`)}
          {item("#/parts/checklist", "Parts list", "parts", "checklist", `${pr.readyParts}/${pr.parts.length}`)}
        </nav>
        <nav className="navgroup" aria-label="Hardware">
          <div className="navlabel">Hardware</div>
          {item("#/controller", "Controller & hub", "gamepad", "controller", liveTag)}
        </nav>
        <SiteLinks />
      </aside>
    );
  }
  return (
    <aside className="side" aria-label="Sidebar">
      <a className="logo" href="/" aria-label="Robots Hub home page"><Mark /><b>Robots Hub</b></a>
      <nav className="navgroup" aria-label="Main">
        {item("#/course", "Course", "course", "course", `${LESSONS.length} lessons`)}
        {item("#/build", "Robots", "model", "robots", String(PROJECTS.length + plans.length))}
      </nav>
      <nav className="navgroup" aria-label="Library">
        <div className="navlabel">Library</div>
        {item("#/mechanisms", "Mechanisms", "mechanisms", "mechanisms", String(MECHANISMS.length + all.length - plans.length))}
        {item("#/parts", "All parts", "parts", "parts")}
        {item("#/libraries", "Libraries", "libraries", "libraries", libraries ? String(libraries) : undefined)}
      </nav>
      <nav className="navgroup" aria-label="Hardware">
        <div className="navlabel">Hardware</div>
        {item("#/controller", "Controller & hub", "gamepad", "controller", liveTag)}
      </nav>
      <SiteLinks />
    </aside>
  );
}
