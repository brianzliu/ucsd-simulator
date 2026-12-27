import type { PathSpec } from '../../types/world';
import { geoToWorld, worldToGeo } from '../projection';
import site from './site.json';

const REPLACED = new Set(site.replaced);

/** The walks and service roads drawn by the Sun God site guide people but have no ribbon, so they take the place of the mapped ones. */
export function withSunGodPaths(paths: readonly PathSpec[]): PathSpec[] {
  /** The part of a path that is kept, with a new end exactly where it was cut. */
  const cut = (path: PathSpec, keep: (x: number, z: number) => boolean): PathSpec => {
    const run = path.points.map((point) => geoToWorld(point)), points: PathSpec['points'] = [];
    run.forEach((p, i) => {
      const before = run[i - 1], kept = keep(p.x, p.z);
      if (before && keep(before.x, before.z) !== kept) {
        let [inside, outside] = kept ? [p, before] : [before, p];
        for (let n = 0; n < 12; n++) {
          const middle = { ...p, x: (inside.x + outside.x) / 2, z: (inside.z + outside.z) / 2 };
          if (keep(middle.x, middle.z)) inside = middle; else outside = middle;
        }
        points.push(worldToGeo(inside.x, inside.z));
      }
      if (kept) points.push(path.points[i]);
    });
    return { ...path, points };
  };
  return [
    ...paths.filter(({ id }) => !REPLACED.has(id)).map((path) => {
      // The site draws the walk to Muir east of Ridge Walk, and the head of Mandeville Lane. The road reaches 1.3 m under it, because its end is askew.
      if (path.id === 'osm_footway_77730583') return cut(path, (x) => x < -285);
      return path.id === 'osm_mandeville_lane_42853555' ? cut(path, (_x, z) => z > site.laneStart - 1.3) : path;
    }),
    ...site.walks.map(({ id, name, width, wheels, points }): PathSpec => ({
      id, name, widthMeters: width, surface: wheels ? 'asphalt_walk' : 'concrete', onPaving: true, points: points.map(([x, z]) => worldToGeo(x, z)),
    })),
  ];
}
