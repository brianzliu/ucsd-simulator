import site from './sunGod/site.json';

/** The mown grass, without the planted corner behind the statue. */
const outline = (site.surfaces.lawn as number[][][][]).map(([ring]) => ring).reduce((a, b) => (b.length > a.length ? b : a));
const west = Math.min(...outline.map(([x]) => x));
const east = Math.max(...outline.map(([x]) => x));
const north = Math.min(...outline.map(([, z]) => z));
const south = Math.max(...outline.map(([, z]) => z));

export function isSunGodLawn(x: number, z: number): boolean {
  if (x < west || x > east || z < north || z > south) return false;
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, az] = outline[i];
    const [bx, bz] = outline[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) {
      inside = !inside;
    }
  }
  return inside;
}
