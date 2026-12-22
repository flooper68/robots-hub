import { useEffect, useRef, useState } from "react";
import { mechanismToPlan, motorOnFrame } from "../library/copy";
import { CATS, CAT_COLOR, MECHANISMS, mechanismById, type Cat } from "../library/mechanisms";
import { modelOf } from "../library/models";
import { emptyMechanism, LIMITS, type Plan } from "../plans/plan";
import { freeName, projectOf, savePlan } from "../plans/store";
import type { V3 } from "../projects/types";
import { ModelThumb } from "../scene/Thumbs";
import { NOT_SAVED, PlanActions } from "./PlanList";
import { toast } from "./Toasts";
import { Dot, Icon } from "./ui";

const lookFrom = ({ pos, target }: { pos: V3; target: V3 }): V3 => [pos[0] - target[0], pos[1] - target[1], pos[2] - target[2]];
/** "My gear train", but "My Watt's linkage": a person's name keeps its capital. */
export const myName = (name: string) => `My ${/'s /.test(name) ? name : name[0].toLowerCase() + name.slice(1)}`;

/** The picture of one from the library. */
export function MechanismPicture({ id }: { id: string }) {
  const model = modelOf(id)!;
  return <ModelThumb id={id} dir={lookFrom(model.camera)} placements={model.project.placements.filter(p => !p.prop && p.part !== "cable" && p.step <= model.step)} />;
}
/** Its picture, drawn again when it changes. */
export function MechanismThumb({ plan }: { plan: Plan }) {
  const robot = projectOf(plan);
  if (!plan.parts.length) return <span className="nothumb"><Icon name="mechanisms" size={26} width={1.2} /></span>;
  return <ModelThumb id={`mech:${plan.id}:${plan.updated}`} dir={lookFrom(robot.camera)} placements={robot.placements.filter(p => p.part !== "cable")} />;
}

/** One of your own, among the library's cards. */
export function MechanismCard({ plan }: { plan: Plan }) {
  const mech = plan.mech!, empty = !plan.parts.length;
  return (
    <div className="card owncard">
      <div className="img" style={{ height: 150 }}><MechanismThumb plan={plan} /></div>
      <div className="bd">
        <span className="n"><a className="planlink" style={{ fontSize: 13 }} href={`#/${empty ? "edit" : "mechanisms"}/${plan.id}`}>{plan.name}</a></span>
        <span className="l">{empty ? "No parts yet." : plan.blurb || "A mechanism you made."}</span>
        <span className="m"><Dot color={CAT_COLOR[mech.cat]} />{mech.cat} · {mech.programs.length} program{mech.programs.length > 1 ? "s" : ""}</span>
      </div>
      <PlanActions plan={plan} />
    </div>
  );
}

type Start = "nothing" | "motor" | "copy";
/** Name it, say what kind it is, and choose what it starts from. */
export function NewMechanism({ onClose, cat: first }: { onClose: () => void; cat?: Cat }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [cat, setCat] = useState<Cat>(first ?? CATS[0]);
  const [start, setStart] = useState<Start>("motor");
  const [from, setFrom] = useState((MECHANISMS.find(m => m.cat === first) ?? MECHANISMS[0]).id);
  const [frame] = useState(motorOnFrame);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); d.addEventListener("close", onClose); return () => d.removeEventListener("close", onClose); }, [onClose]);
  const source = mechanismById(from)!;
  const suggestion = start === "copy" ? myName(source.name) : "My mechanism";
  const create = (e: React.FormEvent) => {
    e.preventDefault();
    const title = freeName(name.trim() || suggestion);
    const plan = start === "copy" ? mechanismToPlan(source, title) : emptyMechanism(title, cat, start === "motor" ? frame : []);
    if (!savePlan(plan)) toast(NOT_SAVED, { bad: true });
    location.hash = `#/edit/${plan.id}`;
  };
  const choice = (id: Start, title: string, note: string, picture: React.ReactNode) => (
    <label className={"startcard" + (start === id ? " on" : "")}>
      <input type="radio" name="start" checked={start === id} onChange={() => setStart(id)} />
      <span className="img">{picture}</span><span className="n">{title}</span><span className="l">{note}</span>
    </label>
  );
  return (
    <dialog ref={ref} className="partdialog newplan" aria-labelledby="newmech-title" onClick={e => { if (e.target === ref.current) ref.current?.close(); }}>
      <form onSubmit={create}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <h2 className="h1p" id="newmech-title" style={{ flex: 1 }}>New mechanism</h2>
          <button type="button" className="btn ghost" style={{ padding: "0 6px" }} onClick={() => ref.current?.close()} aria-label="Close"><Icon name="close" /></button>
        </div>
        <label className="field"><span>Name</span><input className="input" autoFocus value={name} maxLength={LIMITS.name} placeholder={suggestion} onChange={e => setName(e.target.value)} /></label>
        <fieldset className="startgrid">
          <legend className="fieldlabel">Start from</legend>
          {choice("motor", "A motor on a frame", "What most of the library starts from", <ModelThumb id="start:motor" placements={frame} />)}
          {choice("copy", "A copy", "One from the library, to change", <MechanismPicture id={from} />)}
          {choice("nothing", "Nothing", "An empty table", <span className="nothumb"><Icon name="plus" size={24} width={1.4} /></span>)}
        </fieldset>
        {start === "copy"
          ? <label className="field"><span>Copy of</span><select className="input" value={from} onChange={e => setFrom(e.target.value)}>{CATS.map(c => <optgroup key={c} label={c}>{MECHANISMS.filter(m => m.cat === c).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</optgroup>)}</select></label>
          : <label className="field"><span>Kind</span><select className="input" value={cat} onChange={e => setCat(e.target.value as Cat)}>{CATS.map(c => <option key={c}>{c}</option>)}</select></label>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button type="button" className="btn tool" onClick={() => ref.current?.close()}>Cancel</button>
          <button className="btn primary tool">Create mechanism</button>
        </div>
      </form>
    </dialog>
  );
}
