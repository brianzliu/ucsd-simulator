import type { PlanPoint } from '../facadeKit';

/*
 * Cognitive Science and Communication stand on one grid, turned 45.4 degrees from north: `u` metres north-east
 * and `v` metres south-east of an origin per building. Walls come from the campus facility outlines, roof levels
 * from the 2014 USGS lidar points, and the rest from the photographs and floor plans listed in
 * map-agents/areas/marshall/refs/SOURCES.md. This file has no imports at run time, so campus data can read it.
 */
export const GRID_YAW = 45.4 * Math.PI / 180;
export const GRID_COS = Math.cos(GRID_YAW), GRID_SIN = Math.sin(GRID_YAW);

export type Side = 'nw' | 'se' | 'ne' | 'sw';

/** Yaw (rotation.y) of something on a wall that faces this way. */
export const FACING: Record<Side, number> = {
  se: GRID_YAW, ne: GRID_YAW + Math.PI / 2, nw: GRID_YAW + Math.PI, sw: GRID_YAW - Math.PI / 2,
};

export const COGNITIVE_SCIENCE: PlanPoint = [-160, 75], COMMUNICATION: PlanPoint = [-245, -38];

/** World position of a grid point. */
export const gridPoint = (origin: PlanPoint, u: number, v: number): PlanPoint =>
  [origin[0] + u * GRID_COS + v * GRID_SIN, origin[1] - u * GRID_SIN + v * GRID_COS];

/** Real entrances, for buildings whose survey outline gives no door. */
export const MARSHALL_DOORS: Record<string, { label: string; point: PlanPoint; yaw: number }> = {
  cog_sci_building: { label: 'Cognitive Science Lobby', point: gridPoint(COGNITIVE_SCIENCE, -9.6, 24.1), yaw: FACING.sw },
  osm_communications_31839391: { label: 'Communication Entrance', point: gridPoint(COMMUNICATION, -15.2, 18.7), yaw: FACING.se },
};
