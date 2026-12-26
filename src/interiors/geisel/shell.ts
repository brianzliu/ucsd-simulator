/**
 * Where the glass, floors and piers of the library stand, taken from `src/world/geiselTower.ts` and `geiselEntrance.ts`. Metres from
 * the middle of the tower: x east, z south, y above the paving at the south doors. Plain numbers, because `site.ts` needs them too.
 */
import type { Pane, RoomView } from '../site';

export type Spot = readonly [x: number, z: number];
/** The middle of the tower on the campus map. */
export const CENTRE = { x: 6.525, z: 2.407 };
const DECK = 5.4;

/** South doors: the clear width between the walls of the passage, and the line of the glass. */
export const ENTRY = { x0: 0.675 - CENTRE.x, x1: 10.725 - CENTRE.x, z: 26.3 - CENTRE.z, head: 4.05, panes: 9 };
export const FORUM_Y = DECK;
/** Half the width of the core, below and above the forum. */
export const CORE = 8.45, UPPER_CORE = 8.14;
/** The piers come down through the main floor, four on each side of the tower. */
export const PIERS = [-10.3, -3.43, 3.43, 10.3] as const, PIER_LINE = 17.05;

type Corner = readonly [across: number, along: number];
export interface Floor {
  number: 4 | 5 | 6 | 7 | 8; y: number;
  /** Height of the glass, which is also that of the ceiling. */
  high: number; plan: readonly Corner[]; title: string; rule: string; paint: string;
}
// `plan` holds the corners of the glass between the end of a long face and the diagonal; the rest follows by turning and mirroring.
const SMALL: readonly Corner[] = [[17.55, 12.36], [15.11, 12.36], [15.11, 15.11]], MIDDLE: readonly Corner[] = [[24.45, 12.37], [18.12, 12.37], [18.12, 18.12]];
export const FOUR: Floor = { number: 4, y: DECK + 9, high: 3.2, plan: SMALL, title: 'East Asia Collection', rule: 'Quiet voices, please.', paint: '#8a3b2c' };
export const FIVE: Floor = { number: 5, y: DECK + 13.1, high: 3.24, plan: MIDDLE, title: 'Quiet study', rule: 'Low voices. No calls.', paint: '#2f5a48' };
export const SIX: Floor = { number: 6, y: DECK + 17.24, high: 3.11, plan: [[31.2, 12.05], [24.6, 12.05], [24.6, 17.8], [20.4, 17.8], [20.4, 20.4]], title: 'Quiet study', rule: 'Low voices. No calls.', paint: '#7c4a2a' };
export const SEVEN: Floor = { number: 7, y: DECK + 21.25, high: 3.05, plan: MIDDLE, title: 'Quiet study', rule: 'Whispers only.', paint: '#5b4560' };
export const EIGHT: Floor = { number: 8, y: DECK + 25.2, high: 3.3, plan: SMALL, title: 'Silent study', rule: 'No talking. Phones away.', paint: '#20384a' };
export const TOWER = [FOUR, FIVE, SIX, SEVEN, EIGHT] as const;

/** The four sides of the tower, as the yaw that looks out of them: south, east, north and west. */
export const SIDES = [0, Math.PI / 2, Math.PI, -Math.PI / 2] as const;
/** A point `out` metres from the middle of the tower on one side and `along` metres to the right, as seen from outside. */
export const on = (side: number, out: number, along: number): Spot => {
  const s = [0, 1, 0, -1][side], c = [1, 0, -1, 0][side];
  return [out * s + along * c, out * c - along * s];
};

/** One flat stretch of glass, from left to right as seen from outside. */
export interface Glazing { a: Spot; b: Spot; side: number; panes: number }
export function glazing({ plan }: Floor): Glazing[] {
  const walls: Glazing[] = [], add = (side: number, out: number, from: number, to: number): void => {
    walls.push({ a: on(side, out, from), b: on(side, out, to), side, panes: Math.max(1, Math.round((to - from) / 1.372)) });
  };
  for (let side = 0; side < 4; side++) {
    add(side, plan[0][0], -plan[0][1], plan[0][1]);
    // The steps back towards the corners, on both ends of the long face.
    const steps = [...plan, ...[...plan].reverse().filter(([p, q]) => p !== q).map(([p, q]) => [q, p] as const)];
    for (let i = 2; i < steps.length; i += 2) {
      const out = steps[i][0], near = steps[i - 1][1], far = steps[i][1];
      add(side, out, near, far); add(side, out, -far, -near);
    }
  }
  return walls;
}
/** The floor as one outline. */
export function outline({ plan }: Floor): Spot[] {
  const eighth = [...plan, ...[...plan].reverse().filter(([p, q]) => p !== q).map(([p, q]) => [q, p] as const)];
  return [1, 0, 3, 2].flatMap((side) => eighth.map(([p, q]) => on(side, p, -q)));
}

/** The glass between the uprights that the shader outside draws, 2 cm in front of it. */
function panes({ a, b, side, panes: count }: Glazing, y0: number, y1: number, bar = 0.036): Pane[] {
  const [nx, nz] = on(side, 0.02, 0), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const at = (d: number): Spot => [CENTRE.x + a[0] + (b[0] - a[0]) * d / l + nx, CENTRE.z + a[1] + (b[1] - a[1]) * d / l + nz];
  return Array.from({ length: count }, (_, i) => ({ from: at(i * l / count + bar), to: at((i + 1) * l / count - bar), y0, y1 }));
}

const eye = ([x, z]: Spot, y: number): RoomView['eye'] => [CENTRE.x + x, y, CENTRE.z + z];
const NAMES = ['south', 'east', 'north', 'west'], CORNERS = [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const;
/** Ceiling of the pictures, less a little. Glass that reaches higher, as on floor 8, looks a few centimetres lower into them. */
const CEILING = SIX.high - 0.09;
/**
 * One picture for each long face and one for each corner, whose steps cannot be seen from the wings. They are taken on floor 6, the
 * widest, and serve all floors, so that the whole tower is lit alike from far away.
 */
function look(floor: Floor): RoomView[] {
  const walls = glazing(floor), top = floor.high - 0.18, y = floor.y + 1.75 + Math.max(0, top - CEILING), long = (wall: Glazing): boolean => wall.panes > 10;
  const view = (name: string, at: Spot, its: readonly Glazing[]): RoomView => ({
    id: `${floor.number}-${name}`, ...floor === SIX ? { inside: true } : { like: `6-${name}` }, eye: eye(at, y), reach: 230, clear: 0.045, panes: its.flatMap((wall) => panes(wall, floor.y + 0.12, floor.y + top)),
  });
  return [
    ...SIDES.map((_, side) => view(NAMES[side], on(side, 27.9, 0), walls.filter((wall) => long(wall) && wall.side === side))),
    ...CORNERS.map(([x, z]) => view(`${z > 0 ? 'south' : 'north'}${x > 0 ? 'east' : 'west'}`, [x * 15.2, z * 15.2], walls.filter((wall) => !long(wall) && (wall.a[0] + wall.b[0]) * x > 0 && (wall.a[1] + wall.b[1]) * z > 0))),
  ];
}
export const VIEWS: readonly RoomView[] = [
  // Taken from in front of the doors, because the piers hide most of the lobby from anywhere inside.
  { id: 'doors', eye: eye([-0.83, ENTRY.z + 6], 1.7), reach: 230, clear: 0.22, panes: panes({ a: [ENTRY.x0, ENTRY.z], b: [ENTRY.x1, ENTRY.z], side: 0, panes: ENTRY.panes }, 0.08, ENTRY.head - 0.02, 0.03) },
  ...TOWER.flatMap(look),
];
