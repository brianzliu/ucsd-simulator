import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { proceduralSurfaceMaterial } from '../engine/proceduralSurface';
import type { UcsdTextureSet } from '../engine/textures';
import type { ColliderBox, PathSpec } from '../types/world';
import { Drape } from './drape';
import { geoToWorld, worldToGeo } from './projection';
import { createKitMaterial, scatter, solid } from './propKit';
import { SITE_FURNITURE } from './districts/seventh/furniture';
import seventh from './seventhSurvey.json';
import { sampleElevation } from './terrain';

/**
 * Pedestrian surroundings of Seventh College, rendered from the trace in
 * seventhSurvey.json ("surroundings", written by
 * scripts/trace_seventh_surroundings.mjs): entrance aprons and connector
 * walks, stairs, lawns, the East Terrace, foundation planting, shade trees
 * (real inventory species), benches, bike racks, lamps and bins.
 */

type Ring = number[][];
const surroundings = seventh.surroundings;
const buildingRings: Ring[] = seventh.buildings.map(({ ring }) => ring);
const BOX = { minX: -585, maxX: -280, minZ: -925, maxZ: -625 };

// --- Paths -------------------------------------------------------------------------------------------------

/** New connector walks and stairs, tied to the existing network at both ends by the trace. */
export const SEVENTH_SITE_PATHS: PathSpec[] = [
  ...surroundings.connectors.map(({ id, points, width }) => ({
    id,
    name: 'Seventh College entrance walk',
    surface: 'concrete' as const,
    widthMeters: width,
    points: points.map(([x, z]) => worldToGeo(x, z)),
  })),
  ...surroundings.stairs.map(({ id, from, to, width }) => {
    const rise = Math.abs(sampleElevation(to[0], to[1]) - sampleElevation(from[0], from[1]));
    return {
      id,
      name: 'Seventh College entrance steps',
      surface: 'concrete' as const,
      widthMeters: width,
      stairs: true,
      stepCount: Math.max(3, Math.ceil(rise / 0.16)),
      points: [worldToGeo(from[0], from[1]), worldToGeo(to[0], to[1])],
    };
  }),
];

function pointInRing(x: number, z: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

function nearestOnRing(x: number, z: number, ring: Ring): { d: number; px: number; pz: number } {
  let best = { d: Infinity, px: x, pz: z };
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j];
    const [bx, bz] = ring[i];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const px = ax + dx * t;
    const pz = az + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { d, px, pz };
  }
  return best;
}

function simplify(points: Array<{ x: number; z: number }>, tolerance: number): Array<{ x: number; z: number }> {
  if (points.length < 3) return points;
  const a = points[0];
  const b = points[points.length - 1];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz) || 1;
  let worst = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = Math.abs((points[i].x - a.x) * dz - (points[i].z - a.z) * dx) / len;
    if (d > worst) { worst = d; index = i; }
  }
  if (worst <= tolerance) return [a, b];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}

const inSite = (x: number, z: number): boolean => x >= BOX.minX && x <= BOX.maxX && z >= BOX.minZ && z <= BOX.maxZ;
const CONFORMED = new Set<PathSpec['surface']>(['concrete', 'asphalt_walk']);
/** Facade projections (balconies, canopies, sills) reach about 0.9 m past the footprint. */
const FACADE_PROJECTION = 0.95;

/**
 * Cut mapped walks out of Seventh facades and slide them clear of balconies
 * and canopies so no building volume overhangs a walking surface. Free ends
 * fade back to their mapped position so entrance stubs still reach the apron.
 */
export function conformSeventhPaths(paths: PathSpec[]): PathSpec[] {
  const bounds = buildingRings.map((ring) => ({
    minX: Math.min(...ring.map(([x]) => x)), maxX: Math.max(...ring.map(([x]) => x)),
    minZ: Math.min(...ring.map(([, z]) => z)), maxZ: Math.max(...ring.map(([, z]) => z)),
  }));
  const candidates = (x: number, z: number, reach: number): number[] => {
    const out: number[] = [];
    for (let i = 0; i < buildingRings.length; i++) {
      const b = bounds[i];
      if (x >= b.minX - reach && x <= b.maxX + reach && z >= b.minZ - reach && z <= b.maxZ + reach) out.push(i);
    }
    return out;
  };
  const insideWall = (x: number, z: number) => candidates(x, z, 0).some((i) =>
    pointInRing(x, z, buildingRings[i]) && nearestOnRing(x, z, buildingRings[i]).d > 0.3);

  const result: PathSpec[] = [];
  for (const path of paths) {
    if (!CONFORMED.has(path.surface) || path.stairs || path.crossing || path.isElevatedTrack || path.id.startsWith('seventh_site_')) {
      result.push(path);
      continue;
    }
    const world = path.points.map((p) => geoToWorld(p, 0));
    if (!world.some((p) => inSite(p.x, p.z))) {
      result.push(path);
      continue;
    }
    const clear = Math.min(path.widthMeters / 2, 1.15) + FACADE_PROJECTION;
    const samples: Array<{ x: number; z: number }> = [world[0]];
    for (let i = 1; i < world.length; i++) {
      const a = world[i - 1];
      const b = world[i];
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z)));
      for (let k = 1; k <= n; k++) samples.push({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n });
    }
    const touches = samples.some((p) => candidates(p.x, p.z, clear).some((i) =>
      pointInRing(p.x, p.z, buildingRings[i]) || nearestOnRing(p.x, p.z, buildingRings[i]).d < clear));
    if (!touches) {
      result.push(path);
      continue;
    }
    const runs: Array<Array<{ x: number; z: number }>> = [];
    let run: Array<{ x: number; z: number }> = [];
    for (const p of samples) {
      if (insideWall(p.x, p.z)) {
        if (run.length >= 2) runs.push(run);
        run = [];
      } else run.push(p);
    }
    if (run.length >= 2) runs.push(run);
    let piece = 0;
    for (const original of runs) {
      let cur = original.map((p) => ({ ...p }));
      for (let iter = 0; iter < 3; iter++) {
        cur = cur.map((p, i) => {
          let best: { d: number; px: number; pz: number; inside: boolean } | null = null;
          for (const ri of candidates(p.x, p.z, clear)) {
            const near = nearestOnRing(p.x, p.z, buildingRings[ri]);
            if (near.d <= clear && (!best || near.d < best.d)) best = { ...near, inside: pointInRing(p.x, p.z, buildingRings[ri]) };
          }
          if (!best) return p;
          const nx = p.x - best.px;
          const nz = p.z - best.pz;
          const len = Math.hypot(nx, nz);
          if (len < 1e-6) return p;
          const fade = Math.min(1, Math.min(i, cur.length - 1 - i) / 3);
          const push = Math.min(1.9, best.inside ? clear + best.d : clear - best.d) * fade;
          const dir = best.inside ? -1 : 1;
          return { x: p.x + dir * nx / len * push, z: p.z + dir * nz / len * push };
        });
      }
      const smooth = cur.map((p, i) => i === 0 || i === cur.length - 1 ? p : {
        x: (cur[i - 1].x + 2 * p.x + cur[i + 1].x) / 4,
        z: (cur[i - 1].z + 2 * p.z + cur[i + 1].z) / 4,
      });
      // Trim stub ends that still sit inside the facade clearance (the apron reaches the door instead).
      const distanceToBuildings = (p: { x: number; z: number }) => Math.min(...candidates(p.x, p.z, clear + 1).map((ri) =>
        pointInRing(p.x, p.z, buildingRings[ri]) ? -1 : nearestOnRing(p.x, p.z, buildingRings[ri]).d), Infinity);
      let lo = 0;
      let hi = smooth.length - 1;
      while (lo < hi && distanceToBuildings(smooth[lo]) < clear - 0.08) lo++;
      while (hi > lo && distanceToBuildings(smooth[hi]) < clear - 0.08) hi--;
      const points = simplify(smooth.slice(lo, hi + 1), 0.25);
      if (points.length < 2 || Math.hypot(points[points.length - 1].x - points[0].x,
        points[points.length - 1].z - points[0].z) < 1.2) continue;
      // A walk squeezed between two buildings is narrowed so its ribbon never reaches a footprint.
      let tightest = Infinity;
      for (let i = 1; i < points.length; i++) {
        const n = Math.max(1, Math.ceil(Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z)));
        for (let k = 0; k <= n; k++) {
          const x = points[i - 1].x + (points[i].x - points[i - 1].x) * k / n;
          const z = points[i - 1].z + (points[i].z - points[i - 1].z) * k / n;
          for (const ri of candidates(x, z, 4)) tightest = Math.min(tightest, nearestOnRing(x, z, buildingRings[ri]).d);
        }
      }
      const widthMeters = Math.min(path.widthMeters, Math.max(1.2, 2 * (tightest - 0.2)));
      result.push({ ...path, widthMeters, id: piece === 0 ? path.id : `${path.id}~s${piece}`, points: points.map((p) => worldToGeo(p.x, p.z)) });
      piece++;
    }
  }
  return result;
}

// --- Builder -----------------------------------------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** An ornamental grass clump: a fan of slender blades (photo: seventh-west-bldg7.jpg planting beds). */
function grassClump(): THREE.BufferGeometry {
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const blade = new THREE.ConeGeometry(0.07, 1, 4);
    blade.translate(0, 0.5, 0);
    const a = (i / 9) * Math.PI * 2;
    blade.rotateZ(Math.cos(a) * 0.32);
    blade.rotateX(Math.sin(a) * 0.32);
    blade.translate(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12);
    blades.push(blade);
  }
  const merged = mergeGeometries(blades) ?? new THREE.ConeGeometry(0.1, 1, 4);
  blades.forEach((b) => b.dispose());
  return merged;
}

/** Heights over the terrain. The mapped walk ribbons lie at 0.105 here, so lawns and pads pass under them and the terraces over. */
const LIFT = { lawn: 0.08, apron: 0.118, plaza: 0.128, pad: 0.075, bed: 0.075, band: 0.142, kerb: 0.17 };
const TONE: Record<string, number> = { pale: 0xb3a998, clay: 0xb38d76, brown: 0x9a7c64 };
const LAWN_KERB = 0.16;

type XZ = readonly [number, number];
const asRing = (points: number[][]) => points.map(([x, z]): XZ => [x, z]);

/** A strip `width` wide centred on the line from a to b. */
function strip(a: readonly number[], b: readonly number[], width: number): XZ[] {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / length * width / 2, nz = (b[0] - a[0]) / length * width / 2;
  return [[a[0] - nx, a[1] - nz], [a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz]];
}

/** Paving, lawns and planting beds. The district module draws them, so that feet and furniture rest on them. */
export function buildSeventhGround(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'seventh_college_ground';
  const drapes = { hard: new Drape(), lawn: new Drape(), mulch: new Drape(), earth: new Drape() };
  const lay = (kind: keyof typeof drapes, ring: readonly XZ[], lift: number, color: number) => {
    const tone = new THREE.Color(color);
    drapes[kind].add(ring, { cell: 1.2, height: (x, z) => sampleElevation(x, z) + lift, color: (_x, _z, out) => out.copy(tone) });
  };
  for (const { ring } of surroundings.aprons) lay('hard', asRing(ring), LIFT.apron, TONE.pale);
  for (const { points } of surroundings.lawns) {
    lay('lawn', asRing(points), LIFT.lawn, 0x5c7a34);
    // The courts' lawns are edged in flush concrete (SVA photographs).
    points.forEach((p, i) => lay('hard', strip(p, points[(i + 1) % points.length], LAWN_KERB), LIFT.kerb - 0.05, 0xc2baa9));
  }
  for (const { id, points, tone } of surroundings.plazas) lay('hard', asRing(points), /_(pad|deck|passage)$/.test(id) ? LIFT.pad : LIFT.plaza, TONE[tone]);
  for (const { points, kind } of surroundings.gardenBeds) lay(kind === 'gravel' ? 'earth' : 'mulch', asRing(points), LIFT.bed, kind === 'gravel' ? 0xb09a7c : 0x5f422b);
  for (const { a, b, width } of surroundings.beds) if (Math.hypot(b[0] - a[0], b[1] - a[1]) >= 0.5) lay('mulch', strip(a, b, width), LIFT.bed, 0x5f422b);
  for (const [a, b] of CAFE_BANDS) lay('hard', strip(a, b, 0.75), LIFT.band, 0xc9c0ae);
  for (const [kind, drape] of Object.entries(drapes) as [keyof typeof drapes, Drape][]) {
    const mesh = new THREE.Mesh(drape.skirt(0.12).geometry(), proceduralSurfaceMaterial(kind, { vertexColors: true, roughness: 0.95 }));
    mesh.name = `seventh_ground_${kind}`;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/** Pale concrete bands across the brown paving of the Amanecer corner. */
const CAFE_BANDS: [number, number][][] = [0, 1, 2, 3, 4, 5].map((i) => {
  const t = (i + 0.5) / 6;
  return [[-466 + 10.7 * t, -661 - 40 * t], [-453.4 + 5.1 * t, -659 - 41 * t]];
});

/** Planting, trunks and small furniture of Seventh College. */
export function buildSeventhLandscape(_textures?: UcsdTextureSet): { group: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group();
  group.name = 'seventh_college_surroundings';
  const colliders: ColliderBox[] = [];
  const rand = mulberry32(90417);

  // Plants: shrubs, ornamental grass clumps and succulents on the beds (photos show grasses and low shrubs).
  const plantsByKind: Record<string, typeof surroundings.plants> = { shrub: [], grass: [], succulent: [] };
  for (const plant of surroundings.plants) plantsByKind[plant[2] as string].push(plant);
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();
  const plantStyles: Record<string, { geometry: THREE.BufferGeometry; colors: number[]; squash: number }> = {
    shrub: { geometry: new THREE.IcosahedronGeometry(1, 1), colors: [0x4c6b3a, 0x587a43, 0x6b8749], squash: 0.72 },
    grass: { geometry: grassClump(), colors: [0x8c9660, 0x9f9c66, 0x76874d, 0xa5a173], squash: 1 },
    succulent: { geometry: new THREE.IcosahedronGeometry(1, 0), colors: [0x7f9a7a, 0x8aa388, 0x6f8e6c], squash: 0.45 },
  };
  for (const [kind, list] of Object.entries(plantsByKind)) {
    if (!list.length) continue;
    const style = plantStyles[kind];
    const mesh = new THREE.InstancedMesh(style.geometry, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96 }), list.length);
    list.forEach(([x, z, , scale], i) => {
      const s = scale as number;
      const radius = kind === 'grass' ? 0.55 * s : 0.42 * s;
      const ground = sampleElevation(x as number, z as number);
      const high = kind === 'grass' ? 1.1 * s : radius * style.squash;
      transform.position.set(x as number, ground + LIFT.bed - 0.01 + (kind === 'grass' ? 0 : radius * style.squash), z as number);
      transform.rotation.set(0, rand() * Math.PI, 0);
      transform.scale.set(kind === 'grass' ? radius * 1.5 : radius * 1.3, kind === 'grass' ? high : radius * style.squash, kind === 'grass' ? radius * 1.5 : radius * 1.2);
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
      mesh.setColorAt(i, tint.setHex(style.colors[Math.floor(rand() * style.colors.length)]));
    });
    mesh.name = `seventh_planting_${kind}`;
    mesh.castShadow = kind !== 'succulent';
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Trees at the traced courtyard, lawn and row positions: foliage.ts draws them; only the trunks are solid here.
  for (const tree of surroundings.trees) {
    const radius = Math.max(0.16, tree.heightM * 0.022) + 0.08;
    colliders.push({ id: `seventh_tree_${tree.species.replaceAll(' ', '_')}_${Math.round(tree.x)}_${Math.round(tree.z)}`, cx: tree.x,
      cy: sampleElevation(tree.x, tree.z) + 1.5, cz: tree.z, halfW: radius, halfH: 1.5, halfD: radius, rotY: 0, walkableTop: false });
  }

  const material = createKitMaterial(0.7), kinds = [...new Set(surroundings.furniture.map(({ type }) => type))];
  for (const type of kinds) {
    const { body, half } = SITE_FURNITURE[type];
    const spots = surroundings.furniture.filter((item) => item.type === type)
      .map(({ x, z, yaw }) => ({ x, y: sampleElevation(x, z) + LIFT.apron - 0.02, z, yaw }));
    group.add(scatter(body(), material, spots, `seventh_${type}`));
    colliders.push(...spots.map((spot, i) => solid(spot, `seventh_${type}_${i}`, `seventh_${type}`, ...half)));
  }
  return { group, colliders };
}
