/** The lobby of Jacobs Hall in its own axes: metres east and south of the datum of the campus survey, from the floor of the south lobby. */
import type { Placing } from '../room';

export const PLACE: Placing = { x: 247.722, y: -1.833, z: -37.706, yaw: 0 };
/** Floors over the lobby. The storeys outside are 4.27 m high. */
export const SECOND = 3.415, THIRD = 7.68, FOURTH = 11.95, ROOF = 16;
/** The atrium behind the tall south glass, and the edge of the landings over it. */
export const ATRIUM = { x0: -50, x1: -41.2, z0: -12.6, z1: 2.8, edge: -7.5 } as const;
/** The passage from the atrium to the hall on Warren Mall. */
export const PASSAGE = { z0: -12.2, z1: -7.8, high: 3 } as const;
export const MAKER = { x0: -39, x1: -8.9, z0: -22, z1: -12.4 } as const;
export const LOUNGE = { x0: -22.6, x1: -13.3, z1: -1.75, high: 7.72 } as const;
/** The two lower halls, with the floors of their doors outside. */
export const MALL = { x0: -1.4, x1: 8, z0: -12.2, z1: -2.3, y: -0.854 } as const;
export const WEST = { x0: -75.1, x1: -55.5, z0: -19.2, z1: -12.3, y: -1.305 } as const;
export const LANDING = { x0: -53.2, x1: -50, z0: -19.2, z1: -9 } as const;
