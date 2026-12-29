import type * as THREE from 'three';
import type { UcsdTextureSet } from '../../engine/textures';
import type { ColliderBox } from '../../types/world';
import type { DistrictMaterials, FacadeBuilder } from './facadeKit';
import { coast } from '../coast';
import { central } from './central';
import { eastSide } from './eastSide';
import { health } from './health';
import { marshall } from './marshall';
import { muir } from './muir';
import { north } from './north';
import { pepperCanyon } from './pepperCanyon';
import { revelle } from './revelle';
import { seventh } from './seventh';
import { sio } from './sio';
import { surfaceLots } from '../surfaceLots';
import { theatre } from './theatre';
import { triton } from './triton';
import { warren } from './warren';
import { westMesa } from './westMesa';

export interface DistrictLandscape {
  group: THREE.Group;
  colliders: ColliderBox[];
  animatedCallbacks?: Array<(t: number) => void>;
}

/** One district's authored exteriors. Each district lives in its own file or folder. */
export interface DistrictModule {
  id: string;
  /** Building id to authored exterior. Replaces the generic extruded shell for that building. */
  facades: Record<string, FacadeBuilder>;
  /** Plazas, furniture, planting, signs and other outdoor objects, in world coordinates. */
  buildLandscape?(textures: UcsdTextureSet, materials: DistrictMaterials): DistrictLandscape;
}

export const DISTRICT_MODULES: readonly DistrictModule[] = [
  marshall, muir, revelle, warren, sio, central, pepperCanyon, health, north, seventh, theatre, coast, eastSide, westMesa, triton, surfaceLots,
];

export function districtFacade(id: string): FacadeBuilder | undefined {
  return DISTRICT_MODULES.find(({ facades }) => Object.hasOwn(facades, id))?.facades[id];
}
