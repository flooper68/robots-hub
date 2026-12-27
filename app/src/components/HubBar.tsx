/**
 * Reusable SPIKE Prime 3 Hub and PS5 DualSense connection pills, inline slot
 * picker + one-button Deploy control, and the step-by-step PS5 setup guide.
 */
import { useEffect, useRef, useState } from "react";
import { gamepadRelay, useGamepadRelay } from "../gamepad/dualsense";
import { spikeHub, useSpikeHub } from "../hub/spike";
import { isBluetoothSupported, isSerialSupported, type TransportKind } from "../hub/transport";
import { toast } from "./Toasts";
import { GearWait, Icon, PlayIcon, StopIcon } from "./ui";

export const HUB_SLOTS = Array.from({ length: 20 }, (_, i) => i);

/** Reusable 3-step instructions for pairing and connecting a PS5 DualSense controller. */
export function PS5SetupGuide({ compact = false }: { compact?: boolean }) {
  return (
    <ol className={"ps5-guide" + (compact ? " compact" : "")}>
      <li>
        <b>Pair with your computer (or plug in USB-C):</b>
        {" "}Make sure the PS5 controller is <b>off</b> first (if lit, hold <b>PS</b> for 10 sec to turn it off). Then hold <b>Create</b> (small pill left of the touchpad) + <b>PS</b> together for 3–5 sec until the lightbar flashes double-blue, and pair <i>DualSense Wireless Controller</i> in Bluetooth settings — or just plug in a <b>USB-C cable</b>.
      </li>
      <li>
        <b>Wake it in the browser:</b>
        {" "}Press any button (<span className="kbd">✕</span> or <span className="kbd">PS</span>) on the controller, or click <b>Connect PS5 controller</b> (works directly over USB-C).
      </li>
      <li>
        <b>Drive your robot:</b>
        {" "}Open an RC starter project in the Code editor, deploy it to a hub slot (or press <b>Run</b> in the simulator), and keep <b>Relay to hub</b> on.
      </li>
    </ol>
  );
}

/** Shared click handler for connecting a PS5 DualSense controller via WebHID or Gamepad API. */
export async function triggerConnectPS5(): Promise<boolean> {
  try {
    const res = await gamepadRelay.connectDualSense();
    toast(`PS5 controller connected (${res.source === "hid" ? "WebHID" : "Gamepad"}).`);
    return true;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (!/No PS5 controller selected|cancelled/i.test(msg)) toast(msg, { bad: true });
    return false;
  }
}

/** Compact header control for connecting a PS5 DualSense controller from any screen. */
export function ControllerConnectPill({ compact = false }: { compact?: boolean }) {
  const pad = useGamepadRelay();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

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

  const dotColor = pad.connected ? "var(--teal)" : pad.virtualMode ? "var(--amber)" : "var(--faint)";

  return (
    <div className="hubpill-wrap" ref={wrapRef}>
      <button
        type="button"
        className={"btn hubpill" + (pad.connected ? " on" : "")}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(o => !o)}
        title={pad.connected ? `Controller connected: ${pad.padName}` : "Connect a PS5 DualSense controller"}
      >
        <span className="dot" style={{ background: dotColor }} />
        <Icon name="gamepad" size={14} />
        <span className="hubpill-label">
          {pad.connected ? (compact ? "PS5" : "PS5 connected")
            : pad.virtualMode ? (compact ? "Pad" : "Virtual pad")
            : (compact ? "PS5" : "Connect PS5")}
        </span>
        <Icon name="down" size={12} />
      </button>

      {open && (
        <div className="hubmenu ps5menu" role="dialog" aria-label="PS5 DualSense controller connection">
          <div className="hubmenu-head">
            <b>{pad.connected ? (pad.isDualSense ? "PS5 DualSense connected" : "Controller connected") : "Connect PS5 DualSense"}</b>
            <div className="muted" style={{ fontSize: 11.5 }}>
              {pad.connected
                ? `${pad.source === "hid" ? "WebHID" : "Web Gamepad"} · ${pad.hz} Hz relay`
                : pad.hidSupported ? "WebHID + Web Gamepad API" : "Web Gamepad API (press a button after OS pairing)"}
            </div>
          </div>

          <div className="hubmenu-actions">
            {!pad.connected ? (
              <button type="button" className="btn primary" onClick={() => { void triggerConnectPS5().then(ok => { if (ok) setOpen(false); }); }}>
                <Icon name="gamepad" size={14} />Connect PS5 controller
              </button>
            ) : pad.source === "hid" ? (
              <button type="button" className="btn" onClick={() => { setOpen(false); void gamepadRelay.disconnectDualSense(); toast("PS5 controller disconnected."); }}>
                Disconnect PS5
              </button>
            ) : null}
            <a className="btn" href="#/controller" onClick={() => setOpen(false)}>
              Open setup →
            </a>
          </div>

          <label className="checkline" style={{ fontSize: 12 }}>
            <input type="checkbox" checked={pad.relayToHub} onChange={e => gamepadRelay.setRelayToHub(e.target.checked)} />
            <span>Relay controller to hub (0x32)</span>
          </label>

          {!pad.connected && <PS5SetupGuide compact />}
        </div>
      )}
    </div>
  );
}

/** Compact header control showing hub state + active slot + BLE/USB connect menu. */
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
      toast(`Connected to ${spikeHub.getSnapshot().name || "SPIKE Prime Hub"} (Slot ${spikeHub.getSnapshot().slot}).`);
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
        title={connected ? `${hub.name} · Target Slot ${hub.slot}` : `Connect SPIKE Prime 3 hub (target: Slot ${hub.slot})`}
      >
        {hub.state === "connecting" || hub.state === "uploading"
          ? <GearWait size={13} />
          : <span className="dot" style={{ background: dotColor }} />}
        <Icon name={hub.transport === "usb" ? "usb" : "bluetooth"} size={13} />
        <span className="hubpill-label">
          {hub.state === "connecting" ? "Connecting…"
            : hub.state === "uploading" ? `Uploading ${Math.round(hub.uploadProgress * 100)}%`
            : connected ? (compact ? (hub.name || "Hub") : (hub.name || "SPIKE Hub"))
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
 * One-button deploy to a real SPIKE Prime 3 hub with an explicit inline slot
 * selector so it is always unmistakable which hub slot will be overwritten.
 */
export function DeployToHubButton({
  code,
  label,
  size = "tool",
  variant = "default",
  showSlot = true,
  onDeployed,
}: {
  code: string;
  label?: string;
  size?: "tool" | "lg";
  variant?: "default" | "primary" | "accent";
  showSlot?: boolean;
  onDeployed?: () => void;
}) {
  const hub = useSpikeHub();
  const [slotOpen, setSlotOpen] = useState(false);
  const splitRef = useRef<HTMLSpanElement>(null);
  const busy = hub.state === "connecting" || hub.state === "uploading";
  const supported = isBluetoothSupported() || isSerialSupported();

  useEffect(() => {
    if (!slotOpen) return;
    const onDown = (e: MouseEvent) => {
      if (splitRef.current && !splitRef.current.contains(e.target as Node)) setSlotOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSlotOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [slotOpen]);

  async function handleDeploy() {
    setSlotOpen(false);
    const mode: TransportKind = isBluetoothSupported() ? "ble" : "usb";
    const target = hub.slot;
    try {
      await spikeHub.deployAndRun(code, target, mode);
      toast(`Deployed and running on hub (Slot ${target}).`);
      onDeployed?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (!/cancelled/i.test(msg)) toast(msg, { bad: true });
    }
  }

  const connected = hub.state !== "disconnected" && hub.state !== "connecting";
  const cls = "btn" + (size === "lg" ? " lg" : " tool") + (variant === "primary" ? " primary" : variant === "accent" ? " accent" : "");
  const idleText = label ?? "Deploy";

  async function handlePlayStop() {
    setSlotOpen(false);
    try {
      if (hub.programRunning) {
        await spikeHub.stopProgram(hub.slot);
      } else {
        await spikeHub.startProgram(hub.slot);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      toast(msg, { bad: true });
    }
  }

  return (
    <span className="deploy-group">
      <span className={"deploy-split" + (size === "lg" ? " lg" : "")} ref={splitRef}>
        {showSlot && (
          <button
            type="button"
            className="deploy-slot"
            disabled={busy}
            aria-expanded={slotOpen}
            aria-haspopup="dialog"
            aria-label={`Target hub slot: Slot ${hub.slot}`}
            title="Choose which hub slot (0–19) to deploy to"
            onClick={() => setSlotOpen(o => !o)}
          >
            <span>Slot {hub.slot}</span>
            <Icon name="down" size={12} />
          </button>
        )}
        <button
          type="button"
          className={cls}
          disabled={busy || !supported}
          onClick={() => void handleDeploy()}
          title={supported ? `Upload and run on SPIKE Prime hub Slot ${hub.slot}` : "Open in Chrome or Edge to deploy via Bluetooth or USB"}
        >
          {busy ? <GearWait size={13} /> : <Icon name="bluetooth" size={14} />}
          {hub.state === "connecting" ? "Connecting…"
            : hub.state === "uploading" ? `${Math.round(hub.uploadProgress * 100)}%`
            : idleText}
        </button>
        {slotOpen && (
          <div className="slotmenu" role="dialog" aria-label="Choose hub program slot">
            <div className="slotmenu-head">
              <b>Hub program slot</b>
              <span className="muted">0–19</span>
            </div>
            <div className="slotgrid">
              {HUB_SLOTS.map(s => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={s === hub.slot}
                  onClick={() => { spikeHub.setSlot(s); setSlotOpen(false); }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
      </span>
      {connected && (
        <button
          type="button"
          className={"btn" + (size === "lg" ? " lg" : " tool")}
          disabled={busy}
          onClick={() => void handlePlayStop()}
          title={hub.programRunning ? `Stop the program running on Slot ${hub.slot}` : `Start Slot ${hub.slot} on the hub without re-deploying`}
        >
          {hub.programRunning ? <><StopIcon size={11} />Stop</> : <><PlayIcon size={11} />Play</>}
        </button>
      )}
    </span>
  );
}
