import * as THREE from 'three';

/** Smooth hand-shaped bodies: a distance field turned into a mesh with naive surface nets. */

export type Field = (x: number, y: number, z: number) => number;

/** Joins two distances with a fillet of about `k` metres. */
export const melt = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k / 4;
};

/** Distance to a tapering rod from a to b, flattened in z by `flat`. */
export const rod = (ax: number, ay: number, az: number, ra: number, bx: number, by: number, bz: number, rb: number, flat = 1): Field => {
  const dx = bx - ax, dy = by - ay, dz = bz - az, length2 = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az, t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / length2));
    return Math.hypot(px - dx * t, py - dy * t, (pz - dz * t) / flat) - ra - (rb - ra) * t;
  };
};

export const egg = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): Field => {
  const small = Math.min(rx, ry, rz);
  return (x, y, z) => (Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz) - 1) * small;
};

export function blob(field: Field, box: readonly [number, number, number, number, number, number], cell: number,
  paint: (x: number, y: number, z: number, nz: number, out: THREE.Color) => void): THREE.BufferGeometry {
  const [x0, y0, z0, x1, y1, z1] = box, nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1;
  const value = new Float32Array(nx * ny * nz), at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) value[at(i, j, k)] = field(x0 + i * cell, y0 + j * cell, z0 + k * cell);
  const vertex = new Int32Array(nx * ny * nz).fill(-1), position: number[] = [], index: number[] = [];
  for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
    let sx = 0, sy = 0, sz = 0, count = 0;
    for (let axis = 0; axis < 3; axis++) for (let e = 0; e < 4; e++) {
      const u = e & 1, v = e >> 1, a = axis === 0 ? [0, u, v] : axis === 1 ? [u, 0, v] : [u, v, 0];
      const f0 = value[at(i + a[0], j + a[1], k + a[2])], f1 = value[at(i + a[0] + +(axis === 0), j + a[1] + +(axis === 1), k + a[2] + +(axis === 2))];
      if ((f0 < 0) === (f1 < 0)) continue;
      const t = f0 / (f0 - f1);
      sx += a[0] + (axis === 0 ? t : 0); sy += a[1] + (axis === 1 ? t : 0); sz += a[2] + (axis === 2 ? t : 0);
      count++;
    }
    if (!count) continue;
    vertex[at(i, j, k)] = position.length / 3;
    position.push(x0 + (i + sx / count) * cell, y0 + (j + sy / count) * cell, z0 + (k + sz / count) * cell);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) index.push(a, c, b, a, d, c); else index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k + 1 < nz; k++) for (let j = 1; j + 1 < ny; j++) for (let i = 1; i + 1 < nx; i++) {
    const inside = value[at(i, j, k)] < 0;
    if (inside !== value[at(i + 1, j, k)] < 0) quad(vertex[at(i, j - 1, k - 1)], vertex[at(i, j, k - 1)], vertex[at(i, j, k)], vertex[at(i, j - 1, k)], !inside);
    if (inside !== value[at(i, j + 1, k)] < 0) quad(vertex[at(i - 1, j, k - 1)], vertex[at(i - 1, j, k)], vertex[at(i, j, k)], vertex[at(i, j, k - 1)], !inside);
    if (inside !== value[at(i, j, k + 1)] < 0) quad(vertex[at(i - 1, j - 1, k)], vertex[at(i, j - 1, k)], vertex[at(i, j, k)], vertex[at(i - 1, j, k)], !inside);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // Each vertex takes the mean of the paint around it, so that stripes have no jagged edge.
  const normal = geometry.getAttribute('normal'), tint: number[] = [], color = new THREE.Color(), r = cell * 0.45;
  for (let v = 0; v < position.length; v += 3) {
    const mean = [0, 0, 0];
    for (const [dx, dy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
      paint(position[v] + dx, position[v + 1] + dy, position[v + 2], normal.getZ(v / 3), color);
      mean[0] += color.r / 4; mean[1] += color.g / 4; mean[2] += color.b / 4;
    }
    tint.push(...mean);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  return geometry;
}
