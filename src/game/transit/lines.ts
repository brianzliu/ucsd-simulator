/** The ways trains and buses go, with their stops and how fast each metre may be taken. */
import { alongBlueLine, BLUE_LINE_TRACK_CENTER_M, blueLineTrack, sampleBlueLine, TROLLEY_STATIONS } from '../../world/blueLineAlignment';
import { PATHS } from '../../world/campusData';
import { geoToWorld } from '../../world/projection';
import { roadNetwork } from '../../world/roadNetwork';
import { clearRoadLanes } from '../../world/scooterLanes/roadLanes';
import { sampleElevation } from '../../world/terrain';
import busRoutes from './busRoutes.json';

export interface Along { x: number; y: number; z: number; tx: number; tz: number }
export interface Stop { name: string; at: number; x: number; y: number; z: number }

export interface Line {
  id: string;
  kind: 'trolley' | 'bus';
  /** What the sign on the front says. */
  sign: string;
  title: string;
  length: number;
  /** A bus goes round for ever. A train leaves the map at the end and comes in again at the start. */
  loop: boolean;
  stops: Stop[];
  accel: number;
  brake: number;
  /** Where the middle of a vehicle is after `d` metres. */
  sample(d: number): Along;
  limit(d: number): number;
  /** Seconds of driving from the start of the line to `d` without a stop. */
  run(d: number): number;
}

/** Adds up the driving time, with the climb back to speed after each slow bend. */
function timetable(line: Omit<Line, 'run'>): Line {
  const STEP = 6, n = Math.ceil(line.length / STEP), speed = Array.from({ length: n + 1 }, (_, i) => line.limit(Math.min(line.length, i * STEP)));
  for (let i = 1; i <= n; i++) speed[i] = Math.min(speed[i], Math.sqrt(speed[i - 1] ** 2 + 2 * line.accel * STEP));
  const time = [0];
  for (let i = 1; i <= n; i++) time.push(time[i - 1] + STEP * 2 / (speed[i] + speed[i - 1]));
  return { ...line, run: (d) => {
    const at = Math.min(n, Math.max(0, d / STEP)), i = Math.min(n - 1, Math.floor(at));
    return time[i] + (time[i + 1] - time[i]) * (at - i);
  } };
}

function trolleyLine(way: 1 | -1): Line {
  const track = blueLineTrack(), length = track[track.length - 1].s, last = track.length - 1;
  const bends = track.map((_, i) => {
    const a = track[Math.max(0, i - 4)], b = track[Math.min(last, i + 4)];
    const turn = Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz)) / Math.max(1, b.s - a.s);
    return Math.min(18, Math.sqrt(1.1 / Math.max(turn, 1e-4)));
  });
  const sample = (d: number): Along => {
    const s = way > 0 ? d : length - d, on = Math.min(length, Math.max(0, s)), p = sampleBlueLine(on, way * BLUE_LINE_TRACK_CENTER_M);
    // The rails run straight on past the edge of the map.
    return { x: p.x + p.tx * (s - on), y: p.y, z: p.z + p.tz * (s - on), tx: p.tx * way, tz: p.tz * way };
  };
  const stops = TROLLEY_STATIONS.map(({ name, coord }): Stop => {
    const at = geoToWorld(coord), s = alongBlueLine(at.x, at.z), d = way > 0 ? s : length - s, { x, y, z } = sample(d);
    return { name: name.replace('UC San Diego ', ''), at: d, x, y, z };
  }).sort((a, b) => a.at - b.at);
  return timetable({
    id: way > 0 ? 'blue_line_north' : 'blue_line_south', kind: 'trolley', title: way > 0 ? 'Blue Line to UTC' : 'Blue Line to San Ysidro',
    sign: way > 0 ? 'UTC' : 'SAN YSIDRO', length, loop: false, stops, accel: 1.05, brake: 1.15, sample,
    limit: (d) => bends[Math.min(last, Math.max(0, Math.round((way > 0 ? d : length - d) / length * last)))],
  });
}

function busLine({ id, name, stops, points }: (typeof busRoutes.loops)[number]): Line {
  const n = points.length / 2, xs: number[] = [], zs: number[] = [], s = [0], roads = roadNetwork();
  const route = Array.from({ length: n }, (_, i): [number, number] => [points[i * 2], points[i * 2 + 1]]);
  for (const [px, pz] of clearRoadLanes(PATHS, route)) { xs.push(px); zs.push(pz); }
  // The kerb lane as drawn has the corners of the street map; a bus swings through them.
  const x = xs.map((v, i) => (xs[(i + n - 2) % n] + xs[(i + n - 1) % n] * 2 + v * 3 + xs[(i + 1) % n] * 2 + xs[(i + 2) % n]) / 9);
  const z = zs.map((v, i) => (zs[(i + n - 2) % n] + zs[(i + n - 1) % n] * 2 + v * 3 + zs[(i + 1) % n] * 2 + zs[(i + 2) % n]) / 9);
  for (let i = 0; i < n; i++) s.push(s[i] + Math.hypot(x[(i + 1) % n] - x[i], z[(i + 1) % n] - z[i]));
  const length = s[n];
  const way = (i: number, reach: number) => {
    const a = (i + n - reach) % n, b = (i + reach) % n, dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  };
  const y = x.map((v, i) => { const [tx, tz] = way(i, 1); return roads?.deckAt(v, z[i], tx, tz) ?? sampleElevation(v, z[i]); });
  const limits = x.map((_, i) => {
    const [ax, az] = way((i + n - 2) % n, 1), [bx, bz] = way((i + 2) % n, 1);
    const turn = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) / 12;
    return Math.min(11.5, Math.max(2.6, Math.sqrt(1.5 / Math.max(turn, 1e-4))));
  });
  // Slow down before a corner, not in it.
  for (let k = 0; k < 2; k++) for (let i = n - 1; i >= 0; i--) limits[i] = Math.min(limits[i], Math.sqrt(limits[(i + 1) % n] ** 2 + 2 * 1.1 * (s[i + 1] - s[i])));
  const find = (d: number): [i: number, t: number] => {
    const at = ((d % length) + length) % length;
    let low = 0, high = n;
    while (high - low > 1) { const mid = (low + high) >> 1; if (s[mid] <= at) low = mid; else high = mid; }
    return [low, (at - s[low]) / Math.max(1e-6, s[high] - s[low])];
  };
  const sample = (d: number): Along => {
    const [i, t] = find(d), j = (i + 1) % n, l = Math.max(1e-6, s[i + 1] - s[i]);
    return { x: x[i] + (x[j] - x[i]) * t, y: y[i] + (y[j] - y[i]) * t, z: z[i] + (z[j] - z[i]) * t, tx: (x[j] - x[i]) / l, tz: (z[j] - z[i]) / l };
  };
  return timetable({
    id: `triton_${id}`, kind: 'bus', title: name, sign: name.toUpperCase(), length, loop: true, accel: 1.1, brake: 1.3, sample,
    limit: (d) => limits[find(d)[0]],
    stops: stops.map(([label, , sx, sz]) => {
      let best = Infinity, near = 0;
      for (let i = 0; i < n; i++) { const far = (x[i] - +sx) ** 2 + (z[i] - +sz) ** 2; if (far < best) { best = far; near = i; } }
      // The front door comes to a halt at the sign.
      return { name: String(label), at: (s[near] - 4 + length) % length, x: x[near], y: y[near], z: z[near] };
    }).sort((a, b) => a.at - b.at),
  });
}

export const buildLines = (): Line[] => [trolleyLine(1), trolleyLine(-1), ...busRoutes.loops.map(busLine)];
