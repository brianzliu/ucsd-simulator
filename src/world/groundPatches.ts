import { unzlibSync } from 'three/addons/libs/fflate.module.js';
import marshall from './marshallSite.json';

/** Surveyed ground laid over the lidar as a grid of height differences, for places rebuilt since the lidar flight. */
export interface GroundPatch { x0: number; z0: number; step: number; nx: number; nz: number; metres: Float32Array }

const SOURCES = { marshallSite: marshall.ground };
export type GroundPatchName = keyof typeof SOURCES;
const decoded = new Map<GroundPatchName, GroundPatch>();

/** Centimetre differences, stored as row-wise deltas (int16, zlib, base64). */
export function groundPatch(name: GroundPatchName): GroundPatch {
  let patch = decoded.get(name);
  if (!patch) {
    const { data, ...grid } = SOURCES[name];
    const bytes = unzlibSync(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const metres = new Float32Array(grid.nx * grid.nz);
    for (let j = 0, k = 0; j < grid.nz; j++) {
      for (let i = 0, sum = 0; i < grid.nx; i++, k++) metres[k] = (sum += view.getInt16(k * 2, true)) / 100;
    }
    decoded.set(name, patch = { ...grid, metres });
  }
  return patch;
}

export function patchAt(patch: GroundPatch, x: number, z: number): number {
  const u = (x - patch.x0) / patch.step, v = (z - patch.z0) / patch.step;
  const i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i >= patch.nx - 1 || j >= patch.nz - 1) return 0;
  const k = j * patch.nx + i, a = u - i, b = v - j, m = patch.metres;
  return (m[k] * (1 - a) + m[k + 1] * a) * (1 - b) + (m[k + patch.nx] * (1 - a) + m[k + patch.nx + 1] * a) * b;
}
