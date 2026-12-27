/**
 * PS5 DualSense Controller & SPIKE Prime 3 Hub Relay screen (#/controller).
 *
 * Connects a PS5 DualSense (or standard gamepad) to the browser via the Web
 * Gamepad API, visualizes live axes/triggers/buttons, and relays compact
 * 10-byte packets over BLE/USB TunnelMessage (0x32) to a running SPIKE hub
 * program—plus one-click RC presets for real hubs and the 3D simulator.
 */
import { DualSensePad } from "../components/DualSensePad";
import { DeployToHubButton, HubConnectPill } from "../components/HubBar";
import { Split } from "../components/Split";
import { toast } from "../components/Toasts";
import { Icon, StopIcon } from "../components/ui";
import { BTN, gamepadRelay, useGamepadRelay } from "../gamepad/dualsense";
import { RC_TEMPLATES } from "../gamepad/templates";
import { spikeHub, useSpikeHub } from "../hub/spike";
import { isBluetoothSupported, isSerialSupported } from "../hub/transport";

const BUTTON_LABELS: [number, string][] = [
  [BTN.CROSS, "✕"], [BTN.CIRCLE, "○"], [BTN.SQUARE, "□"], [BTN.TRIANGLE, "△"],
  [BTN.L1, "L1"], [BTN.R1, "R1"], [BTN.L2, "L2"], [BTN.R2, "R2"],
  [BTN.UP, "↑"], [BTN.DOWN, "↓"], [BTN.LEFT, "←"], [BTN.RIGHT, "→"],
  [BTN.L3, "L3"], [BTN.R3, "R3"], [BTN.CREATE, "Create"], [BTN.OPTIONS, "Options"],
];

export function Controller() {
  const pad = useGamepadRelay();
  const hub = useSpikeHub();
  const connectedHub = hub.state !== "disconnected" && hub.state !== "connecting";
  const relayLive = connectedHub && hub.programRunning && pad.relayToHub;
  const activeButtons = BUTTON_LABELS.filter(([bit]) => (pad.state.buttons & bit) !== 0).map(([, name]) => name);

  return (
    <>
      <header className="header">
        <span className="title">Controller &amp; Hub Relay</span>
        <span className="sub">Connect a PS5 DualSense to your computer and relay live commands to a SPIKE Prime 3 hub</span>
        <div className="right">
          <HubConnectPill />
        </div>
      </header>

      <div className="content">
        <Split id="controller" side="start" initial={500} min={340} max={740}>
          {/* Left pane: PS5 DualSense live visual & packet inspector */}
          <section className="pane bordered-r ctrl-pane" aria-label="PS5 Controller">
            <div className="ctrl-card">
              <div className="ctrl-card-head">
                <div>
                  <div className="eyebrow">Input device</div>
                  <h1 className="h1p" style={{ marginTop: 2 }}>
                    {pad.connected ? (pad.isDualSense ? "PS5 DualSense" : "Gamepad connected") : "PS5 DualSense"}
                  </h1>
                </div>
                <span className={"status-pill"} style={{
                  background: pad.connected ? "var(--blue-bg)" : pad.virtualMode ? "var(--amber-bg)" : "var(--fill)",
                  color: pad.connected ? "var(--blue-ink)" : pad.virtualMode ? "var(--amber-ink)" : "var(--text-2)",
                }}>
                  <span className="dot" style={{ background: pad.connected ? "var(--blue)" : pad.virtualMode ? "var(--amber)" : "var(--faint)" }} />
                  {pad.connected ? "Connected" : pad.virtualMode ? "Virtual test" : "Waiting…"}
                </span>
              </div>

              {pad.connected ? (
                <p className="muted small" style={{ wordBreak: "break-word" }}>{pad.padName}</p>
              ) : (
                <p className="body">
                  Pair your PS5 DualSense via Bluetooth or plug it in with USB-C, then press any button to wake it.
                  Or switch on virtual mode to drag sticks and test with <span className="kbd">WASD</span> / arrows.
                </p>
              )}

              <div className="dualsense-stage">
                <DualSensePad state={pad.state} connected={pad.connected} interactive={pad.virtualMode && !pad.connected} />
              </div>

              <div className="ctrl-controls-row">
                <label className="checkline" style={{ fontSize: 12.5 }}>
                  <input
                    type="checkbox"
                    checked={pad.virtualMode}
                    onChange={e => gamepadRelay.setVirtualMode(e.target.checked)}
                  />
                  <span>Virtual / keyboard test mode</span>
                </label>
                {pad.connected && (
                  <button type="button" className="btn" onClick={() => gamepadRelay.rumble(140, 0.3, 0.5)}>
                    Test rumble
                  </button>
                )}
              </div>

              <label className="ctrl-slider-row">
                <span>Stick deadzone</span>
                <input
                  type="range"
                  min={0}
                  max={0.25}
                  step={0.01}
                  value={pad.deadzone}
                  onChange={e => gamepadRelay.setDeadzone(Number(e.target.value))}
                />
                <output className="mono">{Math.round(pad.deadzone * 100)}%</output>
              </label>
            </div>

            <div className="ctrl-card">
              <div className="ctrl-card-head">
                <div>
                  <div className="eyebrow">Relay frame · 10 bytes (&lt;BBbbbbBBH)</div>
                  <div className="h2" style={{ marginTop: 2 }}>Live values</div>
                </div>
                <span className="tag-mono">{pad.hz} Hz · {pad.packetsSent} sent</span>
              </div>

              <dl className="ctrl-metrics">
                <div><dt>Left stick</dt><dd className="mono">{pad.state.lx}, {pad.state.ly}</dd></div>
                <div><dt>Right stick</dt><dd className="mono">{pad.state.rx}, {pad.state.ry}</dd></div>
                <div><dt>L2 / R2</dt><dd className="mono">{pad.state.l2}% · {pad.state.r2}%</dd></div>
                <div><dt>Buttons</dt><dd className="mono">{activeButtons.length ? activeButtons.join(" ") : "—"}</dd></div>
              </dl>

              <div className="ctrl-hex">
                <span className="muted">TunnelMessage 0x32 payload</span>
                <code className="mono">{pad.lastPacketHex}</code>
              </div>
            </div>
          </section>

          {/* Right pane: Hub relay status, RC starter presets & hub console */}
          <section className="pane ctrl-pane" aria-label="SPIKE Hub Relay and RC Presets">
            <div className="ctrl-card">
              <div className="ctrl-card-head">
                <div>
                  <div className="eyebrow">SPIKE Prime 3 Hub</div>
                  <div className="h2" style={{ marginTop: 2 }}>
                    {connectedHub ? `${hub.name || "SPIKE Prime Hub"} · Slot ${hub.slot}` : "Not connected"}
                  </div>
                </div>
                <span className="status-pill" style={{
                  background: relayLive ? "#e6f5f1" : connectedHub ? "var(--blue-bg)" : "var(--fill)",
                  color: relayLive ? "#0e6453" : connectedHub ? "var(--blue-ink)" : "var(--text-2)",
                }}>
                  <span className="dot" style={{ background: relayLive ? "var(--teal)" : connectedHub ? "var(--blue)" : "var(--faint)" }} />
                  {relayLive ? "Relaying live" : hub.state === "uploading" ? `Uploading ${Math.round(hub.uploadProgress * 100)}%` : connectedHub ? "Connected (idle)" : "Disconnected"}
                </span>
              </div>

              {!connectedHub ? (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <button
                    type="button"
                    className="btn primary"
                    disabled={!isBluetoothSupported() || hub.state === "connecting"}
                    onClick={() => void spikeHub.connect("ble").then(() => toast("Hub connected."), e => { const m = String(e.message ?? e); if (!/cancelled/i.test(m)) toast(m, { bad: true }); })}
                  >
                    <Icon name="bluetooth" size={14} />Connect over Bluetooth
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={!isSerialSupported() || hub.state === "connecting"}
                    onClick={() => void spikeHub.connect("usb").then(() => toast("Hub connected over USB."), e => { const m = String(e.message ?? e); if (!/cancelled/i.test(m)) toast(m, { bad: true }); })}
                  >
                    <Icon name="usb" size={14} />Connect over USB
                  </button>
                </div>
              ) : (
                <div className="ctrl-relay-bar">
                  <label className="checkline" style={{ fontSize: 13 }}>
                    <input
                      type="checkbox"
                      checked={pad.relayToHub}
                      onChange={e => gamepadRelay.setRelayToHub(e.target.checked)}
                    />
                    <span>
                      <b>Relay controller to hub</b>
                      <small>
                        {hub.programRunning
                          ? `Streaming 10-byte frames at up to 20 Hz via TunnelMessage (0x32). Sent: ${hub.tunnelTxCount}.`
                          : "Start an RC program on the hub first—frames only stream while a program is running."}
                      </small>
                    </span>
                  </label>
                  <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                    {hub.programRunning && (
                      <button type="button" className="btn" onClick={() => void spikeHub.stopProgram()}>
                        <StopIcon size={11} />Stop hub
                      </button>
                    )}
                    <button type="button" className="btn" onClick={() => void spikeHub.disconnect()}>Disconnect</button>
                  </div>
                </div>
              )}

              {!isBluetoothSupported() && !isSerialSupported() && (
                <div className="callout">
                  <span className="clbl">Browser support</span>
                  <span className="tx">
                    Web Bluetooth and Web Serial require Chrome or Edge over HTTPS or localhost.
                    You can still test any RC preset in the 3D simulator right here in this browser.
                  </span>
                </div>
              )}
            </div>

            <div className="ctrl-card">
              <div>
                <div className="eyebrow">One-click remote control</div>
                <div className="h2" style={{ marginTop: 2 }}>RC starter programs</div>
                <p className="muted small" style={{ marginTop: 3 }}>
                  Each program uses <code className="mono">hub.config["module_tunnel"]</code>, so the same Python runs in the 3D simulator and on your real SPIKE Prime 3 hub.
                </p>
              </div>

              <div className="ctrl-presets">
                {RC_TEMPLATES.map(tpl => (
                  <div key={tpl.id} className="ctrl-preset">
                    <div className="ctrl-preset-top">
                      <b>{tpl.title}</b>
                      <p className="muted small">{tpl.subtitle}</p>
                    </div>
                    <ul className="ctrl-map">
                      {tpl.controls.map(([k, v]) => (
                        <li key={k}><span className="tag-mono">{k}</span><span>{v}</span></li>
                      ))}
                    </ul>
                    <div className="ctrl-preset-actions">
                      <DeployToHubButton
                        code={tpl.code}
                        label="Deploy & drive"
                        variant="primary"
                        onDeployed={() => gamepadRelay.setRelayToHub(true)}
                      />
                      <a className="btn tool" href={tpl.programRoute}>
                        <Icon name="program" size={14} />Try in simulator
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="ctrl-card">
              <div className="ctrl-card-head">
                <div className="h2">Hub log</div>
                {hub.logs.length > 0 && (
                  <button type="button" className="linkbtn" onClick={() => spikeHub.clearLogs()}>Clear</button>
                )}
              </div>
              <div className="ctrl-log">
                {hub.logs.length === 0 ? (
                  <span className="muted">Connect a SPIKE Prime 3 hub or deploy a program to see live console output here.</span>
                ) : hub.logs.slice(-18).map((entry, idx) => (
                  <div key={idx} className={"ctrl-log-row " + entry.kind}>
                    <span className="mono muted">{new Date(entry.t).toLocaleTimeString([], { hour12: false, minute: "2-digit", second: "2-digit" })}</span>
                    <span>{entry.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </Split>
      </div>
    </>
  );
}
