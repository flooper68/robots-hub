/**
 * PS5 DualSense (WebHID + standard W3C Gamepad API) reader + 10-byte binary
 * relay to the SPIKE Prime 3 hub (via TunnelMessage 0x32) and the 3D simulator.
 *
 * Packet layout (<BBbbbbBBH in Python struct, 10 bytes):
 *   byte 0:    0x47 ('G') magic
 *   byte 1:    0x01 protocol version
 *   byte 2:    int8   lx (-100..100, right positive)
 *   byte 3:    int8   ly (-100..100, up positive)
 *   byte 4:    int8   rx (-100..100, right positive)
 *   byte 5:    int8   ry (-100..100, up positive)
 *   byte 6:    uint8  l2 (0..100)
 *   byte 7:    uint8  r2 (0..100)
 *   bytes 8-9: uint16LE buttons bitmask (16 standard gamepad buttons)
 */
import { useSyncExternalStore } from "react";
import { spikeHub } from "../hub/spike";
import { readStore, writeStore } from "../state";

export const PACKET_MAGIC = 0x47; // 'G'
export const PACKET_VERSION = 1;
export const PACKET_SIZE = 10;

export const SONY_VENDOR_ID = 0x054c;
export const DUALSENSE_PRODUCT_ID = 0x0ce6;
export const DUALSENSE_EDGE_PRODUCT_ID = 0x0df2;
export const DUALSENSE_HID_FILTERS = [
  { vendorId: SONY_VENDOR_ID, productId: DUALSENSE_PRODUCT_ID },
  { vendorId: SONY_VENDOR_ID, productId: DUALSENSE_EDGE_PRODUCT_ID },
];

export const BTN = {
  CROSS: 1 << 0,
  CIRCLE: 1 << 1,
  SQUARE: 1 << 2,
  TRIANGLE: 1 << 3,
  L1: 1 << 4,
  R1: 1 << 5,
  L2: 1 << 6,
  R2: 1 << 7,
  CREATE: 1 << 8,
  OPTIONS: 1 << 9,
  L3: 1 << 10,
  R3: 1 << 11,
  UP: 1 << 12,
  DOWN: 1 << 13,
  LEFT: 1 << 14,
  RIGHT: 1 << 15,
} as const;

export interface ControllerState {
  lx: number; // -100..100 (right positive)
  ly: number; // -100..100 (up positive)
  rx: number; // -100..100 (right positive)
  ry: number; // -100..100 (up positive)
  l2: number; // 0..100
  r2: number; // 0..100
  buttons: number; // 16-bit mask of BTN.*
}

export const NEUTRAL_STATE: ControllerState = {
  lx: 0, ly: 0, rx: 0, ry: 0, l2: 0, r2: 0, buttons: 0,
};

export type ControllerSource = "none" | "hid" | "gamepad" | "virtual";

export interface GamepadSnapshot {
  supported: boolean;
  hidSupported: boolean;
  connected: boolean;
  source: ControllerSource;
  isDualSense: boolean;
  padName: string;
  state: ControllerState;
  deadzone: number; // 0..0.35
  relayToHub: boolean;
  virtualMode: boolean;
  hz: number;
  packetsSent: number;
  lastPacketHex: string;
}

export function isWebHidSupported(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.hid?.requestDevice === "function";
}

/** Normalize a raw stick axis (-1..1) with deadzone to -100..100. */
export function normalizeAxis(raw: number, deadzone: number, invert = false): number {
  const v = invert ? -raw : raw;
  const clamped = Math.max(-1, Math.min(1, Number.isFinite(v) ? v : 0));
  const dz = Math.max(0, Math.min(0.45, deadzone));
  const abs = Math.abs(clamped);
  if (abs <= dz) return 0;
  const scaled = (abs - dz) / (1 - dz);
  return Math.round(Math.sign(clamped) * Math.min(1, scaled) * 100);
}

/** Normalize a raw trigger value (0..1) to 0..100. */
export function normalizeTrigger(raw: number): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(raw) ? raw : 0));
  return Math.round(clamped * 100);
}

/** Check if a Gamepad ID string looks like a Sony PlayStation DualSense / PS5 controller. */
export function isDualSenseId(id: string): boolean {
  return /dualsense|054c.*0ce6|054c.*0df2|playstation 5|ps5|wireless controller/i.test(id);
}

/** Read a W3C Gamepad object into our normalized ControllerState. */
export function readGamepadState(pad: Gamepad, deadzone: number): ControllerState {
  const axes = pad.axes ?? [];
  const btns = pad.buttons ?? [];
  let mask = 0;
  for (let i = 0; i < 16 && i < btns.length; i++) {
    if (btns[i]?.pressed || (btns[i]?.value ?? 0) > 0.5) mask |= 1 << i;
  }
  return {
    lx: normalizeAxis(axes[0] ?? 0, deadzone, false),
    ly: normalizeAxis(axes[1] ?? 0, deadzone, true), // up is -1 in Gamepad API -> +100
    rx: normalizeAxis(axes[2] ?? 0, deadzone, false),
    ry: normalizeAxis(axes[3] ?? 0, deadzone, true),
    l2: normalizeTrigger(btns[6]?.value ?? 0),
    r2: normalizeTrigger(btns[7]?.value ?? 0),
    buttons: mask,
  };
}

/**
 * Parse a Sony PS5 DualSense WebHID input report into ControllerState.
 * Supports all three DualSense input report formats (report ID stripped by WebHID):
 *  - USB 0x01 (63 bytes): axes 0..3, L2=4, R2=5, seq=6, buttons0=7, buttons1=8
 *  - Bluetooth compact 0x01 (9 bytes): axes 0..3, buttons0=4, buttons1=5, L2=7, R2=8
 *  - Bluetooth extended 0x31 (77 bytes): hdr=0, axes 1..4, L2=5, R2=6, seq=7, buttons0=8, buttons1=9
 */
export function parseDualSenseHidReport(reportId: number, data: DataView, deadzone: number): ControllerState | null {
  let lxB: number, lyB: number, rxB: number, ryB: number, l2B: number, r2B: number, b0: number, b1: number;

  if (reportId === 0x01 && data.byteLength >= 10) {
    lxB = data.getUint8(0);
    lyB = data.getUint8(1);
    rxB = data.getUint8(2);
    ryB = data.getUint8(3);
    l2B = data.getUint8(4);
    r2B = data.getUint8(5);
    b0 = data.getUint8(7);
    b1 = data.getUint8(8);
  } else if (reportId === 0x01 && data.byteLength === 9) {
    lxB = data.getUint8(0);
    lyB = data.getUint8(1);
    rxB = data.getUint8(2);
    ryB = data.getUint8(3);
    b0 = data.getUint8(4);
    b1 = data.getUint8(5);
    l2B = data.getUint8(7);
    r2B = data.getUint8(8);
  } else if (reportId === 0x31 && data.byteLength >= 11) {
    lxB = data.getUint8(1);
    lyB = data.getUint8(2);
    rxB = data.getUint8(3);
    ryB = data.getUint8(4);
    l2B = data.getUint8(5);
    r2B = data.getUint8(6);
    b0 = data.getUint8(8);
    b1 = data.getUint8(9);
  } else {
    return null;
  }

  const stick = (u8: number) => (u8 - 128) / 127.5;
  let mask = 0;

  // D-pad hat switch in lower 4 bits of b0 (0=N, 1=NE, 2=E, 3=SE, 4=S, 5=SW, 6=W, 7=NW, 8+=neutral)
  const dpad = b0 & 0x0f;
  if (dpad === 0 || dpad === 1 || dpad === 7) mask |= BTN.UP;
  if (dpad === 1 || dpad === 2 || dpad === 3) mask |= BTN.RIGHT;
  if (dpad === 3 || dpad === 4 || dpad === 5) mask |= BTN.DOWN;
  if (dpad === 5 || dpad === 6 || dpad === 7) mask |= BTN.LEFT;

  // Face buttons in upper 4 bits of b0
  if (b0 & 0x10) mask |= BTN.SQUARE;
  if (b0 & 0x20) mask |= BTN.CROSS;
  if (b0 & 0x40) mask |= BTN.CIRCLE;
  if (b0 & 0x80) mask |= BTN.TRIANGLE;

  // Bumpers, triggers, menu, stick clicks in b1
  if (b1 & 0x01) mask |= BTN.L1;
  if (b1 & 0x02) mask |= BTN.R1;
  if ((b1 & 0x04) || l2B > 128) mask |= BTN.L2;
  if ((b1 & 0x08) || r2B > 128) mask |= BTN.R2;
  if (b1 & 0x10) mask |= BTN.CREATE;
  if (b1 & 0x20) mask |= BTN.OPTIONS;
  if (b1 & 0x40) mask |= BTN.L3;
  if (b1 & 0x80) mask |= BTN.R3;

  return {
    lx: normalizeAxis(stick(lxB), deadzone, false),
    ly: normalizeAxis(stick(lyB), deadzone, true), // 0 is up -> +100
    rx: normalizeAxis(stick(rxB), deadzone, false),
    ry: normalizeAxis(stick(ryB), deadzone, true),
    l2: normalizeTrigger(l2B / 255),
    r2: normalizeTrigger(r2B / 255),
    buttons: mask,
  };
}

/** Pack ControllerState into the 10-byte <BBbbbbBBH binary relay frame. */
export function encodeControllerPacket(s: ControllerState): Uint8Array {
  const buf = new Uint8Array(PACKET_SIZE);
  const view = new DataView(buf.buffer);
  view.setUint8(0, PACKET_MAGIC);
  view.setUint8(1, PACKET_VERSION);
  view.setInt8(2, clampInt(s.lx, -100, 100));
  view.setInt8(3, clampInt(s.ly, -100, 100));
  view.setInt8(4, clampInt(s.rx, -100, 100));
  view.setInt8(5, clampInt(s.ry, -100, 100));
  view.setUint8(6, clampInt(s.l2, 0, 100));
  view.setUint8(7, clampInt(s.r2, 0, 100));
  view.setUint16(8, s.buttons & 0xffff, true);
  return buf;
}

/** Decode a 10-byte <BBbbbbBBH binary relay frame. Returns null if malformed. */
export function decodeControllerPacket(data: Uint8Array): ControllerState | null {
  if (data.length < PACKET_SIZE || data[0] !== PACKET_MAGIC || data[1] !== PACKET_VERSION) return null;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return {
    lx: view.getInt8(2),
    ly: view.getInt8(3),
    rx: view.getInt8(4),
    ry: view.getInt8(5),
    l2: view.getUint8(6),
    r2: view.getUint8(7),
    buttons: view.getUint16(8, true),
  };
}

export function statesEqual(a: ControllerState, b: ControllerState): boolean {
  return a.lx === b.lx && a.ly === b.ly && a.rx === b.rx && a.ry === b.ry
    && a.l2 === b.l2 && a.r2 === b.r2 && a.buttons === b.buttons;
}

export function packetToHex(bytes: Uint8Array): string {
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join(" ");
}

function clampInt(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, Math.round(n)));
}

const MIN_SEND_INTERVAL_MS = 50; // 20 Hz max to avoid BLE congestion
const HEARTBEAT_INTERVAL_MS = 250; // keeps hub deadman watchdog alive

export type TunnelSink = (packet: Uint8Array) => void;

/**
 * Reads physical PS5 DualSense controllers (via WebHID or W3C Web Gamepad API)
 * plus optional keyboard/mouse virtual pad input, and relays 10-byte packets to:
 *  - active 3D simulator (SimHub)
 *  - connected physical SPIKE Prime 3 hub (when relayToHub is enabled and hub program is running)
 */
export class GamepadRelay {
  private listeners = new Set<() => void>();
  private simSinks = new Set<TunnelSink>();
  private raf = 0;
  private activeConsumers = 0;
  private lastSentAt = 0;
  private lastSentState: ControllerState = NEUTRAL_STATE;
  private recentSendTimes: number[] = [];
  private virtualState: ControllerState = { ...NEUTRAL_STATE };
  private keys = new Set<string>();
  private keyListenerAttached = false;
  private hidDevice: HIDDevice | null = null;
  private hidState: ControllerState | null = null;
  private hidHasReport = false;
  private hidAutoChecked = false;
  private gamepadListenerAttached = false;
  private snap: GamepadSnapshot = {
    supported: typeof navigator !== "undefined" && typeof navigator.getGamepads === "function",
    hidSupported: isWebHidSupported(),
    connected: false,
    source: "none",
    isDualSense: false,
    padName: "",
    state: NEUTRAL_STATE,
    deadzone: clampDeadzone(readStore<number>("pad:deadzone", 0.08)),
    relayToHub: true,
    virtualMode: false,
    hz: 0,
    packetsSent: 0,
    lastPacketHex: packetToHex(encodeControllerPacket(NEUTRAL_STATE)),
  };

  getSnapshot = (): GamepadSnapshot => this.snap;

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    this.activeConsumers += 1;
    if (this.activeConsumers === 1) {
      this.startLoop();
      void this.tryAutoAttachHid();
    }
    return () => {
      this.listeners.delete(fn);
      this.activeConsumers = Math.max(0, this.activeConsumers - 1);
      if (this.activeConsumers === 0 && this.simSinks.size === 0) this.stopLoop();
    };
  };

  /** Attach a simulator sink (SimHub.deliverTunnel) while a simulated program is running. */
  attachSimSink(sink: TunnelSink): () => void {
    this.simSinks.add(sink);
    this.startLoop();
    sink(encodeControllerPacket(this.snap.state));
    return () => {
      this.simSinks.delete(sink);
      if (this.activeConsumers === 0 && this.simSinks.size === 0) this.stopLoop();
    };
  }

  /**
   * Explicitly connect a PS5 DualSense controller.
   * Uses Chrome/Edge WebHID device picker when available (works immediately over
   * USB-C or Bluetooth without waiting for a button press), and falls back to
   * checking the W3C Web Gamepad API.
   */
  async connectDualSense(): Promise<{ source: "hid" | "gamepad"; name: string }> {
    // 1. Prefer Web Gamepad API if the browser already sees the controller (most reliable over macOS Bluetooth).
    const existingPad = this.findGamepad();
    if (existingPad) {
      this.step(typeof performance !== "undefined" ? performance.now() : Date.now(), existingPad);
      return { source: "gamepad", name: existingPad.id };
    }
    if (this.hidDevice?.opened && this.hidHasReport) {
      return { source: "hid", name: this.hidDevice.productName || "DualSense Wireless Controller" };
    }
    // 2. Otherwise try Chrome/Edge WebHID picker (works directly over USB-C, and on Windows/Linux Bluetooth).
    if (isWebHidSupported()) {
      const devices = await navigator.hid!.requestDevice({ filters: DUALSENSE_HID_FILTERS });
      if (devices.length > 0) {
        await this.attachHidDevice(devices[0]);
        // Wait briefly to see if either WebHID or Web Gamepad starts delivering reports.
        await new Promise(r => setTimeout(r, 120));
        const padAfter = this.findGamepad();
        if (padAfter) {
          this.step(typeof performance !== "undefined" ? performance.now() : Date.now(), padAfter);
          return { source: "gamepad", name: padAfter.id };
        }
        return { source: "hid", name: devices[0].productName || "DualSense Wireless Controller" };
      }
      const padFallback = this.findGamepad();
      if (padFallback) {
        this.step(typeof performance !== "undefined" ? performance.now() : Date.now(), padFallback);
        return { source: "gamepad", name: padFallback.id };
      }
      throw new Error("No controller selected. If paired via macOS Bluetooth, just press ✕ or PS on the controller (or plug in USB-C).");
    }
    throw new Error("Pair your PS5 DualSense in Bluetooth settings (or plug in USB-C), then press ✕ or PS on the controller.");
  }

  async disconnectDualSense(): Promise<void> {
    const dev = this.hidDevice;
    this.detachHidDevice();
    if (dev?.opened) {
      try { await dev.close(); } catch { /* ignore */ }
    }
    // Immediately send a neutral stop packet if anything is listening
    const neutral = encodeControllerPacket(NEUTRAL_STATE);
    this.simSinks.forEach(s => s(neutral));
    if (this.snap.relayToHub && spikeHub.getSnapshot().programRunning) {
      spikeHub.sendTunnel(neutral);
    }
    this.step(typeof performance !== "undefined" ? performance.now() : Date.now());
  }

  setDeadzone(dz: number) {
    const clamped = clampDeadzone(dz);
    writeStore("pad:deadzone", clamped);
    this.patch({ deadzone: clamped });
  }

  setRelayToHub(on: boolean) {
    if (!on && this.snap.relayToHub) {
      spikeHub.sendTunnel(encodeControllerPacket(NEUTRAL_STATE));
    }
    this.patch({ relayToHub: on });
  }

  setVirtualMode(on: boolean) {
    this.patch({ virtualMode: on });
    if (on) this.attachKeyboard();
    else {
      this.detachKeyboard();
      this.virtualState = { ...NEUTRAL_STATE };
      this.keys.clear();
    }
  }

  /** Set virtual stick/trigger/button state from the interactive on-screen controller. */
  setVirtualInput(partial: Partial<ControllerState>) {
    if (!this.snap.virtualMode) this.patch({ virtualMode: true });
    this.virtualState = { ...this.virtualState, ...partial };
    this.step(performance.now());
  }

  toggleVirtualButton(bit: number, down: boolean) {
    const buttons = down ? (this.virtualState.buttons | bit) : (this.virtualState.buttons & ~bit);
    this.setVirtualInput({ buttons });
  }

  /** Trigger subtle DualSense rumble feedback if supported by the browser. */
  rumble(durationMs = 120, weak = 0.25, strong = 0.45) {
    const pad = this.findGamepad();
    const actuator = (pad as (Gamepad & { vibrationActuator?: { playEffect?: (type: string, opts: object) => Promise<void> } }) | null)?.vibrationActuator;
    try {
      void actuator?.playEffect?.("dual-rumble", {
        startDelay: 0,
        duration: durationMs,
        weakMagnitude: weak,
        strongMagnitude: strong,
      });
    } catch { /* unsupported */ }
  }

  /** Testable single-tick evaluation at timestamp `nowMs`. */
  step(nowMs: number, injectedPad?: Gamepad | null) {
    // Prefer Web Gamepad API when available (macOS Bluetooth often silences WebHID inputreports).
    const pad = injectedPad !== undefined ? injectedPad : this.findGamepad();
    const hasHid = !pad && !!this.hidDevice?.opened && this.hidHasReport && this.hidState !== null;

    let source: ControllerSource = "none";
    let connected = false;
    let isDS = false;
    let padName = "";
    let nextState: ControllerState = NEUTRAL_STATE;

    if (pad) {
      source = "gamepad";
      connected = true;
      isDS = isDualSenseId(pad.id);
      padName = pad.id;
      nextState = readGamepadState(pad, this.snap.deadzone);
    } else if (hasHid && this.hidDevice && this.hidState) {
      source = "hid";
      connected = true;
      isDS = true;
      padName = this.hidDevice.productName || "DualSense Wireless Controller (WebHID)";
      nextState = this.hidState;
    } else if (this.snap.virtualMode) {
      source = "virtual";
      nextState = this.computeVirtualWithKeys();
    }

    const changed = !statesEqual(nextState, this.lastSentState);
    const elapsed = nowMs - this.lastSentAt;
    const shouldSend = (changed && elapsed >= MIN_SEND_INTERVAL_MS)
      || (elapsed >= HEARTBEAT_INTERVAL_MS && (connected || this.snap.virtualMode || !statesEqual(this.lastSentState, NEUTRAL_STATE)));

    let packetsSent = this.snap.packetsSent;
    let lastPacketHex = this.snap.lastPacketHex;

    if (shouldSend) {
      const packet = encodeControllerPacket(nextState);
      let delivered = false;
      if (this.simSinks.size > 0) {
        this.simSinks.forEach(s => s(packet));
        delivered = true;
      }
      if (this.snap.relayToHub && spikeHub.getSnapshot().programRunning) {
        if (spikeHub.sendTunnel(packet)) delivered = true;
      }
      this.lastSentAt = nowMs;
      this.lastSentState = nextState;
      lastPacketHex = packetToHex(packet);
      if (delivered) {
        packetsSent += 1;
        this.recentSendTimes.push(nowMs);
      }
    }

    while (this.recentSendTimes.length > 0 && nowMs - this.recentSendTimes[0] > 1000) {
      this.recentSendTimes.shift();
    }
    const hz = this.recentSendTimes.length;

    if (
      connected !== this.snap.connected
      || source !== this.snap.source
      || padName !== this.snap.padName
      || !statesEqual(nextState, this.snap.state)
      || hz !== this.snap.hz
      || packetsSent !== this.snap.packetsSent
      || lastPacketHex !== this.snap.lastPacketHex
    ) {
      this.patch({ connected, source, isDualSense: isDS, padName, state: nextState, hz, packetsSent, lastPacketHex });
    }
  }

  private onHidReport = (ev: HIDInputReportEvent) => {
    const parsed = parseDualSenseHidReport(ev.reportId, ev.data, this.snap.deadzone);
    if (parsed) {
      this.hidHasReport = true;
      this.hidState = parsed;
    }
  };

  private onHidDisconnect = (ev: HIDConnectionEvent) => {
    if (ev.device !== this.hidDevice) return;
    this.detachHidDevice();
    this.step(typeof performance !== "undefined" ? performance.now() : Date.now());
  };

  private async attachHidDevice(device: HIDDevice) {
    if (this.hidDevice && this.hidDevice !== device) this.detachHidDevice();
    if (!device.opened) await device.open();
    this.hidDevice = device;
    this.hidState = null;
    this.hidHasReport = false;
    device.addEventListener("inputreport", this.onHidReport);
    navigator.hid?.addEventListener("disconnect", this.onHidDisconnect);
  }

  private detachHidDevice() {
    if (this.hidDevice) {
      this.hidDevice.removeEventListener("inputreport", this.onHidReport);
      this.hidDevice = null;
    }
    this.hidState = null;
    this.hidHasReport = false;
    if (typeof navigator !== "undefined") {
      navigator.hid?.removeEventListener("disconnect", this.onHidDisconnect);
    }
  }

  private async tryAutoAttachHid() {
    if (this.hidAutoChecked || this.hidDevice || !isWebHidSupported()) return;
    this.hidAutoChecked = true;
    try {
      const devices = await navigator.hid!.getDevices();
      const ds = devices.find(d => d.vendorId === SONY_VENDOR_ID && (d.productId === DUALSENSE_PRODUCT_ID || d.productId === DUALSENSE_EDGE_PRODUCT_ID));
      if (ds) await this.attachHidDevice(ds);
    } catch { /* ignore */ }
  }

  private computeVirtualWithKeys(): ControllerState {
    let { lx, ly, rx, ry, l2, r2, buttons } = this.virtualState;
    if (this.keys.has("KeyW")) ly = 100;
    if (this.keys.has("KeyS")) ly = -100;
    if (this.keys.has("KeyA")) lx = -100;
    if (this.keys.has("KeyD")) lx = 100;
    if (this.keys.has("ArrowUp")) ry = 100;
    if (this.keys.has("ArrowDown")) ry = -100;
    if (this.keys.has("ArrowLeft")) rx = -100;
    if (this.keys.has("ArrowRight")) rx = 100;
    if (this.keys.has("KeyQ")) { l2 = 100; buttons |= BTN.L2; }
    if (this.keys.has("KeyE")) { r2 = 100; buttons |= BTN.R2; }
    if (this.keys.has("Space")) buttons |= BTN.CROSS;
    return { lx, ly, rx, ry, l2, r2, buttons };
  }

  private findGamepad(): Gamepad | null {
    if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") return null;
    const list = navigator.getGamepads();
    let fallback: Gamepad | null = null;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!p || !p.connected) continue;
      if (isDualSenseId(p.id)) return p;
      if (!fallback) fallback = p;
    }
    return fallback;
  }

  private onGamepadEvent = () => {
    this.step(typeof performance !== "undefined" ? performance.now() : Date.now());
  };

  private startLoop() {
    if (this.snap.virtualMode) this.attachKeyboard();
    if (!this.gamepadListenerAttached && typeof window !== "undefined") {
      this.gamepadListenerAttached = true;
      window.addEventListener("gamepadconnected", this.onGamepadEvent);
      window.addEventListener("gamepaddisconnected", this.onGamepadEvent);
    }
    if (this.raf || typeof requestAnimationFrame === "undefined") return;
    const tick = (now: number) => {
      this.step(now);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  private stopLoop() {
    if (this.raf && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    if (this.gamepadListenerAttached && typeof window !== "undefined") {
      this.gamepadListenerAttached = false;
      window.removeEventListener("gamepadconnected", this.onGamepadEvent);
      window.removeEventListener("gamepaddisconnected", this.onGamepadEvent);
    }
    this.keys.clear();
    this.detachKeyboard();
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (isTypingTarget(e.target, e.code)) return;
    if (["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
      this.keys.add(e.code);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
  };

  private attachKeyboard() {
    if (this.keyListenerAttached || typeof window === "undefined") return;
    this.keyListenerAttached = true;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
  }

  private detachKeyboard() {
    if (!this.keyListenerAttached || typeof window === "undefined") return;
    this.keyListenerAttached = false;
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
  }

  private patch(part: Partial<GamepadSnapshot>) {
    this.snap = { ...this.snap, ...part };
    this.listeners.forEach(fn => fn());
  }
}

function clampDeadzone(dz: number): number {
  if (!Number.isFinite(dz)) return 0.08;
  return Math.max(0, Math.min(0.35, Math.round(dz * 100) / 100));
}

function isTypingTarget(target: EventTarget | null, code: string): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.closest(".monaco-editor")) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (target as HTMLInputElement).type;
    if (type === "checkbox" || type === "radio") return code === "Space";
    if (type === "range") return code.startsWith("Arrow");
    return true;
  }
  return false;
}

/** Shared PS5 DualSense relay singleton. */
export const gamepadRelay = new GamepadRelay();

export function useGamepadRelay(): GamepadSnapshot {
  return useSyncExternalStore(gamepadRelay.subscribe, gamepadRelay.getSnapshot);
}
