/// <reference types="vite/client" />

import { fetchCampus, fetchCampusJson } from '../../engine/download';
import { letGo } from '../../engine/letGo';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { UcsdTextureSet } from '../../engine/textures';
import { getVehicleMaterialLibrary } from '../../engine/vehicleMaterials';
import type { BuildingSpec, ColliderBox } from '../../types/world';
import { geoToWorld } from '../projection';
import { matchesSurveyMeshSite, parseSurveyMeshIndex, type SurveyMeshAsset } from './contract';
import { TRITON_CENTER_IDS } from './tritonCenterSurvey';

export interface LoadedSurveyMesh {
  asset: SurveyMeshAsset;
  group: THREE.Group;
}

export async function loadSurveyMesh(asset: SurveyMeshAsset, site: BuildingSpec, url: string): Promise<LoadedSurveyMesh> {
  if (!matchesSurveyMeshSite(asset, site)) throw new Error(`Outdated surveyed mesh for ${asset.id}.`);
  const loader = new GLTFLoader();
  const file = await fetchCampus(url);
  const { scene, parser } = await loader.parseAsync(file, '');
  // The loader copied every array out of the file, by way of a copy of its binary part.
  const { body } = (parser.extensions as Record<string, { body?: ArrayBuffer | null }>).KHR_binary_glTF ?? {};
  letGo(new Uint8Array(file), ...body ? [new Uint8Array(body)] : []);
  scene.name = `survey_mesh_${asset.id}`;
  scene.userData.sourceFile = `public/building-meshes/${asset.file}`;
  scene.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
    // Provenance: GLB node name (unnamed primitives inherit their parent node's name).
    const node = child.name || child.parent?.name || '';
    if (typeof child.userData.source !== 'string') {
      const parentSource = child.parent?.userData.source;
      child.userData.source = typeof parentSource === 'string' && !parentSource.startsWith('building-meshes:')
        ? parentSource : `building-meshes:${asset.id}#${node}`;
    }
  });
  return { asset, group: scene };
}

export async function loadSurveyMeshes(sites: readonly BuildingSpec[]): Promise<Map<string, LoadedSurveyMesh>> {
  const loaded = new Map<string, LoadedSurveyMesh>();
  const url = `${import.meta.env.BASE_URL}building-meshes/`;
  let assets: SurveyMeshAsset[];
  try {
    assets = parseSurveyMeshIndex(await fetchCampusJson(`${url}index.json`));
  } catch (error) {
    console.warn('Surveyed building meshes unavailable. Using campus fallback models.', error);
    return loaded;
  }

  const sitesById = new Map(sites.map((site) => [site.id, site]));
  await Promise.all(assets.map(async (asset) => {
    const site = sitesById.get(asset.id);
    if (!site) return;
    try {
      loaded.set(asset.id, await loadSurveyMesh(asset, site, url + asset.file));
    } catch (error) {
      console.warn(`Using campus fallback model for ${asset.id}.`, error);
    }
  }));
  return loaded;
}

export function placeSurveyMesh(mesh: LoadedSurveyMesh, spec: BuildingSpec, baseY: number, textures: UcsdTextureSet): ColliderBox[] {
  const origin = geoToWorld(spec.coord, baseY);
  const yaw = THREE.MathUtils.degToRad(spec.rotationDeg);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const root = mesh.group;
  root.position.set(origin.x, origin.y, origin.z);
  root.rotation.y = yaw;
  if (typeof document !== 'undefined' && (spec.district === 'sixth' || spec.id === 'rimac_arena' ||
    spec.id === 'osm_rimac_annex_280216854')) {
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (material instanceof THREE.MeshStandardMaterial && material.name === 'Blue-green architectural glass') {
          material.envMap = getVehicleMaterialLibrary().vehicleTextures.envMap;
          material.envMapIntensity = 0.83;
          // Shaded entrance glass keeps a faint sky-lit teal instead of reading as a solid slab.
          material.emissive.setHex(0x0f3338);
          material.emissiveIntensity = 0.32;
        }
      }
    });
  }
  if (typeof document !== 'undefined' && TRITON_CENTER_IDS.has(spec.id)) {
    // Triton Center glazing reflects the coastal sky (photos show bright blue-teal reflections, not black slabs).
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (material instanceof THREE.MeshStandardMaterial && /glass|glazing/i.test(material.name) && !/guardrail/i.test(material.name)) {
          material.envMap = getVehicleMaterialLibrary().vehicleTextures.envMap;
          material.envMapIntensity = 1.35;
          material.needsUpdate = true;
        }
      }
    });
  }
  if (spec.id === 'jacobs_hall' || spec.id === 'price_center_west') {
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      for (const material of Array.isArray(child.material) ? child.material : [child.material]) {
        if (material instanceof THREE.MeshStandardMaterial && material.name === 'Survey concrete') {
          material.map = spec.id === 'price_center_west' ? textures.priceWestStone : textures.boardFormedConcrete;
          if (spec.id === 'price_center_west') material.color.setHex(0xefeadf);
          material.needsUpdate = true;
        } else if (material.name === 'Curtain wall glass') {
          child.receiveShadow = false;
          if (spec.id === 'price_center_west' && material instanceof THREE.MeshStandardMaterial && typeof document !== 'undefined') {
            material.envMap = getVehicleMaterialLibrary().vehicleTextures.envMap;
            material.envMapIntensity = 1.55;
          }
        }
      }
    });
  }
  return mesh.asset.colliders.map((box) => ({
    ...box,
    cx: origin.x + box.cx * cos + box.cz * sin,
    cy: origin.y + box.cy,
    cz: origin.z - box.cx * sin + box.cz * cos,
    rotY: yaw + box.rotY,
    tag: spec.id,
    source: box.source ?? `building-meshes:${spec.id}#${box.id}`,
  }));
}
