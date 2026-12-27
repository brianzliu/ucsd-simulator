import * as THREE from 'three';
import { makeSurfaceProcedural, type ProceduralSurfaceKind } from '../../engine/proceduralSurface';
import { Drape, type XZ } from '../drape';
import { sampleElevation } from '../terrain';
import site from './site.json';

/**
 * The ground between Ridge Walk and Library Walk: Sun God Lawn, the walks and bike paths round it, Mandeville's garden
 * and terrace, the service roads, the car parks and the floor of the eucalyptus grove. The outlines come from
 * site.json (map-agents/areas/muir/trace/sun_god/build_site.py), so every edge is a line. The terrain is drawn a little lower below.
 */

type SurfaceName = keyof typeof site.surfaces;
interface Finish { kind: ProceduralSurfaceKind; color: number; drift: number; lift: number; cell: number; roughness?: number }
/** Paving lies a few centimetres over the ground beside it, and each surface reaches 12 cm under its higher neighbour. */
const FINISHES: Record<SurfaceName, Finish> = {
  rose: { kind: 'hard', color: 0xc6a294, drift: 0.03, lift: 0.1, cell: 2 },
  pale: { kind: 'hard', color: 0xdedbd2, drift: 0.02, lift: 0.1, cell: 2 },
  concrete: { kind: 'hard', color: 0xc9c5bb, drift: 0.03, lift: 0.095, cell: 2 },
  bike: { kind: 'asphalt', color: 0x7a7b7e, drift: 0.03, lift: 0.075, cell: 2 },
  asphalt: { kind: 'asphalt', color: 0x55575b, drift: 0.04, lift: 0.04, cell: 2 },
  granite: { kind: 'earth', color: 0xc8a881, drift: 0.04, lift: 0.068, cell: 2 },
  lawn: { kind: 'lawn', color: 0x5c8a36, drift: 0.08, lift: 0.06, cell: 2 },
  mulch: { kind: 'earth', color: 0xa38567, drift: 0.07, lift: 0.055, cell: 2 },
  litter: { kind: 'earth', color: 0xa98f7d, drift: 0.09, lift: 0.03, cell: 2 },
};
/** Paving shows a side where it stands over a bed. Soft ground runs under it, so it has none. */
const EDGED = { rose: true, pale: true, concrete: true, bike: true, asphalt: true };
export const PAVING_LIFT = FINISHES.concrete.lift;

/** Colour with slow drift over the world, so nothing repeats. */
const drifting = (base: number, amount: number) => {
  const color = new THREE.Color(base);
  return (x: number, z: number, out: THREE.Color) => {
    const n = Math.sin(x * 0.37 + Math.cos(z * 0.23) * 2.1) * Math.sin(z * 0.41 - x * 0.17) + 0.5 * Math.sin(x * 1.91 + z * 1.33);
    out.copy(color).multiplyScalar(1 + amount * n);
  };
};

/** Points at most `step` apart along a line, with the direction of travel. */
export function along(line: readonly XZ[], step: number): Array<{ x: number; z: number; dx: number; dz: number; at: number }> {
  const out: Array<{ x: number; z: number; dx: number; dz: number; at: number }> = [];
  let at = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i], [bx, bz] = line[i + 1], length = Math.hypot(bx - ax, bz - az);
    if (length < 1e-3) continue;
    const pieces = Math.max(1, Math.ceil(length / step)), dx = (bx - ax) / length, dz = (bz - az) / length;
    for (let k = i ? 1 : 0; k <= pieces; k++) out.push({ x: ax + (bx - ax) * k / pieces, z: az + (bz - az) * k / pieces, dx, dz, at: at + length * k / pieces });
    at += length;
  }
  return out;
}

/** Kerbs, low walls and painted lines that follow the ground. */
export class Strips {
  private readonly position: number[] = [];
  private readonly tint: number[] = [];
  private readonly color = new THREE.Color();

  private quad(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[]): void {
    this.position.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < 6; i++) this.tint.push(this.color.r, this.color.g, this.color.b);
  }

  /** A bar with square corners. `top` is measured over the ground, or in world metres when `level` is set. */
  bar(line: readonly XZ[], width: number, top: number, hex: number, { depth = 0.25, level = false, step = 2 } = {}): this {
    this.color.setHex(hex);
    const run = along(line, step), half = width / 2;
    const rows = run.map((p, i) => {
      // Mitre: the offset at a corner follows the mean of both directions.
      const q = run[Math.min(run.length - 1, i + 1)], mx = p.dx + q.dx, mz = p.dz + q.dz, m = Math.hypot(mx, mz) || 1, ux = mx / m, uz = mz / m;
      const grow = half / Math.max(0.5, ux * p.dx + uz * p.dz), ground = sampleElevation(p.x, p.z), y = level ? top : ground + top;
      const at = (s: number, h: number) => [p.x + uz * grow * s, h, p.z - ux * grow * s] as const;
      return { l: at(1, y), r: at(-1, y), lf: at(1, ground - depth), rf: at(-1, ground - depth) };
    });
    rows.slice(1).forEach((b, i) => {
      const a = rows[i];
      this.quad(a.l, a.r, b.r, b.l);
      this.quad(a.lf, a.l, b.l, b.lf);
      this.quad(a.r, a.rf, b.rf, b.r);
    });
    const [first, last] = [rows[0], rows[rows.length - 1]];
    this.quad(first.lf, first.rf, first.r, first.l);
    this.quad(last.l, last.r, last.rf, last.lf);
    return this;
  }

  /** Paint on the ground. `dash` gives the length of a mark and of the gap after it. */
  paint(line: readonly XZ[], width: number, lift: number, hex: number, dash?: readonly [number, number]): this {
    this.color.setHex(hex);
    const run = along(line, dash ? Math.min(0.5, dash[0] / 2) : 1);
    for (let i = 0; i + 1 < run.length; i++) {
      const p = run[i], q = run[i + 1];
      if (dash && p.at % (dash[0] + dash[1]) >= dash[0] - 1e-3) continue;
      const at = ({ x, z }: typeof p, s: number) => { const px = x + q.dz * width / 2 * s, pz = z - q.dx * width / 2 * s; return [px, sampleElevation(px, pz) + lift, pz] as const; };
      this.quad(at(p, 1), at(p, -1), at(q, -1), at(q, 1));
    }
    return this;
  }

  mesh(name: string, material: THREE.Material): THREE.Mesh {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.tint, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    return mesh;
  }
}

const WHITE = 0xe4e4de, CONCRETE = 0xbdb8ad;
const walk = (id: string): XZ[] => site.walks.find((w) => w.id === id)!.points.map(([x, z]) => [x, z] as const);
const circle = (x: number, z: number, r: number): XZ[] => Array.from({ length: 33 }, (_, i) => [x + r * Math.cos(i * Math.PI / 16), z + r * Math.sin(i * Math.PI / 16)] as const);

function markings(): Strips {
  const paint = new Strips(), on = FINISHES.bike.lift + 0.012, road = FINISHES.asphalt.lift + 0.014, slab = PAVING_LIFT + 0.016;
  // Bike paths: a broken centre line, solid towards the roundabouts, and two small painted roundabouts.
  for (const id of ['sungod_bike_main', 'sungod_bike_west', 'sungod_bike_north']) {
    const line = walk(id).filter(([x, z]) => Math.hypot(x + 265.8, z - 220) > 8 && Math.hypot(x + 105, z - 303) > 5.5 && !(x < -88 && x > -101 && z > 309));
    let from = 0;
    for (let i = 1; i <= line.length; i++) {
      if (i < line.length && Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]) < 15) continue;
      if (i - from > 1) paint.paint(line.slice(from, i), 0.1, on, WHITE, [1.2, 1.8]);
      from = i;
    }
  }
  paint.paint(circle(-105, 303.4, 1.3), 0.1, on, WHITE);
  for (const s of [-0.5, 0, 0.5]) paint.paint([[-105 - 1.1, 303.4 + s], [-105 + 1.1, 303.4 + s]], 0.08, on, WHITE);
  // Striped splitters where the bike path meets the roundabout by Applied Physics.
  for (const [ax, az, bx, bz, cx, cz] of [[-271.2, 212.6, -267.3, 216.8, -270, 218], [-258.4, 220.4, -262.3, 219.2, -261.8, 222.2], [-268.8, 226.8, -268.6, 223.4, -265.9, 223.6]]) {
    paint.paint([[ax, az], [bx, bz], [cx, cz], [ax, az]], 0.1, on, WHITE);
    for (const t of [0.25, 0.5, 0.75]) paint.paint([[ax + (bx - ax) * t, az + (bz - az) * t], [ax + (cx - ax) * t, az + (cz - az) * t]], 0.08, on, WHITE);
  }
  // Lyman Avenue: long dashes where the carts park, and the stop line at the raised crossing.
  paint.paint([[-71, 303.5], [-53.6, 282.2]], 0.45, road, WHITE, [3, 3]);
  paint.paint([[-103.6, 326.4], [-100.6, 332.6]], 0.3, road, WHITE);
  // Joints across the concrete walks.
  const walked = site.walks.map(({ id, wheels, points }) => ({ id, wheels, course: along(points as unknown as XZ[], 1.5) }));
  for (const { id, width, points, wheels } of site.walks) {
    if (wheels || id === 'sungod_garden_walk') continue;
    let next = 2;
    for (const p of along(points as unknown as XZ[], 0.5)) {
      if (p.at < next) continue;
      next = p.at + 3;
      // Where walks meet, the slabs are laid to no single line.
      if (walked.some((other) => other.id !== id && other.course.some(({ x, z }) => Math.hypot(x - p.x, z - p.z) < 4))) continue;
      const reach = width / 2 - 0.12;
      paint.paint([[p.x + p.dz * reach, p.z - p.dx * reach], [p.x - p.dz * reach, p.z + p.dx * reach]], 0.022, slab, 0x8d897f);
    }
  }
  return paint;
}

export function buildSunGodGround(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'sun_god_ground';
  group.userData.source = 'sunGod/site.json';
  for (const [name, { kind, color, drift: amount, lift, cell }] of Object.entries(FINISHES) as Array<[SurfaceName, Finish]>) {
    const drape = new Drape(), shade = drifting(color, amount);
    for (const [outline, ...openings] of site.surfaces[name] as unknown as XZ[][][]) {
      drape.add(outline, { cell, color: shade, height: (x, z) => sampleElevation(x, z) + lift }, openings);
    }
    const mesh = new THREE.Mesh((name in EDGED ? drape.skirt(0.4) : drape).geometry(), makeSurfaceProcedural(new THREE.MeshStandardMaterial({ name: `sun god ${name}`, vertexColors: true, roughness: 0.94 }), kind));
    mesh.name = `sun_god_${name}`;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/** Kerbs, mowing strips and paint. Kept apart from the ground: nobody walks at their height. */
export function buildSunGodEdges(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'sun_god_edges';
  const kerbs = new Strips();
  for (const line of site.kerbs as unknown as XZ[][]) kerbs.bar(line, 0.16, 0.15, CONCRETE);
  for (const line of site.mowStrips as unknown as XZ[][]) kerbs.bar(line, 0.16, 0.08, 0xcbc6bb);
  group.add(kerbs.mesh('sun_god_kerbs', new THREE.MeshStandardMaterial({ name: 'sun god kerb', vertexColors: true, roughness: 0.92 })));
  group.add(markings().mesh('sun_god_markings', new THREE.MeshStandardMaterial({ name: 'sun god paint', vertexColors: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })));
  return group;
}
