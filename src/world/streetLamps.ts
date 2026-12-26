import * as THREE from 'three';
import type { ColliderBox, PathSpec } from '../types/world';
import { CENTRAL_CAMPUS_STATION } from './blueLineAlignment';
import { geoToWorld } from './projection';
import { OCEAN_Y } from './terrain';
import type { OutdoorClearance } from './outdoorClearance';
import { libraryWalkLampSpots } from './libraryWalk';
import { PartKit, createKitMaterial, scatter, solid, type Spot } from './propKit';
import type { SolidGrid } from './spotFinder';

const POLE_HEIGHT = 6.1;
/** Clears the kerbs and raised paving of the path ribbons, which `SolidGrid.groundAt` does not include. */
const POOL_LIFT = 0.32;
const LAMP_PATHS = new Set([
  'ridge_walk', 'warren_mall', 'gilman_drive', 'gilman_drive_eastbound', 'north_torrey_pines_rd', 'north_torrey_pines_rd_northbound',
  'scholars_drive_north', 'scholars_drive_south', 'la_jolla_shores_dr',
]);
/** Campus core, where every street, mall and shared path is lit. The canyons, the farms and Scripps stay dark. */
const LIT_CORE = { minX: -480, maxX: 800, minZ: -900, maxZ: 1000 };
/** Every walk around the trolley station is lit, down to the narrow ones. */
const STATION_AREA = { minX: 330, maxX: 620, minZ: 40, maxZ: 420 };
/** Lamps of two paths never stand closer than this. */
const LAMP_GAP = 15;

/** The walks below the raised trolley platforms need light too; the piers there are solids of their own. */
const station = geoToWorld(CENTRAL_CAMPUS_STATION.coord, 0);
const underStation = (x: number, z: number) => Math.hypot(x - station.x, z - station.z) < 45;

/** Metres between lamps on this path, or 0 for an unlit one. */
function lampSpacing(path: PathSpec): number {
  if (path.isElevatedTrack || path.stairs || path.crossing || path.surface === 'earth' || path.id === 'library_walk') return 0;
  const road = path.surface === 'asphalt';
  const middle = geoToWorld(path.points[path.points.length >> 1], 0);
  const within = ({ minX, maxX, minZ, maxZ }: typeof LIT_CORE) => middle.x > minX && middle.x < maxX && middle.z > minZ && middle.z < maxZ;
  if (!LAMP_PATHS.has(path.id) && !(within(LIT_CORE) && path.widthMeters >= (road ? 6.5 : within(STATION_AREA) ? 1.8 : 3.2))) return 0;
  return road ? 42 : path.widthMeters >= 5 ? 28 : 34;
}

/** Black square pole with a flat shoebox head, as on Library Walk and Matthews Lane. */
function createLampGeometry(): { metal: THREE.BufferGeometry; lens: THREE.BufferGeometry } {
  const black = 0x1c1d1f;
  const metal = new PartKit()
    .box(0.42, 0.62, 0.42, 0, -0.24, 0, 0xa7a49c)
    .box(0.27, 0.035, 0.27, 0, 0.085, 0, 0x2a2b2d)
    .box(0.13, POLE_HEIGHT, 0.13, 0, POLE_HEIGHT / 2 + 0.07, 0, black)
    .box(0.1, 0.07, 0.24, 0, POLE_HEIGHT + 0.02, 0.17, black)
    .box(0.34, 0.11, 0.68, 0, POLE_HEIGHT + 0.03, 0.6, black)
    .build();
  const lens = new THREE.BoxGeometry(0.26, 0.02, 0.46).translate(0, POLE_HEIGHT - 0.035, 0.62);
  return { metal, lens };
}

/** Warm additive halo. */
function createGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const glow = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
    glow.addColorStop(0, 'rgba(255, 244, 214, 1)');
    glow.addColorStop(0.2, 'rgba(255, 212, 132, 0.66)');
    glow.addColorStop(0.5, 'rgba(255, 176, 84, 0.2)');
    glow.addColorStop(1, 'rgba(255, 150, 50, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Soft-edged light on the paving, brightest below the head. */
export function createPoolTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const light = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [stop, value] of [[0, 1], [0.2, 0.82], [0.4, 0.46], [0.6, 0.2], [0.8, 0.06], [1, 0]]) light.addColorStop(stop, `rgba(255, 255, 255, ${value})`);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, size, size);
  }
  return new THREE.CanvasTexture(canvas);
}

/** One small grid per lamp, laid just above the walkable surface so the light follows slopes and paving. */
function createPoolGeometry(spots: readonly Spot[], solids: SolidGrid): THREE.BufferGeometry {
  const cells = 10, reach = 11;
  const position: number[] = [], uv: number[] = [], index: number[] = [];
  for (const { x, y, z, yaw } of spots) {
    const first = position.length / 3;
    for (let i = 0; i <= cells; i++) for (let j = 0; j <= cells; j++) {
      const px = x + Math.sin(yaw) * 0.62 + (i / cells * 2 - 1) * reach, pz = z + Math.cos(yaw) * 0.62 + (j / cells * 2 - 1) * reach;
      const ground = solids.groundAt(px, pz);
      position.push(px, THREE.MathUtils.clamp(ground, y - 6, y + 6) + POOL_LIFT, pz);
      uv.push(i / cells, j / cells);
    }
    for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
      const a = first + i * (cells + 1) + j, b = a + cells + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    .setIndex(index);
}

function pathLampSpots(paths: PathSpec[], clearance: OutdoorClearance, solids: SolidGrid, placed: readonly Spot[]): Spot[] {
  const spots: Spot[] = [];
  const lit = [...placed];
  for (const path of paths) {
    const spacing = lampSpacing(path);
    if (!spacing) continue;
    const offset = path.widthMeters / 2 + 0.7;
    const points = path.points.map((p) => geoToWorld(p, 0));
    let travelled = 0;
    let next = spacing / 2;
    let side = 1;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const right = { x: -(b.z - a.z) / length, z: (b.x - a.x) / length };
      for (; next < travelled + length; next += spacing) {
        const t = (next - travelled) / length;
        for (const hand of [side, -side]) {
          const x = a.x + (b.x - a.x) * t + right.x * offset * hand;
          const z = a.z + (b.z - a.z) * t + right.z * offset * hand;
          const y = solids.groundAt(x, z);
          if (y <= OCEAN_Y + 1 || clearance.toPath(x, z).distance < 0.3 || (clearance.toBuilding(x, z) < 1.2 && !underStation(x, z)) || clearance.toCrossing(x, z) < 0.3 ||
            clearance.toDoor(x, z) < 2.5 || solids.isDeck(x, z) || solids.hits(x, z, y, 0.3)) continue;
          if (lit.some((spot) => Math.hypot(spot.x - x, spot.z - z) < LAMP_GAP)) continue;
          const spot = { x, y, z, yaw: Math.atan2(-right.x * hand, -right.z * hand) };
          spots.push(spot);
          lit.push(spot);
          break;
        }
        side = -side;
      }
      travelled += length;
    }
  }
  return spots;
}

export function buildStreetLamps(paths: PathSpec[], clearance: OutdoorClearance, solids: SolidGrid): {
  group: THREE.Group;
  colliders: ColliderBox[];
  lensMaterial: THREE.MeshStandardMaterial;
  animate: (t: number) => void;
} {
  const group = new THREE.Group();
  group.name = 'campus_street_lamps';
  const onLibraryWalk = libraryWalkLampSpots();
  const spots = [...pathLampSpots(paths, clearance, solids, onLibraryWalk), ...onLibraryWalk];
  const lensMaterial = new THREE.MeshStandardMaterial({
    color: 0xfff1d2, emissive: new THREE.Color(0xffcf86), emissiveIntensity: 0.5, roughness: 0.3,
  });
  const { metal, lens } = createLampGeometry();
  group.add(
    scatter(metal, createKitMaterial(0.5, 0.3), spots, 'streetlamp_poles'),
    scatter(lens, lensMaterial, spots, 'streetlamp_lenses', { castShadow: false, tileMeters: 4096 }),
  );

  const halo = new Float32Array(spots.length * 3);
  spots.forEach(({ x, y, z, yaw }, i) => halo.set([x + Math.sin(yaw) * 0.62, y + POLE_HEIGHT - 0.08, z + Math.cos(yaw) * 0.62], i * 3));
  const glow = createGlowTexture();
  const haloMaterial = new THREE.PointsMaterial({
    map: glow, color: 0xffd78a, size: 2.5, transparent: true, opacity: 0.1,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const halos = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(halo, 3)), haloMaterial);
  halos.name = 'streetlamp_coronas';
  halos.userData.extraDisposableTextures = [glow];
  group.add(halos);

  const pool = createPoolTexture();
  const poolMaterial = new THREE.MeshBasicMaterial({
    map: pool, color: 0xffc67c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const pools = new THREE.Mesh(createPoolGeometry(spots, solids), poolMaterial);
  pools.name = 'streetlamp_pools';
  pools.userData.extraDisposableTextures = [pool];
  pools.visible = false;
  group.add(pools);
  group.traverse((object) => { object.userData.source = 'props:streetlamp'; });

  return {
    group,
    colliders: spots.map((spot, i) => solid(spot, `streetlamp_${i}`, 'streetlamp', 0.12, 4.8, 0.12)),
    lensMaterial,
    animate: () => {
      const lit = THREE.MathUtils.clamp(lensMaterial.emissiveIntensity, 0, 1);
      haloMaterial.opacity = 0.03 + lit * 0.6;
      poolMaterial.opacity = Math.max(0, lit - 0.2) * 0.42;
      pools.visible = poolMaterial.opacity > 0.01;
    },
  };
}
