import type { InteriorSite, Pane } from '../site';

/** The room's own x runs along the plaza front from its west end, and z into the building. */
export const PLACE = { x: 45.36, y: 0, z: 176.16, yaw: Math.atan2(1.06, 33.26) } as const;
export const LENGTH = Math.hypot(33.26, 1.06);
/** Glass between the stone piers, as in src/world/priceCenter/terraces.ts but measured from the west: [from, to]. */
const u = (from: number, to: number): readonly [number, number] => [LENGTH - to, LENGTH - from];
export const DOORS = u(9.4, 12.8), WINDOWS = [u(7.6, 9.4), u(13.4, 18), u(18.6, 23.2), u(24, 27)] as const;
export const SILL = 0.33, HEAD = 2.5;

const at = (x: number, z: number): readonly [number, number] => { const { x: ox, z: oz, yaw } = PLACE; return [ox + x * Math.cos(yaw) + z * Math.sin(yaw), oz - x * Math.sin(yaw) + z * Math.cos(yaw)]; };
/** Left to right from the plaza, which is from east to west. The glass stands 25 cm behind the stone. */
const pane = ([x0, x1]: readonly [number, number], y0: number, y1: number, z = 0.235): Pane => ({ from: at(x1, z), to: at(x0, z), y0, y1 });
const leaves = [0.86, 2.58].flatMap((d) => [-0.375, 0.375].map((s) => pane(u(9.4 + d + s - 0.305, 9.4 + d + s + 0.305), 0.14, 2.12, 0.115)));

export const SITE: InteriorSite = {
  id: 'bookstore', title: 'UC San Diego Bookstore', note: 'Sweatshirts, course books, computers', doors: ['price_center_west_bookstore'],
  views: [
    { id: 'entrance', eye: [at(23, 1.1)[0], 1.55, at(23, 1.1)[1]], panes: [pane(WINDOWS[0], SILL, HEAD), pane(DOORS, 2.29, HEAD), ...leaves] },
    { id: 'middle', eye: [at(17.6, 1)[0], 1.5, at(17.6, 1)[1]], panes: [pane(WINDOWS[1], SILL, HEAD)] },
    { id: 'west', eye: [at(11.4, 1)[0], 1.5, at(11.4, 1)[1]], panes: [pane(WINDOWS[2], SILL, HEAD), pane(WINDOWS[3], SILL, HEAD)] },
  ],
};
