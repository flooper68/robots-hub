import { useEffect, useState } from "react";
import { Sidebar, type Section } from "./components/Sidebar";
import { Audit } from "./components/Audit";
import { preloadRealParts } from "./parts/real";
import { ThumbFactory } from "./scene/Thumbs";
import { project, useRobot } from "./screens/common";
import { PROJECTS } from "./projects";
import { Overview } from "./screens/Overview";
import { Build, Robots } from "./screens/Build";
import { Split } from "./components/Split";
import { Play } from "./screens/Play";
import { Programs } from "./screens/Programs";
import { Code } from "./screens/Code";
import { MechanismPage, Mechanisms } from "./screens/Mechanisms";
import { PartsChecklist, PartsLibrary } from "./screens/Parts";
import { Anatomy } from "./screens/Anatomy";
import { mechanismById } from "./library/mechanisms";
import { modelOf } from "./library/models";
import type { ProgramDef } from "./projects/types";

/**
 * Hash routes: #/build · #/play/<step> · #/program ·
 * #/code/<program> · #/mechanisms[/<id>] · #/parts[/<key>] · #/parts/checklist ·
 * #/anatomy[/<ref>] · #/audit
 */
function parse(hash: string) {
  const [, section, a, b] = hash.replace(/^#/, "").split("/");
  return { section: section || "build", a: a && decodeURIComponent(a), b };
}

export default function App() {
  const [route, setRoute] = useState(() => parse(location.hash));
  const [, setRobot] = useRobot(); // sets the current robot for every screen
  // real part shapes load first: the physics measures them
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { preloadRealParts().then(() => setLoaded(true), () => setLoaded(true)); }, []);
  useEffect(() => {
    const on = () => setRoute(parse(location.hash));
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  useEffect(() => { document.title = "Robots Hub"; }, []);

  // #/build/<robot> picks the robot; a program id belongs to exactly one robot
  const pick = route.section === "build" || route.section === "robot" ? PROJECTS.find(p => p.id === route.a) : route.section === "code" ? PROJECTS.find(p => p.programs.some(x => x.id === route.a)) : undefined;
  const wrongRobot = !!pick && pick.id !== project.id;
  useEffect(() => { if (pick && wrongRobot) setRobot(pick.id); }, [pick, wrongRobot, setRobot]);

  if (!loaded) return <p className="loading" role="status">Loading parts…</p>;

  const { section, a, b } = route;
  if (wrongRobot) return null;
  // full-screen modes: no sidebar
  if (section === "play") return <><Play step={+(a ?? 1) || 1} /><ThumbFactory /></>;
  const program = project.programs.find(p => p.id === a);
  if (section === "code" && program) return <Code program={program} />;
  // a mechanism's program, on its own model: #/code/m-<mechanism>/<n>
  if (section === "code" && a?.startsWith("m-")) {
    const mech = mechanismById(a.slice(2)), model = modelOf(a.slice(2)), k = +(b ?? 0) || 0;
    const mp = mech?.programs[k];
    if (mech && model && mp) {
      const def: ProgramDef = { id: `${a}-${k}`, title: `${mech.name}: ${mp.title}`, type: "Sandbox", desc: mp.desc, goal: mp.desc, ideas: [], uses: [], code: mp.code, needs: "" };
      return <Code key={def.id} program={def} bench={{ project: model.project, step: model.step, camera: model.camera, atStart: false, props: false, back: { href: `#/mechanisms/${mech.id}`, label: "Mechanisms" } }} />;
    }
  }

  let page, nav: Section = "build";
  if (section === "program") { page = <Programs key={project.id} />; nav = "program"; }
  else if (section === "mechanisms") { page = a ? <MechanismPage id={a} /> : <Mechanisms />; nav = "mechanisms"; }
  else if (section === "parts" && a === "checklist") { page = <PartsChecklist />; nav = "checklist"; }
  else if (section === "parts") { page = <PartsLibrary selected={a} />; nav = "parts"; }
  else if (section === "anatomy") { page = <Anatomy key={project.id} selected={a} />; nav = "anatomy"; }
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
