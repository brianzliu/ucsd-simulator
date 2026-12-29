import type { InteriorSite, Pane, RoomView } from '../site';

/** Floor of the ground storey, in world metres. */
const FLOOR = 3.25;
type Spot = readonly [x: number, z: number];
/** The outer walls of the two wings, as in `districts/central/centerHall.ts`: `u` along the wall, `v` into the building. */
const c = Math.cos(0.1605), s = Math.sin(0.1605);
const north = (u: number, v: number): Spot => [39.5 + u * c + v * s, 335.3 - u * s + v * c], west = (u: number, v: number): Spot => [19.9 + v, 404.3 - u];

/** Windows and glazed double doors take turns. Counted from the drum, the north wing starts with a door and the other with a window. */
function pane(at: typeof west, bay: number, i: number): Pane[] {
  const mid = (i + 0.5) * bay;
  if ((i % 2 === 0) !== (at === north)) return [{ from: at(mid + 1.38, 1.21), to: at(mid - 1.38, 1.21), y0: FLOOR + 0.93, y1: FLOOR + 3.32 }];
  return [1, -1].map((k) => { const u = mid + k * 0.55; return { from: at(u + 0.48, 1.145), to: at(u - 0.48, 1.145), y0: FLOOR + 0.16, y1: FLOOR + 2.29 }; });
}
const view = (id: string, at: typeof west, bay: number, bays: readonly number[], eye: number): RoomView => {
  const [x, z] = at((eye + 0.5) * bay, 3.3);
  return { id, eye: [x, FLOOR + 1.7, z], panes: bays.flatMap((i) => pane(at, bay, i)), clear: 0.8 };
};
const W = 45.6 / 9, N = 31.9 / 6;

/** The door in the curved south wall. */
const a = Math.PI * 0.5805, turned = (along: number, r: number): Spot => [43.4 + Math.cos(a) * r - Math.sin(a) * along, 416.4 + Math.sin(a) * r + Math.cos(a) * along];

export const SITE: InteriorSite = {
  id: 'center_hall', title: 'Center Hall', note: 'Lecture halls',
  doors: ['center_hall_north_arcade', 'center_hall_south_plaza'],
  views: [
    view('west_1', west, W, [7, 8], 7.4), view('west_2', west, W, [5, 6], 5.6), view('west_3', west, W, [3, 4], 3.6), view('west_4', west, W, [0, 1, 2], 1.4),
    view('north_1', north, N, [0, 1], 0.6), view('north_2', north, N, [2, 3], 2.6), view('north_3', north, N, [4, 5], 4.6),
    { id: 'south', eye: [39.2, FLOOR + 1.7, 427.9], clear: 0.8, panes: [1, -1].map((k): Pane => ({ from: turned(k * 0.45 + 0.38, 15.015), to: turned(k * 0.45 - 0.38, 15.015), y0: 3.49, y1: 5.62 })) },
  ],
};
