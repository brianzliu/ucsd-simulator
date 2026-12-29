import * as THREE from 'three';
import { makeSurfaceProcedural, type ProceduralSurfaceKind } from '../../engine/proceduralSurface';
import type { ColliderBox } from '../../types/world';
import { Drape, type XZ } from '../drape';
import type { AuthoredTree } from '../foliage';
import { distanceToRing, pointInRing } from '../northCampusClearance';
import { createKitMaterial, PartKit, scatter, solid, type Spot } from '../propKit';
import { bicycle, bikeRack, RACK_PITCH } from '../streetFurniture';
import { sampleElevation } from '../terrain';
import { mulberry32 } from '../vegetation/atlas';
import type { AuthoredKind } from '../vegetation/authoredPlants';
import type { PlantInstance } from '../vegetation/field';
import site from './site.json';

/**
 * Marshall Field, reopened in 2026 across Ridge Walk from Coalition: the bicycle racks along its north-east edge and, at
 * the south end, a gravel garden with a storm drain, a bed between two curved benches and the Kumeyaay Community Garden.
 * The lawn itself is land cover, laid by scripts/patch_marshall_field.py from the same outlines.
 */
const rings = (value: number[][][]) => value as unknown as Array<[number, number]>[];
const PAVING = rings(site.paving), SEATS = rings(site.seats), BEDS = rings(Object.values(site.beds));
const GRAVEL = site.gravel as unknown as Array<[number, number]>, RACKS = site.racks as unknown as XZ[], BINS = site.bins as unknown as XZ[];
/** Heights over the ground. The paving meets Ridge Walk, which lies 0.165 m high, a little below its top. */
const PAVING_LIFT = 0.15, GRAVEL_LIFT = 0.09, BED_LIFT = 0.07, EDGE = 0.13;
const CONCRETE = 0xbab7ac, STONE = 0x9aa0a0;
/** Storm drain in the gravel, and rows of stepping stones in the grass, measured in a photograph of the field. */
const OUTLET: XZ = [-312.4, -11.6], CATCH_BASIN: XZ = [-319.4, -12.8];
const STEPS: ReadonlyArray<readonly [XZ, XZ, number]> = [[[-296.6, -40.4], [-295.4, -37.6], 5], [[-309.8, -24.2], [-306.2, -23.4], 6], [[-330.2, -20.6], [-327.2, -20], 4]];

export const MARSHALL_FIELD_TREES: AuthoredTree[] = [
  { x: -299.2, z: -17.6, heightM: 5.5, species: 'coast live oak' }, { x: -299.6, z: -4.6, heightM: 6.5, species: 'torrey pine' },
];

const lifted = (lift: number) => (x: number, z: number) => sampleElevation(x, z) + lift;
const spotAt = ([x, z]: XZ, yaw: number, lift = 0): Spot => ({ x, y: sampleElevation(x, z) + lift, z, yaw });

function ground(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'marshall_field_ground';
  const tint = (hex: number, amount: number) => {
    const color = new THREE.Color(hex);
    return (x: number, z: number, out: THREE.Color) => out.copy(color).multiplyScalar(1 + amount * Math.sin(x * 0.41 + z * 0.19) * Math.sin(z * 0.37 - x * 0.15));
  };
  const add = (name: string, areas: ReadonlyArray<Array<[number, number]>>, openings: readonly XZ[][], kind: ProceduralSurfaceKind, lift: number, hex: number, amount: number) => {
    const drape = new Drape();
    for (const ring of areas) drape.add(ring, { cell: 1, height: lifted(lift), color: tint(hex, amount) }, openings.filter(([[x, z]]) => pointInRing(x, z, ring)));
    const mesh = new THREE.Mesh(drape.skirt(0.25).geometry(), makeSurfaceProcedural(new THREE.MeshStandardMaterial({ name: name.replaceAll('_', ' '), vertexColors: true, roughness: 0.94 }), kind));
    mesh.name = name;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  add('marshall_field_paving', PAVING, [BEDS[1]], 'hard', PAVING_LIFT, CONCRETE, 0.03);
  add('marshall_field_gravel', [GRAVEL], [], 'earth', GRAVEL_LIFT, 0xa89a88, 0.06);
  add('marshall_field_beds', BEDS, [], 'mulch', BED_LIFT, 0x7d5c42, 0.06);
  return group;
}

/** A band of upright stone or concrete along a line, with square ends. */
function band(kit: PartKit, line: readonly XZ[], width: number, bottom: number, top: number, color: number): void {
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], length = Math.hypot(bx - ax, bz - az), x = (ax + bx) / 2, z = (az + bz) / 2, y = sampleElevation(x, z);
    kit.add(new THREE.BoxGeometry(length + width * 0.45, top - bottom, width).rotateY(-Math.atan2(bz - az, bx - ax)).translate(x, y + (top + bottom) / 2, z), color);
  }
}

function fixtures(colliders: ColliderBox[]): THREE.Group {
  const group = new THREE.Group(), kit = new PartKit(), rng = mulberry32(603), material = createKitMaterial(0.9, 0);
  group.name = 'marshall_field_fixtures';
  // Mow edge round the gravel, and the curved benches.
  band(kit, [...GRAVEL, GRAVEL[0]], 0.16, -0.1, EDGE, CONCRETE);
  for (const seat of SEATS) {
    // The mapped line is the back of the bench, on the edge of the bed.
    const curve = new THREE.CatmullRomCurve3(seat.map(([x, z]) => new THREE.Vector3(x, 0, z))), line = curve.getPoints(10).map(({ x, z }): XZ => [x, z]);
    band(kit, line, 0.5, -0.2, 0.6, 0xc2b196);
    for (let i = 1; i < line.length; i += 2) {
      const a = line[i - 1], b = line[Math.min(i + 1, line.length - 1)], middle: XZ = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      colliders.push(solid(spotAt(middle, -Math.atan2(b[1] - a[1], b[0] - a[0])), `marshall_field_seat_${colliders.length}`, 'bench', Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, 0.6, 0.27, true));
    }
  }
  // Headwall of the drain with its pipe, and the stones that slow the water.
  const [ox, oz] = OUTLET, oy = sampleElevation(ox, oz);
  kit.box(1.9, 1, 0.35, ox, oy + 0.35, oz, 0x8f9290);
  kit.add(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 20).rotateX(Math.PI / 2).translate(ox - 0.2, oy + 0.42, oz + 0.18), 0x17191a);
  kit.add(new THREE.TorusGeometry(0.29, 0.04, 6, 20).translate(ox - 0.2, oy + 0.42, oz + 0.18), 0x7b7f7e);
  colliders.push(solid(spotAt(OUTLET, 0), 'marshall_field_outlet', 'wall', 0.95, 0.85, 0.2, true));
  for (let i = 0; i < 46; i++) {
    const angle = rng() * Math.PI * 2, reach = Math.sqrt(rng()), size = 0.16 + rng() * 0.2, x = ox + 1.3 + Math.cos(angle) * reach * 2, z = oz + 1 + Math.sin(angle) * reach * 0.95;
    kit.add(new THREE.DodecahedronGeometry(size, 0).scale(1.2, 0.75, 1).rotateY(rng() * 6).translate(x, sampleElevation(x, z) + GRAVEL_LIFT + size * 0.25, z), rng() > 0.5 ? STONE : 0x848b8d);
  }
  // Loose stones over the gravel, so it is rough close by.
  const pebbles: Spot[] = [], gx = GRAVEL.map(([x]) => x), gz = GRAVEL.map(([, z]) => z), lowX = Math.min(...gx), lowZ = Math.min(...gz), wide = Math.max(...gx) - lowX, deep = Math.max(...gz) - lowZ;
  while (pebbles.length < 2600) {
    const x = lowX + rng() * wide, z = lowZ + rng() * deep;
    if (pointInRing(x, z, GRAVEL) && distanceToRing(x, z, GRAVEL) > 0.15) pebbles.push(spotAt([x, z], rng() * 7, GRAVEL_LIFT));
  }
  const pebble = new PartKit().add(new THREE.OctahedronGeometry(0.055, 0).scale(1.2, 0.6, 0.85), 0xffffff).build(), stones = [0xb9ab97, 0x9d9488, 0xc7b8a4, 0xa58f7d, 0x8d8a86];
  group.add(scatter(pebble, material, pebbles, 'marshall_field_pebbles', { castShadow: false, tint: (i) => stones[(i * 7) % stones.length] }));
  const [bx, bz] = CATCH_BASIN;
  kit.box(2, 0.5, 1.3, bx, sampleElevation(bx, bz) - 0.02, bz, 0xa9aca6);
  colliders.push(solid(spotAt(CATCH_BASIN, 0), 'marshall_field_basin', 'curb', 1, 0.23, 0.65, true));
  for (const [[ax, az], [cx, cz], count] of STEPS) for (let i = 0; i < count; i++) {
    const t = i / (count - 1), x = ax + (cx - ax) * t, z = az + (cz - az) * t;
    kit.box(0.42, 0.1, 0.6, x, sampleElevation(x, z) - 0.01, z, 0xc4c1b6);
  }
  // Solar compactor bins, in pairs, with their screens towards Ridge Walk.
  for (const [x, z] of BINS) {
    const y = sampleElevation(x, z) + PAVING_LIFT;
    for (const side of [-0.36, 0.36]) {
      kit.box(0.72, 1.25, 0.68, x, y + 0.625, z + side, 0x2e3438).box(0.76, 0.05, 0.7, x, y + 1.27, z + side, 0x1b1f22)
        .box(0.02, 0.62, 0.5, x + 0.365, y + 0.45, z + side, 0x2a7f93).box(0.03, 0.2, 0.44, x + 0.37, y + 1, z + side, 0x111416);
    }
    colliders.push(solid({ x, y, z, yaw: 0 }, `marshall_field_bins_${colliders.length}`, 'bin', 0.38, 1.3, 0.72));
  }
  const mesh = new THREE.Mesh(kit.build(), material);
  mesh.name = 'marshall_field_stonework';
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);

  // Racks in a row along the walk, most of them in use.
  const zs = RACKS.map(([, z]) => z), xs = RACKS.map(([x]) => x), x = (Math.min(...xs) + Math.max(...xs)) / 2, racks: Spot[] = [], bikes: Spot[] = [];
  const pitch = 4 * RACK_PITCH;
  for (let z = Math.min(...zs) + pitch / 2 + 0.2; z < Math.max(...zs) - pitch / 2; z += pitch) {
    racks.push(spotAt([x, z], Math.PI / 2, PAVING_LIFT));
    for (let slot = 0; slot < 8; slot++) {
      if (rng() > 0.72) continue;
      bikes.push(spotAt([x, z + (Math.floor(slot / 2) - 1.5) * RACK_PITCH + (slot % 2 ? 0.16 : -0.16)], Math.PI / 2 + (slot % 2 ? Math.PI : 0), PAVING_LIFT));
    }
    colliders.push(solid(spotAt([x, z], 0, PAVING_LIFT), `marshall_field_rack_${racks.length}`, 'bike_rack', 0.8, 0.95, pitch / 2));
  }
  const paint = createKitMaterial(), colours = [0x2c3e50, 0xa83232, 0x3d6b4f, 0xc9c4b8, 0x24272b, 0x4a78a8, 0xb7772f];
  group.add(scatter(bikeRack().body, paint, racks, 'marshall_field_racks', { castShadow: true }), scatter(bicycle().body, paint, bikes, 'marshall_field_bicycles', { castShadow: true, tint: (i) => colours[(i * 5) % colours.length] }));
  return group;
}

/** `ground` is what people walk on. */
export function buildMarshallField(): { group: THREE.Group; ground: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group(), surface = ground(), colliders: ColliderBox[] = [];
  group.name = 'marshall_field_site';
  group.userData.source = 'marshallField/site.json';
  group.add(surface, fixtures(colliders));
  for (const { x, z } of MARSHALL_FIELD_TREES) colliders.push({ id: `marshall_field_trunk_${colliders.length}`, cx: x, cy: sampleElevation(x, z) + 1.5, cz: z, halfW: 0.14, halfH: 1.5, halfD: 0.14, rotY: 0, walkableTop: false, tag: 'tree_trunk' });
  return { group, ground: surface, colliders };
}

/** Young grasses in rows through the gravel, with a few agaves, and fuller planting in the three beds. */
export function plantMarshallField(): Partial<Record<AuthoredKind, PlantInstance[]>> {
  const rng = mulberry32(2026), plants: Record<'grass' | 'strap' | 'shrub' | 'sage' | 'agave', PlantInstance[]> = { grass: [], strap: [], shrub: [], sage: [], agave: [] };
  const tints = { grass: [0x7f8f58, 0x94966a], strap: [0x6f8c46, 0x7c9850], shrub: [0x5f7c42, 0x6d8a48], sage: [0x9aa483, 0x8d9a78], agave: [0x8fae7c, 0xa3b8a8] };
  const put = (kind: keyof typeof plants, x: number, z: number, size: number, lift: number) => {
    plants[kind].push({ x, y: sampleElevation(x, z) + lift - 0.03, z, yaw: rng() * 7, scaleXZ: size, scaleY: size * (0.9 + 0.3 * rng()), color: new THREE.Color(tints[kind][Math.floor(rng() * 2)]) });
  };
  const over = (ring: Array<[number, number]>, step: number, edge: number, visit: (x: number, z: number) => void) => {
    const xs = ring.map(([x]) => x), zs = ring.map(([, z]) => z);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += step) for (let z = Math.min(...zs); z < Math.max(...zs); z += step) {
      const px = x + (rng() - 0.5) * step * 0.3, pz = z + (rng() - 0.5) * step * 0.3;
      if (pointInRing(px, pz, ring) && distanceToRing(px, pz, ring) > edge) visit(px, pz);
    }
  };
  over(GRAVEL, 1.15, 0.5, (x, z) => {
    const stones = Math.abs(x - OUTLET[0] - 0.9) < 2.6 && Math.abs(z - OUTLET[1] - 0.8) < 1.6, basin = Math.abs(x - CATCH_BASIN[0]) < 1.3 && Math.abs(z - CATCH_BASIN[1]) < 1;
    if (stones || basin || rng() < 0.06) return;
    put(rng() < 0.05 ? 'agave' : 'strap', x, z, 0.36 + rng() * 0.16, GRAVEL_LIFT);
  });
  over(BEDS[0], 0.9, 0.3, (x, z) => put(rng() < 0.7 ? 'grass' : 'strap', x, z, 0.45 + rng() * 0.2, BED_LIFT));
  over(BEDS[1], 1.1, 0.65, (x, z) => { if (rng() < 0.7) put(rng() < 0.6 ? 'shrub' : 'grass', x, z, 0.4 + rng() * 0.25, BED_LIFT); });
  over(BEDS[2], 1.05, 0.5, (x, z) => { if (rng() < 0.85) put(rng() < 0.45 ? 'sage' : rng() < 0.6 ? 'grass' : 'shrub', x, z, 0.5 + rng() * 0.35, BED_LIFT); });
  return plants;
}
