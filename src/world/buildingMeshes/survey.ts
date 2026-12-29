import { tracedNorthCampusVolumes } from './northCampusSurvey';
import type { BuildingSpec } from '../../types/world';
import { JACOBS_TOWER_RING, JACOBS_WING_HEIGHT, JACOBS_WING_RING } from '../jacobsHallSurvey';
import { geoToWorld } from '../projection';
import { sampleElevation } from '../terrain';
import { PRICE_WEST_STORES } from '../priceWestStores';
import { marshallSurveyVolumes } from './marshallSurvey';
import { tritonCenterVolumes } from './tritonCenterSurvey';

type Point = readonly [number, number];

export function surveyedVolumes(site: BuildingSpec) {
  const northCampus = tracedNorthCampusVolumes(site);
  if (northCampus) return northCampus;
  const marshall = marshallSurveyVolumes(site);
  if (marshall) return marshall;
  const triton = tritonCenterVolumes(site);
  if (triton) return triton;
  const origin = geoToWorld(site.coord);
  const yaw = site.rotationDeg * Math.PI / 180;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const local = (point: BuildingSpec['coord']): Point => {
    const { x, z } = geoToWorld(point);
    return [(x - origin.x) * cos - (z - origin.z) * sin,
      (x - origin.x) * sin + (z - origin.z) * cos];
  };
  const datum = sampleElevation(origin.x, origin.z);

  function volume(id: string, points: readonly Point[], top: number, floors: number,
    floorBase = 0, curtain = false, sunshades = false) {
    const ring = points.filter(([x, z], i) => {
      const [nx, nz] = points[(i + 1) % points.length];
      return Math.hypot(nx - x, nz - z) > 0.01;
    });
    const area = ring.reduce((sum, [x, z], i) => {
      const [nx, nz] = ring[(i + 1) % ring.length];
      return sum + x * nz - nx * z;
    }, 0);
    if (ring.length < 3 || Math.abs(area) < 0.01 || top <= floorBase) {
      throw new Error(`Invalid survey volume ${site.id}/${id}.`);
    }
    if (area < 0) ring.reverse();
    const bottom = floorBase > 0 ? floorBase : Math.min(-0.6, ...ring.map(([x, z]) =>
      sampleElevation(origin.x + x * cos + z * sin, origin.z - x * sin + z * cos) - datum - 0.6));
    return {
      id, ring, top, floorBase, bottom, floors: Math.max(1, Math.round(floors)),
      bayWidth: site.windowBayWidth ?? (curtain ? 2.18 : 1.60), curtain, sunshades,
    };
  }

  if (site.id === 'price_center_west' && site.footprint && site.additionalFootprints?.[0]) {
    const main = site.footprint.map(local);
    const arcStart = main.findIndex(([x, z]) => Math.hypot(x - 20.47, z + 4.85) < 0.05);
    const arcEnd = main.findIndex(([x, z]) => Math.hypot(x - 6.62, z - 9.1) < 0.05);
    if (arcStart < 0 || arcEnd <= arcStart) throw new Error('Price Center West atrium controls no longer match the footprint.');
    const arc = Array.from({ length: 13 }, (_, i): Point => {
      const t = i / 12, u = 1 - t;
      return [u ** 3 * 20.47 + 3 * u ** 2 * t * 11.5 + 3 * u * t ** 2 * 7.5 + t ** 3 * 6.62,
        u ** 3 * -4.85 + 3 * u ** 2 * t * -5.5 + 3 * u * t ** 2 * 1.3 + t ** 3 * 9.1];
    });
    main.splice(arcStart, arcEnd - arcStart + 1, ...arc);
    const northGrade = sampleElevation(45, 126) - datum;
    const northRing = site.additionalFootprints[0].map(local);
    const storefronts = (volumeId: string) => PRICE_WEST_STORES
      .filter(({ volume, kind }) => volume === volumeId && kind !== 'bookstore_sign' && kind !== 'food_court')
      .map(({ id, kind, at: [x, z], facingYawRad }) => ({
        id, kind, x, z,
        // Sample just outside the wall so the 1 m DEM is not flattened by the roofline.
        ground: sampleElevation(origin.x + x + Math.sin(facingYawRad) * 0.4,
          origin.z + z + Math.cos(facingYawRad) * 0.4) - datum,
      }));
    const northBottom = Math.min(...northRing.map(([x,z]) => sampleElevation(origin.x + x, origin.z + z) - datum)) - 0.6;
    return [
      { ...volume('west_union', main, site.height, 3, 0, false, true),
        priceWest: true, arc, balcony: 3.16 - datum, storefronts: storefronts('west_union'),
        entrances: PRICE_WEST_STORES.filter(({ kind }) => kind === 'food_court').map(({ id, at: [x, z], facingYawRad }) => ({
          id, x, z, ground: sampleElevation(origin.x + x + Math.sin(facingYawRad) * 0.4,
            origin.z + z + Math.cos(facingYawRad) * 0.4) - datum,
        })),
        signs: PRICE_WEST_STORES.filter(({ kind }) => kind === 'bookstore_sign').map(({ id, at: [x, z] }) => ({ id, x, z, text: 'bookstore' })) },
      { ...volume('north_wing', northRing, northGrade + 8.4, 2, northGrade, false, true),
        priceWest: true, bottom: northBottom, storefronts: storefronts('north_wing'), entrances: [
          { id: 'price_west_library_walk_doors', x: -53, z: -37.7,
            ground: sampleElevation(18.6, 128.3) - datum },
        ] },
    ];
  }
  if (site.id === 'jacobs_hall') {
    // The campus survey records the upper tower as one extrusion. Fit the
    // missing silhouette steps from the Warren Mall photos without changing
    // the surveyed tower maximum or the footprints and height of its wings.
    const shoulder = -29.6;
    function clipTower(west: boolean): Point[] {
      const ring: Point[] = [];
      const inside = (x: number) => west ? x <= shoulder : x >= shoulder;
      for (const [i, [x, z]] of JACOBS_TOWER_RING.entries()) {
        const [nx, nz] = JACOBS_TOWER_RING[(i + 1) % JACOBS_TOWER_RING.length];
        if (inside(x)) ring.push([x, z]);
        if (inside(x) !== inside(nx)) {
          ring.push([shoulder, z + (nz - z) * (shoulder - x) / (nx - x)]);
        }
      }
      return ring;
    }

    // Two more doors are up on the roof garden.
    const entrances = site.doorPortals.filter(({ id }) => !/_(roof_lift|fallen_star)$/.test(id)).map(({ id, localOffset }) => {
      const [x, , z] = localOffset;
      return { id, x, z, ground: sampleElevation(origin.x + x, origin.z + z) - datum };
    });
    const rearShoulder = (id: string, left: number, right: number, north: number, south: number, top: number) =>
      volume(id, [[left, north], [right, north], [right, south], [left, south]], top, 1, JACOBS_WING_HEIGHT, true);
    return [
      { ...volume('surveyed_wings', JACOBS_WING_RING, JACOBS_WING_HEIGHT, 4, 0, false, true), mallFacade: true, entrances },
      rearShoulder('mall_west_glass_step', -70.5, -41.83, -11.2, -4.75, 20.0),
      volume('mall_tower_west_step', clipTower(true), 24.0, 2, JACOBS_WING_HEIGHT, true),
      volume('surveyed_tower', clipTower(false), site.height, 3, JACOBS_WING_HEIGHT, true),
      rearShoulder('mall_east_glass_step', -6.18, 10.8, -10.6, -4.8, 26.2),
      rearShoulder('mall_east_low_glass_step', 10.8, 23.7, -11.2, -5.2, 19.6),
    ];
  }
  if (!site.footprint || !['ucsd_lidar', 'usgs_lidar'].includes(site.heightSource ?? '')) {
    throw new Error(`Building ${site.id} needs a surveyed footprint and LiDAR height.`);
  }
  const curtain = site.style === 'glass_tech';
  const volumes = [site.footprint, ...site.additionalFootprints ?? []].map((outline, i) =>
    volume(`surveyed_shell_${i + 1}`, outline.map(local), site.height, site.stories, 0, curtain));
  if (site.upperVolume) {
    const upper = site.upperVolume;
    volumes.push(volume('surveyed_upper', upper.footprint.map(local), site.height + upper.height,
      upper.stories, site.height, curtain));
  }
  return volumes;
}
