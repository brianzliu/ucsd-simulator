/**
 * Undoes the reordering that `build/packAssets.ts` applies before Brotli. Neighbouring numbers in a height grid or a mesh are
 * close together, so their differences, split into low and high bytes, compress far better. No value changes.
 *
 * Layout: 'UCPK', the segment count, then per segment its bytes, element width (0 = stored as it is) and lag, then the data.
 */
export const PACK_HEAD = 8;
export const PACK_SEGMENT = 12;

export function unpack(packed: ArrayBuffer): ArrayBuffer {
  const view = new DataView(packed), bytes = new Uint8Array(packed);
  if (packed.byteLength < PACK_HEAD || String.fromCharCode(...bytes.subarray(0, 4)) !== 'UCPK') throw new Error('Not a packed campus file.');
  const count = view.getUint32(4, true);
  let from = PACK_HEAD + count * PACK_SEGMENT, to = 0;
  const out = new Uint8Array(packed.byteLength - from);
  for (let s = 0; s < count; s++) {
    const at = PACK_HEAD + s * PACK_SEGMENT;
    const size = view.getUint32(at, true), width = view.getUint32(at + 4, true), lag = view.getUint32(at + 8, true);
    const source = bytes.subarray(from, from + size);
    if (width === 0) out.set(source, to);
    else {
      // Straight into the result where the numbers line up with it.
      const n = size / width, [home, start] = to % width ? [new ArrayBuffer(size), 0] : [out.buffer, to];
      const values = width === 2 ? new Uint16Array(home, start, n) : width === 4 ? new Uint32Array(home, start, n) : new Uint8Array(home, start, n);
      for (let i = 0; i < n; i++) {
        let value = source[i];
        for (let k = 1; k < width; k++) value |= source[k * n + i] << (8 * k);
        values[i] = lag > 0 && i >= lag ? value + values[i - lag] : value;
      }
      if (home !== out.buffer) out.set(new Uint8Array(home), to);
    }
    from += size;
    to += size;
  }
  return out.buffer;
}
