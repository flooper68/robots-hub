import type { ReactNode } from "react";
import { gearPath, holePath } from "../gear";

/** Line icons from the design (24 × 24, stroke = currentColor). */
const P: Record<string, string[]> = {
  build: ["M14.5 5.5a4 4 0 0 0-5 5L4 16v4h4l5.5-5.5a4 4 0 0 0 5-5l-2.6 2.6-2.4-.6-.6-2.4z"],
  program: ["M9 7l-5 5 5 5M15 7l5 5-5 5"],
  mechanisms: ["M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"],
  course: ["M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z", "M12 6.5v13"],
  libraries: ["M5 4h4v16H5zM9 4h4v16H9z", "M14.5 5.2l3.8-1 3.9 14.6-3.8 1z"],
  parts: ["M4 8l8-4 8 4v8l-8 4-8-4z", "M4 8l8 4 8-4M12 12v8"],
  anatomy: ["M12 3l8 4.5v9L12 21l-8-4.5v-9z", "M12 12l8-4.5M12 12v9M12 12L4 7.5"],
  arrow: ["M5 12h14M13 6l6 6-6 6"],
  back: ["M19 12H5M11 6l-6 6 6 6"],
  close: ["M6 6l12 12M18 6L6 18"],
  step: ["M5 5v14M10 6l8 6-8 6z"],
  reset: ["M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4"],
  search: ["M11 4.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13zM20 20l-4-4"],
  tick: ["M5 12l5 5 9-10"],
  check: ["M20 6L9 17l-5-5"],
  model: ["M12 3l8 4.5v9L12 21l-8-4.5v-9z"],
  down: ["M6 9l6 6 6-6"],
  up: ["M6 15l6-6 6 6"],
  plus: ["M12 5v14M5 12h14"],
  pencil: ["M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19z", "M14 6.5l3.5 3.5"],
  copy: ["M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1z", "M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"],
  trash: ["M4 7h16M9 7V4.5h6V7M6 7l1 13h10l1-13M10 11v5M14 11v5"],
  export: ["M12 15V4M7.5 8.5L12 4l4.5 4.5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"],
  import: ["M12 4v11M7.5 10.5L12 15l4.5-4.5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"],
  undo: ["M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3"],
  redo: ["M16 5l4 4-4 4M20 9H10a5 5 0 0 0 0 10h3"],
  fit: ["M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"],
  move: ["M12 3v18M3 12h18M9.5 5.5L12 3l2.5 2.5M9.5 18.5L12 21l2.5-2.5M5.5 9.5L3 12l2.5 2.5M18.5 9.5L21 12l-2.5 2.5"],
  turn: ["M19 12a7 7 0 1 1-2-4.9M17 3v4.5h-4.5"],
  flip: ["M4 12h16M8 8l4-4 4 4M8 16l4 4 4-4"],
  hole: ["M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7z", "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z"],
  warn: ["M12 8v5M12 16.5h.01M10.3 4.2L2.9 17.2A2 2 0 0 0 4.6 20h14.8a2 2 0 0 0 1.7-2.8L13.7 4.2a2 2 0 0 0-3.4 0z"],
  eye: ["M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z", "M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z"],
  bluetooth: ["M6.5 6.5l11 11L12 22V2l5.5 4.5-11 11"],
  usb: ["M12 3v14M9 6l3-3 3 3M6 12v-1a2 2 0 0 1 2-2h4M18 11v-1a2 2 0 0 0-2-2h-4M10 19a2 2 0 1 0 4 0a2 2 0 1 0-4 0"],
  gamepad: ["M6 11h4M8 9v4M15 12h.01M18 10h.01M6.5 7h11a4.5 4.5 0 0 1 4.4 5.4l-.8 3.8A2.8 2.8 0 0 1 18.4 18a2.8 2.8 0 0 1-2.2-1.1l-1.2-1.4H9l-1.2 1.4A2.8 2.8 0 0 1 5.6 18a2.8 2.8 0 0 1-2.7-1.8l-.8-3.8A4.5 4.5 0 0 1 6.5 7z"],
  upload: ["M12 16V4M7 9l5-5 5 5M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2"],
};
export function Icon({ name, size = 16, width = 1.8 }: { name: keyof typeof P | string; size?: number; width?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {(P[name] ?? []).map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}
export const PlayIcon = ({ size = 12 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor" /></svg>
);
export const StopIcon = ({ size = 12 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2.5" fill="currentColor" /></svg>
);
const GEAR = gearPath(12) + holePath(0, 0, 2.4);
/** Waiting for something small, such as a picture or Python: a turning gear. */
export const GearWait = ({ size = 14 }: { size?: number }) => (
  <svg className="gearwait" width={size} height={size} viewBox="-7 -7 14 14" aria-hidden="true"><path d={GEAR} fill="currentColor" fillRule="evenodd" /></svg>
);
/** The logo: a head made of kit parts. Same drawing as the site's favicon. */
export const Mark = () => (
  <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#F2C94C" /><rect x="3.5" y="5" width="25" height="14" rx="7" fill="#18191B" /><circle cx="10.5" cy="12" r="3.5" fill="#F2C94C" /><path d="M17.8 12h7.4M21.5 8.3v7.4" stroke="#F2C94C" strokeWidth="2.7" /><rect x="8.5" y="21.5" width="15" height="5.5" rx="2.75" fill="#18191B" /></svg>
);

export type Status = "done" | "progress" | "todo" | "missing";
/** 14 px status icon: done (blue tick), in progress (half amber), not started (dashed), missing (red). */
export function StatusIcon({ s, size = 14 }: { s: Status; size?: number }) {
  if (s === "done") return <svg width={size} height={size} viewBox="0 0 16 16" role="img" aria-label="Done"><circle cx="8" cy="8" r="7" fill="#2569C2" /><path d="M5 8.2l2 2 4-4.2" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  if (s === "progress") return <svg width={size} height={size} viewBox="0 0 16 16" role="img" aria-label="In progress"><circle cx="8" cy="8" r="6.2" fill="none" stroke="#D9A21B" strokeWidth="1.6" /><path d="M8 4.2A3.8 3.8 0 0 1 8 11.8z" fill="#D9A21B" /></svg>;
  if (s === "missing") return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#B42318" strokeWidth="2.4" strokeLinecap="round" role="img" aria-label="Missing"><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 17h.01" /></svg>;
  return <svg width={size} height={size} viewBox="0 0 16 16" role="img" aria-label="Not started"><circle cx="8" cy="8" r="6.2" fill="none" stroke="#A3A7AE" strokeWidth="1.6" strokeDasharray="2.2 2" /></svg>;
}

export function Bar({ pct, thick, color, width }: { pct: number; thick?: boolean; color?: string; width?: number }) {
  const c = color ?? (pct >= 100 ? "#2569C2" : "#D9A21B");
  return <span className={"bar" + (thick ? " thick" : "")} style={{ width }}><span style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: c }} /></span>;
}

export function Dot({ color }: { color: string }) { return <span className="dot" style={{ background: color }} />; }

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, n]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{n}</button>)}
    </div>
  );
}

export const PORT_COLOR: Record<string, string> = { A: "#2569C2", B: "#2569C2", C: "#C2610C", D: "#12866F", E: "#12866F" };
export function PortChip({ port, children }: { port: string; children?: ReactNode }) {
  return <span className="chip lg"><Dot color={PORT_COLOR[port] ?? "#8A8E96"} />{children ?? `Port ${port}`}</span>;
}

/** Whether this build step's parts are put in, as a check mark in the corner of the 3D scene. */
export function AppliedCheck({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button className="applycheck" aria-pressed={on} onClick={() => onChange(!on)} title={on ? "Take this step's parts out again" : "Put this step's parts in"}>
      <span className="ring"><svg viewBox="0 0 12 12"><path d="M2.2 6.3l2.4 2.4 5.2-5.4" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
      {on ? "Applied" : "Apply step"}
    </button>
  );
}
