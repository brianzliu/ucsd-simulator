import { OCEAN_Y } from '../../terrain';

/**
 * Scripps Pier alignment. The OSM centreline runs from the bluff gate to (-1839.7, 1562.9); the aerial
 * puts the tip about 10 m further, which matches the published 1,084 ft (330 m) length.
 */
export const PIER_LINE = { x: -1536, z: 1666, dx: -0.9469, dz: -0.3215, length: 330 } as const;

/** Deck height above sea level: the bluff grade at the gate (1 m DEM). */
export const PIER_DECK_ASL = 9.2;
export const PIER_DECK_Y = OCEAN_Y + PIER_DECK_ASL;
