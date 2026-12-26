/**
 * People that belong to a place rather than to the crowd on the paths, such as pilots and bathers. Whoever draws them
 * registers them here. `CampusTrafficManager` then offers them for talking with the passers-by.
 */
import * as THREE from 'three';
import type { LocalKind, PedestrianState } from '../types/game';
import { createPedestrianIdentity } from './characterAppearance';
import type { Person } from './people/person';
import type { PoseName } from './people/poses';
import { clamp, damp, wrapAngle } from './people/quat';

/** Neck and waist turn this far. Beyond it the body has to move. Someone in a chair twists round further. */
const NECK = 1.1, TWIST = 1.7;
const DAP_SECONDS = 0.72;

/** Where the player is, for those who look up. */
export const visitor = { x: 1e6, y: 0, z: 1e6 };
const everyone = new Map<string, Bystander>();

export class Bystander {
  readonly state: PedestrianState;
  talking = false;
  mouth = 0;
  /** Share of the walking pace, 0 while stopped for a talk. */
  pace = 1;
  /** False while nobody draws this person, so they cannot be spoken to. */
  present = true;
  private wanted = 0;
  private dapFor = 0;
  /** Turn away from what they were facing, in radians. */
  private turn = 0;
  private readonly gaze = new THREE.Vector3();
  /** What they were watching before. */
  private idle: THREE.Vector3 | null = null;

  /** `rest` is the pose they go back to. A sitter gives the height of the seat. */
  constructor(id: string, kind: LocalKind, private readonly person: Person, private rest: PoseName, private readonly seat?: number) {
    const { family, masculine } = person.body.template, others = [...everyone.values()].filter((b) => b.state.id !== id).map((b) => b.state.local!);
    // Nobody shares a full name, and neighbours do not share a first one.
    const near = others.slice(-8).map(({ name }) => name.split(' ')[0]);
    let name = '';
    for (let salt = 0; salt < 60; salt++) {
      const { first, last } = createPedestrianIdentity(`${id}:${salt}`, 'local', { family, masculine });
      name = `${first} ${last}`;
      if (!others.some((o) => o.name === name) && (salt > 30 || !near.includes(first))) break;
    }
    this.state = {
      id, role: 'local', position: { x: 0, y: 0, z: 0 }, yaw: 0, speedMps: 0, waypointIndex: 0, shirtColor: 0, backpackColor: 0,
      local: { kind, name, serial: others.filter((o) => o.kind === kind).length, older: person.body.template.old > 0.2 },
      eyes: seat === undefined ? undefined : seat + 0.72,
    };
    everyone.set(id, this);
  }

  /** Call before posing the person at this place and heading. Returns the heading to use instead. */
  face(dt: number, x: number, y: number, z: number, yaw: number): number {
    const { person, state } = this;
    Object.assign(state.position, { x, y, z });
    this.dapFor = Math.max(0, this.dapFor - dt);
    const busy = this.talking || this.dapFor > 0, toPlayer = Math.atan2(visitor.x - x, visitor.z - z);
    // Someone on a chair only turns the head. On a towel they can swing round when the player stands behind them.
    const away = wrapAngle(toPlayer - yaw), swing = this.seat === undefined ? away : this.seat < 0.2 ? away - clamp(away, -NECK * 0.8, NECK * 0.8) : 0;
    const left = wrapAngle((busy ? swing : 0) - this.turn);
    this.turn = wrapAngle(this.turn + clamp(left * (1 - Math.exp(-6 * dt)), -3.6 * dt, 3.6 * dt));
    this.pace = damp(this.pace, busy || Math.abs(this.turn) > 0.35 ? 0 : 1, busy ? 6 : 2.5, dt);
    if (busy && this.pace < 0.02) this.pace = 0;
    state.yaw = wrapAngle(yaw + this.turn);
    this.mouth = damp(this.mouth, this.talking ? this.wanted : 0, 26, dt);
    person.mouth = this.talking ? this.mouth : null;
    const chair = this.seat !== undefined && this.seat >= 0.2;
    if (chair && person.mount) person.mount.hips.yaw = damp(person.mount.hips.yaw, busy ? clamp(away * 0.4, -0.55, 0.55) : 0, 5, dt);
    if (busy) {
      if (person.gaze !== this.gaze) this.idle = person.gaze;
      const look = state.yaw + clamp(wrapAngle(toPlayer - state.yaw), chair ? -TWIST : -NECK, chair ? TWIST : NECK), reach = Math.max(0.6, Math.hypot(visitor.x - x, visitor.z - z));
      person.gaze = this.gaze.set(x + Math.sin(look) * reach, visitor.y + 1.62 + (this.seat === undefined ? 0 : person.height * 0.93 - state.eyes!), z + Math.cos(look) * reach);
    } else if (person.gaze === this.gaze) person.gaze = this.idle;
    if (this.seat !== undefined) person.pose = busy && this.rest === 'sitPhone' ? 'sit' : this.rest;
    else if (this.rest !== 'carry') person.pose = this.dapFor > 0 ? 'dap' : !this.talking ? this.rest : this.mouth > 0.04 ? 'talk' : 'stand';
    return state.yaw;
  }

  /** Goes back to another pose from now on. */
  resting(pose: PoseName): void { this.rest = pose; }
  /** Leaves for good, as when a room is torn down. */
  leave(): void { everyone.delete(this.state.id); }

  speak(open: number): void { this.wanted = clamp(open, 0, 1); }
  dap(): void { this.dapFor = DAP_SECONDS; }
}

export const bystanders = {
  find: (id: string | null): Bystander | undefined => (id === null ? undefined : everyone.get(id)),
  states: (): PedestrianState[] => [...everyone.values()].filter((b) => b.present).map((b) => b.state),
  converse(id: string | null): void {
    for (const b of everyone.values()) { b.talking = b.state.id === id; if (!b.talking) b.speak(0); }
  },
};
