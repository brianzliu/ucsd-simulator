import * as THREE from 'three';
import type { WorldCoord } from '../types/world';
import { peopleAssets } from './people/assets';
import { Person } from './people/person';
import { damp, wrapAngle } from './people/quat';
import { seededRandom } from './people/wardrobe';

export type StoryActorPose = 'idle' | 'lean' | 'phone' | 'sit' | 'wave' | 'cheer';

/** How a named character looks. Colours are sRGB hex. */
export interface StoryActorLook {
  /** Stable seed for face, hair and build. */
  id: string;
  role: 'student' | 'professor' | 'skater' | 'parking_officer';
  masculine?: boolean;
  top?: number;
  bottom?: number;
  backpack?: number | null;
  /** Seat above the ground in metres for the `sit` pose, 0.45 by default. */
  seatHeight?: number;
}

export interface StoryActor {
  readonly group: THREE.Group;
  setPose(pose: StoryActorPose): void;
  /** Mouth openness from 0 to 1 while speaking. */
  setSpeech(open: number): void;
  /** Turns toward a point, or back to the resting yaw when null. */
  lookAt(target: WorldCoord | null): void;
  placeAt(position: WorldCoord, yaw: number): void;
  /** Walks in a straight line at the given speed, then idles. The caller supplies ground heights. */
  walkTo(target: WorldCoord, speedMps?: number): void;
  isWalking(): boolean;
  update(dt: number, groundAt?: (x: number, z: number) => number): void;
  dispose(): void;
}

const claimed = new Map<string, string>();

/** Gives each named character a face of their own while there are enough to go round. */
function claimTemplate(look: StoryActorLook): string {
  const known = claimed.get(look.id);
  if (known) return known;
  const mature = look.role === 'professor' || look.role === 'parking_officer';
  const random = seededRandom(`${look.id}:story`);
  const masculine = look.masculine ?? random() < 0.5;
  const all = peopleAssets().templates.filter((t) => t.id !== 'player' && t.masculine === masculine);
  const taken = new Set(claimed.values());
  const fits = all.filter((t) => t.old > 0.2 === mature);
  const free = [fits, all].map((pool) => pool.filter((t) => !taken.has(t.id))).find((pool) => pool.length) ?? fits;
  const pick = free[Math.floor(random() * free.length)].id;
  claimed.set(look.id, pick);
  return pick;
}

/** Builds one named story character standing in the world. */
export function createStoryActor(look: StoryActorLook): StoryActor {
  const person = new Person(look.id, {
    template: claimTemplate(look), mature: look.role === 'professor', masculine: look.masculine,
    top: look.top, bottom: look.bottom, bag: look.backpack,
    cap: look.role === 'parking_officer' ? 0x16243d : look.role === 'skater' ? 0x2b2d33 : null,
  });
  const { group } = person;
  group.name = `story_actor_${look.id}`;
  let pose: StoryActorPose = 'idle';
  let restYaw = 0;
  let lookTarget: WorldCoord | null = null;
  let destination: WorldCoord | null = null;
  let pace = 1.4;
  let speed = 0;
  let sinceSpeech = 10;
  let ground: ((x: number, z: number) => number) | undefined;
  const gaze = new THREE.Vector3();
  const groundAt = (x: number, z: number, y: number): number => (ground ? ground(x, z) : y);
  const settle = (): void => {
    const { x, y, z } = group.position;
    person.update(0, x, y, z, group.rotation.y, groundAt);
    person.reset();
    person.update(1 / 60, x, y, z, group.rotation.y, groundAt);
  };
  settle();

  return {
    group,
    setPose(next) {
      pose = next;
      if (next === 'sit') person.sit(look.seatHeight ?? 0.45);
      else person.mount = null;
    },
    setSpeech(open) {
      person.mouth = open;
      if (open > 0.05) sinceSpeech = 0;
    },
    lookAt(target) { lookTarget = target; },
    placeAt(position, yaw) {
      group.position.set(position.x, position.y, position.z);
      group.rotation.y = restYaw = yaw;
      destination = null;
      speed = 0;
      settle();
    },
    walkTo(target, speedMps = 1.4) { destination = target; pace = speedMps; },
    isWalking: () => destination !== null,
    update(dt, heights) {
      const step = Math.min(Math.max(dt, 0), 0.05);
      ground = heights;
      const at = group.position;
      if (lookTarget) person.gaze = gaze.set(lookTarget.x, lookTarget.y + 1.55, lookTarget.z);
      else person.gaze = null;
      let yaw = lookTarget && !person.mount ? Math.atan2(lookTarget.x - at.x, lookTarget.z - at.z) : restYaw;
      if (destination) {
        person.mount = null;
        const dx = destination.x - at.x, dz = destination.z - at.z;
        const left = Math.hypot(dx, dz);
        if (left > 1e-3) yaw = restYaw = Math.atan2(dx, dz);
        // Turn on the spot before setting off, and slow down on arrival.
        const facing = Math.abs(wrapAngle(yaw - group.rotation.y));
        const wanted = facing > 1.2 ? 0 : Math.min(pace * person.gait.ease(pace > 2.4), 0.35 + left * 2.2);
        speed = damp(speed, wanted, 6, step);
        const move = Math.min(left, speed * step);
        if (left > 1e-3) {
          at.x += (dx / left) * move;
          at.z += (dz / left) * move;
        }
        if (heights) at.y = heights(at.x, at.z);
        if (left - move < 0.05) {
          destination = null;
          speed = 0;
          if (pose === 'sit') person.sit(look.seatHeight ?? 0.45);
        }
      }
      const turn = wrapAngle(yaw - group.rotation.y);
      const facingNow = group.rotation.y + Math.max(-4 * step, Math.min(4 * step, turn * (1 - Math.exp(-7 * step))));
      sinceSpeech += step;
      const idle = destination || pose === 'idle' ? (sinceSpeech < 0.8 && !destination ? 'talk' : 'stand') : pose;
      person.pose = destination && pose === 'phone' ? 'phone' : idle;
      person.update(step, at.x, at.y, at.z, facingNow, groundAt);
    },
    dispose() { person.dispose(); },
  };
}
