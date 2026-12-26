import * as THREE from 'three';
import { proceduralSurfaceMaterial } from '../../../engine/proceduralSurface';
import { sampleElevation } from '../../terrain';
import { FacadeBatch, type DistrictMaterials } from '../facadeKit';
import type { DistrictLandscape } from '../index';
import { MuirSite, type Range } from './kit';

type Point = readonly [x: number, z: number];

/** Keeps the part of a convex polygon on one side of an axis-aligned line. */
function clip(points: Point[], axis: 0 | 1, limit: number, keepAbove: boolean): Point[] {
  const inside = (p: Point) => keepAbove ? p[axis] >= limit : p[axis] <= limit;
  return points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length];
    const cut: Point[] = inside(a) ? [a] : [];
    if (inside(a) !== inside(b)) {
      const t = (limit - a[axis]) / (b[axis] - a[axis]);
      cut.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return cut;
  });
}

/** Thin paving laid on the ground inside a convex outline, one cell at a time. */
class Paving {
  private readonly positions: number[] = [];

  add(outline: readonly Point[], cell = 1, lift = 0.05, keep: (column: number, row: number) => boolean = () => true) {
    const xs = outline.map(([x]) => x), zs = outline.map(([, z]) => z);
    const area = outline.reduce((sum, [x, z], i) => {
      const [nx, nz] = outline[(i + 1) % outline.length];
      return sum + x * nz - nx * z;
    }, 0);
    const ring = area > 0 ? [...outline].reverse() : [...outline];
    for (let i = Math.floor(Math.min(...xs) / cell); i * cell < Math.max(...xs); i++) {
      for (let j = Math.floor(Math.min(...zs) / cell); j * cell < Math.max(...zs); j++) {
        if (!keep(i, j)) continue;
        let piece = clip(clip(ring, 0, i * cell, true), 0, (i + 1) * cell, false);
        piece = clip(clip(piece, 1, j * cell, true), 1, (j + 1) * cell, false);
        for (let k = 1; k < piece.length - 1; k++) for (const [x, z] of [piece[0], piece[k], piece[k + 1]]) {
          this.positions.push(x, sampleElevation(x, z) + lift, z);
        }
      }
    }
    return this;
  }

  mesh(material: THREE.Material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, material);
  }
}

const rect = ([x0, x1]: Range, [z0, z1]: Range): Point[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** The three quads, Mandeville's plazas and the fixed concrete furniture photographed in them. */
export function buildMuirLandscape(materials: DistrictMaterials): DistrictLandscape {
  const batch = new FacadeBatch();
  const site = new MuirSite({ origin: { x: 0, z: 0 }, baseY: 0, batch, materials }, 'muir_grounds');
  const { board, dark } = site.pal;
  const soil = materials.plain(0x4a382a, 1), green = materials.plain(0x1e4a35, 0.6), wood = materials.plain(0x8e8577, 0.9);
  const shrubs: THREE.Matrix4[] = [];

  /** Raised concrete planter with soil and low shrubs. */
  const planter = (x: Range, z: Range, top: number) => {
    site.stand(board, x, top, z);
    site.box(soil, [x[0] + 0.3, x[1] - 0.3], [top, top + 0.03], [z[0] + 0.3, z[1] - 0.3]);
    for (let px = x[0] + 0.9, i = 0; px < x[1] - 0.6; px += 1.25) for (let pz = z[0] + 0.9; pz < z[1] - 0.6; pz += 1.25, i++) {
      const wobble = Math.sin(px * 12.9 + pz * 78.2);
      const size = 0.55 + 0.18 * wobble;
      shrubs.push(new THREE.Matrix4().compose(new THREE.Vector3(px + wobble * 0.2, top + size * 0.35, pz),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), wobble * 3), new THREE.Vector3(size, size * 0.8, size)));
    }
  };
  const bench = (x: number, z: number, length: number, yaw: number, top: THREE.Material = board) => {
    const y = sampleElevation(x, z), c = Math.cos(yaw), s = Math.sin(yaw);
    site.turned(top, x, y + 0.42, z, length, 0.12, 0.5, yaw);
    for (const k of [-0.36, 0.36]) site.turned(top === board ? board : dark, x + c * length * k, y + 0.16, z - s * length * k, 0.14, 0.5, 0.4, yaw);
    const w = Math.abs(c) > 0.7 ? length / 2 : 0.25, d = Math.abs(c) > 0.7 ? 0.25 : length / 2;
    site.block([x - w, x + w], [y - 0.1, y + 0.48], [z - d, z + d], true);
  };
  /** The college's dark-green metal picnic table with benches on both sides. */
  const table = (x: number, z: number, yaw: number) => {
    const y = sampleElevation(x, z), c = Math.cos(yaw), s = Math.sin(yaw);
    site.turned(green, x, y + 0.74, z, 1.8, 0.06, 0.78, yaw);
    for (const k of [-0.72, 0.72]) site.turned(green, x + s * k, y + 0.44, z + c * k, 1.8, 0.05, 0.28, yaw);
    for (const k of [-0.6, 0.6]) {
      site.turned(green, x + c * k, y + 0.36, z - s * k, 0.08, 0.72, 0.08, yaw);
      site.turned(green, x + c * k, y + 0.2, z - s * k, 0.06, 0.06, 1.44, yaw);
    }
    site.block([x - 0.8, x + 0.8], [y - 0.1, y + 0.77], [z - 0.8, z + 0.8]);
  };

  const concrete = new Paving(), blush = new Paving(), mulch = new Paving();
  // Middle Quad: a square grid of concrete with rose-brown panels.
  const middle = rect([-436.6, -389.4], [252.2, 281]);
  concrete.add(middle, 1.5, 0.045);
  blush.add(middle, 3, 0.06, (i, j) => i % 2 !== 0 && j % 2 !== 0);
  planter([-419, -407.5], [259.6, 265.2], 14.35);
  for (const [x, z, yaw] of [[-404, 258, 0], [-400.4, 262.4, 0.3], [-404.6, 266.4, 0], [-424.4, 258.4, 0.2], [-427.4, 263.6, 0]]) table(x, z, yaw);

  // Katzin Courtyard: lettered planter in front of the covered walk, with steps beside it.
  concrete.add(rect([-367.4, -355.4], [250.6, 282.6]), 1.5, 0.045);
  planter([-365.4, -360.4], [257.2, 270.4], 14.85);
  site.face('e', -360.4).sign('Miriam E. and Jerome S. Katzin Courtyard', 263.8, 14.45, 0.26, 0.02);
  for (const z of [260.4, 267]) bench(-358.9, z, 2.4, Math.PI / 2);
  site.stand(board, [-364.6, -360.6], 14.6, [271.2, 272.1]);
  site.steps(board, 'x', [273, 280.8], [-362.6, 13.82], [-364.4, 14.24]);

  // AP&M entrance court.
  planter([-312.4, -310.4], [255.4, 257.4], 14.5);
  bench(-309.2, 260.6, 2.4, 0);
  bench(-326.4, 257.4, 2.4, Math.PI / 2);

  // Lower Quad: terrace below Stewart Commons and the red mulch beds in the lawn.
  concrete.add([[-501, 262], [-478, 255.6], [-466.6, 254], [-466.6, 280], [-480, 279.2], [-491, 276]], 1.5, 0.045);
  for (const [x, z, yaw] of [[-489.4, 267.2, 0.4], [-485.2, 264.4, 0.4], [-484.6, 269.6, 0.4], [-480.4, 272.4, 0.4], [-479.6, 275.8, 0], [-474, 276.4, 0], [-480.4, 259.8, 0]]) table(x, z, yaw);
  for (const [x, z, rx, rz] of [[-508.4, 232.6, 3.6, 3.2], [-484.6, 215.2, 2.7, 3], [-479.4, 223.2, 2.4, 2.8], [-498.6, 231, 3, 4.6]]) {
    mulch.add(Array.from({ length: 14 }, (_, i): Point => [x + rx * Math.cos(i * Math.PI / 7), z + rz * Math.sin(i * Math.PI / 7)]), 1, 0.05);
  }

  // Mandeville's plaza deck between and around the sunken courts.
  const deck: [Range, Range][] = [
    [[-259.6, -245.4], [385.6, 412]], [[-285.2, -281], [385.6, 412]], [[-223.6, -218.6], [385.6, 412]],
    [[-285.2, -221.6], [327, 336.2]], [[-285.2, -279.3], [336.2, 361.2]], [[-226.5, -223.9], [336.2, 361.2]],
  ];
  for (const [x, z] of deck) concrete.add(rect(x, z), 1.5, 0.045);
  // Mandeville: auditorium forecourt with slatted benches, and the round stone bench by the gallery.
  concrete.add([[-172, 338], [-158, 334.6], [-153.6, 358.6], [-187, 358.6], [-181, 350]], 1.5, 0.045);
  for (const [x, z, yaw] of [[-155.6, 356.4, 0], [-158.8, 356.2, 0], [-160, 339, 0.25], [-164.6, 340.2, 0.25]]) bench(x, z, 2.4, yaw, wood);
  const plazaY = sampleElevation(-307.2, 389.4);
  const stone = new THREE.CylinderGeometry(1.35, 1.3, 0.16, 20).translate(-307.2, plazaY + 0.42, 389.4);
  const base = new THREE.CylinderGeometry(0.55, 0.6, 0.5, 12).translate(-307.2, plazaY + 0.12, 389.4);
  site.geometry(materials.plain(0x6d6a64, 0.7), stone);
  site.geometry(dark, base);
  site.block([-308.2, -306.2], [plazaY - 0.1, plazaY + 0.5], [388.4, 390.4], true);

  batch.add(concrete.mesh(proceduralSurfaceMaterial('hard', { color: 0xa9a194, roughness: 0.94 })));
  batch.add(blush.mesh(proceduralSurfaceMaterial('hard', { color: 0x9b7d6c, roughness: 0.95 })));
  batch.add(mulch.mesh(proceduralSurfaceMaterial('mulch', { color: 0x7a4531, roughness: 1 })));
  const leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), materials.plain(0x4c6a34, 0.95), shrubs.length);
  shrubs.forEach((matrix, i) => leaves.setMatrixAt(i, matrix));
  batch.add(leaves);

  const { colliders = [] } = site.finish();
  const group = batch.finish();
  group.name = 'muir_grounds';
  return { group, colliders };
}
