import * as THREE from 'three';

type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };

const PATCH_METERS = 128;
/** Lattice units per patch edge: the finest cell is one unit (0.5 m in a full patch). */
const UNITS = 256;
const ROOT_CELL = 32;

export interface TerrainGeometryOptions {
  bounds: Bounds;
  /** Whether a square cell is too coarse and must be split in four. */
  splits: (cell: { minX: number; minZ: number; size: number }) => boolean;
  sample: (x: number, z: number) => number;
  /** Moves a grid point onto a sharp edge that the grid would otherwise cut across. */
  place?: (x: number, z: number) => { x: number; y: number; z: number } | null;
  /** May hand back the same object every time. */
  normal: (x: number, z: number) => { x: number; y: number; z: number };
}

/** A list of numbers, added three at a time, that keeps its memory when it is emptied. */
class Room<T extends Float64Array | Float32Array | Uint32Array> {
  values: T;
  length = 0;
  constructor(private readonly Kind: new (length: number) => T) { this.values = new Kind(3 << 12); }
  push(a: number, b: number, c: number): void {
    if (this.length + 3 > this.values.length) {
      const wider = new this.Kind(this.values.length * 2);
      wider.set(this.values);
      this.values = wider;
    }
    this.values[this.length++] = a;
    this.values[this.length++] = b;
    this.values[this.length++] = c;
  }
  used(): T { return this.values.subarray(0, this.length) as T; }
}

/**
 * Builds one continuous quadtree surface, one geometry per 128 m patch. Every leaf corner is recorded on a
 * shared lattice, and a leaf whose edge passes other leaves' corners is drawn as a fan through them, so
 * neighbouring cells of any size meet without cracks.
 */
export function buildTerrainGeometries({ bounds, splits, sample, place, normal }: TerrainGeometryOptions) {
  const nx = Math.ceil((bounds.maxX - bounds.minX) / PATCH_METERS);
  const nz = Math.ceil((bounds.maxZ - bounds.minZ) / PATCH_METERS);
  const width = nx * UNITS + 1;
  const corners = new Uint8Array(width * (nz * UNITS + 1));
  // Lattice line to metres; the last patch in each direction may be narrower than the rest.
  const scale = (min: number, max: number, u: number) => {
    const patch = Math.min(Math.floor(u / UNITS), Math.ceil((max - min) / PATCH_METERS) - 1);
    const start = min + patch * PATCH_METERS;
    return start + (Math.min(max, start + PATCH_METERS) - start) * (u - patch * UNITS) / UNITS;
  };
  const xFor = (u: number) => scale(bounds.minX, bounds.maxX, u);
  const zFor = (v: number) => scale(bounds.minZ, bounds.maxZ, v);

  const leaves: number[][] = [];
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const list: number[] = [];
      const visit = (u: number, v: number, size: number) => {
        const minX = xFor(u), minZ = zFor(v);
        if (size > 1 && splits({ minX, minZ, size: Math.max(xFor(u + size) - minX, zFor(v + size) - minZ) })) {
          const half = size / 2;
          visit(u, v, half); visit(u + half, v, half); visit(u, v + half, half); visit(u + half, v + half, half);
          return;
        }
        list.push(u, v, size);
        corners[v * width + u] = corners[v * width + u + size] = 1;
        corners[(v + size) * width + u] = corners[(v + size) * width + u + size] = 1;
      };
      for (let v = 0; v < UNITS; v += ROOT_CELL) {
        for (let u = 0; u < UNITS; u += ROOT_CELL) visit(i * UNITS + u, j * UNITS + v, ROOT_CELL);
      }
      leaves.push(list);
    }
  }

  // The arrays below serve one patch after another: lists of plain numbers piled up by the hundred megabytes.
  const side = 2 * UNITS + 1, seen = new Int32Array(side * side), up = { x: 0, y: 1, z: 0 };
  const positions = new Room(Float64Array), normals = new Room(Float32Array), indices = new Room(Uint32Array), keys = new Room(Uint32Array);
  return leaves.map((list, patch) => {
    const u0 = patch % nx * UNITS, v0 = Math.floor(patch / nx) * UNITS;
    const add = (u: number, v: number) => {
      const key = (v - v0) * 2 * side + (u - u0) * 2;
      if (seen[key]) return seen[key] - 1;
      const gx = xFor(u), gz = zFor(v), moved = place?.(gx, gz);
      const x = moved?.x ?? gx, z = moved?.z ?? gz, y = moved?.y ?? sample(x, z);
      const direction = moved ? up : normal(x, z);
      const index = positions.length / 3;
      seen[key] = index + 1;
      keys.push(key, 0, 0);
      positions.push(x, y, z);
      normals.push(direction.x, direction.y, direction.z);
      return index;
    };
    const height = (index: number) => positions.values[index * 3 + 1];
    /** Lattice points other cells placed strictly between two corners, in order. */
    const between = (u0: number, v0: number, u1: number, v1: number, out: number[]) => {
      if (Math.abs(u1 - u0) + Math.abs(v1 - v0) < 2) return;
      const u = (u0 + u1) / 2, v = (v0 + v1) / 2;
      if (!corners[v * width + u]) return;
      between(u0, v0, u, v, out);
      out.push(add(u, v));
      between(u, v, u1, v1, out);
    };
    for (let k = 0; k < list.length; k += 3) {
      const u = list[k], v = list[k + 1], size = list[k + 2];
      const a = add(u, v), b = add(u, v + size), c = add(u + size, v + size), d = add(u + size, v);
      const rim = [a];
      between(u, v, u, v + size, rim); rim.push(b);
      between(u, v + size, u + size, v + size, rim); rim.push(c);
      between(u + size, v + size, u + size, v, rim); rim.push(d);
      between(u + size, v, u, v, rim); rim.push(a);
      if (rim.length === 5) {
        // Pick the gentler diagonal of the sampled heights to avoid a checkerboard on ridges.
        if (Math.abs(height(a) - height(c)) < Math.abs(height(b) - height(d))) { indices.push(a, b, c); indices.push(a, c, d); }
        else { indices.push(a, b, d); indices.push(b, c, d); }
        continue;
      }
      const centre = add(u + size / 2, v + size / 2);
      for (let i = 0; i < rim.length - 1; i++) indices.push(centre, rim[i], rim[i + 1]);
    }
    const geometry = new THREE.BufferGeometry();
    const count = positions.length / 3, places = positions.used(), order = indices.used();
    geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(places), 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals.used().slice(), 3));
    geometry.setIndex(new THREE.BufferAttribute(count > 65535 ? order.slice() : Uint16Array.from(order), 1));
    geometry.computeBoundingSphere();
    for (let k = 0; k < keys.length; k += 3) seen[keys.values[k]] = 0;
    positions.length = normals.length = indices.length = keys.length = 0;
    return geometry;
  });
}
