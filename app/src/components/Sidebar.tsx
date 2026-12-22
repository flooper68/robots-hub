import { project as currentProject } from "../screens/common";
import { useProgress } from "../progress";
import { PROJECTS } from "../projects";
import { MECHANISMS } from "../library/mechanisms";
import { ModelThumb } from "../scene/Thumbs";
import { ForkliftMark, Icon } from "./ui";

export type Section = "robots" | "overview" | "build" | "program" | "anatomy" | "checklist" | "mechanisms" | "parts" | "audit";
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
  const project = currentProject;
  const pr = useProgress(project);
  const item = (to: string, name: string, icon: string, sec: Section, count?: string) => (
    <a href={to} className="navitem" aria-current={section === sec ? "page" : undefined}>
      <Icon name={icon} />{name}{count && <span className="count">{count}</span>}
    </a>
  );
  if (ROBOT_SECTIONS.includes(section)) {
    return (
      <aside className="side" aria-label={`${project.name} sidebar`}>
        <a href="#/build" className="btn ghost sideback"><Icon name="back" />Robots</a>
        <div className="robothead">
          <span className="img"><ModelThumb id={"robot:" + project.id} placements={project.placements.filter(p => !p.prop && p.part !== "cable" && !project.steps[p.step]?.program)} /></span>
          <b>{project.name}</b>
          <span className="muted" style={{ fontSize: 12 }}>{project.time} · {project.level}</span>
        </div>
        <nav className="navgroup" aria-label={project.name}>
          {item(`#/robot/${project.id}`, "Overview", "model", "overview")}
          {item(`#/build/${project.id}`, "Build", "build", "build", `${project.steps.filter(s => !s.tray && !s.program).length} steps`)}
          {item("#/program", "Program", "program", "program", `${project.programs.length}`)}
          {item("#/anatomy", "Anatomy", "anatomy", "anatomy", `${project.components.length}`)}
          {item("#/parts/checklist", "Parts list", "parts", "checklist", `${pr.readyParts}/${pr.parts.length}`)}
        </nav>
        <SiteLinks />
      </aside>
    );
  }
  return (
    <aside className="side" aria-label="Sidebar">
      <div className="logo"><div className="logo-tile"><ForkliftMark /></div><b>Robots Hub</b></div>
      <nav className="navgroup" aria-label="Main">
        {item("#/build", "Robots", "model", "robots", String(PROJECTS.length))}
      </nav>
      <nav className="navgroup" aria-label="Library">
        <div className="navlabel">Library</div>
        {item("#/mechanisms", "Mechanisms", "mechanisms", "mechanisms", String(MECHANISMS.length))}
        {item("#/parts", "All parts", "parts", "parts")}
      </nav>
      <SiteLinks />
    </aside>
  );
}
