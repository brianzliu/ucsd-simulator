import type { FacadeBuilder } from '../facadeKit';
import { Frame, Site, groundAsl } from '../sio/kit';
import { palette, UP } from './kit';

/** Runs north from the south-west corner of the solar canopy; t is the distance east. */
export const CANOPY = new Frame(173.1, 376.6, 163.7 - 173.1, 315.3 - 376.6);
export const CANOPY_LENGTH = 62, CANOPY_WIDTH = 16, POSTS = [1, 14.4] as const;
export const postAt = (i: number) => 0.6 + i * 6.08;
const y = (h: number) => UP + h;

export const canopy: FacadeBuilder = (context) => {
  const s = Site.facade(context), p = palette(s.m), yaw = CANOPY.yaw, L = CANOPY_LENGTH, W = CANOPY_WIDTH;
  for (let i = 0; i < 11; i++) {
    for (const t of POSTS) { const [x, z] = CANOPY.at(postAt(i), t); s.box(p.steelCream, x, z, groundAsl(x, z) - 0.5, y(12.2), 0.34, 0.34, yaw, true); }
    CANOPY.box(s, p.steelCream, postAt(i) - 0.12, postAt(i) + 0.12, 0, W, y(11.95), y(12.45));
  }
  for (const t of [...POSTS, 3.2, 5.4, 7.7, 10, 12.2, 15.8, 0.1]) CANOPY.box(s, p.steelCream, 0, L, t - 0.06, t + 0.06, y(12.45), y(12.72));
  // Rows of panels, each tilted a little to the south, with daylight between the rows.
  const rows = 26, pitch = L / rows, deep = pitch * 0.86, tilt = 0.17;
  for (let i = 0; i < rows; i++) {
    const s0 = i * pitch + 0.12, n = 9;
    for (const [u, lift] of [[0.03, 0], [0.97, tilt * deep]] as const) CANOPY.box(s, p.steelCream, s0 + deep * u - 0.03, s0 + deep * u + 0.03, 0, W, y(12.7), y(12.86 + lift));
    const at = (u: number, t: number, up = 0) => CANOPY.p(s0 + deep * u, y(12.88 + tilt * deep * u + up), t);
    s.slab(p.solar, [at(0, 0), at(0, W), at(1, W), at(1, 0)], 0.05, p.unit);
    for (let k = 0; k <= n; k++) s.beam(p.unit, at(0, W * k / n, 0.012), at(1, W * k / n, 0.012), 0.035, 0.02);
    s.beam(p.unit, at(0.5, 0, 0.012), at(0.5, W, 0.012), 0.035, 0.02);
  }
  // Screen of slats hanging on the plaza side.
  for (let h = 9.3; h < 12.1; h += 0.2) CANOPY.box(s, p.steelCream, 0, L, 0.02, 0.09, y(h), y(h + 0.075));
  for (let i = 0; i <= 30; i++) CANOPY.box(s, p.steelCream, i * L / 30 - 0.03, i * L / 30 + 0.03, 0.09, 0.17, y(9.25), y(12.5));
  return s.finish();
};
