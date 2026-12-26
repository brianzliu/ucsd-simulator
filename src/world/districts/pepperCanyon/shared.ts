import type { DistrictMaterials } from '../facadeKit';
import { OCEAN_Y } from '../../terrain';

/** Metres above sea level at world y = 0. The Site helpers take heights above sea level. */
export const UP = -OCEAN_Y;

/** Repeatable 0..1 value for varying panels and furniture. */
export const hash = (n: number) => {
  const v = Math.sin(n * 12.9898 + 4.1414) * 43758.5453;
  return v - Math.floor(v);
};

/** Window glass that keeps its own colour by day: the shared reflection map is warm and turns blue glass brown. */
export function coolGlass(m: DistrictMaterials, color: number, night = 0xa8a698) {
  const material = m.glass(color, night);
  material.envMapIntensity = 0.05;
  material.metalness = 0.15;
  return material;
}
