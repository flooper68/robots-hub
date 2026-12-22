import { useEffect, useMemo, useRef, useState } from "react";
import { Split } from "../components/Split";
import { Icon, PORT_COLOR } from "../components/ui";
import type { V3 } from "../projects/types";
import { ModelView } from "../scene/ModelView";
import { Stage } from "../scene/Stage";
import { World } from "../sim/World";
import { programStep, project, RobotCrumb, stepNo } from "./common";

/** A named piece of a model: which placements it is, and what it does. */
export interface Piece { ref: string; name: string; group: string; job: string; port?: string; device?: string; members: Set<number>; step?: number }

/**
 * A model, named piece by piece: a filterable list beside the 3D view. Point
 * at a part or a row to select it; the rest dims while the pointer is on the model.
 */
const NOTHING = new Set<number>();

export function AnatomyView({ id, world, pieces, camera, selected, onSelect, compact }: {
  id: string; world: World; pieces: Piece[]; camera: { pos: V3; target: V3 }; selected: string; onSelect: (ref: string) => void; compact?: boolean;
}) {
  const [q, setQ] = useState("");
  const [hoverModel, setHoverModel] = useState(false);
  const [hoverList, setHoverList] = useState(false);
  /** In the 3D view, is the pointer on a part (or on empty space)? */
  const [onPart, setOnPart] = useState(false);
  const sel = pieces.find(c => c.ref === selected) ?? pieces[0];
  const s = q.trim().toLowerCase();
  const list = pieces.filter(c => !s || `${c.name} ${c.ref} ${c.port ? "port " + c.port : ""} ${c.device ?? ""}`.toLowerCase().includes(s));
  const groups = [...new Set(list.map(c => c.group))];
  const listRef = useRef<HTMLDivElement>(null);
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === "INPUT") return;
    const i = list.findIndex(c => c.ref === sel.ref);
    if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); onSelect(list[Math.min(list.length - 1, i + 1)].ref); }
    if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); onSelect(list[Math.max(0, i - 1)].ref); }
  };
  useEffect(() => { listRef.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.scrollIntoView({ block: "nearest" }); }, [sel]);
  const onHover = (i: number | null) => {
    const c = i === null ? undefined : pieces.find(c => c.members.has(i));
    setOnPart(!!c);
    if (c && c.ref !== sel.ref) onSelect(c.ref);
  };
  // pointing at empty space in the 3D view: nothing is highlighted
  const none = hoverModel && !onPart;
  return (
    <Split id={`anatomy:${compact ? "c" : "f"}`} side="start" initial={compact ? 220 : 360} min={220} max={560}>
      <div style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}>
        <div style={{ height: 44, display: "flex", alignItems: "center", padding: "0 12px", borderBottom: "1px solid var(--row-line)", flex: "none" }}>
          <label className="search" style={{ flex: 1, border: "none", padding: 0 }}><Icon name="search" size={14} width={2} />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Filter by name or port…" aria-label="Filter components" /></label>
        </div>
        <div className="pane" ref={listRef} tabIndex={0} onKeyDown={onKey} style={{ flex: 1, outline: "none" }} aria-label="Components"
          onPointerEnter={() => setHoverList(true)} onPointerLeave={() => setHoverList(false)} onFocus={() => setHoverList(true)} onBlur={() => setHoverList(false)}>
          {list.length === 0 && <div className="empty"><b>No components match “{q}”.</b></div>}
          {groups.map(g => (
            <div key={g}>
              <div className="grouphead" style={{ marginTop: 4 }}>{g}</div>
              {list.filter(c => c.group === g).map(c => (
                <button key={c.ref} className="row" aria-pressed={c.ref === sel.ref} onClick={() => onSelect(c.ref)} onMouseEnter={() => onSelect(c.ref)}
                  style={{ gridTemplateColumns: "52px minmax(0,1fr) auto", padding: "0 16px", height: 36, gap: 8 }}>
                  <span className="id">{c.ref}</span>
                  <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.name}</span>
                  {c.port ? <span className="chip"><span className="dot" style={{ background: PORT_COLOR[c.port] }} />Port {c.port}</span> : <span />}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="listhint"><span className="kbd">↑</span><span className="kbd">↓</span> move <span style={{ marginLeft: "auto" }}>when the list is focused</span></div>
      </div>
      <Split id={`anatomy:${compact ? "c" : "f"}:detail`} dir="v" initial={compact ? 120 : 150} min={90} max={360}>
        <div className="canvasbox" style={{ flex: 1, margin: "12px 12px 0", minHeight: 0 }} onPointerEnter={() => setHoverModel(true)} onPointerLeave={() => { setHoverModel(false); setOnPart(false); }}>
          <div className="ov">3D · point at a part</div>
          <div className="toolbar3d" style={{ left: "auto", right: 10 }}>
          </div>
          <div className="viewport">
            <Stage camera={camera} resetKey={id}>
                <ModelView world={world} labels={false} options={{ select: none ? NOTHING : sel.members, focus: (hoverModel && !none) || hoverList, onHover }} />
            </Stage>
          </div>
        </div>
        <div className="pane" style={{ padding: "12px 16px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
          <span className="id" style={{ fontSize: 12 }}>{sel.ref}</span>
          <h2 className="h1p">{sel.name}</h2>
          <p style={{ fontSize: 14, lineHeight: 1.55, color: "var(--text-2)", maxWidth: 560 }}>{sel.job}</p>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <span className="kchip"><span className="muted">Module</span>{sel.group}</span>
            {sel.device && <span className="kchip"><span className="muted">Device</span>{sel.device}</span>}
            {sel.port && <span className="kchip"><span className="muted">Port</span><span className="dot" style={{ background: PORT_COLOR[sel.port] }} />{sel.port}</span>}
            {sel.step !== undefined && <a className="kchip" href={`#/play/${sel.step}`}>Added in step {stepNo(sel.step)} →</a>}
          </div>
        </div>
      </Split>
    </Split>
  );
}

/** The finished forklift, named piece by piece. */
export function Anatomy({ selected }: { selected?: string }) {
  const world = useMemo(() => new World(project, programStep() - 1), [project]); // eslint-disable-line react-hooks/exhaustive-deps
  const pieces = useMemo<Piece[]>(() => project.components.map(c => {
    const members = new Set(project.placements.map((p, i) => (c.match(p, i) ? i : -1)).filter(i => i >= 0));
    return { ...c, members, step: Math.min(...[...members].map(i => project.placements[i].step)) };
  }), [project]); // eslint-disable-line react-hooks/exhaustive-deps
  const sel = selected ?? pieces.find(c => c.port === "C")?.ref ?? pieces[0].ref;
  return (
    <>
      <header className="header">
        <RobotCrumb here="Anatomy" />
        <span className="sub">{pieces.length} components of the {project.name.toLowerCase()}</span>
      </header>
      <div className="content">
        <AnatomyView id="forklift" world={world} pieces={pieces} camera={project.camera} selected={sel} onSelect={ref => location.replace(`#/anatomy/${ref}`)} />
      </div>
    </>
  );
}
