import { useEffect, useSyncExternalStore } from "react";
import { Icon } from "./ui";

/** One short message at the bottom of the screen, with a way back for what was just done. */
interface Toast { id: number; text: string; undo?: () => void; bad?: boolean }
let cur: Toast | null = null;
let n = 0;
const subs = new Set<() => void>();
const set = (t: Toast | null) => { cur = t; subs.forEach(f => f()); };
export function toast(text: string, opts: { undo?: () => void; bad?: boolean } = {}) { set({ id: ++n, text, ...opts }); }
export const clearToast = () => set(null);

export function Toasts() {
  const t = useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => cur);
  useEffect(() => {
    if (!t) return;
    const timer = setTimeout(() => cur === t && set(null), t.undo || t.bad ? 10_000 : 4_000);
    return () => clearTimeout(timer);
  }, [t]);
  return (
    <div className="toasts" role="status">
      {t && (
        <div key={t.id} className={"toast" + (t.bad ? " bad" : "")}>
          <span>{t.text}</span>
          {t.undo && <button onClick={() => { t.undo!(); set(null); }}>Undo</button>}
          <button className="x" onClick={() => set(null)} aria-label="Dismiss"><Icon name="close" size={13} width={2} /></button>
        </div>
      )}
    </div>
  );
}
