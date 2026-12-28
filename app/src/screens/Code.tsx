import { picture } from "../parts/font5x5";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { Split } from "../components/Split";
import { CodeEditor, SHORTCUTS } from "../components/CodeEditor";
import { DualSensePad } from "../components/DualSensePad";
import { ControllerConnectPill, DeployToHubButton, HubConnectPill, triggerConnectPS5 } from "../components/HubBar";
import { Bar, GearWait, Icon, PlayIcon, PORT_COLOR, Seg, StopIcon } from "../components/ui";
import { LiveBars, LiveGraph } from "../components/Graph";
import { LiveNotes, LiveScore } from "../components/Score";
import { TileButtons } from "../components/TileButtons";
import { gamepadRelay, useGamepadRelay } from "../gamepad/dualsense";
import { spikeHub, useSpikeHub } from "../hub/spike";
import type { Mistake, ProgramDef, Project, V3 } from "../projects/types";
import { ModelView, WorldTicker } from "../scene/ModelView";
import { Stage } from "../scene/Stage";
import type { HubEvent, Port } from "../sim/hub";
import { loadPython, runProgram, type RunHandle } from "../sim/python";
import { COLOUR_NAMES, World } from "../sim/World";
import { usePhysics } from "../sim/usePhysics";
import { useStore } from "../state";
import { programCamera, programStep, project as FORKLIFT } from "./common";
import { degreesMean, drives, drove, rolls, steeringMeans } from "./driving";
import { useProgramStatus } from "./Programs";

// --- Python highlighting ----------------------------------------------------------
const KW = new Set("False None True and as async await break class continue def del elif else except finally for from global if import in is lambda not or pass raise return try while with yield".split(" "));
type Tok = { t: "kw" | "fn" | "num" | "str" | "com" | "txt"; s: string; start: number };
const TOKEN = /(#.*$)|("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?)|((?<![\w)\]])-\d+(?:\.\d+)?|(?<![\w.])\d+(?:\.\d+)?)|([A-Za-z_]\w*)(?=\s*\()|([A-Za-z_]\w*)|(\s+|.)/g;
export function tokenize(line: string): Tok[] {
  const out: Tok[] = [];
  for (const m of line.matchAll(TOKEN)) {
    const t: Tok["t"] = m[1] ? "com" : m[2] ? "str" : m[3] ? "num" : m[4] ? (KW.has(m[4]) ? "kw" : "fn") : m[5] ? (KW.has(m[5]) ? "kw" : "txt") : "txt";
    out.push({ t, s: m[0], start: m.index! });
  }
  return out;
}

// --- what a number in the code means ----------------------------------------------
const LIFT_MM_PER_TURN = 12 * 3.2; // 12-tooth gear on a rack: 3.2 mm a tooth
interface Tune { label: string; unit: string; min: number; max: number; step: number; meaning: (v: number) => string }
/** `first` is the number as it was before anybody tuned it. */
function tuneFor(line: string, start: number, v: number, first = v, onWheels = true): Tune {
  const before = line.slice(0, start);
  const kw = /(\w+)\s*=\s*$/.exec(before)?.[1];
  const callM = /(\w+)\s*\(([^()]*)$/.exec(before);
  const call = callM?.[1], arg = callM ? callM[2].split(",").length - 1 : -1;
  const lift = /LIFT|port\.C/.test(line), load = onWheels && /motor_pair/.test(line);
  const isVel = kw === "velocity" || (call === "run_for_degrees" && arg === 2) || (call === "run" && arg === 1);
  if (isVel) return {
    label: "velocity", unit: "°/s", min: 50, max: 1000, step: 10,
    meaning: x => lift ? `${x}° per second. Lift slowly (150–300) so the load does not slide off.` : load ? `${x}° per second. Faster is fine on an empty floor; slow down when carrying a load.` : `${x}° per second: ${(x / 360).toFixed(2)} turns every second.`,
  };
  if (call === "move_for_degrees" && arg === 1) return {
    label: "degrees", unit: "°", min: -1440, max: 1440, step: 10,
    meaning: x => degreesMean(x, onWheels),
  };
  if ((call === "move_for_degrees" && arg === 2) || (call === "move" && arg === 1)) return {
    label: "steering", unit: "", min: -100, max: 100, step: 5,
    meaning: x => steeringMeans(x, onWheels),
  };
  if (call === "run_for_degrees" && arg === 1) return lift ? {
    label: "degrees", unit: "°", min: -720, max: 720, step: 10,
    meaning: x => `Motor C turns ${Math.abs(x)}° ${x < 0 ? "backwards: the forks go up" : "forwards: the forks go down"} ${Math.round((Math.abs(x) / 360) * LIFT_MM_PER_TURN)} mm. The rack has about 48 mm of travel.`,
  } : { label: "degrees", unit: "°", min: -720, max: 720, step: 10, meaning: x => `The motor turns ${Math.abs(x)}°: ${(Math.abs(x) / 360).toFixed(2)} turns.` };
  if (call === "sleep_ms") return { label: "milliseconds", unit: "ms", min: 0, max: 5000, step: 100, meaning: x => `Wait ${(x / 1000).toFixed(1)} s before the next line.` };
  if (call === "beep" && arg === 0) return { label: "pitch", unit: "Hz", min: 100, max: 2000, step: 10, meaning: x => `A ${x} Hz beep. Higher numbers sound higher.` };
  if (call === "beep" && arg === 1) return { label: "duration", unit: "ms", min: 50, max: Math.max(v, first) > 2000 ? Math.max(60000, v, first) : 2000, step: 50, meaning: x => x > 2000 ? `The beep lasts ${+(x / 1000).toFixed(2)} s, unless a new beep or sound.stop() ends it sooner.` : `The beep lasts ${(x / 1000).toFixed(2)} s.` };
  if (/[<>]=?\s*$/.test(before) && /\bd\b|distance/.test(line)) return {
    label: "distance", unit: "mm", min: 50, max: 2000, step: 10,
    meaning: x => `Stop when the box is closer than ${(x / 10).toFixed(1)} cm. The sensor can't see closer than 5 cm.`,
  };
  const r = Math.max(10, Math.abs(v) * 2);
  return { label: "number", unit: "", min: Math.min(0, -r), max: r, step: Number.isInteger(v) ? 1 : 0.1, meaning: () => "A number in your program. Change it and press Run to see what it does." };
}

// --- console ---------------------------------------------------------------------
interface Row { t: number; mark: "ok" | "info" | "bad" | "out"; text: string }
type Status = "ready" | "loading" | "running" | "reached" | "missed" | "error" | "stopped" | "finished";
/** Which port is the lift motor, which the distance sensor (only when the model is that kind). */
function portsOf(project: Project, step: number) {
  const has = (part: string) => project.placements.find(p => p.part === part && p.step <= step);
  const lift = project.placements.some(p => p.part === "rack" && p.step <= step) && project.placements.some(p => p.part === "motorL" && p.step <= step);
  return {
    LIFT_PORT: (lift ? has("motorL")?.args?.port : undefined) as Port | undefined,
    SENSOR_PORT: has("distance")?.args?.port as Port | undefined,
  };
}

/** Where a program runs: the forklift's warehouse by default, or a mechanism's model. */
export interface Bench { project: Project; step: number; camera: { pos: V3; target: V3 }; atStart: boolean; props: boolean; back: { href: string; label: string }; }
const robotBench = (): Bench => ({ project: FORKLIFT, step: programStep(FORKLIFT), camera: FORKLIFT.programCamera ?? programCamera(FORKLIFT), atStart: true, props: true, back: { href: "#/program", label: "Program" } });

/** Full-screen Python editor next to the 3D simulator. */
export function Code({ program, bench = robotBench(), initialTab }: { program: ProgramDef; bench?: Bench; initialTab?: "tune" | "ref" | "ctrl" | "hints" }) {
  const { shapes } = bench.project, [stored, setShape] = useStore(`shape:${bench.project.id}`, 0), shape = shapes?.list[stored] ? stored : 0, [times, setTimes] = useState<Record<number, number>>({});
  const project = shapes?.list[shape].project ?? bench.project; // with a choice of shapes: the one that somebody has chosen
  const { LIFT_PORT, SENSOR_PORT } = portsOf(project, bench.step), onWheels = rolls(project);
  const world = useMemo(() => new World(project, bench.step, { atStart: bench.atStart }), [project, bench.step, bench.atStart]);
  usePhysics(world, project, bench.step);
  if (import.meta.env.DEV) (window as unknown as { __world: World }).__world = world; // for scripts/run-program.mjs
  const [code, setCode] = useStore(`code:${program.id}`, program.code);
  const [, setProgStatus] = useProgramStatus(program.id);
  const [status, setStatus] = useState<Status>("ready");
  const [rows, setRows] = useState<Row[]>([]);
  const [speed, setSpeed] = useStore<"1" | "2">("simSpeed", "1");
  const [tab, setTab] = useState<"tune" | "ref" | "ctrl" | "hints">(initialTab ?? (program.mistakes ? "hints" : program.code.includes("module_tunnel") ? "ctrl" : "tune"));
  const [hints, setHints] = useState<number[]>(() => program.mistakes?.map(() => 0) ?? []); // how much of each is open
  const [out, setOut] = useState<"console" | "ports">("console");
  const [portSource, setPortSource] = useState<"sim" | "hub">("sim");
  const [sel, setSel] = useState<{ line: number; start: number } | null>(null);
  const [showTune, setShowTune] = useStore("code:showTune", true);
  const [showOut, setShowOut] = useStore("code:showOut", true);
  const handle = useRef<RunHandle | null>(null);
  const cancelled = useRef(false);
  const stats = useRef({ maxLift: 0, carried: false });
  const [errLine, setErrLine] = useState<{ line: number; message: string } | null>(null);
  const hub = useSpikeHub();
  const pad = useGamepadRelay();
  const hubConnected = hub.state !== "disconnected" && hub.state !== "connecting";
  const running = status === "running" || status === "loading";
  const lines = code.split("\n");
  const origLines = program.code.split("\n");
  const dirty = code !== program.code;

  const add = (text: string, mark: Row["mark"] = "info") => setRows(r => [...r.slice(-300), { t: world.hub.time, mark, text }]);
  useEffect(() => () => { cancelled.current = true; handle.current?.stop(); world.hub.onEvent = null; }, [world]);
  useEffect(() => {
    if (status !== "running") return;
    return gamepadRelay.attachSimSink(pkt => world.hub.deliverTunnel(pkt));
  }, [status, world]);
  useEffect(() => spikeHub.onConsole(line => {
    setRows(r => [...r.slice(-300), { t: world.hub.time, mark: "out", text: `[hub] ${line}` }]);
  }), [world]);
  useEffect(() => { if (!hubConnected && portSource === "hub") setPortSource("sim"); }, [hubConnected, portSource]);

  function describe(e: HubEvent) {
    switch (e.type) {
      case "pair": return add(`Motors ${e.left} + ${e.right} paired${onWheels ? " as one drive base" : ""}`);
      case "move": return add(drives(e, onWheels));
      case "stopPair": {
        const d = SENSOR_PORT ? world.distance(SENSOR_PORT) : -1;
        return add(`${onWheels ? "Drive" : "Both motors"} stopped${d > 0 ? `: the sensor reads ${d} mm` : ""}`);
      }
      case "drove": return add(drove(e, onWheels, !program.mistakes)); // whether the robot turned is for the reader to see
      case "turned": {
        if (e.port !== LIFT_PORT) return add(`Motor ${e.port} turned ${e.degrees}°`);
        const mm = Math.round((Math.abs(e.degrees) / 360) * LIFT_MM_PER_TURN);
        const ps = world.payloadState();
        if (e.degrees < 0) return add(`Lifted the forks ${mm} mm: ${ps.carried ? "the pallet is on the forks" : "nothing on the forks"}`, ps.carried ? "ok" : "info");
        return add(`Lowered the forks ${mm} mm${stats.current.carried && !ps.carried ? ": the pallet is on the floor" : ""}`);
      }
      case "write": return add(`Light matrix shows “${e.text}”`);
      case "beep": return e.glides ? undefined : add(`Beep, ${e.freq} Hz`); // a tone that glides would fill the console
    }
  }

  function check(): { ok: boolean; text: string } | null {
    const ps = world.payloadState(), lift = world.liftMM(), s = stats.current;
    const goal = project.programs.find(p => p.id === program.id)?.check ?? program.check;
    if (goal) { const missing = goal(world); return missing ? { ok: false, text: `Goal missed. ${missing}` } : { ok: true, text: `Goal reached: ${program.goal}` }; }
    if (program.goalCheck === "deliver") {
      if (!s.carried) return { ok: false, text: "Goal missed. The pallet never moved. Did the forks get under it?" };
      if (ps.carried || ps.height > 1) return { ok: false, text: "Goal missed. The pallet is still on the forks. Lower it at the end." };
      if (ps.moved < 40) return { ok: false, text: "Goal missed. The pallet is back where it started. Carry it somewhere else first." };
      return { ok: true, text: `Goal reached: the pallet was picked up and set down ${(ps.moved / 10).toFixed(0)} cm away.` };
    }
    if (program.goalCheck === "lift") {
      if (s.maxLift < 30) return { ok: false, text: `Goal missed. The forks only rose ${Math.round(s.maxLift)} mm. Lift at least 30 mm.` };
      if (lift > 3) return { ok: false, text: `Goal missed. The forks are still ${Math.round(lift)} mm up. Lower them at the end.` };
      return { ok: true, text: `Goal reached: the forks rose ${Math.round(s.maxLift)} mm and came back down.` };
    }
    return null;
  }

  async function run() {
    if (running) return;
    cancelled.current = false;
    world.resetToStart(); world.starting = true;
    stats.current = { maxLift: 0, carried: false };
    setRows([]); setErrLine(null);
    world.hub.onEvent = describe;
    setStatus("loading");
    add("Run started");
    try {
      await loadPython();
      if (cancelled.current) return;
      setStatus("running");
      setProgStatus(s => (s === "done" ? s : "progress"));
      handle.current = await runProgram(code, world.hub, line => add(line, "out"), !!program.mistakes);
      await handle.current.done;
      if (cancelled.current) return;
      world.starting = false;
      const g = check();
      if (!g) { add("Program finished", "ok"); setStatus("finished"); if (program.type === "Sandbox") setProgStatus("done"); return; }
      add("Program finished", "ok");
      add(g.text, g.ok ? "ok" : "bad");
      setStatus(g.ok ? "reached" : "missed");
      if (g.ok) setProgStatus("done");
    } catch (e) {
      if (cancelled.current) return;
      world.starting = false;
      const msg = String((e as Error).message ?? e);
      add(msg, "bad");
      const help = hintFor(msg);
      if (help) add(help, "bad");
      // mark the line Python complained about
      const m = [...msg.matchAll(/line (\d+)/g)].pop();
      if (m) setErrLine({ line: +m[1], message: msg.split("\n").filter(Boolean).pop() ?? msg });
      setStatus("error");
    }
  }
  function stop() {
    if (!running) return;
    cancelled.current = true; handle.current?.stop(); world.starting = false;
    add("Stopped. Reset the world to start again from the beginning.", "bad");
    setStatus("stopped");
  }
  function reset() {
    stop();
    world.resetToStart();
    stats.current = { maxLift: 0, carried: false };
    setRows([]); setStatus("ready");
  }

  const selTok = sel ? tokenize(lines[sel.line] ?? "").find(k => k.t === "num" && k.start === sel.start) : undefined;
  const origTok = sel && origLines[sel.line] !== undefined ? tokenize(origLines[sel.line]).find(k => k.t === "num" && k.start === sel.start) : undefined;
  const setNumber = (v: number) => {
    if (!sel || !selTok) return;
    const L = lines[sel.line];
    const nl = [...lines];
    nl[sel.line] = L.slice(0, selTok.start) + String(v) + L.slice(selTok.start + selTok.s.length);
    setCode(nl.join("\n"));
  };
  const tune = sel && selTok ? tuneFor(lines[sel.line], selTok.start, +selTok.s, origTok && +origTok.s, onWheels) : null;
  const onKey = (e: React.KeyboardEvent) => {
    if (e.defaultPrevented) return; // the editor already handled it
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); run(); }
    else if (e.key === "Escape") { e.preventDefault(); stop(); }
  };
  const warn = rows.filter(r => r.mark === "bad").length;
  const pill = {
    ready: ["Ready", "var(--fill)", "var(--text-2)", "var(--faint)"],
    loading: ["Starting Python…", "var(--amber-bg)", "var(--amber-ink)", "var(--amber)"],
    running: ["Running", "var(--amber-bg)", "var(--amber-ink)", "var(--amber)"],
    finished: ["Finished", "var(--fill)", "var(--text-2)", "var(--blue)"],
    reached: ["Goal reached", "var(--blue-bg)", "var(--blue-ink)", "var(--blue)"],
    missed: ["Goal missed", "var(--red-bg)", "var(--red-ink)", "var(--red)"],
    error: ["Error", "var(--red-bg)", "var(--red-ink)", "var(--red)"],
    stopped: ["Stopped", "var(--fill)", "var(--text-2)", "var(--faint)"],
  }[status];
  const file = program.title.toLowerCase().replace(/[^a-z0-9]+/g, "_") + ".py";

  return (
    <div className="fullscreen" onKeyDown={onKey}>
      <header className="header-full runhead">
        <div>
          <a className="btn ghost" href={bench.back.href}><Icon name="back" />{bench.back.label}</a>
          <span className="vdiv" />
          {!/^(m|plan)-/.test(program.id) && <span className="mono muted progid" style={{ fontSize: 12 }}>{program.id}</span>}<span className="progtitle">{program.title}</span>
        </div>
        <div>
          <button className="btn primary tool" onClick={run} disabled={running} style={{ paddingLeft: 10 }}><PlayIcon />{running ? "Running…" : "Run"}<span className="kbd-d">⌘↵</span></button>
          <button className="btn tool" onClick={stop} disabled={!running}><StopIcon />Stop</button>
          <button className="btn ghost tool" onClick={reset} aria-label="Reset world"><Icon name="reset" /><span>Reset<span className="more"> world</span></span></button>
          <span className="vdiv" style={{ alignSelf: "center" }} />
          <DeployToHubButton code={code} label="Deploy" variant="accent" />
        </div>
        <div>
          <ControllerConnectPill compact />
          <HubConnectPill compact />
          <span className="status-pill" role="status" style={{ background: pill[1], color: pill[2] }}>{status === "loading" ? <GearWait /> : <span className="dot" style={{ background: pill[3] }} />}{pill[0]}</span>
          <Seg label="Simulation speed" value={speed} onChange={setSpeed} options={[["1", "1×"], ["2", "2×"]]} />
        </div>
      </header>
      <div className="content">
        <Split id="code" side="start" initial={560} min={340} max={1100}>
        <section style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }} aria-label="Code editor">
          <div className="filetabs">
            <span className="filetab"><span className="mono">{file}</span>{dirty && <span className="dot" style={{ background: "var(--amber)" }} title="Changed" />}</span>
            <span style={{ marginLeft: "auto", display: "flex", gap: 10, alignItems: "center" }}>
              {dirty && <button className="linkbtn" onClick={() => { setCode(program.code); setSel(null); }}>Reset code</button>}
              <Shortcuts />
              <span className="muted" style={{ fontSize: 12 }}>Python · hub API</span>
            </span>
          </div>
          <Split id="code:tune" dir="v" initial={230} min={110} max={600} hidden={!showTune}>
          <div className="editor-wrap">
            <CodeEditor value={code} onChange={setCode} readOnly={running} onRun={run} onStop={stop}
              tuned={sel} onPickNumber={(line, start) => { setSel({ line, start }); setTab("tune"); }} error={errLine} />
          </div>
          <div className="bottompanel">
            <div className="panelhead" role="tablist">
              <button role="tab" aria-selected={tab === "tune"} onClick={() => setTab("tune")}>Tune</button>
              <button role="tab" aria-selected={tab === "ref"} onClick={() => setTab("ref")}>Reference</button>
              <button role="tab" aria-selected={tab === "ctrl"} onClick={() => setTab("ctrl")}>
                Controller{(pad.connected || pad.virtualMode) && <span className="dot" style={{ background: "var(--blue)", marginLeft: 6 }} />}
              </button>
              {program.mistakes && <button role="tab" aria-selected={tab === "hints"} onClick={() => setTab("hints")}>Hints</button>}
              <button className="hide" onClick={() => setShowTune(false)} aria-label="Hide the tune panel" title="Hide"><Icon name="down" size={14} /></button>
            </div>
            {tab === "hints" && program.mistakes ? <Hints mistakes={program.mistakes} open={hints} setOpen={setHints} /> : tab === "ctrl" ? (
              <div className="code-ctrl-panel">
                <div className="code-ctrl-pad">
                  <DualSensePad state={pad.state} connected={pad.connected} interactive={pad.virtualMode && !pad.connected} compact />
                </div>
                <div className="code-ctrl-info">
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <b style={{ fontWeight: 500 }}>{pad.connected ? (pad.isDualSense ? "PS5 DualSense" : "Gamepad") : pad.virtualMode ? "Virtual pad" : "No controller connected"}</b>
                    <span className="tag-mono">{pad.hz} Hz</span>
                    <a className="linkbtn" style={{ marginLeft: "auto" }} href="#/controller">Setup guide →</a>
                  </div>
                  <span className="muted" style={{ fontSize: 12 }}>
                    {pad.connected
                      ? `Sticks (${pad.state.lx}, ${pad.state.ly}) · (${pad.state.rx}, ${pad.state.ry}) · Triggers L2 ${pad.state.l2}% / R2 ${pad.state.r2}%`
                      : "Pair via Bluetooth (Create + PS) or USB-C, then click Connect PS5 controller or press any button."}
                  </span>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    {!pad.connected && (
                      <button type="button" className="btn primary" onClick={() => void triggerConnectPS5()}>
                        <Icon name="gamepad" size={13} />Connect PS5
                      </button>
                    )}
                    <label className="checkline" style={{ fontSize: 12 }}>
                      <input type="checkbox" checked={pad.virtualMode} onChange={e => gamepadRelay.setVirtualMode(e.target.checked)} />
                      <span>Virtual / keyboard test</span>
                    </label>
                    <label className="checkline" style={{ fontSize: 12 }}>
                      <input type="checkbox" checked={pad.relayToHub} onChange={e => gamepadRelay.setRelayToHub(e.target.checked)} />
                      <span>Relay to hub (0x32)</span>
                    </label>
                  </div>
                </div>
              </div>
            ) : tab === "tune" ? (
              tune && selTok ? (
                <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                    <span className="muted">line {sel!.line + 1} · <b style={{ color: "var(--ink)", fontWeight: 500 }}>{tune.label}</b></span>
                    {origTok && origTok.s !== selTok.s && <button className="linkbtn" onClick={() => setNumber(+origTok.s)}>Reset to {origTok.s}</button>}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <button className="btn sq" aria-label="Smaller" onClick={() => setNumber(Math.max(tune.min, +selTok.s - tune.step))}>−</button>
                    <output className="tuneval">{selTok.s}<small>{tune.unit}</small></output>
                    <button className="btn sq" aria-label="Bigger" onClick={() => setNumber(Math.min(tune.max, +selTok.s + tune.step))}>+</button>
                    <span className="mono muted" style={{ fontSize: 10 }}>{tune.min}</span>
                    <input type="range" style={{ flex: 1, accentColor: "var(--orange)" }} min={tune.min} max={tune.max} step={tune.step} value={+selTok.s} aria-label={tune.label}
                      onChange={e => setNumber(+e.target.value)} />
                    <span className="mono muted" style={{ fontSize: 10 }}>{tune.max}</span>
                  </div>
                  <div className="callout"><span className="tx" style={{ fontSize: 12.5 }}>{tune.meaning(+selTok.s)}</span></div>
                </div>
              ) : (
                <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 4 }}>
                  <b style={{ fontWeight: 500 }}>Tune a number</b>
                  <span className="muted" style={{ fontSize: 12 }}>Click any orange number in the code to change it and see what it means. Then press Run.</span>
                </div>
              )
            ) : (
              <div style={{ overflow: "auto" }}>
                {REFERENCE.map(([sig, d]) => <div key={sig} className="userow" style={{ padding: "8px 16px" }}><code>{sig}</code><span>{d}</span></div>)}
              </div>
            )}
          </div>
          </Split>
          {!showTune && <div className="showbar"><span>Tune · Reference · Controller{program.mistakes && " · Hints"}</span><button onClick={() => setShowTune(true)}><Icon name="up" size={12} /> Show</button></div>}
        </section>

        <section style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }} aria-label="Simulator">
          <Split id="code:out" dir="v" initial={232} min={110} max={640} hidden={!showOut}>
          <div style={{ flex: 1, position: "relative", background: "var(--canvas)", minHeight: 0, container: "picture / size" }}>
            <div className="viewport">
              <Stage camera={bench.camera} resetKey="code" shadowAt={project.programCamera?.middle ?? project.programCamera?.target}>
                  <ModelView world={world} showProps={bench.props} highlight={false} />
                  <WorldTicker world={world} speed={+speed} />
                  <Watcher world={world} stats={stats} />
              </Stage>
            </div>
            <Clock world={world} idle={status === "ready"} />
            <Matrix world={world} />
            <div className="handson">
              {project.drums && !project.notes && <LiveScore world={world} />}
              {project.notes && <LiveNotes world={world} />}
              <LiveGraph world={world} />
              <LiveBars world={world} />
              {project.lever && <div className="cardbuttons"><button onClick={() => world.flip()}>{project.lever.label}</button></div>}
              {project.passers && <div className="cardbuttons" role="group" aria-label={project.passers.ask ?? "Send past"}><span>{project.passers.ask ?? "Send past"}</span>{project.passers.list.map((p, k) => <button key={p.name} onClick={() => world.passers?.send(k)}><i style={{ background: p.color }} />{p.name}</button>)}</div>}
              {project.tiles && <TileButtons world={world} tiles={project.tiles} />}
              {project.riders && <RiderButtons world={world} riders={project.riders} />}
              {project.slide && <SlideControl world={world} slide={project.slide} />}
              {shapes && <ShapeButtons world={world} shapes={shapes} now={shape} times={times} running={running} onTime={t => setTimes(all => ({ ...all, [shape]: t }))} onChoose={k => { reset(); setShape(k); }} />}
              {project.calls && <CallButtons world={world} calls={project.calls} />}
              {project.cards && <CardButtons world={world} cards={project.cards} />}
              {project.pan && <PanButtons world={world} pan={project.pan} />}
              {project.throws && <BoxButtons world={world} throws={project.throws} />}
              {project.dial && <DialButtons world={world} dial={project.dial} />}
              {project.finger && <FingerButtons world={world} finger={project.finger} />}
              {project.rounds && <BallButtons world={world} rounds={project.rounds} />}
              {project.freight && <FreightButtons world={world} freight={project.freight} />}
              {project.hold && <HoldButtons world={world} hold={project.hold} />}
              {project.push && <PushButtons world={world} push={project.push} />}
            </div>
          </div>
          <div className="outpanel">
            <div className="panelhead" role="tablist">
              <button role="tab" aria-selected={out === "console"} onClick={() => setOut("console")}>Console <span className={"countbadge" + (warn ? " warn" : "")}>{warn || rows.length}</span></button>
              <button role="tab" aria-selected={out === "ports"} onClick={() => setOut("ports")}>Hub ports</button>
              {out === "ports" && hubConnected && (
                <div style={{ marginLeft: "auto", display: "flex", alignItems: "center" }}>
                  <Seg label="Port telemetry source" value={portSource} onChange={setPortSource} options={[["sim", "Sim"], ["hub", "Real hub"]]} />
                </div>
              )}
              {out === "console" && <button className="linkbtn" style={{ marginLeft: "auto", alignSelf: "center", color: "var(--muted)" }} onClick={() => setRows([])}>Clear</button>}
              <button className="hide" style={out === "console" || (out === "ports" && hubConnected) ? { marginLeft: 6 } : undefined} onClick={() => setShowOut(false)} aria-label="Hide the console" title="Hide"><Icon name="down" size={14} /></button>
            </div>
            {out === "console" ? <Console rows={rows} /> : portSource === "hub" && hubConnected ? <RealHubPorts /> : <Ports world={world} project={project} lift={LIFT_PORT} sensor={SENSOR_PORT} />}
          </div>
          </Split>
          {!showOut && <div className="showbar"><span>Console <span className={"countbadge" + (warn ? " warn" : "")}>{warn || rows.length}</span> · Hub ports</span><button onClick={() => setShowOut(true)}><Icon name="up" size={12} /> Show</button></div>}
        </section>
        </Split>
      </div>
    </div>
  );
}

const COUNT = ["no", "one", "two", "three", "four", "five"];
/** What to look at in a program that is broken on purpose: for each mistake what goes wrong, where to look, and what belongs there. */
function Hints({ mistakes, open, setOpen }: { mistakes: Mistake[]; open: number[]; setOpen: (open: number[]) => void }) {
  const show = (k: number, item: HTMLElement | null) => {
    setOpen(open.map((n, j) => (j === k ? n + 1 : n)));
    if (open[k] === 2) item?.focus(); // the button goes with the last press
  };
  return (
    <div className="hints">
      <p>This program has {COUNT[mistakes.length] ?? mistakes.length} mistake{mistakes.length > 1 ? "s" : ""}. Run it first and watch. Mend what goes wrong first, then run it again.</p>
      <ol>
        {mistakes.map((m, k) => (
          <li key={k} tabIndex={-1} aria-live="polite">
            <b>Mistake {k + 1}</b>
            {open[k] > 0 && <span>{m.see}</span>}
            {open[k] > 1 && <span>{m.look}</span>}
            {open[k] > 2 && <><span className="mend"><code>{m.wrong.trim()}</code> → <code>{m.right.trim()}</code></span><span>{m.why}</span></>}
            {open[k] < 3 && <button className="linkbtn" onClick={e => show(k, e.currentTarget.closest("li"))}>{["Show what goes wrong", "Show where to look", "Show the answer"][open[k]]}</button>}
          </li>
        ))}
      </ol>
    </div>
  );
}

const REFERENCE: [string, string][] = [
  ["motor_pair.pair(pair, left, right)", "Join two motors so one command turns both. Call once at the start."],
  ["motor_pair.move(pair, steering, velocity=…)", "Start both motors and keep going until motor_pair.stop. Steering 0 is straight."],
  ["await motor_pair.move_for_degrees(pair, degrees, steering, velocity=…)", "Turn both motors by degrees. Negative goes backwards; steering 100 turns on the spot."],
  ["await motor.run_for_degrees(port, degrees, velocity)", "Turn one motor by degrees. Negative turns it the other way."],
  ["distance_sensor.distance(port.D)", "Distance to the nearest object in millimetres, or -1 if nothing is in range (5 cm to 2 m)."],
  ["color_sensor.reflection(port.E)", "How much light comes back from what is in front of it: dark is near 0, white near 100."],
  ["force_sensor.pressed(port.F)", "True while something pushes the button in."],
  ["motion_sensor.tilt_angles()", "Yaw, pitch and roll of the hub, in tenths of a degree."],
  ["await runloop.sleep_ms(ms)", "Wait without stopping the motors."],
  ["linegraph.plot(color.RED, x, y)", "Put a point on the line of this colour in the app's line graph. First: from app import linegraph, then linegraph.show(False)."],
  ["bargraph.change(color.RED, 1)", "Make the bar of this colour higher in the app's bar graph. First: from app import bargraph, then bargraph.show(False)."],
  ["light_matrix.write(text)", "Show text on the hub's 5×5 lights."],
  ["hub.config[\"module_tunnel\"].callback(fn)", "Receive live 10-byte PS5 controller packets (TunnelMessage 0x32): unpack with struct.unpack(\"<BBbbbbBBH\", data[:10])."],
];

function Console({ rows }: { rows: Row[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollTo(0, ref.current.scrollHeight); }, [rows]);
  return (
    <div className="console" ref={ref} aria-live="polite">
      {rows.length === 0 && <div className="empty">Press Run to start the simulation. Messages from your program appear here.</div>}
      {rows.map((r, i) => (
        <div key={i} className={"crow" + (r.mark === "bad" ? " warn" : "")}>
          <span className="tm">{r.t.toFixed(1)} s</span>
          <span className={"mk" + (r.mark === "ok" ? " ok" : r.mark === "bad" ? " bad" : "")}>{r.mark === "ok" ? "✓" : r.mark === "bad" ? "!" : "›"}</span>
          {r.mark === "out" || r.text.includes("\n") ? <pre>{r.text}</pre> : <span>{r.text}</span>}
        </div>
      ))}
    </div>
  );
}

/** Live readings from a connected physical SPIKE Prime 3 hub (DeviceNotification 0x3C). */
function RealHubPorts() {
  const hub = useSpikeHub();
  return (
    <div style={{ overflow: "auto" }}>
      {(["A", "B", "C", "D", "E", "F"] as Port[]).map(p => {
        const live = hub.ports[p];
        const name = live ? live.kind[0].toUpperCase() + live.kind.slice(1) : "Not connected";
        return (
          <div key={p} className="portrow" style={!live ? { opacity: .5 } : undefined}>
            <span className="portbadge">{p}</span>
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}><span className="dot" style={{ background: PORT_COLOR[p] ?? "#8A8E96" }} />{name}</span>
            <Bar pct={live?.pct ?? 0} color={PORT_COLOR[p] ?? "#8A8E96"} />
            <span className="mono" style={{ textAlign: "right", fontSize: 12 }}>{live?.summary ?? "—"}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Live readings of everything plugged into the hub. */
function Ports({ world, project, lift: LIFT_PORT, sensor: SENSOR_PORT }: { world: World; project: Project; lift?: Port; sensor?: Port }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 100); return () => clearInterval(t); }, []);
  const angles = world.hub.angles();
  return (
    <div style={{ overflow: "auto" }}>
      {(["A", "B", "C", "D", "E", "F"] as Port[]).map(p => {
        const c = project.components.find(x => x.port === p);
        let pct = 0, val = "—", name = c?.name ?? "Not connected";
        if (angles[p] !== undefined) {
          const a = angles[p];
          if (p === LIFT_PORT) { const mm = world.liftMM(); pct = (mm / 48) * 100; val = `${Math.round(a)}° · ${Math.round(mm)} mm`; }
          else { pct = (((a % 360) + 360) % 360) / 3.6; val = `${Math.round(a)}°`; }
        } else if (p === SENSOR_PORT) {
          const d = world.distance(p);
          pct = d > 0 ? (d / 2000) * 100 : 0; val = d > 0 ? `${(d / 10).toFixed(1)} cm` : "— cm";
        } else if (project.placements.some(x => x.part === "colour" && x.args?.port === p)) {
          const k = world.colour(p);
          pct = k.light; val = `${COLOUR_NAMES[k.colour] ?? "nothing"}, ${k.light} %`;
        } else if (project.placements.some(x => x.part === "force" && x.args?.port === p)) {
          const f = world.force(p);
          pct = f * 10; val = `${f.toFixed(1)} N`;
        } else name = "Not connected";
        return (
          <div key={p} className="portrow" style={name === "Not connected" ? { opacity: .5 } : undefined}>
            <span className="portbadge">{p}</span>
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}><span className="dot" style={{ background: PORT_COLOR[p] }} />{name}</span>
            <Bar pct={pct} color={PORT_COLOR[p]} />
            <span className="mono" style={{ textAlign: "right", fontSize: 12 }}>{val}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Watches the world while a program runs: highest lift, whether the pallet was carried (for the goal check). */
function Watcher({ world, stats }: { world: World; stats: React.MutableRefObject<{ maxLift: number; carried: boolean }> }) {
  useFrame(() => {
    stats.current.maxLift = Math.max(stats.current.maxLift, world.liftMM());
    if (world.payloadState().carried) stats.current.carried = true;
  });
  return null;
}

function Clock({ world, idle }: { world: World; idle: boolean }) {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    const f = () => { if (el.current) el.current.textContent = `t = ${(idle ? 0 : world.hub.time).toFixed(1)} s`; raf = requestAnimationFrame(f); };
    f();
    return () => cancelAnimationFrame(raf);
  }, [world, idle]);
  return <span className="clock" ref={el} />;
}

function Matrix({ world }: { world: World }) {
  const [m, setM] = useState(world.hub.matrix), [lights, setLights] = useState(world.hub.pixels);
  useEffect(() => {
    const on = () => { setM(world.hub.matrix); setLights(world.hub.pixels); };
    world.hub.listeners.add(on);
    return () => { world.hub.listeners.delete(on); };
  }, [world]);
  const drawn = picture(m), on = lights ?? drawn;
  if (on) return <div className="matrix lights" role="img" aria-label={lights ? "Hub light matrix, lights set one by one" : `Hub light matrix, the picture ${m.slice(4)}`}>{on.map((b, i) => <i key={i} style={{ opacity: 0.12 + (0.88 * b) / 100 }} />)}</div>;
  return m ? <div className="matrix" aria-label="Hub light matrix">{m}</div> : null;
}

/** Hold a coloured card in front of the sensor, and take it away again. */
function CardButtons({ world, cards }: { world: World; cards: NonNullable<Project["cards"]> }) {
  const [now, setNow] = useState(world.cardNo());
  useEffect(() => { const t = setInterval(() => setNow(world.cardNo()), 60); return () => clearInterval(t); }, [world]);
  return (
    <div className="cardbuttons" role="group" aria-label={cards.ask ?? "Hold up a card"}>
      <span>{cards.ask ?? "Hold up a card"}</span>
      {cards.list.map((c, k) => (
        <button key={c.name} aria-pressed={now === k} onClick={() => { world.hold(now === k && !cards.tap ? null : k); setNow(world.cardNo()); }}><i style={{ background: c.color }} />{c.name}</button>
      ))}
    </div>
  );
}

/** Choose one of the robot's shapes. With a track, each button also shows how long that shape took the last time. */
function ShapeButtons({ world, shapes, now, times, running, onTime, onChoose }: { world: World; shapes: NonNullable<Project["shapes"]>; now: number; times: Record<number, number>; running: boolean; onTime: (t: number) => void; onChoose: (k: number) => void }) {
  const told = useRef(onTime); told.current = onTime;
  useEffect(() => { let last = world.track?.time ?? null; const t = setInterval(() => { const time = world.track?.time ?? null; if (time !== last && time !== null) told.current(time); last = time; }, 100); return () => clearInterval(t); }, [world]);
  return (
    <div className="cardbuttons shapes" role="group" aria-label={shapes.ask}>
      <span>{shapes.ask}</span>
      {shapes.list.map((c, k) => <button key={c.name} aria-pressed={now === k} disabled={running && now !== k} title={running && now !== k ? "Press Stop first" : undefined} onClick={() => { if (k !== now) onChoose(k); }}>{c.name}{times[k] !== undefined && <span className="mono">{times[k].toFixed(1)} s</span>}</button>)}
    </div>
  );
}

/** Press a button of the robot for a moment. */
function CallButtons({ world, calls }: { world: World; calls: NonNullable<Project["calls"]> }) {
  const down = () => calls.list.map((_, k) => (world.calls?.down(k, world.hub.time) ? k : "")).join();
  const [now, setNow] = useState(down);
  useEffect(() => { const t = setInterval(() => setNow(down()), 60); return () => clearInterval(t); }, [world]);
  return (
    <div className="cardbuttons" role="group" aria-label={calls.ask}>
      <span>{calls.ask}</span>
      {calls.list.map((c, k) => <button key={c.name} aria-pressed={now.split(",").includes(String(k))} onClick={() => world.calls?.press(k, world.hub.time)}>{c.name}</button>)}
    </div>
  );
}

/** Pull a slide out and push it in. Until somebody does, it shows where the visitors have it. */
function SlideControl({ world, slide }: { world: World; slide: NonNullable<Project["slide"]> }) {
  const [now, setNow] = useState(0), [mine, setMine] = useState<number | null>(null);
  useEffect(() => { const t = setInterval(() => { setNow(Math.round(world.slide?.mm ?? 0)); if (!world.slide?.own) setMine(null); }, 60); return () => clearInterval(t); }, [world]);
  const mm = mine ?? now;
  return (
    <label className="cardbuttons slidebar">
      <span>{slide.ask}</span>
      <input type="range" min={0} max={slide.most} step={1} value={mm} aria-valuetext={`${mm} mm out`} onChange={e => { const x = +e.target.value; setMine(x); world.slideTo(x); }} />
      <output>{mm} mm</output>
    </label>
  );
}

/** Who waits at which stop, and where they want to get off. */
function RiderButtons({ world, riders }: { world: World; riders: NonNullable<Project["riders"]> }) {
  const [, draw] = useState(0), r = world.riders!, change = (what: () => void) => { what(); setLater(r.later); draw(n => n + 1); }, [later, setLater] = useState(r.later);
  useEffect(() => { const t = setInterval(() => setLater(r.later), 200); return () => clearInterval(t); }, [r]);
  return (
    <div className={"cardbuttons riders" + (later ? " later" : "")} role="group" aria-label={riders.ask}>
      <span role="status">{later ? "From the next run" : riders.ask}</span>
      {riders.list.map((p, i) => {
        const { from, to } = r.trips[i];
        return (
          <div key={p.name} role="group" aria-label={p.name}>
            <i style={{ background: p.color }} title={p.name} />
            <button title="Gets on at" aria-label={from === null ? "Stays at home" : `Gets on at stop ${from + 1}`} onClick={() => change(() => r.nextFrom(i))}>{from === null ? "home" : from + 1}</button>
            <span aria-hidden="true">→</span>
            <button title="Gets off at" aria-label={from === null ? "Gets off nowhere" : `Gets off at stop ${to + 1}`} aria-disabled={from === null} onClick={() => change(() => r.nextTo(i))}>{from === null ? "–" : to + 1}</button>
          </div>
        );
      })}
      <button aria-disabled={!r.changed} onClick={() => change(() => r.back())}>Put back</button>
    </div>
  );
}

/** Put something on the pan of a scale, and take it off again. */
function PanButtons({ world, pan }: { world: World; pan: NonNullable<Project["pan"]> }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { const t = setInterval(() => setNow(world.pan?.chosen ?? null), 60); return () => clearInterval(t); }, [world]);
  return (
    <div className="cardbuttons" role="group" aria-label={pan.ask}>
      <span>{pan.ask}</span>
      {pan.things.map((c, k) => <button key={c.name} aria-pressed={now === k} onClick={() => world.pan?.put(now === k ? null : k)}><i style={{ background: c.color }} />{c.name}</button>)}
    </div>
  );
}

/** Stand the box somewhere else. */
function BoxButtons({ world, throws }: { world: World; throws: NonNullable<Project["throws"]> }) {
  const [now, setNow] = useState<number | null>(null), stays = world.project.placements[throws.box].part === "mat";
  useEffect(() => { const t = setInterval(() => setNow(world.throws?.chosen || stays ? world.throws!.place : null), 60); return () => clearInterval(t); }, [world, stays]);
  return (
    <div className="cardbuttons boxes" role="group" aria-label={throws.ask}>
      <span>{throws.ask}</span>
      {throws.places.map((p, k) => <button key={p.name} aria-pressed={now === k} onClick={() => world.throws?.stand(k)}>{p.name}</button>)}
      {!stays && <button aria-pressed={now === null} onClick={() => world.throws?.stand(null)}>moves after a hit</button>}
    </div>
  );
}

/** Give the robot a push. The button stays down until the hand has let go. */
function PushButtons({ world, push }: { world: World; push: NonNullable<Project["push"]> }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { const t = setInterval(() => setNow(world.pusher?.next ?? null), 60); return () => clearInterval(t); }, [world]);
  return (
    <div className="cardbuttons" role="group" aria-label={push.ask}>
      <span>{push.ask}</span>
      {push.by.map((c, k) => <button key={c.name} aria-pressed={now === k} onClick={() => world.pusher?.push(k)}><i style={{ background: c.color }} />{c.name}</button>)}
    </div>
  );
}

/** Tell the finger under the arm what to want, or to let go. */
function FingerButtons({ world, finger }: { world: World; finger: NonNullable<Project["finger"]> }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { const t = setInterval(() => setNow(world.finger?.wants ?? null), 60); return () => clearInterval(t); }, [world]);
  return (
    <div className="cardbuttons" role="group" aria-label={finger.ask}>
      <span>{finger.ask}</span>
      {finger.list.map((c, k) => <button key={c.name} aria-pressed={now === k} onClick={() => world.finger?.want(k)}><i style={{ background: c.color }} />{c.name}</button>)}
      <button aria-pressed={now === null} onClick={() => world.finger?.want(null)}>Let go</button>
    </div>
  );
}

/** Choose how many balls go round on the tray. */
function BallButtons({ world, rounds }: { world: World; rounds: NonNullable<Project["rounds"]> }) {
  const [now, setNow] = useState(1);
  useEffect(() => { const t = setInterval(() => setNow(world.rounds?.count ?? 1), 60); return () => clearInterval(t); }, [world]);
  return (
    <div className="cardbuttons" role="group" aria-label={rounds.ask}>
      <span>{rounds.ask}</span>
      {rounds.names.map((name, k) => <button key={name} aria-pressed={now === k + 1} onClick={() => world.rounds?.want(k + 1)}>{name}</button>)}
    </div>
  );
}

/** Choose how many parcels lie on the robot. */
function FreightButtons({ world, freight }: { world: World; freight: NonNullable<Project["freight"]> }) {
  const [now, setNow] = useState(world.loaded);
  useEffect(() => { const t = setInterval(() => setNow(world.loaded), 60); return () => clearInterval(t); }, [world]);
  return (
    <div className="cardbuttons" role="group" aria-label={freight.ask}>
      <span>{freight.ask}</span>
      {freight.names.map((name, k) => <button key={name} aria-pressed={now === k} onClick={() => { world.load(k); setNow(world.loaded); }}>{name}</button>)}
    </div>
  );
}

/** Choose what somebody puts on the table for the hand, or one thing after the other. */
function HoldButtons({ world, hold }: { world: World; hold: NonNullable<Project["hold"]> }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { const t = setInterval(() => setNow(world.things?.wants ?? null), 60); return () => clearInterval(t); }, [world]);
  return (
    <div className="cardbuttons things" role="group" aria-label={hold.ask}>
      <span>{hold.ask}</span>
      <button aria-pressed={now === null} onClick={() => world.things?.want(null)}>In turn</button>
      {hold.list.map((c, k) => <button key={c.name} aria-pressed={now === k} onClick={() => world.things?.want(k)}><i style={{ background: c.color }} />{c.name}</button>)}
    </div>
  );
}

/** Turn a dial to a number. The buttons stay down until the hand has been there. */
function DialButtons({ world, dial }: { world: World; dial: NonNullable<Project["dial"]> }) {
  const [now, setNow] = useState("");
  useEffect(() => { const t = setInterval(() => setNow(world.dial?.want.join() ?? ""), 60); return () => clearInterval(t); }, [world]);
  const want = now ? now.split(",").map(Number) : [];
  return (
    <div className="cardbuttons digits" role="group" aria-label={dial.ask}>
      <span>{dial.ask}</span>
      {Array.from({ length: dial.numbers }, (_, k) => <button key={k} aria-pressed={want.includes(k)} onClick={() => world.dial?.to(k)}>{k}</button>)}
    </div>
  );
}

/** The keyboard shortcuts, one click away. */
function Shortcuts() {
  const [open, setOpen] = useState(false);
  return (
    <span style={{ position: "relative" }}>
      <button className="linkbtn" style={{ color: "var(--text-2)" }} aria-expanded={open} onClick={() => setOpen(o => !o)}>Shortcuts</button>
      {open && (
        <div className="shortcuts" role="dialog" aria-label="Keyboard shortcuts" onMouseLeave={() => setOpen(false)}>
          {SHORTCUTS.map(([k, v]) => <div key={k}><span className="kbdset">{k}</span><span>{v}</span></div>)}
        </div>
      )}
    </span>
  );
}

/** Plain words for the errors the hub gives, here and on the real robot. */
function hintFor(msg: string) {
  if (/ENODEV|Errno 19/.test(msg)) return "ENODEV means \"no device\": the hub found nothing on a port the program uses. Check each cable is in the right port (the build's Cables step lists them) and pushed in until it clicks, then run again.";
  if (/ETIMEDOUT|Errno 110/.test(msg)) return "ETIMEDOUT: a device didn't answer in time. Unplug and replug its cable, then run again.";
  return null;
}
