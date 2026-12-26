import type { BuildingSpec, DoorPortalSpec } from '../../types/world';
import { geoToWorld, worldToGeo } from '../projection';
import { sampleElevation } from '../terrain';
import trace from './northCampusTrace.json';

type SurveyVolume = {
  id: string;
  kind: string;
  topMeters: number;
  levels: number;
  ring: number[][];
};
type PhotoFeature = { name: string; kind: string; points: number[][] };
const features: Record<string, PhotoFeature[]> = { ...trace.sixth.photoFeatures, ...trace.rimac.photoFeatures };
// The Social Sciences Public Engagement Building is the south half of the Ridge Walk Academic
// Complex. The survey models it as sixth_academic_podium_2 under the shared tower, so its lobby is a
// survey entry on that podium: the angled north face under the tower overhang, off the Scholars plaza.
// The location is inferred from the footprint (no OSM entrance node or lobby photo was found).
const SOCIAL_SCIENCES_LOBBY = 'Social Sciences lobby';
features.sixth_academic = [...(features.sixth_academic ?? []),
  { name: SOCIAL_SCIENCES_LOBBY, kind: 'entry', points: [[-303.15, 29.82]] }];
const volumes: Record<string, SurveyVolume[]> = { ...trace.sixth.volumes, ...trace.rimac.volumes };
const ACADEMIC = 'osm_arts_and_humanities_893580777';
export const SIXTH_SOCIAL_SCIENCES_ALIAS = 'osm_social_sciences_public_engagement_bu_893580778';
const surveyId = (id: string) => id === ACADEMIC ? 'sixth_academic' : id;

function nearestEdge(points: number[][], x: number, z: number, facing?: number) {
  const edges = points.map(([ax, az], i) => {
    const [bx, bz] = points[(i + 1) % points.length];
    const dx = bx - ax;
    const dz = bz - az;
    const length = Math.hypot(dx, dz);
    const margin = Math.min(0.44, 2 / length);
    const t = Math.max(margin, Math.min(1 - margin, ((x - ax) * dx + (z - az) * dz) / length ** 2));
    const px = ax + dx * t;
    const pz = az + dz * t;
    const sign = Math.sign(points.reduce((sum, [vx, vz], j) => {
      const [nx, nz] = points[(j + 1) % points.length];
      return sum + vx * nz - nx * vz;
    }, 0));
    return { x: px, z: pz, angle: Math.atan2(sign * dz, -sign * dx), length,
      distance: Math.hypot(px - x, pz - z) };
  });
  const preferred = edges.filter(({ length, angle }) => length > 3 &&
    (facing === undefined || Math.cos(angle - facing) > 0.64));
  return (preferred.length ? preferred : edges.filter(({ length }) => length > 3)).sort((a, b) => a.distance - b.distance)[0];
}

function entries(id: string, survey: SurveyVolume[]) {
  return (features[id] ?? []).filter(({ kind }) => kind === 'entry').flatMap(({ name, points: [[x, z]] }) => {
    const facing = name === 'arena public doors' || name === 'lecture hall entry' ? 0 :
      name === 'west fitness lobby' ? -Math.PI / 2 : name === 'north access' ? Math.PI : undefined;
    const closest = survey.filter(({ kind }) => kind !== 'tower').map((volume) => ({
      volume, edge: nearestEdge(volume.ring, x, z, facing),
    })).sort((a, b) => a.edge.distance - b.edge.distance)[0];
    return closest ? [{ name, ...closest.edge, volumeId: closest.volume.id }] : [];
  });
}

function socialSciencesPortal(spec: BuildingSpec): BuildingSpec {
  // Geometry comes from the academic survey mesh, so the OSM block is not extruded (buildings.ts).
  // Only the portal moves onto the surveyed lobby; the spec stays for names, the map and missions.
  const entry = entries('sixth_academic', volumes.sixth_academic)
    .find(({ name }) => name === SOCIAL_SCIENCES_LOBBY);
  if (!entry) return spec;
  const origin = geoToWorld(spec.coord);
  const existing = spec.doorPortals[0];
  return {
    ...spec, rotationDeg: 0,
    doorPortals: existing ? [{
      ...existing,
      localOffset: [entry.x - origin.x + Math.sin(entry.angle) * 0.95, 0,
        entry.z - origin.z + Math.cos(entry.angle) * 0.95],
      facingYawRad: entry.angle,
    }] : spec.doorPortals,
  };
}

export function applyNorthCampusSurvey(spec: BuildingSpec): BuildingSpec {
  if (spec.id === SIXTH_SOCIAL_SCIENCES_ALIAS) return socialSciencesPortal(spec);
  const cityId = surveyId(spec.id);
  const surveyed = volumes[cityId];
  if (!surveyed) return spec;
  const grounds = surveyed.filter(({ kind }) => kind !== 'tower');
  const points = grounds.flatMap(({ ring }) => ring);
  const xs = points.map(([x]) => x);
  const zs = points.map(([, z]) => z);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2;
  const z = (Math.min(...zs) + Math.max(...zs)) / 2;
  const origin = spec.id === 'sixth_catalyst' ? geoToWorld(spec.coord) : { x, z };
  const [base, ...others] = grounds.map(({ ring }) => ring.map(([px, pz]) => worldToGeo(px, pz)));
  const tower = surveyed.find(({ kind }) => kind === 'tower');
  const podium = Math.max(...grounds.map(({ topMeters }) => topMeters));
  const named = entries(cityId, surveyed).filter(({ name }) => name !== SOCIAL_SCIENCES_LOBBY);
  const doorPortals = named.map((entry, i): DoorPortalSpec => {
    const existing = spec.doorPortals[i];
    return {
      id: existing?.id ?? `${spec.id}_entry_${i + 1}`,
      buildingId: spec.id, label: entry.name,
      localOffset: [entry.x - origin.x + Math.sin(entry.angle) * 0.95, 0,
        entry.z - origin.z + Math.cos(entry.angle) * 0.95],
      facingYawRad: entry.angle,
      interiorSceneId: existing?.interiorSceneId ?? `${spec.id}_interior`,
      spawnPointId: existing?.spawnPointId ?? 'entry', status: existing?.status ?? 'coming_soon',
    };
  });
  return {
    ...spec, coord: worldToGeo(origin.x, origin.z), rotationDeg: 0,
    width: Math.max(...xs) - Math.min(...xs), depth: Math.max(...zs) - Math.min(...zs),
    height: podium, stories: Math.max(...grounds.map(({ levels }) => levels)),
    heightSource: 'ucsd_lidar',
    footprint: base, additionalFootprints: others,
    upperVolume: tower ? {
      footprint: tower.ring.map(([px, pz]) => worldToGeo(px, pz)),
      height: tower.topMeters - podium, stories: Math.max(1, tower.levels - (spec.id === 'sixth_catalyst' ? 2 : 4)),
    } : undefined,
    doorPortals: doorPortals.length ? doorPortals : spec.doorPortals,
    omitGenericRoofEquipment: true,
  };
}

export function tracedNorthCampusVolumes(site: BuildingSpec) {
  const id = surveyId(site.id);
  const surveyed = volumes[id];
  if (!surveyed) return;
  const origin = geoToWorld(site.coord);
  const datum = sampleElevation(origin.x, origin.z);
  const doors = entries(id, surveyed);
  const photo = features[id] ?? [];
  return surveyed.map((v) => {
    const ring = v.ring.map(([x, z]) => [x - origin.x, z - origin.z] as [number, number]);
    const area = ring.reduce((sum, [x, z], i) => {
      const [nx, nz] = ring[(i + 1) % ring.length];
      return sum + x * nz - nx * z;
    }, 0);
    if (area < 0) ring.reverse();
    // Podium and tower features share the same survey datum. Tall blocks
    // start at the top of their clustered low-rise bases.
    const floorBase = v.kind === 'tower' ? site.height : 0;
    const bottom = Math.min(-0.6, ...v.ring.map(([x, z]) =>
      sampleElevation(x, z) - datum - 0.75));
    // Towers are wider than their low-rise bases in places. Those faces
    // must still reach the ground instead of hovering over open air.
    const groundBottom = bottom;
    const supports = v.kind === 'tower'
      ? surveyed.filter((o) => o.kind !== 'tower').map((o) =>
        o.ring.map(([x, z]) => [x - origin.x, z - origin.z] as [number, number]))
      : [];
    const tops = v.kind === 'tower' || !site.upperVolume;
    return {
      id: v.id, kind: v.kind, ring, top: v.topMeters, bottom, floorBase, groundBottom,
      ringGround: v.ring.map(([x, z]) => sampleElevation(x, z) - datum),
      supports,
      porches: v.kind === 'tower' ? doors.map((d) => [d.x - origin.x, d.z - origin.z] as [number, number]) : [],
      floors: v.kind === 'tower' ? site.upperVolume?.stories ?? 1 : v.levels,
      bayWidth: 2.6, curtain: false, sunshades: false,
      northCampus: id,
      entrances: doors.filter(({ volumeId }) => volumeId === v.id).map((entry, i) => ({
        id: `${id}_door_${i + 1}`, name: entry.name, x: entry.x - origin.x, z: entry.z - origin.z,
        ground: sampleElevation(entry.x, entry.z) - datum,
      })),
      photoFeatures: photo.filter((f) => f.kind !== 'equipment' || tops).map((f) => ({
        ...f, points: f.points.map(([x, z]) => [x - origin.x, z - origin.z]),
      })),
    };
  });
}
