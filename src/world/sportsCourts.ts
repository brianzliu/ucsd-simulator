import * as THREE from 'three';
import type { ColliderBox } from '../types/world';
import { DistrictMaterials, FacadeBatch } from './districts/facadeKit';
import { sampleElevation } from './terrain';

/**
 * Outdoor courts and the west field that no district module models. Positions come from OpenStreetMap pitches,
 * extents, colours and markings from 0.5 m NAIP, and levels from the 1 m DEM. Fences, nets, hoops, goals and
 * floodlight heads follow the usual sizes for each sport; only their positions are read from the aerial.
 */
type Rect = readonly [x0: number, x1: number, z0: number, z1: number];
type Point = readonly [u: number, v: number];
type Sport = 'tennis' | 'basketball' | 'volleyball' | 'soccer';
interface Court { sport: Sport; at: readonly [x: number, z: number]; size: readonly [u: number, v: number]; color?: number; alongX?: true }

const RED = 0x8f4a44, GREEN = 0x6f8f72, BLUE = 0x3f6f95, CONCRETE = 0xb9b4a5, SAND = 0xcfbd98, TURF = 0x5f8450;

/** Slabs under the courts; the later one lies on top. */
const SLABS: readonly { rect: Rect; color: number; lift: number }[] = [
  { rect: [-544.7, -435.9, 348.6, 385.4], color: RED, lift: 0.07 },
  { rect: [-431.8, -380, 381, 414.6], color: CONCRETE, lift: 0.05 },
  { rect: [-430.4, -399.2, 349.6, 380.6], color: SAND, lift: 0.07 },
  { rect: [-525.8, -441.3, 410.3, 525.7], color: TURF, lift: 0.07 },
  { rect: [-554.4, -524.5, 87.6, 105.2], color: BLUE, lift: 0.07 },
  { rect: [-359.2, -341.2, -279, -262.3], color: CONCRETE, lift: 0.07 },
  { rect: [-433, -417, -475.5, -444.6], color: CONCRETE, lift: 0.07 },
  { rect: [-559.4, -550.2, -240.6, -221.4], color: SAND, lift: 0.07 },
];

/** Whether a point lies on a court or on the field. */
export const onSportsCourt = (x: number, z: number): boolean =>
  SLABS.some(({ rect: [x0, x1, z0, z1] }) => x > x0 - 0.5 && x < x1 + 0.5 && z > z0 - 0.5 && z < z1 + 0.5);

const COURTS: readonly Court[] = [
  ...[-534.4, -516.3, -498.4, -479.9, -461.6, -443.5].map((x): Court => ({ sport: 'tennis', at: [x, 368.1], size: [10.97, 23.77], color: GREEN })),
  { sport: 'soccer', at: [-482, 468.2], size: [64.5, 110] },
  { sport: 'basketball', at: [-422.6, 397.3], size: [14.4, 26.5], color: BLUE },
  { sport: 'basketball', at: [-405.4, 397.3], size: [14.4, 26.5], color: BLUE },
  { sport: 'basketball', at: [-388.3, 397.3], size: [14.4, 26.5], color: BLUE },
  { sport: 'volleyball', at: [-422.4, 365.1], size: [9, 18] },
  { sport: 'volleyball', at: [-407, 365.1], size: [9, 18] },
  { sport: 'basketball', at: [-538.7, 97], size: [15.2, 27.6], alongX: true },
  { sport: 'basketball', at: [-350.2, -270.6], size: [14, 15.6] },
  { sport: 'basketball', at: [-425, -460], size: [14.3, 27.4] },
  { sport: 'volleyball', at: [-554.8, -231], size: [7.6, 16] },
];

/** Chain-link enclosures with a gate gap in metres along each listed side. */
const FENCES: readonly { rect: Rect; height: number; gates: readonly [x: number, z: number][] }[] = [
  { rect: [-544.9, -435.7, 348.4, 385.6], height: 3.2, gates: [[-435.7, 372], [-489, 385.6], [-540, 385.6]] },
];
const FLOODLIGHTS: readonly [x: number, z: number][] = [[-450.4, 420.2], [-450.2, 465.2], [-450.6, 510.6], [-527.6, 420.2], [-527.6, 465.2], [-527.6, 510.6]];

const arc = (u: number, v: number, r: number, from: number, to: number, count = 24): Point[] =>
  Array.from({ length: count + 1 }, (_, i) => [u + r * Math.cos(from + (to - from) * i / count), v + r * Math.sin(from + (to - from) * i / count)]);
const box = (u0: number, u1: number, v0: number, v1: number): Point[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1], [u0, v0]];

/** Painted lines in court space: u across, v along, the origin in the middle. */
function markings({ sport, size: [w, d] }: Court): Point[][] {
  const a = w / 2, b = d / 2, lines: Point[][] = [box(-a, a, -b, b)];
  if (sport === 'tennis') {
    for (const s of [-1, 1]) lines.push([[s * 4.115, -b], [s * 4.115, b]], [[-4.115, s * 6.4], [4.115, s * 6.4]]);
    lines.push([[0, -6.4], [0, 6.4]]);
  } else if (sport === 'basketball') {
    lines.push([[-a, 0], [a, 0]], arc(0, 0, 1.8, 0, Math.PI * 2));
    for (const s of [-1, 1]) {
      lines.push(box(-2.45, 2.45, s * (b - 5.8), s * b), arc(0, s * (b - 5.8), 1.8, 0, s * -Math.PI, 14));
      const r = Math.min(6.7, a - 0.6);
      lines.push([[-r, s * b], ...arc(0, s * (b - 1.6), r, Math.PI, Math.PI + s * Math.PI, 26), [r, s * b]]);
    }
  } else if (sport === 'soccer') {
    lines.push([[-a, 0], [a, 0]], arc(0, 0, 9.15, 0, Math.PI * 2, 48));
    for (const s of [-1, 1]) {
      lines.push(box(-20.15, 20.15, s * (b - 16.5), s * b), box(-9.16, 9.16, s * (b - 5.5), s * b));
    }
  } else return [];
  return lines;
}

/** Thin sheets that follow the ground, merged by colour. */
class Sheets {
  private readonly parts = new Map<THREE.Material, number[]>();

  quad(material: THREE.Material, corners: readonly (readonly [number, number])[], lift: number) {
    const list = this.parts.get(material) ?? [];
    if (!list.length) this.parts.set(material, list);
    const [a, b, c, d] = corners.map(([x, z]) => [x, sampleElevation(x, z) + lift, z]);
    const up = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]) < 0;
    for (const p of up ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) list.push(...p);
  }

  rect(material: THREE.Material, [x0, x1, z0, z1]: Rect, lift: number, cell = 2) {
    const nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell);
    const x = (i: number) => x0 + (x1 - x0) * i / nx, z = (j: number) => z0 + (z1 - z0) * j / nz;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      this.quad(material, [[x(i), z(j)], [x(i + 1), z(j)], [x(i + 1), z(j + 1)], [x(i), z(j + 1)]], lift);
    }
  }

  line(material: THREE.Material, points: readonly (readonly [number, number])[], width: number, lift: number) {
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1], [bx, bz] = points[i], length = Math.hypot(bx - ax, bz - az);
      const nx = -(bz - az) / length * width / 2, nz = (bx - ax) / length * width / 2, count = Math.ceil(length / 2);
      const at = (t: number): [number, number] => [ax + (bx - ax) * t, az + (bz - az) * t];
      for (let k = 0; k < count; k++) {
        const [px, pz] = at(k / count), [qx, qz] = at((k + 1) / count);
        this.quad(material, [[px + nx, pz + nz], [qx + nx, qz + nz], [qx - nx, qz - nz], [px - nx, pz - nz]], lift);
      }
    }
  }

  meshes(): THREE.Mesh[] {
    return [...this.parts].map(([material, position]) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.computeVertexNormals();
      return new THREE.Mesh(geometry, material);
    });
  }
}

export function buildSportsCourts(materials: DistrictMaterials): { group: THREE.Group; colliders: ColliderBox[] } {
  const sheets = new Sheets(), batch = new FacadeBatch(), colliders: ColliderBox[] = [];
  const painted = new Map<string, THREE.Material>();
  const paint = (color: number, layer: number) => {
    const key = `${color}/${layer}`;
    if (!painted.has(key)) {
      painted.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.93, polygonOffset: true, polygonOffsetFactor: -layer, polygonOffsetUnits: -layer }));
    }
    return painted.get(key)!;
  };
  const steel = materials.plain(0x7d8488, 0.5, 0.4), dark = materials.plain(0x2c3532, 0.7, 0.2), white = materials.plain(0xe9eae6, 0.6);
  const rim = materials.plain(0xc5532d, 0.6), white2 = paint(0xe6e8e0, 3);
  const mesh = new THREE.MeshStandardMaterial({ color: 0x39443f, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false });
  const solid = (cx: number, cz: number, halfW: number, halfD: number, y0: number, y1: number) => colliders.push({
    id: `sports_court_${colliders.length}`, cx, cy: (y0 + y1) / 2, cz, halfW, halfH: (y1 - y0) / 2, halfD, rotY: 0, walkableTop: false,
  });

  for (const { rect, color, lift } of SLABS) sheets.rect(paint(color, 1), rect, lift);

  for (const court of COURTS) {
    const { at: [cx, cz], size: [w, d], sport, alongX, color } = court;
    const world = ([u, v]: Point): [number, number] => alongX ? [cx + v, cz + u] : [cx + u, cz + v];
    const slab = Math.max(...SLABS.filter(({ rect: r }) => cx > r[0] && cx < r[1] && cz > r[2] && cz < r[3]).map(({ lift }) => lift));
    const base = sampleElevation(cx, cz) + slab;
    /** Box given in court space. */
    const part = (m: THREE.Material, u: number, v: number, y0: number, y1: number, du: number, dv: number, ground = base) => {
      const [x, z] = world([u, v]);
      batch.box(m, x, ground + (y0 + y1) / 2, z, alongX ? dv : du, y1 - y0, alongX ? du : dv);
    };
    const block = (u: number, v: number, du: number, dv: number, y1: number, ground = base) => {
      const [x, z] = world([u, v]);
      solid(x, z, (alongX ? dv : du) / 2, (alongX ? du : dv) / 2, ground - 0.3, ground + y1);
    };
    const [mx, mz] = world([w / 2, d / 2]);
    if (color !== undefined) sheets.rect(paint(color, 2), [2 * cx - mx, mx, 2 * cz - mz, mz], slab + 0.02);
    for (const line of markings(court)) sheets.line(white2, line.map(world), sport === 'soccer' ? 0.12 : 0.07, slab + 0.035);

    if (sport === 'tennis' || sport === 'volleyball') {
      const half = w / 2 + 0.9, [low, high] = sport === 'tennis' ? [0.05, 0.98] : [1.4, 2.4];
      for (const s of [-1, 1]) part(dark, s * half, 0, -0.2, high + 0.08, 0.09, 0.09);
      part(mesh, 0, 0, low, high, half * 2, 0.02);
      part(white, 0, 0, high - 0.05, high + 0.01, half * 2, 0.04);
      if (sport === 'tennis') block(0, 0, half * 2, 0.12, high);
      else for (const s of [-1, 1]) block(s * half, 0, 0.14, 0.14, high);
    }
    for (const s of [-1, 1]) {
      const end = s * d / 2, [ex, ez] = world([0, end]), ground = sampleElevation(ex, ez) + slab;
      if (sport === 'basketball') {
        part(steel, 0, end + s * 0.9, -0.2, 3.3, 0.16, 0.16, ground);
        part(steel, 0, end + s * 0.1, 3.2, 3.32, 0.12, 1.7, ground);
        part(white, 0, end - s * 0.8, 2.9, 3.97, 1.83, 0.05, ground);
        for (const [u, v, du, dv] of [[0, -1.35, 0.5, 0.03], [0, -0.9, 0.5, 0.03], [-0.23, -1.12, 0.03, 0.46], [0.23, -1.12, 0.03, 0.46]]) {
          part(rim, u, end + s * v, 3.03, 3.06, du, dv, ground);
        }
        block(0, end + s * 0.9, 0.2, 0.2, 3.3, ground);
      } else if (sport === 'soccer') {
        for (const u of [-3.66, 3.66]) {
          part(white, u, end, 0, 2.5, 0.12, 0.12, ground);
          part(white, u, end + s * 1.8, 0, 0.1, 0.08, 0.08, ground);
          part(mesh, u, end + s * 0.9, 0, 2.4, 0.02, 1.8, ground);
          block(u, end, 0.16, 0.16, 2.5, ground);
        }
        part(white, 0, end, 2.4, 2.52, 7.44, 0.12, ground);
        part(mesh, 0, end + s * 1.8, 0, 2.4, 7.3, 0.02, ground);
      }
    }
  }

  for (const { rect: [x0, x1, z0, z1], height, gates } of FENCES) {
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) {
      const length = Math.hypot(bx - ax, bz - az), bays = Math.round(length / 3), alongX = az === bz;
      for (let i = 0; i < bays; i++) {
        const t = (i + 0.5) / bays, x = ax + (bx - ax) * t, z = az + (bz - az) * t, span = length / bays;
        const px = ax + (bx - ax) * i / bays, pz = az + (bz - az) * i / bays, g = sampleElevation(x, z);
        batch.box(dark, px, g + height / 2 - 0.1, pz, 0.08, height + 0.2, 0.08);
        const open = gates.some(([gx, gz]) => Math.hypot(gx - x, gz - z) < 1.6);
        const [w, d] = alongX ? [span, 0.03] : [0.03, span], low = open ? 2.3 : 0.06;
        batch.box(mesh, x, g + (low + height) / 2, z, w, height - low, d);
        for (const y of open ? [low, height] : [0.1, height]) batch.box(dark, x, g + y, z, alongX ? span : 0.05, 0.05, alongX ? 0.05 : span);
        if (!open) solid(x, z, alongX ? span / 2 : 0.08, alongX ? 0.08 : span / 2, g - 0.4, g + height);
      }
    }
  }

  for (const [x, z] of FLOODLIGHTS) {
    const g = sampleElevation(x, z), side = Math.sign(-482 - x);
    batch.box(steel, x, g + 9, z, 0.3, 19, 0.3);
    for (const y of [17.4, 18.3]) {
      batch.box(steel, x, g + y, z, 0.1, 0.1, 2.8);
      for (const u of [-1.1, -0.37, 0.37, 1.1]) batch.box(white, x + side * 0.22, g + y, z + u, 0.3, 0.42, 0.52);
    }
    solid(x, z, 0.2, 0.2, g - 0.5, g + 18);
  }

  const group = batch.finish();
  group.name = 'sports_courts';
  for (const sheet of sheets.meshes()) { sheet.receiveShadow = true; group.add(sheet); }
  group.traverse((child) => { if (child instanceof THREE.Mesh && child.material === mesh) child.castShadow = false; });
  return { group, colliders };
}
