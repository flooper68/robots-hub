/**
 * PS5 DualSense (and standard W3C Gamepad) reader + 10-byte binary relay to
 * the SPIKE Prime 3 hub (via TunnelMessage 0x32) and the local 3D simulator.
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

export interface GamepadSnapshot {
  supported: boolean;
  connected: boolean;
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

/** Normalize a raw stick axis (-1..1) with radial/scalar deadzone to -100..100. */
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
 * Polls physical PS5 DualSense / standard gamepads (plus optional keyboard or
 * virtual-pad test input) and relays 10-byte packets to registered sinks:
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
  private snap: GamepadSnapshot = {
    supported: typeof navigator !== "undefined" && typeof navigator.getGamepads === "function",
    connected: false,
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
    if (this.activeConsumers === 1) this.startLoop();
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
    // Immediately send current state so a freshly started program sees current sticks
    sink(encodeControllerPacket(this.snap.state));
    return () => {
      this.simSinks.delete(sink);
      if (this.activeConsumers === 0 && this.simSinks.size === 0) this.stopLoop();
    };
  }

  setDeadzone(dz: number) {
    const clamped = clampDeadzone(dz);
    writeStore("pad:deadzone", clamped);
    this.patch({ deadzone: clamped });
  }

  setRelayToHub(on: boolean) {
    if (!on && this.snap.relayToHub) {
      // Send a neutral stop frame before pausing so the robot halts immediately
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
    const pad = injectedPad !== undefined ? injectedPad : this.findGamepad();
    const connected = !!pad;
    const isDS = pad ? isDualSenseId(pad.id) : false;
    const padName = pad?.id ?? "";

    let nextState: ControllerState;
    if (pad) {
      nextState = readGamepadState(pad, this.snap.deadzone);
    } else if (this.snap.virtualMode) {
      nextState = this.computeVirtualWithKeys();
    } else {
      nextState = NEUTRAL_STATE;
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
      || padName !== this.snap.padName
      || !statesEqual(nextState, this.snap.state)
      || hz !== this.snap.hz
      || packetsSent !== this.snap.packetsSent
      || lastPacketHex !== this.snap.lastPacketHex
    ) {
      this.patch({ connected, isDualSense: isDS, padName, state: nextState, hz, packetsSent, lastPacketHex });
    }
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

  private startLoop() {
    if (this.snap.virtualMode) this.attachKeyboard();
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
