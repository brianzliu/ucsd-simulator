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

const N = Math.PI, E = Math.PI / 2, S = 0, W = -Math.PI / 2;

/** Real entrances, for buildings whose survey outline gives no door. Those of the residence halls and the Extension offices are estimated. */
export const MARSHALL_DOORS: Record<string, { label: string; point: PlanPoint; yaw: number }> = {
  cog_sci_building: { label: 'Cognitive Science Lobby', point: gridPoint(COGNITIVE_SCIENCE, -9.6, 24.1), yaw: FACING.sw },
  osm_communications_31839391: { label: 'Communication Entrance', point: gridPoint(COMMUNICATION, -15.2, 18.7), yaw: FACING.se },
  osm_solidarity_1577965881: { label: 'Solidarity Entrance', point: [-545.9, -252.5], yaw: S },
  osm_revolutionary_1577965880: { label: 'Revolutionary Entrance', point: [-527.4, -251.2], yaw: S },
  osm_quest_1577965879: { label: 'Quest Entrance', point: [-506.6, -262], yaw: E },
  osm_peace_1577965876: { label: 'Peace Entrance', point: [-483.4, -256.8], yaw: S },
  osm_opportunity_1577965877: { label: 'Opportunity Entrance', point: [-465.3, -258.2], yaw: E },
  osm_narrative_1577965878: { label: 'Narrative Entrance', point: [-462.4, -255], yaw: W },
  osm_truth_1577965882: { label: 'Truth Entrance', point: [-545.9, -214.4], yaw: E },
  osm_unity_1577965883: { label: 'Unity Entrance', point: [-523.6, -208.4], yaw: E },
  osm_voice_1577965884: { label: 'Voice Entrance', point: [-503.7, -198.8], yaw: E },
  osm_a_1112668821: { label: 'A Entrance', point: [-536.2, -47.6], yaw: N },
  osm_c_1581730804: { label: 'C Entrance', point: [-519.3, -60.2], yaw: W },
  osm_f_31841108: { label: 'F Entrance', point: [-525.6, -72.6], yaw: E },
  osm_b_31838907: { label: 'B Entrance', point: [-549.5, -107.7], yaw: N },
  osm_d_31840760: { label: 'D Entrance', point: [-528, -108.6], yaw: S },
  osm_e_31808133: { label: 'E Entrance', point: [-512.2, -105.2], yaw: N },
  osm_h_1112153938: { label: 'H Entrance', point: [-532.8, -159.4], yaw: S },
  osm_j_31809850: { label: 'J Entrance', point: [-536.4, -135], yaw: S },
  osm_k_31808523: { label: 'K Entrance', point: [-509.3, -134.7], yaw: S },
  osm_g_31839469: { label: 'G Entrance', point: [-545.9, -127.5], yaw: E },
  osm_n_31844528: { label: 'N Entrance', point: [-545.9, -152], yaw: E },
  osm_m_31841321: { label: 'M Entrance', point: [-504, -163.9], yaw: S },
  osm_o_west_1581730799: { label: 'O West Entrance', point: [-471.2, -107.5], yaw: E },
  osm_o_east_1581730800: { label: 'O East Entrance', point: [-459.5, -110.7], yaw: S },
  osm_p_628631363: { label: 'P Entrance', point: [-462.6, -100], yaw: S },
};
