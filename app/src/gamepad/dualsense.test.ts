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
});
