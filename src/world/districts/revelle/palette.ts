import * as THREE from 'three';
import { proceduralSurfaceMaterial } from '../../../engine/proceduralSurface';
import type { DistrictMaterials } from '../facadeKit';

const caches = new WeakMap<DistrictMaterials, Palette>();
const walls = new Map<string, THREE.MeshStandardMaterial>();

/** World-space mottled wall or ground whose mean is the colour given (the kit's masonry() darkens its input). */
export function surface(color: number, kind: 'hard' | 'lawn' | 'mulch' = 'hard'): THREE.MeshStandardMaterial {
  const key = `${kind}_${color}`;
  let material = walls.get(key);
  if (!material) walls.set(key, material = proceduralSurfaceMaterial(kind, { color, roughness: 0.92 }));
  return material;
}

/** Window glass. The shared sky map reads brown on shaded walls, and the full night glow
 * tints it brown by day, so both are held back here. */
function windowGlass(m: DistrictMaterials, color: number) {
  const material = m.glass(color, 0x9c9480);
  material.envMapIntensity = 0.16;
  material.metalness = 0;
  return material;
}

/** Revelle colours, sampled by eye from the photographs in map-agents/areas/revelle/refs/SOURCES.md. */
const create = (m: DistrictMaterials) => ({
  white: surface(0xe9e6de),
  cream: surface(0xe6dfce),
  precast: surface(0xd6ccba),
  tan: surface(0xb7a68c),
  concrete: surface(0xbdb8ae),
  brick: surface(0xb4946a),
  roof: surface(0xc6c3bc),
  gravel: surface(0x9a8874),
  aggregate: surface(0xb09f80),
  frame: m.plain(0x45484b, 0.55, 0.4),
  aluminium: m.plain(0xb4b7b8, 0.45, 0.35),
  dark: m.plain(0x2b2c2d, 0.8),
  spandrel: m.plain(0x94928c, 0.7),
  blueSpandrel: m.plain(0xa9c0c9, 0.35, 0.1),
  solar: m.plain(0x1c2740, 0.3, 0.3),
  yellow: m.plain(0xe0a820, 0.6),
  glass: windowGlass(m, 0x4d6470),
  darkGlass: windowGlass(m, 0x27343a),
});
export type Palette = ReturnType<typeof create>;
export function palette(m: DistrictMaterials): Palette {
  let p = caches.get(m);
  if (!p) caches.set(m, p = create(m));
  return p;
}
