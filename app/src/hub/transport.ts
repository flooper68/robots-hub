/**
 * Byte-stream transports for the LEGO SPIKE Prime 3 hub:
 *  - Web Bluetooth (BLE GATT service 0xFD02, RX 0xFD02/0001, TX 0xFD02/0002)
 *  - Web Serial (USB CDC at 115200 baud, VID 0x0694 / PID 0x0009)
 *
 * Both carry the exact same COBS + XOR + 0x02 framed binary messages.
 */

export const SPIKE_BLE_SERVICE = "0000fd02-0000-1000-8000-00805f9b34fb";
export const SPIKE_BLE_RX = "0000fd02-0001-1000-8000-00805f9b34fb";
export const SPIKE_BLE_TX = "0000fd02-0002-1000-8000-00805f9b34fb";

export const SPIKE_USB_VENDOR_ID = 0x0694;
export const SPIKE_USB_PRODUCT_ID = 0x0009;
export const SPIKE_USB_BAUD = 115200;

export type TransportKind = "ble" | "usb";

export interface SpikeTransport {
  readonly kind: TransportKind;
  readonly name: string;
  onData(cb: (chunk: Uint8Array) => void): void;
  onDisconnect(cb: () => void): void;
  write(chunk: Uint8Array): Promise<void>;
  close(): Promise<void>;
}

export function isBluetoothSupported(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.bluetooth?.requestDevice === "function";
}

export function isSerialSupported(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.serial?.requestPort === "function";
}

export async function openBleTransport(): Promise<SpikeTransport> {
  if (!isBluetoothSupported()) {
    throw new Error("Web Bluetooth is not available in this browser. Open Robots Hub in Chrome or Edge over HTTPS or localhost.");
  }
  const device = await navigator.bluetooth!.requestDevice({
    filters: [{ services: [SPIKE_BLE_SERVICE] }],
    optionalServices: [SPIKE_BLE_SERVICE],
  });
  const server = await device.gatt?.connect();
  if (!server) throw new Error("Could not open a Bluetooth GATT connection to the hub.");

  let dataCb: ((chunk: Uint8Array) => void) | null = null;
  let discCb: (() => void) | null = null;
  let closed = false;
  let tx: BluetoothRemoteGATTCharacteristic | null = null;
  let rx: BluetoothRemoteGATTCharacteristic;

  const handleValue = (ev: Event) => {
    const view = (ev.target as BluetoothRemoteGATTCharacteristic | null)?.value;
    if (!view || !dataCb) return;
    dataCb(new Uint8Array(view.buffer, view.byteOffset, view.byteLength).slice());
  };
  const handleDisconnect = () => {
    if (closed) return;
    closed = true;
    discCb?.();
  };

  try {
    const service = await server.getPrimaryService(SPIKE_BLE_SERVICE);
    rx = await service.getCharacteristic(SPIKE_BLE_RX);
    tx = await service.getCharacteristic(SPIKE_BLE_TX);
    tx.addEventListener("characteristicvaluechanged", handleValue);
    device.addEventListener("gattserverdisconnected", handleDisconnect);
    await tx.startNotifications();
  } catch (err) {
    tx?.removeEventListener("characteristicvaluechanged", handleValue);
    device.removeEventListener("gattserverdisconnected", handleDisconnect);
    try { if (server.connected) server.disconnect(); } catch { /* ignore */ }
    throw err;
  }

  // Serialize GATT writes: browsers reject overlapping writeValueWithoutResponse calls.
  let queue: Promise<void> = Promise.resolve();

  return {
    kind: "ble",
    name: device.name || "SPIKE Prime Hub",
    onData: cb => { dataCb = cb; },
    onDisconnect: cb => { discCb = cb; },
    write(chunk: Uint8Array) {
      const next = queue.then(async () => {
        if (closed || !server.connected) throw new Error("Hub disconnected.");
        await rx.writeValueWithoutResponse(chunk);
      });
      queue = next.catch(() => undefined);
      return next;
    },
    async close() {
      if (closed) return;
      closed = true;
      tx.removeEventListener("characteristicvaluechanged", handleValue);
      device.removeEventListener("gattserverdisconnected", handleDisconnect);
      try { await tx.stopNotifications(); } catch { /* already gone */ }
      try { if (server.connected) server.disconnect(); } catch { /* ignore */ }
      discCb?.();
    },
  };
}

export async function openSerialTransport(): Promise<SpikeTransport> {
  if (!isSerialSupported()) {
    throw new Error("Web Serial is not available in this browser. Use Chrome or Edge over HTTPS or localhost.");
  }
  const port = await navigator.serial!.requestPort({
    filters: [{ usbVendorId: SPIKE_USB_VENDOR_ID, usbProductId: SPIKE_USB_PRODUCT_ID }],
  });
  await port.open({ baudRate: SPIKE_USB_BAUD });

  const cbs: { data: ((chunk: Uint8Array) => void) | null; disc: (() => void) | null } = { data: null, disc: null };
  let closed = false;

  const reader = port.readable?.getReader();
  const writer = port.writable?.getWriter();
  let queue: Promise<void> = Promise.resolve();

  const cleanup = async () => {
    try { await reader?.cancel(); } catch { /* ignore */ }
    try { reader?.releaseLock(); } catch { /* ignore */ }
    try { writer?.releaseLock(); } catch { /* ignore */ }
    try { await port.close(); } catch { /* ignore */ }
  };

  if (reader) {
    void (async () => {
      try {
        while (!closed) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value && value.length > 0) cbs.data?.(value);
        }
      } catch {
        // Port closed or unplugged
      } finally {
        if (!closed) {
          closed = true;
          await cleanup();
          cbs.disc?.();
        }
      }
    })();
  }

  return {
    kind: "usb",
    name: "SPIKE Prime Hub (USB)",
    onData: cb => { cbs.data = cb; },
    onDisconnect: cb => { cbs.disc = cb; },
    write(chunk: Uint8Array) {
      const next = queue.then(async () => {
        if (closed || !writer) throw new Error("USB hub disconnected.");
        await writer.write(chunk);
      });
      queue = next.catch(() => undefined);
      return next;
    },
    async close() {
      if (closed) return;
      closed = true;
      await cleanup();
      cbs.disc?.();
    },
  };
}
