import { useEffect, useMemo, useRef, useState } from "react";
import { Split } from "../components/Split";
import { AppliedCheck, Icon, PORT_COLOR, StatusIcon } from "../components/ui";
import { mechanismById } from "../library/mechanisms";
import { partName } from "../parts/catalog";
import { buildSteps, useProgress } from "../progress";
import { ModelView, WorldTicker } from "../scene/ModelView";
import { Stage } from "../scene/Stage";
import { Thumb } from "../scene/Thumbs";
import { PartDialog, type DialogPart } from "../components/PartDialog";
import { partKey } from "../projects/bom";
import type { Project } from "../projects/types";
import { World } from "../sim/World";
import { useStore } from "../state";
import { go, project as first, stepNo } from "./common";


/** Name of what the pointer is over: the component it belongs to, or the part itself. */
export function placementLabel(project: Project, i: number) {
  const p = project.placements[i];
  if (!p) return ""; // another shape was chosen while the pointer rested on a part
  const c = project.components.find(c => c.match(p, i));
  return c ? `${partName(p)} · ${c.name}` : partName(p);
}

/** Full-screen step player: the whole build, one small step at a time. */
export function Play({ step: asked }: { step: number }) {
  const { shapes } = first, [stored, setShape] = useStore(`shape:${first.id}`, 0), shape = shapes?.list[stored] ? stored : 0, project = shapes?.list[shape].project ?? first;
  const steps = buildSteps(project);
  const last = steps[steps.length - 1];
  const finished = asked > last;
  const step = finished ? last : Math.max(steps[0], asked);
  const idx = steps.indexOf(step);
  const s = project.steps[step];
  const pr = useProgress(project), kit = useProgress(first);
  // a step starts not applied: its parts show faint where they go; applying it puts them in
  const [applied, setApplied] = useState(false);
  useEffect(() => setApplied(false), [step]);
  const built = finished ? last : applied ? step : step - 1;
  const world = useMemo(() => new World(project, built), [built, project]); // eslint-disable-line react-hooks/exhaustive-deps
  const [hover, setHover] = useState<number | null>(null);
  const [rowKey, setRowKey] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogPart | null>(null);
  const [motorVals, setMotorVals] = useState<Record<string, number>>({});
  const root = useRef<HTMLDivElement>(null);

  const parts = pr.partsFor([step]);
  // the part kind under the pointer (in the list or in 3D), and where those parts are in this step
  const hoverKey = rowKey ?? (hover !== null && project.placements[hover]?.step === step ? partKey(project.placements[hover]) : null);
  const hoverSet = useMemo(() => hoverKey ? new Set(project.placements.map((p, i) => (p.step === step && partKey(p) === hoverKey ? i : -1)).filter(i => i >= 0)) : null, [hoverKey, step, project]);
  const mech = s.mechanism ? mechanismById(s.mechanism) : null;
  const controls = project.controls.filter(c => step >= c.fromStep);
  const goStep = (n: number) => go(`#/play/${n}`);
  const next = () => goStep(idx + 1 < steps.length ? steps[idx + 1] : last + 1);
  const back = () => goStep(finished ? last : steps[Math.max(0, idx - 1)]);

  useEffect(() => { root.current?.focus(); setMotorVals({}); }, [step, finished]);
  useEffect(() => { setHover(null); setRowKey(null); setMotorVals({}); }, [project]); // other legs: other parts, and the motors at zero
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("input, textarea")) return;
    if (e.key === "ArrowRight" && !finished) { e.preventDefault(); next(); }
    if (e.key === "ArrowLeft" && (idx > 0 || finished)) { e.preventDefault(); back(); }
  };

  const pct = finished ? 100 : (idx / steps.length) * 100;

  // the sliders of three or four motors take more than one row, and the parts of the step come under them
  const sliders = useRef<HTMLDivElement>(null), [below, setBelow] = useState(54);
  useEffect(() => {
    const el = sliders.current!, seen = new ResizeObserver(() => setBelow(el.offsetTop + el.offsetHeight + 14));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  return (
    <div className="fullscreen" ref={root} tabIndex={-1} onKeyDown={onKey} style={{ outline: "none" }}>
      <header className="header-full">
        <div><a className="btn ghost" href={`#/build/${project.id}`}><Icon name="close" />Exit</a></div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
          <span style={{ display: "flex", gap: 6, alignItems: "baseline" }}>
            <span style={{ fontWeight: 500 }}>{project.name}</span>
            <span className="muted">· {finished ? "built" : `step ${idx + 1} of ${steps.length}`}</span>
          </span>
          <span className="bar" style={{ width: 220 }} aria-hidden="true"><span style={{ width: `${pct}%`, background: finished ? "var(--blue)" : "var(--ink)" }} /></span>
        </div>
        <div />
      </header>
      <div className="content">
        <Split id="play" initial={380} min={300} max={620}>
          <section style={{ position: "relative", background: "var(--canvas)", flex: 1, minHeight: 0 }} aria-label="3D model">
            <div className="toolbar3d sliders" ref={sliders}>
              {controls.map(c => (
                <label key={c.port} className="slider-chip">
                  {c.label}
                  <input type="range" min={c.min} max={c.max} value={motorVals[c.port] ?? 0}
                    onChange={e => { const v = +e.target.value; world.setMotor(c.port, v); setMotorVals(m => ({ ...m, [c.port]: v })); }} />
                  <output className="mono">{Math.round(motorVals[c.port] ?? 0)}°</output>
                </label>
              ))}
            </div>
            <div className="viewport">
              <Stage camera={project.camera} resetKey="play">
                  <ModelView world={world} highlight={!finished && applied} options={{ future: finished || applied ? undefined : step, onHover: setHover, onPick: i => { const p = project.placements[i]; const e = parts.find(x => x.key === partKey(p)); if (e) setDialog(e); }, select: hoverSet }} />
                  <WorldTicker world={world} />
              </Stage>
            </div>
            {!finished && <AppliedCheck on={applied} onChange={setApplied} />}
            {!finished && parts.length > 0 && (
              <div className="addedpanel listed" aria-label="Parts in this step" style={controls.length ? { top: below, maxHeight: `calc(100% - ${below + 66}px)` } : { top: 12 }}>
                <span className="eyebrow">{applied ? "Added in this step" : "This step adds"}</span>
                {parts.map(p => (
                  <button key={p.key} className={"addedrow" + (hoverKey === p.key ? " on" : "")} onMouseEnter={() => setRowKey(p.key)} onMouseLeave={() => setRowKey(null)} onClick={() => setDialog(p)}>
                    <span className="tthumb"><Thumb part={p} /></span><span className="nm">{p.name}</span><span className="mono q">×{p.qty}</span>
                  </button>
                ))}
              </div>
            )}
            {!finished && <div className="legend">{applied ? <span><i style={{ border: "2px solid var(--blue)" }} />Added in this step</span> : <span><i style={{ background: "var(--line-strong)", opacity: .6 }} />This step's parts, where they go</span>}</div>}
            <div className={"hoverpill" + (hover !== null ? " on" : "")}>{hover !== null ? placementLabel(project, hover) : "Point at a part"}</div>
            {dialog && <PartDialog part={dialog} usedIn={kit.usedIn(dialog.key)} onClose={() => setDialog(null)} />}
          </section>

          <aside style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}>
            {finished ? (
              <div className="pane" style={{ padding: "32px 22px", display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
                <StatusIcon s="done" size={40} />
                <h1 style={{ fontSize: 24, fontWeight: 600, letterSpacing: "-0.02em" }}>{project.name} built</h1>
                <p className="lead">{project.done ?? "Every part is in. Now program it."}</p>
                <div style={{ flex: 1 }} />
                <a className="btn primary lg" href="#/program">Program it <Icon name="arrow" size={14} width={2} /></a>
                <button className="btn lg" onClick={() => goStep(steps[0])}>Build again</button>
              </div>
            ) : (
              <>
                <div className="pane" style={{ padding: "22px 22px 0", display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <span className="id">STEP {stepNo(step)} OF {steps.length}</span>
                    <h1 style={{ fontSize: 24, fontWeight: 600, letterSpacing: "-0.02em" }}>{s.title}</h1>
                  </div>
                  <p style={{ fontSize: 15, lineHeight: 1.55 }}>{s.goal}</p>
                  {shapes?.step === step && (
                    <div className="cardbuttons shapes inpane" role="group" aria-label={shapes.ask}>
                      <span>{shapes.ask}</span>
                      {shapes.list.map((c, k) => <button key={c.name} aria-pressed={k === shape} onClick={() => setShape(k)}>{c.name}</button>)}
                    </div>
                  )}
                  {parts.length > 0 && (
                    <div>
                      <span className="eyebrow">You need</span>
                      {parts.map(p => (
                        <button key={p.key} className={"partline partbtn" + (hoverKey === p.key ? " on" : "")} style={{ gridTemplateColumns: "40px minmax(0,1fr) auto", height: 38 }}
                          onMouseEnter={() => setRowKey(p.key)} onMouseLeave={() => setRowKey(null)} onFocus={() => setRowKey(p.key)} onBlur={() => setRowKey(null)}
                          onClick={() => setDialog(p)} aria-label={`${p.name}, ${p.qty} needed. Show details`}>
                          <span className="tthumb" style={{ width: 40 }}><Thumb part={p} /></span>
                          <span style={pr.missing[p.key] ? { color: "var(--red-ink)" } : undefined}>{p.name}{pr.missing[p.key] ? " · missing" : ""}</span>
                          <span className="mono" style={{ fontSize: 12, fontWeight: 600 }}>×{p.qty}</span>
                        </button>
                      ))}
                      <span className="muted" style={{ fontSize: 11 }}>Point at a part to find it in the model · click for details</span>
                    </div>
                  )}
                  <ol className="dolist">{s.do.map((d, k) => <li key={k}>{d}</li>)}</ol>
                  {s.ports && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
                      {Object.entries(s.ports).map(([k, v]) => (
                        <div key={k} className="kchip" style={{ opacity: v ? 1 : .5 }}><span className="portbadge" style={{ borderColor: PORT_COLOR[k] }}>{k}</span>{v || "free"}</div>
                      ))}
                    </div>
                  )}
                  {(s.tip || mech) && (
                    <div className="callout">
                      <span className="clbl">Why it works</span>
                      {s.tip && <span className="tx" dangerouslySetInnerHTML={{ __html: s.tip }} />}
                      {mech && <a className="mechlink" href={`#/mechanisms/${mech.id}`}><span className="dot" style={{ background: "var(--teal)" }} />Mechanism: {mech.name} →</a>}
                    </div>
                  )}
                  {s.check && <p className="checkline" style={{ cursor: "default" }}><Icon name="tick" size={16} width={2.4} /><span><b>Check:</b> {s.check}</span></p>}
                  <div style={{ height: 6 }} />
                </div>
                <div style={{ padding: "16px 22px", borderTop: "1px solid var(--line)", display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ display: "flex", gap: 10 }}>
                    <button className="btn lg" disabled={idx === 0} onClick={back} style={idx === 0 ? { opacity: .4 } : undefined}>Back</button>
                    <button className="btn primary lg" style={{ flex: 1 }} onClick={next}>{idx === steps.length - 1 ? "Finish" : "Next step"} <Icon name="arrow" size={14} width={2} /></button>
                  </div>
                  <span className="muted" style={{ fontSize: 11, display: "flex", gap: 4, alignItems: "center" }}><span className="kbd">←</span><span className="kbd">→</span> to move between steps</span>
                </div>
              </>
            )}
          </aside>
        </Split>
      </div>
    </div>
  );
}
