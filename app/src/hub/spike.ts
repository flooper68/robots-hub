/**
 * High-level SPIKE Prime 3 Hub client shared across screens.
 *
 * Handles connection handshake (InfoRequest), live device telemetry
 * (DeviceNotification), one-click upload & run to slots 0–19, console output
 * streaming, and safe rate-controlled TunnelMessage (0x32) delivery.
 */
import { useSyncExternalStore } from "react";
import type { Port } from "../sim/hub";
import { readStore, writeStore } from "../state";
import { FrameDecoder, packFrame } from "./cobs";
import { crc32Aligned } from "./crc";
import {
  decodeMessage,
  type DeviceReading,
  encodeClearSlotRequest,
  encodeDeviceNotificationRequest,
  encodeGetHubNameRequest,
  encodeInfoRequest,
  encodeProgramFlowRequest,
  encodeStartFileUploadRequest,
  encodeTransferChunkRequest,
  encodeTunnelMessage,
  type HubInfo,
  type HubMessage,
  MSG,
} from "./messages";
import { openBleTransport, openSerialTransport, type SpikeTransport, type TransportKind } from "./transport";

export type HubConnectionState = "disconnected" | "connecting" | "connected" | "uploading" | "running";

export interface LivePortState {
  kind: "motor" | "distance" | "color" | "force" | "matrix3x3";
  summary: string;
  pct: number;
}

export interface HubLogEntry {
  t: number;
  kind: "info" | "out" | "tunnel" | "error";
  text: string;
}

export interface HubSnapshot {
  state: HubConnectionState;
  transport: TransportKind | null;
  name: string;
  firmware: string;
  battery: number | null;
  slot: number;
  uploadProgress: number;
  programRunning: boolean;
  lastError: string | null;
  ports: Partial<Record<Port, LivePortState>>;
  matrix: number[] | null;
  logs: HubLogEntry[];
  tunnelTxCount: number;
  tunnelRxCount: number;
}

interface PendingRequest {
  expectId: number;
  resolve: (msg: HubMessage) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

const REQUEST_TIMEOUT_MS = 8000;
const DEVICE_INTERVAL_MS = 250;
const DEFAULT_MAX_PACKET = 180;
const DEFAULT_MAX_CHUNK = 512;
const COLOUR_LABELS: Record<number, string> = {
  [-1]: "nothing",
  0: "black", 1: "magenta", 2: "purple", 3: "blue", 4: "azure",
  5: "turquoise", 6: "green", 7: "yellow", 8: "orange", 9: "red", 10: "white",
};

export class SpikeHubClient {
  private transport: SpikeTransport | null = null;
  private decoder = new FrameDecoder();
  private info: HubInfo | null = null;
  private pending: PendingRequest | null = null;
  private listeners = new Set<() => void>();
  private consoleListeners = new Set<(text: string) => void>();
  private tunnelListeners = new Set<(payload: Uint8Array) => void>();
  private tunnelInFlight = false;
  private queuedTunnel: Uint8Array | null = null;
  private stoppedDuringStart = false;
  private rpcQueue: Promise<unknown> = Promise.resolve();
  private txQueue: Promise<void> = Promise.resolve();
  private snap: HubSnapshot = {
    state: "disconnected",
    transport: null,
    name: "",
    firmware: "",
    battery: null,
    slot: clampSlot(readStore<number>("hub:slot", 0)),
    uploadProgress: 0,
    programRunning: false,
    lastError: null,
    ports: {},
    matrix: null,
    logs: [],
    tunnelTxCount: 0,
    tunnelRxCount: 0,
  };

  getSnapshot = (): HubSnapshot => this.snap;

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };

  onConsole(fn: (text: string) => void): () => void {
    this.consoleListeners.add(fn);
    return () => { this.consoleListeners.delete(fn); };
  }

  onTunnel(fn: (payload: Uint8Array) => void): () => void {
    this.tunnelListeners.add(fn);
    return () => { this.tunnelListeners.delete(fn); };
  }

  setSlot(slot: number) {
    const s = clampSlot(slot);
    writeStore("hub:slot", s);
    this.patch({ slot: s });
  }

  clearLogs() {
    this.patch({ logs: [] });
  }

  /** Connect over Web Bluetooth or Web Serial, or attach an injected transport (for tests). */
  async connect(mode: TransportKind = "ble", customTransport?: SpikeTransport): Promise<void> {
    if (this.transport && this.snap.state !== "disconnected") return;
    this.patch({ state: "connecting", lastError: null });
    try {
      const t = customTransport ?? (mode === "ble" ? await openBleTransport() : await openSerialTransport());
      this.attachTransport(t);
      const infoRes = await this.request(encodeInfoRequest(), MSG.INFO_RESPONSE);
      if (infoRes.id !== MSG.INFO_RESPONSE) throw new Error("Unexpected InfoResponse from hub.");
      this.info = infoRes.info;
      const fw = `${infoRes.info.firmwareMajor}.${infoRes.info.firmwareMinor}.${infoRes.info.firmwareBuild}`;
      let hubName = t.name;
      try {
        const nameRes = await this.request(encodeGetHubNameRequest(), MSG.GET_HUB_NAME_RESPONSE, 2500);
        if (nameRes.id === MSG.GET_HUB_NAME_RESPONSE && nameRes.name.trim()) hubName = nameRes.name.trim();
      } catch {
        // Optional; keep BLE/USB name
      }
      try {
        await this.request(encodeDeviceNotificationRequest(DEVICE_INTERVAL_MS), MSG.DEVICE_NOTIFICATION_RESPONSE, 2500);
      } catch {
        // Hub still works without periodic telemetry
      }
      this.patch({ state: "connected", transport: t.kind, name: hubName, firmware: fw, lastError: null });
      this.log("info", `Connected to ${hubName} (${t.kind.toUpperCase()}, firmware ${fw})`);
    } catch (err) {
      const msg = readableError(err);
      await this.disconnect();
      this.patch({ lastError: msg });
      this.log("error", msg);
      throw new Error(msg);
    }
  }

  async disconnect(): Promise<void> {
    const t = this.transport;
    this.transport = null;
    this.info = null;
    this.queuedTunnel = null;
    this.tunnelInFlight = false;
    this.decoder.reset();
    this.rejectPending(new Error("Hub disconnected."));
    if (t) {
      try { await t.close(); } catch { /* ignore */ }
    }
    this.patch({
      state: "disconnected",
      transport: null,
      battery: null,
      uploadProgress: 0,
      programRunning: false,
      ports: {},
      matrix: null,
    });
  }

  /**
   * One-button deploy: connects over BLE if not yet connected, uploads `code`
   * to `slot` as `program.py`, and immediately starts execution on the hub.
   */
  async deployAndRun(code: string, slot = this.snap.slot, mode: TransportKind = "ble"): Promise<void> {
    const targetSlot = clampSlot(slot);
    if (targetSlot !== this.snap.slot) this.setSlot(targetSlot);
    if (!this.transport || this.snap.state === "disconnected") {
      await this.connect(mode);
    }
    if (!this.transport) throw new Error("Not connected to a hub.");

    // Stop any running program before clearing/uploading to avoid slot busy errors.
    // Disallow tunnel sends BEFORE transmitting stop so nothing races behind stop on the wire.
    this.queuedTunnel = null;
    if (this.snap.programRunning) {
      this.patch({ programRunning: false, state: "connected" });
      try {
        await this.request(encodeProgramFlowRequest(true, targetSlot), MSG.PROGRAM_FLOW_RESPONSE, 2500);
      } catch { /* proceed */ }
    }

    const bytes = new TextEncoder().encode(code);
    const totalCrc = crc32Aligned(bytes);
    const chunkSize = Math.max(64, alignDown4(this.info?.maxChunkSize ?? DEFAULT_MAX_CHUNK));

    this.patch({ state: "uploading", uploadProgress: 0, lastError: null, programRunning: false });
    this.log("info", `Uploading ${bytes.length} bytes to slot ${targetSlot}…`);

    try {
      // ClearSlotRequest may return NACK when the slot is already empty; continue per LEGO's app.py.
      try {
        await this.request(encodeClearSlotRequest(targetSlot), MSG.CLEAR_SLOT_RESPONSE, 3000);
      } catch { /* proceed */ }

      const startRes = await this.request(
        encodeStartFileUploadRequest("program.py", targetSlot, totalCrc),
        MSG.START_FILE_UPLOAD_RESPONSE,
      );
      if (startRes.id !== MSG.START_FILE_UPLOAD_RESPONSE || !startRes.success) {
        throw new Error(`Hub rejected file upload to slot ${targetSlot}.`);
      }

      let runningCrc = 0;
      const total = Math.max(1, bytes.length);
      for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        const chunk = bytes.subarray(offset, Math.min(bytes.length, offset + chunkSize));
        runningCrc = crc32Aligned(chunk, runningCrc);
        const chunkRes = await this.request(
          encodeTransferChunkRequest(runningCrc, chunk),
          MSG.TRANSFER_CHUNK_RESPONSE,
        );
        if (chunkRes.id !== MSG.TRANSFER_CHUNK_RESPONSE || !chunkRes.success) {
          throw new Error(`Chunk transfer failed at byte ${offset}.`);
        }
        this.patch({ uploadProgress: Math.min(1, (offset + chunk.length) / total) });
      }

      this.stoppedDuringStart = false;
      const flowRes = await this.request(encodeProgramFlowRequest(false, targetSlot), MSG.PROGRAM_FLOW_RESPONSE);
      if (flowRes.id !== MSG.PROGRAM_FLOW_RESPONSE || !flowRes.success) {
        throw new Error(`Program uploaded to slot ${targetSlot}, but could not be started.`);
      }

      const stillRunning = !this.stoppedDuringStart && !!this.transport;
      this.patch({
        state: !this.transport ? "disconnected" : stillRunning ? "running" : "connected",
        uploadProgress: 1,
        programRunning: stillRunning,
        lastError: null,
      });
      this.log("info", stillRunning ? `Running on hub (slot ${targetSlot})` : `Program finished immediately (slot ${targetSlot})`);
    } catch (err) {
      const msg = readableError(err);
      this.patch({
        state: this.transport ? "connected" : "disconnected",
        uploadProgress: 0,
        programRunning: false,
        lastError: msg,
      });
      this.log("error", msg);
      throw new Error(msg);
    }
  }

  /** Start whatever program is already stored in `slot` without re-uploading. */
  async startProgram(slot = this.snap.slot): Promise<void> {
    if (!this.transport) throw new Error("Not connected to a hub.");
    const targetSlot = clampSlot(slot);
    if (targetSlot !== this.snap.slot) this.setSlot(targetSlot);
    if (this.snap.programRunning) {
      await this.stopProgram(targetSlot);
    }
    this.stoppedDuringStart = false;
    try {
      const flowRes = await this.request(encodeProgramFlowRequest(false, targetSlot), MSG.PROGRAM_FLOW_RESPONSE);
      if (flowRes.id !== MSG.PROGRAM_FLOW_RESPONSE || !flowRes.success) {
        throw new Error(`Could not start slot ${targetSlot}. Make sure a program is deployed there.`);
      }
      const stillRunning = !this.stoppedDuringStart && !!this.transport;
      this.patch({
        state: !this.transport ? "disconnected" : stillRunning ? "running" : "connected",
        programRunning: stillRunning,
        lastError: null,
      });
      this.log("info", stillRunning ? `Started hub program (slot ${targetSlot})` : `Program finished immediately (slot ${targetSlot})`);
    } catch (err) {
      const msg = readableError(err);
      this.patch({
        state: this.transport ? "connected" : "disconnected",
        programRunning: false,
        lastError: msg,
      });
      this.log("error", msg);
      throw new Error(msg);
    }
  }

  /** Stop the currently running program on the hub. */
  async stopProgram(slot = this.snap.slot): Promise<void> {
    if (!this.transport) return;
    // Lock out TunnelMessage sends immediately before transmitting stop.
    this.queuedTunnel = null;
    this.patch({ programRunning: false, state: "connected" });
    try {
      await this.request(encodeProgramFlowRequest(true, clampSlot(slot)), MSG.PROGRAM_FLOW_RESPONSE, 3000);
    } finally {
      this.patch({
        state: this.transport ? "connected" : "disconnected",
        programRunning: false,
      });
      this.log("info", "Stopped hub program");
    }
  }

  /**
   * Send a TunnelMessage (0x32) payload to the actively running MicroPython program
   * (`hub.config["module_tunnel"]`).
   *
   * Safety invariant (LEGO/spike-prime-docs#8): NEVER send a TunnelMessage while no
   * program is running, because stock firmware can crash if nothing is listening.
   * Uses latest-wins coalescing so BLE congestion never builds up stale input lag.
   */
  sendTunnel(payload: Uint8Array): boolean {
    if (!this.transport || !this.snap.programRunning) return false;
    if (this.tunnelInFlight) {
      this.queuedTunnel = payload.slice();
      return true;
    }
    void this.flushTunnel(payload.slice());
    return true;
  }

  private async flushTunnel(payload: Uint8Array) {
    this.tunnelInFlight = true;
    try {
      let current: Uint8Array | null = payload;
      while (current && this.transport && this.snap.programRunning) {
        await this.writeFrame(encodeTunnelMessage(current));
        this.patch({ tunnelTxCount: this.snap.tunnelTxCount + 1 });
        current = this.queuedTunnel;
        this.queuedTunnel = null;
      }
    } catch {
      this.queuedTunnel = null;
    } finally {
      this.tunnelInFlight = false;
    }
  }

  private attachTransport(t: SpikeTransport) {
    this.transport = t;
    this.decoder.reset();
    t.onData(chunk => {
      let payloads: Uint8Array[];
      try {
        payloads = this.decoder.push(chunk);
      } catch {
        this.decoder.reset();
        return;
      }
      for (const raw of payloads) {
        if (raw.length === 0) continue;
        try {
          this.handleMessage(decodeMessage(raw));
        } catch {
          // Ignore malformed frame
        }
      }
    });
    t.onDisconnect(() => {
      if (this.transport !== t) return;
      this.transport = null;
      this.info = null;
      this.queuedTunnel = null;
      this.tunnelInFlight = false;
      this.rejectPending(new Error("Hub connection lost."));
      this.patch({
        state: "disconnected",
        transport: null,
        battery: null,
        uploadProgress: 0,
        programRunning: false,
        ports: {},
        matrix: null,
      });
      this.log("info", "Hub disconnected");
    });
  }

  private handleMessage(msg: HubMessage) {
    if (this.pending && msg.id === this.pending.expectId) {
      const p = this.pending;
      this.pending = null;
      clearTimeout(p.timer);
      p.resolve(msg);
      return;
    }
    switch (msg.id) {
      case MSG.CONSOLE_NOTIFICATION: {
        const text = msg.text.replace(/\r\n/g, "\n").replace(/\n+$/, "");
        if (text) {
          this.log("out", text);
          this.consoleListeners.forEach(fn => fn(text));
        }
        break;
      }
      case MSG.PROGRAM_FLOW_NOTIFICATION: {
        const running = !msg.stopped;
        if (!running) {
          this.stoppedDuringStart = true;
          this.queuedTunnel = null;
        }
        this.patch({
          programRunning: running,
          state: this.transport ? (running ? "running" : "connected") : "disconnected",
        });
        if (!running) this.log("info", "Hub program finished");
        break;
      }
      case MSG.TUNNEL_MESSAGE: {
        this.patch({ tunnelRxCount: this.snap.tunnelRxCount + 1 });
        this.tunnelListeners.forEach(fn => fn(msg.payload));
        break;
      }
      case MSG.DEVICE_NOTIFICATION: {
        this.applyDeviceReadings(msg.readings);
        break;
      }
    }
  }

  private applyDeviceReadings(readings: DeviceReading[]) {
    let battery = this.snap.battery;
    let matrix = this.snap.matrix;
    const ports: Partial<Record<Port, LivePortState>> = {};
    for (const r of readings) {
      if (r.kind === "battery") battery = r.level;
      else if (r.kind === "matrix") matrix = r.pixels;
      else if (r.kind === "motor") {
        ports[r.port] = {
          kind: "motor",
          summary: `${r.position}° · ${r.speed}%`,
          pct: (((r.absPosition % 360) + 360) % 360) / 3.6,
        };
      } else if (r.kind === "distance") {
        ports[r.port] = {
          kind: "distance",
          summary: r.distance > 0 ? `${(r.distance / 10).toFixed(1)} cm` : "— cm",
          pct: r.distance > 0 ? Math.min(100, (r.distance / 2000) * 100) : 0,
        };
      } else if (r.kind === "color") {
        const label = COLOUR_LABELS[r.color] ?? "unknown";
        const bright = Math.round(((r.red + r.green + r.blue) / (3 * 1023)) * 100);
        ports[r.port] = { kind: "color", summary: `${label}, ${bright}%`, pct: bright };
      } else if (r.kind === "force") {
        ports[r.port] = { kind: "force", summary: `${(r.value / 10).toFixed(1)} N`, pct: r.value };
      } else if (r.kind === "matrix3x3") {
        ports[r.port] = { kind: "matrix3x3", summary: "3×3 matrix", pct: 100 };
      }
    }
    this.patch({ battery, matrix, ports });
  }

  private request(payload: Uint8Array, expectId: number, timeoutMs = REQUEST_TIMEOUT_MS): Promise<HubMessage> {
    const run = async () => {
      if (!this.transport) throw new Error("Not connected to a hub.");
      return await new Promise<HubMessage>((resolve, reject) => {
        const timer = setTimeout(() => {
          if (this.pending?.expectId === expectId) this.pending = null;
          reject(new Error(`Timed out waiting for hub response (0x${expectId.toString(16)}).`));
        }, timeoutMs);
        this.pending = { expectId, resolve, reject, timer };
        this.writeFrame(payload).catch(err => {
          if (this.pending?.expectId === expectId) {
            clearTimeout(this.pending.timer);
            this.pending = null;
          }
          reject(err instanceof Error ? err : new Error(String(err)));
        });
      });
    };
    const next = this.rpcQueue.then(run, run);
    this.rpcQueue = next.catch(() => undefined);
    return next;
  }

  private writeFrame(payload: Uint8Array): Promise<void> {
    // Serialize whole COBS frames so concurrent RPC and tunnel multi-packet writes never interleave.
    const next = this.txQueue.then(async () => {
      const t = this.transport;
      if (!t) throw new Error("Not connected to a hub.");
      const frame = packFrame(payload);
      const packetSize = Math.max(20, this.info?.maxPacketSize ?? DEFAULT_MAX_PACKET);
      for (let i = 0; i < frame.length; i += packetSize) {
        await t.write(frame.subarray(i, Math.min(frame.length, i + packetSize)));
      }
    });
    this.txQueue = next.catch(() => undefined);
    return next;
  }

  private rejectPending(err: Error) {
    if (!this.pending) return;
    const p = this.pending;
    this.pending = null;
    clearTimeout(p.timer);
    p.reject(err);
  }

  private log(kind: HubLogEntry["kind"], text: string) {
    const entry: HubLogEntry = { t: Date.now(), kind, text };
    this.patch({ logs: [...this.snap.logs.slice(-119), entry] });
  }

  private patch(part: Partial<HubSnapshot>) {
    this.snap = { ...this.snap, ...part };
    this.listeners.forEach(fn => fn());
  }
}

function clampSlot(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(19, Math.trunc(n)));
}

function alignDown4(n: number): number {
  return n >= 4 ? n - (n % 4) : n;
}

function readableError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/User cancelled|NotFoundError/i.test(msg)) return "Hub selection cancelled.";
  return msg;
}

/** Shared hub client singleton across the whole app. */
export const spikeHub = new SpikeHubClient();

export function useSpikeHub(): HubSnapshot {
  return useSyncExternalStore(spikeHub.subscribe, spikeHub.getSnapshot);
}
