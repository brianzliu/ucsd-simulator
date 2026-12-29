import { flatViews, type InteriorSite, type Pane } from '../site';

type P = readonly [x: number, z: number];
/** Part of a wall from a to b (left to right from outside), `out` metres in front of it. */
const on = (a: P, b: P, u0: number, u1: number, y0: number, y1: number, out = 0.085): Pane => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
  const at = (u: number): P => [a[0] + dx * u - dz * out, a[1] + dz * u + dx * out];
  return { from: at(u0), to: at(u1), y0, y1 };
};
const whole = (a: P, b: P, y0: number, y1: number, out?: number): Pane => on(a, b, 0, Math.hypot(b[0] - a[0], b[1] - a[1]), y0, y1, out);
/** The two leaves of `CentralSite.door`. `out` is what that was given. */
const door = (a: P, b: P, u: number, y: number, width: number, out: number): Pane[] =>
  [-1, 1].map((s) => on(a, b, u + s * width / 4 - width / 4 + 0.07, u + s * width / 4 + width / 4 - 0.07, y + 0.16, y + 2.29, out + 0.125));

// Glass lines of src/world/priceCenter/east.ts.
const FRONT = [[174.3, 126.3], [155.4, 126.3]] as const, CORNER = [[187.19, 123.2], [176, 123.2]] as const, SKEW = [[176, 123.2], [174.2, 126.3]] as const;
const LOUNGE_N = [[153.4, 108.6], [136.3, 108.6]] as const, LOUNGE_W = [[136.3, 108.6], [134.48, 122.6]] as const, LOUNGE_E = [[153.4, 126.3], [153.4, 108.6]] as const;
const STUDIO = [[153.97, 108.44], [136.37, 108.55]] as const, PLAZA = [[155.4, 170.8], [159.72, 170.8]] as const, HALL = [[142.55, 170.79], [155.39, 170.79]] as const;
const LINK = [[176.9, 170.6], [184.2, 170.6]] as const, LOFT_W = [[155.4, 180.3], [155.4, 198.4]] as const, LOFT_S = [[155.4, 198.4], [161.9, 198.4]] as const;
const BASE_S = [[161.9, 197.4], [168.4, 197.4]] as const, BASE_E = [[168.4, 197.4], [177.4, 170.6]] as const;
/** The scatter of small windows over the plaza doors: middle, foot, width, height. */
export const MOSAIC = [[146.6, 6.9, 1.1, 0.8], [148.2, 8.2, 1, 0.24], [150.1, 7.3, 2.1, 0.95], [149.5, 6.2, 0.9, 0.7], [151.7, 6.6, 1.1, 0.7], [153.1, 7.7, 1.9, 0.22], [152.6, 7, 1, 0.2], [153.9, 6, 0.9, 0.5], [151.2, 8.7, 0.9, 0.24], [154.2, 7.3, 0.9, 0.2]] as const;

export const SITE: InteriorSite = {
  id: 'price_center_east', title: 'Price Center East', note: 'Atrium, galleries and The Loft', doors: ['price_center_east_plaza', 'price_center_east_drive'],
  views: flatViews([
    // One picture for each level, because the floors hide the others from it.
    { id: 'atrium', eye: [164.2, 1.1, 129.4], panes: [on(...FRONT, 0, 18.9, -1.05, 3.35), ...door(...FRONT, 6, -1.02, 2.1, 0.6), ...door(...FRONT, 8.6, -1.02, 2.1, 0.6)] },
    { id: 'galleries', eye: [166.6, 5.6, 128.6], panes: [on(...FRONT, 0, 18.9, 3.35, 10.1), ...door(...FRONT, 3.2, 3.6, 1.7, 0.1)] },
    { id: 'corner_high', eye: [180.9, 5.1, 126.9], panes: [whole(...CORNER, 3.35, 5.8), whole(...SKEW, 3.35, 5.8)] },
    { id: 'corner', eye: [180.9, 0.7, 126.9], panes: [whole(...CORNER, -1.05, 3.35), whole(...SKEW, -1.05, 3.35)] },
    { id: 'lounge', eye: [146.4, 1.5, 111.2], panes: [whole(...LOUNGE_N, -0.05, 3.1), ...door(...LOUNGE_N, 14.6, -0.04, 2.2, 0.08), whole(...LOUNGE_W, -0.05, 3.1)] },
    { id: 'lounge_east', eye: [151, 1.4, 118.6], panes: [whole(...LOUNGE_E, -0.05, 3.1)] },
    { id: 'studio', eye: [145.2, 5.4, 111], panes: [whole(...STUDIO, 4.52, 8.78)] },
    { id: 'plaza', eye: [156.4, 5.6, 168.7], panes: [whole(...PLAZA, 3.6, 7.6)] },
    { id: 'hall', eye: [151.4, 5.4, 169.6], panes: [...door(...HALL, 154 - 142.55, 3.62, 2, 0.02), ...door(...HALL, 151.6 - 142.55, 3.62, 2, 0.02), ...door(...HALL, 149 - 142.55, 3.62, 2, 0.02),
      ...MOSAIC.map(([x, y, w, h]) => on(...HALL, x - 142.55 - w / 2, x - 142.55 + w / 2, y, y + h, 0.08))] },
    { id: 'ledge', eye: [157.6, 9.9, 169.9], panes: [whole(...PLAZA, 7.6, 12.95)] },
    { id: 'link_stair', eye: [178.6, 6.3, 170.05], panes: [whole(...LINK, 3.35, 11.2)] },
    { id: 'link', eye: [180.5, 0.8, 167.4], panes: [whole(...LINK, -1.05, 3.35), ...door(...LINK, 3.6, -1.02, 2.4, 0.08)] },
    { id: 'loft', eye: [157.2, 5.8, 188.9], panes: [whole(...LOFT_W, 3.35, 6.4), whole(...LOFT_S, 3.35, 6.4)] },
    { id: 'den', eye: [158.2, -0.3, 190.8], panes: [whole(...LOFT_W, -1.95, 3.35), whole(...LOFT_S, -1.95, 3.35)] },
    { id: 'den_south', eye: [165.2, -0.3, 194.4], clear: 0.8, panes: [whole(...BASE_S, -1.95, 2)] },
    { id: 'den_east', eye: [169.6, -0.1, 187.4], clear: 0.8, panes: [whole(...BASE_E, -1.05, 2), on(...BASE_E, 0, 18.4, -1.95, -1.05), ...door(...BASE_E, 22.5, -1, 2.2, 0.08)] },
  ]),
};
