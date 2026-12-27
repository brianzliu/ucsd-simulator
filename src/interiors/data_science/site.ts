import type { InteriorSite, Pane, RoomView } from '../site';

/**
 * Everything that depends on the outer walls stands in this file, in campus metres, as drawn by
 * `districts/westMesa/dataScience.ts`: move a wall or a window there and move it here. The room's axes run along the map,
 * x to the east and z to the south, and its origin is the north-west corner of the building at the height of the walk outside.
 */
export const PLACE = { x: 351, y: -4.66, z: 32.4, yaw: 0 } as const;
/** From campus metres to the axes of the room. */
export const X = (x: number): number => x - PLACE.x, Y = (y: number): number => y - PLACE.y, Z = (z: number): number => z - PLACE.z;

export const WALL = {
  west: 351, north: 32.4, east: 366.1, notch: [361.7, 35.8], wingNorth: 51.5, wingStep: [380, 54.1], wingEast: 386, garden: 64.3,
  /** Lift and stair tower beside the entrance, and the south wing with the garden room before it. */
  tower: [361, 55.3, 63.6], south: 361.2, porch: [366.05, 74.15],
} as const;
/** The walls are this thick and the glass stands at the back of them. */
export const THICK = 0.3;
/** Floor of the second storey, above that of the first. */
export const UPPER = 3.61;

/** An opening from one campus coordinate to another along its wall, and from one height to another. */
export interface Glass { a: number; b: number; y0: number; y1: number }
const low = { y0: -3.95, y1: -2.45 }, high = { y0: -0.1, y1: 1.4 };
export const GLASS = {
  entrance: { a: 45, b: 51.6, y0: -4.5, y1: 2.1 }, door: { a: 52.1, b: 54.2, y0: PLACE.y, y1: -2.45 }, above: { a: 51.9, b: 54.6, y0: -1.9, y1: 2.1 },
  west: { a: 36.6, b: 43.6, ...low }, westUp: { a: 36.6, b: 43.6, ...high }, north: { a: 351.9, b: 357.4, ...low }, northUp: { a: 351.9, b: 357.4, ...high },
  east: { a: 37.2, b: 50.4, ...low }, eastUp: { a: 37.2, b: 50.4, ...high }, wing: { a: 367.4, b: 378.8, ...low }, wingEast: { a: 59.9, b: 63.6, ...low },
  garden: { a: 366.6, b: 383, y0: -4.4, y1: -2.3 }, porchEast: { a: 65.6, b: 73.4, y0: -4.5, y1: -2.3 }, porchSouth: { a: 362.8, b: 365.4, y0: -4.5, y1: -2.3 },
  tutors: { a: 74.4, b: 78.6, ...low },
} satisfies Record<string, Glass>;
/** Pair of doors between the hall and the garden, along the garden wall. */
export const GARDEN_DOOR = [373.4, 375.4] as const;

/** Panes 2 cm before the glass, by the way their wall faces. */
const IN = THICK - 0.02;
const west = ({ a, b, y0, y1 }: Glass): Pane => ({ from: [WALL.west + IN, a], to: [WALL.west + IN, b], y0, y1 });
const north = (line: number, { a, b, y0, y1 }: Glass): Pane => ({ from: [b, line + IN], to: [a, line + IN], y0, y1 });
const south = (line: number, { a, b, y0, y1 }: Glass): Pane => ({ from: [a, line - IN], to: [b, line - IN], y0, y1 });
const east = (line: number, { a, b, y0, y1 }: Glass): Pane => ({ from: [line - IN, b], to: [line - IN, a], y0, y1 });
const part = (glass: Glass, i: number, of: number): Glass => ({ ...glass, a: glass.a + (glass.b - glass.a) * i / of, b: glass.a + (glass.b - glass.a) * (i + 1) / of });
/** Leaves of the doors, whose glass is set 7 cm before the wall. */
const gardenLeaf = (i: number): Pane => { const w = (GARDEN_DOOR[1] - GARDEN_DOOR[0]) / 2, x = GARDEN_DOOR[0] + i * w; return { from: [x + 0.13, WALL.garden + 0.095], to: [x + w - 0.13, WALL.garden + 0.095], y0: PLACE.y + 0.1, y1: -2.68 }; };
const leaf = (i: number): Pane => { const w = (GLASS.door.b - GLASS.door.a) / 2, z = GLASS.door.a + i * w; return { from: [WALL.west - 0.095, z + 0.13], to: [WALL.west - 0.095, z + w - 0.13], y0: PLACE.y + 0.1, y1: -2.68 }; };

const head = PLACE.y + 1.7, over = PLACE.y + UPPER + 1.7, split = -0.1;
const view = (id: string, eye: RoomView['eye'], panes: Pane[], more: Partial<RoomView> = {}): RoomView => ({ id, eye, panes, clear: 0.7, ...more });

export const SITE: InteriorSite = {
  id: 'data_science', title: 'Halıcıoğlu Data Science Institute', note: 'First and second floor',
  doors: ['osm_literature_31842826_main'],
  views: [
    view('entrance', [353.4, head, 49.5], [west({ ...GLASS.entrance, y1: split }), leaf(0), leaf(1)], { clear: 0.8, deep: 7, reach: 90 }),
    view('gallery', [353.4, over, 50], [west({ ...GLASS.entrance, y0: split }), west(GLASS.above)], { clear: 0.75, deep: 7, reach: 90 }),
    view('seminar', [353.2, head, 40], [west(GLASS.west)]), view('seminar_north', [354.6, head, 34.6], [north(WALL.north, GLASS.north)]),
    ...[0, 1].map((i) => view(`commons_${i + 1}`, [363.8, head, 40.5 + i * 6.6], [east(WALL.east, part(GLASS.east, i, 2))])),
    ...[0, 1].map((i) => view(`hall_${i + 1}`, [370.7 + i * 8.2, head, 62], [south(WALL.garden, part(GLASS.garden, i, 2)), gardenLeaf(i)], { clear: 0.75 })),
    view('corridor', [373, head, 53.2], [north(WALL.wingNorth, GLASS.wing)], { deep: 2.5 }),
    view('garden_room', [364, head, 69.5], [east(WALL.porch[0], GLASS.porchEast)], { deep: 4 }),
    view('loft_west', [353.2, over, 40], [west(GLASS.westUp)]), view('loft_north', [354.6, over, 34.6], [north(WALL.north, GLASS.northUp)]),
    view('loft_east', [363.8, over, 43.8], [east(WALL.east, GLASS.eastUp)]),
  ],
};
