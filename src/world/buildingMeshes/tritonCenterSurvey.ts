import type { BuildingSpec, DoorPortalSpec } from '../../types/world';
import { geoToWorld, worldToGeo } from '../projection';
import { sampleElevation } from '../terrain';
import trace from '../tritonCenterSurvey.json';

/**
 * Triton Center survey controls (src/world/tritonCenterSurvey.json). The survey roof tiers give each building's rings and heights; the heights
 * are measured above the finished floor, so every volume is fixed to the entrance grade rather than the
 * DEM, which still shows the excavation under the Strauss and parking structure.
 */
export type TritonDoor = (typeof trace.buildings)[number]['doors'][number];
type TritonRecord = (typeof trace.buildings)[number];
type Ring = number[][];

const records = new Map<string, TritonRecord>(trace.buildings.map((record) => [record.id, record]));
export const TRITON_CENTER_IDS: ReadonlySet<string> = new Set(records.keys());

/** Standoff of the portal beacon from the wall. */
const PORTAL_STANDOFF = 1.05;

function bounds(record: TritonRecord) {
  const points = record.volumes.flatMap(({ ring }) => ring as Ring);
  const xs = points.map(([x]) => x);
  const zs = points.map(([, z]) => z);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

function origin(record: TritonRecord) {
  const { minX, maxX, minZ, maxZ } = bounds(record);
  return { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 };
}

const geoRing = (ring: Ring) => ring.map(([x, z]) => worldToGeo(x, z));

export function applyTritonCenterSurvey(spec: BuildingSpec): BuildingSpec {
  const record = records.get(spec.id);
  if (!record) return spec;
  const { minX, maxX, minZ, maxZ } = bounds(record);
  const center = origin(record);
  const datum = sampleElevation(center.x, center.z);
  const grade = record.gradeY - datum;
  const top = Math.max(...record.volumes.map(({ base, height }) => grade + (base ? 0 : 0) + height));
  const ground = record.volumes.filter(({ base }) => !base || record.kind === 'canopy');
  const doorPortals = record.doors.map((door, index): DoorPortalSpec => {
    const existing = spec.doorPortals[index] ?? spec.doorPortals[0];
    const standoff = ('portalStandoff' in door ? door.portalStandoff : undefined) ?? PORTAL_STANDOFF;
    const portalX = door.point[0] + door.normal[0] * standoff;
    const portalZ = door.point[1] + door.normal[1] * standoff;
    // Doors that open onto the Hall terrace: the beacon rides the stone tier it stands on, not the DEM beneath it (door.groundY is the traced DEM
    // elevation there; the DEM is not loaded yet when campusData is evaluated).
    const tierTop = Math.max(-Infinity, ...(trace.surroundings?.tiers ?? [])
      .filter((tier) => portalX >= tier.x0 && portalX <= tier.x1 && portalZ >= tier.z0 && portalZ <= tier.z1).map((tier) => tier.top));
    return {
      id: index === 0 && spec.doorPortals[0] ? spec.doorPortals[0].id : `${spec.id}_${door.id}`,
      buildingId: spec.id,
      label: door.label,
      localOffset: [
        door.point[0] - center.x + door.normal[0] * standoff,
        Number.isFinite(tierTop) ? tierTop - door.groundY : 0,
        door.point[1] - center.z + door.normal[1] * standoff,
      ],
      facingYawRad: Math.atan2(door.normal[0], door.normal[1]),
      interiorSceneId: existing?.interiorSceneId ?? `${spec.id}_interior`,
      spawnPointId: existing?.spawnPointId ?? 'main_foyer',
      status: existing?.status ?? 'coming_soon',
    };
  });
  return {
    ...spec,
    name: record.name,
    shortName: record.shortName,
    district: 'pepper_canyon',
    coord: worldToGeo(center.x, center.z),
    rotationDeg: 0,
    width: maxX - minX,
    depth: maxZ - minZ,
    height: top,
    heightSource: 'ucsd_lidar',
    stories: record.stories,
    footprint: geoRing(ground[0].ring as Ring),
    additionalFootprints: ground.slice(1).map(({ ring }) => geoRing(ring as Ring)),
    upperVolume: undefined,
    omitGenericRoofEquipment: true,
    doorPortals,
  };
}

export function tritonCenterVolumes(site: BuildingSpec) {
  const record = records.get(site.id);
  if (!record) return undefined;
  const o = geoToWorld(site.coord);
  const datum = sampleElevation(o.x, o.z);
  const grade = record.gradeY - datum;
  const local = (ring: Ring): [number, number][] => {
    const result = ring.map(([x, z]): [number, number] => [x - o.x, z - o.z]);
    const area = result.reduce((sum, [x, z], i) => {
      const [nx, nz] = result[(i + 1) % result.length];
      return sum + x * nz - nx * z;
    }, 0);
    return area < 0 ? result.reverse() : result;
  };
  const lowest = (ring: Ring) => Math.min(...ring.map(([x, z]) => sampleElevation(x, z))) - datum - 0.6;
  const volumes = record.volumes.map((volume) => {
    const ring = volume.ring as Ring;
    const elevated = volume.base > 0;
    const floorBase = elevated ? grade + volume.base : 0;
    return {
      id: volume.id, tritonKind: volume.kind, ring: local(ring), rawRing: ring.map(([x, z]) => [x - o.x, z - o.z]), top: grade + volume.height,
      floorBase, bottom: elevated ? floorBase : Math.min(-0.6, lowest(ring)),
      floors: volume.floors, bayWidth: 1.6, curtain: false, sunshades: false,
      triton: record.id, grade, kind: record.kind,
      doors: record.doors.map((door) => ({
        id: door.id, label: door.label, x: door.point[0] - o.x, z: door.point[1] - o.z,
        nx: door.normal[0], nz: door.normal[1], ground: door.groundY - datum,
      })),
    };
  });
  const columns = (record.columns ?? []).map((column, index) => {
    const half = column.radius * 0.95;
    const x = column.x - o.x;
    const z = column.z - o.z;
    const ground = sampleElevation(column.x, column.z) - datum;
    return {
      id: `column_${index + 1}`, tritonKind: 'column', radius: column.radius,
      ring: [[x - half, z - half], [x + half, z - half], [x + half, z + half], [x - half, z + half]] as [number, number][],
      top: grade + column.height, floorBase: 0, bottom: Math.min(-0.6, ground - 0.6), floors: 1,
      bayWidth: 1.6, curtain: false, sunshades: false, triton: record.id, grade, kind: record.kind, doors: [],
    };
  });
  return [...volumes, ...columns];
}
