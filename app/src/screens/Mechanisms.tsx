import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MechanismCard, MechanismPicture, myName, NewMechanism } from "../components/MechanismList";
import { NOT_SAVED, saveFile, useImport } from "../components/PlanList";
import { toast } from "../components/Toasts";
import { mechanismToPlan } from "../library/copy";
import { takeCopy } from "./Libraries";
import { Split } from "../components/Split";
import { AppliedCheck, Dot, Icon, PlayIcon, Seg, StopIcon } from "../components/ui";
import { KIT } from "../library/kit";
import { CATS, CAT_COLOR, MECHANISMS, mechanismById, type Cat, type Mechanism } from "../library/mechanisms";
import { modelOf, type Model } from "../library/models";
import { partLdraw, partName } from "../parts/catalog";
import { billOfMaterials, partKey } from "../projects/bom";
import type { PartRef } from "../projects/types";
import { ModelView, WorldTicker } from "../scene/ModelView";
import { Stage } from "../scene/Stage";
import { Trace } from "../scene/Trace";
import { dynOptions, pointAt } from "../library/mech/kit";
import { Dynamics, loadRapier } from "../sim/dynamics";
import { Thumb } from "../scene/Thumbs";
import { loadPython, runProgram, type RunHandle } from "../sim/python";
import { World } from "../sim/World";
import { freeName, libraryOf, mechProgramId, ownPlan, planById, savePlan, usePlans } from "../plans/store";
import { readStore, useStore } from "../state";
import { AnatomyView, type Piece } from "./Anatomy";
import { Empty, project, stepNo } from "./common";
import { LessonChip } from "./Course";

const RECIPE: { id: string; role: string; optional?: boolean }[] = [
  { id: "wheel", role: "moves" }, { id: "diff", role: "steers" }, { id: "guide", role: "guides" },
  { id: "rack", role: "lifts" }, { id: "gear", role: "stronger · optional", optional: true },
];
const RC: Record<string, string> = { in: "var(--tune)", out: "var(--blue)", ink: "var(--ink)", warn: "var(--red)" };

/** Every part a model uses, counted. */
function partsOf(m: Model, steps?: number[]) {
  const map = new Map<string, PartRef & { key: string; name: string; qty: number }>();
  for (const p of m.project.placements) {
    if (p.prop || p.part === "cable" || p.step > m.step || (steps && !steps.includes(p.step))) continue;
    const key = partKey(p), e = map.get(key);
    if (e) e.qty++; else map.set(key, { part: p.part, args: p.args, key, name: partName(p), qty: 1 });
  }
  return [...map.values()];
}
/** The parts library page of a part: the robot's own entry, or the set's. */
const FORKLIFT_KEYS = new Set(billOfMaterials(project).map(e => e.key));
function libraryHref(p: PartRef & { key: string }) {
  if (FORKLIFT_KEYS.has(p.key)) return `#/parts/${encodeURIComponent(p.key)}`;
  const l = partLdraw(p);
  const k = KIT.find(k => l.ids.includes(k.ldraw) && (l.code === undefined || l.code === k.code));
  return k ? `#/parts/${encodeURIComponent(`kit:${k.ldraw}:${k.code}`)}` : "#/parts";
}

/** Named pieces of a model, for its anatomy. */
function piecesOf(m: Mechanism, model: Model, world: World): Piece[] {
  if (!model.project.id.startsWith("m-")) {
    return model.project.components.map(c => {
      const members = new Set(model.project.placements.map((p, i) => (p.step <= model.step && c.match(p, i) ? i : -1)).filter(i => i >= 0));
      return { ...c, members, step: members.size ? Math.min(...[...members].map(i => model.project.placements[i].step)) : undefined };
    }).filter(c => c.members.size);
  }
  const defs = m.anatomy ?? [];
  const claimed = new Set<number>();
  const out: Piece[] = [];
  for (const d of [...defs.filter(d => !d.whole), ...defs.filter(d => d.whole)]) {
    const i = model.tags[d.tag];
    if (i === undefined) continue;
    let members = new Set([i]);
    if (d.whole) {
      const sub = (model.project.placements[i].part === "motorL" ? "housing" : "main");
      const body = world.mech.bodyOf.get(`${i}:${sub}`);
      members = new Set((body !== undefined ? world.mech.members.get(body) ?? [i] : [i]).filter(x => !claimed.has(x)));
    }
    members.forEach(x => claimed.add(x));
    out.push({ ref: d.tag, name: d.name, job: d.job, group: m.name, port: d.port, device: d.device, members });
  }
  return defs.map(d => out.find(o => o.ref === d.tag)!).filter(Boolean);
}

/** Library of motion building blocks: pick one to open its page. */
export function Mechanisms() {
  const [filter, setFilter] = useStore<"All" | Cat>("mech:filter", "All");
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean), found = (...text: string[]) => { const t = text.join(" ").toLowerCase(); return words.every(w => t.includes(w)); };
  const list = MECHANISMS.filter(x => (filter === "All" || x.cat === filter) && found(x.name, x.oneLiner, x.cat));
  const own = usePlans().filter(p => p.mech), mine = own.filter(p => (filter === "All" || p.mech!.cat === filter) && found(p.name, p.blurb, p.mech!.cat));
  const files = useImport("mechanisms");
  const [making, setMaking] = useState(false);
  const close = useCallback(() => setMaking(false), []);
  return (
    <>
      <header className="header">
        <span className="title">Mechanisms</span>
        <span className="sub">Small working machines from the set's parts. Drive them, read the numbers, then combine them.</span>
        <div className="right">
          <button className="btn" onClick={files.open}><Icon name="import" size={13} />Import</button>
          <button className="btn primary" onClick={() => setMaking(true)}><Icon name="plus" size={13} width={2.2} />New mechanism</button>
        </div>
      </header>
      {files.ui}
      {making && <NewMechanism onClose={close} cat={filter === "All" ? undefined : filter} />}
      <div className="content">
        <div className="pane mechlist">
          {files.error}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <label className="search" style={{ width: 220 }}><Icon name="search" size={14} width={2} /><input type="search" value={query} placeholder="Search mechanisms" aria-label="Search mechanisms" onChange={e => setQuery(e.target.value)} /></label>
            <Seg label="Filter" value={filter} onChange={setFilter} options={[["All", "All"], ...CATS.map(c => [c, c] as [Cat, string])]} />
          </div>
          {mine.length > 0 && (
            <section aria-label="Your mechanisms" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <h2 className="h2" style={{ display: "flex", alignItems: "center", gap: 8 }}>Your mechanisms<span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>{mine.length}</span>
                {own.length > 1 && <button className="linkbtn" style={{ marginLeft: "auto", fontWeight: 400 }} onClick={() => saveFile(own)}>Export all</button>}</h2>
              <div className="mechgrid">{mine.map(p => <MechanismCard key={p.id} plan={p} />)}</div>
            </section>
          )}
          {!words.length && filter === "All" && <div className="recipe">
            <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}><b style={{ fontWeight: 600 }}>Your forklift is a combination</b><span className="muted" style={{ fontSize: 12 }}>Four blocks, plus one you can add</span></div>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
              {RECIPE.map((r, i) => {
                const x = mechanismById(r.id)!;
                return (
                  <span key={r.id} style={{ display: "contents" }}>
                    {i > 0 && <span style={{ color: "var(--faint)" }}>+</span>}
                    <a className={"recipechip" + (r.optional ? " opt" : "")} href={`#/mechanisms/${r.id}`}>
                      <Dot color={CAT_COLOR[x.cat]} />{x.name}<span className="muted" style={{ fontWeight: 400 }}>{r.role}</span>
                    </a>
                  </span>
                );
              })}
            </div>
          </div>}
          {!list.length && !mine.length && <Empty title="No mechanism matches">Try another word, or choose All.</Empty>}
          {CATS.filter(c => list.some(x => x.cat === c)).map(cat => (
            <section key={cat} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <h2 className="h2" style={{ display: "flex", alignItems: "center", gap: 8 }}><Dot color={CAT_COLOR[cat]} />{cat}<span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>{list.filter(x => x.cat === cat).length}</span></h2>
              <div className="mechgrid">
                {list.filter(x => x.cat === cat).map(x => (
                    <a key={x.id} className="card" href={`#/mechanisms/${x.id}`}>
                      <div className="img" style={{ height: 150 }}><MechanismPicture id={x.id} /></div>
                      <div className="bd">
                        <span className="n">{x.name}{x.inForklift && <span className="dot" style={{ background: "var(--blue)", marginLeft: "auto" }} title="Used in the forklift" />}</span>
                        <span className="l">{x.oneLiner}</span>
                        <span className="m">{x.engine === "dynamic" ? "Gravity + contact" : "Exact motion"} · {x.programs.length} program{x.programs.length > 1 ? "s" : ""}</span>
                      </div>
                    </a>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}

type Tab = "model" | "anatomy" | "build";

/** One mechanism: its working model, anatomy and build steps, with the explanation and programs beside it. */
export function MechanismPage({ id }: { id: string }) {
  usePlans(); // your own can change in another tab
  const m = mechanismById(id) ?? MECHANISMS[0];
  return <MechanismDetail key={m.id} m={m} />;
}

function MechanismDetail({ m }: { m: Mechanism }) {
  const model = modelOf(m.id)!;
  const world = useMemo(() => new World(model.project, model.step, { solid: true }), [model]);
  const [tab, setTab] = useState<Tab>("model");
  const [, tick] = useState(0);
  const [hand, setHand] = useState<Record<string, number>>({});
  const [running, setRunning] = useState<number | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [traceKey, setTraceKey] = useState(0);
  const handle = useRef<RunHandle | null>(null);
  const alive = useRef(true);
  const parts = useMemo(() => partsOf(model), [model]);
  const pieces = useMemo(() => piecesOf(m, model, world), [m, model, world]);
  const [piece, setPiece] = useState(pieces[0]?.ref ?? "");
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 100); return () => clearInterval(t); }, []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; handle.current?.stop(); }; }, []);
  useEffect(() => { loadPython().catch(() => undefined); }, []);
  // gravity, contact and friction for the mechanisms that need them
  const [physics, setPhysics] = useState<"none" | "loading" | "on">(m.engine === "dynamic" ? "loading" : "none");
  useEffect(() => {
    if (m.engine !== "dynamic") return;
    let dead = false;
    loadRapier().then(R => {
      if (dead) return;
      const P = model.project.placements;
      world.useDynamics(new Dynamics(R, world.mech, P, i => P[i].step <= model.step, dynOptions(m, model)));
      setPhysics("on");
    });
    return () => { dead = true; world.useDynamics(null); };
  }, [m, model, world]);

  async function run(k: number) {
    setTab("model");
    handle.current?.stop();
    world.resetToBuilt();
    setHand({}); setLog([]); setTraceKey(x => x + 1); setRunning(k);
    const out = (s: string) => alive.current && setLog(l => [...l.slice(-3), s]);
    try {
      await loadPython();
      // your own mechanism runs its programs as you left them in the code editor
      const p = m.programs[k];
      handle.current = await runProgram(p.id ? readStore(`code:${mechProgramId(m.id, p.id)}`, p.code) : p.code, world.hub, out);
      await handle.current.done;
      out("✓ Finished");
    } catch (e) { out("✗ " + String((e as Error).message ?? e)); }
    if (alive.current) { setRunning(null); setHand({ ...world.hub.angles() }); }
  }
  const stop = () => { handle.current?.stop(); setRunning(null); };
  const reset = () => { stop(); world.resetToBuilt(); setHand({}); setLog([]); setTraceKey(k => k + 1); };
  const plan = ownPlan(m.id), from = libraryOf(m.id);
  // one slider for every motor that can be turned by hand, the main one first; together they may have less room than each alone
  const main = model.project.controls.find(c => c.port === m.hand.port);
  const sliders = [{ ...m.hand, min: Math.max(m.hand.min, main?.min ?? -Infinity), max: Math.min(m.hand.max, main?.max ?? Infinity) }, ...model.project.controls.filter(c => c.port !== m.hand.port)].filter(c => model.project.placements.some(p => p.part.startsWith("motor") && p.args?.port === c.port));
  function copy() {
    if (from) { location.hash = `#/edit/${takeCopy(planById(m.id)!).id}`; return; }
    const p = mechanismToPlan(m, freeName(myName(m.name)));
    if (savePlan(p)) toast(`Copied as “${p.name}”.`); else toast(NOT_SAVED, { bad: true });
    location.hash = `#/edit/${p.id}`;
  }
  const angleOf = (port: string) => (running !== null ? world.hub.angles()[port as keyof ReturnType<typeof world.hub.angles>] : hand[port]) ?? 0;

  return (
    <>
      <header className="header">
        <nav className="crumbs" aria-label="Breadcrumb">
          {from ? <a href={`#/library/${from.id}`} className="muted">{from.name}</a> : <a href="#/mechanisms" className="muted">Mechanisms</a>}<span className="sep">/</span>
          <span style={{ fontWeight: 500 }}>{m.name}</span>
        </nav>
        <span className="chip lg"><Dot color={CAT_COLOR[m.cat]} />{m.cat}</span>
        {m.engine === "dynamic" && <span className="chip lg" title="Simulated with gravity, contact and friction">{physics === "loading" ? "Loading physics…" : "Gravity + contact"}</span>}
        <div className="right">
          <Seg label="View" value={tab} onChange={setTab} options={[["model", "Working model"], ["anatomy", "Anatomy"], ["build", "Build steps"]]} />
          {plan
            ? <><button className="btn" onClick={() => saveFile([plan])}><Icon name="export" size={13} />Export</button><a className="btn primary" href={`#/edit/${plan.id}`}><Icon name="pencil" size={13} />Edit</a></>
            : <button className="btn" onClick={copy}><Icon name="copy" size={13} />Copy to yours</button>}
        </div>
      </header>
      <div className="content">
        <Split id="mech" initial={440} min={320} max={720}>
          <section style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }} aria-label={tab === "model" ? "Working model" : tab === "anatomy" ? "Anatomy" : "Build steps"}>
            {tab === "model" && (
              <>
                <div style={{ flex: 1, position: "relative", background: "var(--canvas)", minHeight: 0 }}>
                  <div className="toolbar3d">
                    <button className="btn" onClick={reset}><Icon name="reset" size={12} />Reset</button>
                  </div>
                  <div className="viewport">
                    <Stage camera={model.camera} resetKey={m.id} shadowSize={50}>
                        <ModelView world={world} highlight={false} showProps labels={false} />
                        <WorldTicker world={world} />
                        {m.trace?.map((t, k) => <Trace key={t.tag + k} at={() => pointAt(world, model, t.tag, t.hole)} color={k === 0 ? "#E5484D" : "#2569C2"} resetKey={traceKey} />)}
                    </Stage>
                  </div>
                  <dl className="readgrid floating">
                    {m.readouts(world, model).map(r => <div key={r.k}><dt>{r.k}</dt><dd className="mono" style={{ color: RC[r.c] }}>{r.v}</dd></div>)}
                  </dl>
                </div>
                {sliders.length > 0 && <div className="ctrlbar" style={{ gap: 24 }}>
                  {sliders.map(s => <label key={s.port} style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}>
                    <span style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                      <span style={{ color: "var(--text-2)" }}>Turn by hand · {s.label}</span>
                      <span className="mono" style={{ fontWeight: 600, color: "var(--tune)" }}>{Math.round(angleOf(s.port))}°</span>
                    </span>
                    <input type="range" min={s.min} max={s.max} step={5} disabled={running !== null} style={{ accentColor: "var(--orange)" }}
                      value={angleOf(s.port)} onChange={e => { const v = +e.target.value; world.setMotor(s.port, v); setHand(h => ({ ...h, [s.port]: v })); }} />
                  </label>)}
                </div>}
              </>
            )}
            {tab === "anatomy" && <AnatomyView id={`mech-${m.id}`} world={world} pieces={pieces} camera={model.camera} selected={piece} onSelect={setPiece} compact />}
            {tab === "build" && <MechBuild model={model} />}
          </section>

          <aside className="pane" style={{ display: "flex", flexDirection: "column", gap: 16, padding: "18px 18px 24px" }} aria-live="polite">
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <h1 className="h1p">{m.name}</h1>
              <p className="lead" style={{ fontSize: 14 }}>{m.oneLiner}</p>
              <LessonChip kind="mechanisms" id={m.id} />
            </div>
            {(m.how.length > 0 || m.formula) && <section className="asec" style={{ padding: 0 }}>
              <h2 className="h2">How it works</h2>
              {m.how.length > 0 && <ul className="dolist">{m.how.map((h, i) => <li key={i}>{h}</li>)}</ul>}
              {m.formula && <code className="formula">{m.formula}</code>}
            </section>}
            {m.tryThis && <section className="asec" style={{ padding: 0 }}>
              <h2 className="h2">Try this</h2>
              <p className="body">{m.tryThis}</p>
              {m.note && <p className="muted" style={{ fontSize: 12 }}>{m.note}</p>}
            </section>}
            <section className="asec" style={{ padding: 0 }}>
              <h2 className="h2">Programs</h2>
              <span className="muted" style={{ fontSize: 12, marginTop: -4 }}>Real Python, run on the model: every motor turn moves the parts it's connected to.</span>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {m.programs.map((p, k) => (
                  <div key={p.id ?? p.title} className="progrow">
                    {running === k
                      ? <button className="btn sq" style={{ width: 32, height: 32 }} aria-label={`Stop ${p.title}`} onClick={stop}><StopIcon /></button>
                      : <button className="btn primary sq" style={{ width: 32, height: 32 }} aria-label={`Run ${p.title}`} onClick={() => run(k)}><PlayIcon /></button>}
                    <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                      <span style={{ fontWeight: 500 }}>{p.title}</span>
                      <span className="muted" style={{ fontSize: 12 }}>{p.desc}</span>
                    </span>
                    <a className="linkbtn" href={`#/code/m-${m.id}/${k}`}>Edit code →</a>
                  </div>
                ))}
              </div>
              {log.length > 0 && <pre className="minilog">{log.join("\n")}</pre>}
            </section>
            {m.uses && (
              <section className="asec" style={{ padding: 0 }}>
                <h2 className="h2">Where it's used</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {m.uses.examples.map(([t, d]) => (
                    <div key={t} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                      <b style={{ fontWeight: 500 }}>{t}</b>
                      <span className="muted" style={{ fontSize: 13, lineHeight: 1.5 }}>{d}</span>
                    </div>
                  ))}
                </div>
                {m.uses.history && (
                  <div className="historybox"><span className="eyebrow">A bit of history</span><span>{m.uses.history}</span></div>
                )}
              </section>
            )}
            {m.inForklift && (
              <section className="asec" style={{ padding: 0 }}>
                <h2 className="h2">In the forklift</h2>
                <a className="linkcard" href={m.inForklift.href}>
                  <span className="dot" style={{ width: 8, height: 8, background: "var(--blue)" }} />
                  <span><span style={{ fontWeight: 500 }}>{m.inForklift.title}</span><br /><span className="note">{m.inForklift.note}</span></span>
                  <span className="muted">→</span>
                </a>
              </section>
            )}
            {!!m.combines?.length && (
              <section className="asec" style={{ padding: 0 }}>
                <h2 className="h2">See also</h2>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {m.combines.map(mechanismById).filter(x => x !== undefined).map(x => <a key={x.id} className="seechip" href={`#/mechanisms/${x.id}`}><Dot color={CAT_COLOR[x.cat]} />{x.name}</a>)}
                </div>
              </section>
            )}
            <section className="asec" style={{ padding: 0 }}>
              <h2 className="h2">Built with</h2>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{parts.map(b => <a key={b.key} className="parttag" href={libraryHref(b)}>{b.qty > 1 ? `${b.qty} × ` : ""}{b.name}</a>)}</div>
            </section>
          </aside>
        </Split>
      </div>
    </>
  );
}

/** Build a mechanism's model step by step. */
function MechBuild({ model }: { model: Model }) {
  const steps = model.project.steps.map((s, i) => ({ s, i })).filter(x => x.i > 0 && x.i <= model.step && !x.s.tray && !x.s.program);
  const [k, setK] = useState(0);
  const step = steps[Math.min(k, steps.length - 1)];
  const [applied, setApplied] = useState(false);
  useEffect(() => setApplied(false), [step.i]);
  const world = useMemo(() => new World(model.project, applied ? step.i : step.i - 1), [model, step.i, applied]);
  const parts = useMemo(() => partsOf(model, [step.i]), [model, step.i]);
  return (
    <>
      <div style={{ flex: 1, position: "relative", background: "var(--canvas)", minHeight: 0 }}>
        <AppliedCheck on={applied} onChange={setApplied} />
        {parts.length > 0 && (
          <div className="addedpanel" aria-label="Parts in this step" style={{ top: 12 }}>
            <span className="eyebrow">{applied ? "Added in this step" : "This step adds"}</span>
            {parts.map(p => <div key={p.key} className="addedrow"><span className="tthumb"><Thumb part={p} /></span><span className="nm">{p.name}</span><span className="mono q">×{p.qty}</span></div>)}
          </div>
        )}
        <div className="viewport">
          <Stage camera={model.camera} resetKey={model.project.id + ":build"} shadowSize={50}>
              <ModelView world={world} highlight={applied} options={{ future: applied ? undefined : step.i }} />
          </Stage>
        </div>
      </div>
      <div className="buildbar">
        <button className="btn" disabled={k === 0} onClick={() => setK(k - 1)} aria-label="Previous step"><Icon name="back" size={14} /></button>
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
          <span className="id">STEP {stepNo(k + 1)} OF {steps.length}</span>
          <b style={{ fontWeight: 600 }}>{step.s.title}</b>
          <span className="muted" style={{ fontSize: 12 }}>{step.s.goal}</span>
          <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {parts.map(p => <span key={p.key} className="kchip"><span className="tthumb" style={{ width: 28, height: 22 }}><Thumb part={p} /></span>{p.qty > 1 ? `${p.qty} × ` : ""}{p.name}</span>)}
          </span>
        </div>
        <button className="btn primary" disabled={k >= steps.length - 1} onClick={() => setK(k + 1)}>Next <Icon name="arrow" size={14} width={2} /></button>
      </div>
    </>
  );
}
