import { useEffect, useState } from "react";
import { Sidebar, type Section } from "./components/Sidebar";
import { Audit } from "./components/Audit";
import { preloadRealParts } from "./parts/real";
import { bootDone, bootProgress } from "./boot";
import { ThumbFactory } from "./scene/Thumbs";
import { Empty, project, robotById, useRobot } from "./screens/common";
import { isPlanId } from "./plans/plan";
import { ownPlan, planById } from "./plans/store";
import { startLibraries } from "./plans/libraries";
import { hasSiteTools } from "./sitetools";
import { Libraries, LibraryPage, OpenLibrary } from "./screens/Libraries";
import { Editor } from "./screens/Editor";
import { Toasts } from "./components/Toasts";
import { Overview } from "./screens/Overview";
import { Build, Robots } from "./screens/Build";
import { Split } from "./components/Split";
import { Play } from "./screens/Play";
import { Programs } from "./screens/Programs";
import { Code } from "./screens/Code";
import { Course } from "./screens/Course";
import { MechanismPage, Mechanisms } from "./screens/Mechanisms";
import { PartsChecklist, PartsLibrary } from "./screens/Parts";
import { Anatomy } from "./screens/Anatomy";
import { Controller } from "./screens/Controller";
import { RC_TEMPLATES } from "./gamepad/templates";
import { programCamera, programStep } from "./screens/common";
import { mechanismById } from "./library/mechanisms";
import { modelOf } from "./library/models";
import type { ProgramDef } from "./projects/types";
import { PROJECTS } from "./projects";

/**
 * Hash routes: #/course[/<lesson>] · #/build · #/play/<step> · #/program ·
 * #/code/<program> · #/mechanisms[/<id>] · #/parts[/<key>] · #/parts/checklist ·
 * #/libraries · #/library/<id> · #/open/<address or packed library> ·
 * #/edit/<plan> · #/anatomy[/<ref>] · #/audit
 */
startLibraries();
function parse(hash: string) {
  if (hash.startsWith("#/open/")) return { section: "open", a: hash.slice(7), b: undefined };
  const [, section, a, b] = hash.replace(/^#/, "").split("/");
  return { section: section || "build", a: a && decodeURIComponent(a), b };
}

export default function App() { return <><Main /><Toasts /></>; }

function Main() {
  const [route, setRoute] = useState(() => parse(location.hash));
  // sets the current robot for every screen; the editor works on the plan itself
  const [, setRobot] = useRobot(route.section === "edit");
  // real part shapes load first: the physics measures them
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { preloadRealParts(bootProgress).then(() => setLoaded(true), () => setLoaded(true)); }, []);
  useEffect(() => { if (loaded) bootDone(); }, [loaded]);
  // the page's tools for agents, only where the browser has a place for them (WebMCP)
  useEffect(() => { if (loaded && hasSiteTools()) void import("./webmcp").then(m => m.offerTools()); }, [loaded]);
  useEffect(() => {
    const on = () => setRoute(parse(location.hash));
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  useEffect(() => { document.title = "Robots Hub"; }, []);

  // #/build/<robot> picks the robot; a program id belongs to exactly one robot
  const plan = route.a && isPlanId(route.a) ? route.a.replace(/-program$/, "") : undefined;
  const own = plan ? planById(plan) : undefined;
  const rcTemplate = route.section === "code" && route.a?.startsWith("rc-") ? RC_TEMPLATES.find(t => t.id === route.a!.slice(3)) : undefined;
  const pick = route.section === "edit" ? undefined : route.section === "build" || route.section === "robot" ? robotById(route.a)
    : rcTemplate ? robotById(rcTemplate.robotId)
    : route.section === "code" ? (plan ? robotById(plan) : PROJECTS.find(p => p.programs.some(x => x.id === route.a))) : undefined;
  const wrongRobot = !!pick && pick.id !== project.id;
  useEffect(() => { if (pick && wrongRobot) setRobot(pick.id); }, [pick, wrongRobot, setRobot]);
  const editing = route.section === "edit" && plan ? ownPlan(plan) : undefined;
  useEffect(() => { if (editing && !editing.mech) setRobot(editing.id); }, [editing?.id, setRobot]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!loaded) return null; // the loader in index.html is still showing

  const { section, a, b } = route;
  if (wrongRobot) return null;
  if (editing) return <><Editor key={editing.id} plan={editing} /><ThumbFactory /></>;
  // full-screen modes: no sidebar
  if (section === "play") return <><Play step={+(a ?? 1) || 1} /><ThumbFactory /></>;
  const program = project.programs.find(p => p.id === a);
  if (section === "code" && program) return <Code key={program.id} program={program} />;
  // a PS5 remote-control starter template, opened against its matching robot: #/code/rc-<id>
  if (section === "code" && rcTemplate) {
    const def: ProgramDef = {
      id: `rc-${rcTemplate.id}`,
      title: rcTemplate.title,
      type: "Sandbox",
      desc: rcTemplate.subtitle,
      goal: rcTemplate.subtitle,
      ideas: [],
      uses: [],
      code: rcTemplate.code,
      needs: "",
    };
    return (
      <Code
        key={def.id}
        program={def}
        initialTab="ctrl"
        bench={{
          project,
          step: programStep(project),
          camera: project.programCamera ?? programCamera(project),
          atStart: true,
          props: true,
          back: { href: "#/controller", label: "Controller" },
        }}
      />
    );
  }
  // a mechanism's program, on its own model: #/code/m-<mechanism>/<n>
  if (section === "code" && a?.startsWith("m-")) {
    const mech = mechanismById(a.slice(2)), model = modelOf(a.slice(2)), k = +(b ?? 0) || 0;
    const mp = mech?.programs[k];
    if (mech && model && mp) {
      const def: ProgramDef = { id: `${a}-${mp.id ?? k}`, title: `${mech.name}: ${mp.title}`, type: "Sandbox", desc: mp.desc, goal: mp.desc, ideas: [], uses: [], code: mp.code, needs: "" };
      return <Code key={def.id} program={def} bench={{ project: model.project, step: model.step, camera: model.camera, atStart: false, props: false, back: { href: `#/mechanisms/${mech.id}`, label: "Mechanisms" } }} />;
    }
  }

  let page, nav: Section = "build";
  if (plan && !own) {
    const [what, name, href] = section === "mechanisms" ? ["mechanism", "Mechanisms", "#/mechanisms"] : ["plan", "Robots", "#/build"];
    page = <><header className="header"><span className="title">{name}</span></header><Empty title={`This ${what} isn't in this browser`}>What you make is saved where you made it. If you have its file, <a href={href} style={{ color: "var(--blue)" }}>import it on the {name} page</a>.</Empty></>;
    nav = section === "mechanisms" ? "mechanisms" : "robots";
  }
  // a mechanism has one page of its own, and an empty one has nothing to show there yet
  else if (own && !ownPlan(own.id) && section === "edit") { location.replace(`#/${own.mech ? "mechanisms" : "robot"}/${plan}`); return null; }
  else if (own?.mech && (section !== "mechanisms" || !own.parts.length)) { location.replace(`#/${own.parts.length ? "mechanisms" : "edit"}/${plan}`); return null; }
  else if (own && !own.mech && section === "mechanisms") { location.replace(`#/robot/${plan}`); return null; }
  // a robot with no parts yet has nothing to show: go and add some
  else if (plan && !project.placements.length) { location.replace(`#/edit/${plan}`); return null; }
  else if (section === "program") { page = <Programs key={project.id} />; nav = "program"; }
  else if (section === "course") { page = <Course id={a} />; nav = "course"; }
  else if (section === "mechanisms") { page = a ? <MechanismPage id={a} /> : <Mechanisms />; nav = a && plan && !ownPlan(plan) ? "libraries" : "mechanisms"; }
  else if (section === "parts" && a === "checklist") { page = <PartsChecklist />; nav = "checklist"; }
  else if (section === "parts") { page = <PartsLibrary selected={a} />; nav = "parts"; }
  else if (section === "anatomy") { page = <Anatomy key={project.id} selected={a} />; nav = "anatomy"; }
  else if (section === "libraries") { page = <Libraries />; nav = "libraries"; }
  else if (section === "library" && a) { page = <LibraryPage key={a} id={a} />; nav = "libraries"; }
  else if (section === "open") { page = <OpenLibrary from={a ?? ""} />; nav = "libraries"; }
  else if (section === "controller") { page = <Controller />; nav = "controller"; }
  else if (section === "audit") { page = <div className="pane" style={{ padding: 24 }}><Audit /></div>; nav = "audit"; }
  else if (section === "build" && a) page = <Build key={project.id} />;
  else if (section === "robot" && a) { page = <Overview key={project.id} />; nav = "overview"; }
  else { page = <Robots />; nav = "robots"; }

  return (
    <div className="shell">
      <Split id="shell" side="start" initial={224} min={180} max={360}>
        <Sidebar section={nav} />
        <main className="main">{page}</main>
      </Split>
      <ThumbFactory />
    </div>
  );
}
