import * as THREE from 'three';
import type { DistrictLandscape, DistrictModule } from './index';
import type { FacadeBuilder } from './facadeKit';
import { campusBlocks, CAMPUS_IDS } from './westMesa/campus';
import { dataScience } from './westMesa/dataScience';
import { neighbourhoodGrounds } from './westMesa/grounds';
import { HOME_IDS, homes } from './westMesa/homes';

/** Drawn with its neighbours by `buildLandscape`, which shares meshes across the whole district. */
const together: FacadeBuilder = () => ({ colliders: [] });

function merge(parts: DistrictLandscape[]): DistrictLandscape {
  const group = new THREE.Group();
  group.name = 'west_mesa';
  for (const part of parts) group.add(part.group);
  return { group, colliders: parts.flatMap(({ colliders }) => colliders) };
}

/** West mesa: the houses and hotel past North Torrey Pines Road, and the last campus buildings without a model of their own. */
export const westMesa: DistrictModule = {
  id: 'west_mesa',
  buildLandscape: (_textures, materials) => merge([homes(materials), neighbourhoodGrounds(materials), campusBlocks(materials)]),
  facades: {
    ...Object.fromEntries([...HOME_IDS, ...CAMPUS_IDS].map((id) => [id, together])),
    osm_literature_31842826: dataScience,
  },
};
