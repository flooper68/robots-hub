import type { ReactNode } from "react";

/** Line icons from the design (24 × 24, stroke = currentColor). */
const P: Record<string, string[]> = {
  build: ["M14.5 5.5a4 4 0 0 0-5 5L4 16v4h4l5.5-5.5a4 4 0 0 0 5-5l-2.6 2.6-2.4-.6-.6-2.4z"],
  program: ["M9 7l-5 5 5 5M15 7l5 5-5 5"],
  mechanisms: ["M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"],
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
  eye: ["M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z", "M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z"],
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
