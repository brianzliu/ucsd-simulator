import { flatViews, type InteriorSite, type Pane, type RoomView } from '../site';

/** The south-east corner of the east wing. x runs to the walk, z to the south, and y = 0 is the floor of the sunken hall. */
export const PLACE = { x: -460.93, y: 10.43, z: 76, yaw: 0.0095 };
/** The walk outside is this much higher than the hall, so the lobby is too. */
export const LOBBY = 1.7;

type Spot = readonly [x: number, z: number];
/** A wall along its glass, from left to right as seen from outside. `holes` are the windows: distance from `a`, and heights. */
export interface Wall { a: Spot; b: Spot; holes: readonly Hole[] }
/** `bars` are the uprights of the real frame, measured from its left edge, and `rail` the height of the crosspiece. */
export interface Hole { from: number; to: number; y0: number; y1: number; bars?: readonly number[]; rail?: number }
type Row = readonly [y0: number, y1: number, ...spans: Spot[]];
const wall = (a: Spot, b: Spot, ...rows: Row[]): Wall => {
  const axis = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 0 : 1, way = Math.sign(b[axis] - a[axis]);
  return { a, b, holes: rows.flatMap(([y0, y1, ...spans]) => spans.map(([p, q]) => ({ from: Math.min((p - a[axis]) * way, (q - a[axis]) * way), to: Math.max((p - a[axis]) * way, (q - a[axis]) * way), y0, y1 }))) };
};
const SHOP = [0.18, 2.49] as const, LOW = [0.86, 2.26] as const, HIGH = [3.83, 5.22] as const;

export const EAST = wall([-0.03, -0.17], [-0.03, -41.59],
  [LOBBY - 0.07, 4.81, [-3.66, -0.52]],
  [...SHOP, [-41.54, -39.08], [-38.68, -36.21], [-35.81, -33.34], [-30.46, -28.29], [-27.94, -25.77], [-25.41, -23.24], [-22.89, -20.72], [-20.36, -18.19], [-17.84, -15.66], [-15.31, -13.14]],
  [...LOW, [-32.66, -31.57], [-11.95, -11.1], [-10.06, -9.12], [-7.93, -6.99], [-5.65, -4.8]],
  [...HIGH, [-40.64, -39.53], [-37.78, -36.66], [-35.43, -34.17], [-32.29, -31.19], [-29.59, -28.73], [-27.07, -26.21], [-25.03, -24.05], [-22.51, -21.53], [-19.65, -18.54], [-17.12, -16.01], [-14.89, -14.03], [-12.39, -11.54], [-10.02, -9.19], [-7.61, -6.67], [-5.21, -4.36]]);
export const SOUTH = wall([-14.05, -0.17], [-0.03, -0.17],
  [...LOW, [-13.32, -11.78], [-9.81, -9.19], [-7.72, -7.01], [-5.83, -5.21], [-4.17, -3.34], [-1.44, -0.36]],
  [...HIGH, [-13.24, -11.9], [-9.88, -9.07], [-8.02, -7.31], [-6.15, -5.53], [-4.26, -3.18], [-1.81, -0.73]]);
export const WEST = wall([-14.05, -25.88], [-14.05, -0.17],
  [...SHOP, [-23.05, -20.89], [-20.54, -18.38], [-18.03, -15.87], [-15.56, -13.3], [-12.94, -10.68], [-10.31, -8.06], [-7.69, -5.44], [-5.07, -2.81], [-2.45, -0.19]],
  [...LOW, [-25.42, -24.34]],
  [...HIGH, [-24.96, -23.88], [-22.66, -21.68], [-19.66, -18.8], [-17.15, -16.29], [-14.72, -13.7], [-12.48, -11.59], [-9.86, -8.97], [-7.23, -6.34], [-4.31, -3.16], [-1.69, -0.53]]);
/** The wing narrows here, then widens towards the courtyard. */
export const NOTCH = [
  wall([-10.38, -25.88], [-14.05, -25.88], [...LOW, [-12.91, -11.3]], [...HIGH, [-13.47, -11.85]]),
  wall([-10.38, -28.45], [-10.38, -25.88], [...LOW, [-27.74, -26.98]], [...HIGH, [-27.34, -26.57]]),
  wall([-12.26, -28.45], [-10.38, -28.45], [...LOW, [-11.54, -10.85]], [...HIGH, [-11.49, -10.88]]),
  wall([-12.26, -28.45], [-12.26, -27.55]),
] as const;
export const COURT = wall([-20.16, -27.5], [-12.26, -27.6],
  [...SHOP, [-19.55, -17.54], [-17.21, -15.21], [-14.88, -12.87]], [...HIGH, [-18.73, -17.93], [-16.89, -15.87], [-14.56, -13.53]]);
export const FAR_WEST = wall([-20.16, -41.59], [-20.16, -27.5],
  [...SHOP, [-35.2, -32.89], [-32.51, -30.19], [-29.81, -27.55]], [...LOW, [-41.21, -40.35], [-38.82, -38], [-37.1, -36.7], [-36.08, -35.77]],
  [...HIGH, [-40.76, -39.9], [-38.54, -37.71], [-37.09, -36.73], [-36.12, -35.72], [-34.43, -33.24], [-31.73, -30.55], [-29.39, -28.34]]);
export const NORTH = wall([-0.03, -41.59], [-20.16, -41.59],
  [...SHOP, [-5.86, -3.19], [-2.75, -0.08]], [...LOW, [-18.89, -17.44], [-15.39, -13.88], [-11.65, -10.41], [-8.83, -7.32]],
  [...HIGH, [-19.51, -18.05], [-15.91, -14.4], [-12.3, -11.06], [-8.76, -7.43], [-4.78, -3.73], [-1.68, -0.62]]);

const cos = Math.cos(PLACE.yaw), sin = Math.sin(PLACE.yaw);
/** From the room's axes to the campus map. */
export const onMap = (x: number, z: number): Spot => [PLACE.x + x * cos + z * sin, PLACE.z - x * sin + z * cos];
/** Panes 2 cm in front of the glass of a wall, between two distances from its left end. The soil hides what is below 1.5 m. */
function panes({ a, b, holes }: Wall, start = 0, end = 99): Pane[] {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
  return holes.filter(({ from }) => from >= start && from < end).map(({ from, to, y0, y1 }) => {
    // The glass of the entrance stands 15 cm back.
    const out = y1 > 4.5 && y0 < 2 ? -0.12 : 0.02, at = (t: number): Spot => onMap(a[0] + dx * t - dz * out, a[1] + dz * t + dx * out);
    return { from: at(from), to: at(to), y0: PLACE.y + Math.max(1.5, y0), y1: PLACE.y + y1 };
  });
}
/** Looks out between the two rows of windows, over the heads of the people. */
const view = (id: string, x: number, z: number, ...glass: Pane[][]): RoomView => ({ id, eye: [onMap(x, z)[0], PLACE.y + 3.3, onMap(x, z)[1]], panes: glass.flat(), clear: 0.86 });

export const SITE: InteriorSite = {
  id: 'sixth_dining', title: 'Restaurants at Sixth', note: 'Kaleidoscope, Sixth College', doors: ['sixth_kaleidoscope_east'],
  views: flatViews([
    view('entrance', -2.3, -2.6, panes(EAST, 0, 8.5), panes(SOUTH, 6.5)),
    view('hall_south', -2.2, -14.6, panes(EAST, 8.5, 20)),
    view('hall_north', -2.2, -25, panes(EAST, 20, 30.6)),
    view('crave', -2.2, -34.4, panes(EAST, 30.6, 37.4)),
    view('north_east', -3, -39.4, panes(EAST, 37.4), panes(NORTH, 0, 7)),
    view('market', -11.8, -3.2, panes(SOUTH, 0, 6.5), panes(WEST, 16.8)),
    view('court_south', -11.9, -14, panes(WEST, 7.8, 16.8)),
    view('court_north', -11.9, -22, panes(WEST, 0, 7.8), panes(NOTCH[0]), panes(NOTCH[1])),
    view('court', -17.6, -30.4, panes(COURT), panes(FAR_WEST, 8.6), panes(NOTCH[2])),
    view('makai', -17.4, -38.4, panes(FAR_WEST, 0, 8.6), panes(NORTH, 13)),
    view('kitchens', -9.8, -39.3, panes(NORTH, 7, 13)),
  ]),
};
