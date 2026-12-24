import type { ReactNode } from "react";

/** Boxes in a row; `at` is how many are shown. */
export const Row = ({ at = 99, arrows, items }: { at?: number; arrows?: boolean; items: { t: ReactNode; d?: ReactNode; c?: "dark" | "yellow" | "sky" }[] }) => (
  <div className="c-row">
    {items.map((x, i) => [
      arrows && i > 0 ? <span key={"a" + i} className={"c-arrow" + (i < at ? "" : " c-off")}>→</span> : null,
      <div key={i} className={`c-box${x.c ? ` c-${x.c}` : ""}${i < at ? "" : " c-off"}`}><b>{x.t}</b>{x.d}</div>,
    ])}
  </div>
);
export const Title = ({ children }: { children: ReactNode }) => <h2 className="c-title">{children}</h2>;
/** A terminal. Lines that start with "$ " are typed by you; the others are what comes back. `at` is how many are shown. */
export const Term = ({ at = 99, lines }: { at?: number; lines: string[] }) => (
  <div className="c-term">{lines.map((l, i) => <div key={i} className={i < at ? "" : "c-off"}>{l.startsWith("$ ") ? <><b>$ </b>{l.slice(2)}</> : <i>{l || " "}</i>}</div>)}</div>
);
