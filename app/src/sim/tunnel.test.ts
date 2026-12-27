import { expect, test } from "bun:test";
import { BTN, decodeControllerPacket, encodeControllerPacket } from "../gamepad/dualsense";
import { SimHub } from "./hub";

test("SimHub tunnel delivers incoming packets and stops delivering after stopAll", () => {
  const hub = new SimHub({ motors: ["A", "B"] });
  const received: Uint8Array[] = [];
  const outbound: Uint8Array[] = [];

  hub.onTunnelOut = bytes => outbound.push(bytes);
  hub.setTunnelCallback(bytes => {
    received.push(bytes);
    const s = decodeControllerPacket(bytes);
    if (s) hub.run("A", s.ly * 5);
  });

  const pkt = encodeControllerPacket({ lx: 0, ly: 80, rx: 0, ry: 0, l2: 0, r2: 0, buttons: BTN.CROSS });
  hub.deliverTunnel(pkt);
  expect(received).toEqual([pkt]);

  for (let i = 0; i < 60; i++) hub.tick(1 / 60);
  expect(hub.angles().A).toBeGreaterThan(200);

  hub.emitTunnelOut(Uint8Array.of(1, 2, 3));
  expect(outbound).toEqual([Uint8Array.of(1, 2, 3)]);

  hub.stopAll();
  hub.deliverTunnel(pkt);
  expect(received.length).toBe(1);
});
