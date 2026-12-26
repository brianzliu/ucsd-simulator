/** Follows the sole points of every walking foot, as posed after all solving. */
import * as THREE from 'three';
import type { Walker } from '../game/crowd/walker';
import { sampleWalkableElevation, type ColliderSpatialHash } from '../game/physics';
import { bone, SIDES } from '../game/people/body';
import type { Person } from '../game/people/person';
import type { StudentController } from '../game/player';
import type { CampusTrafficManager } from '../game/traffic';

export interface SoleTrack {
  id: string;
  /** Heel and ball of the left foot, then of the right. */
  points: THREE.Vector3[];
  previous: THREE.Vector3[];
  foot: number;
  drift: number;
  held: number;
  read(): void;
  moving(): boolean;
  baseY(): number;
  distanceTo(x: number, z: number): number;
  groundAt(x: number, z: number): number;
}

export function track(id: string, person: Person, moving: () => boolean, grid: ColliderSpatialHash): SoleTrack {
  const { body, group } = person;
  const { sole } = body.frame;
  const q = new THREE.Quaternion(), at = new THREE.Vector3();
  const vectors = (): THREE.Vector3[] => Array.from({ length: 4 }, () => new THREE.Vector3());
  return {
    id, foot: -1, drift: 0, held: 0, moving, points: vectors(), previous: vectors(),
    read() {
      group.updateMatrixWorld(true);
      SIDES.forEach((side, s) => {
        // The ball stays with the toes, which bend while the heel rises.
        for (const [k, name, y, z] of [[0, 'foot', -sole.down, sole.heel], [1, 'toes', -sole.jointUp, Math.max(0, sole.ball - sole.joint)]] as const) {
          const i = bone(name + side);
          this.points[s * 2 + k].set(0, y, z).applyQuaternion(q.fromArray(body.world, i * 4))
            .add(at.fromArray(body.at, i * 3)).applyMatrix4(body.mesh.matrixWorld);
        }
      });
    },
    baseY: () => group.position.y,
    distanceTo: (x, z) => Math.hypot(group.position.x - x, group.position.z - z),
    groundAt: (x, z) => sampleWalkableElevation(x, z, grid, group.position.y + 0.6),
  };
}

const inside = <T>(owner: object, key: string): T => (owner as Record<string, T>)[key];

const walkersOf = (traffic: CampusTrafficManager): Walker[] => inside(inside<object>(traffic, 'crowd'), 'walkers');

export function seated(traffic: CampusTrafficManager): Set<string> {
  return new Set(walkersOf(traffic).filter((w) => w.activity === 'sit').map((w) => w.state.id));
}

export function activityOf(traffic: CampusTrafficManager, id: string): string {
  const w = walkersOf(traffic).find((one) => one.state.id === id)!;
  return w.rider ? 'ride' : w.companion || w.leads ? 'pair' : w.activity;
}

export function crowdTracks(traffic: CampusTrafficManager, grid: ColliderSpatialHash): SoleTrack[] {
  return walkersOf(traffic).filter((w) => !w.rider && w.activity !== 'sit').map((w) => track(w.state.id, w.person, () => w.state.speedMps > 0.3, grid));
}

export function playerTrack(player: StudentController, grid: ColliderSpatialHash): SoleTrack {
  const { velocity } = player.getState();
  return track('player', inside<Person>(player, 'person'), () => Math.hypot(velocity.x, velocity.z) > 0.3, grid);
}
