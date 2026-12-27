/**
 * Reusable SPIKE Prime 3 Hub connection pill and one-button Deploy control,
 * shared by the Program list, Code editor, and Controller screens.
 */
import { useEffect, useRef, useState } from "react";
import { spikeHub, useSpikeHub } from "../hub/spike";
import { isBluetoothSupported, isSerialSupported, type TransportKind } from "../hub/transport";
import { toast } from "./Toasts";
import { GearWait, Icon, StopIcon } from "./ui";

const SLOTS = Array.from({ length: 20 }, (_, i) => i);

/** Compact header control showing hub state + slot selector + BLE/USB connect menu. */
export function HubConnectPill({ compact = false }: { compact?: boolean }) {
  const hub = useSpikeHub();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const bleOk = isBluetoothSupported();
  const usbOk = isSerialSupported();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  async function connect(mode: TransportKind) {
    setOpen(false);
    try {
      await spikeHub.connect(mode);
      toast(`Connected to ${spikeHub.getSnapshot().name || "SPIKE Prime Hub"}.`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (!/cancelled/i.test(msg)) toast(msg, { bad: true });
    }
  }

  const connected = hub.state !== "disconnected" && hub.state !== "connecting";
  const dotColor = hub.state === "running"
    ? "var(--teal)"
    : connected ? "var(--blue)" : hub.state === "connecting" ? "var(--amber)" : "var(--faint)";

  return (
    <div className="hubpill-wrap" ref={wrapRef}>
      <button
        type="button"
        className={"btn hubpill" + (connected ? " on" : "")}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(o => !o)}
        title={connected ? `${hub.name} · Slot ${hub.slot}` : "Connect a SPIKE Prime 3 hub over Bluetooth or USB"}
      >
        {hub.state === "connecting" || hub.state === "uploading"
          ? <GearWait size={13} />
          : <span className="dot" style={{ background: dotColor }} />}
        <Icon name={hub.transport === "usb" ? "usb" : "bluetooth"} size={13} />
        <span className="hubpill-label">
          {hub.state === "connecting" ? "Connecting…"
            : hub.state === "uploading" ? `Uploading ${Math.round(hub.uploadProgress * 100)}%`
            : connected ? (compact ? `Slot ${hub.slot}` : `${hub.name || "Hub"} · S${hub.slot}`)
            : (compact ? "Hub" : "Connect hub")}
        </span>
        {connected && hub.battery !== null && <span className="mono muted" style={{ fontSize: 11 }}>{hub.battery}%</span>}
        <Icon name="down" size={12} />
      </button>

      {open && (
        <div className="hubmenu" role="dialog" aria-label="SPIKE Prime hub connection">
          <div className="hubmenu-head">
            <div>
              <b>{connected ? (hub.name || "SPIKE Prime Hub") : "SPIKE Prime 3 Hub"}</b>
              <div className="muted" style={{ fontSize: 11.5 }}>
                {connected
                  ? `${hub.transport?.toUpperCase()} · Firmware ${hub.firmware || "3.x"}${hub.battery !== null ? ` · ${hub.battery}%` : ""}`
                  : "Stock SPIKE 3 firmware · no flashing needed"}
              </div>
            </div>
          </div>

          <label className="hubmenu-slot">
            <span>Program slot</span>
            <select
              className="input"
              value={hub.slot}
              onChange={e => spikeHub.setSlot(Number(e.target.value))}
              aria-label="Program slot on hub"
            >
              {SLOTS.map(s => <option key={s} value={s}>Slot {s}</option>)}
            </select>
          </label>

          {!connected ? (
            <div className="hubmenu-actions">
              <button type="button" className="btn primary" disabled={!bleOk || hub.state === "connecting"} onClick={() => void connect("ble")}>
                <Icon name="bluetooth" size={14} />Bluetooth (BLE)
              </button>
              <button type="button" className="btn" disabled={!usbOk || hub.state === "connecting"} onClick={() => void connect("usb")}>
                <Icon name="usb" size={14} />USB cable
              </button>
            </div>
          ) : (
            <div className="hubmenu-actions">
              {hub.programRunning && (
                <button type="button" className="btn" onClick={() => { setOpen(false); void spikeHub.stopProgram(); }}>
                  <StopIcon size={11} />Stop hub
                </button>
              )}
              <button type="button" className="btn" onClick={() => { setOpen(false); void spikeHub.disconnect(); toast("Hub disconnected."); }}>
                Disconnect
              </button>
            </div>
          )}

          {!bleOk && !usbOk && (
            <div className="callout err" style={{ marginTop: 4 }}>
              Web Bluetooth and Web Serial require Chrome or Edge over HTTPS or localhost.
            </div>
          )}
          {hub.lastError && !connected && (
            <div className="callout err" style={{ marginTop: 4 }}>{hub.lastError}</div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * One-button deploy to a real SPIKE Prime 3 hub.
 * Connects over BLE automatically if not yet connected, uploads `code` to the
 * active slot, and starts running it on the hub.
 */
export function DeployToHubButton({
  code,
  label = "Deploy to hub",
  size = "tool",
  variant = "default",
  onDeployed,
}: {
  code: string;
  label?: string;
  size?: "tool" | "lg";
  variant?: "default" | "primary" | "accent";
  onDeployed?: () => void;
}) {
  const hub = useSpikeHub();
  const busy = hub.state === "connecting" || hub.state === "uploading";
  const supported = isBluetoothSupported() || isSerialSupported();

  async function handleDeploy() {
    const mode: TransportKind = isBluetoothSupported() ? "ble" : "usb";
    try {
      await spikeHub.deployAndRun(code, hub.slot, mode);
      toast(`Deployed and running on hub (slot ${spikeHub.getSnapshot().slot}).`);
      onDeployed?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (!/cancelled/i.test(msg)) toast(msg, { bad: true });
    }
  }

  const cls = "btn" + (size === "lg" ? " lg" : " tool") + (variant === "primary" ? " primary" : variant === "accent" ? " accent" : "");

  return (
    <span className="deploy-group">
      <button
        type="button"
        className={cls}
        disabled={busy || !supported}
        onClick={() => void handleDeploy()}
        title={supported ? `Upload and run on SPIKE Prime hub (Slot ${hub.slot})` : "Open in Chrome or Edge to deploy via Bluetooth or USB"}
      >
        {busy ? <GearWait size={13} /> : <Icon name="bluetooth" size={14} />}
        {hub.state === "connecting" ? "Connecting…"
          : hub.state === "uploading" ? `Deploying ${Math.round(hub.uploadProgress * 100)}%`
          : label}
      </button>
      {hub.programRunning && (
        <button
          type="button"
          className={"btn" + (size === "lg" ? " lg" : " tool")}
          onClick={() => void spikeHub.stopProgram()}
          title="Stop the program running on the hub"
        >
          <StopIcon size={11} />Stop hub
        </button>
      )}
    </span>
  );
}
