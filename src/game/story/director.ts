import * as THREE from 'three';
import type { ColliderBox, DoorPortalWorld, WorldCoord } from '../../types/world';
import { geoToWorld } from '../../world/projection';
import { BUILDINGS } from '../../world/campusData';
import type { FollowCameraController } from '../camera';
import { raycastCameraObstruction } from '../physics';
import type { StudentController } from '../player';
import { createStoryActor, type StoryActor } from '../storyActor';
import type { CampusTrafficManager } from '../traffic';
import { CAST, type CastId } from './cast';
import { StoryEngine, type StoryEvent } from './engine';
import { findPath } from './pathfind';
import { settle, standingHeight } from './placement';
import { PlaceBook } from './places';
import { SCRIPT } from './quests';
import { SAVE_VERSION, writeSave, type PlayerSave, type SaveData } from './save';

/** Characters exist while the player is this close, and leave the scene a little further out. */
const APPEAR = 130;
const VANISH = 170;
/** Someone who has finished their part stays until the player has walked off. */
const LINGER = 45;
const AUTOSAVE_SECONDS = 12;

interface Presence {
  actor: StoryActor;
  home: WorldCoord | null;
  staged: boolean;
}

export interface DirectorOptions {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  colliders: ColliderBox[];
  portals: DoorPortalWorld[];
  player: StudentController;
  cameraController: FollowCameraController;
  traffic: CampusTrafficManager;
}

/** Connects the story engine to the running game: characters, markers, the phone camera, trains and saving. */
export class StoryDirector {
  readonly engine: StoryEngine;
  readonly places: PlaceBook;
  private readonly present = new Map<CastId, Presence>();
  private readonly beacon = createBeacon();
  private readonly station: WorldCoord;
  private readonly lastTrain: WorldCoord = { x: 0, y: 0, z: 0 };
  private trainStopped = false;
  private time = 0;
  private sinceSave = 0;
  private savedFov: number | null = null;
  private checkpoint: SaveData['checkpoint'];

  constructor(private readonly game: DirectorOptions) {
    const { colliders, portals } = game;
    this.places = new PlaceBook(portals, (anchor) => settle(colliders, anchor));
    this.engine = new StoryEngine(SCRIPT, {
      place: (id) => this.places.get(id),
      ground: (x, z, near) => standingHeight(colliders, x, z, near),
      route: (points) => points.slice(1).reduce<WorldCoord[]>((line, point) => {
        const from = line[line.length - 1];
        return line.concat((findPath(colliders, from, point) ?? [from, point]).slice(1));
      }, [points[0]]),
    });
    this.station = geoToWorld(BUILDINGS.find(({ id }) => id === 'trolley_station')!.coord, 0);
    this.engine.onEvent((event) => this.react(event));
    game.scene.add(this.beacon.group);
  }

  // ---- Saving ----

  start(save: SaveData | null): void {
    this.checkpoint = save?.checkpoint;
    if (save) this.restorePlayer(save.player);
    this.engine.start(save?.story);
    this.save();
  }

  /** Goes back to just before the last tape, to see how it goes another way. */
  replayChoice(): void {
    if (!this.checkpoint) return;
    this.restorePlayer(this.checkpoint.player);
    this.engine.start(this.checkpoint.story);
    this.save();
  }

  canReplayChoice(): boolean {
    return this.checkpoint !== undefined;
  }

  private restorePlayer(save: PlayerSave): void {
    const { player, cameraController } = this.game;
    const state = player.getState();
    player.teleportTo({ x: save.x, y: save.y, z: save.z });
    player.setYaw(save.yaw);
    player.setLocomotionMode(save.mode, true);
    player.setTimeOfDay(save.hour);
    state.tritonCash = save.cash;
    state.gpa = save.gpa;
    state.distanceTraveledMeters = save.distance;
    state.discoveredLandmarks = [...save.landmarks];
    cameraController.setOrbitView(save.yaw + Math.PI);
    cameraController.snapToTarget(state.position);
  }

  /** Where to put the player after loading while they are inside a building. */
  shelter: WorldCoord | null = null;

  private playerSave(): PlayerSave {
    const state = this.game.player.getState();
    const { x, y, z } = this.engine.savePosition() ?? this.shelter ?? state.position;
    return {
      x, y, z, yaw: state.yaw, mode: state.mode, cash: state.tritonCash, gpa: state.gpa, hour: state.timeOfDayHours,
      distance: state.distanceTraveledMeters, landmarks: [...state.discoveredLandmarks],
    };
  }

  /** Returns false if the browser would not keep the save. */
  save(): boolean {
    if (!this.engine.isEnabled()) return true;
    this.sinceSave = 0;
    return writeSave({
      version: SAVE_VERSION, savedAt: Date.now(), player: this.playerSave(), story: this.engine.save(),
      ...(this.checkpoint && { checkpoint: this.checkpoint }),
    });
  }

  // ---- Events ----

  private react(event: StoryEvent): void {
    const { player } = this.game;
    switch (event.type) {
      case 'clock':
        player.setTimeOfDay(event.hour);
        break;
      case 'quest_completed':
        player.addCash(event.quest.reward.cash ?? 0);
        player.adjustGpa(event.quest.reward.gpa ?? 0);
        break;
      case 'checkpoint':
        this.checkpoint = { player: this.playerSave(), story: this.engine.save() };
        break;
      case 'respawn':
        player.teleportTo(event.at);
        this.game.cameraController.snapToTarget(event.at);
        break;
      case 'await_trolley':
        this.game.traffic.transit.bringTrolley();
        break;
    }
    if (['step', 'quest_completed', 'found', 'clock'].includes(event.type)) this.sinceSave = AUTOSAVE_SECONDS;
  }

  // ---- Frame ----

  /** `live` is false while a panel or menu holds the game still. */
  update(dt: number, live: boolean): void {
    this.time += dt;
    const { player, traffic, colliders, camera } = this.game;
    const state = player.getState();

    const train = traffic.getTrolleyPosition();
    if (train && dt > 0) {
      const moved = Math.hypot(train.x - this.lastTrain.x, train.z - this.lastTrain.z);
      this.trainStopped = moved < 0.01 && Math.hypot(train.x - this.station.x, train.z - this.station.z) < 40;
      Object.assign(this.lastTrain, train);
    }

    if (live) {
      const rule = this.engine.restriction();
      if (rule && !rule.modes.includes(state.mode)) player.setLocomotionMode('foot', true);
      this.engine.update({
        dt, position: state.position, mode: state.mode, grounded: state.grounded, hour: state.timeOfDayHours,
        trolleyStopped: this.trainStopped,
        canSee: (from, to) => raycastCameraObstruction(from, to, colliders, 0) >= 0.98,
        aim: (target) => {
          const point = new THREE.Vector3(target.x, target.y, target.z).project(camera);
          return point.z > 1 ? Infinity : Math.max(Math.abs(point.x), Math.abs(point.y));
        },
      });
      player.setStressStars((this.engine.tracker()?.notice ?? 0) * 5);
      this.sinceSave += dt;
    }
    if (this.sinceSave >= AUTOSAVE_SECONDS) this.save();
    this.updateActors(dt, state.position);
    this.updateBeacon(dt);
  }

  private updateActors(dt: number, playerAt: WorldCoord): void {
    const { scene, colliders } = this.game;
    const stage = this.engine.stage();
    const away = (at: WorldCoord) => Math.hypot(at.x - playerAt.x, at.z - playerAt.z);

    for (const [who, { at, pose, mover }] of stage) {
      let presence = this.present.get(who);
      if (!presence) {
        if (away(at) > APPEAR) continue;
        presence = { actor: createStoryActor(CAST[who].look), home: null, staged: true };
        scene.add(presence.actor.group);
        this.present.set(who, presence);
      }
      const { actor } = presence;
      presence.staged = true;
      if (mover) {
        const { position, yaw, moving, speed } = mover;
        const drift = Math.hypot(actor.group.position.x - position.x, actor.group.position.z - position.z);
        // The engine owns the position. The character walks after a point just ahead of it.
        if (presence.home !== position || drift > 2.5) actor.placeAt(position, yaw);
        else if (moving) actor.walkTo({ x: position.x + Math.sin(yaw) * 0.4, y: position.y, z: position.z + Math.cos(yaw) * 0.4 }, speed * (drift > 0.6 ? 1.2 : 1));
        else if (actor.isWalking()) actor.placeAt(position, yaw);
        actor.lookAt(null);
        presence.home = position;
      } else {
        if (presence.home !== at) {
          actor.placeAt(at, Math.atan2(playerAt.x - at.x, playerAt.z - at.z));
          presence.home = at;
        }
        actor.setPose(pose ?? 'idle');
        actor.lookAt(away(at) < 12 ? playerAt : null);
      }
    }

    for (const [who, presence] of this.present) {
      if (!stage.has(who)) presence.staged = false;
      const { x, y, z } = presence.actor.group.position;
      if (away({ x, y, z }) > (presence.staged ? VANISH : LINGER)) {
        presence.actor.dispose();
        this.present.delete(who);
        continue;
      }
      presence.actor.update(dt, (gx, gz) => standingHeight(colliders, gx, gz, y));
    }
  }

  private updateBeacon(dt: number): void {
    const { group, ring, gem, beam } = this.beacon;
    const marker = this.engine.markers().find(({ kind }) => kind === 'main' || kind === 'side');
    const step = this.engine.currentStep();
    // People get the gem alone, until the player is beside them.
    const person = step?.do === 'talk' || step?.do === 'follow';
    const { x, z } = this.game.player.getState().position;
    // A search leaves the looking to the player.
    group.visible = Boolean(marker) && !marker!.radius && !['photo', 'scene', 'ending'].includes(step?.do ?? '')
      && !(person && Math.hypot(marker!.at.x - x, marker!.at.z - z) < 4);
    if (!marker || !group.visible) return;
    ring.visible = beam.visible = !person;
    gem.scale.setScalar(person ? 0.6 : 1);
    group.position.set(marker.at.x, marker.at.y, marker.at.z);
    const pulse = 1 + Math.sin(this.time * 4.2) * 0.1;
    ring.scale.set(pulse, 1, pulse);
    gem.rotation.y += dt * 2;
    gem.position.y = 2.6 + Math.sin(this.time * 2.6) * 0.18;
  }

  /** Looks through the phone from the player's eyes. Call after the follow camera has moved. */
  applyPhoneCamera(): void {
    const { camera, cameraController, player } = this.game;
    const up = this.engine.isCameraUp();
    if (up !== (this.savedFov !== null)) {
      const fov = this.savedFov ?? 48;
      this.savedFov = up ? camera.fov : null;
      camera.fov = fov;
      camera.updateProjectionMatrix();
      player.getMesh().visible = !up;
    }
    if (!up) return;
    const { x, y, z } = player.getState().position;
    const yaw = cameraController.getYaw();
    // The follow camera sits high and looks down, so its resting pitch counts as level here.
    const pitch = 0.3 - cameraController.getPitch();
    camera.position.set(x, y + 1.6, z);
    camera.lookAt(x - Math.sin(yaw) * Math.cos(pitch), y + 1.6 + Math.sin(pitch), z - Math.cos(yaw) * Math.cos(pitch));
    camera.updateMatrixWorld();
  }

  /** Where the person being spoken to is standing. */
  actorPosition(who: CastId): WorldCoord | null {
    const actor = this.present.get(who)?.actor;
    return actor ? { x: actor.group.position.x, y: actor.group.position.y, z: actor.group.position.z } : null;
  }

  setSpeech(who: CastId, open: number): void {
    this.present.get(who)?.actor.setSpeech(open);
  }

  dispose(): void {
    for (const { actor } of this.present.values()) actor.dispose();
    this.present.clear();
    this.beacon.dispose();
  }
}

function createBeacon() {
  const group = new THREE.Group();
  group.name = 'story_beacon';
  const gold = new THREE.MeshBasicMaterial({ color: 0xc9186a, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.25, 40).rotateX(-Math.PI / 2), gold);
  ring.position.y = 0.12;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), gold);
  // A thin line above the gem can be seen over hedges and people without covering the view.
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 12, 6, 1, true).translate(0, 9.4, 0),
    new THREE.MeshBasicMaterial({ color: 0xc9186a, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  group.add(ring, gem, beam);
  group.visible = false;
  return {
    group, ring, gem, beam,
    dispose() {
      group.removeFromParent();
      for (const mesh of [ring, gem, beam]) mesh.geometry.dispose();
      gold.dispose();
      (beam.material as THREE.Material).dispose();
    },
  };
}
