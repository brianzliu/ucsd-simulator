import { Group } from 'three';
import type { ColliderBox } from '../../../types/world';
import type { DistrictLandscape } from '../index';
import type { DistrictMaterials } from '../facadeKit';
import { Build } from '../health/kit';
import { aventineGarden } from './aventine';
import { ballpark } from './campus';
import { parking } from './parking';
import { prebys } from './scripps';
import { NEIGHBOURS, typical } from './typical';

export function eastSideLandscape(_textures: unknown, materials: DistrictMaterials): DistrictLandscape {
  const group = new Group(), colliders: ColliderBox[] = [];
  // One group of meshes per 192 m square, so distant blocks are skipped together.
  const tiles = new Map<string, ReturnType<typeof Build.site>>();
  const tile = (x: number, z: number) => {
    const key = `${Math.floor(x / 192)}_${Math.floor(z / 192)}`;
    let site = tiles.get(key);
    if (!site) tiles.set(key, site = Build.site(`east_side_${key}`, materials));
    return site.b;
  };
  for (const plan of NEIGHBOURS) typical(tile(plan.r![0][0], plan.r![0][1]), plan, null);
  ballpark(tile(1070, -40));
  prebys(tile(1290, -410));
  aventineGarden(tile(1077, 1090));
  for (const { b, batch } of tiles.values()) {
    b.done();
    group.add(batch.finish());
    colliders.push(...b.colliders);
  }
  const lots = parking(materials);
  group.add(lots.group);
  colliders.push(...lots.colliders);
  return { group, colliders };
}
