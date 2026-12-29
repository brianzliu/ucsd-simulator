import { flatViews, type InteriorSite, type Pane } from '../site';

/** Panes on one line of glass that runs from `a` to `b`, given by how far along x each starts and ends. */
const row = (a: readonly [number, number], b: readonly [number, number], spans: readonly (readonly [number, number])[], y0: number, y1: number): Pane[] => {
  const at = (x: number): [number, number] => [x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])];
  return spans.map(([from, to]) => ({ from: at(from), to: at(to), y0, y1 }));
};
/** Panes in the front to the plaza, which stands along z. */
const front = (x: number, z0: number, z1: number, y0: number, y1: number): Pane => ({ from: [x, z0], to: [x, z1], y0, y1 });
const GLASS = 89.885, LEAF = 89.765;

export const SITE: InteriorSite = {
  id: 'price_center', title: 'Price Center', note: 'Food court and Starbucks',
  doors: ['price_center_west_sun_court', 'price_center_west_food_court_north', 'price_center_west_starbucks'],
  views: flatViews([
    { id: 'plaza_north', eye: [91.2, 1.75, 145.1], panes: [front(GLASS, 143.45, 146.35, 0.33, 2.48)] },
    { id: 'plaza_doors', eye: [91.7, 1.7, 148.4], panes: [front(GLASS, 146.8, 150.1, 2.32, 2.46), ...[146.93, 147.68, 148.65, 149.4].map((z) => front(LEAF, z, z + 0.61, 0.14, 2.12))] },
    { id: 'plaza_south', eye: [91.2, 1.75, 152.1], panes: [front(GLASS, 150.65, 154.35, 0.33, 2.48)] },
    { id: 'nook', eye: [94.4, 1.8, 134], panes: row([96.29, 130.35], [88.17, 138.49], [[96.29, 95.33], [95.1, 94.14], [93.91, 92.94], [92.72, 91.75], [91.52, 90.55]], 1.08, 3.53) },
    { id: 'north', eye: [100.4, 1.7, 127.9], panes: row([100.7, 124.935], [97.415, 128.195], [[100.7, 97.415]], 0.17, 3.67) },
    { id: 'cafe_west', eye: [105.3, 1.7, 123.6], panes: row([106.285, 120.615], [102.595, 124.325], [[106.285, 102.595]], 1.03, 3.25) },
    { id: 'cafe_north', eye: [111.2, 1.75, 120.1], panes: [...row([111.695, 116.765], [107.995, 120.575], [[111.695, 107.995]], 1.03, 3.26), ...row([114.875, 115.285], [113.445, 116.635], [[114.875, 113.445]], 1.08, 3.53)] },
    { id: 'cafe_door', eye: [115.5, 1.7, 117.9], panes: [
      ...row([117.713, 116.472], [116.893, 115.102], [[117.713, 116.893]], 0.1, 2.8),
      ...[117.15, 118.77, 120.39, 122.01].map((z): Pane => ({ from: [117.845 + (z - 117.15) * 0.0255, z + 1.3], to: [117.815 + (z - 117.15) * 0.0255, z], y0: 1.08, y1: 3.53 })),
    ] },
  ]),
};
