import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { saveFile } from "../components/PlanList";
import { Split } from "../components/Split";
import { clearToast, toast } from "../components/Toasts";
import { Icon, PlayIcon, PORT_COLOR, Seg } from "../components/ui";
import { phaseGears } from "../kinematics/phase";
import { checkPlan, type Problem } from "../plans/checks";
import { COLOURS, hasColour, nameOf, needsPort, PALETTE_PARTS, paletteCat, paletteCats, PORTS, sizesOf, SMALL } from "../plans/parts";
import { cameraFor, emptyStep, LIMITS, raise, starterProgram, writtenFor, type Plan, type PlanMechanism, type PlanPart, type PlanStep } from "../plans/plan";
import { fitAt, nearestSpot, nextConn, onTable, quatOf, rotOf, spotsFor, turned, worldConns, type Choice, type Fit, type Spot } from "../plans/snap";
import { savePlan } from "../plans/store";
import { CATS, type Cat } from "../library/mech/kit";
import { partKey } from "../projects/bom";
import type { PartRef, Placement, V3 } from "../projects/types";
import { EditScene, type Hit } from "../scene/EditStage";
import { Stage } from "../scene/Stage";
import { Thumb } from "../scene/Thumbs";
import { stepNo } from "./common";

const UP = new THREE.Vector3(0, 1, 0);
const round = (n: number) => Math.round(n * 1000) / 1000;

interface Held { ref: PartRef; /** the part being moved, by index */ from?: number }

/** Undo: whole plans, with typing in one field kept together. */
function useHistory(plan: Plan) {
  const past = useRef<Plan[]>([]), future = useRef<Plan[]>([]);
  const last = useRef({ tag: "", at: 0 });
  const [saved, setSaved] = useState(true);
  const own = useRef(plan), seen = useRef(plan), outside = useRef(0);
  const write = useCallback((p: Plan) => { own.current = { ...p, updated: Date.now() }; setSaved(savePlan(own.current)); }, []);
  // someone else changed it: an agent through the page's tools, or another tab. That can be undone here too.
  if (seen.current !== plan) {
    if (own.current !== plan && seen.current.id === plan.id) { past.current = [...past.current.slice(-99), seen.current]; future.current = []; last.current = { tag: "", at: 0 }; outside.current++; }
    seen.current = plan;
  }
  const change = useCallback((next: Plan, tag = "") => {
    const now = Date.now();
    if (!tag || tag !== last.current.tag || now - last.current.at > 1500) past.current = [...past.current.slice(-99), plan];
    last.current = { tag, at: now };
    future.current = [];
    write(next);
  }, [plan, write]);
  const step = (from: typeof past, to: typeof past) => () => {
    const p = from.current[from.current.length - 1];
    if (!p) return false;
    from.current = from.current.slice(0, -1);
    to.current = [...to.current, plan];
    last.current = { tag: "", at: 0 };
    write(p);
    return true;
  };
  return { change, saved, undo: step(past, future), redo: step(future, past), canUndo: past.current.length > 0, canRedo: future.current.length > 0, outside: outside.current };
}

/**
 * The plan editor: parts on the left, the model on its table in the middle, the
 * steps on the right. A part taken from the left is in your hand until it is put
 * somewhere, and it snaps to the holes and pins that would join it.
 */
export function Editor({ plan }: { plan: Plan }) {
  const { change, saved, undo, redo, canUndo, canRedo, outside } = useHistory(plan);
  const { parts, steps } = plan;
  const [step, setStep] = useState(() => Math.max(0, steps.length - 1));
  const at = Math.min(step, steps.length - 1);
  const [sel, setSel] = useState<number | null>(null);
  const picked = sel !== null && sel < parts.length ? sel : null;
  const [over, setOver] = useState<number | null>(null);
  const [marked, setMarked] = useState<number[] | null>(null);
  const [held, setHeld] = useState<Held | null>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [table, setTable] = useState(() => new THREE.Vector3());
  /** The pointer is on the model, but not near a place this part fits. */
  const [lost, setLost] = useState(false);
  const [choice, setChoice] = useState<Choice>({});
  const [like, setLike] = useState(() => new THREE.Quaternion());
  const [camera, setCamera] = useState(() => ({ n: 0, spec: cameraFor(parts) }));
  // what an agent adds may be in a later step, or out of view, and the numbers of the parts may have changed
  useEffect(() => { if (outside) { setSel(null); setHeld(null); setMarked(null); setStep(steps.length - 1); setCamera(c => ({ n: c.n + 1, spec: cameraFor(parts) })); } }, [outside]); // eslint-disable-line react-hooks/exhaustive-deps
  const [side, setSide] = useState<"steps" | "about">("steps");
  const what = plan.mech ? "mechanism" : "plan", home = plan.mech ? "#/mechanisms" : "#/robot";
  const view = useRef(new THREE.Vector3(0, -0.4, -0.8));
  const stage = useRef<HTMLElement>(null);

  const setParts = (next: PlanPart[], tag?: string) => change({ ...plan, parts: raise(next) }, tag);
  const setPart = (i: number, patch: Partial<PlanPart>, tag?: string) => setParts(parts.map((p, k) => (k === i ? { ...p, ...patch } : p)), tag);

  // --- the part in hand ------------------------------------------------------------------
  /** What it can go on: the model as it is at this step, without the part itself. */
  const base = useMemo(() => parts.filter((p, i) => p.step <= at && i !== held?.from), [parts, at, held]);
  const conns = useMemo(() => (held ? worldConns(base) : []), [held, base]);
  const spots = useMemo(() => (held ? spotsFor(held.ref, base, conns) : []), [held, base, conns]);
  const fit = useMemo<Fit | null>(() => {
    if (!held) return null;
    if (spot && spots.includes(spot)) { const f = fitAt(held.ref, spot, base, conns, like, choice); if (f) return f; }
    return lost ? null : onTable(held.ref, table, choice.q ?? like);
  }, [held, lost, spot, spots, base, conns, like, choice, table]);
  const on = spot && spots.includes(spot) ? spot : null;

  const beside = () => { const far = parts.length ? cameraFor(parts).target : [0, 0, 0]; return new THREE.Vector3(parts.length ? far[0] - 10 : 0, 0, far[2]); };
  function take(ref: PartRef, from?: number, q?: THREE.Quaternion) {
    setHeld({ ref, from }); setSel(null); setChoice(q ? { q } : {}); setSpot(null); setLost(false); setTable(beside());
    if (q) setLike(q);
    stage.current?.focus({ preventScroll: true });
  }
  const letGo = () => { if (held?.from !== undefined) setSel(held.from); setHeld(null); setSpot(null); setChoice({}); };
  /** The next free port, for a motor or sensor. */
  const withPort = (ref: PartRef): PartRef => {
    if (!needsPort(ref.part) || ref.args?.port) return ref;
    const port = PORTS.find(x => !parts.some(p => p.args?.port === x));
    return port ? { ...ref, args: { ...ref.args, port } } : ref;
  };
  function put(f: Fit | null = fit) {
    if (!held || !f) return;
    const p: PlanPart = { ...withPort(held.ref), pos: f.pos, ...(f.rot.some(Boolean) && { rot: f.rot }), step: at };
    setLike(f.q);
    if (held.from !== undefined) {
      setParts(parts.map((o, i) => (i === held.from ? { ...p, step: o.step, ...(o.trace && { trace: o.trace }), ...(o.loose && { loose: o.loose }) } : o)));
      setSel(held.from); setHeld(null);
    } else {
      if (parts.length >= LIMITS.parts) { toast(`A ${what} can have ${LIMITS.parts} parts at most.`, { bad: true }); return; }
      setParts([...parts, p]);
      if (!SMALL.has(held.ref.part)) { setHeld(null); setSel(parts.length); }
    }
    setSpot(null); setChoice({});
  }
  const aim = (h: Hit) => {
    const s = h.point && nearestSpot(spots, h.point, h.view);
    setLost(!s && !!h.point);
    if (s) { if (s !== on) { setSpot(s); setChoice(c => ({ ...c, shift: 0 })); } return s; }
    if (on) setSpot(null);
    if (!h.point && h.table && h.table.length() < LIMITS.reach / 2) setTable(t => { const n = h.table!.clone().round(); return n.equals(t) ? t : n; });
    return null;
  };
  const onMove = (h: Hit) => { if (held) aim(h); else setOver(h.part); };
  const onClick = (h: Hit) => {
    if (!held) { setSel(h.part); return; }
    const s = aim(h); // a tap has no pointer moves before it
    const f = s ? fitAt(held.ref, s, base, conns, like, s === on ? choice : { ...choice, shift: 0 }) : !h.point && h.table && h.table.length() < LIMITS.reach / 2 ? onTable(held.ref, h.table, choice.q ?? like) : null;
    put(f);
  };
  // turning it by hand
  const hand = {
    turn: () => fit && setChoice(c => ({ ...c, q: turned(fit.q, on ? on.conn.A : UP, 90), conn: on ? fit.conn : undefined })),
    flip: () => {
      if (!fit) return;
      if (!on) { setChoice({ q: turned(fit.q, new THREE.Vector3(1, 0, 0), 90) }); return; }
      const across = Math.abs(on.conn.A.y) < 0.7 ? UP : new THREE.Vector3(1, 0, 0);
      setChoice(c => ({ ...c, q: turned(fit.q, across, 180), conn: fit.conn, back: on.out ? !c.back : undefined }));
    },
    hole: () => fit && on && setChoice(c => ({ ...c, q: fit.q, conn: nextConn(held!.ref, on, fit.conn) })),
    slide: (by: number) => fit && on && setChoice(c => ({ ...c, q: fit.q, conn: fit.conn, shift: (c.shift ?? 0) + by })),
    next: (by: number) => {
      if (!spots.length) return;
      const i = on ? spots.indexOf(on) : -1;
      setSpot(spots[(i + by + spots.length) % spots.length]); setLost(false); setChoice(c => ({ ...c, shift: 0 }));
    },
  };

  // --- the selected part ---------------------------------------------------------------------
  const remove = (i: number) => { const name = nameOf(parts[i]); setParts(parts.filter((_, k) => k !== i)); setSel(null); toast(`Removed ${name}.`); };
  const nudge = (i: number, d: V3) => { const p = parts[i].pos; setPart(i, { pos: [round(p[0] + d[0]), round(p[1] + d[1]), round(p[2] + d[2])] }, `nudge:${i}`); };
  const spin = (i: number, axis: THREE.Vector3, deg = 90) => { const q = turned(quatOf(parts[i].rot), axis, deg); setPart(i, { rot: rotOf(q) }); setLike(q); };
  /** A screen direction as the nearest direction of the table. */
  const across = (right: number, away: number): V3 => {
    const f = view.current.clone().setY(0).normalize();
    const r = new THREE.Vector3(-f.z, 0, f.x);
    const d = r.multiplyScalar(right).add(f.multiplyScalar(away));
    return Math.abs(d.x) > Math.abs(d.z) ? [Math.sign(d.x) * 0.5, 0, 0] : [0, 0, Math.sign(d.z) * 0.5];
  };

  // --- keys --------------------------------------------------------------------------------------
  const onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (t.closest?.("input, textarea, select, dialog, [role=separator]")) return;
    const key = e.key.toLowerCase();
    const done = () => e.preventDefault();
    if ((e.metaKey || e.ctrlKey) && key === "z") { done(); letGo(); if (!(e.shiftKey ? redo() : undo())) return; setSel(null); clearToast(); return; }
    if ((e.metaKey || e.ctrlKey) && key === "y") { done(); letGo(); redo(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (held) {
      if (key === "escape") { done(); letGo(); }
      else if (key === "enter" && !t.closest("button, a")) { done(); put(); }
      else if (key === "r") { done(); hand.turn(); }
      else if (key === "f") { done(); hand.flip(); }
      else if (key === "h") { done(); hand.hole(); }
      else if (key === "[" || key === "]") { done(); hand.slide(key === "]" ? 0.5 : -0.5); }
      else if (key.startsWith("arrow")) {
        done();
        const by = key === "arrowright" || key === "arrowup" ? 1 : -1;
        if (spots.length) hand.next(by);
        else { const d = key === "arrowright" || key === "arrowleft" ? across(by, 0) : across(0, by); setTable(v => v.clone().add(new THREE.Vector3(...d).multiplyScalar(2))); }
      }
      return;
    }
    if (picked === null) return;
    if (key === "escape") { done(); setSel(null); }
    else if (key === "delete" || key === "backspace") { done(); remove(picked); }
    else if (key === "m") { done(); take(bare(parts[picked]), picked, quatOf(parts[picked].rot)); }
    else if (key === "d") { done(); take(copyRef(parts[picked]), undefined, quatOf(parts[picked].rot)); }
    else if (key === "r") { done(); spin(picked, new THREE.Vector3(0, 0, 1).applyQuaternion(quatOf(parts[picked].rot))); }
    else if (key.startsWith("arrow") && !t.closest(".steps")) {
      done();
      const by = key === "arrowright" || key === "arrowup" ? 1 : -1;
      nudge(picked, key === "arrowright" || key === "arrowleft" ? across(by, 0) : e.shiftKey ? [0, by * 0.5, 0] : across(0, by));
    }
  };
  const keys = useRef(onKey);
  keys.current = onKey;
  useEffect(() => { const f = (e: KeyboardEvent) => keys.current(e); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  useEffect(() => { document.title = `${plan.name} · Robots Hub`; return () => { document.title = "Robots Hub"; }; }, [plan.name]);

  // --- what is shown ---------------------------------------------------------------------------
  const phases = useMemo(() => {
    const copy = parts.map(p => ({ ...p, args: p.args && { ...p.args } })) as Placement[];
    phaseGears(copy);
    return copy.map(p => p.args?.phase as number | undefined);
  }, [parts]);
  const calm = useDeferredValue(plan);
  const problems = useMemo(() => checkPlan(calm), [calm.parts]); // eslint-disable-line react-hooks/exhaustive-deps
  const lit = useMemo(() => new Set(marked ?? (held ? [] : picked !== null ? [picked] : over !== null ? [over] : [])), [marked, held, picked, over]);
  const inHand = useMemo(() => (held && fit ? { ref: held.ref, fit } : null), [held, fit]);
  const label = held ? null : over !== null && parts[over] ? `${nameOf(parts[over])} · step ${parts[over].step + 1}` : null;

  const pick = (i: number) => { setSide("steps"); setHeld(null); setSel(i); setMarked(null); if (parts[i].step > at) setStep(parts[i].step); };

  return (
    <div className="fullscreen">
      <header className="header-full editorhead">
        <div>
          <a className="btn ghost" href={parts.length ? `${home}/${plan.id}` : plan.mech ? home : "#/build"}><Icon name="close" />Exit</a>
          <span className="vdiv" />
          <input className="nameinput" value={plan.name} maxLength={LIMITS.name} aria-label={plan.mech ? "Mechanism name" : "Plan name"} onChange={e => change({ ...plan, name: e.target.value }, "name")}
            onBlur={() => { if (!plan.name.trim()) change({ ...plan, name: `Untitled ${what}` }, "name"); }} onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} />
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          <button className="btn ghost sqs" disabled={!canUndo} onClick={() => { letGo(); setSel(null); undo(); }} title="Undo (⌘Z)" aria-label="Undo"><Icon name="undo" /></button>
          <button className="btn ghost sqs" disabled={!canRedo} onClick={() => { letGo(); setSel(null); redo(); }} title="Redo (⇧⌘Z)" aria-label="Redo"><Icon name="redo" /></button>
        </div>
        <div>
          <span className={"savestate" + (saved ? "" : " bad")} role="status">{saved ? <><Icon name="tick" size={13} width={2.2} />Saved in this browser</> : <><Icon name="warn" size={13} width={2} />Not saved: export it</>}</span>
          <button className="btn" onClick={() => saveFile([plan])}><Icon name="export" size={13} />Export</button>
          <a className="btn primary" aria-disabled={!parts.length} href={parts.length ? (plan.mech ? `${home}/${plan.id}` : "#/play/1") : undefined}><PlayIcon />{plan.mech ? "Try it" : "Build it"}</a>
        </div>
      </header>
      <div className="content">
        <Split id="edit:palette" side="start" initial={252} min={180} max={420}>
          <Palette held={held?.from === undefined ? held?.ref ?? null : null} onTake={ref => (held && held.from === undefined && partKey(held.ref) === partKey(ref) ? letGo() : take(ref))} />
          <Split id="edit:steps" initial={332} min={270} max={520}>
            <section ref={stage} tabIndex={-1} className={"editstage" + (held ? " holding" : "")} aria-label="Model on the table">
              <div className="viewport">
                <Stage camera={camera.spec} resetKey={camera.n}>
                  <EditScene parts={parts} upTo={at} phases={phases} marked={lit} hidden={held?.from ?? null} hand={inHand} holding={!!held} again={spots} spots={spots} spot={on}
                    onMove={onMove} onClick={onClick} onLeave={() => setOver(null)} view={view} />
                </Stage>
              </div>
              <div className="toolbar3d"><button className="btn" onClick={() => setCamera(c => ({ n: c.n + 1, spec: cameraFor(parts) }))}><Icon name="fit" size={13} />Fit view</button></div>
              <Checks problems={problems} empty={!parts.length} onPoint={setMarked} onPick={p => pick(p.parts[0])} />
              {!parts.length && !held && <div className="stagehint"><b>The table is empty</b><span>Take a part from the list on the left and click the table to put it down. The hub is a good first one.</span></div>}
              {held
                ? <HandBar held={held} on={!!on} spots={spots.length} clash={fit && fit.clash !== null ? nameOf(base[fit.clash]) : null} hand={hand} onDone={letGo} />
                : <div className={"hoverpill" + (label ? " on" : "")}>{label ?? (parts.length ? "Click a part to change it" : "")}</div>}
            </section>
            <aside className="editside">
              {plan.mech && <div className="sidetabs"><Seg label="Panel" value={side} onChange={v => { setSide(v); setSel(null); }} options={[["steps", "Steps and parts"], ["about", "About it"]]} /></div>}
              {(!plan.mech || side === "steps") && <Steps plan={plan} at={at} onStep={i => { setStep(i); setSel(null); }} change={change} />}
              <div className="pane" style={{ flex: 1 }}>
                {plan.mech && side === "about" && picked === null ? <MechPanel plan={plan} mech={plan.mech} change={change} />
                  : picked !== null && !held
                  ? <PartPanel key={picked} part={parts[picked]} steps={steps} moving={!!plan.mech} onChange={(patch, tag) => setPart(picked, patch, tag)} onSpin={(axis, deg) => spin(picked, axis, deg)}
                      onMove={() => take(bare(parts[picked]), picked, quatOf(parts[picked].rot))} onCopy={() => take(copyRef(parts[picked]), undefined, quatOf(parts[picked].rot))} onDelete={() => remove(picked)} onClose={() => setSel(null)} />
                  : <StepPanel key={at} plan={plan} at={at} change={change} onPick={pick} onPoint={setMarked} />}
              </div>
            </aside>
          </Split>
        </Split>
      </div>
    </div>
  );
}

const bare = (p: PlanPart): PartRef => ({ part: p.part, ...(p.args && { args: p.args }) });
/** A copy of a motor needs a port of its own. */
const copyRef = (p: PlanPart): PartRef => { const { port: _port, ...args } = p.args ?? {}; return { part: p.part, ...(Object.keys(args).length && { args }) }; };

/** The parts you can add, as pictures. */
function Palette({ held, onTake }: { held: PartRef | null; onTake: (p: PartRef) => void }) {
  const [q, setQ] = useState("");
  const s = q.trim().toLowerCase();
  const list = PALETTE_PARTS.filter(p => !s || `${nameOf(p)} ${paletteCat(p)}`.toLowerCase().includes(s));
  const key = held && partKey(held);
  return (
    <div className="palette">
      <div className="palettesearch"><label className="search"><Icon name="search" size={14} width={2} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search parts…" aria-label="Search parts" /></label></div>
      <div className="pane" style={{ flex: 1 }}>
        {!list.length && <div className="empty"><b>No parts match “{q}”</b></div>}
        {paletteCats.map(c => {
          const ps = list.filter(p => paletteCat(p) === c);
          return ps.length > 0 && (
            <section key={c} aria-label={c}>
              <div className="grouphead">{c}</div>
              <div className="palettegrid">
                {ps.map(p => (
                  <button key={partKey(p)} className="palettecard" aria-pressed={partKey(p) === key} onClick={() => onTake(p)}>
                    <span className="img"><Thumb part={p} /></span><span className="n">{nameOf(p).replace(/ \((?!cross|3).*\)$/, "")}</span>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** What is in your hand, how to turn it, and what happens on a click. */
function HandBar({ held, on, spots, clash, hand, onDone }: {
  held: Held; on: boolean; spots: number; clash: string | null; onDone: () => void;
  hand: { turn: () => void; flip: () => void; hole: () => void; slide: (by: number) => void; next: (by: number) => void };
}) {
  const small = SMALL.has(held.ref.part);
  const btn = (icon: string, name: string, key: string, f: () => void, off = false) => <button className="btn" disabled={off} onClick={f}><Icon name={icon} size={13} />{name}<span className="kbd">{key}</span></button>;
  return (
    <div className="handbar">
      <span className="tthumb"><Thumb part={held.ref} /></span>
      <span className="handtext" role="status">
        <b>{nameOf(held.ref)}</b>
        <span className={clash ? "bad" : "muted"}>{clash ? `Runs into ${clash}. Turn it or try another hole.`
          : on ? (small ? "Click to put it in. The next one is ready." : "Click to put it on.")
          : spots ? "Point at a blue ring or the table."
          : "Nothing here takes it yet. Click the table to lay it down."}</span>
      </span>
      <span className="handkeys">
        {btn("turn", "Turn", "R", hand.turn)}
        {btn("flip", on ? "Flip" : "Tip", "F", hand.flip)}
        {btn("hole", "Next hole", "H", hand.hole, !on || small)}
        <button className="btn" disabled={!on} onClick={() => hand.slide(-0.5)} title="Half a hole in" aria-label="Slide half a hole in"><span className="kbd">[</span></button>
        <button className="btn" disabled={!on} onClick={() => hand.slide(0.5)} title="Half a hole out" aria-label="Slide half a hole out"><span className="kbd">]</span></button>
        <button className="btn" onClick={onDone}>{small ? "Done" : "Cancel"}<span className="kbd">Esc</span></button>
      </span>
    </div>
  );
}

/** What is wrong with the plan, folded into one chip until you ask. */
function Checks({ problems, empty, onPoint, onPick }: { problems: Problem[]; empty: boolean; onPoint: (parts: number[] | null) => void; onPick: (p: Problem) => void }) {
  const [open, setOpen] = useState(false);
  const real = problems.filter(p => p.level === "problem").length, notes = problems.length - real;
  useEffect(() => { if (!problems.length) { setOpen(false); onPoint(null); } }, [problems.length, onPoint]);
  if (empty) return null;
  return (
    <div className="checks">
      <button className={"checkchip" + (real ? " warn" : "")} aria-expanded={open} disabled={!problems.length} onClick={() => { setOpen(!open); onPoint(null); }}>
        <Icon name={real ? "warn" : "tick"} size={14} width={2} />
        {real ? `${real} to fix` : notes ? `${notes} note${notes === 1 ? "" : "s"}` : "Everything is joined"}
        {problems.length > 0 && <Icon name={open ? "up" : "down"} size={12} width={2} />}
      </button>
      {open && (
        <ul className="checklist">
          {problems.slice(0, 40).map(p => (
            <li key={p.id}><button onMouseEnter={() => onPoint(p.parts)} onMouseLeave={() => onPoint(null)} onFocus={() => onPoint(p.parts)} onBlur={() => onPoint(null)} onClick={() => onPick(p)}>
              <span className="dot" style={{ background: p.level === "problem" ? "var(--amber)" : "var(--faint)" }} />{p.text}
            </button></li>
          ))}
          {problems.length > 40 && <li className="muted" style={{ padding: "4px 10px" }}>and {problems.length - 40} more</li>}
        </ul>
      )}
    </div>
  );
}

type Change = (p: Plan, tag?: string) => void;

/** The build steps: pick one to work on, add, reorder, delete. */
function Steps({ plan, at, onStep, change }: { plan: Plan; at: number; onStep: (i: number) => void; change: Change }) {
  const { steps, parts } = plan;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { list.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest" }); }, [at, steps.length]);
  const add = () => {
    if (steps.length >= LIMITS.steps) { toast(`A plan can have ${LIMITS.steps} steps at most.`, { bad: true }); return; }
    change({ ...plan, steps: [...steps.slice(0, at + 1), emptyStep(steps.length + 1), ...steps.slice(at + 1)], parts: parts.map(p => (p.step > at ? { ...p, step: p.step + 1 } : p)) });
    onStep(at + 1);
  };
  const shift = (by: number) => {
    const to = at + by, next = [...steps];
    [next[at], next[to]] = [next[to], next[at]];
    change({ ...plan, steps: next, parts: parts.map(p => (p.step === at ? { ...p, step: to } : p.step === to ? { ...p, step: at } : p)) });
    onStep(to);
  };
  const remove = () => {
    const n = parts.filter(p => p.step === at).length;
    change({ ...plan, steps: steps.filter((_, i) => i !== at), parts: parts.filter(p => p.step !== at).map(p => (p.step > at ? { ...p, step: p.step - 1 } : p)) });
    onStep(Math.max(0, at - 1));
    toast(`Removed “${steps[at].title || `Step ${at + 1}`}”${n ? ` with ${n} part${n === 1 ? "" : "s"}` : ""}. Undo brings it back.`);
  };
  return (
    <div className="steps">
      <div className="grouphead" style={{ borderTop: 0 }}>Steps <span className="n">{steps.length}</span>
        <span className="tools">
          <button onClick={() => shift(-1)} disabled={at === 0} title="Move step up" aria-label="Move step up"><Icon name="up" size={14} width={2} /></button>
          <button onClick={() => shift(1)} disabled={at === steps.length - 1} title="Move step down" aria-label="Move step down"><Icon name="down" size={14} width={2} /></button>
          <button onClick={remove} disabled={steps.length === 1} title="Delete step and its parts" aria-label="Delete step and its parts"><Icon name="trash" size={14} /></button>
        </span>
      </div>
      <div className="pane steplist" ref={list}>
        {steps.map((s, i) => {
          const n = parts.filter(p => p.step === i).length;
          return (
            <button key={i} className="row" aria-pressed={i === at} onClick={() => onStep(i)} style={{ gridTemplateColumns: "24px minmax(0,1fr) auto", padding: "0 16px", height: 36 }}>
              <span className="id">{stepNo(i + 1)}</span><span className="t" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.title || `Step ${i + 1}`}</span>
              <span className="muted" style={{ fontSize: 12 }}>{n || "–"}</span>
            </button>
          );
        })}
      </div>
      <button className="addstep" onClick={add}><Icon name="plus" size={14} width={2} />Add step{at < steps.length - 1 ? ` after ${at + 1}` : ""}</button>
    </div>
  );
}

/** What the selected step says and which parts it adds. */
function StepPanel({ plan, at, change, onPick, onPoint }: { plan: Plan; at: number; change: Change; onPick: (i: number) => void; onPoint: (p: number[] | null) => void }) {
  const s = plan.steps[at];
  const mine = plan.parts.map((p, i) => ({ p, i })).filter(x => x.p.step === at);
  const auto = writtenFor(mine.map(x => x.p));
  const set = (patch: Partial<PlanStep>, tag: string) => change({ ...plan, steps: plan.steps.map((x, i) => (i === at ? { ...x, ...patch } : x)) }, `${tag}:${at}`);
  // blank lines are kept while typing and dropped on leaving the field
  const [lines, setLines] = useState<string | null>(null);
  return (
    <div className="inspector">
      <label className="field"><span>Step title</span><input className="input" value={s.title} maxLength={LIMITS.title} placeholder={`Step ${at + 1}`} onChange={e => set({ title: e.target.value }, "title")} /></label>
      <label className="field"><span>What this step makes</span><input className="input" value={s.goal} maxLength={LIMITS.text} placeholder={auto.goal} onChange={e => set({ goal: e.target.value }, "goal")} /></label>
      <label className="field"><span>Instructions, one per line</span>
        <textarea className="input" rows={4} value={lines ?? s.do.join("\n")} placeholder={auto.do.join("\n")} onBlur={() => setLines(null)}
          onChange={e => { setLines(e.target.value); set({ do: e.target.value.split("\n").map(x => x.slice(0, LIMITS.text)).filter(x => x.trim()).slice(0, LIMITS.lines) }, "do"); }} /></label>
      <label className="field"><span>Check before moving on (optional)</span><input className="input" value={s.check ?? ""} maxLength={LIMITS.text} onChange={e => set({ check: e.target.value || undefined }, "check")} /></label>
      <div>
        <span className="eyebrow">Parts in this step</span>
        {!mine.length && <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>None yet. New parts go into the selected step.</p>}
        {mine.map(({ p, i }) => (
          <button key={i} className="partline partbtn" style={{ gridTemplateColumns: "36px minmax(0,1fr) auto", height: 34 }} onClick={() => { onPoint(null); onPick(i); }}
            onMouseEnter={() => onPoint([i])} onMouseLeave={() => onPoint(null)} onFocus={() => onPoint([i])} onBlur={() => onPoint(null)}>
            <span className="tthumb"><Thumb part={p} /></span><span>{nameOf(p)}</span>{p.args?.port ? <span className="chip"><span className="dot" style={{ background: PORT_COLOR[p.args.port] ?? "#8A8E96" }} />Port {p.args.port}</span> : <span />}
          </button>
        ))}
      </div>
      {!plan.mech && <label className="field planblurb"><span>About the whole plan</span><textarea className="input" rows={2} value={plan.blurb} maxLength={LIMITS.blurb} placeholder="One or two sentences for the list of robots" onChange={e => change({ ...plan, blurb: e.target.value }, "blurb")} /></label>}
    </div>
  );
}

/** What a mechanism's page says beside the model, and its programs. */
function MechPanel({ plan, mech, change }: { plan: Plan; mech: PlanMechanism; change: Change }) {
  const set = (patch: Partial<PlanMechanism>, tag = "") => change({ ...plan, mech: { ...mech, ...patch } }, tag);
  const [lines, setLines] = useState<string | null>(null);
  const program = (id: string, patch: { title?: string; desc?: string }, tag: string) => set({ programs: mech.programs.map(p => (p.id === id ? { ...p, ...patch } : p)) }, `${tag}:${id}`);
  const add = () => {
    let id = 1;
    while (mech.programs.some(p => p.id === String(id))) id++;
    set({ programs: [...mech.programs, { ...starterProgram(plan.parts, String(id)), title: `Program ${mech.programs.length + 1}` }] });
  };
  return (
    <div className="inspector">
      <label className="field"><span>What it does, in a sentence</span><textarea className="input" rows={2} value={plan.blurb} maxLength={LIMITS.blurb} placeholder="Turns a spin into a push." onChange={e => change({ ...plan, blurb: e.target.value }, "blurb")} /></label>
      <label className="field"><span>Kind</span><select className="input" value={mech.cat} onChange={e => set({ cat: e.target.value as Cat })}>{CATS.map(c => <option key={c}>{c}</option>)}</select></label>
      <label className="field"><span>How it works, one point per line</span>
        <textarea className="input" rows={4} value={lines ?? mech.how.join("\n")} onBlur={() => setLines(null)}
          onChange={e => { setLines(e.target.value); set({ how: e.target.value.split("\n").map(x => x.slice(0, LIMITS.text)).filter(x => x.trim()).slice(0, LIMITS.how) }, "how"); }} /></label>
      <label className="field"><span>Formula (optional)</span><input className="input" value={mech.formula} maxLength={LIMITS.blurb} placeholder="ratio = 36 ÷ 12 = 3" onChange={e => set({ formula: e.target.value }, "formula")} /></label>
      <label className="field"><span>Something to try (optional)</span><textarea className="input" rows={2} value={mech.tryThis} maxLength={LIMITS.text} onChange={e => set({ tryThis: e.target.value }, "try")} /></label>
      <label className="checkline"><input type="checkbox" checked={!!mech.dynamic} onChange={e => set({ dynamic: e.target.checked || undefined })} />
        <span>Gravity and contact<small>Parts fall, and push what they touch. Without it, only pins, axles, gears and belts move them.</small></span></label>
      <div className="field">
        <span>Programs</span>
        {mech.programs.map(p => (
          <div key={p.id} className="progedit">
            <input className="input" value={p.title} maxLength={LIMITS.title} aria-label="Program title" onChange={e => program(p.id, { title: e.target.value }, "ptitle")} />
            <input className="input" value={p.desc} maxLength={LIMITS.text} aria-label={`What ${p.title} does`} placeholder="What it does" onChange={e => program(p.id, { desc: e.target.value }, "pdesc")} />
            <span className="rowactions">
              <a className="linkbtn" href={plan.parts.length ? `#/code/m-${plan.id}/${mech.programs.indexOf(p)}` : undefined} aria-disabled={!plan.parts.length}>Edit code →</a>
              <button className="linkbtn" style={{ marginLeft: "auto", color: "var(--muted)" }} disabled={mech.programs.length === 1} onClick={() => set({ programs: mech.programs.filter(x => x !== p) })}>Remove</button>
            </span>
          </div>
        ))}
        {mech.programs.length < LIMITS.programs && <button className="btn" style={{ alignSelf: "flex-start" }} onClick={add}><Icon name="plus" size={12} width={2} />Add a program</button>}
      </div>
    </div>
  );
}

const DEG = 180 / Math.PI;
/** The selected part: where it is and what it is. */
function PartPanel({ part, steps, moving, onChange, onSpin, onMove, onCopy, onDelete, onClose }: {
  part: PlanPart; steps: PlanStep[]; /** in a mechanism, where a path can be drawn */ moving: boolean; onChange: (p: Partial<PlanPart>, tag?: string) => void; onSpin: (axis: THREE.Vector3, deg: number) => void;
  onMove: () => void; onCopy: () => void; onDelete: () => void; onClose: () => void;
}) {
  const sizes = sizesOf(part);
  const size = sizes.findIndex(([, a]) => Object.entries(a).every(([k, v]) => part.args?.[k] === v));
  const setArgs = (a: Record<string, string | number>) => onChange({ args: { ...part.args, ...a } });
  const rot = part.rot ?? [0, 0, 0];
  // beams start at their first hole and run along x
  const last = part.part === "beam" ? +(part.args?.n ?? 1) - 1 : part.part === "beam2" ? 1 : part.part === "link" ? 5 : 0;
  const far: V3 | null = last ? [last, 0, 0] : null;
  return (
    <div className="inspector">
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span className="tthumb" style={{ width: 56, height: 42 }}><Thumb part={part} /></span>
        <h2 className="h1p" style={{ flex: 1, fontSize: 16 }}>{nameOf(part)}</h2>
        <button className="btn ghost sqs" onClick={onClose} aria-label="Back to the step"><Icon name="close" /></button>
      </div>
      <div className="partactions">
        {part.part !== "cable" && <button className="btn" onClick={onMove}><Icon name="move" size={13} />Move<span className="kbd">M</span></button>}
        {part.part !== "cable" && <button className="btn" onClick={onCopy}><Icon name="copy" size={13} />Copy<span className="kbd">D</span></button>}
        <button className="btn" onClick={onDelete}><Icon name="trash" size={13} />Delete<span className="kbd">⌫</span></button>
      </div>
      {sizes.length > 0 && <label className="field"><span>Size</span><select className="input" value={size} onChange={e => setArgs(sizes[+e.target.value][1])}>{size < 0 && <option value={-1}>Other</option>}{sizes.map(([n], i) => <option key={n} value={i}>{n}</option>)}</select></label>}
      {needsPort(part.part) && (
        <div className="field" role="group" aria-label="Port"><span>Port</span>
          <div className="seg ports">{PORTS.map(p => <button key={p} aria-pressed={part.args?.port === p} onClick={() => setArgs({ port: p })}>{p}</button>)}</div></div>
      )}
      {hasColour(part.part) && (
        <div className="field" role="group" aria-label="Colour"><span>Colour</span>
          <div className="swatches">{COLOURS.map(([n, c]) => <button key={c} style={{ background: c }} title={n} aria-label={n} aria-pressed={part.args?.color === c} onClick={() => setArgs({ color: c })} />)}</div></div>
      )}
      <label className="field"><span>Added in</span><select className="input" value={part.step} onChange={e => onChange({ step: +e.target.value })}>{steps.map((s, i) => <option key={i} value={i}>{i + 1}. {s.title || `Step ${i + 1}`}</option>)}</select></label>
      {moving && far && (
        <label className="checkline"><input type="checkbox" checked={!!part.trace?.length} onChange={e => onChange({ trace: e.target.checked ? [far] : undefined })} />Draw the path of its last hole</label>
      )}
      {part.part !== "cable" && (
        <>
          <div className="field"><span>Position, in holes (8 mm)</span>
            <div className="triple">{(["x", "y", "z"] as const).map((n, k) => <Num key={n} name={n} label={`Position ${n}`} value={part.pos[k]} step={0.5} max={LIMITS.reach} onChange={v => onChange({ pos: part.pos.map((o, j) => (j === k ? v : o)) as V3 }, `pos${k}`)} />)}</div></div>
          <div className="field"><span>Rotation, in degrees</span>
            <div className="triple">{(["x", "y", "z"] as const).map((n, k) => <Num key={n} name={n} label={`Rotation ${n}`} value={Math.round(rot[k] * DEG * 100) / 100} step={15} max={360} onChange={v => onChange({ rot: rot.map((o, j) => (j === k ? v / DEG : o)) as V3 }, `rot${k}`)} />)}</div>
            <div className="triple">{(["x", "y", "z"] as const).map((n, k) => <button key={n} className="btn" onClick={() => onSpin(new THREE.Vector3(k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0), 90)} aria-label={`Turn 90° about ${n}`}><Icon name="turn" size={12} />90° {n}</button>)}</div></div>
          <p className="muted" style={{ fontSize: 11, lineHeight: 1.6 }}><span className="kbd">←</span> <span className="kbd">→</span> <span className="kbd">↑</span> <span className="kbd">↓</span> slide it half a hole, with <span className="kbd">⇧</span> up and down. <span className="kbd">R</span> turns it.</p>
        </>
      )}
    </div>
  );
}

/** A number you can type: applied when it makes sense, put right when you leave it. */
function Num({ name, label, value, step, max, onChange }: { name: string; label: string; value: number; step: number; max: number; onChange: (v: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <label className="num"><span>{name}</span>
      <input className="input" type="number" step={step} value={text ?? String(round(value))} aria-label={label} onBlur={() => setText(null)}
        onChange={e => { setText(e.target.value); const v = parseFloat(e.target.value); if (Number.isFinite(v) && Math.abs(v) <= max) onChange(v); }} />
    </label>
  );
}
