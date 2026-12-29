/**
 * The pose and openings of the cottage, for the room inside. Its walls lean about 10 degrees and its floor only 4, another way,
 * which is what makes visitors dizzy. Numbers only: `site.ts` is read before any room is loaded.
 */
const RAD = Math.PI / 180;

/** The roof of Jacobs Hall that carries the garden, in world metres. */
export const ROOF_Y = 14.385;
/** Middle of the underside, in world metres, and the turn of the plan. */
export const HOUSE = { x: 215.022, y: 14.585, z: -25.406, yaw: -14 * RAD } as const;
/** Lean about the house's own x (south end down) and z (west side down). Together 10 degrees. */
export const LEAN = { x: 5.4 * RAD, z: 8.4 * RAD } as const;
/** The floor: 4 degrees, falling mostly to the south. */
export const FLOOR = { x: 3.6 * RAD, z: 1.72 * RAD, over: 0.45 } as const;
/** Outside of the walls, half width and half length, and their height. */
export const HALF = { w: 2.9, l: 3.6 } as const, WALL = 3.6, RIDGE = 5.9, THICK = 0.15;

export interface Opening { side: 'north' | 'south' | 'west' | 'east'; /** Along the wall, in the axes of the house. */ at: number; y0: number; y1: number; half: number; door?: true }
const window = (side: Opening['side'], at: number): Opening => ({ side, at, y0: 1.32, y1: 2.68, half: 0.48 });
export const DOOR: Opening = { side: 'north', at: -1.1, y0: 0.5, y1: 2.6, half: 0.46, door: true };
export const OPENINGS: readonly Opening[] = [
  window('west', -1.8), window('west', 1.8), window('south', -1.1), window('south', 1.25), window('east', 1.8), window('north', 1.25), DOOR,
];

type Vec = readonly [number, number, number];
/** From the axes of the house to the world: turned about z, then x, then up. */
export function houseToWorld([x, y, z]: Vec, lean: { x: number; z: number } = LEAN): [number, number, number] {
  const cz = Math.cos(lean.z), sz = Math.sin(lean.z), cx = Math.cos(lean.x), sx = Math.sin(lean.x), c = Math.cos(HOUSE.yaw), s = Math.sin(HOUSE.yaw);
  const a = x * cz - y * sz, b = x * sz + y * cz, h = b * cx - z * sx, d = b * sx + z * cx;
  return [HOUSE.x + a * c + d * s, HOUSE.y + h, HOUSE.z - a * s + d * c];
}
/** Corner of an opening on its wall: `u` runs along the wall and `out` away from the house. */
export function onWall({ side }: Opening, u: number, y: number, out: number): Vec {
  return side === 'north' ? [u, y, -HALF.l - out] : side === 'south' ? [u, y, HALF.l + out] : side === 'west' ? [-HALF.w - out, y, u] : [HALF.w + out, y, u];
}
