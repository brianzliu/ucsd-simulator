import type { BuildingSpec, PathSpec } from '../types/world';
import type { BuildingDraft } from './buildingPipeline/recipe';
import { recipeForBuilding } from './buildingPipeline/runtime';
import { geoToWorld } from './projection';
import { RoadNetwork, setRoadNetwork, type GroundStrip } from './roadNetwork';
import { walkNetwork } from './walkSurface';
import { sampleBaseElevation, sampleUngradedElevation } from './terrain';
import { setRecipeTerrainPads, type RecipeTerrainPad } from './terrainPads';

/** Registers everything that shapes the ground on top of the survey. Call before the heightfield is sampled or meshed. */
export function prepareCampusGround(buildings: readonly BuildingSpec[], paths: readonly PathSpec[], draft?: BuildingDraft,
  drives: readonly GroundStrip[] = []): void {
  setRoadNetwork(null);
  const recipePads: RecipeTerrainPad[] = [];
  for (const spec of buildings) {
    // A review draft overrides the applied recipe, including its terrain pads.
    const authored = draft?.site.id === spec.id && draft.recipe ? draft.recipe : recipeForBuilding(spec);
    const pads = authored?.pads;
    if (!pads?.length) continue;
    const origin = geoToWorld(spec.coord, 0);
    const ground = sampleBaseElevation(origin.x, origin.z);
    const theta = (spec.rotationDeg * Math.PI) / 180;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    for (const pad of pads) {
      recipePads.push({
        id: `${spec.id}:${pad.id ?? 'pad'}`,
        cx: origin.x + pad.cx * cos + pad.cz * sin,
        cz: origin.z - pad.cx * sin + pad.cz * cos,
        coreRx: pad.coreRx,
        coreRz: pad.coreRz,
        cos,
        sin,
        elevation: ground + pad.elevation,
        strength: pad.strength,
      });
    }
  }
  setRecipeTerrainPads(recipePads);

  const world = (points: PathSpec['points']) => points.map((p) => geoToWorld(p, 0));
  const walks = paths.filter((p) => !p.road && !p.stairs && !p.isElevatedTrack && p.surface !== 'boardwalk')
    .map((p) => ({ points: world(p.points), half: p.widthMeters / 2 }));
  const footprints = buildings.filter((b) => b.height > 0.45 && b.footprint && b.footprint.length >= 3)
    .flatMap((b) => [b.footprint!, ...b.additionalFootprints ?? []])
    .map((ring) => world(ring).map(({ x, z }): [number, number] => [x, z]));
  setRoadNetwork(new RoadNetwork(paths, sampleUngradedElevation, [...walks, ...walkNetwork(paths).corners(), ...drives], footprints));
}
