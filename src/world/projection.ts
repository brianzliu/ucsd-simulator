import type { GeoCoord, WorldCoord } from '../types/world';

/** Geisel Library center (world origin 0, 0, 0) */
export const ORIGIN_GEO: GeoCoord = {
  lat: 32.88116,
  lon: -117.23765,
};

/** Geisel ground plaza elevation in meters above sea level (USGS NED 10m DEM) */
export const ORIGIN_ASL_METERS = 112.608;

/** Approximate meters per degree of latitude at 32.88116 deg N */
export const METERS_PER_DEG_LAT = 110900;

/** Approximate meters per degree of longitude at 32.88116 deg N (111320 * cos(32.88116 deg)) */
export const METERS_PER_DEG_LON = 93480;

/**
 * Converts a geographic coordinate (WGS84 lat/lon) into 1:1 local metric world coordinates.
 * +X = East, +Y = Up (0 = 112.608m ASL), -Z = North, +Z = South.
 */
export function geoToWorld(coord: GeoCoord, y = 0): WorldCoord {
  return {
    x: (coord.lon - ORIGIN_GEO.lon) * METERS_PER_DEG_LON,
    y,
    z: -(coord.lat - ORIGIN_GEO.lat) * METERS_PER_DEG_LAT,
  };
}

/**
 * Converts 1:1 metric world coordinates back into geographic coordinates (lat/lon).
 */
export function worldToGeo(x: number, z: number): GeoCoord {
  return {
    lat: ORIGIN_GEO.lat - z / METERS_PER_DEG_LAT,
    lon: ORIGIN_GEO.lon + x / METERS_PER_DEG_LON,
  };
}

/**
 * Computes horizontal Euclidean distance in meters between two world coordinates.
 */
export function distanceMeters2D(a: WorldCoord, b: WorldCoord): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
