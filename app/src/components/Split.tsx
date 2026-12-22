import { Children, ReactNode, useRef } from "react";
import { useStore } from "../state";

/**
 * Two panes with a draggable divider between them. One pane (`side`) has a
 * size in px that the divider changes and that is remembered per `id`; the
 * other takes the rest. `hidden` folds the sized pane away. Double-click the
 * divider to go back to the starting size. Arrow keys move it when focused.
 */
export function Split({ id, dir = "h", side = "end", initial, min = 160, max = 900, hidden = false, children, className, style }: {
  id: string; dir?: "h" | "v"; side?: "start" | "end"; initial: number; min?: number; max?: number; hidden?: boolean;
  children: ReactNode; className?: string; style?: React.CSSProperties;
}) {
  const [size, setSize] = useStore<number>(`split:${id}`, initial);
  const [a, b] = Children.toArray(children);
  const drag = useRef<{ start: number; size: number } | null>(null);
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  const s = clamp(size);
  const track = hidden ? (side === "start" ? "0px 0px minmax(0,1fr)" : "minmax(0,1fr) 0px 0px")
    : side === "start" ? `${s}px 1px minmax(0,1fr)` : `minmax(0,1fr) 1px ${s}px`;
  const sign = side === "start" ? 1 : -1;
  const onDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { start: dir === "h" ? e.clientX : e.clientY, size: s };
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const d = (dir === "h" ? e.clientX : e.clientY) - drag.current.start;
    setSize(clamp(drag.current.size + sign * d));
  };
  const onUp = () => { drag.current = null; };
  const onKey = (e: React.KeyboardEvent) => {
    const k = dir === "h" ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
    const i = k.indexOf(e.key);
    if (i < 0) return;
    e.preventDefault();
    setSize(clamp(s + (i ? 1 : -1) * sign * (e.shiftKey ? 64 : 16)));
  };
  return (
    <div className={"split " + (className ?? "")} style={{ ...(dir === "h" ? { gridTemplateColumns: track } : { gridTemplateRows: track }), ...style }}>
      <div className="split-pane" hidden={hidden && side === "start"}>{a}</div>
      <div
        className={"divider " + dir} role="separator" aria-orientation={dir === "h" ? "vertical" : "horizontal"} tabIndex={hidden ? -1 : 0}
        aria-valuenow={Math.round(s)} aria-valuemin={min} aria-valuemax={max} aria-label="Drag to resize"
        hidden={hidden} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        onDoubleClick={() => setSize(initial)} onKeyDown={onKey}
      />
      <div className="split-pane" hidden={hidden && side === "end"}>{b}</div>
    </div>
  );
}
