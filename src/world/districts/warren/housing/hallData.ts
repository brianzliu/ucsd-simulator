import type { Block, Rect, Side } from './massing';

/*
 * The five residence halls on their own turned grids, read from the 2024 USGS lidar. Harlan, Frankfurter and Stewart
 * are each three "cross houses" of two to five storeys joined by links. Bates and Brown share one larger plan.
 */
export interface StairBay {
  at: Rect; arrive: Side; inner: Side; floors: number;
  /** Top of the red pergola on its pillars. */
  top: number;
}
export interface PatioEnd {
  /** Wall of the living rooms: side it faces, middle and width of the glazing. */
  side: Side; u: number; v: number; width: number; floors: number;
  /** Deck outside the floors above the ground. */
  balcony: Rect;
}
/** Terrace on the roof of a lower room, under a pergola. */
export interface Terrace { at: Rect; floor: number; pergola?: Rect; top?: number }
export interface HallPlan {
  name: string; angle: number; floor: number; storey: number;
  blocks: readonly Block[];
  stairs: readonly StairBay[];
  patios: readonly PatioEnd[];
  terraces?: readonly Terrace[];
  /** Light flat roofs or slatted covers on posts: rectangle and top. */
  covers?: readonly (readonly [Rect, top: number])[];
  sign: readonly [Side, u: number, v: number, y: number];
}

const block = (top: number, ...rects: Rect[]): Block[] => rects.map((at) => ({ at, top }));

/** Two suites a floor, back to back: `axis` is the long direction, with a patio at each end. */
function cross(cu: number, cv: number, axis: 'u' | 'v', top: number): Block[] {
  const at = (a0: number, a1: number, b0: number, b1: number): Rect => axis === 'u' ? [cu + a0, cu + a1, cv + b0, cv + b1] : [cu + b0, cu + b1, cv + a0, cv + a1];
  return [
    ...block(top, at(-4.2, 4.2, -8.5, 8.5), at(-7.9, 7.9, -3.7, 3.7), at(-11.75, 11.75, -2.4, 2.4)),
    ...block(top - 0.45, ...[-1, 1].flatMap((i) => [-1, 1].flatMap((j) => {
      const pair = (s: number, p: number, q: number) => s > 0 ? [p, q] as const : [-q, -p] as const;
      return [at(...pair(i, 4.2, 8), ...pair(j, 3.7, 6.6)), at(...pair(i, 7.9, 11.75), ...pair(j, 2.4, 4.9))];
    }))),
  ];
}
function ends(cu: number, cv: number, axis: 'u' | 'v', floors: number, which: readonly (1 | -1)[] = [-1, 1]): PatioEnd[] {
  return which.map((s) => {
    const a = [11.75 * s, 13.4 * s].sort((p, q) => p - q);
    return axis === 'u'
      ? { side: s > 0 ? '+u' : '-u', u: cu + 11.75 * s, v: cv, width: 3.3, floors, balcony: [cu + a[0], cu + a[1], cv - 1.85, cv + 1.85] }
      : { side: s > 0 ? '+v' : '-v', u: cu, v: cv + 11.75 * s, width: 3.3, floors, balcony: [cu - 1.85, cu + 1.85, cv + a[0], cv + a[1]] };
  });
}

export const HARLAN: HallPlan = {
  name: 'Harlan Hall', angle: 44.04, floor: -9.5, storey: 2.85,
  blocks: [
    ...cross(-12.65, 10.9, 'u', -3.05), ...cross(17.1, -3.4, 'v', 2.55),
    ...block(-0.3, [-14, 3, -11.2, -7.7], [-9.2, -1.7, -15.7, -11.2], [-7.3, -3.5, -18.4, -15.7], [-5, 3, -7.7, -0.6], [-2.4, 0.3, -0.6, 0.7]),
    ...block(-0.7, [-10.8, -7.3, -18.4, -15.7], [-3.5, -0.4, -18.4, -15.7], [-12.2, -9.2, -14.9, -11.2], [-1.7, 1.4, -14.9, -11.2], [-18.6, -5, -7.7, -3.3], [-18.6, -14, -9.2, -7.7], [-13.4, -11.7, -3.3, -0.7]),
    ...block(-3.5, [-13.4, -11.7, -0.7, 2.4]), ...block(2.05, [3, 8.7, -7.7, -2.3]),
  ],
  stairs: [
    { at: [-16.6, -8.8, 19.4, 21.7], arrive: '-u', inner: '-v', floors: 1, top: -3.6 }, { at: [25.6, 28.2, -7.2, -1.4], arrive: '-v', inner: '-u', floors: 3, top: 4.6 },
    { at: [3, 5.5, -13.2, -7.8], arrive: '+v', inner: '-u', floors: 2, top: 1.6 },
  ],
  patios: [
    ...ends(-12.65, 10.9, 'u', 2), ...ends(17.1, -3.4, 'v', 4),
    { side: '-v', u: -5.4, v: -18.4, width: 3.2, floors: 3, balcony: [-7.3, -3.5, -20.1, -18.4] },
  ],
  covers: [[[3, 8.5, -2.3, -0.5], -4], [[-18.5, -14, -11.3, -9.3], -4], [[-18.5, -13.6, -3.2, -0.7], -1.4]],
  sign: ['+u', 25.6, 1.8, -6.6],
};

export const FRANKFURTER: HallPlan = {
  name: 'Frankfurter Hall', angle: 44.15, floor: -9.5, storey: 2.85,
  blocks: [
    ...cross(-12.2, -11.7, 'u', 2.5), ...cross(17.3, 3.6, 'v', -3.2),
    ...block(-0.35, [-4.8, 3.2, 0.5, 10.3], [-14, 3.2, 6.8, 10.3], [-9, -1.8, 10.3, 14.8], [-7.2, -3.4, 14.8, 17.8], [-2.6, 0.8, -0.8, 0.5]),
    ...block(-0.85, [-18.4, -4.8, 2.8, 6.8], [-18.4, -14, 6.8, 8.5], [-12.2, -9, 10.3, 14.6], [-1.8, 1, 10.3, 14.8], [-10.5, -7.2, 14.8, 17.8], [-3.4, -0.4, 14.8, 17.8]),
    ...block(2, [-13.3, -11.4, -3.3, 0]), ...block(2.65, [-13.2, -8.1, 0, 2.8]), ...block(-3.9, [3.2, 8.8, 2, 7.4]), ...block(-0.8, [3.2, 5.7, 5.3, 7.5]),
  ],
  stairs: [
    { at: [-15.4, -8.2, -22.6, -20.2], arrive: '+u', inner: '+v', floors: 3, top: 4.6 }, { at: [6.3, 8.8, 7.6, 13], arrive: '-v', inner: '+u', floors: 1, top: -1.4 },
    { at: [25.8, 28.2, 1, 6.4], arrive: '-v', inner: '-u', floors: 1, top: -4 }, { at: [-18.4, -13.2, 0.4, 2.8], arrive: '+u', inner: '+v', floors: 2, top: 1.6 },
  ],
  patios: [
    ...ends(-12.2, -11.7, 'u', 4), ...ends(17.3, 3.6, 'v', 2),
    { side: '+v', u: -5.3, v: 17.8, width: 3.2, floors: 3, balcony: [-7.2, -3.4, 17.8, 19.5] },
  ],
  covers: [[[3.2, 8.8, -0.2, 2], -6.6]],
  sign: ['+u', 25.8, -1.4, -6.6],
};

export const STEWART: HallPlan = {
  name: 'Stewart Hall', angle: 45.06, floor: -9.5, storey: 2.85,
  blocks: [
    ...cross(-11.4, -12.4, 'v', 5.45), ...cross(3.8, 17.1, 'u', -0.28),
    ...block(2.6, [4.2, 10.7, -9.7, 3.1], [7.3, 14.6, -9.7, -3.4], [14.6, 18, -9, -3.4], [7.3, 10.6, -14.2, -9.7]),
    ...block(2.15, [3.1, 8.6, -18, -9.7], [3.1, 7.3, -9.7, -5.1], [10.6, 14.6, -12.2, -9.7], [14.6, 18, -10.7, -9], [10.7, 15.2, -3.4, 1], [15.2, 18.2, -3.4, -0.7], [0.9, 4.2, -5.1, 3.1]),
    ...block(2.4, [-0.8, 0.9, -2.6, 0.6]), ...block(5.05, [-2.9, 3.1, -13.5, -11.4]), ...block(5.9, [0.3, 3.1, -11.4, -8.6]), ...block(-1, [2.6, 7.9, 3.1, 8.7]),
  ],
  stairs: [
    { at: [-22.4, -19.9, -13.7, -8], arrive: '-v', inner: '+u', floors: 4, top: 7.6 }, { at: [0.6, 3.1, -18.7, -13.6], arrive: '+v', inner: '+u', floors: 3, top: 4.6 },
    { at: [10.7, 16, 1, 3.4], arrive: '-u', inner: '-v', floors: 3, top: 1.6 }, { at: [1.4, 8, 25.6, 28.1], arrive: '-u', inner: '-v', floors: 2, top: -1.35 },
  ],
  patios: [
    ...ends(-11.4, -12.4, 'v', 5), ...ends(3.8, 17.1, 'u', 3),
    { side: '+u', u: 18, v: -6.2, width: 3.2, floors: 4, balcony: [18, 19.8, -8.4, -4] },
  ],
  covers: [[[0.6, 2.6, 3.1, 8.7], -4]],
  sign: ['+u', 18.2, -2, -6.6],
};

const twin = (name: string, angle: number, floor: number, t5: number, t4: number, low3: Block[], terrace: number, pergola: number, tower: number, extra: Partial<HallPlan>): HallPlan => ({
  name, angle, floor, storey: 3.4,
  blocks: [
    ...block(t5, [-11.6, 7.6, -7, 1.9], [-10, 7.6, -10.7, -7], [-1.8, 10.9, 1.9, 10.2], [-1.8, 7.2, 10.2, 11.5]),
    ...block(t5 - 0.45, [-15.4, -11.6, -5.8, 0.4], [7.6, 11.7, -6.6, -0.4], [0.9, 5.9, -11.5, -10.7], [-0.3, 5.9, 11.5, 15.6], [10.9, 13.7, 3.6, 8.8]),
    ...block(t4, [-17.3, -8.7, -18.5, -10.7], [10.6, 18.5, 8.8, 17.4]),
    ...block(t4 - 0.45, [-15.6, -9.6, -22.2, -18.5], [-8.7, -4.3, -19.7, -13.8], [13.7, 19.5, 4.7, 8.8], [18.5, 22.3, 9.8, 15.8]),
    ...block(tower, [-9.9, -3.4, -13.8, -10.7]), ...low3,
  ],
  stairs: [
    { at: [-3.4, -0.9, -15.9, -10.8], arrive: '+v', inner: '-u', floors: 3, top: t4 - 0.05 }, { at: [13.8, 18.8, 2.2, 4.7], arrive: '-u', inner: '+v', floors: 3, top: t4 - 0.05 },
  ],
  patios: [
    { side: '-v', u: -6.4, v: -19.7, width: 2.8, floors: 3, balcony: [-8.4, -4.4, -21.3, -19.7] }, { side: '+u', u: 19.5, v: 6.8, width: 2.8, floors: 3, balcony: [19.5, 21.3, 4.8, 8.7] },
    { side: '-v', u: 6.9, v: -10.7, width: 1.2, floors: 4, balcony: [5.9, 9.3, -12.2, -10.7] },
    { side: '+v', u: -8, v: 16.5, width: 3, floors: 1, balcony: [0, 0, 0, 0] }, { side: '+v', u: 14.6, v: 17.4, width: 2.4, floors: 1, balcony: [0, 0, 0, 0] },
  ],
  terraces: [
    { at: [-16.9, -13, 4.8, 10.9], floor: terrace, pergola: [-16.8, -13, 5.4, 10.4], top: pergola }, { at: [-11.2, -4.9, 12.4, 16.5], floor: terrace, pergola: [-10.6, -5.4, 12.4, 16.4], top: pergola },
    { at: [-13, -10, 9.7, 12.4], floor: terrace },
  ],
  sign: ['-v', 3.4, -11.5, floor + 3.2],
  ...extra,
});

export const BATES = twin('Bates Hall', 44.31, -9.95, 7.05, 3.65, block(0.15, [-13, -1.8, 1.9, 9.7], [-10, -3.4, 9.7, 12.4]), -3.15, -0.5, 9.7, { covers: [[[-4.2, 0.4, -19, -15.9], -6.2], [[-15.6, -11.4, 11, 14.4], -6.3]] });
export const BROWN = twin('Brown Hall', 44.72, -10.85, 6.15, 2.7, block(2.4, [-13, -1.8, 1.9, 9.7], [-10, -3.4, 9.7, 12.4]), -0.95, 1.7, 8.8, { covers: [[[-15.6, -11.4, 11, 14.4], -7.2], [[4, 13.4, -14, -11.7], -7.4], [[11.8, 14.4, -10, -1], -7.4]] });
