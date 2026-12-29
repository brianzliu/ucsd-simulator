import type { PathSpec } from '../../types/world';
import type { XZ } from '../drape';
import { geoToWorld } from '../projection';
import type { Paint } from './paint';
import { isHopkinsTrack } from './paths';

/** Bicycle paint on streets and paths away from Ridge Walk, placed after the aerial. */

const GREEN = 0x86bd5c, WHITE = 0xe4e4de;
/** Green fields in the Hopkins track, one per direction, as z. */
const HOPKINS_FIELDS = [[-384, -379], [-372, -345], [-272, -264.5], [-242, -234.5], [-156.5, -151.5], [-141.5, -136.5], [-113, -107.5]];
/** Shared lane marks on Scholars Drive North beside Sixth College. */
const SCHOLARS_MARKS = [39, 60.5, 108, 139];
/** Slow zones on the path down Pepper Canyon: metres along it from the bottom, and how many bars. */
const CANYON_BARS = [[1, 13], [78, 11]];

/** A line that can be asked for the point, and the heading, at a distance or at a z. */
class Track {
  private readonly line: XZ[];
  constructor(path: PathSpec) { this.line = path.points.map((point) => geoToWorld(point)).map(({ x, z }): XZ => [x, z]); }

  along(distance: number): { at: XZ; ahead: XZ } {
    let i = 1, left = distance;
    for (; i < this.line.length - 1; i++) {
      const length = Math.hypot(this.line[i][0] - this.line[i - 1][0], this.line[i][1] - this.line[i - 1][1]);
      if (left <= length) break;
      left -= length;
    }
    const [a, b] = [this.line[i - 1], this.line[i]], length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ahead: XZ = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    return { at: [a[0] + ahead[0] * left, a[1] + ahead[1] * left], ahead };
  }

  /** For lines that run from north to south. */
  atZ(z: number): XZ {
    const i = Math.max(1, this.line.findIndex((p) => p[1] >= z)), [a, b] = [this.line[i - 1], this.line[i]];
    return [a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1] || 1), z];
  }
}

export function paintStreets(paint: Paint, paths: readonly PathSpec[]): void {
  const find = (test: (path: PathSpec) => boolean) => new Track(paths.find(test)!);
  const hopkins = find(isHopkinsTrack), scholars = find(({ id }) => id === 'scholars_drive_north'), canyon = find(({ id }) => id === 'osm_cycleway_1020111575');
  const beside = (track: Track, z: number, aside: number): XZ => { const [x] = track.atZ(z); return [x + aside, z]; };
  // Riders keep right, so those going north are on the east half.
  for (const [from, to] of HOPKINS_FIELDS) for (const side of [-0.83, 0.83]) {
    const middle = (from + to) / 2;
    paint.use(GREEN).line(Array.from({ length: 5 }, (_, i) => beside(hopkins, from + (to - from) * i / 4, side)), 1.36);
    paint.use(WHITE).cyclist(beside(hopkins, middle - side * 1.4, side), [0, side < 0 ? 1 : -1]).arrow(beside(hopkins, middle + side * 1.4, side), [0, side < 0 ? 1 : -1]);
  }
  // Over Voigt Drive.
  paint.use(GREEN);
  for (let z = -258.5; z < -246; z += 2.1) paint.band(beside(hopkins, z, -1.4), beside(hopkins, z, 1.4), 1.1);
  for (const z of SCHOLARS_MARKS) for (const side of [-1, 1]) {
    paint.use(GREEN).band(beside(scholars, z - 1.9, side * 2.1), beside(scholars, z + 1.9, side * 2.1), 1.5);
    paint.use(WHITE).cyclist(beside(scholars, z + side * 0.7, side * 2.1), [0, -side]).arrow(beside(scholars, z - side * 0.95, side * 2.1), [0, -side]);
  }
  for (const [start, bars] of CANYON_BARS) for (let i = 0; i < bars; i++) {
    const { at: [x, z], ahead: [dx, dz] } = canyon.along(start + i * 1.75);
    paint.band([x - dz * 1.65, z + dx * 1.65], [x + dz * 1.65, z - dx * 1.65], 0.6);
  }
}
