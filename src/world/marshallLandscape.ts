import { makeSurfaceProcedural, SURFACE_TEXTURE_MEAN } from '../engine/proceduralSurface';
import * as THREE from 'three';
import type { UcsdTextureSet } from '../engine/textures';
import type { ColliderBox } from '../types/world';
import { BUILDINGS, PATHS } from './campusData';
import { geoToWorld } from './projection';
import { sampleElevation } from './terrain';
import { marshallSurveyVolumes } from './buildingMeshes/marshallSurvey';
import { corridorBuildingRings, distanceToRing, pointInRing } from './northCampusClearance';
import { getTreeInventoryData, type AuthoredTree } from './foliage';
import { buildMarshallStairs } from './marshallStairs';
import { buildMarshallSite, inSiteBed, SITE_LAWNS, SITE_REGION, SITE_TREES } from './marshallSite';
import { plantMarshallBeds } from './marshallPlanting';
import { STEP_LINES } from './marshallSteps';
import site from './marshallSite.json';

/**
 * Marshall College (Ridge Walk North) surroundings: site furniture, planting detail and trees around Alianza,
 * Umoja, Coalition and Malk. The ground, walls and stairs are built by marshallSite.ts; this module adds what the HMC
 * Architects / UC San Diego photographs show on top of them (see map-agents/areas/marshall/refs/README.md). Every
 * placement is validated against mapped paths, building volumes, stairs and surveyed trees.
 */

type V2 = readonly [number, number];
const BOX = { x0: -330, x1: -120, z0: -265, z1: -45 };
const MARSHALL_BUILDINGS = ['osm_alianza_1274990079', 'osm_umoja_1274990081', 'osm_coalition_1274990080', 'osm_brian_c_malk_hall_1274990078'];

function pip(x: number, z: number, poly: readonly V2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

function segDist(x: number, z: number, a: V2, b: V2): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

function hash(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

interface PartDef { geo: THREE.BufferGeometry; mat: THREE.Material; local: THREE.Matrix4 }
class PartBatch {
  private readonly slots = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material; items: THREE.Matrix4[] }>();
  add(key: string, geo: THREE.BufferGeometry, mat: THREE.Material, matrix: THREE.Matrix4): void {
    let slot = this.slots.get(key);
    if (!slot) { slot = { geo, mat, items: [] }; this.slots.set(key, slot); }
    slot.items.push(matrix);
  }
  place(prefix: string, parts: PartDef[], x: number, y: number, z: number, yaw: number, scale = 1): void {
    const root = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(scale, scale, scale));
    parts.forEach((part, i) => this.add(`${prefix}:${i}`, part.geo, part.mat, new THREE.Matrix4().multiplyMatrices(root, part.local)));
  }
  build(group: THREE.Group, shadows = true): void {
    for (const [key, { geo, mat, items }] of this.slots) {
      const mesh = new THREE.InstancedMesh(geo, mat, items.length);
      items.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.name = `marshall_${key.replace(':', '_')}`;
      mesh.castShadow = shadows;
      mesh.receiveShadow = true;
      mesh.instanceMatrix.needsUpdate = true;
      group.add(mesh);
    }
  }
}

const part = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0): PartDef => ({
  geo, mat,
  local: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)),
});

export function buildMarshallLandscape(_textures: UcsdTextureSet): {
  group: THREE.Group; colliders: ColliderBox[]; emissiveMaterials: THREE.MeshStandardMaterial[];
  /** Planted trees for foliage.ts to draw. */
  trees: AuthoredTree[];
  /** Bed planting for understory.ts to draw. */
  bedPlants: ReturnType<typeof plantMarshallBeds>;
  /** Drawn ground without colliders, for feet and props to stand on. */
  ground: THREE.Group;
} {
  const group = new THREE.Group();
  group.name = 'marshall_surroundings';
  const colliders: ColliderBox[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];

  // ---- Surveyed context ----------------------------------------------------
  const lawns: readonly V2[][] = SITE_LAWNS;
  // Flight centrelines: keep props, trees and furniture clear of every Marshall stair.
  const stairs = buildMarshallStairs();
  const stairEdges = [...stairs.centerlines.map((c) => ({ id: c.id, half: 1.5, points: c.points as unknown as V2[] })), ...STEP_LINES];
  colliders.push(...stairs.colliders);
  group.add(stairs.group);

  const rings: V2[][] = corridorBuildingRings(BUILDINGS).filter((r) => r.some(([x, z]) => x > BOX.x0 && x < BOX.x1 && z > BOX.z0 && z < BOX.z1));
  const portals: Array<{ id: string; x: number; z: number; yaw: number; label: string }> = [];
  for (const id of MARSHALL_BUILDINGS) {
    const site = BUILDINGS.find((b) => b.id === id);
    if (!site) continue;
    const o = geoToWorld(site.coord);
    for (const v of marshallSurveyVolumes(site) ?? []) rings.push(v.ring.map(([x, z]) => [x + o.x, z + o.z] as V2));
    for (const d of site.doorPortals) portals.push({ id: d.id, label: d.label, x: o.x + d.localOffset[0], z: o.z + d.localOffset[2], yaw: d.facingYawRad });
  }
  const pathSegs: Array<{ a: V2; b: V2; half: number; id: string }> = [];
  for (const p of PATHS) {
    if (p.isElevatedTrack) continue;
    const pts = p.points.map((q) => geoToWorld(q));
    for (let i = 1; i < pts.length; i++) {
      const a: V2 = [pts[i - 1].x, pts[i - 1].z];
      const b: V2 = [pts[i].x, pts[i].z];
      if (Math.max(a[0], b[0]) < BOX.x0 || Math.min(a[0], b[0]) > BOX.x1 || Math.max(a[1], b[1]) < BOX.z0 || Math.min(a[1], b[1]) > BOX.z1) continue;
      pathSegs.push({ a, b, half: p.widthMeters / 2, id: p.id });
    }
  }
  const trees: V2[] = [];
  for (const t of getTreeInventoryData()?.trees ?? []) {
    if (t[0] > BOX.x0 && t[0] < BOX.x1 && t[1] > BOX.z0 && t[1] < BOX.z1) trees.push([t[0], t[1]]);
  }
  const own: V2[] = [];

  const openGround = (x: number, z: number): boolean => site.open.some((ring) => pip(x, z, ring as unknown as V2[]));
  const ringClear = (x: number, z: number, margin: number): boolean => openGround(x, z) || rings.every((r) => !pointInRing(x, z, r as Array<[number, number]>) &&
    distanceToRing(x, z, r as Array<[number, number]>) >= margin);
  const pathClear = (x: number, z: number, extra: number, except?: string): boolean => pathSegs.every((s) => (except && s.id === except) ||
    segDist(x, z, s.a, s.b) >= s.half + extra);
  const stairClear = (x: number, z: number, margin: number): boolean => stairEdges.every((e) => e.points.every((p, i) => i === 0 ||
    segDist(x, z, e.points[i - 1], p) >= margin - 1.5 + e.half));
  const portalClear = (x: number, z: number): boolean => portals.every((p) => {
    // Keep a 3 m wide, 6 m deep corridor in front of every door open.
    const dx = x - p.x;
    const dz = z - p.z;
    const out = dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw);
    const lat = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw);
    return !(out > -2 && out < 6.5 && Math.abs(lat) < 2.6) && Math.hypot(dx, dz) > 1.6;
  });
  const spaced = (x: number, z: number, d: number): boolean => own.every(([ox, oz]) => Math.hypot(x - ox, z - oz) >= d) &&
    trees.every(([tx, tz]) => Math.hypot(x - tx, z - tz) >= d * 0.7);
  const onPaved = (x: number, z: number): boolean => pip(x, z, SITE_REGION) && !inSiteBed(x, z);
  const onGround = (x: number, z: number): boolean => pip(x, z, SITE_REGION);
  const ground = (x: number, z: number): number => sampleElevation(x, z);
  const free = (x: number, z: number, wall: number, path: number, pavedOnly = true): boolean =>
    ((onPaved(x, z) && (!pavedOnly || !lawns.some((l) => pip(x, z, l)))) || (!pavedOnly && lawns.some((l) => pip(x, z, l)))) && !inSiteBed(x, z) && ringClear(x, z, wall) && pathClear(x, z, path) && stairClear(x, z, 3.4) && portalClear(x, z);
  /** Nearest rectangle (half sizes hw x hd, any of the yaws) around the anchor whose corners and centre are all free. */
  const findSpot = (ax: number, az: number, hw: number, hd: number, yaws: number[], wall = 3, path = 0.8, reach = 34, cornersOnly = false):
    { x: number; z: number; yaw: number } | undefined => {
    const cells: Array<{ x: number; z: number; d: number }> = [];
    for (let dx = -reach; dx <= reach; dx += 1.5) for (let dz = -reach; dz <= reach; dz += 1.5) cells.push({ x: ax + dx, z: az + dz, d: Math.hypot(dx, dz) });
    cells.sort((a, b) => a.d - b.d);
    for (const c of cells) {
      for (const yaw of yaws) {
        const cs = Math.cos(yaw);
        const sn = Math.sin(yaw);
        if ((cornersOnly ? [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]] : [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd], [0, 0]]).every(([lx, lz]) => free(c.x + lx * cs + lz * sn, c.z - lx * sn + lz * cs, wall, path)) &&
          spaced(c.x, c.z, Math.max(hw, hd) + 1)) return { x: c.x, z: c.z, yaw };
      }
    }
    return undefined;
  };

  const siteGround = buildMarshallSite(rings.map((ring) => ring as Array<[number, number]>));
  group.add(siteGround.group);
  colliders.push(...siteGround.colliders);

  // ---- Materials -------------------------------------------------------------
  const std = (color: number, rough = 0.85, metal = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const mats = {
    concrete: makeSurfaceProcedural(new THREE.MeshStandardMaterial({ color: 0xcdbfa6, roughness: 0.92 }), 'hard', SURFACE_TEXTURE_MEAN.sidewalkConcrete),
    sand: std(0xb3a287, 0.95),
    timber: std(0x8c5d38, 0.8),
    steel: std(0x2d3135, 0.45, 0.6),
    rail: std(0x7b8186, 0.4, 0.7),
    chair: std(0x6d8a72, 0.7),
    bronze: std(0x4b3f30, 0.45, 0.6),
    wheel: std(0x1d1f22, 0.7),
    stake: std(0xa8885a, 0.9),
    bin: std(0x44484c, 0.7),
    bin2: std(0x2f5d8a, 0.7),
  };
  const lampHead = new THREE.MeshStandardMaterial({ color: 0xdfe6e8, roughness: 0.4, emissive: 0xffe2a0, emissiveIntensity: 0 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff1cf, roughness: 0.4, emissive: 0xffd88a, emissiveIntensity: 0 });
  emissiveMaterials.push(lampHead, bulbMat);

  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
  const sph = new THREE.SphereGeometry(1, 8, 6);
  const cone = new THREE.ConeGeometry(1, 1, 7);
  const hoop = new THREE.TorusGeometry(0.3, 0.018, 5, 10, Math.PI);

  const props = new PartBatch();

  // ---- Prefabs ---------------------------------------------------------------
  const bench: PartDef[] = [
    part(box, mats.timber, 0, 0.45, 0, 1.8, 0.06, 0.46),
    part(box, mats.sand, -0.8, 0.22, 0, 0.14, 0.44, 0.4),
    part(box, mats.sand, 0.8, 0.22, 0, 0.14, 0.44, 0.4),
  ];
  const rack: PartDef[] = [part(box, mats.steel, 0, 0.04, 0, 2.2, 0.04, 0.05)];
  for (let i = 0; i < 6; i++) rack.push(part(hoop, mats.steel, -0.9 + i * 0.36, 0.04, 0, 1, 1, 1, 0, 0, 0));
  const bike = (offset: number, tone: number): PartDef[] => [
    part(new THREE.TorusGeometry(0.31, 0.02, 5, 12), mats.wheel, offset, 0.33, 0.28, 1, 1, 1, 0, Math.PI / 2, 0),
    part(new THREE.TorusGeometry(0.31, 0.02, 5, 12), mats.wheel, offset, 0.33, -0.28, 1, 1, 1, 0, Math.PI / 2, 0),
    part(box, tone > 0.5 ? mats.bin2 : mats.timber, offset, 0.58, 0, 0.03, 0.03, 0.74),
  ];
  const lamp: PartDef[] = [
    part(cyl, mats.steel, 0, 2.6, 0, 0.055, 5.2, 0.055),
    part(box, mats.steel, 0.5, 5.15, 0, 1.0, 0.05, 0.06),
    part(box, lampHead, 1.0, 5.1, 0, 0.5, 0.08, 0.2),
    part(box, mats.steel, -0.5, 5.15, 0, 1.0, 0.05, 0.06),
    part(box, lampHead, -1.0, 5.1, 0, 0.5, 0.08, 0.2),
  ];
  const chairParts = (x: number, z: number, yaw: number): PartDef[] => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const px = x * c + z * s;
    const pz = -x * s + z * c;
    return [
      part(box, mats.chair, px, 0.45, pz, 0.42, 0.04, 0.42, 0, yaw, 0),
      part(box, mats.chair, px - Math.sin(yaw) * -0.2 * 0 + Math.sin(yaw) * 0.2, 0.7, pz + Math.cos(yaw) * 0.2, 0.42, 0.5, 0.04, 0, yaw, 0),
      part(box, mats.chair, px, 0.22, pz, 0.36, 0.44, 0.36, 0, yaw, 0),
    ];
  };
  const table: PartDef[] = [
    part(cyl, mats.chair, 0, 0.74, 0, 0.46, 0.04, 0.46),
    part(cyl, mats.chair, 0, 0.37, 0, 0.05, 0.74, 0.05),
    ...[0, 1, 2, 3].flatMap((k) => chairParts(Math.sin(k * Math.PI / 2) * 0.82, Math.cos(k * Math.PI / 2) * 0.82, k * Math.PI / 2 + Math.PI)),
  ];
  const bins: PartDef[] = [-0.55, 0, 0.55].map((x, i) => part(box, i === 1 ? mats.bin2 : mats.bin, x, 0.55, 0, 0.5, 1.1, 0.5));

  // ---- Site furniture along the surveyed walks and door fronts -------------------
  const walkIds = ['marshall_goody_descent', 'marshall_garden_diagonal', 'marshall_coalition_walk', 'marshall_green_walk', 'marshall_alianza_walk'];
  let lampN = 0;
  let benchN = 0;
  for (const id of walkIds) {
    for (const piece of PATHS.filter((p) => p.id === id || p.id.startsWith(`${id}~`))) {
      const pts = piece.points.map((q) => geoToWorld(q));
      let carried = 6;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const nx = -(b.z - a.z) / len;
        const nz = (b.x - a.x) / len;
        const yaw = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2;
        for (let d = carried; d < len; d += 12) {
          carried = d + 12 - len;
          const side = (lampN + benchN) % 2 ? 1 : -1;
          const offset = piece.widthMeters / 2 + 0.95;
          const x = a.x + (b.x - a.x) * d / len + nx * offset * side;
          const z = a.z + (b.z - a.z) * d / len + nz * offset * side;
          if (!ringClear(x, z, 2.4) || !pathClear(x, z, 0.7, id) || !stairClear(x, z, 3.2) || !portalClear(x, z) || !spaced(x, z, 3.5)) continue;
          if (!onGround(x, z) && !onPaved(x, z)) continue;
          own.push([x, z]);
          if ((lampN + benchN) % 3 === 0) {
            props.place('lamp', lamp, x, ground(x, z), z, yaw + (side > 0 ? 0 : Math.PI));
            lampN++;
          } else {
            props.place('bench', bench, x, ground(x, z), z, Math.atan2(nx * -side, nz * -side));
            colliders.push({ id: `marshall_bench_${benchN}`, cx: x, cy: ground(x, z) + 0.35, cz: z, halfW: 0.95, halfH: 0.35, halfD: 0.25, rotY: Math.atan2(nx * -side, nz * -side), walkableTop: false });
            benchN++;
          }
        }
      }
    }
  }

  // Ridge Walk frontage: pole lights both sides, as in the Malk Hall photograph.
  const ridge = PATHS.filter((p) => p.id === 'ridge_walk');
  for (const piece of ridge) {
    const pts = piece.points.map((q) => geoToWorld(q));
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 1) continue;
      const nx = -(b.z - a.z) / len;
      const nz = (b.x - a.x) / len;
      for (let d = 4; d < len; d += 21) {
        for (const side of [-1, 1]) {
          const x = a.x + (b.x - a.x) * d / len + nx * (piece.widthMeters / 2 + 1.1) * side + side * 3.2 * 0;
          const z = a.z + (b.z - a.z) * d / len + nz * (piece.widthMeters / 2 + 1.1) * side;
          if (z < -250 || z > -60 || x < -310 || x > -270) continue;
          if (Math.floor(d / 21 + (side > 0 ? 0.5 : 0)) % 2 === 0) continue;
          if (!ringClear(x, z, 2.2) || !pathClear(x, z, 0.5, 'ridge_walk') || !spaced(x, z, 6)) continue;
          own.push([x, z]);
          props.place('lamp', lamp, x, ground(x, z), z, Math.atan2(nx * -side, nz * -side) + Math.PI / 2);
          lampN++;
        }
      }
    }
  }

  // Door fronts: bike racks with parked bikes, benches and recycling bins.
  let rackN = 0;
  for (const p of portals) {
    const sx = Math.sin(p.yaw);
    const sz = Math.cos(p.yaw);
    const lx = Math.cos(p.yaw);
    const lz = -Math.sin(p.yaw);
    for (const [lat, out, kind] of [[5.5, 1.6, 'rack'], [-5.5, 1.6, 'rack'], [3.6, 1.0, 'bench'], [-3.6, 1.0, 'bins']] as const) {
      const x = p.x + lx * lat + sx * out;
      const z = p.z + lz * lat + sz * out;
      if (!ringClear(x, z, 0.9) || !pathClear(x, z, 0.5) || !stairClear(x, z, 3) || !portalClear(x, z) || !spaced(x, z, 2.4)) continue;
      if (!onGround(x, z) && !onPaved(x, z)) continue;
      own.push([x, z]);
      const y = ground(x, z);
      const yaw = p.yaw + Math.PI / 2;
      if (kind === 'rack') {
        props.place('rack', rack, x, y, z, yaw);
        for (let k = 0; k < 5; k++) if (hash(rackN, k) > 0.28) props.place(`bike${k % 2}`, bike(-0.9 + k * 0.45, hash(k, rackN)), x, y, z, yaw);
        rackN++;
      } else if (kind === 'bench') {
        props.place('bench', bench, x, y, z, p.yaw);
        colliders.push({ id: `marshall_bench_door_${benchN++}`, cx: x, cy: y + 0.35, cz: z, halfW: 0.95, halfH: 0.35, halfD: 0.25, rotY: p.yaw, walkableTop: false });
      } else props.place('bins', bins, x, y, z, p.yaw);
    }
  }

  // Cafe terrace (Goody's Marketplace, Coalition): round green tables with four chairs,
  // placed on the nearest free ground to the Goody's door.
  const goody = portals.find((p) => /Goody/.test(p.label));
  let tableN = 0;
  if (goody) {
    const fx = Math.sin(goody.yaw), fz = Math.cos(goody.yaw);
    // Seat along the storefront on the plaza apron (no surveyed plaza polygon covers it, so test
    // only against beds, paths, the building and the door corridor), either side of the doors.
    const apron = (x: number, z: number): boolean => !inSiteBed(x, z) && ringClear(x, z, 0.9) &&
      pathClear(x, z, -0.25) && stairClear(x, z, 3) && portalClear(x, z) && spaced(x, z, 2.4);
    for (const [offset, out] of [[-4.6, 2.5], [4.6, 2.5], [-7.6, 2.6], [7.6, 2.6], [-10.6, 2.7], [10.6, 2.7]] as const) {
      let spot: V2 | undefined;
      for (const dOut of [0, 0.7, -0.5, 1.4]) {
        for (const dLat of [0, 0.8, -0.8]) {
          const x = goody.x + fx * (out + dOut) + fz * (offset + dLat);
          const z = goody.z + fz * (out + dOut) - fx * (offset + dLat);
          if (apron(x, z) && apron(x + 0.9, z) && apron(x - 0.9, z) && apron(x, z + 0.9) && apron(x, z - 0.9)) { spot = [x, z]; break; }
        }
        if (spot) break;
      }
      if (!spot) continue;
      const [x, z] = spot;
      own.push([x, z]);
      props.place('table', table, x, ground(x, z), z, goody.yaw);
      colliders.push({ id: `marshall_table_${tableN++}`, cx: x, cy: ground(x, z) + 0.45, cz: z,
        halfW: 0.52, halfH: 0.45, halfD: 0.52, rotY: goody.yaw, walkableTop: false });
    }
  }

  // Curved timber-slat pergola with steel rim and four posts over the courtyard lounge (HMC photo N164),
  // with string-light poles and bulb lines around it (HMC photo N159).
  const pergolaSpot = findSpot(-206, -150, 4.8, 2.8, [0, Math.PI / 2, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2], 2.2, 0.5, 60, true);
  const bulbs: THREE.Matrix4[] = [];
  if (pergolaSpot) {
    const { x, z, yaw } = pergolaSpot;
    const cs = Math.cos(yaw);
    const sn = Math.sin(yaw);
    const wp = (lx: number, lz: number): V2 => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
    const y = Math.max(...[[-4.5, -2.4], [4.5, -2.4], [4.5, 2.4], [-4.5, 2.4]].map(([lx, lz]) => ground(...wp(lx, lz))));
    const parts: PartDef[] = [];
    for (const [lx, lz] of [[-4.4, -2.3], [4.4, -2.3], [4.4, 2.3], [-4.4, 2.3]]) parts.push(part(cyl, mats.steel, lx, 1.7, lz, 0.1, 3.4, 0.1));
    parts.push(part(box, mats.steel, 0, 3.45, -2.55, 10.0, 0.22, 0.14), part(box, mats.steel, 0, 3.45, 2.55, 10.0, 0.22, 0.14));
    for (let k = 0; k < 20; k++) parts.push(part(box, mats.timber, -4.5 + k * 0.47, 3.62, 0, 0.14, 0.2, 5.1));
    props.place('pergola', parts, x, y, z, yaw);
    own.push([x, z]);
    for (const [lx, lz] of [[-4.4, -2.3], [4.4, -2.3], [4.4, 2.3], [-4.4, 2.3]]) {
      const [px, pz] = wp(lx, lz);
      colliders.push({ id: `marshall_pergola_post_${colliders.length}`, cx: px, cy: ground(px, pz) + 1.7, cz: pz, halfW: 0.13, halfH: 1.7, halfD: 0.13, rotY: 0, walkableTop: false });
    }
    // Lounge seating under it: sofas and low tables.
    for (const [lx, lz, ry] of [[-2.0, 0.9, 0], [1.6, -0.9, Math.PI]] as const) {
      const [px, pz] = wp(lx, lz);
      props.place('sofa', [part(box, mats.steel, 0, 0.3, 0, 1.8, 0.3, 0.7), part(box, mats.steel, 0, 0.62, -0.3, 1.8, 0.42, 0.1)], px, ground(px, pz), pz, yaw + ry);
    }
    // String-light poles at the corners one metre outside the pergola, bulbs sagging between them.
    const poles: V2[] = [wp(-6.2, -3.8), wp(6.2, -3.8), wp(6.2, 3.8), wp(-6.2, 3.8)].filter(([px, pz]) => free(px, pz, 2.4, 0.5));
    poles.forEach(([px, pz]) => props.place('lightpole', [part(cyl, mats.steel, 0, 2.3, 0, 0.05, 4.6, 0.05)], px, ground(px, pz), pz, 0));
    for (let i = 0; i < poles.length; i++) {
      for (let j = i + 1; j < poles.length; j++) {
        const [ax, az] = poles[i];
        const [bx, bz] = poles[j];
        const d = Math.hypot(bx - ax, bz - az);
        if (d > 13) continue;
        const n = Math.floor(d / 0.8);
        for (let k = 1; k < n; k++) {
          const t = k / n;
          bulbs.push(new THREE.Matrix4().compose(new THREE.Vector3(ax + (bx - ax) * t, ground(ax, az) + (ground(bx, bz) - ground(ax, az)) * t + 4.4 - Math.sin(t * Math.PI) * 0.9, az + (bz - az) * t),
            new THREE.Quaternion(), new THREE.Vector3(0.07, 0.07, 0.07)));
        }
      }
    }
  }
  if (bulbs.length) {
    const mesh = new THREE.InstancedMesh(sph, bulbMat, bulbs.length);
    bulbs.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.name = 'marshall_string_lights';
    group.add(mesh);
  }

  // Bronze statue of Sojourner Truth beside the Coalition east stair.
  // It stands in the garden walk below the two short flights, facing the approach.
  for (const [x, z, yaw] of [[-162.3, -93.6, Math.PI / 2], [-171.5, -94.6, Math.PI / 2]] as const) {
      if (!ringClear(x, z, 1.2)) continue;
      const y = ground(x, z);
      // Sojourner Truth (Manuelita Brown, 2015; relocated into the Ridge Walk North neighbourhood):
      // a life-size standing bronze mid-stride in bonnet, shawl, long dress and apron, a book in
      // one hand and a bag in the other (UC San Diego Today photo; HMC N151 shows it at this stair).
      const patina = std(0x5f8f86, 0.5, 0.45);
      const skirt = new THREE.LatheGeometry([
        [0.0, 0.0], [0.33, 0.0], [0.34, 0.05], [0.30, 0.45], [0.25, 0.85], [0.20, 1.12], [0.19, 1.28], [0.0, 1.30],
      ].map(([r, h]) => new THREE.Vector2(r, h)), 18);
      const figure: PartDef[] = [
        part(box, mats.sand, 0, 0.04, 0, 2.0, 0.08, 1.6),
        part(box, mats.bronze, 0, 0.1, 0, 0.7, 0.04, 0.5),
        part(skirt, mats.bronze, 0, 0.1, 0, 1, 1.02, 1, 0.05, 0, 0),
        part(box, mats.bronze, 0.13, 0.17, 0.22, 0.12, 0.1, 0.3),
        part(box, mats.bronze, -0.13, 0.15, -0.04, 0.12, 0.1, 0.26),
        part(cone, patina, 0, 1.28, -0.02, 0.27, 0.34, 0.2, 0, 0, 0),
        part(box, mats.bronze, 0, 1.0, 0.17, 0.24, 0.86, 0.04),
        part(sph, mats.bronze, 0, 1.47, 0.03, 0.095, 0.11, 0.1),
        part(sph, patina, 0, 1.52, -0.01, 0.13, 0.12, 0.14),
        part(box, mats.bronze, 0, 1.46, 0.12, 0.22, 0.03, 0.12),
        part(box, mats.bronze, -0.2, 1.1, 0.16, 0.07, 0.4, 0.07, -0.7, 0, 0.12),
        part(box, mats.timber, -0.21, 1.02, 0.35, 0.1, 0.03, 0.15),
        part(box, mats.bronze, 0.24, 1.0, 0.02, 0.07, 0.42, 0.07, 0, 0, -0.1),
        part(sph, mats.bronze, 0.26, 0.74, 0.04, 0.12, 0.09, 0.07),
      ];
      props.place('statue', figure, x, y, z, yaw);
      colliders.push({ id: 'marshall_statue', cx: x, cy: y + 0.9, cz: z, halfW: 0.45, halfH: 0.9, halfD: 0.45, rotY: yaw, walkableTop: false });
      own.push([x, z]);
      break;
  }

  // ---- Planting ----
  const bedPlants = plantMarshallBeds((x, z) => stairClear(x, z, 1.9) && ringClear(x, z, 0.8));
  const instanced = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, items: THREE.Matrix4[]): void => {
    if (!items.length) return;
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    items.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  // ---- Planted young trees (staked), real species from the UCSD inventory palette ----
  const planted: Array<{ x: number; z: number; sp: 'Torrey Pine' | 'Brisbane Box' | 'Chinese Elm' | 'California Sycamore'; h: number }> = [];
  // Young trees where the scan shows them.
  for (const [x, z, height] of SITE_TREES) {
    if (!ringClear(x, z, 1.2) || !stairClear(x, z, 2.2) || !portalClear(x, z) || trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 2)) continue;
    const k = hash(x, z), sp = k < 0.4 ? 'Torrey Pine' : k < 0.65 ? 'Brisbane Box' : k < 0.85 ? 'Chinese Elm' : 'California Sycamore';
    planted.push({ x, z, sp, h: Math.max(2.6, height + 0.3) });
    own.push([x, z]);
  }
  const stakeItems: THREE.Matrix4[] = [];
  const authored: AuthoredTree[] = [];
  for (const t of planted) {
    const y = ground(t.x, t.z) + 0.1;
    authored.push({ x: t.x, z: t.z, species: t.sp, heightM: t.h });
    stakeItems.push(new THREE.Matrix4().compose(new THREE.Vector3(t.x + 0.5, y + 1.3, t.z), new THREE.Quaternion(), new THREE.Vector3(0.03, 2.6, 0.03)));
    colliders.push({ id: `marshall_planted_tree_${colliders.length}`, cx: t.x, cy: y + 1.2, cz: t.z, halfW: 0.2, halfH: 1.2, halfD: 0.2, rotY: 0, walkableTop: false });
  }
  instanced('marshall_tree_stakes', cyl, mats.stake, stakeItems);

  props.build(group);
  return { group, colliders, emissiveMaterials, trees: authored, bedPlants, ground: siteGround.group };
}
