import * as THREE from 'three';
import type { ColliderBox } from '../../types/world';
import { buildSunGodFurniture } from './furniture';
import { buildSunGodEdges, buildSunGodGround } from './ground';
import { sunGodTrunks } from './planting';

export { plantSunGodBeds, SUN_GOD_TREES } from './planting';

/** Sun God Lawn, Mandeville's garden and terrace, and the eucalyptus grove, from Ridge Walk to Library Walk. */
export function buildSunGodSite(): { group: THREE.Group; ground: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group(), ground = buildSunGodGround(), colliders = sunGodTrunks();
  group.name = 'sun_god_site';
  group.add(ground, buildSunGodEdges());
  buildSunGodFurniture(group, colliders);
  return { group, ground, colliders };
}
