import type { BuildingSpec, DoorPortalSpec } from '../../types/world';
import { worldToGeo } from '../projection';
import { sampleElevation } from '../terrain';
import trace from '../tritonCenterSurvey.json';

/**
 * Triton Center footprints, heights and doors (src/world/tritonCenterSurvey.json). The survey rings date from before
 * the buildings were finished, so heights come from the 2026 aerial and photographs. They are measured above the
 * entrance level, because the terrain data still shows the excavation. The exteriors are in districts/triton.
 */
type TritonRecord = (typeof trace.buildings)[number];
type Ring = number[][];

const records = new Map<string, TritonRecord>(trace.buildings.map((record) => [record.id, record]));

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
  const top = Math.max(...record.volumes.map(({ height }) => grade + height));
  const ground = record.volumes.filter(({ base }) => !base || record.kind === 'canopy');
  const doorPortals = record.doors.map((door, index): DoorPortalSpec => {
    const existing = spec.doorPortals[index] ?? spec.doorPortals[0];
    const standoff = ('portalStandoff' in door ? door.portalStandoff : undefined) ?? PORTAL_STANDOFF;
    return {
      id: index === 0 && spec.doorPortals[0] ? spec.doorPortals[0].id : `${spec.id}_${door.id}`,
      buildingId: spec.id,
      label: door.label,
      localOffset: [
        door.point[0] - center.x + door.normal[0] * standoff,
        'lift' in door ? door.lift ?? 0 : 0,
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
