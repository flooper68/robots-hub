import { describe, expect, test } from "bun:test";
import { cobsDecode, cobsEncode, DELIMITER, FrameDecoder, HIGH_PRIORITY, packFrame, unpackFrame } from "./cobs";
import { crc32Aligned } from "./crc";
import {
  decodeMessage,
  encodeClearSlotRequest,
  encodeDeviceNotificationRequest,
  encodeInfoRequest,
  encodeProgramFlowRequest,
  encodeStartFileUploadRequest,
  encodeTransferChunkRequest,
  encodeTunnelMessage,
  MSG,
} from "./messages";

describe("SPIKE Prime 3 COBS & framing", () => {
  test("round-trips empty, delimiter-heavy, and multi-block payloads", () => {
    const cases: Uint8Array[] = [
      new Uint8Array([]),
      Uint8Array.of(0x00),
      Uint8Array.of(0x01),
      Uint8Array.of(0x02),
      Uint8Array.of(0x03),
      Uint8Array.of(0x00, 0x01, 0x02, 0x03, 0x00, 0x02, 0x01),
      Uint8Array.from({ length: 83 }, (_, i) => (i % 200) + 3),
      Uint8Array.from({ length: 84 }, (_, i) => (i % 200) + 3),
      Uint8Array.from({ length: 85 }, (_, i) => (i % 200) + 3),
      Uint8Array.from({ length: 260 }, (_, i) => i & 0xff),
    ];
    for (const payload of cases) {
      const encoded = cobsEncode(payload);
      // Encoded output must never contain 0x00, 0x01 or 0x02
      for (const b of encoded) expect(b).toBeGreaterThan(DELIMITER);
      expect(cobsDecode(encoded)).toEqual(payload);

      const frame = packFrame(payload);
      expect(frame[frame.length - 1]).toBe(DELIMITER);
      // Wire bytes before delimiter must never contain 0x02 or 0x03 (Ctrl+C)
      for (let i = 0; i < frame.length - 1; i++) {
        expect(frame[i]).not.toBe(DELIMITER);
        expect(frame[i]).not.toBe(0x03);
      }
      expect(unpackFrame(frame)).toEqual(payload);
    }
  });

  test("matches InfoRequest frame wire format", () => {
    // InfoRequest = [0x00] -> COBS [3, 3] -> XOR 3 = [0, 0] -> + 0x02 = [0, 0, 2]
    const frame = packFrame(encodeInfoRequest());
    expect(frame).toEqual(Uint8Array.of(0x00, 0x00, 0x02));
    expect(unpackFrame(frame)).toEqual(Uint8Array.of(0x00));
  });

  test("FrameDecoder reassembles fragmented notifications and interleaved high-priority frames", () => {
    const decoder = new FrameDecoder();
    const lowPayload = Uint8Array.from([MSG.CONSOLE_NOTIFICATION, ...new TextEncoder().encode("Hello from hub!\0")]);
    const highPayload = Uint8Array.of(MSG.PROGRAM_FLOW_NOTIFICATION, 0x01);

    const lowFrame = packFrame(lowPayload);
    const highFrame = Uint8Array.of(HIGH_PRIORITY, ...packFrame(highPayload));

    // Interleave high-priority frame right in the middle of a fragmented low-priority frame
    const splitAt = Math.floor(lowFrame.length / 2);
    const stream = Uint8Array.of(
      ...lowFrame.subarray(0, splitAt),
      ...highFrame,
      ...lowFrame.subarray(splitAt),
    );

    const decoded: Uint8Array[] = [];
    for (let i = 0; i < stream.length; i += 3) {
      decoded.push(...decoder.push(stream.subarray(i, i + 3)));
    }
    expect(decoded).toEqual([highPayload, lowPayload]);
  });
});

describe("SPIKE Prime 3 aligned CRC32", () => {
  test("computes 4-byte zero-padded CRC32 and running chunk CRC32", () => {
    const text = new TextEncoder().encode("import runloop\nprint('hi')\n");
    const whole = crc32Aligned(text);
    // Split on a 4-byte boundary (maxChunkSize on hub is 4096, a multiple of 4)
    const c1 = text.subarray(0, 12);
    const c2 = text.subarray(12);
    const running = crc32Aligned(c2, crc32Aligned(c1, 0));
    expect(running).toBe(whole);
    // Verified against Python binascii.crc32(b"abc\\x00") and binascii.crc32(b"123456789\\x00\\x00\\x00")
    expect(crc32Aligned(new TextEncoder().encode("abc"))).toBe(0xa75d6850);
    expect(crc32Aligned(new TextEncoder().encode("123456789"))).toBe(0x77d55834);
  });
});

describe("SPIKE Prime 3 binary messages", () => {
  test("encodes upload, flow, and tunnel messages per spec", () => {
    expect(encodeClearSlotRequest(2)).toEqual(Uint8Array.of(0x46, 2));
    expect(encodeProgramFlowRequest(false, 0)).toEqual(Uint8Array.of(0x1e, 0, 0));
    expect(encodeProgramFlowRequest(true, 3)).toEqual(Uint8Array.of(0x1e, 1, 3));
    expect(encodeDeviceNotificationRequest(250)).toEqual(Uint8Array.of(0x28, 250, 0));

    const start = encodeStartFileUploadRequest("program.py", 1, 0x12345678);
    expect(start[0]).toBe(0x0c);
    expect(new TextDecoder().decode(start.subarray(1, 11))).toBe("program.py");
    expect(start[11]).toBe(0);
    expect(start[12]).toBe(1);
    expect(new DataView(start.buffer).getUint32(13, true)).toBe(0x12345678);

    const chunk = encodeTransferChunkRequest(0xabcdef01, Uint8Array.of(10, 20, 30));
    expect(chunk[0]).toBe(0x10);
    expect(new DataView(chunk.buffer).getUint32(1, true)).toBe(0xabcdef01);
    expect(new DataView(chunk.buffer).getUint16(5, true)).toBe(3);
    expect(chunk.subarray(7)).toEqual(Uint8Array.of(10, 20, 30));

    const tun = encodeTunnelMessage(Uint8Array.of(0x47, 1, 50, -50 & 0xff));
    const decoded = decodeMessage(tun);
    expect(decoded.id).toBe(MSG.TUNNEL_MESSAGE);
    if (decoded.id === MSG.TUNNEL_MESSAGE) {
      expect(decoded.payload).toEqual(Uint8Array.of(0x47, 1, 50, 206));
    }
  });

  test("decodes InfoResponse, ConsoleNotification, and DeviceNotification", () => {
    const infoBuf = new Uint8Array(17);
    const iv = new DataView(infoBuf.buffer);
    iv.setUint8(0, MSG.INFO_RESPONSE);
    iv.setUint8(1, 1); iv.setUint8(2, 0); iv.setUint16(3, 14, true);
    iv.setUint8(5, 1); iv.setUint8(6, 6); iv.setUint16(7, 62, true);
    iv.setUint16(9, 182, true); iv.setUint16(11, 5000, true); iv.setUint16(13, 4096, true); iv.setUint16(15, 0, true);
    const parsedInfo = decodeMessage(infoBuf);
    expect(parsedInfo.id).toBe(MSG.INFO_RESPONSE);
    if (parsedInfo.id === MSG.INFO_RESPONSE) {
      expect(parsedInfo.info.firmwareMajor).toBe(1);
      expect(parsedInfo.info.firmwareMinor).toBe(6);
      expect(parsedInfo.info.firmwareBuild).toBe(62);
      expect(parsedInfo.info.maxPacketSize).toBe(182);
      expect(parsedInfo.info.maxChunkSize).toBe(4096);
    }

    const consoleMsg = decodeMessage(Uint8Array.from([MSG.CONSOLE_NOTIFICATION, ...new TextEncoder().encode("ready\n\0\0")]));
    expect(consoleMsg).toEqual({ id: MSG.CONSOLE_NOTIFICATION, text: "ready\n" });

    // DeviceNotification with battery + motor on port A + distance sensor on port D
    const devPayload = new Uint8Array(2 + 12 + 4);
    const dv = new DataView(devPayload.buffer);
    dv.setUint8(0, 0x00); dv.setUint8(1, 87); // Battery 87%
    dv.setUint8(2, 0x0a); dv.setUint8(3, 0); dv.setUint8(4, 0x31); // Motor port A, Large
    dv.setInt16(5, 45, true); dv.setInt16(7, 500, true); dv.setInt8(9, 50); dv.setInt32(10, 720, true);
    dv.setUint8(14, 0x0d); dv.setUint8(15, 3); dv.setInt16(16, 185, true); // Distance port D, 185mm

    const devMsg = new Uint8Array(3 + devPayload.length);
    const dmv = new DataView(devMsg.buffer);
    dmv.setUint8(0, MSG.DEVICE_NOTIFICATION);
    dmv.setUint16(1, devPayload.length, true);
    devMsg.set(devPayload, 3);

    const decodedDev = decodeMessage(devMsg);
    expect(decodedDev.id).toBe(MSG.DEVICE_NOTIFICATION);
    if (decodedDev.id === MSG.DEVICE_NOTIFICATION) {
      expect(decodedDev.readings).toEqual([
        { kind: "battery", level: 87 },
        { kind: "motor", port: "A", deviceType: 0x31, absPosition: 45, power: 500, speed: 50, position: 720 },
        { kind: "distance", port: "D", distance: 185 },
      ]);
    }

    // Issue #9 quirk: battery reading with extra trailing 0x00 byte followed by a distance sensor
    const quirkPayload = new Uint8Array(3 + 4);
    const qv = new DataView(quirkPayload.buffer);
    qv.setUint8(0, 0x00); qv.setUint8(1, 95); qv.setUint8(2, 0x00);
    qv.setUint8(3, 0x0d); qv.setUint8(4, 3); qv.setInt16(5, 120, true);
    const quirkMsg = new Uint8Array(3 + quirkPayload.length);
    new DataView(quirkMsg.buffer).setUint8(0, MSG.DEVICE_NOTIFICATION);
    new DataView(quirkMsg.buffer).setUint16(1, quirkPayload.length, true);
    quirkMsg.set(quirkPayload, 3);
    const decodedQuirk = decodeMessage(quirkMsg);
    expect(decodedQuirk.id).toBe(MSG.DEVICE_NOTIFICATION);
    if (decodedQuirk.id === MSG.DEVICE_NOTIFICATION) {
      expect(decodedQuirk.readings).toEqual([
        { kind: "battery", level: 95 },
        { kind: "distance", port: "D", distance: 120 },
      ]);
    }
  });
});
