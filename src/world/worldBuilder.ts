import * as THREE from 'three';
import type { ColliderBox, DoorPortalWorld } from '../types/world';
import type { UcsdTextureSet } from '../engine/textures';
import { BUILDINGS, GROVES, PATHS, STUART_ARTWORKS } from './campusData';
import { createTerrainMesh } from './terrain';
import { prepareCampusGround } from './campusGround';
import { roadNetwork } from './roadNetwork';
import { SCRIPPS_DRIVES } from './districts/sio/landscape';
import { tagColliders, tagSource } from './provenance';
import { buildCampusBuildings, buildCampusPaths, placeDoorPortals } from './buildings';
import { buildStuartArtwork } from './landmarks';
import { COGNITIVE_SCIENCE_TREES } from './districts/marshall/cognitiveScience';
import { LECTURE_HALL_TREES } from './districts/warren/lectureHall';
import { THEATRE_TREES } from './districts/theatre/planting';
import { CENTER_HALL_TREES } from './districts/central/courtyard';
import { buildCampusLife } from './campusLife';
import { buildSportsCourts } from './sportsCourts';
import { buildCampusFoliage } from './foliage';
import { handheld } from '../engine/device';
import { thinLandCover } from './landCover';
import { StaticBatcher, joinPatches, type Rest, type Upload } from './staticBatches';
import { takeAuthoredShrubs, type AuthoredKind } from './vegetation/authoredPlants';
import { createGroundCarpet } from './vegetation/groundCarpet';
import { buildCampusProps } from './props';
import { buildDoorMats, DoorSurroundings, type DoorMats } from './doorMats';
import { GroundCover, SolidGrid } from './spotFinder';
import { setWalkingCover } from './walkingGround';
import { buildWarrenCourtyard } from './warrenCourtyard';
import { buildRimacGrounds } from './rimacGrounds';
import { buildSeventhLandscape } from './seventhLandscape';
import { buildMarshallLandscape } from './marshallLandscape';
import { sinkTerrainUnderSite } from './marshallSite';
import { buildScooterLanes, plantScooterLanes } from './scooterLanes';
import { buildMarshallField, MARSHALL_FIELD_TREES, plantMarshallField } from './marshallField';
import { buildSunGodSite, plantSunGodBeds, SUN_GOD_TREES } from './sunGod';
import { buildTritonCenterLandscape } from './tritonCenterLandscape';
import { DISTRICT_MODULES } from './districts';
import { DistrictMaterials } from './districts/facadeKit';
import type { LoadedSurveyMesh } from './buildingMeshes/runtime';
import type { BuildingDraft } from './buildingPipeline/recipe';

/** The parts of the build that take long enough to name on the loading screen, in order. */
export type BuildStage = 'ground' | 'paths' | 'buildings' | 'landscape' | 'plants' | 'details';

export interface BuiltUcsdWorld {
  group: THREE.Group;
  colliders: ColliderBox[];
  portals: DoorPortalWorld[];
  doorMats: DoorMats;
  emissiveWindowMaterials: THREE.MeshStandardMaterial[];
  animatedMeshes: Array<(t: number) => void>;
  dispose(): void;
}

/**
 * Assembles the complete 1:1 scale UC San Diego 3D campus world:
 * coastal terrain + Pacific Ocean, roads & walkways, Geisel Library & campus landmarks,
 * college districts, Stuart Collection sculptures, eucalyptus/Torrey pine/palm groves,
 * sculpted streetlamps, campus street props, and door mats at the entrances.
 */
/**
 * `batched` joins static meshes for faster drawing. Inspection tools leave them apart to keep their names and sources.
 * `onStage` runs before each part, so a page can repaint between them. `pause` is awaited more often, inside the
 * parts, and gets what stands so far: Safari throws nothing away while the page stays busy, and used to reach many gigabytes here.
 *
 * A phone closes a page that holds too much, so each part is finished before the next is built: whatever later parts
 * need to know about it is copied out (`finish` below), and its geometry goes to the graphics card. `surveyMeshes` is emptied.
 */
export async function buildUcsdWorld(textures: UcsdTextureSet, draft?: BuildingDraft, surveyMeshes?: Map<string, LoadedSurveyMesh>, batched = false, onStage: (stage: BuildStage) => Promise<void> | void = () => {}, upload: Upload = () => {}, pause: (built: THREE.Group) => Promise<void> | void = () => {}): Promise<BuiltUcsdWorld> {
  const group = new THREE.Group(), rest: Rest = () => pause(group);
  group.name = 'ucsd_world_root';

  const colliders: ColliderBox[] = [];
  const emissiveWindowMaterials: THREE.MeshStandardMaterial[] = [];
  const animatedMeshes: Array<(t: number) => void> = [];

  const sites = draft?.recipe && !BUILDINGS.some((building) => building.id === draft.site.id)
    ? [...BUILDINGS, draft.site] : BUILDINGS;
  const buildings = sites;

  const batcher = batched ? new StaticBatcher(group, upload, rest) : null;
  /** Paving to walk on and stand things on, and lawns and beds that bring their own planting. */
  const groundCover = new GroundCover(), pathCover = new GroundCover(), tracedCover = new GroundCover();
  const authoredPlants = takeAuthoredShrubs(new THREE.Group());
  let animated = 0;
  const takeShrubs = (part: THREE.Object3D): void => {
    for (const [kind, plants] of Object.entries(takeAuthoredShrubs(part))) for (const plant of plants) authoredPlants[kind as AuthoredKind].push(plant);
  };
  /** Call for every part of the world, in order, when it is complete. Nothing may read its vertices afterwards. */
  const finish = async (part: THREE.Object3D, covers: readonly GroundCover[] = [], keep?: THREE.Object3D): Promise<void> => {
    surroundings.add(part);
    for (const cover of covers) cover.cover(part);
    takeShrubs(part);
    batcher?.watch([part], animatedMeshes.slice(animated));
    animated = animatedMeshes.length;
    if (batcher) await batcher.add(part, emissiveWindowMaterials, keep);
    else await rest();
  };

  await onStage('ground');
  // 1. Coastal Mesa Terrain & Pacific Ocean (with 1 m USGS DEM, semantic land cover and shoreline surf)
  // Recipe-authored foundation pads must be registered before the heightfield is sampled or meshed.
  prepareCampusGround(buildings, PATHS, draft, SCRIPPS_DRIVES);
  await rest();
  const terrainGroup = createTerrainMesh(4200, 360, textures, animatedMeshes);
  sinkTerrainUnderSite(terrainGroup);
  group.add(tagSource(terrainGroup, 'terrain'));
  const surroundings = new DoorSurroundings(placeDoorPortals(buildings));
  surroundings.add(terrainGroup);
  takeShrubs(terrainGroup);
  if (batcher) {
    batcher.watch([terrainGroup], animatedMeshes);
    await joinPatches(terrainGroup.getObjectByName('ucsd_terrain_mesh')!, 300, upload, rest);
    roadNetwork()?.dropBeds();
  }
  animated = animatedMeshes.length;

  await onStage('paths');
  // 2. Roads, Library Walk, Ridge Walk, Snake Path & Elevated Blue Line Trolley Viaduct
  const pathsResult = buildCampusPaths(PATHS, textures, draft?.libraryWalk);
  group.add(pathsResult.group);
  colliders.push(...pathsResult.colliders);
  await finish(pathsResult.group, [pathCover]);
  const warrenCourtyard = buildWarrenCourtyard(textures);
  group.add(warrenCourtyard.group);
  await finish(warrenCourtyard.group, [groundCover]);
  if (surveyMeshes?.has('rimac_arena')) {
    const rimacGrounds = buildRimacGrounds(textures);
    group.add(tagSource(rimacGrounds, 'module:rimacGrounds'));
    colliders.push(...tagColliders(rimacGrounds.userData.colliders ?? [], 'module:rimacGrounds'));
    await finish(rimacGrounds);
  }
  colliders.push(...warrenCourtyard.colliders);
  const seventhSite = buildSeventhLandscape(textures);
  group.add(seventhSite.group);
  colliders.push(...seventhSite.colliders);
  await finish(seventhSite.group, [tracedCover]);

  await onStage('buildings');
  // 3. Signature UCSD Landmarks, Campus Buildings & Exterior Door Portals
  const buildingsResult = buildCampusBuildings(buildings, textures, draft, surveyMeshes);
  group.add(buildingsResult.group);
  colliders.push(...buildingsResult.colliders);
  emissiveWindowMaterials.push(...buildingsResult.emissiveMaterials);
  animatedMeshes.push(...buildingsResult.animatedCallbacks);
  // Jacobs Hall's glass is found by name when its reflection is captured.
  await finish(buildingsResult.group, [], group.getObjectByName('survey_mesh_jacobs_hall'));
  surveyMeshes?.clear();

  await onStage('landscape');
  // 4. Stuart Collection Public Artworks
  const stuartGroup = new THREE.Group();
  stuartGroup.name = 'ucsd_stuart_collection';
  for (let i = 0; i < STUART_ARTWORKS.length; i++) {
    const art = buildStuartArtwork(STUART_ARTWORKS[i], textures);
    stuartGroup.add(tagSource(art.group, `stuart:${STUART_ARTWORKS[i].id}`));
    colliders.push(...tagColliders(art.colliders, `stuart:${STUART_ARTWORKS[i].id}`));
    emissiveWindowMaterials.push(...art.emissiveMaterials);
    animatedMeshes.push(...art.animatedCallbacks);
  }
  group.add(stuartGroup);
  await finish(stuartGroup);

  // 5. Marshall College surroundings: furniture, rails, planting and planted trees
  const marshallLandscape = buildMarshallLandscape(textures);
  group.add(marshallLandscape.group);
  colliders.push(...marshallLandscape.colliders);
  emissiveWindowMaterials.push(...marshallLandscape.emissiveMaterials);
  groundCover.cover(marshallLandscape.ground);
  await finish(marshallLandscape.group, [tracedCover]);

  // Sun God Lawn, Mandeville's garden and the grove, between Ridge Walk and Library Walk.
  const sunGodSite = buildSunGodSite();
  group.add(tagSource(sunGodSite.group, 'module:sunGod'));
  colliders.push(...tagColliders(sunGodSite.colliders, 'module:sunGod'));
  groundCover.cover(sunGodSite.ground);
  await finish(sunGodSite.group, [tracedCover]);

  // The scooter lanes beside Ridge Walk and the crossings over them.
  const scooterLanes = buildScooterLanes();
  group.add(tagSource(scooterLanes.group, 'module:scooterLanes'));
  groundCover.cover(scooterLanes.ground);
  await finish(scooterLanes.group, [tracedCover]);

  // Marshall Field's south gardens and bicycle racks.
  const marshallField = buildMarshallField();
  group.add(tagSource(marshallField.group, 'module:marshallField'));
  colliders.push(...tagColliders(marshallField.colliders, 'module:marshallField'));
  groundCover.cover(marshallField.ground);
  await finish(marshallField.group, [tracedCover]);

  // 6. Triton Center plaza, terrace steps, planting, furniture and trees
  const tritonLandscape = buildTritonCenterLandscape(textures);
  group.add(tritonLandscape.group);
  colliders.push(...tritonLandscape.colliders);
  emissiveWindowMaterials.push(...tritonLandscape.emissiveMaterials);
  await finish(tritonLandscape.group, [tracedCover]);

  // 7. Authored district grounds (src/world/districts)
  const districtMaterials = new DistrictMaterials(emissiveWindowMaterials);
  for (const district of DISTRICT_MODULES) {
    const landscape = district.buildLandscape?.(textures, districtMaterials);
    if (!landscape) continue;
    const source = `module:districts/${district.id}`;
    group.add(tagSource(landscape.group, source));
    colliders.push(...tagColliders(landscape.colliders, source));
    animatedMeshes.push(...landscape.animatedCallbacks ?? []);
    await finish(landscape.group, [groundCover]);
  }

  const courts = buildSportsCourts(districtMaterials);
  group.add(tagSource(courts.group, 'module:sportsCourts'));
  colliders.push(...tagColliders(courts.colliders, 'module:sportsCourts'));
  await finish(courts.group, [groundCover]);

  setWalkingCover(groundCover, pathCover);
  if (batcher && handheld) thinLandCover(upload);

  await onStage('plants');
  // 8. Surveyed trees and understory
  const foliageResult = buildCampusFoliage(GROVES, PATHS, buildingsResult.portals, [...marshallLandscape.trees, ...CENTER_HALL_TREES, ...THEATRE_TREES, ...COGNITIVE_SCIENCE_TREES, ...LECTURE_HALL_TREES, ...SUN_GOD_TREES, ...MARSHALL_FIELD_TREES], colliders, groundCover);
  group.add(foliageResult.group);
  colliders.push(...foliageResult.colliders);

  await onStage('details');
  // 9. Street furniture and lamps last, so it can keep clear of everything placed above.
  const propsResult = buildCampusProps(PATHS, buildingsResult.portals, colliders, groundCover);
  group.add(propsResult.group);
  colliders.push(...propsResult.colliders);
  emissiveWindowMaterials.push(...propsResult.emissiveMaterials);
  animatedMeshes.push(...propsResult.animatedCallbacks);

  await rest();
  const doorMats = buildDoorMats(new SolidGrid(colliders, groundCover), surroundings);
  group.add(tagSource(doorMats.group, 'module:doorMats'));
  colliders.push(...tagColliders(doorMats.colliders, 'module:doorMats'));
  await rest();
  // Matches, clubs and picnics, clear of everything placed above.
  const life = buildCampusLife(colliders, buildingsResult.portals);
  group.add(tagSource(life.group, 'module:campusLife'));
  colliders.push(...tagColliders(life.colliders, 'module:campusLife'));
  animatedMeshes.push(life.update);
  if (batcher && handheld) thinLandCover(upload);

  await rest();
  for (const part of [foliageResult.group, propsResult.group, doorMats.group, life.group]) takeShrubs(part);
  for (const [kind, plants] of Object.entries(marshallLandscape.bedPlants)) authoredPlants[kind as AuthoredKind].push(...plants);
  for (const [kind, plants] of Object.entries(plantSunGodBeds(colliders))) authoredPlants[kind as AuthoredKind].push(...plants);
  for (const [kind, plants] of Object.entries(plantScooterLanes(colliders))) authoredPlants[kind as AuthoredKind].push(...plants);
  for (const [kind, plants] of Object.entries(plantMarshallField())) authoredPlants[kind as AuthoredKind].push(...plants);
  // Traced plazas, lawns and beds bring their own planting, so the surveyed beds stop at their edge.
  foliageResult.plantUnderstory(propsResult.colliders, authoredPlants, [pathCover, tracedCover]);
  await rest();
  if (batcher) {
    const parts = [propsResult.group, doorMats.group, life.group];
    batcher.watch(parts, animatedMeshes.slice(animated));
    for (const part of parts) await batcher.add(part, emissiveWindowMaterials);
    await batcher.finish();
  }
  // Grass blades and litter read the finished ground around the camera.
  group.add(createGroundCarpet(group, terrainGroup));

  // Provenance fallbacks (src/world/provenance.ts): finer tags set inside the builders win.
  tagSource(pathsResult.group, 'module:paths');
  tagSource(warrenCourtyard.group, 'module:warrenCourtyard');
  tagColliders(warrenCourtyard.colliders, 'module:warrenCourtyard');
  tagSource(seventhSite.group, 'module:seventhLandscape');
  tagColliders(seventhSite.colliders, 'module:seventhLandscape');
  tagSource(buildingsResult.group, 'module:buildings');
  tagSource(foliageResult.group, 'foliage');
  for (const box of foliageResult.colliders) box.source ??= `foliage:${box.tag ?? 'tree'}`;
  tagSource(propsResult.group, 'module:props');
  for (const box of propsResult.colliders) box.source ??= `props:${box.tag ?? box.id.replace(/_\d+$/, '')}`;
  tagSource(marshallLandscape.group, 'module:marshallLandscape');
  tagColliders(marshallLandscape.colliders, 'module:marshallLandscape');
  tagSource(tritonLandscape.group, 'module:tritonCenterLandscape');
  tagColliders(tritonLandscape.colliders, 'module:tritonCenterLandscape');
  tagColliders(colliders, 'unknown');

  return finishedWorld({ group, colliders, portals: buildingsResult.portals, doorMats, emissiveWindowMaterials, animatedMeshes }, textures);
}

/** Kept apart from the build: a function made in there would hold on to everything the build used, for as long as the game runs. */
function finishedWorld(world: Omit<BuiltUcsdWorld, 'dispose'>, textures: UcsdTextureSet): BuiltUcsdWorld {
  const sharedTextures = new Set<THREE.Texture>(Object.values(textures));

  const disposeMaterial = (mat: THREE.Material, disposedMats: Set<THREE.Material>): void => {
    if (disposedMats.has(mat)) return;
    disposedMats.add(mat);

    if (mat instanceof THREE.MeshStandardMaterial) {
      if (mat.map && !sharedTextures.has(mat.map)) mat.map.dispose();
      if (mat.emissiveMap && !sharedTextures.has(mat.emissiveMap)) mat.emissiveMap.dispose();
      if (mat.bumpMap && !sharedTextures.has(mat.bumpMap)) mat.bumpMap.dispose();
      if (mat.roughnessMap && !sharedTextures.has(mat.roughnessMap)) mat.roughnessMap.dispose();
      if (mat.alphaMap && !sharedTextures.has(mat.alphaMap)) mat.alphaMap.dispose();
      if (mat.normalMap && !sharedTextures.has(mat.normalMap)) mat.normalMap.dispose();
      if (mat.metalnessMap && !sharedTextures.has(mat.metalnessMap)) mat.metalnessMap.dispose();
      if (mat.aoMap && !sharedTextures.has(mat.aoMap)) mat.aoMap.dispose();
    } else if (mat instanceof THREE.SpriteMaterial) {
      if (mat.map && !sharedTextures.has(mat.map)) mat.map.dispose();
    }
    mat.dispose();
  };

  return {
    ...world,
    dispose() {
      const disposedMats = new Set<THREE.Material>();
      world.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          const extraTex = obj.userData?.extraDisposableTextures as THREE.Texture[] | undefined;
          if (Array.isArray(extraTex)) {
            for (const tex of extraTex) tex.dispose();
          }
          if (Array.isArray(obj.material)) {
            for (const m of obj.material) disposeMaterial(m, disposedMats);
          } else {
            disposeMaterial(obj.material, disposedMats);
          }
        } else if (obj instanceof THREE.Sprite) {
          disposeMaterial(obj.material, disposedMats);
        }
      });
    },
  };
}
