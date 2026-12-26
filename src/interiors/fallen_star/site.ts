import type { InteriorSite, Pane, RoomView } from '../site';
import { OPENINGS, houseToWorld, onWall, type Opening } from './house';

/** A pane stands upright, but this house leans, so each opening is cut into thin level strips that step with the wall. */
const STRIPS = 40;
/** The glass of a window or of the upper half of the door, 2 cm out from the panes as drawn. */
function panes(o: Opening): Pane[] {
  const low = o.door ? o.y0 + 1.16 : o.y0, left = o.side === 'north' || o.side === 'east' ? o.half : -o.half;
  const ring = ([[left, low], [-left, low], [-left, o.y1], [left, o.y1]] as const).map(([u, y]) => houseToWorld(onWall(o, o.at + u, y, 0.02)));
  const y0 = Math.min(...ring.map(([, y]) => y)), tall = (Math.max(...ring.map(([, y]) => y)) - y0) / STRIPS, [a, b] = ring;
  return Array.from({ length: STRIPS }, (_, i) => {
    const y = y0 + tall * (i + 0.5);
    const ends = ring.flatMap((p, k): [number, number][] => { const q = ring[(k + 1) % 4], t = (y - p[1]) / (q[1] - p[1]); return t >= 0 && t < 1 ? [[p[0] + (q[0] - p[0]) * t, p[2] + (q[2] - p[2]) * t]] : []; });
    const [from, to] = ends.sort((p, q) => (p[0] - q[0]) * (b[0] - a[0]) + (p[1] - q[1]) * (b[2] - a[2]));
    return { from, to, y0: y - tall / 2, y1: y + tall / 2 };
  });
}
const view = (id: string, sides: readonly Opening['side'][], eye: readonly [number, number, number]): RoomView => ({ id, eye: houseToWorld(eye), panes: OPENINGS.filter((o) => sides.includes(o.side)).flatMap(panes), clear: 0.85, deep: 2.5 });

export const SITE: InteriorSite = {
  id: 'fallen_star', title: 'Fallen Star', note: 'Do Ho Suh, 2012',
  doors: ['jacobs_hall_fallen_star'],
  views: [view('west', ['west'], [-0.7, 2.15, 0.3]), view('south', ['south'], [0.1, 2.15, 1.2]), view('garden', ['north'], [0, 2.15, -1.3]), view('east', ['east'], [0.9, 2.15, 1])],
};
