import { useMemo, useState } from "react";
import { PartDialog, type DialogPart } from "../components/PartDialog";
import { partKey } from "../projects/bom";
import { Split } from "../components/Split";
import { Icon, PlayIcon } from "../components/ui";
import { buildSteps, useProgress } from "../progress";
import { ModelThumb, Thumb } from "../scene/Thumbs";
import { PROJECTS } from "../projects";
import { MechChip, ModelPreview, project, RobotCrumb, stepNo } from "./common";

/** Build: the whole forklift as one run of small steps, one selected and previewed. */
export function Build() {
  const pr = useProgress(project);
  const steps = buildSteps(project);
  const [sel, setSel] = useState(steps[0]);
  const s = project.steps[sel];
  const parts = pr.partsFor([sel]);
  const [rowKey, setRowKey] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogPart | null>(null);
  const hoverSet = useMemo(() => rowKey ? new Set(project.placements.map((p, i) => (p.step === sel && partKey(p) === rowKey ? i : -1)).filter(i => i >= 0)) : null, [rowKey, sel]);
  return (
    <>
      <header className="header">
        <RobotCrumb here="Build" />
        <span className="sub">{steps.length} steps · {project.time}</span>
        <div className="right"><a className="btn primary" href={`#/play/${steps[0]}`}><PlayIcon />Start building</a></div>
      </header>
      <div className="content">
        <Split id="build" initial={380} min={300} max={640}>
          <div className="pane">
            <div className="grouphead">Steps <span className="n">{steps.length}</span></div>
            {steps.map(i => {
              const st = project.steps[i];
              const ps = pr.partsFor([i]);
              return (
                <button key={i} className="row" aria-pressed={i === sel} onClick={() => setSel(i)} onDoubleClick={() => { location.hash = `#/play/${i}`; }}
                  style={{ gridTemplateColumns: "28px minmax(0,1fr) auto", minHeight: 52 }}>
                  <span className="id" style={{ fontSize: 12 }}>{stepNo(i)}</span>
                  <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                    <span className="t">{st.title}</span>
                    <span className="d">{st.goal}</span>
                  </span>
                  <span style={{ display: "flex", gap: 2 }} aria-hidden="true">
                    {ps.slice(0, 3).map(p => <span key={p.key} className="tthumb"><Thumb part={p} /></span>)}
                  </span>
                </button>
              );
            })}
          </div>
          <aside className="pane" aria-live="polite" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="canvasbox" style={{ height: 240, flex: "none" }}>
              <ModelPreview step={sel} options={{ newSteps: [sel], select: hoverSet }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="id" style={{ fontSize: 12 }}>Step {stepNo(sel)} of {steps.length}</span>
              <h2 className="h1p">{s.title}</h2>
              <p className="body">{s.goal}</p>
              {s.mechanism && <a href={`#/mechanisms/${s.mechanism}`} style={{ alignSelf: "flex-start" }}><MechChip id={s.mechanism} /></a>}
            </div>
            <div>
              <span className="eyebrow">You need</span>
              {parts.map(p => (
                <button key={p.key} className={"partline partbtn" + (rowKey === p.key ? " on" : "")} style={{ gridTemplateColumns: "36px minmax(0,1fr) auto", height: 34 }}
                  onMouseEnter={() => setRowKey(p.key)} onMouseLeave={() => setRowKey(null)} onFocus={() => setRowKey(p.key)} onBlur={() => setRowKey(null)}
                  onClick={() => setDialog(p)} aria-label={`${p.name}, ${p.qty} needed. Show details`}>
                  <span className="tthumb"><Thumb part={p} /></span>
                  <span style={pr.missing[p.key] ? { color: "var(--red-ink)" } : undefined}>{p.name}{pr.missing[p.key] ? " · missing" : ""}</span>
                  <span className="mono muted" style={{ fontSize: 11 }}>×{p.qty}</span>
                </button>
              ))}
              {dialog && <PartDialog part={dialog} usedIn={pr.usedIn(dialog.key)} onClose={() => setDialog(null)} />}
            </div>
            <a className="btn primary lg" href={`#/play/${sel}`} style={{ marginTop: "auto" }}>Build from here <Icon name="arrow" size={14} width={2} /></a>
          </aside>
        </Split>
      </div>
    </>
  );
}

/** Build: every robot you can make, one row each. */
export function Robots() {
  return (
    <>
      <header className="header">
        <span className="title">Robots</span>
        <span className="sub">{PROJECTS.length} robots, all from the core and expansion sets</span>
      </header>
      <div className="content">
        <div className="pane" style={{ flex: 1 }}>
          <div className="grouphead">Robots <span className="n">{PROJECTS.length}</span></div>
          {PROJECTS.map(r => {
            const motors = r.placements.filter(p => p.part === "motorM" || p.part === "motorL").length;
            const sensors = r.placements.filter(p => p.part === "distance").length;
            return (
              <a key={r.id} className="robotrow" href={`#/robot/${r.id}`}>
                <span className="img"><ModelThumb id={"robot:" + r.id} placements={r.placements.filter(p => !p.prop && p.part !== "cable" && !r.steps[p.step]?.program)} /></span>
                <span style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                  <span style={{ fontWeight: 600, fontSize: 15 }}>{r.name}</span>
                  <span className="body" style={{ fontSize: 13 }}>{r.blurb}</span>
                  <span style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
                    <span className="chip">{buildSteps(r).length} steps</span>
                    <span className="chip">{r.time}</span>
                    <span className="chip">{motors} motor{motors === 1 ? "" : "s"}{sensors ? ` · ${sensors} sensor` : ""}</span>
                    <span className="chip">{r.programs.length} programs</span>
                    <span className="chip">{r.level}</span>
                  </span>
                </span>
                <span className="muted" aria-hidden="true"><Icon name="arrow" /></span>
              </a>
            );
          })}
        </div>
      </div>
    </>
  );
}
