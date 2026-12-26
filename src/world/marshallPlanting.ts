import * as THREE from 'three';
import { distanceToRing, pointInRing } from './northCampusClearance';
import { inSiteBed, SITE_BEDS } from './marshallSite';
import { sampleElevation } from './terrain';
import { mulberry32 } from './vegetation/atlas';
import type { AuthoredKind } from './vegetation/authoredPlants';
import type { PlantInstance } from './vegetation/field';

/** Grasses, low shrubs and agaves in drifts, as photographed in the Ridge Walk North beds. */
export function plantMarshallBeds(clear: (x: number, z: number) => boolean): Partial<Record<AuthoredKind, PlantInstance[]>> {
  const rng = mulberry32(2025);
  const kinds = {
    strap: { plants: [] as PlantInstance[], tints: [0x7ea04c, 0x8aa65a, 0xa9a868, 0x6f9446], size: [0.55, 1], sink: 0.02 },
    grass: { plants: [] as PlantInstance[], tints: [0x94966a, 0xa19a74, 0x7f8f58], size: [0.6, 1], sink: 0.04 },
    paleBloom: { plants: [] as PlantInstance[], tints: [0x6f8f48, 0x7c9850], size: [0.6, 0.95], sink: 0.06 },
    shrub: { plants: [] as PlantInstance[], tints: [0x6d8a48, 0x7f9360, 0x5f7c42, 0x8e9a6e], size: [0.5, 0.95], sink: 0.1 },
    agave: { plants: [] as PlantInstance[], tints: [0xa3b8a8, 0x93ad9c], size: [0.6, 1], sink: 0.02 },
  };
  for (const ring of SITE_BEDS) {
    const xs = ring.map(([x]) => x), zs = ring.map(([, z]) => z);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 1.05) {
      for (let z = Math.min(...zs); z < Math.max(...zs); z += 1.05) {
        const px = x + rng() * 0.9, pz = z + rng() * 0.9, pick = rng(), look = rng();
        if (pick > 0.8 || !pointInRing(px, pz, ring) || distanceToRing(px, pz, ring) < 0.45 || !inSiteBed(px, pz) || !clear(px, pz)) continue;
        // One kind takes over for a few metres at a time.
        const drift = Math.sin(px * 0.55 + Math.sin(pz * 0.4) * 1.7) + Math.sin(pz * 0.62 - px * 0.2);
        const kind = kinds[pick < 0.05 ? 'agave' : drift > 0.9 ? 'paleBloom' : drift > 0.35 ? 'shrub' : drift > -0.5 ? 'grass' : 'strap'];
        const scale = kind.size[0] + (kind.size[1] - kind.size[0]) * look;
        kind.plants.push({ x: px, y: sampleElevation(px, pz) + 0.06 - kind.sink * scale, z: pz, yaw: look * 40, scaleXZ: scale, scaleY: scale * (0.85 + 0.3 * rng()),
          color: new THREE.Color(kind.tints[Math.floor(rng() * kind.tints.length)]) });
      }
    }
  }
  return { strap: kinds.strap.plants, grass: kinds.grass.plants, shrub: kinds.shrub.plants, paleBloom: kinds.paleBloom.plants, agave: kinds.agave.plants };
}
