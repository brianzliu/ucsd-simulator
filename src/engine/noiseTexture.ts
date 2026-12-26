import * as THREE from 'three';

/** Square wrapping noise shared by the clouds and the surf. */
const SIZE = 256;
let shared: THREE.DataTexture | null = null;

function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2147483647 - 7);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Gradient noise that wraps every `period` cells, about -0.7 to 0.7. */
function gradient(x: number, y: number, period: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const corner = (a: number, b: number): number => {
    const angle = hash((i + a) % period, (j + b) % period, seed) * Math.PI * 2;
    return Math.cos(angle) * (u - a) + Math.sin(angle) * (v - b);
  };
  const s = u * u * u * (u * (u * 6 - 15) + 10), t = v * v * v * (v * (v * 6 - 15) + 10);
  const top = corner(0, 0) * (1 - s) + corner(1, 0) * s, bottom = corner(0, 1) * (1 - s) + corner(1, 1) * s;
  return top * (1 - t) + bottom * t;
}

/** Distances to the nearest and second nearest of one random point per cell. */
function cells(x: number, y: number, period: number, seed: number): [number, number] {
  const i = Math.floor(x), j = Math.floor(y);
  let first = 9, second = 9;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const p = (i + a + period) % period, q = (j + b + period) % period;
    const d = Math.hypot(i + a + hash(p, q, seed) - x, j + b + hash(p, q, seed + 1) - y);
    if (d < first) { second = first; first = d; } else if (d < second) second = d;
  }
  return [first, second];
}

/** R: soft billows. G: thin ridges. B: puffs. A: walls between bubbles, bright along the walls. */
export function noiseTexture(): THREE.DataTexture {
  if (shared) return shared;
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const u = x / SIZE, v = y / SIZE;
    let billow = 0, ridge = 0, gain = 0.5;
    for (let o = 0, f = 4; o < 5; o++, f *= 2, gain *= 0.52) {
      const n = gradient(u * f, v * f, f, o);
      billow += n * gain;
      ridge += (1 - Math.min(1, Math.abs(gradient(u * f, v * f, f, o + 9)) * 3)) * gain;
    }
    const [a] = cells(u * 14, v * 14, 14, 3), [b] = cells(u * 31, v * 31, 31, 5);
    const wx = u + billow * 0.03, wy = v + gradient(u * 8, v * 8, 8, 21) * 0.02;
    const [c, d] = cells(wx * 18 + 18, wy * 18 + 18, 18, 11), [e, g] = cells(wx * 40 + 40, wy * 40 + 40, 40, 13);
    const wall = Math.max(1 - (d - c) * 2.6, (1 - (g - e) * 2.4) * 0.72);
    data.set([billow * 1.5 + 0.5, ridge, 1 - (a * 0.72 + b * 0.36), wall].map((n) => Math.max(0, Math.min(255, n * 255))), (y * SIZE + x) * 4);
  }
  shared = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  shared.name = 'sky_and_surf_noise';
  shared.wrapS = shared.wrapT = THREE.RepeatWrapping;
  shared.magFilter = THREE.LinearFilter;
  shared.minFilter = THREE.LinearMipmapLinearFilter;
  shared.generateMipmaps = true;
  shared.anisotropy = 4;
  shared.needsUpdate = true;
  return shared;
}
