/**
 * Binary message serializers and deserializers for the SPIKE Prime 3 protocol
 * (LEGO/spike-prime-docs/docs/source/messages.rst). All multi-byte fields are
 * little-endian and strings are UTF-8 null-terminated.
 */
import type { Port } from "../sim/hub";

const enc = new TextEncoder();
const dec = new TextDecoder();
const PORT_LETTERS: Port[] = ["A", "B", "C", "D", "E", "F"];

export const MSG = {
  INFO_REQUEST: 0x00,
  INFO_RESPONSE: 0x01,
  START_FILE_UPLOAD_REQUEST: 0x0c,
  START_FILE_UPLOAD_RESPONSE: 0x0d,
  TRANSFER_CHUNK_REQUEST: 0x10,
  TRANSFER_CHUNK_RESPONSE: 0x11,
  GET_HUB_NAME_REQUEST: 0x18,
  GET_HUB_NAME_RESPONSE: 0x19,
  PROGRAM_FLOW_REQUEST: 0x1e,
  PROGRAM_FLOW_RESPONSE: 0x1f,
  PROGRAM_FLOW_NOTIFICATION: 0x20,
  CONSOLE_NOTIFICATION: 0x21,
  DEVICE_NOTIFICATION_REQUEST: 0x28,
  DEVICE_NOTIFICATION_RESPONSE: 0x29,
  TUNNEL_MESSAGE: 0x32,
  DEVICE_NOTIFICATION: 0x3c,
  CLEAR_SLOT_REQUEST: 0x46,
  CLEAR_SLOT_RESPONSE: 0x47,
} as const;

export interface HubInfo {
  rpcMajor: number;
  rpcMinor: number;
  rpcBuild: number;
  firmwareMajor: number;
  firmwareMinor: number;
  firmwareBuild: number;
  maxPacketSize: number;
  maxMessageSize: number;
  maxChunkSize: number;
  productGroupDevice: number;
}

export type DeviceReading =
  | { kind: "battery"; level: number }
  | { kind: "imu"; upFace: number; yawFace: number; yaw: number; pitch: number; roll: number }
  | { kind: "matrix"; pixels: number[] }
  | { kind: "motor"; port: Port; deviceType: number; absPosition: number; power: number; speed: number; position: number }
  | { kind: "force"; port: Port; value: number; pressed: boolean }
  | { kind: "color"; port: Port; color: number; red: number; green: number; blue: number }
  | { kind: "distance"; port: Port; distance: number }
  | { kind: "matrix3x3"; port: Port; pixels: number[] };

export type HubMessage =
  | { id: typeof MSG.INFO_RESPONSE; info: HubInfo }
  | { id: typeof MSG.START_FILE_UPLOAD_RESPONSE; success: boolean }
  | { id: typeof MSG.TRANSFER_CHUNK_RESPONSE; success: boolean }
  | { id: typeof MSG.GET_HUB_NAME_RESPONSE; name: string }
  | { id: typeof MSG.PROGRAM_FLOW_RESPONSE; success: boolean }
  | { id: typeof MSG.PROGRAM_FLOW_NOTIFICATION; stopped: boolean }
  | { id: typeof MSG.CONSOLE_NOTIFICATION; text: string }
  | { id: typeof MSG.DEVICE_NOTIFICATION_RESPONSE; success: boolean }
  | { id: typeof MSG.TUNNEL_MESSAGE; payload: Uint8Array }
  | { id: typeof MSG.DEVICE_NOTIFICATION; readings: DeviceReading[] }
  | { id: typeof MSG.CLEAR_SLOT_RESPONSE; success: boolean }
  | { id: -1; rawId: number; raw: Uint8Array };

// --- Serializers (Host -> Hub) ------------------------------------------------

export function encodeInfoRequest(): Uint8Array {
  return Uint8Array.of(MSG.INFO_REQUEST);
}

export function encodeGetHubNameRequest(): Uint8Array {
  return Uint8Array.of(MSG.GET_HUB_NAME_REQUEST);
}

export function encodeClearSlotRequest(slot: number): Uint8Array {
  assertSlot(slot);
  return Uint8Array.of(MSG.CLEAR_SLOT_REQUEST, slot);
}

export function encodeStartFileUploadRequest(fileName: string, slot: number, crc: number): Uint8Array {
  assertSlot(slot);
  const nameBytes = enc.encode(fileName);
  if (nameBytes.length > 31) throw new Error(`File name exceeds 31 UTF-8 bytes: ${fileName}`);
  const out = new Uint8Array(1 + nameBytes.length + 1 + 1 + 4);
  const view = new DataView(out.buffer);
  let o = 0;
  out[o++] = MSG.START_FILE_UPLOAD_REQUEST;
  out.set(nameBytes, o);
  o += nameBytes.length;
  out[o++] = 0x00; // NUL terminator
  out[o++] = slot;
  view.setUint32(o, crc >>> 0, true);
  return out;
}

export function encodeTransferChunkRequest(runningCrc: number, chunk: Uint8Array): Uint8Array {
  const out = new Uint8Array(1 + 4 + 2 + chunk.length);
  const view = new DataView(out.buffer);
  out[0] = MSG.TRANSFER_CHUNK_REQUEST;
  view.setUint32(1, runningCrc >>> 0, true);
  view.setUint16(5, chunk.length, true);
  out.set(chunk, 7);
  return out;
}

export function encodeProgramFlowRequest(stop: boolean, slot: number): Uint8Array {
  assertSlot(slot);
  return Uint8Array.of(MSG.PROGRAM_FLOW_REQUEST, stop ? 1 : 0, slot);
}

export function encodeDeviceNotificationRequest(intervalMs: number): Uint8Array {
  const out = new Uint8Array(3);
  const view = new DataView(out.buffer);
  out[0] = MSG.DEVICE_NOTIFICATION_REQUEST;
  view.setUint16(1, Math.max(0, Math.min(0xffff, Math.round(intervalMs))), true);
  return out;
}

export function encodeTunnelMessage(payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(3 + payload.length);
  const view = new DataView(out.buffer);
  out[0] = MSG.TUNNEL_MESSAGE;
  view.setUint16(1, payload.length, true);
  out.set(payload, 3);
  return out;
}

// --- Deserializer (Hub -> Host) ----------------------------------------------

export function decodeMessage(data: Uint8Array): HubMessage {
  if (data.length === 0) throw new Error("Empty hub message");
  const id = data[0];
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);

  switch (id) {
    case MSG.INFO_RESPONSE: {
      if (data.length < 17) throw new Error(`InfoResponse too short: ${data.length}`);
      return {
        id,
        info: {
          rpcMajor: view.getUint8(1),
          rpcMinor: view.getUint8(2),
          rpcBuild: view.getUint16(3, true),
          firmwareMajor: view.getUint8(5),
          firmwareMinor: view.getUint8(6),
          firmwareBuild: view.getUint16(7, true),
          maxPacketSize: view.getUint16(9, true),
          maxMessageSize: view.getUint16(11, true),
          maxChunkSize: view.getUint16(13, true),
          productGroupDevice: view.getUint16(15, true),
        },
      };
    }
    case MSG.START_FILE_UPLOAD_RESPONSE:
    case MSG.TRANSFER_CHUNK_RESPONSE:
    case MSG.PROGRAM_FLOW_RESPONSE:
    case MSG.DEVICE_NOTIFICATION_RESPONSE:
    case MSG.CLEAR_SLOT_RESPONSE:
      return { id, success: data.length >= 2 && data[1] === 0x00 };
    case MSG.GET_HUB_NAME_RESPONSE:
      return { id, name: readCString(data.subarray(1)) };
    case MSG.PROGRAM_FLOW_NOTIFICATION:
      return { id, stopped: data.length >= 2 ? data[1] !== 0 : true };
    case MSG.CONSOLE_NOTIFICATION:
      return { id, text: readCString(data.subarray(1)) };
    case MSG.TUNNEL_MESSAGE: {
      if (data.length < 3) return { id, payload: new Uint8Array(0) };
      const size = view.getUint16(1, true);
      return { id, payload: data.slice(3, Math.min(data.length, 3 + size)) };
    }
    case MSG.DEVICE_NOTIFICATION: {
      if (data.length < 3) return { id, readings: [] };
      const size = view.getUint16(1, true);
      return { id, readings: parseDeviceReadings(data.subarray(3, Math.min(data.length, 3 + size))) };
    }
    default:
      return { id: -1, rawId: id, raw: data.slice() };
  }
}

function parseDeviceReadings(payload: Uint8Array): DeviceReading[] {
  const out: DeviceReading[] = [];
  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  let o = 0;

  while (o < payload.length) {
    const kind = payload[o];
    switch (kind) {
      case 0x00: { // Battery: uint8 level (some firmware builds append an extra 0x00 byte; see spike-prime-docs#9)
        if (o + 2 > payload.length) return out;
        out.push({ kind: "battery", level: view.getUint8(o + 1) });
        o += 2;
        if (o < payload.length && payload[o] === 0x00) {
          const next = payload[o + 1];
          if (o + 1 === payload.length || next === 0x01 || next === 0x02 || (next >= 0x0a && next <= 0x0e)) {
            o += 1;
          }
        }
        break;
      }
      case 0x01: { // IMU: 21 bytes total
        if (o + 21 > payload.length) return out;
        out.push({
          kind: "imu",
          upFace: view.getUint8(o + 1),
          yawFace: view.getUint8(o + 2),
          yaw: view.getInt16(o + 3, true),
          pitch: view.getInt16(o + 5, true),
          roll: view.getInt16(o + 7, true),
        });
        o += 21;
        break;
      }
      case 0x02: { // 5x5 matrix: 26 bytes total
        if (o + 26 > payload.length) return out;
        out.push({ kind: "matrix", pixels: Array.from(payload.subarray(o + 1, o + 26)) });
        o += 26;
        break;
      }
      case 0x0a: { // Motor: 12 bytes total (<BBBhhbi)
        if (o + 12 > payload.length) return out;
        const port = portOf(view.getUint8(o + 1));
        if (port) {
          out.push({
            kind: "motor",
            port,
            deviceType: view.getUint8(o + 2),
            absPosition: view.getInt16(o + 3, true),
            power: view.getInt16(o + 5, true),
            speed: view.getInt8(o + 7),
            position: view.getInt32(o + 8, true),
          });
        }
        o += 12;
        break;
      }
      case 0x0b: { // Force sensor: 4 bytes total
        if (o + 4 > payload.length) return out;
        const port = portOf(view.getUint8(o + 1));
        if (port) {
          out.push({ kind: "force", port, value: view.getUint8(o + 2), pressed: view.getUint8(o + 3) !== 0 });
        }
        o += 4;
        break;
      }
      case 0x0c: { // Color sensor: 9 bytes total (<BBbHHH)
        if (o + 9 > payload.length) return out;
        const port = portOf(view.getUint8(o + 1));
        if (port) {
          out.push({
            kind: "color",
            port,
            color: view.getInt8(o + 2),
            red: view.getUint16(o + 3, true),
            green: view.getUint16(o + 5, true),
            blue: view.getUint16(o + 7, true),
          });
        }
        o += 9;
        break;
      }
      case 0x0d: { // Distance sensor: 4 bytes total (<BBh)
        if (o + 4 > payload.length) return out;
        const port = portOf(view.getUint8(o + 1));
        if (port) out.push({ kind: "distance", port, distance: view.getInt16(o + 2, true) });
        o += 4;
        break;
      }
      case 0x0e: { // 3x3 color matrix: 11 bytes total
        if (o + 11 > payload.length) return out;
        const port = portOf(view.getUint8(o + 1));
        if (port) out.push({ kind: "matrix3x3", port, pixels: Array.from(payload.subarray(o + 2, o + 11)) });
        o += 11;
        break;
      }
      default:
        return out;
    }
  }
  return out;
}

function portOf(n: number): Port | undefined {
  return PORT_LETTERS[n];
}

function readCString(bytes: Uint8Array): string {
  let end = bytes.indexOf(0);
  if (end < 0) end = bytes.length;
  return dec.decode(bytes.subarray(0, end));
}

function assertSlot(slot: number) {
  if (!Number.isInteger(slot) || slot < 0 || slot > 19) {
    throw new Error(`Program slot must be an integer from 0 to 19 (got ${slot})`);
  }
}
