import * as THREE from 'three';
import type { ColliderBox } from '../../types/world';
import type { AuthoredTree } from '../foliage';
import { sampleElevation } from '../terrain';
import { mulberry32 } from '../vegetation/atlas';
import type { AuthoredKind } from '../vegetation/authoredPlants';
import type { PlantInstance } from '../vegetation/field';
import site from './site.json';

type Ring = ReadonlyArray<readonly number[]>;
const inRing = (x: number, z: number, ring: Ring): boolean => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
};
const edgeDistance = (x: number, z: number, rings: readonly Ring[]): number => {
  let best = Infinity;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, az] = ring[j], dx = ring[i][0] - ax, dz = ring[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
  }
  return best;
};

/** Eucalyptus that fill the grove where the aerial shows closed canopy, and the big fig behind the statue. */
export const SUN_GOD_TREES: AuthoredTree[] = [
  ...site.trees.map(([x, z, heightM], i) => ({ x, z, heightM, species: i % 9 === 4 ? 'lemon scented gum' : 'sugar gum' })),
  { x: -178.6, z: 287.6, heightM: 9.5, species: 'indian laurel fig' }, { x: -182.6, z: 291.6, heightM: 6.5, species: 'brisbane box' },
];
export const sunGodTrunks = (): ColliderBox[] => SUN_GOD_TREES.map(({ x, z }, i) => ({
  id: `sun_god_trunk_${i}`, cx: x, cy: sampleElevation(x, z) + 2.5, cz: z, halfW: 0.24, halfH: 2.5, halfD: 0.24, rotY: 0, walkableTop: false, tag: 'tree_trunk',
}));

const TINTS: Record<AuthoredKind, number[]> = {
  grass: [0xa39a70, 0x94966a, 0xb09b78, 0x87905e], strap: [0x82985a, 0x76914e], sage: [0x9aa483, 0x8d9a78], shrub: [0x6d8a48, 0x7f9360, 0x5f7c42],
  evergreen: [0x5f7a40, 0x567038], paleBloom: [0x6f8f48, 0x7c9850], agave: [0xa3b8a8, 0x93ad9c],
};

/**
 * The beds hold tufted grass set out in rows about a metre apart, with shrubs in drifts and open mulch between, as the
 * aerial shows. Under the eucalyptus there is little: a few saplings and toyon in the litter.
 */
export function plantSunGodBeds(solids: readonly ColliderBox[]): Partial<Record<AuthoredKind, PlantInstance[]>> {
  const rng = mulberry32(417), plants: Record<AuthoredKind, PlantInstance[]> = { grass: [], strap: [], sage: [], shrub: [], evergreen: [], paleBloom: [], agave: [] };
  const boxes = solids.filter(({ cx, cz }) => cx > -300 && cx < 10 && cz > 100 && cz < 460);
  const free = (x: number, z: number, margin: number) => !boxes.some((b) => Math.hypot(x - b.cx, z - b.cz) < Math.hypot(b.halfW, b.halfD) + margin);
  const put = (kind: AuthoredKind, x: number, z: number, size: number, lift = 0.03) => {
    const tints = TINTS[kind];
    plants[kind].push({ x, y: sampleElevation(x, z) + lift, z, yaw: rng() * 7, scaleXZ: size, scaleY: size * (0.85 + 0.3 * rng()), color: new THREE.Color(tints[Math.floor(rng() * tints.length)]) });
  };
  for (const rings of site.surfaces.mulch as unknown as Ring[][]) {
    const [outline, ...openings] = rings, xs = outline.map(([x]) => x), zs = outline.map(([, z]) => z);
    const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], garden = minX > -285 && maxX < -230 && minZ > 308;
    const corner = minX > -195 && maxX < -165 && minZ > 270 && maxZ < 305;
    const step = garden || corner ? 1 : 1.25;
    for (let x = minX + step / 2; x < maxX; x += step) for (let z = minZ + step / 2, row = 0; z < maxZ; z += step, row++) {
      const px = x + (row % 2) * step / 2 + (rng() - 0.5) * 0.3, pz = z + (rng() - 0.5) * 0.3, pick = rng();
      if (!inRing(px, pz, outline) || openings.some((ring) => inRing(px, pz, ring))) continue;
      const depth = edgeDistance(px, pz, rings);
      if (depth < 0.5) continue;
      const drift = Math.sin(px * 0.23 + Math.sin(pz * 0.19) * 1.9) + Math.sin(pz * 0.31 - px * 0.12);
      // Mandeville's beds and the corner behind the statue are dense and green.
      if (garden || corner) {
        if (pick > 0.82 || !free(px, pz, 0.35)) continue;
        if (depth > 1.4 && pick < 0.16) put('evergreen', px, pz, 0.75 + 0.5 * rng(), -0.05);
        else put(pick < 0.45 ? 'shrub' : drift > 0 ? 'paleBloom' : 'strap', px, pz, 0.7 + 0.5 * rng());
        continue;
      }
      if (drift > 1.15) {
        if (pick > 0.5 || !free(px, pz, 0.4)) continue;
        if (depth > 1.7 && pick < 0.05) put('evergreen', px, pz, 0.8 + 0.5 * rng(), -0.05); else put(pick < 0.28 ? 'shrub' : 'sage', px, pz, 0.7 + 0.4 * rng());
      } else if (pick < (drift < -1.3 ? 0.25 : 0.8) && free(px, pz, 0.3)) put(pick < 0.03 ? 'agave' : pick < 0.08 ? 'strap' : 'grass', px, pz, 0.42 + 0.3 * rng());
    }
  }
  for (const rings of site.surfaces.litter as unknown as Ring[][]) {
    const [outline, ...openings] = rings, xs = outline.map(([x]) => x), zs = outline.map(([, z]) => z);
    const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    for (let n = 0; n < (maxX - minX) * (maxZ - minZ) / 75; n++) {
      const x = minX + rng() * (maxX - minX), z = minZ + rng() * (maxZ - minZ), pick = rng();
      if (!inRing(x, z, outline) || openings.some((ring) => inRing(x, z, ring)) || edgeDistance(x, z, rings) < 1.4 || !free(x, z, 0.5)) continue;
      put(pick < 0.4 ? 'shrub' : pick < 0.55 ? 'evergreen' : pick < 0.75 ? 'sage' : 'grass', x, z, 0.4 + 0.5 * rng(), -0.02);
    }
  }
  return plants;
}
