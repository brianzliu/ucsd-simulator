import * as THREE from 'three';
import { makeSurfaceProcedural } from '../engine/proceduralSurface';
import type { ColliderBox } from '../types/world';
import { Drape, type DrapeOptions, type XZ } from './drape';
import { Bars, barrier, buildMarshallSteps, Faces, type Point3, SITE_LIFT, STEP_EDGES, STEP_HOLES } from './marshallSteps';
import { distanceToRing, pointInRing, type Ring } from './northCampusClearance';
import site from './marshallSite.json';
import { sampleElevation } from './terrain';

/**
 * Ground of the Ridge Walk North neighbourhood (Malk, Umoja, Alianza, Coalition): one concrete surface with beds,
 * lawns, retaining walls, guard rails and stairs, all from `marshallSite.json`. The matching ground patch is applied by
 * the `marshall-ridge-walk-north` sculpt feature. Regenerate with map-agents/areas/marshall/trace/site/build_site.py.
 */

interface Wall { id: string; w: number; guard?: number; /** x, z, top, ground to the left, ground to the right */ pts: number[][] }
interface Step { wall: string; a: XZ; b: XZ; left: readonly [number, number]; right: readonly [number, number] }
const WALLS = site.walls as Wall[];
const asRing = (ring: number[][]) => ring as Ring;
export const SITE_REGION = asRing(site.region);
export const SITE_BEDS = site.beds.map(({ ring }) => asRing(ring));
const APRONS = site.aprons.map(asRing);
export const SITE_LAWNS = site.lawns.map(asRing);
const PATIOS = site.patios.map(asRing);
export const SITE_TREES = site.trees as Array<[x: number, z: number, height: number, spread: number]>;
export const inSite = (x: number, z: number) => pointInRing(x, z, SITE_REGION);
export const inSiteBed = (x: number, z: number, margin = 0) =>
  SITE_BEDS.some((ring) => pointInRing(x, z, ring) && (margin <= 0 || distanceToRing(x, z, ring) >= margin)) && !PATIOS.some((ring) => pointInRing(x, z, ring));

// ---- Level changes -------------------------------------------------------------------------------------------------
const BIN = 4, bins = new Map<string, Step[]>();
for (const { id, pts } of WALLS) {
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i];
    if (Math.abs(p[3] - p[4]) + Math.abs(q[3] - q[4]) < 0.24) continue;
    const step: Step = { wall: id, a: [p[0], p[1]], b: [q[0], q[1]], left: [p[3], q[3]], right: [p[4], q[4]] };
    const reach = 1.4;
    for (let bx = Math.floor((Math.min(p[0], q[0]) - reach) / BIN); bx <= Math.floor((Math.max(p[0], q[0]) + reach) / BIN); bx++) {
      for (let bz = Math.floor((Math.min(p[1], q[1]) - reach) / BIN); bz <= Math.floor((Math.max(p[1], q[1]) + reach) / BIN); bz++) {
        const key = `${bx},${bz}`, list = bins.get(key);
        if (list) list.push(step); else bins.set(key, [step]);
      }
    }
  }
}
const stepsNear = (x: number, z: number) => bins.get(`${Math.floor(x / BIN)},${Math.floor(z / BIN)}`) ?? [];

/**
 * Ground height at a point of a surface whose piece is centred on `of`. The ground patch keeps the lower level right up to
 * a wall, so the upper level is carried out to the wall's face here.
 */
function levelAt(x: number, z: number, of: XZ): number {
  // For every wall nearby, its segment closest to the piece says which side the piece is on.
  const near = new Map<string, { away: number; high: boolean; distance: number; level: number }>();
  for (const { wall, a, b, left, right } of stepsNear(x, z)) {
    const dx = b[0] - a[0], dz = b[1] - a[1], length2 = dx * dx + dz * dz;
    const on = (px: number, pz: number) => { const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / length2)); return [t, Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t)] as const; };
    const [t, distance] = on(x, z), [u, away] = on(of[0], of[1]);
    const entry = near.get(wall) ?? { away: Infinity, high: false, distance: Infinity, level: 0 };
    if (away < entry.away - 1e-4) {
      const onRight = dx * (of[1] - a[1]) - dz * (of[0] - a[0]) > 0;
      const past = ((of[0] - a[0]) * dx + (of[1] - a[1]) * dz) / length2;
      entry.away = away;
      // Beyond the end of a wall there is no upper side to carry out.
      entry.high = onRight === (right[0] + (right[1] - right[0]) * u > left[0] + (left[1] - left[0]) * u) && past > -0.7 && past < 1.7;
    }
    if (distance < entry.distance) {
      entry.distance = distance;
      entry.level = Math.max(left[0] + (left[1] - left[0]) * t, right[0] + (right[1] - right[0]) * t);
    }
    near.set(wall, entry);
  }
  let nearest = 1.3, sum = 0, weight = 0;
  for (const { high, distance, level } of near.values()) {
    if (!high || distance > 1.3) continue; // The lower side needs no help.
    const w = 1 / (distance + 0.05) ** 2;
    sum += level * w;
    weight += w;
    nearest = Math.min(nearest, distance);
  }
  const ground = sampleElevation(x, z);
  let level = weight ? THREE.MathUtils.lerp(sum / weight, ground, THREE.MathUtils.smoothstep(nearest, 0.75, 1.3)) : ground;
  // Paving meets the first and last step flush.
  for (const { a, b, y } of STEP_EDGES) {
    if (Math.abs(x - a[0]) > 8 || Math.abs(z - a[1]) > 12) continue;
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz), along = ((x - a[0]) * dx + (z - a[1]) * dz) / length;
    const beyond = Math.max(0, -along, along - length), off = Math.abs((x - a[0]) * dz - (z - a[1]) * dx) / length;
    const reach = Math.max(off, beyond * 3);
    if (reach < 1 && Math.abs(y - level) < 0.45) level = THREE.MathUtils.lerp(y, level, THREE.MathUtils.smoothstep(reach, 0.1, 1));
  }
  return level;
}
type Edge = Pick<Step, 'a' | 'b'>;
const bedEdges = new Map<string, Edge[]>();
for (const ring of [...SITE_BEDS, ...SITE_LAWNS, ...PATIOS]) {
  ring.forEach(([x, z], i) => {
    const next = ring[(i + 1) % ring.length], edge: Edge = { a: [x, z], b: [next[0], next[1]] };
    for (let bx = Math.floor(Math.min(x, next[0]) / BIN); bx <= Math.floor(Math.max(x, next[0]) / BIN); bx++) {
      for (let bz = Math.floor(Math.min(z, next[1]) / BIN); bz <= Math.floor(Math.max(z, next[1]) / BIN); bz++) {
        const key = `${bx},${bz}`, list = bedEdges.get(key);
        if (list) list.push(edge); else bedEdges.set(key, [edge]);
      }
    }
  });
}
/** Paving and beds also break along the outlines of beds, patios and lawns, so they stop exactly at the edge. */
const breaks = (withBeds: boolean): DrapeOptions['breaks'] => ([x0, z0, x1, z1]) => {
  const near = new Set<Edge>([...stepsNear(x0, z0), ...stepsNear(x1, z1), ...stepsNear(x0, z1), ...stepsNear(x1, z0)]);
  if (withBeds) for (const x of [x0, x1]) for (const z of [z0, z1]) for (const edge of bedEdges.get(`${Math.floor(x / BIN)},${Math.floor(z / BIN)}`) ?? []) near.add(edge);
  return [...near].filter(({ a, b }) => Math.min(a[0], b[0]) < x1 && Math.max(a[0], b[0]) > x0 && Math.min(a[1], b[1]) < z1 && Math.max(a[1], b[1]) > z0).map(({ a, b }) => [a, b] as const);
};

/** The terrain mesh is coarser than this paving, so it is drawn a little lower where the site covers it. */
export function sinkTerrainUnderSite(terrain: THREE.Object3D): void {
  terrain.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !(object.geometry instanceof THREE.BufferGeometry)) return;
    const { boundingSphere } = object.geometry, position = object.geometry.getAttribute('position');
    if (!boundingSphere || boundingSphere.radius > 200 || Math.hypot(boundingSphere.center.x + 205, boundingSphere.center.z + 137) > boundingSphere.radius + 135) return;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i);
      const depth = Math.max(0, ...[SITE_REGION, ...APRONS].map((ring) => (pointInRing(x, z, ring) ? distanceToRing(x, z, ring) : 0)));
      if (!depth) continue;
      const covered = THREE.MathUtils.smoothstep(depth, 0.1, 1);
      const low = Math.min(position.getY(i), ...[[-0.9, 0], [0.9, 0], [0, -0.9], [0, 0.9]].map(([dx, dz]) => sampleElevation(x + dx, z + dz)));
      position.setY(i, THREE.MathUtils.lerp(position.getY(i), low - 0.3, covered));
    }
    position.needsUpdate = true;
  });
}

/** Colour with slow drift over the world, so nothing repeats. */
const drift = (base: number, amount: number) => {
  const color = new THREE.Color(base);
  return (x: number, z: number, out: THREE.Color) => {
    const n = Math.sin(x * 0.37 + Math.cos(z * 0.23) * 2.1) * Math.sin(z * 0.41 - x * 0.17) + 0.5 * Math.sin(x * 1.91 + z * 1.33);
    out.copy(color).multiplyScalar(1 + amount * n);
  };
};

export function buildMarshallSite(buildings: readonly Ring[]): { group: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group();
  group.name = 'marshall_site';
  group.userData.source = 'marshallSite.json';
  const colliders: ColliderBox[] = [];
  const std = (name: string, options: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ name, ...options });
  const concrete = makeSurfaceProcedural(std('marshall concrete', { vertexColors: true, roughness: 0.92 }), 'hard');
  const wallConcrete = std('marshall sand concrete', { vertexColors: true, roughness: 0.94 });
  const rail = std('marshall galvanised rail', { color: 0x6f757a, roughness: 0.45, metalness: 0.65 });
  const open = site.open.map(asRing);
  const deep = (x: number, z: number, margin: number) => !open.some((ring) => pointInRing(x, z, ring)) && buildings.some((ring) => pointInRing(x, z, ring) && distanceToRing(x, z, ring) > margin);

  const surface = (name: string, material: THREE.Material, rings: readonly Ring[], options: Omit<DrapeOptions, 'cell' | 'height'> & { lift: number }) => {
    const drape = new Drape();
    for (const ring of rings) drape.add(ring, { ...options, cell: 1, breaks: breaks(name !== 'marshall_lawns'), height: (x, z, of) => levelAt(x, z, of) + options.lift });
    const mesh = new THREE.Mesh(drape.skirt(0.6).geometry(), material);
    mesh.name = name;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  surface('marshall_paving', concrete, [SITE_REGION, ...APRONS], { lift: SITE_LIFT, holes: STEP_HOLES, color: drift(0xcdbfa8, 0.03),
    skip: (x, z) => deep(x, z, 1.2) || inSiteBed(x, z) || SITE_LAWNS.some((ring) => pointInRing(x, z, ring)) });
  surface('marshall_beds', makeSurfaceProcedural(std('marshall planting bed', { vertexColors: true, roughness: 0.98 }), 'mulch'), SITE_BEDS,
    { lift: SITE_LIFT + 0.01, holes: STEP_HOLES, color: drift(0x7d5c42, 0.06), skip: (x, z) => deep(x, z, 0.8) || PATIOS.some((ring) => pointInRing(x, z, ring)) });
  surface('marshall_lawns', makeSurfaceProcedural(std('marshall lawn', { vertexColors: true, roughness: 0.96 }), 'lawn'), SITE_LAWNS,
    { lift: SITE_LIFT + 0.02, holes: STEP_HOLES, color: drift(0x5c8a36, 0.08) });

  // ---- Walls, kerbs and the rails on them ----------------------------------------------------------------------------
  const faces = new Faces(), rails = new Bars(), stone = new THREE.Color();
  const shade = drift(0xbfa98c, 0.04);
  for (const { id, w, pts, guard } of WALLS) {
    const drop = (i: number) => i >= 0 && i + 1 < pts.length && Math.abs(pts[i][3] + pts[i + 1][3] - pts[i][4] - pts[i + 1][4]) / 2 >= 0.5;
    const offset = pts.map((_, i): XZ => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / length * w / 2, (b[0] - a[0]) / length * w / 2];
    });
    const corner = (i: number, s: number, y: number): Point3 => [pts[i][0] + offset[i][0] * s, y, pts[i][1] + offset[i][1] * s];
    const top = (i: number) => pts[i][2] + SITE_LIFT, foot = (i: number) => Math.min(pts[i][3], pts[i][4]) - 0.4;
    for (let i = 0; i + 1 < pts.length; i++) {
      const j = i + 1;
      shade(pts[i][0], pts[i][1], stone);
      faces.quad(corner(i, 1, top(i)), corner(j, 1, top(j)), corner(j, -1, top(j)), corner(i, -1, top(i)), stone, [pts[i][0], top(i) + 99, pts[i][1]]);
      for (const s of [-1, 1]) faces.quad(corner(i, s, top(i)), corner(j, s, top(j)), corner(j, s, foot(j)), corner(i, s, foot(i)), stone, corner(i, s * 99, top(i)));
      if (!i) faces.quad(corner(0, 1, top(0)), corner(0, -1, top(0)), corner(0, -1, foot(0)), corner(0, 1, foot(0)), stone, [2 * pts[0][0] - pts[1][0], top(0), 2 * pts[0][1] - pts[1][1]]);
      if (j === pts.length - 1) faces.quad(corner(j, 1, top(j)), corner(j, -1, top(j)), corner(j, -1, foot(j)), corner(j, 1, foot(j)), stone, [2 * pts[j][0] - pts[i][0], top(j), 2 * pts[j][1] - pts[i][1]]);

      const run = Math.hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]), rotY = Math.atan2(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]);
      const crest = (top(i) + top(j)) / 2, bottom = Math.min(foot(i), foot(j)), cx = (pts[i][0] + pts[j][0]) / 2, cz = (pts[i][1] + pts[j][1]) / 2;
      const left = (pts[i][3] + pts[j][3]) / 2, right = (pts[i][4] + pts[j][4]) / 2, high = Math.max(left, right), low = Math.min(left, right);
      const source = `marshallSite.json#${id}`;
      if (crest - low > 0.25) colliders.push({ id: `${id}_wall_${i}`, cx, cy: (crest + bottom) / 2, cz, halfW: w / 2, halfH: (crest - bottom) / 2, halfD: run / 2, rotY, walkableTop: true, source });
      if (high - low > 0.3) {
        // The upper level right behind the wall, which the ground patch does not reach.
        const s = right > left ? 0.6 : -0.6, y = high + SITE_LIFT;
        const ledge = [offset[i][0] / (w / 2) * s, offset[i][1] / (w / 2) * s];
        if (high - low > 0.6 || !inSiteBed(cx + ledge[0], cz + ledge[1])) colliders.push({ id: `${id}_ledge_${i}`, cx: cx + ledge[0], cy: (y + bottom) / 2, cz: cz + ledge[1], halfW: 0.6, halfH: (y - bottom) / 2, halfD: run / 2 + 0.05, rotY, walkableTop: true, source });
      }
      if (!guard || !drop(i) || !(drop(i - 1) || drop(i + 1))) continue;
      // Picket guard with its top rail 1.07 m over the upper level.
      const a: Point3 = [pts[i][0], top(i), pts[i][1]], b: Point3 = [pts[j][0], top(j), pts[j][1]];
      const up = Math.max(0.6, 1.07 - (crest - high)), raise = (p: Point3, h: number): Point3 => [p[0], p[1] + h, p[2]];
      rails.between(raise(a, up), raise(b, up), 0.05);
      rails.between(raise(a, 0.1), raise(b, 0.1), 0.035);
      const count = Math.max(1, Math.round(run / 0.125));
      for (let k = 0; k < count; k++) {
        const t = k / count, p: Point3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        rails.between(raise(p, k ? 0.1 : -0.05), raise(p, up), k ? 0.014 : 0.05);
      }
      barrier(`${id}_guard_${i}`, a, b, up, colliders);
    }
  }
  const walls = new THREE.Mesh(faces.geometry(), wallConcrete);
  walls.name = 'marshall_walls';
  walls.castShadow = walls.receiveShadow = true;
  group.add(walls, rails.mesh('marshall_guard_rails', rail));

  const steps = buildMarshallSteps({ concrete: wallConcrete, rail }, (x, z) => deep(x, z, 0));
  group.add(steps.group);
  colliders.push(...steps.colliders);
  return { group, colliders };
}
