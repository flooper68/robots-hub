/**
 * IEEE 802.3 CRC-32 with 4-byte zero alignment, matching the SPIKE Prime 3
 * file-transfer CRC calculation (LEGO/spike-prime-docs/examples/python/crc.py).
 */

const TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) !== 0 ? (0xedb88320 ^ (c >>> 1)) >>> 0 : c >>> 1;
  TABLE[n] = c >>> 0;
}

/** Calculate the 4-byte aligned CRC-32 of `data`, optionally continuing from `seed`. */
export function crc32Aligned(data: Uint8Array, seed = 0, align = 4): number {
  let crc = (seed ^ 0xffffffff) >>> 0;
  for (let i = 0; i < data.length; i++) {
    crc = (crc >>> 8) ^ TABLE[(crc ^ data[i]) & 0xff];
  }
  const rem = align > 0 ? data.length % align : 0;
  if (rem !== 0) {
    for (let i = 0; i < align - rem; i++) {
      crc = (crc >>> 8) ^ TABLE[crc & 0xff];
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}
