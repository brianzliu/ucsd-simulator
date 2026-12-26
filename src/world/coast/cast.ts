import * as THREE from 'three';
import { Person } from '../../game/people/person';
import { peopleAssets } from '../../game/people/assets';
import type { PoseName } from '../../game/people/poses';
import type { Look } from '../../game/people/wardrobe';
import { Bystander } from '../../game/bystanders';
import type { LocalKind } from '../../types/game';
import type { ColliderBox } from '../../types/world';
import { OCEAN_Y, sampleElevation } from '../terrain';
import { type Beat, Feet, type Player, Rally, Routine } from './acts';

/** Someone who stays put. Heights are above the sea; leave `asl` out to stand on the ground. */
export interface Extra {
  x: number; z: number; yaw: number;
  /** What brings them here, which decides what they talk about. */
  who: LocalKind;
  asl?: number;
  /** Walks to this point and back again, at this many metres per second. */
  stroll?: { to: readonly [x: number, z: number]; pace: number };
  pose?: PoseName;
  /** Height of the seat above the feet. 0.05 sits on a towel. */
  seat?: number;
  look?: Look;
  /** Watches the flying. */
  skyward?: boolean;
  /** What they do, over and over. Left out, it follows from who they are and whether they sit. */
  does?: readonly Beat[];
  /** The game they play with everyone else who names it. */
  plays?: { game: string; kind: 'ball' | 'disc' };
}

/** What people do when nothing else is said. Neighbours start at different points and with different lists. */
const IDLE: Record<'towel' | 'chair' | 'cafe' | 'standing', readonly Beat[][]> = {
  towel: [
    [{ do: 'lotion', for: 17 }, { do: 'watch', for: 5 }, { do: 'sip', for: 12 }, { do: 'phone', for: 10 }],
    [{ do: 'read', for: 26 }, { do: 'sip', for: 11 }, { do: 'watch', for: 4 }],
    [{ do: 'sip', for: 12 }, { do: 'photo', for: 7 }, { do: 'phone', for: 9 }, { do: 'lotion', for: 17 }, { do: 'stretch', for: 11 }],
  ],
  chair: [
    [{ do: 'sip', for: 12 }, { do: 'point', for: 3 }, { do: 'talk', for: 6 }, { do: 'watch', for: 4 }],
    [{ do: 'photo', for: 8 }, { do: 'phone', for: 7 }, { do: 'watch', for: 4 }, { do: 'sip', for: 11 }],
  ],
  cafe: [
    [{ do: 'coffee', for: 13 }, { do: 'talk', for: 9 }, { do: 'watch', for: 3 }],
    [{ do: 'talk', for: 8 }, { do: 'coffee', for: 14 }, { do: 'phone', for: 7 }],
  ],
  standing: [
    [{ do: 'photo', for: 8 }, { do: 'watch', for: 4 }, { do: 'point', for: 3 }, { do: 'sip', for: 11 }],
    [{ do: 'talk', for: 7 }, { do: 'sip', for: 12 }, { do: 'watch', for: 3 }, { do: 'photo', for: 7 }],
    [{ do: 'phone', for: 8 }, { do: 'photo', for: 8 }, { do: 'stretch', for: 11 }, { do: 'watch', for: 4 }],
  ],
};
function idle({ seat, who }: Extra, i: number): readonly Beat[] {
  const lists = seat !== undefined && seat < 0.2 ? IDLE.towel : who === 'cafe' ? IDLE.cafe : seat !== undefined ? IDLE.chair : IDLE.standing;
  return lists[i % lists.length];
}

/** People cannot be built before their assets load, as in scripts that only audit the ground. */
export function peopleReady(): boolean {
  try { return peopleAssets().templates.length > 0; } catch { return false; }
}

/** Metres from the camera at which a body drops to its next level of detail. */
const LEVELS = [14, 34, 80];
const HIDDEN = 420;
/** Metres at which a cast starts to get ready, one person a frame. Whoever cuts straight to them finds them all there. */
const PREPARE = 700;

/**
 * Root of everything on the coast that changes with distance. It extends LOD because the renderer calls `update(camera)`
 * on one before it visits the children, so levels of detail always match the view being drawn.
 */
export class Eye extends THREE.LOD {
  readonly at = new THREE.Vector3(1e6, 0, 0);
  /** Called before each drawing with the camera in place. */
  readonly watchers: (() => void)[] = [];

  override update(camera: THREE.Camera): void {
    this.at.setFromMatrixPosition(camera.matrixWorld);
    for (const watch of this.watchers) watch();
  }

  distance(p: { x: number; y: number; z: number }): number {
    return Math.hypot(this.at.x - p.x, this.at.y - p.y, this.at.z - p.z);
  }
}

/** Keeps a posed body out of ray tests: its joints live in a texture, which the ray test cannot read. */
export function unpickable(person: Person): Person {
  person.body.mesh.raycast = () => {};
  return person;
}

export function showAt(person: Person, distance: number): void {
  person.body.setLevel(distance < LEVELS[0] ? 0 : distance < LEVELS[1] ? 1 : distance < LEVELS[2] ? 2 : 3);
  person.body.mesh.castShadow = distance < 90;
}

/**
 * Keeps a set of people busy with their routines and games, at a rate that falls with distance.
 * Nobody has a body until the eye first comes near, because the clothes and swimwear cut to each of them are large.
 */
export class Cast {
  readonly group = new THREE.Group();
  readonly colliders: ColliderBox[] = [];
  private readonly people: { person: Person; who: Bystander; extra: Extra; y: number; due: number; walked: number; routine: Routine | null; game: boolean }[] = [];
  private readonly games: { rally: Rally; players: Player[]; due: number }[] = [];

  private readonly near: string[] = [];

  constructor(private readonly name: string, private readonly extras: readonly Extra[], private readonly eye: Eye, private readonly sky?: THREE.Vector3, private readonly ground: (x: number, z: number) => number = sampleElevation) {
    this.group.name = name;
    extras.forEach((extra, i) => {
      const y = this.floor(extra);
      if (!extra.stroll && !extra.plays && !extra.does?.some((beat) => beat.at)) this.colliders.push({ id: `${name}_${i}`, cx: extra.x, cy: y + 0.85, cz: extra.z, halfW: 0.2, halfH: 0.85, halfD: 0.2, rotY: extra.yaw, walkableTop: false, tag: 'person' });
    });
    if (!peopleReady()) { this.extras = []; return; }
    eye.watchers.push(() => {
      this.gather();
      for (const { person } of this.people) {
        const distance = eye.distance(person.group.position);
        person.group.visible = distance < HIDDEN;
        if (distance < HIDDEN) showAt(person, distance);
      }
      for (const { rally, players } of this.games) rally.thing.visible = eye.distance(players[0].person.group.position) < 220;
    });
  }

  private floor({ asl, x, z }: Extra): number { return asl === undefined ? this.ground(x, z) : asl + OCEAN_Y; }

  /** Brings in the next person when the eye is on its way here, or everyone left when it is already close. */
  private gather(): void {
    const { extras, people, eye } = this;
    if (people.length === extras.length) return;
    let distance = Infinity;
    for (const { x, z } of extras) distance = Math.min(distance, Math.hypot(eye.at.x - x, eye.at.z - z));
    if (distance > PREPARE) return;
    do this.join(extras[people.length], people.length); while (distance < HIDDEN && people.length < extras.length);
    if (people.length === extras.length) this.startGames();
    // The renderer has already placed everything else for this picture.
    this.group.updateMatrixWorld(true);
  }

  private join(extra: Extra, i: number): void {
    const { name, near } = this, person = unpickable(new Person(`${name}_${i}`, { bag: null, not: near.slice(-6), ...extra.look }));
    near.push(person.body.template.id);
    person.pose = extra.pose ?? 'stand';
    if (extra.seat !== undefined) person.sit(extra.seat);
    if (extra.skyward && this.sky) person.gaze = this.sky;
    this.group.add(person.group);
    const towel = extra.seat !== undefined && extra.seat < 0.2;
    const routine = extra.stroll || extra.plays ? null : new Routine(person, extra.does ?? idle(extra, i), extra.x, extra.z, extra.yaw, towel, extra.does ? 0 : i);
    const entry = { person, who: new Bystander(person.group.name = `${name}_${i}`, extra.who, person, person.pose, extra.seat), extra, y: this.floor(extra), due: i * 0.05, walked: extra.x * 7, routine, game: extra.plays !== undefined };
    this.people.push(entry);
    if (!entry.game) for (let k = 0; k < 8; k++) this.pose(entry, 0.12);
  }

  private startGames(): void {
    const names = new Set(this.extras.flatMap(({ plays }) => plays?.game ?? []));
    for (const name of names) {
      const members = this.people.filter(({ extra }) => extra.plays?.game === name);
      const players = members.map(({ person, who, y, extra: { x, z, yaw } }) => ({ person, who, x, z, y, feet: new Feet(x, z, yaw) }));
      const rally = new Rally(members[0].extra.plays!.kind, players, this.ground);
      this.group.add(rally.thing);
      for (let k = 0; k < 12; k++) rally.update(0.12);
      this.games.push({ rally, players, due: 0 });
    }
  }

  private pose(entry: Cast['people'][number], dt: number): void {
    const { person, who, y, routine, extra: { x, z, stroll } } = entry;
    if (routine) {
      const { feet } = routine, roams = entry.extra.does?.some((beat) => beat.at) ?? false, floor = roams ? this.ground(feet.x, feet.z) : y;
      const facing = who.face(dt, feet.x, floor, feet.z, feet.yaw);
      routine.play(dt, who);
      person.update(dt, feet.x, floor, feet.z, facing, roams ? this.ground : () => y);
      routine.carry();
      return;
    }
    if (!stroll) return;
    // Stopping for a talk stops their clock, so they carry on from the same step.
    entry.walked += dt * who.pace;
    // There and back, turning on the spot over the last second of each leg.
    const [tx, tz] = stroll.to, length = Math.hypot(tx - x, tz - z), leg = length / stroll.pace + 2, phase = entry.walked % (leg * 2), back = phase > leg;
    const along = Math.min(1, (phase % leg) * stroll.pace / length), t = back ? 1 - along : along, turn = Math.min(1, Math.max(0, (phase % leg) - length / stroll.pace) / 1.6);
    const px = x + (tx - x) * t, pz = z + (tz - z) * t, py = sampleElevation(px, pz);
    person.update(dt, px, py, pz, who.face(dt, px, py, pz, Math.atan2(tx - x, tz - z) + (back ? Math.PI : 0) + turn * Math.PI), sampleElevation);
  }

  update(dt: number): void {
    this.gather();
    for (const game of this.games) {
      const distance = this.eye.distance(game.players[0].person.group.position);
      game.due += dt;
      if (distance > HIDDEN || game.due < (distance < 70 ? 0 : 0.08)) continue;
      game.rally.update(Math.min(game.due, 0.2));
      game.due = 0;
    }
    for (const entry of this.people) {
      if (entry.game) continue;
      const distance = this.eye.distance(entry.person.group.position);
      entry.due += dt;
      if (distance > (entry.extra.stroll || entry.extra.does ? HIDDEN : 200) || entry.due < (distance < 45 ? 0 : 0.12)) continue;
      this.pose(entry, Math.min(entry.due, 0.2));
      entry.due = 0;
    }
  }
}
