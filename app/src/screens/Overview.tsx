import { useEffect, useMemo, useRef, useState } from "react";
import { Split } from "../components/Split";
import { GearWait, Icon, PlayIcon, PORT_COLOR, StopIcon } from "../components/ui";
import { ModelView, WorldTicker } from "../scene/ModelView";
import { Stage } from "../scene/Stage";
import { loadPython, runProgram, type RunHandle } from "../sim/python";
import { World } from "../sim/World";
import { usePhysics } from "../sim/usePhysics";
import { buildSteps } from "../progress";
import { toast } from "../components/Toasts";
import { saveFile } from "../components/PlanList";
import { projectToPlan } from "../plans/plan";
import { freeName, libraryOf, ownPlan, planById, savePlan } from "../plans/store";
import { takeCopy } from "./Libraries";
import { Clip } from "../components/Clip";
import { PROJECTS } from "../projects";
import { LessonChip } from "./Course";
import { programCamera, programStep, project } from "./common";

/**
 * A robot's home page: the finished robot, ready to run its showcase program on Play,
 * what it is, what's inside, and where to go next.
 */
export function Overview() {
  const showcase = project.programs[0];
  const world = useMemo(() => new World(project, programStep() - 1, { atStart: true }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const physics = usePhysics(world, project, programStep() - 1);
  const [state, setState] = useState<"idle" | "loading" | "running" | "done" | "error">("idle");
  const [line, setLine] = useState("");
  const handle = useRef<RunHandle | null>(null);
  const alive = useRef(true);

  async function show() {
    handle.current?.stop();
    world.resetToStart();
    setState("loading"); setLine("");
    try {
      await loadPython();
      if (!alive.current) return;
      setState("running");
      handle.current = await runProgram(showcase.code, world.hub, s => alive.current && setLine(s.trim()));
      await handle.current.done;
      if (alive.current) setState("done");
    } catch (e) {
      if (alive.current) { setState("error"); setLine(String((e as Error).message ?? e)); }
    }
  }
  // nothing runs until Play is pressed; leaving the page stops it
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; handle.current?.stop(); };
  }, []);
  function stop() { handle.current?.stop(); setState("idle"); setLine(""); }

  const plan = ownPlan(project.id), from = libraryOf(project.id);
  function duplicate() {
    if (from) { location.hash = `#/edit/${takeCopy(planById(project.id)!).id}`; return; }
    const p = projectToPlan(project, freeName(`My ${project.name.toLowerCase()}`));
    if (savePlan(p)) toast(`Copied as “${p.name}”.`); else toast("This browser didn't save the copy. Export it to a file to keep it.", { bad: true });
    location.hash = `#/edit/${p.id}`;
  }
  const steps = buildSteps(project);
  const devices = project.components.filter(c => c.port);
  const motors = project.placements.filter(p => p.part === "motorM" || p.part === "motorL").length;
  // a robot that drives far would leave the picture: once it sets out, the camera stands further back
  const wide = state === "running" || state === "done" ? project.programCamera : undefined;
  const partCount = project.placements.filter(p => !p.prop && p.part !== "cable").length;

  return (
    <>
      <header className="header">
        <nav className="crumbs" aria-label="Breadcrumb">
          {from ? <a href={`#/library/${from.id}`} className="muted">{from.name}</a> : <a href="#/build" className="muted">Robots</a>}<span className="sep">/</span>
          <span style={{ fontWeight: 500 }}>{project.name}</span>
        </nav>
        <div className="right">
          {plan
            ? <><a className="btn" href={`#/edit/${plan.id}`}><Icon name="pencil" size={13} />Edit</a><button className="btn" onClick={() => saveFile([plan])}><Icon name="export" size={13} />Export</button></>
            : <button className="btn" onClick={duplicate}><Icon name="copy" size={13} />Copy to your plans</button>}
          <a className="btn primary" href={`#/play/${steps[0]}`}><PlayIcon />Start building</a>
        </div>
      </header>
      <div className="content">
        <Split id="overview" initial={400} min={320} max={620}>
          <section style={{ flex: 1, position: "relative", background: "var(--canvas)", minHeight: 0 }} aria-label={`${project.name} running ${showcase.title}`}>
            <div className="viewport">
              <Stage camera={wide ?? programCamera()} resetKey={`overview:${project.id}${wide ? ":wide" : ""}`} shadowAt={wide?.middle ?? wide?.target}>
                <ModelView world={world} showProps highlight={false} labels={false} />
                <WorldTicker world={world} />
              </Stage>
            </div>
            <div className="showcasebar" role="status">
              {state === "loading" ? <GearWait /> : <span className={"dot" + (state === "running" ? " live" : "")} />}
              <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                <b style={{ fontWeight: 600 }}>{showcase.title}</b>
                <span className="muted" style={{ fontSize: 12, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {state === "loading" ? "Starting Python…" : state === "error" ? line : state === "done" ? (line || "Finished.") : line || showcase.desc}
                </span>
              </span>
              {state === "running" || state === "loading"
                ? <button className="btn" onClick={stop}><StopIcon />Stop</button>
                : <button className="btn primary" disabled={physics === "loading"} onClick={() => void show()}>{state === "idle" ? <><PlayIcon />Play</> : <><Icon name="reset" size={12} />Play again</>}</button>}
              <a className="btn" href={`#/code/${showcase.id}`}>See the code</a>
            </div>
          </section>

          <aside className="pane" style={{ display: "flex", flexDirection: "column", gap: 20, padding: "22px 22px 28px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <h1 className="h1p" style={{ fontSize: 26 }}>{project.name}</h1>
              {PROJECTS.includes(project) && <Clip id={`robot-${project.id}`} name={project.name} />}
              <p className="lead" style={{ fontSize: 15 }}>{project.blurb}</p>
              <LessonChip kind="robots" id={project.id} />
              <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <span className="chip">{steps.length} build steps</span>
                <span className="chip">{project.time}</span>
                <span className="chip">{partCount} parts</span>
                <span className="chip">{motors} motor{motors === 1 ? "" : "s"}</span>
                <span className="chip">{project.programs.length} program{project.programs.length === 1 ? "" : "s"}</span>
                <span className="chip">{project.level}</span>
              </span>
            </div>
            {devices.length > 0 && (
              <section className="asec" style={{ padding: 0 }}>
                <h2 className="h2">What it uses</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  {devices.map(c => (
                    <a key={c.ref} className="devrow" href={`#/anatomy/${c.ref}`}>
                      <span className="chip"><span className="dot" style={{ background: PORT_COLOR[c.port!] }} />Port {c.port}</span>
                      <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                        <span style={{ fontWeight: 500 }}>{c.name}</span>
                        <span className="muted" style={{ fontSize: 12 }}>{c.job}</span>
                      </span>
                    </a>
                  ))}
                </div>
              </section>
            )}
            <section className="asec" style={{ padding: 0 }}>
              <h2 className="h2">Next</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <a className="linkcard" href={`#/play/${steps[0]}`}><Icon name="build" /><span><b style={{ fontWeight: 500 }}>Build it</b><br /><span className="note">{steps.length} small steps, one part at a time</span></span><span className="muted">→</span></a>
                <a className="linkcard" href="#/program"><Icon name="program" /><span><b style={{ fontWeight: 500 }}>Program it</b><br /><span className="note">{plan ? "Write Python for it and run it on the model" : project.programs.length === 1 ? "One program, the one above" : `${project.programs.length} programs, from the one above to challenges`}</span></span><span className="muted">→</span></a>
                <a className="linkcard" href="#/anatomy"><Icon name="anatomy" /><span><b style={{ fontWeight: 500 }}>See how it works</b><br /><span className="note">Every part, named, with what it does</span></span><span className="muted">→</span></a>
              </div>
            </section>
          </aside>
        </Split>
      </div>
    </>
  );
}
