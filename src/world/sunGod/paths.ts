import type { PathSpec } from '../../types/world';
import { geoToWorld, worldToGeo } from '../projection';
import site from './site.json';

const REPLACED = new Set(site.replaced);

/** The walks and service roads drawn by the Sun God site guide people but have no ribbon, so they take the place of the mapped ones. */
export function withSunGodPaths(paths: readonly PathSpec[]): PathSpec[] {
  const cut = (path: PathSpec, keep: (x: number, z: number) => boolean): PathSpec =>
    ({ ...path, points: path.points.filter((point) => { const { x, z } = geoToWorld(point); return keep(x, z); }) });
  return [
    ...paths.filter(({ id }) => !REPLACED.has(id)).map((path) => {
      // The site draws the walk to Muir east of Ridge Walk, and the head of Mandeville Lane.
      if (path.id === 'osm_footway_77730583') return cut(path, (x) => x < -285);
      return path.id === 'osm_mandeville_lane_42853555' ? cut(path, (_x, z) => z > site.laneStart) : path;
    }),
    ...site.walks.map(({ id, name, width, wheels, points }): PathSpec => ({
      id, name, widthMeters: width, surface: wheels ? 'asphalt_walk' : 'concrete', onPaving: true, points: points.map(([x, z]) => worldToGeo(x, z)),
    })),
  ];
}
