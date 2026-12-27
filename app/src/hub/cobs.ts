/**
 * Consistent Overhead Byte Stuffing (COBS), XOR escaping and framing for the
 * LEGO Education SPIKE Prime 3 BLE and USB serial protocol.
 *
 * Matches LEGO's published specification (LEGO/spike-prime-docs):
 *  - Escapes 0x00, 0x01 and 0x02 using block code words (max block size 84).
 *  - XORs every encoded byte with 0x03 so control bytes never appear on the wire.
 *  - Terminates every frame with 0x02; 0x01 starts a high-priority frame.
 */

export const HIGH_PRIORITY = 0x01;
export const DELIMITER = 0x02;
export const NO_DELIMITER = 0xff;
export const COBS_CODE_OFFSET = DELIMITER;
export const MAX_BLOCK_SIZE = 84;
export const XOR = 0x03;

/** COBS-encode payload so that bytes 0x00, 0x01 and 0x02 never appear in the output. */
export function cobsEncode(data: Uint8Array): Uint8Array {
  const out: number[] = [];
  let codeIndex = 0;
  let block = 0;

  const beginBlock = () => {
    codeIndex = out.length;
    out.push(NO_DELIMITER);
    block = 1;
  };

  beginBlock();
  for (let i = 0; i < data.length; i++) {
    const byte = data[i];
    if (byte > DELIMITER) {
      out.push(byte);
      block += 1;
    }
    if (byte <= DELIMITER || block > MAX_BLOCK_SIZE) {
      if (byte <= DELIMITER) {
        out[codeIndex] = byte * MAX_BLOCK_SIZE + (block + COBS_CODE_OFFSET);
      }
      beginBlock();
    }
  }
  out[codeIndex] = block + COBS_CODE_OFFSET;
  return Uint8Array.from(out);
}

/** Reverse SPIKE Prime COBS encoding. */
export function cobsDecode(data: Uint8Array): Uint8Array {
  if (data.length === 0) return new Uint8Array(0);
  const out: number[] = [];

  const unescape = (code: number): [number | null, number] => {
    if (code === NO_DELIMITER) return [null, MAX_BLOCK_SIZE + 1];
    if (code <= DELIMITER) throw new Error(`Invalid COBS code word: 0x${code.toString(16)}`);
    const adjusted = code - COBS_CODE_OFFSET;
    let value = Math.floor(adjusted / MAX_BLOCK_SIZE);
    let block = adjusted % MAX_BLOCK_SIZE;
    if (block === 0) {
      block = MAX_BLOCK_SIZE;
      value -= 1;
    }
    return [value, block];
  };

  let [value, block] = unescape(data[0]);
  for (let i = 1; i < data.length; i++) {
    const byte = data[i];
    block -= 1;
    if (block > 0) {
      out.push(byte);
      continue;
    }
    if (value !== null) out.push(value);
    [value, block] = unescape(byte);
  }
  return Uint8Array.from(out);
}

/** Encode, XOR-escape and append the 0x02 frame delimiter. */
export function packFrame(payload: Uint8Array): Uint8Array {
  const encoded = cobsEncode(payload);
  const frame = new Uint8Array(encoded.length + 1);
  for (let i = 0; i < encoded.length; i++) frame[i] = encoded[i] ^ XOR;
  frame[encoded.length] = DELIMITER;
  return frame;
}

/** Strip framing delimiters (optional leading 0x01, trailing 0x02), un-XOR and COBS-decode. */
export function unpackFrame(frame: Uint8Array): Uint8Array {
  if (frame.length === 0) return new Uint8Array(0);
  let start = 0;
  let end = frame.length;
  if (frame[start] === HIGH_PRIORITY) start += 1;
  if (end > start && frame[end - 1] === DELIMITER) end -= 1;
  const unframed = new Uint8Array(end - start);
  for (let i = start; i < end; i++) unframed[i - start] = frame[i] ^ XOR;
  return cobsDecode(unframed);
}

/**
 * Streaming deframer handling fragmented BLE notifications, concatenated frames,
 * and interleaved high-priority (0x01) / low-priority (0x02) frames per the spec.
 */
export class FrameDecoder {
  private high: number[] = [];
  private low: number[] = [];
  private mode: "none" | "high" | "low" = "none";
  private readonly maxBytes: number;

  constructor(maxBytes = 16384) {
    this.maxBytes = maxBytes;
  }

  /** Feed an arbitrary chunk of bytes and receive any complete decoded payloads. */
  push(chunk: Uint8Array): Uint8Array[] {
    const frames: Uint8Array[] = [];
    for (let i = 0; i < chunk.length; i++) {
      const b = chunk[i];
      if (b === HIGH_PRIORITY) {
        if (this.mode === "high") {
          // Illegal state per spec: sync error, clear queues and start high-priority.
          this.high.length = 0;
          this.low.length = 0;
        }
        this.mode = "high";
        continue;
      }
      if (b === DELIMITER) {
        if (this.mode === "high") {
          if (this.high.length > 0) frames.push(this.decodeQueue(this.high));
          this.high.length = 0;
          this.mode = "low";
        } else if (this.mode === "low") {
          if (this.low.length > 0) frames.push(this.decodeQueue(this.low));
          this.low.length = 0;
        } else {
          // Delimiter while idle starts low-priority buffering (or completes an unprefixed frame).
          if (this.low.length > 0) {
            frames.push(this.decodeQueue(this.low));
            this.low.length = 0;
          }
          this.mode = "low";
        }
        continue;
      }
      if (this.mode === "none") this.mode = "low";
      const target = this.mode === "high" ? this.high : this.low;
      if (target.length >= this.maxBytes) {
        target.length = 0;
        this.mode = "none";
        continue;
      }
      target.push(b);
    }
    return frames;
  }

  reset() {
    this.high.length = 0;
    this.low.length = 0;
    this.mode = "none";
  }

  private decodeQueue(queue: number[]): Uint8Array {
    const unxored = new Uint8Array(queue.length);
    for (let i = 0; i < queue.length; i++) unxored[i] = queue[i] ^ XOR;
    return cobsDecode(unxored);
  }
}
