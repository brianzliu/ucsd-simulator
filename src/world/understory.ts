import * as THREE from 'three';
import { fetchCampus } from '../engine/download';
import type { ColliderBox, DoorPortalWorld } from '../types/world';
import { OCEAN_Y, sampleElevation } from './terrain';
import type { OutdoorClearance } from './outdoorClearance';
import { SolidGrid, type GroundCover } from './spotFinder';
import type { createArchetypes } from './vegetation/archetypes';
import { mulberry32 } from './vegetation/atlas';
import type { AuthoredKind, AuthoredPlants } from './vegetation/authoredPlants';
import { coastPlanted } from './coast/plants';
import { PlantStand, type VegetationField } from './vegetation/field';
import { isSunGodLawn } from './sunGodLawn';
import { libraryWalkHedge } from './libraryWalk';
import { theatreBeds } from './districts/theatre/planting';

/** Species in the order of scripts/build_planting.py. The white-flowered shrub takes a share of `bloom`. */
const SPECIES = ['shrub', 'strap', 'agave', 'sage', 'buckwheat', 'evergreen', 'hedge', 'bloom', 'grass', 'aloe', 'iceplant', 'mat', 'meadow', 'paleBloom'] as const;
type Species = typeof SPECIES[number];

interface Look { tints: number[]; radius: number; sink: number; reach: number; shadow?: boolean }

/** `radius` is kept clear of walks and walls, `sink` buries the stem base and `reach` is the drawing distance. */
const LOOKS: Record<Species, Look> = {
  // Rhaphiolepis, Pittosporum and Westringia mounds.
  shrub: { tints: [0x718c4a, 0x7f9a5c, 0x638046, 0x8f9f72, 0x7f8f56], radius: 0.6, sink: 0.08, reach: 230, shadow: true },
  // Agapanthus, dietes and mat rush.
  strap: { tints: [0x76914e, 0x82985a, 0x8f9a62, 0x688548], radius: 0.4, sink: 0.04, reach: 110 },
  agave: { tints: [0xa3b8a8, 0x93ad9c, 0xa9bb9f], radius: 0.55, sink: 0.03, reach: 120 },
  // California sagebrush, soft grey-green, some of it dry.
  sage: { tints: [0x9aa483, 0x8d9a78, 0xa8a88a, 0x9c957a], radius: 0.6, sink: 0.08, reach: 280, shadow: true },
  buckwheat: { tints: [0x8a8f62, 0x97946a, 0x7f8a5c], radius: 0.5, sink: 0.06, reach: 140 },
  // Lemonade berry, toyon and coast live oak scrub.
  evergreen: { tints: [0x5f7a40, 0x6c8548, 0x567238, 0x758a50], radius: 0.95, sink: 0.16, reach: 340, shadow: true },
  hedge: { tints: [0x64883f, 0x6d9046, 0x5b7f3b], radius: 0.4, sink: 0.05, reach: 190, shadow: true },
  bloom: { tints: [0x6f8f48, 0x7c9850], radius: 0.6, sink: 0.08, reach: 210, shadow: true },
  paleBloom: { tints: [0x6f8f48, 0x7c9850, 0x8a9a6a], radius: 0.6, sink: 0.08, reach: 210, shadow: true },
  grass: { tints: [0x94966a, 0xa19a74, 0x7f8f58, 0xaaa280], radius: 0.45, sink: 0.05, reach: 140 },
  aloe: { tints: [0x7f9a6a, 0x8ba578], radius: 0.45, sink: 0.03, reach: 110 },
  iceplant: { tints: [0x7f9a4e, 0x8fa058, 0x9a8a58], radius: 0.7, sink: 0.03, reach: 150 },
  mat: { tints: [0x64823f, 0x74904c, 0x58783c, 0x8a9a64], radius: 0.6, sink: 0.05, reach: 110 },
  meadow: { tints: [0x93a45a, 0xa9aa68, 0x86994f], radius: 0.4, sink: 0.04, reach: 110 },
};

/** Tall plants keep this far from a door and its approach, low ones less. */
const DOOR_CLEAR = 3.2;
const DOOR_CELL = 16;

interface PlantTable { count: number; species: Uint8Array; x: Int16Array; z: Int16Array; size: Uint8Array; yaw: Uint8Array }
let table: PlantTable | null = null;

export async function preloadPlants(): Promise<void> {
  const data = await fetchCampus('/data/ucsd_plants.bin.gz');
  if (String.fromCharCode(...new Uint8Array(data, 0, 4)) !== 'UCP1') throw new Error('Unsupported plant file.');
  const count = new DataView(data).getUint32(4, true);
  let at = 8;
  const take = (bytes: number) => { const part = data.slice(at, at + bytes); at += bytes; return part; };
  table = {
    count, species: new Uint8Array(take(count)), x: new Int16Array(take(count * 2)), z: new Int16Array(take(count * 2)),
    size: new Uint8Array(take(count)), yaw: new Uint8Array(take(count)),
  };
}

/** Doors by grid cell, since most plants are nowhere near one. */
function doorCells(doors: readonly DoorPortalWorld[]): (x: number, z: number) => boolean {
  const cells = new Set<string>();
  for (const { worldPos: { x, z } } of doors) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) cells.add(`${Math.floor(x / DOOR_CELL) + i},${Math.floor(z / DOOR_CELL) + j}`);
  }
  return (x, z) => cells.has(`${Math.floor(x / DOOR_CELL)},${Math.floor(z / DOOR_CELL)}`);
}

const LOW = new Set<Species>(['mat', 'iceplant', 'meadow']);
const TILE_CELLS = 128;

/** Marked half-metre cells, one bit each. A Set of the same cells took 90 MB, too much for a phone. */
class CellMarks {
  private readonly tiles = new Map<number, Uint32Array>();
  private static tileOf(cx: number, cz: number): number {
    return (Math.floor(cx / TILE_CELLS) + 1024) * 2048 + Math.floor(cz / TILE_CELLS) + 1024;
  }
  add(cx: number, cz: number): void {
    const key = CellMarks.tileOf(cx, cz), mask = TILE_CELLS - 1, bit = (cz & mask) * TILE_CELLS + (cx & mask);
    let tile = this.tiles.get(key);
    if (!tile) this.tiles.set(key, tile = new Uint32Array(TILE_CELLS * TILE_CELLS / 32));
    tile[bit >> 5] |= 1 << (bit & 31);
  }
  has(cx: number, cz: number): boolean {
    const tile = this.tiles.get(CellMarks.tileOf(cx, cz)), mask = TILE_CELLS - 1, bit = (cz & mask) * TILE_CELLS + (cx & mask);
    return tile !== undefined && (tile[bit >> 5] >>> (bit & 31) & 1) === 1;
  }
  clear(): void { this.tiles.clear(); }
}

const planted = new CellMarks();
const covered = new CellMarks();
const halfMetre = (v: number) => Math.round(v * 2);

/** Whether a plant taller than ground cover fills the half-metre cell at a point. Known once the understory is built. */
export const isPlanted = (x: number, z: number): boolean => planted.has(halfMetre(x), halfMetre(z));

/** Whether ankle-high ground cover fills the cell. It can be walked through, but nobody should stand in it. */
export const isGroundCover = (x: number, z: number): boolean => covered.has(halfMetre(x), halfMetre(z));

/** Shrubs, grasses, succulents and hedges of the surveyed beds, banks and bluffs, kept clear of everything built. */
export function buildUnderstory(
  field: VegetationField,
  archetypes: ReturnType<typeof createArchetypes>,
  clearance: OutdoorClearance,
  doors: readonly DoorPortalWorld[],
  solids: SolidGrid,
  furniture: readonly ColliderBox[],
  authored: AuthoredPlants,
  laid: readonly GroundCover[],
): void {
  const rng = mulberry32(1903);
  const props = new SolidGrid(furniture);
  const nearDoor = doorCells(doors);
  const onLaid = (x: number, z: number, r: number) => laid.some((cover) => cover.liftAt(x, z) > 0 || cover.liftAt(x + r, z) > 0
    || cover.liftAt(x - r, z) > 0 || cover.liftAt(x, z + r) > 0 || cover.liftAt(x, z - r) > 0);
  const stands = SPECIES.map(() => new PlantStand());
  const tones = SPECIES.map((kind) => LOOKS[kind].tints.map((hex) => new THREE.Color(hex)));
  if (table) {
    for (let i = 0; i < table.count; i++) {
      const x = table.x[i] / 10, z = table.z[i] / 10;
      if (x < -850 && coastPlanted(x, z)) continue;
      const planted = SPECIES[table.species[i]], kind = planted === 'bloom' && Math.sin(x * 0.13) + Math.sin(z * 0.17) > 0.1 ? 'paleBloom' : planted, look = LOOKS[kind];
      const size = table.size[i] / 100, radius = look.radius * size;
      const lift = rng(), tint = rng();
      if (clearance.toPath(x, z).distance < radius + 0.08 || clearance.toBuilding(x, z) < Math.min(radius, 0.5) + 0.12) continue;
      if (isSunGodLawn(x, z) || (nearDoor(x, z) && clearance.toDoor(x, z) < (look.radius > 0.5 ? DOOR_CLEAR : 1.8))) continue;
      const y = solids.groundAt(x, z);
      // Authored plazas and beds have their own planting.
      if (y <= OCEAN_Y + 2 || solids.isCovered(x, z) || onLaid(x, z, radius * 0.8) || solids.hits(x, z, y, radius * 0.8) || props.hits(x, z, y, radius + 0.15)) continue;
      // Sit on the low side of a slope, so the downhill edge is not left hanging.
      const reach = radius * 0.7;
      const low = Math.min(y, sampleElevation(x - reach, z), sampleElevation(x + reach, z), sampleElevation(x, z - reach), sampleElevation(x, z + reach));
      const which = SPECIES.indexOf(kind);
      stands[which].add(x, Math.max(low, y - 0.35) - look.sink * size, z, table.yaw[i] / 256 * Math.PI * 2, size,
        kind === 'hedge' ? 1 : size * (0.85 + 0.3 * lift), tones[which][Math.floor(tint * look.tints.length)]);
    }
  }
  for (const { x, z } of libraryWalkHedge()) {
    stands[SPECIES.indexOf('shrub')].push({
      x, y: sampleElevation(x, z) - 0.05, z, yaw: rng() * Math.PI * 2, scaleXZ: 0.85, scaleY: 1, color: new THREE.Color(0x628a40),
    });
  }
  for (const plant of theatreBeds()) {
    if (plant.kind === 'boulder') continue;
    const { tints } = LOOKS[plant.kind];
    stands[SPECIES.indexOf(plant.kind)].push({ ...plant, yaw: plant.x * 7, scaleXZ: plant.spread, scaleY: plant.height, color: new THREE.Color(tints[Math.floor(Math.abs(plant.x * 13)) % tints.length]) });
  }
  for (const kind of Object.keys(authored) as AuthoredKind[]) stands[SPECIES.indexOf(kind)].push(...authored[kind]);
  planted.clear();
  covered.clear();
  SPECIES.forEach((kind, i) => {
    const cells = LOW.has(kind) ? covered : planted;
    stands[i].forEach((x, z, scaleXZ) => {
      const r = LOOKS[kind].radius * scaleXZ;
      for (let cx = halfMetre(x - r); cx <= halfMetre(x + r); cx++) for (let cz = halfMetre(z - r); cz <= halfMetre(z + r); cz++) cells.add(cx, cz);
    });
  });
  SPECIES.forEach((kind, i) => {
    const { shadow = false, reach } = LOOKS[kind];
    field.addLayer(archetypes[kind], stands[i], { source: `foliage:${kind}`, castShadow: shadow, tileMeters: 128, maxDistance: reach, shadowDistance: 70 });
  });
}
