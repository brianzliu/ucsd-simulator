import type { InteriorSite, Pane } from '../site';

/**
 * The building stands on the corner of its courtyard, as in `districts/warren/cse.ts`. The room's origin is the middle of the
 * glass entrance, with +z leading in.
 */
export const PLACE = { x: 363.9, y: -4.345, z: -84.3, yaw: Math.atan2(0.95733, -0.28901) } as const;
const { x: X, y: Y, z: Z } = PLACE, c = -0.28901, s = 0.95733;
type Spot = readonly [x: number, z: number];
const entry = (x: number, z: number): Spot => [X + x * c + z * s, Z - x * s + z * c];
/** The ground-floor windows beside the terrace: `t` metres along from the entrance and `v` into the building. */
const terrace = (t: number, v: number): Spot => [365.5 - t * 0.68631 + v * 0.72728, -79 + t * 0.72728 + v * 0.68631];
/** The two bays of glass that show the lounge. */
export const BAYS = [[0.62, 7.17], [7.79, 14.34]] as const;
/** Glass between the concrete edges of the four floors. */
export const STOREYS = [[0.02, 4.02], [4.58, 8.27], [8.83, 12.52], [13.08, 16.52]] as const;

const front = ([y0, y1]: readonly [number, number]): Pane => ({ from: entry(5.5, -0.02), to: entry(-5.5, -0.02), y0: Y + y0, y1: Y + y1 });
const eye = ([x, z]: Spot, y: number): readonly [number, number, number] => [x, Y + y, z];

export const SITE: InteriorSite = {
  id: 'cse', title: 'Computer Science and Engineering', note: 'EBU3B, labs in the basement',
  doors: ['cse_ebu3b_courtyard'],
  views: [
    { id: 'entry', eye: eye(entry(-0.6, 2.2), 1.7), panes: [front(STOREYS[0])], clear: 0.75 },
    { id: 'above', eye: eye(entry(0, 2.2), 8.6), panes: STOREYS.slice(1).map(front), clear: 0.6, reach: 100 },
    ...BAYS.map(([a, b], i) => ({ id: `lounge_${i + 1}`, eye: eye(terrace((a + b) / 2, 2.1), 1.7), panes: [{ from: terrace(a, -0.02), to: terrace(b, -0.02), y0: Y + 0.27, y1: Y + 3.68 }], clear: 0.75 })),
  ],
};
