import { releaseCanvases } from './engine/canvasRelease';
import { graphics, handheld } from './engine/device';
import * as THREE from 'three';
import { onDownload } from './engine/download';
import { groundDetailUniforms, loadGroundDetail } from './engine/groundDetail';
import { LightingRig, computeTimeOfDayLighting } from './engine/lighting';
import { HazeCulling } from './engine/hazeCulling';
import { updateAir } from './engine/lightVolume';
import { drawn, loadQuality, QUALITY_LEVELS, saveQuality, setQuality, type QualityLevel } from './engine/quality';
import { drawsPacked, loadPhoneTextures } from './engine/phoneTextures';
import { CampusRenderer } from './engine/renderer';
import { createSkyDome } from './engine/skyShader';
import { createTextureSet, disposeTextureSet } from './engine/textures';
import { CampusAudio } from './game/audio';
import { FollowCameraController, type CameraPreset } from './game/camera';
import { LandmarkDiscovery } from './game/landmarkDiscovery';
import { generateNpcPersona } from './game/npcChat';
import { peopleAssets, preloadPeople } from './game/people/assets';
import { StudentController } from './game/player';
import { StoryDirector } from './game/story/director';
import { clockText } from './game/story/engine';
import { SCRIPT } from './game/story/quests';
import { loadSave } from './game/story/save';
import { CampusTrafficManager } from './game/traffic';
import { cabinLight } from './game/transit/coachwork';
import { TransitRider } from './game/transit/rider';
import type { LocomotionMode, ObjectiveView } from './types/game';
import type { WorldCoord } from './types/world';
import { CampusHud } from './ui/hud';
import { loading, rest } from './ui/loading/loadingScreen';
import { createStartScreen } from './ui/startScreen';
import { StartCamera } from './ui/startCamera';
import { isTouch } from './ui/touch';
import { TouchControls } from './ui/touchControls';
import { StoryUi } from './ui/story/storyUi';
import { hasOwnName } from './world/buildingNames';
import { ROOMS } from './interiors/catalog';
import { InteriorStage } from './interiors/interiorStage';
import { SITES } from './interiors/sites';
import { LIFT } from './interiors/site';
import { LiveOutside } from './interiors/liveOutside';
import { WindowViews } from './interiors/windowViews';
import { ArenaSound } from './game/arenaSound';
import { enterBuildingPortal, registerInteriorCell, type InteriorCellHandle } from './world/interiorBridge';
import { BUILDINGS, DISTRICTS } from './world/campusData';
import { PRICE_WEST_REVIEW_VIEWS } from './world/priceCenterWest';
import { geoToWorld } from './world/projection';
import { preloadCampusSurveyData } from './world/surveyDataLoader';
import { sampleElevation } from './world/terrain';
import { loadSurveyMesh, loadSurveyMeshes } from './world/buildingMeshes/runtime';
import { parseSurveyMeshIndex } from './world/buildingMeshes/contract';
import { buildUcsdWorld } from './world/worldBuilder';
import { validateRecipe, type BuildingDraft } from './world/buildingPipeline/recipe';

const START_COORD = { x: 6.5, y: 0, z: 75 };

const CAMERA_PRESET_LABELS: Record<CameraPreset, string> = {
  close: 'Close',
  medium: 'Medium',
  far: 'Wide',
  overhead: 'From above',
};

const buildingCentres = BUILDINGS.map(({ name, coord }) => ({ name, at: geoToWorld(coord, 0) }));

function nearestBuilding({ x, z }: WorldCoord): string {
  const away = ({ at }: (typeof buildingCentres)[number]) => Math.hypot(at.x - x, at.z - z);
  return buildingCentres.reduce((best, item) => (away(item) < away(best) ? item : best)).name;
}

/** Set once there is something to save. */
let saveBeforeLeaving = (): void => {};
let leaving = false;

async function bootstrap(): Promise<void> {
  const appEl = document.getElementById('app');
  if (!appEl) {
    throw new Error('Root #app container not found in index.html');
  }

  // 1. Core Scene, Camera & Renderer
  const scene = new THREE.Scene();
  // The scene never moves. Left on, this would place all 12,000 objects again in every frame.
  scene.matrixAutoUpdate = false;
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const camera = new THREE.PerspectiveCamera(60, aspect, 0.25, 3600);

  const renderer = new CampusRenderer(appEl, scene, camera);
  const { webglRenderer } = renderer;
  // The campus geometry lives only on the graphics card, so it cannot be drawn again after the browser takes the card away.
  webglRenderer.domElement.addEventListener('webglcontextlost', () => {
    if (leaving) return;
    saveBeforeLeaving();
    loading.fail({ kind: 'graphics' });
  });
  // Gives the graphics memory back at once. Safari keeps it for a while otherwise, and then holds two campuses after a reload.
  window.addEventListener('pagehide', () => {
    leaving = true;
    saveBeforeLeaving();
    webglRenderer.forceContextLoss();
  });
  // The page came back from the browser's history without its graphics.
  window.addEventListener('pageshow', (event) => { if (event.persisted) window.location.reload(); });

  // 2. Procedural Textures & 1:1 UCSD Campus World
  const params = new URLSearchParams(window.location.search);
  const worldInspect = import.meta.env.DEV && params.get('worldInspect') === '1';
  const draftToken = params.get('buildingDraft');
  const interactive = !worldInspect && !draftToken &&
    !['buildingReview', 'areaReview', 'reviewCamera'].some((key) => params.has(key));
  let draft: BuildingDraft | undefined;
  if (draftToken) {
    const response = await fetch(`/__building-draft?token=${encodeURIComponent(draftToken)}`);
    if (!response.ok) throw new Error('Building review draft is unavailable.');
    draft = await response.json() as BuildingDraft;
    if (draft.recipe) validateRecipe(draft.recipe, draft.site);
  }
  graphics.packed = handheld && drawsPacked(renderer.webglRenderer);
  onDownload(loading.downloaded);
  const [textures, , surveyMeshes] = await Promise.all([
    Promise.resolve(createTextureSet()), preloadCampusSurveyData(),
    draft?.surveyMesh ? (async () => {
      const [asset] = parseSurveyMeshIndex({ version: 1, buildings: [draft.surveyMesh] });
      const mesh = await loadSurveyMesh(asset, draft.site, `/__building-draft.glb?token=${encodeURIComponent(draftToken!)}`);
      return new Map([[asset.id, mesh]]);
    })() : params.get('buildingEngine') === 'legacy' || draft?.buildingEngine === 'legacy'
      ? undefined : loadSurveyMeshes(BUILDINGS),
    preloadPeople(),
    graphics.packed ? loadPhoneTextures(renderer.webglRenderer) : undefined,
  ]);
  // The close-up ground scans may arrive after the ground is drawn, so a slow connection does not wait for them.
  await Promise.race([loadGroundDetail(), new Promise((resolve) => window.setTimeout(resolve, 4000))]);
  // Uploaded first, so that their pixels do not take up memory while the campus is built.
  renderer.webglRenderer.initTexture(peopleAssets().layers);
  renderer.webglRenderer.initTexture(groundDetailUniforms.uGroundDetail.value);
  const reviewTexturesReady = (draft || worldInspect || params.has('buildingReview') || params.has('areaReview') || params.has('reviewCamera'))
    ? new Promise<void>((resolve) => {
      const manager = THREE.DefaultLoadingManager;
      const previousOnLoad = manager.onLoad;
      manager.onLoad = () => {
        manager.onLoad = previousOnLoad;
        previousOnLoad?.();
        resolve();
      };
    }) : undefined;
  // Patterns and signs go to the graphics card as they are finished, not all at the end next to everything else.
  const release = (built: THREE.Object3D) => { if (graphics.packed) releaseCanvases(renderer.webglRenderer, built, [], Object.values(textures)); };
  const pause = (built: THREE.Object3D) => { release(built); return rest(); };
  release(scene);
  const world = await buildUcsdWorld(textures, draft, surveyMeshes, interactive && params.get('batched') !== '0',
    (stage) => interactive ? loading.stage(stage) : undefined, renderer.upload, interactive || graphics.packed ? pause : undefined);
  scene.add(world.group);

  // 3. Sky Dome & Dynamic Southern California Lighting Rig
  const skyDome = createSkyDome();
  scene.add(skyDome.mesh);
  const lightingRig = new LightingRig(scene);

  if (import.meta.env.DEV && worldInspect) {
    await reviewTexturesReady;
    const { installWorldInspector } = await import('./dev/worldInspect');
    const disposeInspector = installWorldInspector({
      world, scene, camera, renderer, lightingRig,
      updateSky: (position, hour) => skyDome.update(computeTimeOfDayLighting(hour), position),
    });
    window.addEventListener('beforeunload', () => {
      disposeInspector();
      lightingRig.dispose(scene);
      skyDome.dispose();
      world.dispose();
      disposeTextureSet(textures);
      renderer.dispose();
    }, { once: true });
    return;
  }

  const reviewId = params.get('buildingReview');
  const areaReviewId = params.get('areaReview');
  const viewMode = params.get('view') || 'oblique';
  let reviewView = draft?.view ?? PRICE_WEST_REVIEW_VIEWS.find(({ id }) => reviewId === `price-west-${id}`);

  if (!reviewView && areaReviewId) {
    const dist = DISTRICTS.find((d) => d.id === areaReviewId);
    if (dist) {
      const center = geoToWorld(dist.center, 0);
      const groundY = sampleElevation(center.x, center.z);
      const r = dist.radiusMeters;
      if (viewMode === 'aerial') {
        reviewView = {
          id: `area_${dist.id}_aerial`,
          position: [center.x, groundY + Math.max(260, r * 3.018), center.z + 0.01],
          target: [center.x, groundY, center.z],
          fov: 45,
        };
      } else {
        reviewView = {
          id: `area_${dist.id}_oblique`,
          position: [center.x + r * 0.72, groundY + Math.max(95, r * 0.65), center.z + r * 0.95],
          target: [center.x, groundY + 8, center.z],
          fov: 52,
        };
      }
    }
  } else if (!reviewView && reviewId) {
    const bld = BUILDINGS.find((b) => b.id === reviewId);
    if (bld) {
      const center = geoToWorld(bld.coord, 0);
      const groundY = sampleElevation(center.x, center.z);
      const span = Math.max(bld.width, bld.depth, 18);
      if (viewMode === 'aerial') {
        reviewView = {
          id: `${bld.id}_aerial`,
          position: [center.x, groundY + Math.max(85, span * 2.2), center.z + 0.01],
          target: [center.x, groundY + bld.height * 0.4, center.z],
          fov: 45,
        };
      } else if (viewMode === 'street') {
        reviewView = {
          id: `${bld.id}_street`,
          position: [center.x + span * 0.55, groundY + 3.2, center.z + span * 0.85],
          target: [center.x, groundY + Math.min(12, bld.height * 0.45), center.z],
          fov: 56,
        };
      } else {
        reviewView = {
          id: `${bld.id}_oblique`,
          position: [center.x + span * 0.9, groundY + Math.max(22, bld.height * 1.15 + span * 0.45), center.z + span * 1.05],
          target: [center.x, groundY + bld.height * 0.4, center.z],
          fov: 52,
        };
      }
    }
  }

  const cameraParam = params.get('reviewCamera');
  if (!reviewView && cameraParam) {
    const values = cameraParam.split(',').map(Number);
    const fov = Number(params.get('fov') ?? 53);
    if (values.length === 6 && values.every(Number.isFinite) && Number.isFinite(fov)) {
      reviewView = {
        id: 'custom_camera',
        position: values.slice(0, 3) as [number, number, number],
        target: values.slice(3) as [number, number, number],
        fov,
      };
    }
  }

  if (reviewView) {
    const district = DISTRICTS.find(({ id }) => id === areaReviewId);
    const aerialSpan = draft?.view.aerialSpan ?? (viewMode === 'aerial' && district ? district.radiusMeters * 2.5 : 0);
    const aerialCamera = aerialSpan ? new THREE.OrthographicCamera(
      -aerialSpan / 2, aerialSpan / 2, aerialSpan / 2, -aerialSpan / 2, 0.25, 3600,
    ) : undefined;
    const reviewCamera = aerialCamera ?? camera;
    if (aerialCamera) {
      aerialCamera.up.set(0, 0, -1);
      renderer.setCamera(aerialCamera);
    }
    // Wait for the terrain masks and imported exterior materials before capture.
    await reviewTexturesReady;
    reviewCamera.position.fromArray(reviewView.position);
    const viewTarget = new THREE.Vector3().fromArray(reviewView.target);
    if (aerialCamera) {
      aerialCamera.position.x = viewTarget.x;
      aerialCamera.position.z = viewTarget.z;
    }
    reviewCamera.lookAt(viewTarget);
    camera.fov = reviewView.fov;
    // A fixed sun position and camera make successive captures comparable.
    const lighting = computeTimeOfDayLighting(12.5);
    const settings = renderer.getSettings();
    for (const material of world.emissiveWindowMaterials) {
      material.emissiveIntensity = lighting.windowEmissiveIntensity;
    }
    lightingRig.update(lighting, viewTarget, settings.shadowsEnabled, (aerialCamera || viewMode === 'aerial') ? 6000 : settings.drawDistanceMeters);
    if (aerialCamera || viewMode === 'aerial') {
      scene.fog = null;
    }
    skyDome.update(lighting, reviewCamera.position);
    renderer.captureJacobsReflection(scene);
    renderer.setTimeOfDayLighting(lighting);
    const drawReview = () => {
      const width = window.innerWidth;
      const height = Math.max(1, window.innerHeight);
      camera.aspect = width / height;
      if (aerialCamera) {
        aerialCamera.left = -aerialSpan * camera.aspect / 2;
        aerialCamera.right = aerialSpan * camera.aspect / 2;
      }
      reviewCamera.updateProjectionMatrix();
      renderer.setSize(width, height);
      if (draft?.neutralReview) renderer.renderNeutral(scene, reviewCamera);
      else renderer.render(1 / 60);
      appEl.dataset.buildingReview = reviewView.id;
      if (areaReviewId) appEl.dataset.areaReview = areaReviewId;
    };
    drawReview();
    window.addEventListener('resize', drawReview);
    window.addEventListener('beforeunload', () => {
      window.removeEventListener('resize', drawReview);
      lightingRig.dispose(scene);
      skyDome.dispose();
      world.dispose();
      disposeTextureSet(textures);
      renderer.dispose();
    }, { once: true });
    return;
  }

  // 4. Student Controller (Library Walk looking North toward Geisel Library)
  const player = new StudentController(START_COORD);
  player.teleportTo(START_COORD, true, world.colliders);
  player.setInputPaused(true);
  scene.add(player.getMesh());

  // 5. Third-Person Follow Camera (yaw=0 positions camera South of player looking North at Geisel)
  let hud: CampusHud;
  const cameraController = new FollowCameraController(
    camera,
    renderer.domElement,
    0,
    (preset) => {
      hud.showToast('Camera', CAMERA_PRESET_LABELS[preset]);
    }
  );
  cameraController.snapToTarget(player.getState().position);
  cameraController.setInputPaused(true);

  // 6. Traffic, Pedestrians, Blue Line Trolley, Story & Procedural Audio
  const traffic = new CampusTrafficManager(world.colliders);
  scene.add(traffic.getGroup());

  const director = new StoryDirector({
    scene, camera, colliders: world.colliders, portals: world.portals, player, cameraController, traffic,
  });
  const landmarks = new LandmarkDiscovery();

  const audio = new CampusAudio((muted) => {
    hud.showToast(muted ? 'Sound off' : 'Sound on');
  });

  const windowViews = new WindowViews(SITES, renderer.webglRenderer);
  scene.add(windowViews.group);
  // Rooms that can be walked into take the place of the campus while the player is inside.
  const outdoors = [world.group, traffic.getGroup(), skyDome.mesh, windowViews.group];
  const haze = new HazeCulling(world.group);
  const liveOutside = new LiveOutside(outdoors, haze, lightingRig);
  const stage = new InteriorStage({
    scene, player, camera: cameraController, host: appEl, outdoors,
    onChange: (cell, door) => { director.shelter = door; if (cell) { windowViews.rest(handheld); liveOutside.open(); } else liveOutside.close(); },
    doors: world.portals,
    photograph: (cell) => {
      if (!handheld && drawn.level !== 'light') liveOutside.prepare(cell);
      const body = player.getMesh();
      body.visible = false;
      for (const outlook of cell.outlooks ?? []) {
        skyDome.mesh.position.copy(outlook.at);
        outlook.capture(renderer.webglRenderer, scene);
      }
      body.visible = true;
    },
  });
  for (const site of SITES) registerInteriorCell({
    interiorSceneId: site.id, displayName: site.title, status: 'ready',
    load: async (portal) => {
      const cell = await (await ROOMS[site.id]()).open({ from: portal.spec.id, pause: async () => {}, say: (title, text) => hud.showToast(title, text) });
      release(cell.group);
      return cell;
    },
  });
  const arenaSound = new ArenaSound(() => audio.desk());
  registerInteriorCell({
    interiorSceneId: 'liontree_arena', displayName: 'LionTree Arena', status: 'ready',
    load: async () => {
      const cell = (await import('./interiors/liontree')).openLionTree(arenaSound, (title, text) => hud.showToast(title, text));
      release(cell.group);
      return cell;
    },
  });

  // A quest step can rule out the board, the jetpack or fast travel. Say why instead of ignoring the key.
  const refuseMode = (mode: LocomotionMode): boolean => {
    const rule = director.engine.restriction();
    if (!(stage.inside && mode !== 'foot') && (!rule || rule.modes.includes(mode))) return false;
    player.setLocomotionMode('foot', true);
    hud.showToast('On foot for now', stage.inside ? 'Not in here.' : rule!.reason);
    return true;
  };

  // 7. Wire Player Action Hooks (Portals, Jump/Land, Locomotion Switching)
  player.setHooks({
    onPortalInteract: (portal) => {
      if (stage.interact(portal)) return;
      const rule = director.engine.restriction();
      if (rule && portal.spec.status === 'ready') { hud.showToast('Not right now', rule.reason); return; }
      const transition = enterBuildingPortal(portal);
      if (transition.cell) void stage.enter(portal, transition.cell);
      if (transition.entered) hud.showToast(portal.buildingName);
      else hud.showToast('Locked', `You can’t go inside ${hasOwnName(portal.buildingName) ? portal.buildingName : 'here'} yet.`);
      audio.playDoor(transition.entered);
    },
    onJump: (mode) => {
      audio.playJump(mode);
    },
    onLand: (impactSpeed) => {
      audio.playLand(impactSpeed);
    },
    onModeChange: (mode) => {
      if (refuseMode(mode)) return;
      audio.playModeSwitch();
      const [title, how] = isTouch() ? {
        foot: ['On foot', ''], skateboard: ['Skateboard', ''], scooter: ['Scooter', ''], jetpack: ['Jetpack', 'Hold the up arrow to rise.'],
      }[mode] : {
        foot: ['On foot', 'Hold Shift to sprint.'],
        skateboard: ['Skateboard', 'Hold Shift to push.'],
        scooter: ['Scooter', 'Hold Shift to boost.'],
        jetpack: ['Jetpack', 'Space to rise, Q to sink, Shift to boost.'],
      }[mode];
      hud.showToast(title, how);
    },
  });

  setQuality(loadQuality());
  const chooseQuality = (level: QualityLevel) => {
    setQuality(level);
    saveQuality(level);
    renderer.applyQuality();
  };

  // 8. HUD & Fast-Travel / Graphics / Time Callbacks
  let hudModalOpen = false;
  let storyPaused = false;
  let splashActive = true;
  const syncInput = () => {
    const held = splashActive || hudModalOpen || storyPaused;
    cameraController.setInputPaused(held);
    player.setInputPaused(held);
  };
  const capture = (): string | undefined => {
    try {
      renderer.render(1 / 60);
      return renderer.domElement.toDataURL('image/webp', 0.72);
    } catch {
      return undefined;
    }
  };

  hud = new CampusHud(appEl, {
    onTeleport: (coord, label, snapToWalkable) => {
      const rule = director.engine.restriction();
      if (rule) {
        hud.showToast('No fast travel right now', rule.reason);
        return;
      }
      stage.leave();
      const platform = traffic.transit.platformAt(coord);
      player.teleportTo(platform ?? coord, !platform && snapToWalkable, world.colliders);
      cameraController.snapToTarget(player.getState().position);
      hud.showToast('You’re here', label);
      audio.playArrival();
    },
    onCycleQuality: () => {
      chooseQuality(QUALITY_LEVELS[(QUALITY_LEVELS.indexOf(drawn.level) + 1) % QUALITY_LEVELS.length]);
      hud.showToast('Graphics', drawn.quality.label);
    },
    onAdjustTimeOfDay: (deltaHours) => {
      player.adjustTimeOfDay(deltaHours);
      hud.showToast('Time', clockText(player.getState().timeOfDayHours));
    },
    onToggleMute: () => audio.toggleMute(),
    onSelectLocomotion: (mode) => {
      player.setLocomotionMode(mode);
    },
    onModalStateChange: (isOpen) => {
      hudModalOpen = isOpen;
      syncInput();
    },
    onNpcConversationChange: (pedId) => {
      traffic.setConversingNpc(pedId);
      if (pedId) {
        const ped = traffic.getPedestrianById(pedId);
        if (ped) {
          player.faceToward(ped.position);
          cameraController.startConversationFocus(player.getState().position, ped.position, ped.eyes);
        }
      } else {
        cameraController.endConversationFocus();
      }
    },
    onNpcSpeechUpdate: (pedId, mouthOpen) => {
      traffic.setNpcSpeechOpen(pedId, mouthOpen);
    },
    onDapNpc: (ped) => {
      const persona = generateNpcPersona(ped);
      const dapReactions = [
        'Clean.',
        'Locked in.',
        'Good looks.',
        'Respect.',
      ];
      const reaction = dapReactions[Math.floor(Math.random() * dapReactions.length)];
      player.faceToward(ped.position);
      player.triggerDap();
      traffic.triggerDap(ped.id, player.getState().position);
      window.setTimeout(() => audio.playDapSlap(), 215);
      hud.showToast(persona.name, reaction);
    },
    onCaptureScreenshot: capture,
  });

  const rider = new TransitRider({
    transit: traffic.transit, player, camera, cameraController, colliders: world.colliders,
    prompts: appEl.querySelector<HTMLElement>('.hud-prompts')!,
    refusal: () => director.engine.restriction()?.reason ?? null,
    toast: (title, text) => hud.showToast(title, text),
  });
  traffic.transit.onDoors = (...event) => audio.transitDoors(...event);
  traffic.transit.onRequest = (_, far, inside) => audio.transitRequest(far, inside);
  player.setHooks({ onUnseated: () => rider.abandon() });

  // 9. Story Interface
  const storyUi = new StoryUi(appEl, director, {
    onPauseChange: (paused) => {
      storyPaused = paused;
      syncInput();
      hud.setTalking(paused);
    },
    onCamera: (up) => hud.setVisible(!up),
    isHudBusy: () => hud.isAnyModalOpen(),
    toast: (title, text, tone) => hud.showToast(title, text, tone),
    capture,
    playerState: () => player.getState(),
    turnCamera: (yaw, pitch) => cameraController.setOrbitView(cameraController.getYaw() + yaw, cameraController.getPitch() + pitch),
    sound: (cue) => ({
      act: () => audio.playActCue(),
      checkpoint: () => audio.playCheckpoint(),
      failure: () => audio.playFailure(),
      shutter: () => audio.playShutter(),
      complete: () => audio.playMissionComplete(),
    })[cue](),
    near: (questId) => nearestBuilding(director.places.get(SCRIPT.quests.find(({ id }) => id === questId)!.giver!.at)),
  });
  hud.mountStory(storyUi.tracker, storyUi.journalButton);

  // Frame whoever is speaking, the way passers-by are framed.
  let framed: string | null = null;
  const frameConversation = () => {
    const partner = storyUi.partner();
    const at = partner && director.actorPosition(partner);
    const { position } = player.getState();
    if (!director.engine.dialogue()) {
      if (framed) cameraController.endConversationFocus();
      framed = null;
    } else if (at && partner !== framed && Math.hypot(at.x - position.x, at.z - position.z) < 9) {
      framed = partner;
      player.faceToward(at);
      cameraController.startConversationFocus(position, at);
    }
  };

  const objectiveView = (): ObjectiveView | null => {
    const tracker = director.engine.tracker();
    if (!tracker) return null;
    const markers = director.engine.markers();
    return { title: tracker.objective, near: markers[0] ? nearestBuilding(markers[0].at) : 'campus', markers };
  };

  const touchControls = new TouchControls({
    canvas: renderer.domElement, hud: appEl.querySelector<HTMLElement>('.hud-root')!, player, camera: cameraController,
  });

  // 10. Startup menu
  hud.setVisible(false);

  let dapHintTimer: number | null = null;

  const save = loadSave();
  const savedQuest = SCRIPT.quests.find(({ id }) => id === save?.story.tracked)?.title ?? 'After the story';
  const splash = createStartScreen(save && savedQuest, chooseQuality, (mode) => {
    draw(0);
    startCamera.leave(gameFov);
    splashActive = false;
    hud.setVisible(true);
    cameraController.snapToTarget(player.getState().position);
    if (mode !== 'roam') {
      storyUi.begin();
      director.start(mode === 'continue' ? save : null);
      if (!director.save()) hud.showToast('Progress can’t be saved', 'This browser is blocking storage.', 'warn');
    }
    syncInput();
    if (mode !== 'roam') return;
    hud.showDistrictBanner('Central Campus', 'Geisel Library, Price Center & Library Walk');
    if (dapHintTimer !== null) window.clearTimeout(dapHintTimer);
    dapHintTimer = window.setTimeout(() => {
      dapHintTimer = null;
      hud.showToast('Meet people', isTouch() ? 'Walk up to anyone to talk or dap up.' : 'Walk up to anyone. E to talk, R to dap up.');
    }, 2600);
  });
  splash.element.inert = true;
  appEl.appendChild(splash.element);

  // 11. Resize Handler
  const onResize = () => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);
  // The window may have changed size while the campus was loading.
  onResize();

  // 12. Main Fixed-Clamped Simulation Loop
  renderer.enableAdaptiveQuality();
  if (interactive && handheld) releaseCanvases(renderer.webglRenderer, scene, Object.values(textures));
  if (interactive) await loading.stage('view');
  const gameFov = camera.fov;
  // The game in the arena is one of the views. It is played in silence, and the room goes once the player starts.
  let preview: InteriorCellHandle | null = null;
  const startCamera = new StartCamera(camera, renderer.domElement, loading.arrivedAt, {
    load: async () => { const { openLionTree } = await import('./interiors/liontree'); return () => { if (preview) return; preview = openLionTree(new ArenaSound(() => null), () => {}); release(preview.group); }; },
    show: (on) => stage.preview(on ? preview : null),
    done: () => { stage.preview(null); preview?.dispose(); preview = null; },
  });
  startCamera.place();

  let lastNow = performance.now();
  let elapsedSec = 0;
  let firstFrame = true;
  let rafId = 0;
  const playerPosVec = new THREE.Vector3();

  const isHeld = () => splashActive || hudModalOpen || storyPaused;

  /** Moves the game on by one frame, without drawing it. */
  const simulate = (dt: number) => {
    const held = isHeld();
    const settings = renderer.getSettings();
    elapsedSec += dt;

    // Advance campus clock gently (~1 game minute per 2 real seconds at 1x timeScale)
    if (!held && settings.timeScale > 0) {
      player.adjustTimeOfDay((dt / 120) * settings.timeScale);
    }

    if (!held && !rider.riding) {
      player.update(dt, cameraController.getYaw(), stage.colliders ?? world.colliders, stage.portals ?? world.portals);
      if (!stage.inside) world.doorMats.update(dt, player.getState().position, player.getState().nearbyPortal?.spec.id ?? null);
    } else player.idle(dt);

    const state = player.getState();
    if (!splashActive) {
      frameConversation();
      if (!rider.riding) cameraController.update(dt, state.position, stage.colliders ?? world.colliders);
      director.applyPhoneCamera();
    }
    if (stage.inside && !splashActive) {
      // People pass outside the windows, but nothing out there is heard or met from in here.
      if (liveOutside.showing) traffic.update(dt, { ...state.position, y: state.position.y - LIFT });
      traffic.rest(state.position);
    }
    else traffic.update(dt, splashActive ? startCamera.focus : state.position);
    if (!splashActive) rider.update(dt, held);
    touchControls.update(held, rider.riding || director.engine.isCameraUp());
    if (!splashActive) {
      director.update(dt, !held);
      storyUi.update(dt);
      for (const name of landmarks.update(state)) {
        hud.showToast('New place found', name);
        audio.playLandmarkChime();
      }
    }
    audio.update(dt, state);
    if (!splashActive) audio.hearTransit(traffic.transit, camera);
    audio.setStorySound(held ? null : director.engine.sound());

    // Contextual [E] Talk prompt for the nearest pedestrian
    hud.setNearbyNpc(
      held || rider.riding || storyUi.ownsInteract() ? null : traffic.findNearestPedestrian(state.position)
    );

    hud.setHint(held ? null : stage.hint);
    hud.setIndoors(stage.place, stage.note);
    if (stage.place) state.currentDistrictLabel = stage.place;
    hud.setPointerLocked(cameraController.isPointerLocked());
    if (!splashActive) hud.update(
      dt,
      state,
      cameraController.getYaw(),
      objectiveView(),
      traffic.getVehicles()
    );
  };

  const draw = (dt: number) => {
    const settings = renderer.getSettings();
    const state = player.getState();
    // Update sky, shadows, fog & building window emissive glow from time of day
    if (splashActive) startCamera.place();
    const lighting = stage.light(computeTimeOfDayLighting((splashActive && startCamera.hour) || state.timeOfDayHours));
    cabinLight.value = 0.17 + lighting.windowEmissiveIntensity * 0.38;
    for (let i = 0; i < world.emissiveWindowMaterials.length; i++) {
      world.emissiveWindowMaterials[i].emissiveIntensity = lighting.windowEmissiveIntensity;
    }
    updateAir(elapsedSec, lighting);
    stage.update(dt, elapsedSec);
    for (let i = 0; i < world.animatedMeshes.length && !stage.inside; i++) {
      world.animatedMeshes[i](elapsedSec);
    }

    if (splashActive) playerPosVec.copy(startCamera.focus);
    else playerPosVec.set(state.position.x, state.position.y, state.position.z);
    lightingRig.update(
      lighting,
      playerPosVec,
      settings.shadowsEnabled,
      renderer.viewMeters() * (splashActive ? startCamera.view : 1)
    );
    stage.clearHaze(lightingRig.fog);
    if (splashActive) {
      lightingRig.fog.near *= startCamera.clear;
      lightingRig.fog.far *= startCamera.clear;
    }
    if (!stage.inside) {
      haze.update(camera, lightingRig.fog.far);
      windowViews.update(dt, camera, lighting);
    } else liveOutside.draw(renderer.webglRenderer, camera, skyDome.mesh);
    skyDome.update(lighting, camera.position);
    renderer.setTimeOfDayLighting(lighting);
    renderer.render(dt);
    if (splashActive) startCamera.drawn();
  };

  let frozen = false;
  const tick = (now: number) => {
    rafId = window.requestAnimationFrame(tick);

    const rawDt = (now - lastNow) / 1000;
    if (frozen || (isHeld() && !splashActive && rawDt < 1 / 32)) return;
    lastNow = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    simulate(dt);

    try {
      if (!isHeld()) renderer.updateAdaptiveQuality(rawDt);
      draw(dt);
      if (firstFrame) {
        firstFrame = false;
        splash.element.inert = false;
        loading.close();
        startCamera.begin();
      }
    } catch (error) {
      window.cancelAnimationFrame(rafId);
      showStartupError(error);
    }
  };

  // Keep the six-face reflection capture behind the loading screen.
  const initialState = player.getState();
  const initialLighting = computeTimeOfDayLighting(initialState.timeOfDayHours);
  const initialSettings = renderer.getSettings();
  playerPosVec.set(initialState.position.x, initialState.position.y, initialState.position.z);
  lightingRig.update(initialLighting, playerPosVec, initialSettings.shadowsEnabled, renderer.viewMeters());
  skyDome.update(initialLighting, camera.position);
  renderer.captureJacobsReflection(scene);
  rafId = window.requestAnimationFrame(tick);

  if (import.meta.env.DEV && params.get('storyTest') === '1') {
    const { installStoryTest } = await import('./dev/storyTest');
    installStoryTest({
      world, scene, camera, startCamera, player, cameraController, traffic, director, simulate, draw,
      freeze: (on) => { frozen = on; },
    });
  }

  // Phones and closed tabs may never send beforeunload.
  const saveOnHide = () => {
    if (document.hidden) director.save();
  };
  document.addEventListener('visibilitychange', saveOnHide);

  saveBeforeLeaving = () => {
    director.save();
    window.cancelAnimationFrame(rafId);
  };
}

function showStartupError(error: unknown): void {
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).get('worldInspect') === '1') {
    const app = document.getElementById('app');
    if (app) app.dataset.worldInspectError = error instanceof Error ? error.message : String(error);
  }
  loading.fail({ kind: 'error', error });
  console.error('Campus simulator failed to start or render.', error);
}

void bootstrap().then(() => {
  if (!document.querySelector('.ucsd-start')) loading.remove();
}).catch(showStartupError);
