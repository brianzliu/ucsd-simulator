/**
 * Packs pictures into ASTC blocks, which every iPhone and nearly every other phone reads straight from memory:
 * 16 bytes for 4 by 4 pixels, a quarter of plain colours. Signs, maps and patterns are painted while the campus is
 * built, so they are packed here and not beforehand.
 *
 * Each block is a line between two colours with 8 steps, or one flat colour. Two colours are what a sign, an edge
 * or a patch of plaster has in so small a square.
 */
import * as THREE from 'three';
import { letGo } from './letGo';

export interface Level { data: Uint8Array; width: number; height: number }

/** Bits of an endpoint channel when there are four of them: 192 levels, a base-3 digit and six bits. */
const nearest192 = new Uint8Array(256), value192 = new Uint8Array(192);
for (let q = 0; q < 192; q++) {
  // The unpacking rule of the format for this range.
  const digit = q >> 6, m = q & 63, a = m & 1 ? 511 : 0, high = m >> 1;
  const t = (digit * 5 + ((high << 4) | (high >> 4))) ^ a;
  value192[q] = (a & 128) | (t >> 2);
}
for (let v = 0; v < 256; v++) {
  let best = 0;
  for (let q = 1; q < 192; q++) if (Math.abs(value192[q] - v) < Math.abs(value192[best] - v)) best = q;
  nearest192[v] = best;
}
/** Eight bits for five base-3 digits, by the digits read as a number with the first one lowest. */
const digitBits = new Int16Array(243).fill(-1);
for (let bits = 0; bits < 256; bits++) {
  let c: number, t0: number, t1: number, t2: number, t3: number, t4: number;
  if (((bits >> 2) & 7) === 7) { c = ((bits >> 5) << 2) | (bits & 3); t3 = t4 = 2; } else {
    c = bits & 31;
    if (((bits >> 5) & 3) === 3) { t4 = 2; t3 = bits >> 7; } else { t4 = bits >> 7; t3 = (bits >> 5) & 3; }
  }
  const spread = (two: number) => ((two >> 1) << 1) | ((two & 1) & ~(two >> 1));
  if ((c & 3) === 3) { t2 = 2; t1 = c >> 4; t0 = spread((c >> 2) & 3); } else if (((c >> 2) & 3) === 3) { t2 = t1 = 2; t0 = c & 3; } else {
    t2 = c >> 4; t1 = (c >> 2) & 3; t0 = spread(c & 3);
  }
  const number = t0 + 3 * (t1 + 3 * (t2 + 3 * (t3 + 3 * t4)));
  if (digitBits[number] < 0) digitBits[number] = bits;
}
/** Three-bit weights, turned round, since they are written from the far end of the block. */
const TURNED = [0, 4, 2, 6, 1, 5, 3, 7];

const block = new Uint8Array(64), lo = new Float64Array(4), hi = new Float64Array(4), a = new Uint8Array(4), b = new Uint8Array(4), words = new Uint32Array(4), at = new Uint8Array(16);

function put(value: number, from: number, count: number): void {
  const word = from >> 5, shift = from & 31;
  words[word] |= value << shift;
  if (shift + count > 32) words[word + 1] |= value >>> (32 - shift);
}

/** Packs `block` into `words`. */
function packBlock(): void {
  words.fill(0);
  let r0 = 255, g0 = 255, b0 = 255, a0 = 255, r1 = 0, g1 = 0, b1 = 0, a1 = 0;
  for (let i = 0; i < 64; i += 4) {
    const r = block[i], g = block[i + 1], u = block[i + 2], w = block[i + 3];
    if (r < r0) r0 = r; if (r > r1) r1 = r;
    if (g < g0) g0 = g; if (g > g1) g1 = g;
    if (u < b0) b0 = u; if (u > b1) b1 = u;
    if (w < a0) a0 = w; if (w > a1) a1 = w;
  }
  if (r0 === r1 && g0 === g1 && b0 === b1 && a0 === a1) {
    words[0] = 0xfffffdfc;
    words[1] = 0xffffffff;
    words[2] = (r0 * 257) | ((g0 * 257) << 16);
    words[3] = (b0 * 257) | ((a0 * 257) << 16);
    return;
  }
  const solid = a0 === 255, channels = solid ? 3 : 4;
  // The box round the colours, along the diagonal that they follow.
  lo[0] = r0; lo[1] = g0; lo[2] = b0; lo[3] = a0; hi[0] = r1; hi[1] = g1; hi[2] = b1; hi[3] = a1;
  let lead = 0;
  for (let c = 1; c < channels; c++) if (hi[c] - lo[c] > hi[lead] - lo[lead]) lead = c;
  const middle = (lo[lead] + hi[lead]) / 2;
  for (let c = 0; c < channels; c++) {
    if (c === lead || lo[c] === hi[c]) continue;
    const centre = (lo[c] + hi[c]) / 2;
    let along = 0;
    for (let i = 0; i < 64; i += 4) along += (block[i + lead] - middle) * (block[i + c] - centre);
    if (along < 0) { const swap = lo[c]; lo[c] = hi[c]; hi[c] = swap; }
  }
  // Where each pixel lies on the line, then the line that suits those places best.
  for (let round = 0; round < 2; round++) {
    let length = 0;
    for (let c = 0; c < channels; c++) length += (hi[c] - lo[c]) ** 2;
    if (length === 0) break;
    let ss = 0, st = 0, tt = 0;
    for (let i = 0; i < 16; i++) {
      let dot = 0;
      for (let c = 0; c < channels; c++) dot += (block[i * 4 + c] - lo[c]) * (hi[c] - lo[c]);
      const step = Math.max(0, Math.min(7, Math.round(dot / length * 7))), t = step / 7;
      at[i] = step;
      ss += (1 - t) * (1 - t); st += (1 - t) * t; tt += t * t;
    }
    const size = ss * tt - st * st;
    if (round === 1 || Math.abs(size) < 1e-6) break;
    for (let c = 0; c < channels; c++) {
      let s = 0, e = 0;
      for (let i = 0; i < 16; i++) { const t = at[i] / 7, v = block[i * 4 + c]; s += (1 - t) * v; e += t * v; }
      lo[c] = Math.max(0, Math.min(255, (s * tt - e * st) / size));
      hi[c] = Math.max(0, Math.min(255, (e * ss - s * st) / size));
    }
  }
  for (let c = 0; c < channels; c++) {
    a[c] = solid ? Math.round(lo[c]) : nearest192[Math.round(lo[c])];
    b[c] = solid ? Math.round(hi[c]) : nearest192[Math.round(hi[c])];
  }
  // A darker second colour would mean something else to the decoder.
  const level = (v: number) => (solid ? v : value192[v]);
  const turn = level(b[0]) + level(b[1]) + level(b[2]) < level(a[0]) + level(a[1]) + level(a[2]);
  const first = turn ? b : a, second = turn ? a : b;
  words[0] = 0x53 | ((solid ? 8 : 12) << 13);
  if (solid) {
    for (let c = 0; c < 3; c++) { put(first[c], 17 + c * 16, 8); put(second[c], 25 + c * 16, 8); }
  } else {
    let from = 17;
    for (let group = 0; group < 8; group += 5) {
      let digits = 0;
      for (let k = Math.min(4, 7 - group); k >= 0; k--) { const i = group + k; digits = digits * 3 + ((i & 1 ? second : first)[i >> 1] >> 6); }
      const bits = digitBits[digits];
      for (let k = 0; k < 5 && group + k < 8; k++) {
        const i = group + k;
        put((i & 1 ? second : first)[i >> 1] & 63, from, 6);
        from += 6;
        // The digits' bits lie between the values in portions of 2, 2, 1, 2 and 1.
        const start = k === 0 ? 0 : k === 1 ? 2 : k === 2 ? 4 : k === 3 ? 5 : 7, count = k === 2 || k === 4 ? 1 : 2;
        put((bits >> start) & ((1 << count) - 1), from, count);
        from += count;
      }
    }
  }
  for (let i = 0; i < 16; i++) put(TURNED[turn ? 7 - at[i] : at[i]], 125 - i * 3, 3);
}

/** Packs one picture of four bytes per pixel. `flip` puts the last row first. */
export function packBlocks(pixels: Uint8Array | Uint8ClampedArray, width: number, height: number, flip = false): Level {
  const across = Math.ceil(width / 4), down = Math.ceil(height / 4), out = new Uint32Array(across * down * 4);
  const whole = new Uint32Array(pixels.buffer, pixels.byteOffset, width * height), square = new Uint32Array(block.buffer);
  for (let y = 0, to = 0; y < down; y++) {
    for (let x = 0; x < across; x++, to += 4) {
      for (let j = 0; j < 4; j++) {
        const row = Math.min(height - 1, y * 4 + j), from = (flip ? height - 1 - row : row) * width;
        for (let i = 0; i < 4; i++) square[j * 4 + i] = whole[from + Math.min(width - 1, x * 4 + i)];
      }
      packBlock();
      out[to] = words[0]; out[to + 1] = words[1]; out[to + 2] = words[2]; out[to + 3] = words[3];
    }
  }
  return { data: new Uint8Array(out.buffer), width, height };
}

/** Light for each of the 256 levels of a screen colour, in 4095 steps, and the way back. */
const light = Uint16Array.from({ length: 256 }, (_, v) => Math.round(4095 * (v <= 10.31475 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)));
const shown = Uint8Array.from({ length: 4096 }, (_, v) => Math.round(255 * (v / 4095 <= 0.0031308 ? v / 4095 * 12.92 : 1.055 * (v / 4095) ** (1 / 2.4) - 0.055)));

/** Half the size, each pixel the mean of four. Screen colours are averaged as light, the way a graphics card does it. */
function halved(from: Uint8Array | Uint8ClampedArray, width: number, height: number, colour: boolean): Uint8Array {
  const w = Math.max(1, width >> 1), h = Math.max(1, height >> 1), out = new Uint8Array(w * h * 4), whole = new Uint32Array(from.buffer, from.byteOffset, width * height), small = new Uint32Array(out.buffer);
  for (let y = 0, o = 0; y < h; y++) {
    const top = y * 2 * width, bottom = Math.min(height - 1, y * 2 + 1) * width;
    for (let x = 0; x < w; x++, o++) {
      const left = x * 2, right = Math.min(width - 1, left + 1), i = top + left, j = top + right, k = bottom + left, l = bottom + right;
      if (whole[i] === whole[j] && whole[i] === whole[k] && whole[i] === whole[l]) { small[o] = whole[i]; continue; }
      for (let c = 0; c < 4; c++) {
        const p = from[i * 4 + c], q = from[j * 4 + c], r = from[k * 4 + c], s = from[l * 4 + c];
        out[o * 4 + c] = colour && c < 3 ? shown[(light[p] + light[q] + light[r] + light[s] + 2) >> 2] : (p + q + r + s + 2) >> 2;
      }
    }
  }
  return out;
}

/** Packs a picture and, if wanted, all its smaller sizes. */
export function packLevels(pixels: Uint8Array | Uint8ClampedArray, width: number, height: number, { flip = false, colour = true, mipmaps = true } = {}): Level[] {
  const levels = [packBlocks(pixels, width, height, flip)];
  while (mipmaps && (width > 1 || height > 1)) {
    const larger = pixels;
    pixels = halved(larger, width, height, colour);
    if (levels.length > 1) letGo(larger);
    width = Math.max(1, width >> 1);
    height = Math.max(1, height >> 1);
    levels.push(packBlocks(pixels, width, height, flip));
  }
  if (levels.length > 1) letGo(pixels);
  return levels;
}

/** Makes an ordinary texture draw packed blocks from now on. It has to be sent to the graphics card once more. */
export function usePacked(texture: THREE.Texture, levels: Level[]): void {
  const packed = texture as THREE.CompressedTexture;
  (packed as { isCompressedTexture: boolean }).isCompressedTexture = true;
  // Three looks at this first and would send the blocks as pixels.
  (texture as unknown as { isDataTexture: boolean }).isDataTexture = false;
  packed.mipmaps = levels as unknown as THREE.CompressedTextureMipmap[];
  packed.format = THREE.RGBA_ASTC_4x4_Format as unknown as THREE.CompressedPixelFormat;
  packed.generateMipmaps = false;
  // Nothing sends them again: the game ends if the graphics card is taken away.
  packed.onUpdate = () => { for (const level of levels) letGo(level.data); packed.onUpdate = null!; };
}
