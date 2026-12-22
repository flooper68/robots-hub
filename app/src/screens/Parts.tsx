import { Split } from "../components/Split";
import { useMemo, useState } from "react";
import { Bar, Dot, Icon, Seg, StatusIcon } from "../components/ui";
import { CAT_COLOR, mechanismById } from "../library/mechanisms";
import { PART_CATS, partInfo, partSize, type PartCat } from "../library/parts";
import { KIT, type KitItem } from "../library/kit";
import { CATALOG_SAMPLES, PartView, partLdraw, partName, trayRotation } from "../parts/catalog";
import { useProgress } from "../progress";
import { partKey } from "../projects/bom";
import type { PartRef } from "../projects/types";
import { ConnectorOverlay } from "../scene/Connectors";
import { Stage } from "../scene/Stage";
import { Fitted, Thumb, usePartReady } from "../scene/Thumbs";
import { useStore } from "../state";
import { project, RobotCrumb, stepNo } from "./common";

interface Item extends PartRef {
  /** Route key: the robot's part key when the robot uses it, else "kit:<ldraw>:<colour>". */
  key: string;
  name: string;
  /** How many the robot uses (0 = not in this build). */
  qty: number;
  /** The robot's part this is (for "used in" and the kit checklist). */
  usedKey?: string;
  inSet?: KitItem["qty"];
  cat: PartCat;
  noModel?: boolean;
}

/** The whole set (core + expansion), each element matched to the robot's parts where it uses it. */
function useItems(): Item[] {
  const pr = useProgress(project);
  return useMemo(() => {
    const items: Item[] = [];
    const matched = new Set<string>();
    for (const k of KIT) {
      const e = pr.parts.find(p => { const l = partLdraw(p); return l.ids.includes(k.ldraw) && (l.code === undefined || l.code === k.code); });
      const primary = e && partLdraw(e).ids[0] === k.ldraw && !matched.has(e.key);
      if (e && primary) matched.add(e.key);
      items.push({
        ...(primary ? { part: e!.part, args: e!.args } : { part: "ld", args: { id: k.ldraw, code: k.code, hex: k.hex, name: k.name, cat: k.category } }),
        key: primary ? e!.key : `kit:${k.ldraw}:${k.code}`,
        name: k.color && k.category !== "Electronics" && !/^(multi|n\/a)/i.test(k.color) ? `${k.name} (${k.color.toLowerCase()})` : k.name,
        qty: e?.qty ?? 0, usedKey: e?.key, inSet: k.qty, cat: k.category as PartCat, noModel: !k.ldraw,
      });
    }
    // robot parts the set list doesn't have (or no set list yet)
    for (const p of pr.parts) if (!items.some(i => i.usedKey === p.key)) items.push({ ...p, usedKey: p.key, cat: partInfo(p).cat });
    if (!KIT.length) for (const s of CATALOG_SAMPLES) {
      const key = partKey(s);
      if (!items.some(i => i.key === key)) items.push({ part: s.part, args: s.args, key, name: partName(s), qty: 0, cat: partInfo(s).cat });
    }
    return items;
  }, [pr.parts]);
}

function PartsHeader({ tab, right }: { tab: "lib" | "check"; right: React.ReactNode }) {
  const pr = useProgress(project);
  const miss = pr.parts.length - pr.readyParts;
  return (
    <header className="header">
      {tab === "check" ? <RobotCrumb here="Parts list" /> : <span className="title">All parts</span>}
      <span className="sub">{tab === "check" ? `${pr.readyParts} of ${pr.parts.length} ready` : "Everything in the core and expansion sets"}</span>
      {tab === "check" && miss > 0 && <span className="pill-red">{miss} missing</span>}
      <div className="right">{right}</div>
    </header>
  );
}

/** Parts library: categories, search, and one part in 3D with what it's for. */
export function PartsLibrary({ selected }: { selected?: string }) {
  const pr = useProgress(project);
  const items = useItems();
  const [cat, setCat] = useState<"All" | PartCat>("All");
  const [q, setQ] = useState("");
  const [onlyUsed, setOnlyUsed] = useStore("parts:onlyUsed", false);
  const [showConn, setShowConn] = useState(false);
  const sel = items.find(i => i.key === selected) ?? items.find(i => i.part === "rack") ?? items[0];
  const match = (i: Item) => {
    const s = q.trim().toLowerCase();
    return (cat === "All" || i.cat === cat) && (!onlyUsed || i.qty > 0)
      && (!s || `${i.name} ${i.cat} ${i.args?.id ?? ""} ${partInfo(i).desc}`.toLowerCase().includes(s));
  };
  const list = items.filter(match);
  const info = partInfo(sel);
  const used = sel.usedKey ? pr.usedIn(sel.usedKey) : [];
  const loaded = usePartReady(sel);
  const size = partSize(sel);
  return (
    <>
      <PartsHeader tab="lib" right={
        <label className="search" style={{ width: 260 }}><Icon name="search" size={14} width={2} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search parts…" aria-label="Search parts" /></label>
      } />
      <div className="content"><Split id="parts:cats" side="start" initial={176} min={140} max={300}>
        <nav className="pane catnav" aria-label="Categories">
          {(["All", ...PART_CATS.filter(c => items.some(i => i.cat === c))] as const).map(c => (
            <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}>
              {c === "All" ? "All parts" : c}<span className="count">{items.filter(i => c === "All" || i.cat === c).length}</span>
            </button>
          ))}
          <hr />
          <label className="checkline" style={{ padding: "4px 8px", fontSize: 12 }}>
            <input type="checkbox" checked={onlyUsed} onChange={e => setOnlyUsed(e.target.checked)} />Used in the {project.name.toLowerCase()}
          </label>
        </nav>
        <Split id="parts:detail" initial={330} min={260} max={620}><div className="pane" style={{ padding: 14 }}>
          {list.length === 0 ? (
            <div className="empty"><b>No parts match “{q}”</b><span>Try a shorter word, or clear the category filter.</span></div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10 }}>
              {list.map(i => {
                const m = !!(i.usedKey && pr.missing[i.usedKey]);
                const u = i.usedKey ? pr.usedIn(i.usedKey) : [];
                return (
                  <a key={i.key} className="card" aria-current={i.key === sel.key ? "true" : undefined} href={`#/parts/${encodeURIComponent(i.key)}`}>
                    <div className="img" style={{ height: 104 }}>{i.noModel ? <span className="muted" style={{ fontSize: 11 }}>No 3D model</span> : <Thumb part={i} />}</div>
                    <div className="bd">
                      <span className="n">{i.name}</span>
                      <span className="m">
                        {m ? <><Dot color="var(--red)" /><span style={{ color: "var(--red-ink)" }}>Missing from your kit</span></>
                          : u.length ? <><Dot color="var(--blue)" />Used in the {project.name.toLowerCase()} ×{i.qty}</>
                          : <><Dot color="var(--faint)" />Not in this build</>}
                      </span>
                    </div>
                  </a>
                );
              })}
            </div>
          )}
        </div>
        <aside className="pane" style={{ display: "flex", flexDirection: "column" }} aria-live="polite">
          <div style={{ height: 220, flex: "none", background: "var(--canvas)", borderBottom: "1px solid var(--line)", position: "relative" }}>
            <div className="toolbar3d" style={{ left: 8, top: 8 }}>
              <button className="btn" aria-pressed={showConn} onClick={() => setShowConn(!showConn)} style={{ height: 26 }}>Connectors</button>
            </div>
            <div className="viewport">
              <Stage camera={{ pos: [10, 9, 14], target: [0, 1.5, 0] }} resetKey={sel.key} shadowSize={30}>
                  {loaded && <Fitted key={sel.key} rot={trayRotation(sel)} margin={1.05}>
                    <PartView part={sel.part} args={sel.args} />
                    {showConn && <ConnectorOverlay part={sel} />}
                  </Fitted>}
              </Stage>
            </div>
          </div>
          <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span className="eyebrow">{info.cat}</span>
              <h1 className="h1p">{sel.name}</h1>
              <p className="body">{info.desc}</p>
            </div>
            <div className="callout"><span className="clbl">How to use it</span><span className="tx">{info.tip}</span></div>
            <dl className="dl" style={{ gridTemplateColumns: "92px 1fr", alignItems: "start" }}>
              {size && <><dt>Size</dt><dd>{size}</dd></>}
              <dt>Connects to</dt><dd>{info.connects}</dd>
              {sel.inSet && <><dt>In the set</dt><dd>{[sel.inSet.core && `${sel.inSet.core} in the core set`, sel.inSet.expansion && `${sel.inSet.expansion} in the expansion set`].filter(Boolean).join(" · ")}</dd></>}
              <dt>Used in</dt><dd style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{used.length ? used.map(l => <a key={l} className="lessonchip" href={`#/play/${l}`}>Step {l}</a>) : <span className="muted">Not in this build</span>}{sel.qty > 0 && <span className="muted" style={{ fontSize: 12, alignSelf: "center" }}>×{sel.qty}</span>}</dd>
              {info.mechanisms && <><dt>Mechanism</dt><dd style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{info.mechanisms.map(id => { const m = mechanismById(id)!; return <a key={id} className="chip lg" href={`#/mechanisms/${id}`}><Dot color={CAT_COLOR[m.cat]} />{m.name}</a>; })}</dd></>}
            </dl>
          </div>
        </aside>
      </Split></Split></div>
    </>
  );
}

/** What you have and what's missing, and which lessons that blocks. */
export function PartsChecklist() {
  const pr = useProgress(project);
  const [filter, setFilter] = useState<"all" | "missing" | "ready">("all");
  const ports = (key: string) => [...new Set(project.placements.filter(p => partKey(p) === key && p.args?.port).map(p => p.args!.port as string))];
  const rows = pr.parts.filter(p => filter === "all" || (filter === "missing") === !!pr.missing[p.key]);
  const pct = Math.round((pr.readyParts / Math.max(1, pr.parts.length)) * 100);
  return (
    <>
      <PartsHeader tab="check" right={<Seg label="Show" value={filter} onChange={setFilter} options={[["all", "All"], ["missing", "Missing"], ["ready", "Ready"]]} />} />
      <div className="content"><Split id="checklist" initial={300} min={240} max={560}>
        <div className="pane">
          <div className="trow thead"><span /><span>Part</span><span>Qty</span><span>Port</span><span>Used in step</span></div>
          {rows.length === 0 && <div className="empty"><b>Nothing missing</b><span>You have every part for the whole {project.name.toLowerCase()}.</span></div>}
          {PART_CATS.map(c => {
            const rs = rows.filter(r => partInfo(r).cat === c);
            if (!rs.length) return null;
            return (
              <div key={c}>
                <div className="grouphead">{c} <span className="n">{rs.length}</span></div>
                {rs.map(r => {
                  const m = !!pr.missing[r.key];
                  return (
                    <label key={r.key} className={"trow" + (m ? " miss" : "")}>
                      <input type="checkbox" checked={!m} onChange={e => pr.setMissing(r.key, !e.target.checked)} aria-label={`Have ${r.name}`} />
                      <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                        <span className="tthumb"><Thumb part={r} /></span>
                        <span style={{ fontWeight: 500, color: m ? "var(--red-ink)" : undefined }}>{r.name}</span>
                        {m && <span className="pill-red">Missing</span>}
                      </span>
                      <span className="mono">{r.qty}</span>
                      <span className="mono">{ports(r.key).join(" ") || "—"}</span>
                      <span style={{ display: "flex", gap: 4 }}>{pr.usedIn(r.key).map(l => <a key={l} className="lessonchip sm" href={`#/play/${l}`}>{l}</a>)}</span>
                    </label>
                  );
                })}
              </div>
            );
          })}
        </div>
        <aside className="pane" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}><h2 className="h2">Overall</h2><span className="muted" style={{ fontSize: 12 }}>{pr.readyParts} of {pr.parts.length} ready</span></div>
            <Bar pct={pct} thick color="var(--blue)" />
          </div>
          <div>
            <span className="eyebrow">Steps waiting for a part</span>
            {(() => {
              const blocked = pr.parts.filter(p => pr.missing[p.key]).flatMap(p => pr.usedIn(p.key).map(st => ({ st, p })));
              if (!blocked.length) return <p className="muted" style={{ fontSize: 12, marginTop: 6 }}>None: you can build every step.</p>;
              return blocked.map(({ st, p }) => (
                <a key={st + p.key} href={`#/play/${st}`} className="readyrow">
                  <StatusIcon s="missing" />
                  <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                    <span><span className="mono muted" style={{ fontSize: 11 }}>{stepNo(st)}</span> {project.steps[st].title}</span>
                    <span style={{ fontSize: 12, color: "var(--red-ink)" }}>Needs {p.name.toLowerCase()}</span>
                  </span>
                  <span className="muted">→</span>
                </a>
              ));
            })()}
          </div>
          <div className="callout">
            <span className="clbl">Missing a part?</span>
            <span className="tx">Use the closest size you have: one hole longer or shorter almost never matters. No gear rack? A string wound onto an axle on motor C also lifts the carriage, but the forks slide back down when the motor stops.</span>
          </div>
        </aside>
      </Split></div>
    </>
  );
}
