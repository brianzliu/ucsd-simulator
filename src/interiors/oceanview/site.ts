import { flatViews, type InteriorSite, type Pane, type RoomView } from '../site';
import type { Hole, Wall } from '../sixth_dining/site';

/** The north-east corner of the building. x runs to the road, z to the south, and y = 0 is the floor behind the entrance. */
export const PLACE = { x: -455.49, y: 13.554, z: -238.5, yaw: 0.0095 };
/** The study floor and the dining floor, as the windows of the building set them. */
export const STUDY = 3.15, DINING = 7.42;

type Spot = readonly [x: number, z: number];
/** Corners of the building, going round so that each side runs from left to right as seen from outside. */
export const RING: readonly Spot[] = [
  [-36.96, 0], [-36.92, 3.44], [-39.65, 6.2], [-41.34, 9.9], [-41.66, 13.03], [-41.11, 16.11], [-39.44, 19.29], [-37, 21.69],
  [-36.96, 24.77], [-30.93, 24.73], [-30.86, 30.88], [-24.82, 31.01], [-24.79, 37.01], [-0.02, 37.05], [-0.01, -0.01],
];
/** Windows of each side, measured from its left corner. The dining floor has glass from the skirting to the ceiling. */
const GLASS: readonly (readonly Spot[])[] = [
  [[0.17, 3.15]], [[0.3, 3.6]], [[0.22, 3.8]], [[0.2, 2.88]], [[0.21, 2.88]], [[0.21, 3.36]], [[0.21, 3.1]], [[0.29, 2.95]],
  [[0.13, 5.65]], [[0.37, 6.02]], [[0.13, 5.66]], [[0.36, 5.87]], [[0.13, 7.67], [8.77, 16], [17.1, 24.64]],
  [[0.13, 6.78], [7.88, 14.23], [15.34, 21.69], [22.79, 29.14], [30.24, 36.9]],
];
export const DOOR: Hole = { from: 10.76, to: 14.86, y0: 0, y1: 2.7, bars: [1.15, 2.05, 2.95], rail: 2.2 };
const glazed = ([from, to]: Spot): Hole => { const n = Math.round((to - from) / 1.5); return { from, to, y0: 7.66, y1: 11.23, rail: 9.45, bars: Array.from({ length: n - 1 }, (_, i) => (to - from) * (i + 1) / n) }; };
export const SIDES: readonly Wall[] = RING.map((a, i) => ({
  a, b: RING[(i + 1) % RING.length],
  holes: i < 14 ? GLASS[i].map(glazed) : [
    DOOR,
    ...[5.65, 11.36, 16.28, 21.59, 24.24, 27.3, 29.56, 32.21, 35.26].map((from) => ({ from, to: from + 1.3, y0: 4.43, y1: 6.92 })),
    ...[0.34, 5.65, 8.31, 11.36, 13.62, 16.28, 19.33, 24.24, 29.56, 35.26].map((from) => ({ from, to: from + 1.3, y0: 8.61, y1: 11.17 })),
  ],
}));

const cos = Math.cos(PLACE.yaw), sin = Math.sin(PLACE.yaw);
/** From the room's axes to the campus map. */
export const onMap = (x: number, z: number): Spot => [PLACE.x + x * cos + z * sin, PLACE.z - x * sin + z * cos];
/** Panes 2 cm in front of the glass of some sides, between two distances from the left corner and with their sills between two heights. */
function panes(sides: readonly number[], start = 0, end = 99, low = 0, high = 99): Pane[] {
  return sides.flatMap((side) => {
    const { a, b, holes } = SIDES[side], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    return holes.filter(({ from, y0 }) => from >= start && from < end && y0 >= low && y0 < high).map((hole) => {
      // The glass of the entrance stands back in its frame.
      const out = hole === DOOR ? -0.245 : 0.02, at = (t: number): Spot => onMap(a[0] + dx * t - dz * out, a[1] + dz * t + dx * out);
      return { from: at(hole.from), to: at(hole.to), y0: PLACE.y + hole.y0, y1: PLACE.y + hole.y1 };
    });
  });
}
const view = (id: string, x: number, y: number, z: number, ...glass: Pane[][]): RoomView => ({ id, eye: [onMap(x, z)[0], PLACE.y + y, onMap(x, z)[1]], panes: glass.flat(), clear: 0.84 });
const EYE = DINING + 1.75, NORTH = 14, EAST = 13, SOUTH = 12;

export const SITE: InteriorSite = {
  id: 'oceanview', title: 'OceanView Terrace', note: 'Dining hall of Thurgood Marshall College', doors: ['oceanview_terrace_east', 'oceanview_terrace_bridge', 'oceanview_terrace_north_bridge'],
  views: flatViews([
    view('stairs', -12.6, 5.3, 2.3, panes([NORTH], 5, 19)),
    view('study', -27.4, STUDY + 1.7, 2.6, panes([NORTH], 21, 37, 4, 5)),
    view('private_room', -2.4, EYE, 5.6, panes([EAST], 30), panes([NORTH], 0, 5, 8)),
    view('east_window', -2.4, EYE, 11, panes([EAST], 22, 30)),
    view('kitchen', -2.2, EYE, 18.6, panes([EAST], 15, 22)),
    view('counter_culture', -2.7, EYE, 28.6, panes([EAST], 0, 15), panes([SOUTH], 17)),
    view('south_window', -12.4, EYE, 34.4, panes([SOUTH], 8, 17)),
    view('corner_east', -22, EYE, 34.2, panes([SOUTH], 0, 8), panes([11])),
    view('corner_middle', -28.2, EYE, 28.2, panes([9, 10])),
    view('corner_west', -34.4, EYE, 22.3, panes([7, 8])),
    view('bay_south', -37.8, EYE, 16.4, panes([5, 6])),
    view('bay_north', -38.1, EYE, 9.8, panes([2, 3, 4])),
    view('bay_end', -34.8, EYE, 3.4, panes([0, 1]), panes([NORTH], 19, 37, 8)),
  ]),
};
