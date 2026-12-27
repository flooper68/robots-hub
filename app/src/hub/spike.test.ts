import { describe, expect, test } from "bun:test";
import { FrameDecoder, packFrame } from "./cobs";
import { crc32Aligned } from "./crc";
import { decodeMessage, MSG } from "./messages";
import { SpikeHubClient } from "./spike";
import type { SpikeTransport } from "./transport";

/** In-memory fake SPIKE Prime 3 hub implementing the official BLE protocol. */
function createMockHub() {
  let onDataCb: ((chunk: Uint8Array) => void) | null = null;
  let onDiscCb: (() => void) | null = null;
  const rxDecoder = new FrameDecoder();
  let uploadBuf: Uint8Array[] = [];
  let expectedCrc = 0;
  let runningCrc = 0;

  const state = {
    slot: -1,
    fileName: "",
    uploadedCode: "",
    running: false,
    tunnelReceived: [] as Uint8Array[],
  };

  function reply(payload: Uint8Array) {
    const frame = packFrame(payload);
    // Deliberately split replies into small BLE fragments (11 bytes) to test streaming deframing
    queueMicrotask(() => {
      for (let i = 0; i < frame.length; i += 11) {
        onDataCb?.(frame.subarray(i, Math.min(frame.length, i + 11)));
      }
    });
  }

  const transport: SpikeTransport = {
    kind: "ble",
    name: "Test SPIKE Hub",
    onData: cb => { onDataCb = cb; },
    onDisconnect: cb => { onDiscCb = cb; },
    async write(chunk) {
      for (const raw of rxDecoder.push(chunk)) {
        const id = raw[0];
        const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
        if (id === MSG.INFO_REQUEST) {
          const res = new Uint8Array(17);
          const v = new DataView(res.buffer);
          v.setUint8(0, MSG.INFO_RESPONSE);
          v.setUint8(1, 1); v.setUint8(2, 0); v.setUint16(3, 14, true);
          v.setUint8(5, 1); v.setUint8(6, 6); v.setUint16(7, 62, true);
          v.setUint16(9, 40, true); // small maxPacketSize to force multi-packet writes
          v.setUint16(11, 5000, true);
          v.setUint16(13, 64, true); // small maxChunkSize to force multi-chunk file uploads
          v.setUint16(15, 0, true);
          reply(res);
        } else if (id === MSG.GET_HUB_NAME_REQUEST) {
          reply(Uint8Array.from([MSG.GET_HUB_NAME_RESPONSE, ...new TextEncoder().encode("Lab Hub\0")]));
        } else if (id === MSG.DEVICE_NOTIFICATION_REQUEST) {
          reply(Uint8Array.of(MSG.DEVICE_NOTIFICATION_RESPONSE, 0x00));
        } else if (id === MSG.CLEAR_SLOT_REQUEST) {
          // Simulate NACK on empty slot (spec allows proceeding)
          reply(Uint8Array.of(MSG.CLEAR_SLOT_RESPONSE, 0x01));
        } else if (id === MSG.START_FILE_UPLOAD_REQUEST) {
          const nul = raw.indexOf(0, 1);
          state.fileName = new TextDecoder().decode(raw.subarray(1, nul));
          state.slot = raw[nul + 1];
          expectedCrc = view.getUint32(nul + 2, true);
          uploadBuf = [];
          runningCrc = 0;
          reply(Uint8Array.of(MSG.START_FILE_UPLOAD_RESPONSE, 0x00));
        } else if (id === MSG.TRANSFER_CHUNK_REQUEST) {
          const sentCrc = view.getUint32(1, true);
          const size = view.getUint16(5, true);
          const payload = raw.slice(7, 7 + size);
          runningCrc = crc32Aligned(payload, runningCrc);
          uploadBuf.push(payload);
          reply(Uint8Array.of(MSG.TRANSFER_CHUNK_RESPONSE, sentCrc === runningCrc ? 0x00 : 0x01));
        } else if (id === MSG.PROGRAM_FLOW_REQUEST) {
          const stop = raw[1] !== 0;
          state.running = !stop;
          if (!stop) {
            const total = uploadBuf.reduce((s, b) => s + b.length, 0);
            const joined = new Uint8Array(total);
            let o = 0;
            for (const b of uploadBuf) { joined.set(b, o); o += b.length; }
            expect(crc32Aligned(joined)).toBe(expectedCrc);
            state.uploadedCode = new TextDecoder().decode(joined);
          }
          reply(Uint8Array.of(MSG.PROGRAM_FLOW_RESPONSE, 0x00));
        } else if (id === MSG.TUNNEL_MESSAGE) {
          const msg = decodeMessage(raw);
          if (msg.id === MSG.TUNNEL_MESSAGE) state.tunnelReceived.push(msg.payload);
        }
      }
    },
    async close() { onDiscCb?.(); },
  };

  return {
    transport,
    state,
    emitConsole(text: string) {
      reply(Uint8Array.from([MSG.CONSOLE_NOTIFICATION, ...new TextEncoder().encode(text + "\0")]));
    },
    emitStopped() {
      state.running = false;
      reply(Uint8Array.of(MSG.PROGRAM_FLOW_NOTIFICATION, 0x01));
    },
  };
}

describe("SpikeHubClient end-to-end flow", () => {
  test("connects, uploads multi-chunk Python code, starts program, and gates TunnelMessage safely", async () => {
    const hub = createMockHub();
    const client = new SpikeHubClient();

    await client.connect("ble", hub.transport);
    expect(client.getSnapshot().state).toBe("connected");
    expect(client.getSnapshot().name).toBe("Lab Hub");
    expect(client.getSnapshot().firmware).toBe("1.6.62");

    // Safety invariant: MUST refuse TunnelMessage when no program is running
    expect(client.sendTunnel(Uint8Array.of(0x47, 1, 0, 0, 0, 0, 0, 0, 0, 0))).toBe(false);
    expect(hub.state.tunnelReceived.length).toBe(0);

    const sampleCode = [
      "import hub, runloop",
      "from hub import light_matrix",
      "# padded comment to exceed 64-byte mock chunk size and verify multi-chunk CRC",
      "async def main():",
      "    await light_matrix.write('OK')",
      "runloop.run(main())",
    ].join("\n");

    const consoleLines: string[] = [];
    client.onConsole(line => consoleLines.push(line));

    await client.deployAndRun(sampleCode, 3);
    expect(hub.state.fileName).toBe("program.py");
    expect(hub.state.slot).toBe(3);
    expect(hub.state.uploadedCode).toBe(sampleCode);
    expect(hub.state.running).toBe(true);
    expect(client.getSnapshot().state).toBe("running");
    expect(client.getSnapshot().uploadProgress).toBe(1);

    // Now TunnelMessage is allowed
    const packet = Uint8Array.of(0x47, 1, 25, 80, 0, 0, 0, 100, 1, 0);
    expect(client.sendTunnel(packet)).toBe(true);
    await new Promise(r => setTimeout(r, 20));
    expect(hub.state.tunnelReceived).toEqual([packet]);

    // Console notification streams through
    hub.emitConsole("drive ok");
    await new Promise(r => setTimeout(r, 20));
    expect(consoleLines).toEqual(["drive ok"]);

    // Program stop notification re-locks tunnel sending
    hub.emitStopped();
    await new Promise(r => setTimeout(r, 20));
    expect(client.getSnapshot().programRunning).toBe(false);
    expect(client.sendTunnel(packet)).toBe(false);

    await client.disconnect();
    expect(client.getSnapshot().state).toBe("disconnected");
  });

  test("does not leave tunnel enabled when a deployed program exits immediately or during stopProgram", async () => {
    // Fast-exiting hub: returns ProgramFlowResponse + ProgramFlowNotification(stopped=1) in one chunk
    let onDataCb: ((chunk: Uint8Array) => void) | null = null;
    const rxDecoder = new FrameDecoder();
    const fastTransport: SpikeTransport = {
      kind: "ble",
      name: "Fast Exit Hub",
      onData: cb => { onDataCb = cb; },
      onDisconnect: () => undefined,
      async write(chunk) {
        for (const raw of rxDecoder.push(chunk)) {
          const id = raw[0];
          if (id === MSG.INFO_REQUEST) {
            const res = new Uint8Array(17);
            const v = new DataView(res.buffer);
            v.setUint8(0, MSG.INFO_RESPONSE);
            v.setUint16(9, 180, true); v.setUint16(11, 5000, true); v.setUint16(13, 512, true);
            queueMicrotask(() => onDataCb?.(packFrame(res)));
          } else if (id === MSG.GET_HUB_NAME_REQUEST) {
            queueMicrotask(() => onDataCb?.(packFrame(Uint8Array.of(MSG.GET_HUB_NAME_RESPONSE, 0))));
          } else if (id === MSG.DEVICE_NOTIFICATION_REQUEST) {
            queueMicrotask(() => onDataCb?.(packFrame(Uint8Array.of(MSG.DEVICE_NOTIFICATION_RESPONSE, 0))));
          } else if (id === MSG.CLEAR_SLOT_REQUEST) {
            queueMicrotask(() => onDataCb?.(packFrame(Uint8Array.of(MSG.CLEAR_SLOT_RESPONSE, 0))));
          } else if (id === MSG.START_FILE_UPLOAD_REQUEST) {
            queueMicrotask(() => onDataCb?.(packFrame(Uint8Array.of(MSG.START_FILE_UPLOAD_RESPONSE, 0))));
          } else if (id === MSG.TRANSFER_CHUNK_REQUEST) {
            queueMicrotask(() => onDataCb?.(packFrame(Uint8Array.of(MSG.TRANSFER_CHUNK_RESPONSE, 0))));
          } else if (id === MSG.PROGRAM_FLOW_REQUEST) {
            const ack = packFrame(Uint8Array.of(MSG.PROGRAM_FLOW_RESPONSE, 0));
            const stopped = packFrame(Uint8Array.of(MSG.PROGRAM_FLOW_NOTIFICATION, 1));
            const combined = Uint8Array.of(...ack, ...stopped);
            queueMicrotask(() => onDataCb?.(combined));
          }
        }
      },
      async close() { /* noop */ },
    };

    const client = new SpikeHubClient();
    await client.connect("ble", fastTransport);
    await client.deployAndRun("print('done')", 0);
    expect(client.getSnapshot().programRunning).toBe(false);
    expect(client.getSnapshot().state).toBe("connected");
    expect(client.sendTunnel(Uint8Array.of(0x47, 1, 0, 0, 0, 0, 0, 0, 0, 0))).toBe(false);

    // Also verify stopProgram locks out sendTunnel synchronously before ACK returns
    const normalHub = createMockHub();
    const client2 = new SpikeHubClient();
    await client2.connect("ble", normalHub.transport);
    await client2.deployAndRun("print('run')", 0);
    expect(client2.getSnapshot().programRunning).toBe(true);
    const stopPromise = client2.stopProgram(0);
    expect(client2.sendTunnel(Uint8Array.of(0x47, 1, 10, 10, 0, 0, 0, 0, 0, 0))).toBe(false);
    await stopPromise;
    expect(client2.getSnapshot().programRunning).toBe(false);

    // Restarting via startProgram runs the existing slot without re-uploading
    await client2.startProgram(0);
    expect(client2.getSnapshot().programRunning).toBe(true);
    expect(client2.getSnapshot().state).toBe("running");
    await client2.disconnect();
  });
});
