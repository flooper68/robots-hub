import { describe, expect, test } from "bun:test";
import {
  BTN,
  decodeControllerPacket,
  encodeControllerPacket,
  GamepadRelay,
  isDualSenseId,
  NEUTRAL_STATE,
  normalizeAxis,
  normalizeTrigger,
  PACKET_MAGIC,
  PACKET_SIZE,
  PACKET_VERSION,
  parseDualSenseHidReport,
  readGamepadState,
} from "./dualsense";

describe("PS5 DualSense normalization and 10-byte relay packet", () => {
  test("applies deadzone and axis inversion cleanly", () => {
    expect(normalizeAxis(0.05, 0.08)).toBe(0);
    expect(normalizeAxis(-0.08, 0.08)).toBe(0);
    expect(normalizeAxis(1, 0.08)).toBe(100);
    expect(normalizeAxis(-1, 0.08, true)).toBe(100); // stick up (-1) -> +100
    expect(normalizeAxis(1, 0.08, true)).toBe(-100); // stick down (+1) -> -100
    expect(normalizeTrigger(0.5)).toBe(50);
    expect(normalizeTrigger(1.4)).toBe(100);
    expect(normalizeTrigger(-0.2)).toBe(0);
  });

  test("recognizes DualSense controller IDs", () => {
    expect(isDualSenseId("DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)")).toBe(true);
    expect(isDualSenseId("Wireless Controller (Vendor: 054c Product: 0df2)")).toBe(true);
    expect(isDualSenseId("Generic USB Joystick")).toBe(false);
  });

  test("round-trips 10-byte <BBbbbbBBH binary packets", () => {
    const state = {
      lx: -75,
      ly: 100,
      rx: 42,
      ry: -100,
      l2: 33,
      r2: 99,
      buttons: BTN.CROSS | BTN.R1 | BTN.UP | BTN.RIGHT,
    };
    const packet = encodeControllerPacket(state);
    expect(packet.length).toBe(PACKET_SIZE);
    expect(packet[0]).toBe(PACKET_MAGIC);
    expect(packet[1]).toBe(PACKET_VERSION);
    expect(decodeControllerPacket(packet)).toEqual(state);
    expect(decodeControllerPacket(Uint8Array.of(0x00, 1, 0, 0, 0, 0, 0, 0, 0, 0))).toBeNull();
  });

  test("reads a mock DualSense Gamepad and rate-limits relay packets", () => {
    const mockPad = {
      id: "DualSense Wireless Controller (Vendor: 054c Product: 0ce6)",
      connected: true,
      axes: [0.5, -1.0, -0.5, 0.0],
      buttons: Array.from({ length: 18 }, (_, i) => ({
        pressed: i === 0 || i === 5,
        touched: false,
        value: i === 7 ? 0.8 : (i === 0 || i === 5 ? 1 : 0),
      })),
    } as unknown as Gamepad;

    const s = readGamepadState(mockPad, 0.08);
    expect(s.ly).toBe(100);
    expect(s.r2).toBe(80);
    expect(s.buttons & BTN.CROSS).toBeTruthy();
    expect(s.buttons & BTN.R1).toBeTruthy();
    expect(s.buttons & BTN.R2).toBeTruthy(); // value 0.8 > 0.5

    const relay = new GamepadRelay();
    const sent: Uint8Array[] = [];
    const detach = relay.attachSimSink(pkt => sent.push(pkt));
    // Initial neutral frame delivered on attach
    expect(sent.length).toBe(1);
    expect(decodeControllerPacket(sent[0])).toEqual(NEUTRAL_STATE);

    // Step at t=100ms sends updated state
    relay.step(100, mockPad);
    expect(sent.length).toBe(2);
    expect(decodeControllerPacket(sent[1])?.ly).toBe(100);

    // Step 20ms later is rate-limited (< 50ms)
    const movedPad = { ...mockPad, axes: [1.0, -1.0, 0, 0] } as unknown as Gamepad;
    relay.step(120, movedPad);
    expect(sent.length).toBe(2);

    // Step 60ms later (> 50ms) delivers new state
    relay.step(160, movedPad);
    expect(sent.length).toBe(3);
    expect(decodeControllerPacket(sent[2])?.lx).toBe(100);

    // Step 260ms later with unchanged state sends heartbeat
    relay.step(420, movedPad);
    expect(sent.length).toBe(4);

    detach();
  });

  test("parses DualSense WebHID input reports across USB 0x01, BT compact 0x01, and BT extended 0x31", () => {
    // 1. USB 0x01 (63 bytes): stick up-right (255, 0), R2=255, D-pad NE (1), Cross (0x20), R1 (0x02)
    const usb = new Uint8Array(63);
    usb[0] = 255; usb[1] = 0; usb[2] = 128; usb[3] = 128;
    usb[4] = 0; usb[5] = 255;
    usb[7] = 1 | 0x20; // NE + Cross
    usb[8] = 0x02 | 0x08; // R1 + R2 digital
    const uState = parseDualSenseHidReport(0x01, new DataView(usb.buffer), 0.08)!;
    expect(uState.lx).toBe(100);
    expect(uState.ly).toBe(100);
    expect(uState.rx).toBe(0);
    expect(uState.r2).toBe(100);
    expect(uState.buttons & BTN.UP).toBeTruthy();
    expect(uState.buttons & BTN.RIGHT).toBeTruthy();
    expect(uState.buttons & BTN.CROSS).toBeTruthy();
    expect(uState.buttons & BTN.R1).toBeTruthy();
    expect(uState.buttons & BTN.R2).toBeTruthy();

    // 2. Bluetooth compact 0x01 (9 bytes): stick left-down (0, 255), D-pad neutral (8), Square (0x10), L1 (0x01), L2=255
    const bt01 = new Uint8Array(9);
    bt01[0] = 0; bt01[1] = 255; bt01[2] = 128; bt01[3] = 128;
    bt01[4] = 8 | 0x10;
    bt01[5] = 0x01;
    bt01[7] = 255; bt01[8] = 0;
    const b1State = parseDualSenseHidReport(0x01, new DataView(bt01.buffer), 0.08)!;
    expect(b1State.lx).toBe(-100);
    expect(b1State.ly).toBe(-100);
    expect(b1State.l2).toBe(100);
    expect(b1State.buttons & BTN.SQUARE).toBeTruthy();
    expect(b1State.buttons & BTN.L1).toBeTruthy();
    expect(b1State.buttons & BTN.L2).toBeTruthy();
    expect(b1State.buttons & (BTN.UP | BTN.DOWN | BTN.LEFT | BTN.RIGHT)).toBe(0);

    // 3. Bluetooth extended 0x31 (77 bytes): offset by +1 byte
    const bt31 = new Uint8Array(77);
    bt31[1] = 128; bt31[2] = 128; bt31[3] = 255; bt31[4] = 0;
    bt31[5] = 128; bt31[6] = 255;
    bt31[8] = 6 | 0x80; // West (Left) + Triangle
    bt31[9] = 0x20; // Options
    const b31State = parseDualSenseHidReport(0x31, new DataView(bt31.buffer), 0.08)!;
    expect(b31State.rx).toBe(100);
    expect(b31State.ry).toBe(100);
    expect(b31State.l2).toBe(50);
    expect(b31State.r2).toBe(100);
    expect(b31State.buttons & BTN.LEFT).toBeTruthy();
    expect(b31State.buttons & BTN.TRIANGLE).toBeTruthy();
    expect(b31State.buttons & BTN.OPTIONS).toBeTruthy();

    // Unknown report ID returns null
    expect(parseDualSenseHidReport(0x99, new DataView(bt31.buffer), 0.08)).toBeNull();
  });
});
