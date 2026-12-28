import site from './site.json';

/** Where the ground of the Sun God site (ground.ts) is drawn, on a half-metre raster. Used by the terrain mesh below it. */
const STEP = 0.5, MARGIN = 2;
const rings = site.region as number[][][];
let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
for (const ring of rings) for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
x0 = Math.floor(x0) - MARGIN; z0 = Math.floor(z0) - MARGIN;
const columns = Math.ceil((x1 + MARGIN - x0) / STEP), rows = Math.ceil((z1 + MARGIN - z0) / STEP);
const inside = new Uint8Array(columns * rows);
for (let j = 0; j < rows; j++) {
  const z = z0 + (j + 0.5) * STEP, crossings: number[] = [];
  for (const ring of rings) {
    for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
      const [ax, az] = ring[k], [bx, bz] = ring[i];
      if ((az > z) !== (bz > z)) crossings.push(ax + (bx - ax) * (z - az) / (bz - az));
    }
  }
  crossings.sort((a, b) => a - b);
  for (let c = 0; c + 1 < crossings.length; c += 2) {
    const from = Math.ceil((crossings[c] - x0) / STEP - 0.5), to = Math.floor((crossings[c + 1] - x0) / STEP - 0.5);
    for (let i = from; i <= to; i++) inside[j * columns + i] = 1;
  }
}

/** True on the ground, paving and planting drawn by this site. */
export function onSunGodSite(x: number, z: number): boolean {
  const i = Math.floor((x - x0) / STEP), j = Math.floor((z - z0) / STEP);
  return i >= 0 && j >= 0 && i < columns && j < rows && inside[j * columns + i] === 1;
}

/** How the site lies over a square cell of the terrain mesh. */
export function sunGodSiteOver(minX: number, minZ: number, size: number): 'inside' | 'outside' | 'edge' {
  if (minX > x1 + 1 || minZ > z1 + 1 || minX + size < x0 || minZ + size < z0) return 'outside';
  let on = false, off = false;
  for (let z = minZ - 0.75; z <= minZ + size + 0.75; z += STEP) {
    for (let x = minX - 0.75; x <= minX + size + 0.75; x += STEP) {
      if (onSunGodSite(x, z)) on = true; else off = true;
      if (on && off) return 'edge';
    }
  }
  return on ? 'inside' : 'outside';
}

/** How far the terrain is drawn below its true height, to stay hidden under the site. Nothing at the edge, so no gap opens there. */
export function sunGodGroundDip(x: number, z: number): number {
  for (const dz of [-0.75, 0, 0.75]) for (const dx of [-0.75, 0, 0.75]) if (!onSunGodSite(x + dx, z + dz)) return 0;
  return 0.35;
}
