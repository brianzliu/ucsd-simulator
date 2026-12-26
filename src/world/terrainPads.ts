/**
 * Terrain pads authored by building recipes.
 *
 * `CAMPUS_PLATEAUS` in `terrain.ts` is a hand-written list, so a recipe could never flatten its
 * own courtyard: Price Center East ended up on raw DEM with a 7 m fall under its plaza steps.
 * This registry lets a recipe declare foundation pads in its own local coordinates and have
 * `sampleElevation` blend them over the surveyed terrain.
 *
 * `worldBuilder` fills this before the terrain mesh is built; keep this module dependency-free
 * so `terrain.ts` can import it without a cycle.
 */
export interface RecipeTerrainPad {
  /** Stable id, namespaced by building. */
  id: string;
  /** World-space centre. */
  cx: number;
  cz: number;
  /** Flat core half-extents before the blend falloff. */
  coreRx: number;
  coreRz: number;
  cos: number;
  sin: number;
  /** World elevation of the pad surface. */
  elevation: number;
  /** Blend weight 0..1. */
  strength: number;
}

let pads: RecipeTerrainPad[] = [];

export function setRecipeTerrainPads(next: RecipeTerrainPad[]): void {
  pads = next;
}

export function getRecipeTerrainPads(): readonly RecipeTerrainPad[] {
  return pads;
}
