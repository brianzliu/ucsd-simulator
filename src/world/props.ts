import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ColliderBox, DoorPortalWorld, PathSpec } from '../types/world';
import { geoToWorld } from './projection';
import { campusClearance, type OutdoorClearance } from './outdoorClearance';
import { createKitMaterial, scatter, solid, type Spot } from './propKit';
import { SolidGrid, SpotFinder, type GroundCover } from './spotFinder';
import { buildDisplayLight } from './districts/triton/mediaMesh';
import { buildStreetLamps } from './streetLamps';
import * as furniture from './streetFurniture';
import { mulberry32 } from './vegetation/atlas';
import survey from './outdoorSurvey.json';

export interface PropsBuildResult {
  group: THREE.Group;
  colliders: ColliderBox[];
  emissiveMaterials: THREE.MeshStandardMaterial[];
  animatedCallbacks: Array<(t: number) => void>;
}

type Mapped = Array<[number, number, string]>;

const HYDRANT_ROADS = new Set(['gilman_drive', 'gilman_drive_eastbound', 'north_torrey_pines_rd', 'north_torrey_pines_rd_northbound', 'villa_la_jolla_dr', 'voigt_drive',
  'scholars_drive_north', 'scholars_drive_south']);
/** Signs at the main decision points of the campus walks. */
const WAYFINDING: Array<[number, number]> = [
  [18, 56], [17, 226], [96, 152], [74, 13], [245, 14], [-332, 702], [-414, 242], [-358, 98], [-145, -416], [-290, -40], [-1330, 1460],
];
/** Main walks that carry a bollard row wherever they meet a road. */
const BOLLARD_WALKS = new Set(['library_walk', 'ridge_walk', 'warren_mall']);
const CANOPIES: Array<[z: number, color: number]> = [
  [122, 0x1d3f73], [127, 0x1d3f73], [140, 0x2d6fb0], [152, 0xe9e7e0], [252, 0x1d3f73], [262, 0x2d6fb0], [274, 0xd9a92f], [286, 0x1d3f73],
];
const BIKE_COLORS = [0x2e5c8a, 0x8c2f2b, 0x2b2d30, 0xd7d9da, 0x3f6f55, 0xc77b2e, 0x5a5f66];

/** Points every `step` metres on both sides of a path, just outside its edge. */
function* besidePath(path: PathSpec, step: number, gap: number): Generator<[number, number]> {
  const points = path.points.map((p) => geoToWorld(p, 0));
  let travelled = 0;
  let next = step / 2;
  let side = 1;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    for (; next < travelled + length; next += step) {
      const t = (next - travelled) / length;
      const offset = (path.widthMeters / 2 + gap) * side;
      yield [a.x + (b.x - a.x) * t - (b.z - a.z) / length * offset, a.z + (b.z - a.z) * t + (b.x - a.x) / length * offset];
      side = -side;
    }
    travelled += length;
  }
}

/** Middle of the walk to the main doors of Warren Lecture Hall, which have no portal of their own. */
const LECTURE_HALL_WALK = { worldPos: { x: 300.7, z: 29 }, worldYawRad: Math.PI };

/** Rows across a walk, about 1 m before each road it meets, with at least 1.6 m between bollards. */
function roadMouths(path: PathSpec, clearance: OutdoorClearance, solids: SolidGrid): Spot[] {
  const spots: Spot[] = [];
  const points = path.points.map((p) => geoToWorld(p, 0));
  let wasClear: boolean | undefined;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    for (let along = 0; along < length; along += 0.5) {
      const x = a.x + (b.x - a.x) * along / length;
      const z = a.z + (b.z - a.z) * along / length;
      const clear = clearance.toPath(x, z, true).distance > 1;
      if (wasClear !== undefined && clear !== wasClear) {
        const count = Math.max(2, Math.floor(path.widthMeters / 1.75));
        for (let k = 0; k < count; k++) {
          const offset = ((k + 0.5) / count - 0.5) * path.widthMeters;
          const px = x - (b.z - a.z) / length * offset;
          const pz = z + (b.x - a.x) / length * offset;
          spots.push({ x: px, y: solids.groundAt(px, pz), z: pz, yaw: 0 });
        }
      }
      wasClear = clear;
    }
  }
  return spots;
}

/** Keeps points that are at least `gap` metres from every point kept before them. */
function thin(points: Array<[number, number]>, gap: number): Array<[number, number]> {
  const kept: Array<[number, number]> = [];
  for (const [x, z] of points) if (kept.every(([kx, kz]) => Math.hypot(kx - x, kz - z) >= gap)) kept.push([x, z]);
  return kept;
}

/**
 * Street furniture. Call boxes, racks, scooters, kiosks and shuttle stops stand at their campus survey
 * positions, moved to the nearest clear ground beside paving. Everything is instanced.
 */
export function buildCampusProps(
  paths: PathSpec[], doors: readonly DoorPortalWorld[], obstacles: readonly ColliderBox[], cover?: GroundCover,
): PropsBuildResult {
  const group = new THREE.Group();
  group.name = 'ucsd_campus_props';
  const colliders: ColliderBox[] = [];
  const clearance = campusClearance(paths, doors);
  const solids = new SolidGrid(obstacles, cover);
  const finder = new SpotFinder(clearance, solids);
  const rng = mulberry32(404);

  const paint = createKitMaterial();
  const signTexture = furniture.createSignTexture();
  const signs = new THREE.MeshStandardMaterial({ map: signTexture, roughness: 0.6 });
  const screens = new THREE.MeshStandardMaterial({
    map: signTexture, emissiveMap: signTexture, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.3, roughness: 0.25,
  });
  const beacon = new THREE.MeshStandardMaterial({ color: 0x9fd0ff, emissive: new THREE.Color(0x2b84ff), emissiveIntensity: 1.2 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xa9c4cc, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.35, depthWrite: false });

  const put = (
    kind: string, item: furniture.Furniture, spots: Spot[],
    collider?: [halfW: number, height: number, halfD: number, walkable?: boolean],
    options: { faces?: THREE.Material; glow?: THREE.Material; tint?: (i: number) => number } = {},
  ): void => {
    const parts = [scatter(item.body, paint, spots, `props_${kind}`, { tint: options.tint })];
    if (item.faces) parts.push(scatter(mergeGeometries(item.faces), options.faces ?? signs, spots, `props_${kind}_faces`, { castShadow: false }));
    if (item.glow && options.glow) parts.push(scatter(item.glow, options.glow, spots, `props_${kind}_glow`, { castShadow: false }));
    for (const part of parts) {
      part.traverse((object) => { object.userData.source = `props:${kind}`; });
      group.add(part);
    }
    if (collider) spots.forEach((spot, i) => colliders.push(solid(spot, `${kind}_${i}`, kind, ...collider)));
  };
  const claimAll = (points: Iterable<readonly [number, number, ...unknown[]]>, radius: number, reach: number, openGround = false): Spot[] => {
    const spots: Spot[] = [];
    for (const [x, z] of points) {
      const spot = finder.claim(x, z, radius, { reach, openGround });
      if (spot) spots.push(spot);
    }
    return spots;
  };

  // Mapped objects claim ground first; the inferred ones fill in around them.
  put('emergency_phone', furniture.emergencyTower(), claimAll(survey.callBoxes as Mapped, 0.35, 9), [0.15, 2.7, 0.15], { glow: beacon });
  put('digital_kiosk', furniture.digitalKiosk(), claimAll(survey.kiosks as Mapped, 0.65, 9), [0.52, 2.3, 0.2], { faces: screens });

  const stops = (survey.shuttleStops as Mapped).filter(([, , name]) => Number(/Stop ID (\d+)/.exec(name)?.[1] ?? 999) <= 188);
  const shelters = claimAll(stops, 1.9, 12, true);
  put('bus_shelter', furniture.busShelter(), shelters, undefined, { glow: glass });
  shelters.forEach((spot, i) => {
    // Only the back wall and bench are solid, so riders can walk in under the roof.
    const back: Spot = { ...spot, x: spot.x - Math.sin(spot.yaw) * 0.5, z: spot.z - Math.cos(spot.yaw) * 0.5 };
    colliders.push(solid(back, `bus_shelter_${i}`, 'bus_shelter', 1.75, 2.5, 0.16));
  });
  put('shuttle_sign', furniture.stopSign(), claimAll(shelters.map(({ x, z }) => [x, z] as const), 0.3, 6), [0.06, 2.7, 0.06]);

  // The racks of Solis Hall stand along its west wall, in districts/marshall/solisGrounds.ts.
  // The survey maps the rack of the Spanos centre in the middle of the building. It stands on the patio, off the narrow walk along the east side.
  const racks = claimAll((survey.bikeRacks as Mapped).filter(([, , place]) => place !== 'Solis Hall')
    .map((rack) => rack[2] === 'Spanos Athletic Performance Center' ? [-274.4, -996.5, rack[2]] as const : rack), 1.45, 14);
  put('bike_rack', furniture.bikeRack(), racks, [1.3, 0.85, 0.35]);
  const bikes: Spot[] = [];
  for (const rack of racks) {
    for (let i = 0; i < 4; i++) {
      if (rng() > 0.42) continue;
      const along = (i - 1.5) * furniture.RACK_PITCH + 0.12;
      const x = rack.x + Math.cos(rack.yaw) * along;
      const z = rack.z - Math.sin(rack.yaw) * along;
      bikes.push({ x, y: solids.groundAt(x, z), z, yaw: rack.yaw + (rng() < 0.5 ? Math.PI : 0) + (rng() - 0.5) * 0.12 });
    }
  }
  put('bicycle', furniture.bicycle(), bikes, undefined, { tint: (i) => BIKE_COLORS[(i * 5) % BIKE_COLORS.length] });

  const scooters: Spot[] = [];
  for (const hub of claimAll(survey.scooterHubs as Mapped, 1.3, 9)) {
    for (let i = 0; i < 4; i++) {
      const along = (i - 1.5) * 0.52;
      const x = hub.x + Math.cos(hub.yaw) * along;
      const z = hub.z - Math.sin(hub.yaw) * along;
      scooters.push({ x, y: solids.groundAt(x, z), z, yaw: hub.yaw + 0.25 + (rng() - 0.5) * 0.12 });
    }
  }
  put('share_scooter', furniture.scooter(), scooters, [0.1, 1, 0.45]);

  // Library Walk: tabling along the east edge of the paving, the newsstand and the Center Hall umbrellas.
  const walkTables: Spot[] = [];
  const tableColors: number[] = [];
  for (const [z, color] of CANOPIES) {
    const spot = finder.claim(14.2, z, 1.65, { reach: 3, yaw: -Math.PI / 2 });
    if (!spot) continue;
    walkTables.push(spot);
    tableColors.push(color);
  }
  put('tabling_canopy', furniture.tablingCanopy(), walkTables, undefined, { tint: (i) => tableColors[i] });
  walkTables.forEach((spot, i) => {
    const table: Spot = { ...spot, x: spot.x + Math.sin(spot.yaw) * 0.7, z: spot.z + Math.cos(spot.yaw) * 0.7 };
    colliders.push(solid(table, `tabling_table_${i}`, 'tabling_canopy', 0.92, 0.75, 0.38));
  });
  put('news_kiosk', furniture.newsKiosk(), claimAll([[16.5, 201]], 0.7, 6), [0.5, 2.1, 0.5]);
  put('umbrella_table', furniture.umbrellaTable(), claimAll([[17, 378], [17, 384], [17, 236]], 1.4, 5), [0.45, 0.75, 0.45]);

  put('wayfinding_sign', furniture.wayfindingSign(), claimAll(WAYFINDING, 0.55, 9), [0.45, 2, 0.2]);

  // Authored plazas bring their own benches, so the inferred ones stay off their decks.
  // To one side of a door, so nothing lands in the straight walk up to it.
  const besideDoor = ({ spec, worldPos, worldYawRad }: DoorPortalWorld): [number, number] => {
    // Bins to the right of these doors would hide the building's name.
    const side = spec.buildingId === 'cog_sci_building' || spec.buildingId === 'osm_center_for_magnetic_recording_resear_31817156' ? -4.5 : 4;
    return [worldPos.x + Math.cos(worldYawRad) * side, worldPos.z - Math.sin(worldYawRad) * side];
  };
  // Bins stand near main entrances and benches along the wider walks. Neither layer is mapped by the campus survey.
  put('waste_bins', furniture.twinBin(), claimAll(thin([[15.5, 150], [15.5, 182], [15.5, 300], ...doors.map(besideDoor)], 60), 0.8, 9), [0.68, 1.2, 0.32]);
  const walks = paths.filter((path) => path.surface !== 'asphalt' && !path.isElevatedTrack && !path.stairs && path.widthMeters >= 3.5);
  // Walks that run side by side, or past a plaza's own benches, would otherwise set one bench behind another.
  const seats = obstacles.filter(({ id }) => id.includes('bench')).map(({ cx, cz }) => [cx, cz]);
  const aloneAsSeat = (x: number, z: number) => {
    if (seats.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 9)) return false;
    seats.push([x, z]);
    return true;
  };
  // A walk that ends at a door can put its bench on the paving in front of it: such a bench moves out to the side.
  const outOfApproach = ([x, z]: [number, number]): [number, number] => {
    for (const { worldPos, worldYawRad: yaw } of [...doors, LECTURE_HALL_WALK]) {
      const dx = x - worldPos.x, dz = z - worldPos.z, ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw), aside = dx * Math.cos(yaw) - dz * Math.sin(yaw);
      if (ahead < 0 || ahead > 16 || Math.abs(aside) > 3.4) continue;
      const shift = (aside < 0 ? -4 : 4) - aside;
      return [x + Math.cos(yaw) * shift, z - Math.sin(yaw) * shift];
    }
    return [x, z];
  };
  put('bench', furniture.bench(), claimAll(walks.flatMap((path) => [...besidePath(path, 46, 1.15)]).map(outOfApproach).filter(([x, z]) => !solids.isDeck(x, z) && aloneAsSeat(x, z)), 0.95, 1.5), [0.88, 0.46, 0.28, true]);
  const roads = paths.filter((path) => HYDRANT_ROADS.has(path.id));
  put('hydrant', furniture.hydrant(), claimAll(roads.flatMap((path) => [...besidePath(path, 120, 1.2)]), 0.3, 3), [0.15, 0.7, 0.15]);

  const bollards = paths.filter((path) => BOLLARD_WALKS.has(path.id)).flatMap((path) => roadMouths(path, clearance, solids))
    .filter(({ x, z }) => clearance.toPath(x, z, true).distance > 0.3 && clearance.toBuilding(x, z) > 1.2 && clearance.toDoor(x, z) > 2.5);
  put('bollard', furniture.bollard(), bollards, [0.07, 0.95, 0.07]);

  const lamps = buildStreetLamps(paths, clearance, solids);
  group.add(lamps.group);
  colliders.push(...lamps.colliders);
  group.add(buildDisplayLight((x, z) => solids.groundAt(x, z)));

  return {
    group,
    colliders,
    emissiveMaterials: [screens, lamps.lensMaterial],
    animatedCallbacks: [pulse(beacon), lamps.animate],
  };
}

/** Kept apart from the build: a function made in there would hold on to its grids of buildings and colliders during the game. */
function pulse(beacon: THREE.MeshStandardMaterial): (t: number) => void {
  return (t) => { beacon.emissiveIntensity = 1.1 + 0.7 * Math.sin(t * 3.2); };
}
