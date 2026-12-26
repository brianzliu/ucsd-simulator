import * as THREE from 'three';
import { proceduralSurfaceMaterial } from '../../../engine/proceduralSurface';
import type { DistrictMaterials } from '../facadeKit';
import { boardMarked } from '../muir/kit';

const cache = new WeakMap<DistrictMaterials, ReturnType<typeof make>>();

/** Colours read from the reference photographs, shared by every health sciences building. */
function make(m: DistrictMaterials) {
  const screen = (color: number, opacity: number) => new THREE.MeshStandardMaterial({
    color, roughness: 0.25, metalness: 0.15, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false,
  });
  /** District glazing with less of the warm street reflection, so shaded windows stay blue-grey. */
  const glazing = (color: number, night?: number) => {
    const material = m.glass(color, night);
    material.envMapIntensity = 0.6;
    material.metalness = 0.25;
    return material;
  };
  return {
    roof: m.masonry(0xc9c5ba), roofWhite: m.masonry(0xe6e4dd), roofBrown: m.masonry(0x8a7466), gravel: m.masonry(0xb5ab98),
    concrete: boardMarked(m, 0xd9d0be, { board: 0.6, tone: 0.05, line: 0.08, stain: 0.14 }),
    concretePale: m.masonry(0xefeadf), concreteDark: m.masonry(0xb5aea2), aggregate: m.masonry(0xdcd3c4),
    travertine: boardMarked(m, 0xfaf0da, { board: 0.75, tone: 0.04, line: 0.1, stain: 0 }), limestone: m.masonry(0xfaf4e6), plaster: m.masonry(0xfffdf6), sand: m.masonry(0xe8d7bc),
    tan: m.masonry(0xc2a888), terracotta: m.masonry(0xe6b79c), orange: m.masonry(0xef9a6c), pink: m.masonry(0xe6b0a2), ochre: m.plain(0xd39a2c, 0.8), siding: m.plain(0x9c7a5c, 0.85), greySiding: m.plain(0x8d9396, 0.8), rust: m.plain(0xb5692f, 0.85),
    stone: m.masonry(0xcbb189), lime: m.plain(0xb3bf2e, 0.65), leaf: m.plain(0x5fa65a, 0.65), precast: m.masonry(0xe2cfb2), panel: m.masonry(0xf2f0ea), brick: m.masonry(0x93695a), block: m.masonry(0xd6d2c8),
    steel: m.plain(0xeceded, 0.5, 0.15), aluminium: m.plain(0xc6cbcd, 0.5, 0.12), rib: m.plain(0x9aa3a7, 0.5, 0.4),
    frame: m.plain(0xaeb4b6, 0.5, 0.15), rail: m.plain(0x6c7276, 0.5, 0.4), dark: m.plain(0x23292c, 0.45, 0.3),
    slate: m.plain(0x6d777d, 0.55, 0.25), charcoal: m.plain(0x3c4145, 0.55, 0.3), shingle: m.plain(0x7b6c66, 0.95), copper: m.plain(0x9cc7ac, 0.6, 0.1),
    copperDark: m.plain(0x3f6b63, 0.5, 0.25), wood: m.plain(0xb67a48, 0.7), red: m.plain(0xb84a32, 0.65), yellow: m.plain(0xd9a528, 0.7),
    white: m.plain(0xf4f4f0, 0.6), unit: m.plain(0xd2d3cf, 0.6, 0.15), solar: m.plain(0x35455f, 0.4, 0.2), black: m.plain(0x26272a, 0.7),
    glass: glazing(0x44687a, 0xb9cbd6), glassBlue: glazing(0x5b87a4, 0xb9d3e6), glassDark: glazing(0x2b4757, 0xa9bcc8), glassGreen: glazing(0x4d7772, 0xb9d6cd),
    glassNavy: glazing(0x2f5073, 0xa9bcd0), glassPale: glazing(0xa9bcc4, 0xe9eef0), hedge: m.plain(0x47613a, 1), soil: m.plain(0x6d5440, 1), flower: m.plain(0x8b6fae, 1),
    paving: m.masonry(0xd9d2c4), paver: m.masonry(0xb98a74), lawn: proceduralSurfaceMaterial('lawn', { color: 0x5f8742, roughness: 1 }),
    frit: m.plain(0xccd8df, 0.32, 0.12), fritDark: m.plain(0x9db0bd, 0.3, 0.15), fritDeep: m.plain(0x73889a, 0.35, 0.15), helipad: m.plain(0x8f3a30, 0.9),
    veil: screen(0xd8e6ea, 0.42), balustrade: screen(0xb8d5d3, 0.4),
  };
}

export type HealthPalette = ReturnType<typeof make>;

export function healthPalette(m: DistrictMaterials): HealthPalette {
  let palette = cache.get(m);
  if (!palette) cache.set(m, palette = make(m));
  return palette;
}
