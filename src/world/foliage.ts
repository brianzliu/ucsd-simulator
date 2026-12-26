import { isSunGodLawn } from './sunGodLawn';
import { onWestSteps } from './priceCenter/plaza';
import { isNorthCampusCorridor } from './northCampusSpines';
import { NORTH_CAMPUS_GROVES } from './northCampusLandscape';
import { corridorBuildingRings, distanceToRing, pointInRing } from './northCampusClearance';
import athleticTrace from './buildingMeshes/northCampusTrace.json';
import * as THREE from 'three';
import { campusClearance } from './outdoorClearance';
import { SolidGrid, type GroundCover } from './spotFinder';
import { addCoastPlants } from './coast/plants';
import { buildUnderstory } from './understory';
import { createArchetypes, type ArchetypeId } from './vegetation/archetypes';
import { createPlantTextures, mulberry32 } from './vegetation/atlas';
import type { AuthoredPlants } from './vegetation/authoredPlants';
import { VegetationField, type PlantInstance } from './vegetation/field';
import type {
  BuildingSpec,
  ColliderBox,
  DoorPortalWorld,
  GroveSpec,
  PathSpec,
} from '../types/world';
import { geoToWorld, worldToGeo } from './projection';
import { OCEAN_Y, sampleElevation } from './terrain';
import { BUILDINGS } from './campusData';
import { onSportsCourt } from './sportsCourts';
import { sampleSatelliteCanopy } from './satelliteCanopyData';
import { CENTRAL_LANDSCAPE_BOUNDS, CENTRAL_MAPPED_TREES } from './centralLandscapeData';
import tritonSurvey from './tritonCenterSurvey.json';
import seventhSurvey from './seventhSurvey.json';

/** A tree planted by a district module, which also owns its trunk collider. Species is the common name. */
export interface AuthoredTree { x: number; z: number; species: string; heightM: number }

export interface FoliageBuildResult {
  group: THREE.Group;
  colliders: ColliderBox[];
  /** Plants the beds and banks. Call it once the street furniture stands, so shrubs keep clear of it. */
  plantUnderstory(furniture: readonly ColliderBox[], authored: AuthoredPlants, laid: readonly GroundCover[]): void;
}

export interface TreeSpeciesSpec {
  id: string;
  common: string;
  botanical: string;
  archetype: 'eucalyptus' | 'pine' | 'palm' | 'broadleaf' | 'weeping' | 'flowering';
  defaultH: number;
  defaultR: number;
  colors: string[];
}

export interface TreeInventoryPayload {
  generatedAt: string;
  sources: string[];
  totalTrees: number;
  sourceCounts: { ucsdInventory: number; osmMapped: number; canopyLidar: number };
  speciesCounts: Record<string, number>;
  species: TreeSpeciesSpec[];
  /** Packed tuples: [x, z, heightM, crownRadiusM, speciesIdx, sourceCode] */
  trees: Array<[number, number, number, number, number, number]>;
}

let loadedTreeInventory: TreeInventoryPayload | null = null;

export function setTreeInventoryData(data: TreeInventoryPayload | null): void {
  loadedTreeInventory = data;
}

export function getTreeInventoryData(): TreeInventoryPayload | null {
  return loadedTreeInventory;
}

export function findNearestTree(
  x: number,
  z: number,
  maxRadius = 24
): { x: number; z: number; heightMeters: number; commonName: string; botanicalName: string } | null {
  if (!loadedTreeInventory) return null;
  let bestDist2 = maxRadius * maxRadius;
  let best: [number, number, number, number, number, number] | null = null;
  for (const t of loadedTreeInventory.trees) {
    const dx = t[0] - x;
    const dz = t[1] - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDist2 && !isSunGodLawn(t[0], t[1])) {
      bestDist2 = d2;
      best = t;
    }
  }
  if (!best) return null;
  const sp = loadedTreeInventory.species[best[4]];
  return {
    x: best[0],
    z: best[1],
    heightMeters: best[2],
    commonName: sp?.common ?? 'Campus Tree',
    botanicalName: sp?.botanical ?? 'Unknown',
  };
}

interface BuildingFootprint {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  cos: number;
  sin: number;
}

interface PathSegment2D {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  halfWidth: number;
}

function buildExclusionZones(
  buildings: BuildingSpec[],
  paths: PathSpec[]
): { footprints: BuildingFootprint[]; segments: PathSegment2D[] } {
  const footprints: BuildingFootprint[] = buildings.map((b) => {
    const wp = geoToWorld(b.coord, 0);
    const rad = THREE.MathUtils.degToRad(b.rotationDeg);
    return {
      cx: wp.x,
      cz: wp.z,
      halfW: b.width * 0.5 + 4.5,
      halfD: b.depth * 0.5 + 4.5,
      cos: Math.cos(rad),
      sin: Math.sin(rad),
    };
  });

  const segments: PathSegment2D[] = [];
  for (const path of paths) {
    for (let i = 0; i < path.points.length - 1; i++) {
      const a = geoToWorld(path.points[i], 0);
      const b = geoToWorld(path.points[i + 1], 0);
      segments.push({
        ax: a.x,
        az: a.z,
        bx: b.x,
        bz: b.z,
        halfWidth: path.widthMeters * 0.5 + 2.8,
      });
    }
  }

  return { footprints, segments };
}

function isBlockedByCampus(
  x: number,
  z: number,
  footprints: BuildingFootprint[],
  segments: PathSegment2D[]
): boolean {
  // Keep Geisel Plaza apron clear
  if (Math.abs(x) < 52 && Math.abs(z) < 52) return true;

  for (let i = 0; i < footprints.length; i++) {
    const f = footprints[i];
    const dx = x - f.cx;
    const dz = z - f.cz;
    const lx = dx * f.cos - dz * f.sin;
    const lz = dx * f.sin + dz * f.cos;
    if (Math.abs(lx) < f.halfW && Math.abs(lz) < f.halfD) {
      return true;
    }
  }

  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    const vx = s.bx - s.ax;
    const vz = s.bz - s.az;
    const wx = x - s.ax;
    const wz = z - s.az;
    const lenSq = vx * vx + vz * vz;
    const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq)) : 0;
    const px = s.ax + t * vx;
    const pz = s.az + t * vz;
    if (Math.hypot(x - px, z - pz) < s.halfWidth) {
      return true;
    }
  }

  return false;
}

interface TreePlacement {
  x: number;
  y: number;
  z: number;
  height: number;
  crownRadius?: number;
  leanX: number;
  leanZ: number;
  yaw: number;
  hueShift: number;
  /** Species id from public/data/ucsd_trees.json. */
  species?: string;
  broadleaf?: boolean;
  /** The district module that planted it owns the trunk collider. */
  authored?: boolean;
}

interface SpeciesLook {
  shapes: ArchetypeId[];
  /** Leaf tints, chosen per tree. */
  leaves: number[];
  /** Widest crown radius as a share of height. Canopy masks merge neighbouring crowns on short trees. */
  spread: number;
  bloom?: number;
}

const GUM_SHAPES: ArchetypeId[] = ['gumTall', 'gumForked', 'gumTall'];
const SPECIES_LOOKS: Record<string, SpeciesLook> = {
  sugar_gum: { shapes: GUM_SHAPES, leaves: [0xa9b283, 0x9cab7c, 0xb3ae84, 0xb3a97f, 0xa3b38a], spread: 0.29 },
  lemon_scented_gum: { shapes: ['gumLemon'], leaves: [0xb3c090, 0xa6b688, 0xbcc397], spread: 0.26 },
  torrey_pine: { shapes: ['pineBroad', 'pineLeaning'], leaves: [0x8b9b68, 0x98a26f, 0x7f9062], spread: 0.5 },
  california_sycamore: { shapes: ['broadUpright'], leaves: [0x8fae66, 0x86a55f, 0x9ab56e], spread: 0.42 },
  chinese_elm: { shapes: ['broadSpreading'], leaves: [0x8ba568, 0x819c60, 0x95ab70], spread: 0.55 },
  brisbane_box: { shapes: ['broadUpright'], leaves: [0x76915a, 0x809b62, 0x6d8854], spread: 0.4 },
  sydney_golden_wattle: { shapes: ['broadSpreading'], leaves: [0x8c9a5c, 0x7f8f54, 0x98a263], spread: 0.45, bloom: 0xd9bc4a },
  carrotwood: { shapes: ['broadSpreading'], leaves: [0x5f8742, 0x6b924a], spread: 0.55 },
  indian_laurel_fig: { shapes: ['broadSpreading'], leaves: [0x547a3c, 0x5f8544], spread: 0.55 },
  valley_oak: { shapes: ['broadSpreading'], leaves: [0x74894f, 0x7f9357, 0x687e47], spread: 0.5 },
  mexican_fan_palm: { shapes: ['fanPalm'], leaves: [0x84a052, 0x789548], spread: 0.25 },
  jacaranda: { shapes: ['broadSpreading'], leaves: [0x83a35c, 0x90ac68], spread: 0.45, bloom: 0x9a86cf },
  coral_tree: { shapes: ['broadSpreading'], leaves: [0x829c62, 0x779159], spread: 0.45, bloom: 0xe0583a },
};

function insideCentralInventory(x: number, z: number): boolean {
  const { lat, lon } = worldToGeo(x, z);
  const { minLat, minLon, maxLat, maxLon } = CENTRAL_LANDSCAPE_BOUNDS;
  return lat >= minLat && lat <= maxLat && lon >= minLon && lon <= maxLon;
}

const CLEAR_PLAYING_SURFACES = new Set([
  'RIMAC turf perimeter', 'track exterior', 'north tennis enclosure', 'south tennis enclosure',
]);
const playingSurfaces = athleticTrace.rimac.photoFeatures.fields
  .filter(({ name }) => CLEAR_PLAYING_SURFACES.has(name))
  .map(({ points }) => points.map(([x, z]): [number, number] => [x, z]));

function isOnPlayingSurface(x: number, z: number): boolean {
  return onSportsCourt(x, z) || (x > -420 && x < -102 && z > -1065 && z < -513 &&
    playingSurfaces.some((ring) => pointInRing(x, z, ring)));
}

/** Builds the surveyed campus trees and prepares the understory. */
export function buildCampusFoliage(
  groves: GroveSpec[],
  paths: PathSpec[],
  doors: readonly DoorPortalWorld[],
  authoredTrees: readonly AuthoredTree[] = [],
  obstacles: readonly ColliderBox[] = [],
  cover?: GroundCover,
): FoliageBuildResult {
  const group = new THREE.Group();
  group.name = 'ucsd_foliage';
  const colliders: ColliderBox[] = [];

  const { footprints, segments } = buildExclusionZones(BUILDINGS, paths);
  const rng = mulberry32(1964);
  const clearance = campusClearance(paths, doors);

  const eucalyptusTrees: TreePlacement[] = [];
  const torreyPines: TreePlacement[] = [];
  const palms: TreePlacement[] = [];

  const tritonCleared = tritonSurvey.surroundings.clearTrees;
  const isWarrenClearedZone = (x: number, z: number): boolean => {
    // Keep trees out of CMRR, Powell Lab, WLH outer shell, HDSI, and the sunlit Warren Mall lawns.
    const inCmrr = x >= 169 && x <= 238 && z >= 29 && z <= 90;
    const inPowell = x >= 242 && x <= 264 && z >= 34 && z <= 74;
    const inWlhShell =
      x >= 275 && x <= 344 && z >= 25 && z <= 105 &&
      !(x >= 315 && x <= 326.5 && z >= 46.5 && z <= 73);
    const inHdsi = x >= 344 && x <= 388 && z >= 31 && z <= 103;
    const inNorthLawn = x >= 214 && x <= 273 && z >= -2 && z <= 10;
    const inCheckerLawns = x >= 273 && x <= 299 && z >= -1.5 && z <= 25;
    const inCmrrLawn = x >= 182 && x <= 235 && z >= 18 && z <= 29.5;
    return inCmrr || inPowell || inWlhShell || inHdsi || inNorthLawn || inCheckerLawns || inCmrrLawn;
  };

  if (loadedTreeInventory && loadedTreeInventory.trees.length > 0) {
    // Aerial/canopy estimates can land on narrow mapped sidewalks. Keep
    // surveyed trees unless their trunk is directly inside a principal route.
    const northernPaths = paths.filter((path) => !path.isElevatedTrack).flatMap((path) => {
      const points = path.points.map((p) => geoToWorld(p));
      const principal = path.stairs || path.crossing || path.surface === 'asphalt' || path.id === 'ridge_walk';
      return points.slice(1).flatMap((b, i) => {
        const a = points[i];
        return isNorthCampusCorridor(a.x, a.z) || isNorthCampusCorridor(b.x, b.z)
          ? [{ a, b, principal, halfWidth: path.widthMeters / 2 }] : [];
      });
    });
    const buildingRings = corridorBuildingRings(BUILDINGS);
    const ringBounds = buildingRings.map((ring) => ({
      minX: Math.min(...ring.map(([x]) => x)), maxX: Math.max(...ring.map(([x]) => x)),
      minZ: Math.min(...ring.map(([, z]) => z)), maxZ: Math.max(...ring.map(([, z]) => z)),
    }));
    const insideBuilding = (x: number, z: number, margin: number): boolean =>
      buildingRings.some((ring, i) => {
        const b = ringBounds[i];
        if (x < b.minX - margin || x > b.maxX + margin || z < b.minZ - margin || z > b.maxZ + margin) return false;
        return pointInRing(x, z, ring) || (margin > 0 && distanceToRing(x, z, ring) < margin);
      });
    const corridorTrees: Array<{ x: number; z: number; sp: number }> = [];
    for (let i = 0; i < loadedTreeInventory.trees.length; i++) {
      const [tx, tz, th, tr, spIdx, source] = loadedTreeInventory.trees[i];
      if (isWarrenClearedZone(tx, tz) || isOnPlayingSurface(tx, tz) || onWestSteps(tx, tz)) continue;
      // Crowns seen from the air may predate the grounds that the district modules lay out.
      if (source === 2 && cover?.liftAt(tx, tz)) continue;
      // Stale pre-construction trunks that now stand in the Triton Center plaza, terrace or buildings.
      if (tritonCleared.some(([cx, cz]) => Math.abs(cx - tx) < 0.05 && Math.abs(cz - tz) < 0.05)) continue;
      // A trunk standing inside a modelled facade is a placement error.
      if (isNorthCampusCorridor(tx, tz) && insideBuilding(tx, tz, 0.4)) continue;
      if (isNorthCampusCorridor(tx, tz)) corridorTrees.push({ x: tx, z: tz, sp: spIdx });
      if (isNorthCampusCorridor(tx, tz) && northernPaths.some(({ a, b, principal, halfWidth }) => {
        if (source !== 2 && !principal) return false;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const t = THREE.MathUtils.clamp(((tx - a.x) * dx + (tz - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        const distance = Math.hypot(tx - a.x - dx * t, tz - a.z - dz * t);
        return distance < halfWidth + (source === 2 ? 0.22 : -0.38);
      })) continue;
      const ty = sampleElevation(tx, tz);
      if (ty <= OCEAN_Y + 0.6) continue;
      // Trunks standing in a modelled building or its doorway are survey conflicts.
      if (clearance.toBuilding(tx, tz) < 0.45 || clearance.toDoor(tx, tz) < 1.2) continue;
      const sp = loadedTreeInventory.species[spIdx];
      const arch = sp?.archetype ?? 'eucalyptus';
      const inWarrenMall = tx >= 165 && tx <= 410 && tz >= -115 && tz <= 115;
      const item: TreePlacement = {
        x: tx,
        y: ty,
        z: tz,
        height: inWarrenMall ? Math.min(th, 13.5) : th,
        crownRadius: inWarrenMall ? tr * 0.62 : tr,
        leanX: (rng() - 0.5) * 0.08,
        leanZ: (rng() - 0.5) * 0.08,
        yaw: rng() * Math.PI * 2,
        hueShift: rng(),
        broadleaf: arch === 'broadleaf' || arch === 'weeping' || arch === 'flowering',
        species: sp?.id,
      };
      if (arch === 'pine') torreyPines.push(item);
      else if (arch === 'palm') palms.push(item);
      else eucalyptusTrees.push(item);
    }

    // Planted groves mapped in OSM (natural=wood) that the survey and canopy
    // masks leave nearly bare: fill them on a jittered grid with the species
    // growing nearest, keeping clear of facades, ribbons and existing trunks.
    {
      const cells = new Map<string, Array<{ x: number; z: number; sp: number }>>();
      const CELL = 12;
      const cellKey = (x: number, z: number) => `${Math.floor(x / CELL)}/${Math.floor(z / CELL)}`;
      for (const t of corridorTrees) {
        const key = cellKey(t.x, t.z);
        const bucket = cells.get(key);
        if (bucket) bucket.push(t);
        else cells.set(key, [t]);
      }
      const near = (x: number, z: number, r: number) => {
        const out: Array<{ x: number; z: number; sp: number }> = [];
        const reach = Math.ceil(r / CELL);
        const cx = Math.floor(x / CELL);
        const cz = Math.floor(z / CELL);
        for (let dx = -reach; dx <= reach; dx++) {
          for (let dz = -reach; dz <= reach; dz++) {
            for (const t of cells.get(`${cx + dx}/${cz + dz}`) ?? []) {
              if (Math.hypot(t.x - x, t.z - z) <= r) out.push(t);
            }
          }
        }
        return out;
      };
      const speciesCount = loadedTreeInventory.species.length;
      const globalCount = new Array<number>(speciesCount).fill(0);
      for (const t of corridorTrees) globalCount[t.sp]++;
      const commonSpecies = globalCount.indexOf(Math.max(...globalCount));
      const growRng = mulberry32(8157);
      const blockedAt = (x: number, z: number): boolean =>
        insideBuilding(x, z, 1.6) ||
        northernPaths.some(({ a, b, halfWidth }) => {
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const t = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
          return Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < halfWidth + 1.3;
        });
      const plant = (x: number, z: number) => {
        const ty = sampleElevation(x, z);
        if (ty <= OCEAN_Y + 0.6 || isWarrenClearedZone(x, z) || isOnPlayingSurface(x, z)) return;
        if (near(x, z, 4.2).length || blockedAt(x, z)) return;
        const neighbours = near(x, z, 40);
        const spIdx = neighbours.length
          ? neighbours[Math.floor(growRng() * neighbours.length)].sp : commonSpecies;
        const sp = loadedTreeInventory!.species[spIdx];
        const arch = sp.archetype;
        const scale = 0.8 + growRng() * 0.4;
        const item: TreePlacement = {
          x, y: ty, z,
          height: sp.defaultH * scale,
          crownRadius: sp.defaultR * (0.8 + growRng() * 0.35),
          leanX: (growRng() - 0.5) * 0.08,
          leanZ: (growRng() - 0.5) * 0.08,
          yaw: growRng() * Math.PI * 2,
          hueShift: growRng(),
          broadleaf: arch === 'broadleaf' || arch === 'weeping' || arch === 'flowering',
          species: sp.id,
        };
        if (arch === 'pine') torreyPines.push(item);
        else if (arch === 'palm') palms.push(item);
        else eucalyptusTrees.push(item);
        const placed = { x, z, sp: spIdx };
        const key = cellKey(x, z);
        const bucket = cells.get(key);
        if (bucket) bucket.push(placed);
        else cells.set(key, [placed]);
      };
      for (const grove of NORTH_CAMPUS_GROVES) {
        const ring = grove.map(([x, z]) => [x, z] as [number, number]);
        const xs = ring.map(([x]) => x);
        const zs = ring.map(([, z]) => z);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minZ = Math.min(...zs);
        const maxZ = Math.max(...zs);
        if (!pointInRing((minX + maxX) / 2, (minZ + maxZ) / 2, ring) && maxX - minX < 7 && maxZ - minZ < 7) {
          plant(ring.reduce((s, [x]) => s + x, 0) / ring.length, ring.reduce((s, [, z]) => s + z, 0) / ring.length);
          continue;
        }
        const SPACING = 7;
        for (let x = minX + SPACING / 2; x < maxX; x += SPACING) {
          for (let z = minZ + SPACING / 2; z < maxZ; z += SPACING) {
            const px = x + (growRng() - 0.5) * 4;
            const pz = z + (growRng() - 0.5) * 4;
            if (pointInRing(px, pz, ring) && distanceToRing(px, pz, ring) > 0.8) plant(px, pz);
          }
        }
      }
    }

    // Photo-referenced accent trees in Warren Mall & inside WLH's interior courtyard (Photos 0, 1, 5)
    const warrenAccentTrees: Array<[number, number, number, number]> = [
      [229.0, 31.0, 6.8, 1.35],
      [238.5, 29.8, 7.0, 1.35],
      [264.8, 30.8, 7.8, 1.55],
      [268.2, 44.5, 8.6, 1.8],
      [157.5, 34.5, 7.8, 1.7],
      [148.5, 42.5, 8.4, 1.9],
      [319.5, 54.0, 7.4, 1.6],
      [322.2, 65.5, 7.9, 1.7],
    ];
    for (const [tx, tz, th, cr] of warrenAccentTrees) {
      eucalyptusTrees.push({
        x: tx,
        y: sampleElevation(tx, tz),
        z: tz,
        height: th,
        crownRadius: cr,
        leanX: (rng() - 0.5) * 0.05,
        leanZ: (rng() - 0.5) * 0.05,
        yaw: rng() * Math.PI * 2,
        hueShift: rng(),
        broadleaf: true,
      });
    }
  } else {
    for (let g = 0; g < groves.length; g++) {
      const grove = groves[g];
      const center = geoToWorld(grove.center, 0);
      let placed = 0;
      let attempts = 0;

      while (placed < grove.count && attempts < grove.count * 6) {
        attempts++;
        const angle = rng() * Math.PI * 2;
        const dist = Math.sqrt(rng()) * grove.radiusMeters;
        const x = center.x + Math.cos(angle) * dist;
        const z = center.z + Math.sin(angle) * dist;
        const y = sampleElevation(x, z);

        if (y <= OCEAN_Y + 0.8) continue;
        if (isBlockedByCampus(x, z, footprints, segments)) continue;

        const item: TreePlacement = {
          x,
          y,
          z,
          height:
            grove.kind === 'eucalyptus'
              ? 14 + rng() * 11
              : grove.kind === 'torrey_pine'
              ? 9 + rng() * 6
              : 10 + rng() * 5,
          leanX: (rng() - 0.5) * 0.12,
          leanZ: (rng() - 0.5) * 0.12,
          yaw: rng() * Math.PI * 2,
          hueShift: rng(),
        };

        if (insideCentralInventory(x, z) || isOnPlayingSurface(x, z)) continue;
        if (grove.kind === 'eucalyptus') eucalyptusTrees.push(item);
        else if (grove.kind === 'torrey_pine') torreyPines.push(item);
        else palms.push(item);

        placed++;
      }
    }

    // Satellite-derived NAIP canopy sampling across campus canyons, groves & coastal slopes
    const satCandidates: Array<{ x: number; z: number; density: number }> = [];
    for (let gx = -1520; gx <= 1240; gx += 26) {
      for (let gz = -940; gz <= 1720; gz += 26) {
        const x = gx + (rng() - 0.5) * 20;
        const z = gz + (rng() - 0.5) * 20;
        const density = sampleSatelliteCanopy(x, z);
        if (density >= 0.24 && rng() < density * 1.1) {
          satCandidates.push({ x, z, density });
        }
      }
    }
    let satAdded = 0;
    for (let i = 0; i < satCandidates.length && satAdded < 480; i++) {
      const { x, z, density } = satCandidates[i];
      if (insideCentralInventory(x, z) || isOnPlayingSurface(x, z)) continue;
      const y = sampleElevation(x, z);
      if (y <= OCEAN_Y + 2.5) continue;
      if (isBlockedByCampus(x, z, footprints, segments)) continue;

      const isCoastal = x < -760 && y < OCEAN_Y + 85;
      const kind: GroveSpec['kind'] = isCoastal
        ? y < OCEAN_Y + 18 && rng() < 0.35
          ? 'palm'
          : 'torrey_pine'
        : 'eucalyptus';

      const scaleBoost = 0.85 + density * 0.35;
      const item: TreePlacement = {
        x,
        y,
        z,
        height:
          (kind === 'eucalyptus'
            ? 13 + rng() * 10
            : kind === 'torrey_pine'
            ? 8.5 + rng() * 5.5
            : 10 + rng() * 4.5) * scaleBoost,
        leanX: (rng() - 0.5) * 0.12,
        leanZ: (rng() - 0.5) * 0.12,
        yaw: rng() * Math.PI * 2,
        hueShift: rng(),
      };

      if (kind === 'eucalyptus') eucalyptusTrees.push(item);
      else if (kind === 'torrey_pine') torreyPines.push(item);
      else palms.push(item);
      satAdded++;
    }

    // Catalogued campus trees use their published positions. The seed only varies size and canopy.
    const inventoryRandom = mulberry32(1983);
    for (const [lat, lon, species] of CENTRAL_MAPPED_TREES) {
      const { x, z } = geoToWorld({ lat, lon });
      const broadleaf = species === 'elm';
      const placement = {
        x, z, y: sampleElevation(x, z), broadleaf,
        height: species === 'eucalyptus' ? 15 + inventoryRandom() * 10 : 8 + inventoryRandom() * 5,
        leanX: (inventoryRandom() - 0.5) * 0.05,
        leanZ: (inventoryRandom() - 0.5) * 0.05,
        yaw: inventoryRandom() * Math.PI * 2,
        hueShift: inventoryRandom(),
      };
      if (species === 'torrey_pine') torreyPines.push(placement);
      else eucalyptusTrees.push(placement);
    }

    // Accent California Fan Palms outside the surveyed central-courtyard area.
    const accentPalmCoords: Array<[number, number]> = [
      [-205, 255], [-248, 255], [-305, 702], [-358, 702],
    ];
    for (const [px, pz] of accentPalmCoords) {
      const py = sampleElevation(px, pz);
      palms.push({
        x: px,
        y: py,
        z: pz,
        height: 11 + rng() * 3,
        leanX: (rng() - 0.5) * 0.08,
        leanZ: (rng() - 0.5) * 0.08,
        yaw: rng() * Math.PI * 2,
        hueShift: rng(),
      });
    }
  }

  for (const tree of [...tritonSurvey.surroundings.newTrees, ...seventhSurvey.surroundings.trees, ...authoredTrees]) {
    const species = tree.species.toLowerCase().replaceAll(' ', '_');
    (species === 'torrey_pine' ? torreyPines : eucalyptusTrees).push({
      x: tree.x, y: sampleElevation(tree.x, tree.z), z: tree.z, height: tree.heightM, species,
      leanX: 0, leanZ: 0, yaw: rng() * Math.PI * 2, hueShift: rng(), authored: true,
    });
  }

  for (const trees of [eucalyptusTrees, torreyPines, palms]) {
    let kept = 0;
    for (const tree of trees) {
      if (!isSunGodLawn(tree.x, tree.z)) trees[kept++] = tree;
    }
    trees.length = kept;
  }

  // ======================== TREES ========================
  const textures = createPlantTextures();
  const field = new VegetationField(textures);
  // Low plants need their relief only within a few steps.
  const lowField = new VegetationField(textures, 38, 'campus_understory');
  const archetypes = createArchetypes();
  const stands = new Map<ArchetypeId, { plants: PlantInstance[]; source: string }>();
  const blossoms: PlantInstance[] = [];
  // A few surveyed points are crown centres that overhang paving. Their trunks move to the nearest edge.
  const clearPaving = (t: TreePlacement): boolean => {
    for (let step = 0; step < 3; step++) {
      const { distance, yaw } = clearance.toPath(t.x, t.z);
      if (distance >= 0.2) return step === 0 || (clearance.toBuilding(t.x, t.z) > 0.6 && clearance.toDoor(t.x, t.z) > 1.2);
      if (distance < -4) return false;
      t.x -= Math.sin(yaw) * (0.35 - distance);
      t.z -= Math.cos(yaw) * (0.35 - distance);
      t.y = sampleElevation(t.x, t.z);
    }
    return false;
  };
  const solids = new SolidGrid(obstacles, cover);
  // Planters are lower than this, so a trunk inside anything taller stands in a wall, a stair or a basin.
  const insideSolid = (t: TreePlacement): boolean => solids.hits(t.x, t.z, t.y + 0.9, 0);
  const place = (trees: TreePlacement[], fallback: string, source: string, trunkId: string, tag: string): void => {
    trees.filter((t) => t.authored || (clearPaving(t) && !insideSolid(t))).forEach((t, i) => {
      const species = t.species ?? (t.broadleaf ? 'chinese_elm' : fallback);
      const look = SPECIES_LOOKS[species] ?? SPECIES_LOOKS.sugar_gum;
      const pick = Math.floor(t.hueShift * 9973);
      const id = look.shapes[pick % look.shapes.length];
      const shape = archetypes[id];
      // Surveyed crowns are pruned back from walls. A tree against a facade keeps at least half its spread.
      const surveyed = Math.min(t.crownRadius ?? shape.crown * Math.sqrt(t.height / shape.height), t.height * look.spread);
      const crown = Math.max(surveyed * 0.5, Math.min(surveyed, clearance.toBuilding(t.x, t.z) + 0.5));
      const color = new THREE.Color(look.leaves[pick % look.leaves.length])
        .offsetHSL(0, 0, (t.hueShift * 7 % 1 - 0.5) * 0.05);
      const plant: PlantInstance = {
        x: t.x, y: t.y, z: t.z, yaw: t.yaw, leanX: t.leanX * 0.6, leanZ: t.leanZ * 0.6,
        scaleXZ: crown / shape.crown, scaleY: t.height / shape.height, color,
      };
      const stand = stands.get(id);
      if (stand) stand.plants.push(plant);
      else stands.set(id, { plants: [plant], source });
      if (look.bloom !== undefined) blossoms.push({ ...plant, color: new THREE.Color(look.bloom) });
      if (t.authored || t.x < -1650 || t.x > 1100 || t.z < -1100 || t.z > 2000) return;
      const trunk = shape.trunkRadius * plant.scaleXZ + 0.06;
      colliders.push({
        id: `${trunkId}_${i}`, cx: t.x, cy: t.y + 2.5, cz: t.z,
        halfW: trunk, halfH: 2.5, halfD: trunk, rotY: 0, walkableTop: false, tag,
      });
    });
  };
  place(eucalyptusTrees, 'sugar_gum', 'foliage:broadleaf_eucalyptus', 'euc_trunk', 'tree_trunk');
  place(torreyPines, 'torrey_pine', 'foliage:torrey_pine', 'pine_trunk', 'tree_trunk');
  place(palms, 'mexican_fan_palm', 'foliage:fan_palm', 'palm_trunk', 'palm_trunk');
  for (const [id, { plants, source }] of stands) field.addLayer(archetypes[id], plants, { source });
  field.addLayer(archetypes.blossom, blossoms, { source: 'foliage:blossom', detailed: false, castShadow: false, tileMeters: 1024, maxDistance: 500 });

  addCoastPlants(field, archetypes);
  group.add(field, lowField);

  return { group, colliders, plantUnderstory: (furniture, authored, laid) => buildUnderstory(lowField, archetypes, clearance, doors, solids, furniture, authored, laid) };
}
