/*
 * The Fleet (1960s): six halls of split-face block. Each is two offset blocks, and each block is two rows of rooms
 * under shed roofs that dip to the corridor between them. An open stair stands where the blocks meet on the north.
 * Roof heights are the 2014 lidar; the walls follow photographs of Meteor, Discovery and Galathea.
 */
type Rect = readonly [x0: number, x1: number, z0: number, z1: number];
interface Hall {
  /** Plan of the northern and the southern block. */
  north: Rect;
  south: Rect;
  /** Heights of the high eaves of both blocks. */
  eaves: readonly [north: number, south: number];
  /** Colour of the panels under the windows. */
  accent: number;
}

const RED = 0xb8402c, ORANGE = 0xc9682a, MAROON = 0x7c2f2b;
export const HALLS: Record<string, Hall> = {
  osm_atlantis_hall_31841606: { north: [-449.6, -434.2, 796.2, 811.9], south: [-458.8, -442.4, 802.7, 817.6], eaves: [25.3, 24.3], accent: RED },
  osm_beagle_hall_31842191: { north: [-470.3, -454.8, 773, 788.6], south: [-479.4, -463, 779.4, 794.2], eaves: [24.3, 23.3], accent: ORANGE },
  osm_challenger_hall_31842540: { north: [-451.5, -436.6, 765.7, 781], south: [-439.1, -424.9, 772.2, 785.7], eaves: [25.3, 24.4], accent: MAROON },
  osm_discovery_hall_31838973: { north: [-396.8, -382.4, 772.3, 787.4], south: [-407.1, -392, 778.5, 793.5], eaves: [26.3, 25.3], accent: ORANGE },
  osm_meteor_hall_31844551: { north: [-376.3, -361, 795.7, 811.3], south: [-386.1, -370.5, 802.2, 817.2], eaves: [27.3, 26.3], accent: RED },
  osm_galathea_hall_31843384: { north: [-414.9, -399.9, 804.1, 819.1], south: [-401.1, -388.9, 810.2, 825.4], eaves: [26.3, 25.3], accent: MAROON },
};

export const STOREY = 2.7, FLOORS = 4, CORE = 4, STAIR = 5.6, CORRIDOR = 0.75;
/** First floor below the high eave. */
export const BASE = STOREY * FLOORS + 0.85;

/** World point in front of the open stair of a hall, for its door. */
export function fleetDoor(id: string) {
  const { north, south } = HALLS[id], west = north[0] > south[0];
  return { x: west ? north[0] + CORE / 2 : north[1] - CORE / 2, z: north[2] - 2.6, yaw: Math.PI };
}
