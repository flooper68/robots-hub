import { Split } from "../components/Split";
import { useState } from "react";
import { DeployToHubButton, HubConnectPill } from "../components/HubBar";
import { Dot, Icon, StatusIcon, type Status } from "../components/ui";
import { useSpikeHub } from "../hub/spike";
import type { ProgramDef } from "../projects/types";
import { readStore, useStore } from "../state";
import { ModelPreview, programCamera, programStep, project, RobotCrumb } from "./common";

export const TYPE_COLOR: Record<ProgramDef["type"], string> = { Program: "#C2610C", Challenge: "#B42318", Sandbox: "#5F636B" };
/** Kept for older imports: the current robot's programming step and camera. */
export { programStep, programCamera } from "./common";

export function useProgramStatus(id: string) { return useStore<Status>(`prog:${id}`, "todo"); }

/** Program stage: the programs to write, one selected and described on the right. */
export function Programs() {
  const [sel, setSel] = useState(project.programs[0].id);
  const p = project.programs.find(x => x.id === sel)!;
  const savedCode = readStore<string>(`code:${p.id}`, p.code);
  const hub = useSpikeHub();
  const statuses = Object.fromEntries(project.programs.map(x => [x.id, readStatus(x.id)]));
  const done = Object.values(statuses).filter(s => s === "done").length;
  return (
    <>
      <header className="header">
        <RobotCrumb here="Program" />
        <span className="sub">{done} of {project.programs.length} programs done</span>
        <div className="right">
          <HubConnectPill />
        </div>
      </header>
      <div className="content"><Split id="program" initial={380} min={300} max={640}>
        <div className="pane">
          <div className="grouphead">Programs <span className="n">{project.programs.length}</span></div>
          {project.programs.map(x => {
            return (
              <button key={x.id} className="row" aria-pressed={x.id === sel} onClick={() => setSel(x.id)} style={{ gridTemplateColumns: "18px minmax(40px, auto) minmax(0,1fr) auto", minHeight: 64 }}>
                <StatusIcon s={statuses[x.id]} />
                <span className="id" style={{ fontSize: 12, whiteSpace: "nowrap" }}>{x.id}</span>
                <span style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                  <span className="t">{x.title}</span>
                  <span className="d">{x.desc}</span>
                </span>
                <span className="chip lg"><Dot color={TYPE_COLOR[x.type]} />{x.type}</span>
              </button>
            );
          })}
        </div>

        <aside className="pane" style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ height: 210, flex: "none", background: "var(--canvas)", borderBottom: "1px solid var(--line)", position: "relative" }}>
            <ModelPreview step={programStep()} atStart showProps camera={programCamera()} options={{}} />
          </div>
          <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 14, flex: 1 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}><span className="id" style={{ fontSize: 12 }}>{p.id}</span><span className="chip"><Dot color={TYPE_COLOR[p.type]} />{p.type}</span></div>
            <h1 className="h1p">{p.title}</h1>
            <div className="goalbox"><span className="eyebrow">Goal</span><span>{p.goal}</span></div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span className="eyebrow" style={{ marginBottom: 4 }}>You will use</span>
              {p.uses.map(u => <div key={u.sig} className="userow"><code>{u.sig}</code><span>{u.desc}</span></div>)}
            </div>
            <div className="prog-actions">
              <a className="btn primary lg" href={`#/code/${p.id}`} style={{ flex: 1 }}><Icon name="program" size={14} width={2} />{statuses[p.id] === "progress" ? "Continue in editor" : "Open in editor"}</a>
              <DeployToHubButton code={savedCode} size="lg" variant="accent" />
            </div>
            {hub.state === "uploading" && (
              <div className="prog-hub-status">
                <span>Uploading to slot {hub.slot}… {Math.round(hub.uploadProgress * 100)}%</span>
                <span className="bar thick"><span style={{ width: `${Math.round(hub.uploadProgress * 100)}%`, background: "var(--blue)" }} /></span>
              </div>
            )}
            {hub.programRunning && (
              <div className="callout" style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <span className="tx" style={{ fontSize: 12 }}>Running on <b>{hub.name || "hub"}</b> (slot {hub.slot}).</span>
                <a className="linkbtn" href="#/controller">Controller →</a>
              </div>
            )}
          </div>
        </aside>
      </Split></div>
    </>
  );
}

function readStatus(id: string): Status { return readStore<Status>(`prog:${id}`, "todo"); }
