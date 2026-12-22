import { useEffect, useRef } from "react";
import { KIT } from "../library/kit";
import { mechanismById, CAT_COLOR } from "../library/mechanisms";
import { partInfo, partSize } from "../library/parts";
import { PartView, partLdraw, trayRotation } from "../parts/catalog";
import type { PartRef } from "../projects/types";
import { Stage } from "../scene/Stage";
import { Fitted, usePartReady } from "../scene/Thumbs";
import { Dot, Icon } from "./ui";

export interface DialogPart extends PartRef { key: string; name: string; qty: number }

/** A part up close: turnable 3D view, what it's for, and how many the set has. Esc or the backdrop closes it. */
export function PartDialog({ part, onClose, usedIn }: { part: DialogPart; onClose: () => void; usedIn?: number[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    const close = () => onClose();
    d.addEventListener("close", close);
    return () => d.removeEventListener("close", close);
  }, [onClose]);
  const info = partInfo(part), size = partSize(part), loaded = usePartReady(part);
  const l = partLdraw(part);
  const kit = KIT.find(k => l.ids.includes(k.ldraw) && (l.code === undefined || l.code === k.code));
  return (
    <dialog ref={ref} className="partdialog" onClick={e => { if (e.target === ref.current) ref.current?.close(); }} aria-label={part.name}>
      <div className="pd-body">
        <div className="pd-view">
          <div className="viewport">
            <Stage camera={{ pos: [10, 9, 14], target: [0, 1.5, 0] }} resetKey={part.key} shadowSize={30} autoRotate>
                {loaded && <Fitted rot={trayRotation(part)} margin={1.0}><PartView part={part.part} args={part.args} /></Fitted>}
            </Stage>
          </div>
          <span className="pd-hint">Drag to turn</span>
        </div>
        <div className="pd-text">
          <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}>
              <span className="eyebrow">{info.cat}</span>
              <h2 className="h1p">{part.name}</h2>
            </div>
            <button className="btn ghost" style={{ padding: "0 6px" }} onClick={() => ref.current?.close()} aria-label="Close"><Icon name="close" /></button>
          </div>
          <p className="body">{info.desc}</p>
          {info.tip && <div className="callout"><span className="clbl">How to use it</span><span className="tx">{info.tip}</span></div>}
          <dl className="dl" style={{ gridTemplateColumns: "100px 1fr", alignItems: "start" }}>
            <dt>This step</dt><dd>× {part.qty}</dd>
            {size && <><dt>Size</dt><dd>{size}</dd></>}
            {info.connects && <><dt>Connects to</dt><dd>{info.connects}</dd></>}
            {kit && <><dt>In the set</dt><dd>{[kit.qty.core && `${kit.qty.core} in the core set`, kit.qty.expansion && `${kit.qty.expansion} in the expansion set`].filter(Boolean).join(" · ")}</dd></>}
            {usedIn && usedIn.length > 0 && <><dt>Used in steps</dt><dd style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{usedIn.map(s => <a key={s} className="lessonchip" href={`#/play/${s}`} onClick={() => ref.current?.close()}>{s}</a>)}</dd></>}
            {info.mechanisms && <><dt>Mechanism</dt><dd style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{info.mechanisms.map(id => { const m = mechanismById(id); return m && <a key={id} className="chip lg" href={`#/mechanisms/${id}`} onClick={() => ref.current?.close()}><Dot color={CAT_COLOR[m.cat]} />{m.name}</a>; })}</dd></>}
          </dl>
          <a className="linkbtn" style={{ alignSelf: "flex-start" }} href={`#/parts/${encodeURIComponent(part.key)}`} onClick={() => ref.current?.close()}>Open in the parts library →</a>
        </div>
      </div>
    </dialog>
  );
}
