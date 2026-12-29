import type { BuildingSpec, DoorPortalSpec, GeoCoord } from '../../types/world';
import { geoToWorld } from '../projection';
import { MARSHALL_DOORS } from '../districts/marshall/grid';
import { sampleElevation } from '../terrain';
import geometry from './marshallGeometry.json';

type Point = readonly [number, number];
type Survey = typeof geometry[keyof typeof geometry];

const entranceControls: Partial<Record<keyof typeof geometry, readonly { label: string; point: Point }[]>> = {
  osm_alianza_1274990079: [{ label: 'Alianza Courtyard Entrance', point: [-185.46, -214.7] }],
  osm_umoja_1274990081: [{ label: 'Umoja Gavel Green Entrance', point: [-203.23, -161.69] }],
  osm_coalition_1274990080: [
    { label: 'Coalition and Goody’s Marketplace', point: [-274.6, -108.3] },
    { label: 'Coalition South Entrance', point: [-217.43, -79.63] },
  ],
  osm_brian_c_malk_hall_1274990078: [
    { label: 'Brian C. Malk Hall Ridge Walk Entrance', point: [-270.53, -186.09] },
    { label: 'Brian C. Malk Hall Southeast Lobby', point: [-241.37, -178.55] },
  ],
};

function getSurvey(id: string): Survey | undefined {
  return geometry[id as keyof typeof geometry];
}

function coordRing(ring: number[][]): GeoCoord[] {
  return ring.map(([lon, lat]) => ({ lon, lat }));
}

function worldRing(ring: number[][]): Point[] {
  const points: Point[] = coordRing(ring).map((coord) => {
    const { x, z } = geoToWorld(coord);
    return [x, z];
  });
  const area = points.reduce((sum, [x, z], i) => {
    const [nx, nz] = points[(i + 1) % points.length];
    return sum + x * nz - nx * z;
  }, 0);
  return area < 0 ? points.reverse() : points;
}

function nearestWall(control: Point, rings: readonly { id: string; points: Point[] }[]) {
  let best = { id: '', x: 0, z: 0, nx: 0, nz: 0, distance: Infinity };
  for (const { id, points } of rings) {
    for (const [i, [x, z]] of points.entries()) {
      const [nextX, nextZ] = points[(i + 1) % points.length];
      const dx = nextX - x, dz = nextZ - z;
      const length = Math.hypot(dx, dz);
      if (length < 3.55) continue;
      // Leave enough jamb wall for two door leaves and a sidelight.
      const margin = 1.6;
      const along = Math.max(margin, Math.min(length - margin, ((control[0] - x) * dx + (control[1] - z) * dz) / length));
      const atX = x + dx * along / length;
      const atZ = z + dz * along / length;
      const nx = dz / length, nz = -dx / length;
      // Prefer the wall actually facing the photographed approach.
      if ((control[0] - atX) * nx + (control[1] - atZ) * nz < -0.25) continue;
      const distance = Math.hypot(control[0] - atX, control[1] - atZ);
      if (distance < best.distance) best = { id, x: atX, z: atZ, nx, nz, distance };
    }
  }
  if (!best.id) throw new Error('Marshall entrance does not project to an exterior wall.');
  return best;
}

function modelRings(id: string, site: Survey) {
  const rings = site.volumes.map((volume) => ({ id: volume.id, points: worldRing(volume.ring), top: volume.height, floors: volume.levels, start: 0 }));
  if (id === 'osm_coalition_1274990080') {
    // The ground-level campus survey footprint shows the shared podium
    // underneath the two separate upper roof plates and the southwest wing.
    for (const ring of rings) {
      ring.start = 8.35;
      ring.floors -= 2;
    }
    rings.push({ id: 'coalition_podium', points: worldRing(site.ground[0]), top: 8.35, floors: 2, start: 0 });
  }
  if (id === 'osm_umoja_1274990081') {
    // The completed ortho shows a narrow glazed link between the two tall
    // surveyed slabs. Keep open grade below its first occupied level.
    rings.push({ id: 'umoja_glazed_link', points: [
      [-185.8, -176.5], [-181.1, -175.8], [-181.7, -166.0], [-186.9, -168.0],
    ], top: rings[0].top, floors: 14, start: 6.1 });
  }
  return rings;
}

function projectedEntrances(spec: BuildingSpec, survey: Survey) {
  const rings = modelRings(spec.id, survey).filter((ring) => ring.start === 0);
  const controls = entranceControls[spec.id as keyof typeof geometry] ??
    ('entrances' in survey ? survey.entrances.map(({ label, point }): { label: string; point: Point } => ({
      label, point: [point[0], point[1]],
    })) : []);
  return controls.map(({ label, point }) => ({ label, ...nearestWall(point, rings) }));
}

export function updateMarshallBuilding(spec: BuildingSpec): BuildingSpec {
  const survey = getSurvey(spec.id);
  const origin = geoToWorld(spec.coord);
  if (!survey) {
    const door = MARSHALL_DOORS[spec.id];
    if (!door) return spec;
    const turn = spec.rotationDeg * Math.PI / 180, dx = door.point[0] - origin.x, dz = door.point[1] - origin.z;
    const localOffset: [number, number, number] = [dx * Math.cos(turn) - dz * Math.sin(turn), 0, dx * Math.sin(turn) + dz * Math.cos(turn)];
    return { ...spec, doorPortals: spec.doorPortals.map((portal, i) => i ? portal : { ...portal, label: door.label, localOffset, facingYawRad: door.yaw - turn }) };
  }
  const allPoints = survey.ground.flatMap((ring) => worldRing(ring));
  const xs = allPoints.map(([x]) => x);
  const zs = allPoints.map(([, z]) => z);
  const entry = spec.doorPortals[0];
  const door = MARSHALL_DOORS[spec.id];
  const doorPortals: DoorPortalSpec[] = door ? [{
    ...entry, label: door.label, localOffset: [door.point[0] - origin.x, 0, door.point[1] - origin.z], facingYawRad: door.yaw,
  }] : projectedEntrances(spec, survey).map(({ label, x, z, nx, nz }, i) => ({
    ...entry,
    id: spec.doorPortals[i]?.id ?? `${spec.id}_secondary`,
    label,
    localOffset: [x - origin.x + nx * 1.08, 0, z - origin.z + nz * 1.08],
    facingYawRad: Math.atan2(nx, nz),
  }));
  // Doors above the ground, such as at a footbridge, are not in the survey. The surveyed building is not turned, so they are.
  const turn = spec.rotationDeg * Math.PI / 180;
  for (const portal of spec.doorPortals) {
    const [x, y, z] = portal.localOffset;
    if (y > 2 || portal.floorY !== undefined) doorPortals.push({ ...portal, localOffset: [x * Math.cos(turn) + z * Math.sin(turn), y, z * Math.cos(turn) - x * Math.sin(turn)], facingYawRad: portal.facingYawRad + turn });
  }
  const [footprint, ...additionalFootprints] = survey.ground.map(coordRing);
  const tallest = survey.volumes.reduce((max, volume) => volume.height > max.height ? volume : max);
  return {
    ...spec,
    footprint,
    additionalFootprints,
    rotationDeg: 0,
    width: Math.max(...xs) - Math.min(...xs),
    depth: Math.max(...zs) - Math.min(...zs),
    height: tallest.height,
    stories: tallest.levels,
    heightSource: 'ucsd_lidar',
    omitGenericRoofEquipment: true,
    mapLandmark: true,
    doorPortals,
    description: `${spec.name} in Marshall College’s Ridge Walk North neighborhood (facility ${survey.fac}).`,
  };
}

export function marshallSurveyVolumes(spec: BuildingSpec) {
  const survey = getSurvey(spec.id);
  if (!survey) return undefined;
  const origin = geoToWorld(spec.coord);
  const datum = sampleElevation(origin.x, origin.z);
  const entries = projectedEntrances(spec, survey);
  return modelRings(spec.id, survey).map(({ id, points, top, floors, start }) => {
    // Pilotis in the center of the Ridge Walk elevation shown in HMC N168.
    // The nearby lobby stays at the survey plane. Keep the arcade section
    // farther north and fit its floor to the DEM beneath each column.
    const edgeRecesses = id === '7486A_0' ? points.flatMap(([x, z], index) => {
      const [nx, nz] = points[(index + 1) % points.length];
      const dx = nx - x, dz = nz - z, length = Math.hypot(dx, dz);
      if (length < 26 || dz / length > -0.65) return [];
      const first = 0.55, last = 0.93;
      const depth = 3.6;
      const ground = sampleElevation(x + dx * (first + last) / 2, z + dz * (first + last) / 2) - datum;
      return [{ index, first, last, depth, ground, top: Math.max((top / floors) * 1.03, ground + 3.1) }];
    }) : [];
    return {
      id,
      ring: points.map(([x, z]): Point => [x - origin.x, z - origin.z]),
      top,
      floors,
      bottom: start || Math.min(-0.5, ...points.map(([x, z]) => sampleElevation(x, z) - datum - 0.5)),
      floorBase: start,
      bayWidth: spec.id.includes('malk') ? 2.25 : 2.65,
      curtain: id === 'umoja_glazed_link',
      sunshades: false,
      marshall: true,
      ...('style' in survey ? { marshallStyle: survey.style } : {}),
      ...(edgeRecesses.length ? { edgeRecesses } : {}),
      entryPoints: entries.filter((entry) => entry.id === id).map((entry) => {
        // The wall sill and closed door leaves follow the approach grade.
        const ground = sampleElevation(entry.x + entry.nx * 0.3, entry.z + entry.nz * 0.3) - datum;
        return { x: entry.x - origin.x, z: entry.z - origin.z, ground, label: entry.label };
      }),
    };
  });
}
