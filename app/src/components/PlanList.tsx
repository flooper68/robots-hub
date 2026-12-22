import { useEffect, useRef, useState } from "react";
import { fileName, MAX_BYTES, PlanFileError, readPlans } from "../plans/file";
import { emptyPlan, LIMITS, projectToPlan, type Plan } from "../plans/plan";
import { addPlans, deletePlan, exportText, freeName, planById, projectOf, savePlan, withCode } from "../plans/store";
import { PROJECTS } from "../projects";
import type { Project } from "../projects/types";
import { buildSteps } from "../progress";
import { ModelThumb } from "../scene/Thumbs";
import { toast } from "./Toasts";
import { Icon } from "./ui";

// --- shared by every place that shows a plan ----------------------------------------------
const shown = (r: Project) => r.placements.filter(p => !p.prop && p.part !== "cable" && !r.steps[p.step]?.program);
/** Its picture is drawn again when the plan changes. */
export function modelKey(r: Project) { const plan = planById(r.id); return `robot:${r.id}${plan ? ":" + plan.updated : ""}`; }
export const RobotThumb = ({ robot }: { robot: Project }) => shown(robot).length
  ? <ModelThumb id={modelKey(robot)} placements={shown(robot)} /> : <span className="nothumb"><Icon name="model" size={26} width={1.2} /></span>;

export function saveFile(plans: Plan[]) {
  const url = URL.createObjectURL(new Blob([exportText(plans)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url; a.download = plans.length === 1 ? fileName(plans[0].name, !!plans[0].mech) : plans.every(p => p.mech) ? "mechanisms.json" : "robot-plans.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  toast(`Exported ${plans.length === 1 ? `“${plans[0].name}”` : `${plans.length} ${plans.every(p => p.mech) ? "mechanisms" : "plans"}`} as ${a.download}.`);
}
export const NOT_SAVED = "This browser didn't save it. It will be gone when you close the tab, so export it to a file.";
export const copyOf = (plan: Plan) => { const { plans, saved } = addPlans([withCode(plan)]); if (!saved) toast(NOT_SAVED, { bad: true }); return plans[0]; };
export function removePlan(plan: Plan) { const undo = deletePlan(plan.id); toast(`Deleted “${plan.name}”.`, { undo }); }

type Kind = "robots" | "mechanisms";
const kindOf = (p: Plan): Kind => (p.mech ? "mechanisms" : "robots");
/** Read files into this browser. One file can hold both kinds, and each goes to its own page. */
async function take(files: File[], here: Kind, onError: (m: string | null) => void) {
  onError(null);
  const errors: string[] = [];
  let added: Plan[] = [], saved = true;
  for (const f of files) {
    try {
      if (f.size > MAX_BYTES) throw new PlanFileError("The file is too big to be one of ours.");
      const r = addPlans(readPlans(await f.text()));
      added = [...added, ...r.plans]; saved &&= r.saved;
    } catch (e) { errors.push(`${f.name}: ${e instanceof PlanFileError ? e.message : "The file can't be read."}`); }
  }
  if (errors.length) onError(errors.join("\n"));
  const away = added.filter(p => kindOf(p) !== here);
  const where = !away.length ? "" : away.length === added.length ? ` ${away.length > 1 ? "They are" : "It is"} on the ${here === "robots" ? "Mechanisms" : "Robots"} page.` : ` ${away.map(p => `“${p.name}”`).join(", ")} ${away.length > 1 ? "are" : "is"} on the ${here === "robots" ? "Mechanisms" : "Robots"} page.`;
  if (added.length) toast(saved ? `Imported ${added.map(p => `“${p.name}”`).join(", ")}.${where}` : NOT_SAVED, { bad: !saved });
}

/** Import: a button, and files dropped anywhere on the page. */
export function useImport(here: Kind) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  useEffect(() => {
    const files = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files");
    let depth = 0;
    const enter = (e: DragEvent) => { if (files(e)) { depth++; setOver(true); } };
    const leave = (e: DragEvent) => { if (files(e) && --depth <= 0) { depth = 0; setOver(false); } };
    const on = (e: DragEvent) => { if (files(e)) e.preventDefault(); };
    const drop = (e: DragEvent) => { if (!files(e)) return; e.preventDefault(); depth = 0; setOver(false); void take([...e.dataTransfer!.files], here, setError); };
    addEventListener("dragenter", enter); addEventListener("dragleave", leave); addEventListener("dragover", on); addEventListener("drop", drop);
    return () => { removeEventListener("dragenter", enter); removeEventListener("dragleave", leave); removeEventListener("dragover", on); removeEventListener("drop", drop); };
  }, [here]);
  return {
    open: () => input.current?.click(),
    ui: (
      <>
        <input ref={input} type="file" accept=".json,application/json" multiple hidden aria-label={here === "robots" ? "Plan files" : "Mechanism files"} onChange={e => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) void take(f, here, setError); }} />
        {over && <div className="droparea"><div><Icon name="import" size={22} />Drop a {here === "robots" ? "plan" : "mechanism"} file to import it</div></div>}
      </>
    ),
    error: error && (
      <div className="callout err importerr" role="alert">
        <span style={{ whiteSpace: "pre-line" }}>{error}</span>
        <button className="linkbtn" onClick={() => setError(null)}>Dismiss</button>
      </div>
    ),
  };
}

const NOTHING = "", HUB = "hub";
/** Name it, and choose what it starts from. */
export function NewPlan({ onClose, from }: { onClose: () => void; from?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [start, setStart] = useState(from ?? NOTHING);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); d.addEventListener("close", onClose); return () => d.removeEventListener("close", onClose); }, [onClose]);
  const robot = PROJECTS.find(p => p.id === start);
  const suggestion = robot ? `My ${robot.name.toLowerCase()}` : "My robot";
  const create = (e: React.FormEvent) => {
    e.preventDefault();
    const title = freeName(name.trim() || suggestion);
    const plan = robot ? projectToPlan(robot, title) : emptyPlan(title);
    if (start === HUB) { plan.steps[0].title = "Hub"; plan.parts = [{ part: "hub", pos: [0, 2, 0], step: 0 }]; }
    if (!savePlan(plan)) toast(NOT_SAVED, { bad: true });
    location.hash = `#/edit/${plan.id}`;
  };
  const choice = (id: string, title: string, note: string, picture: React.ReactNode) => (
    <label key={id} className={"startcard" + (start === id ? " on" : "")}>
      <input type="radio" name="start" checked={start === id} onChange={() => setStart(id)} />
      <span className="img">{picture}</span>
      <span className="n">{title}</span><span className="l">{note}</span>
    </label>
  );
  return (
    <dialog ref={ref} className="partdialog newplan" aria-labelledby="newplan-title" onClick={e => { if (e.target === ref.current) ref.current?.close(); }}>
      <form onSubmit={create}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <h2 className="h1p" id="newplan-title" style={{ flex: 1 }}>New plan</h2>
          <button type="button" className="btn ghost" style={{ padding: "0 6px" }} onClick={() => ref.current?.close()} aria-label="Close"><Icon name="close" /></button>
        </div>
        <label className="field"><span>Name</span><input className="input" autoFocus value={name} maxLength={LIMITS.name} placeholder={suggestion} onChange={e => setName(e.target.value)} /></label>
        <fieldset className="startgrid">
          <legend className="fieldlabel">Start from</legend>
          {choice(NOTHING, "Nothing", "An empty table", <span className="nothumb"><Icon name="plus" size={24} width={1.4} /></span>)}
          {choice(HUB, "The hub", "One part, lying flat", <ModelThumb id="start:hub" placements={[{ part: "hub", pos: [0, 2, 0], step: 0 }]} />)}
          {PROJECTS.map(p => choice(p.id, p.name, `A copy, ${buildSteps(p).length} steps`, <RobotThumb robot={p} />))}
        </fieldset>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button type="button" className="btn tool" onClick={() => ref.current?.close()}>Cancel</button>
          <button className="btn primary tool">Create plan</button>
        </div>
      </form>
    </dialog>
  );
}

/** What you can do with something you made: edit, export, duplicate, delete. */
export function PlanActions({ plan }: { plan: Plan }) {
  return (
    <span className="rowactions">
      <a className="btn" href={`#/edit/${plan.id}`} aria-label={`Edit ${plan.name}`}><Icon name="pencil" size={13} />Edit</a>
      <button className="btn sqs" onClick={() => saveFile([plan])} title="Export to a file" aria-label={`Export ${plan.name} to a file`}><Icon name="export" size={14} /></button>
      <button className="btn sqs" onClick={() => toast(`Made “${copyOf(plan).name}”.`)} title="Duplicate" aria-label={`Duplicate ${plan.name}`}><Icon name="copy" size={14} /></button>
      <button className="btn sqs" onClick={() => removePlan(plan)} title="Delete" aria-label={`Delete ${plan.name}`}><Icon name="trash" size={14} /></button>
    </span>
  );
}

/** One plan in the list of robots. */
export function PlanRow({ plan }: { plan: Plan }) {
  const r = projectOf(plan), empty = !plan.parts.length;
  const n = plan.parts.filter(p => p.part !== "cable").length;
  return (
    <div className="robotrow planrow">
      <span className="img"><RobotThumb robot={r} /></span>
      <span style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
        <a className="planlink" href={empty ? `#/edit/${plan.id}` : `#/robot/${plan.id}`}>{plan.name}</a>
        <span className="body" style={{ fontSize: 13 }}>{empty ? "No parts yet." : r.blurb}</span>
        <span style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
          <span className="chip">{plan.steps.length} step{plan.steps.length === 1 ? "" : "s"}</span>
          <span className="chip">{n} part{n === 1 ? "" : "s"}</span>
          <span className="chip">{r.time}</span>
        </span>
      </span>
      <PlanActions plan={plan} />
    </div>
  );
}
