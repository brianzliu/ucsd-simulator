/**
 * The rest of campus life: people who are wherever the player goes. Walkers keep appearing on the paths out in the
 * distance, and doors, benches and stops have their own regulars. From afar everyone is an instanced figure
 * (people/figures.ts). Whoever comes near is swapped for a full body in the same clothes, and swapped back later.
 */
import * as THREE from 'three';
import { drawn } from '../../engine/quality';
import type { PedestrianState } from '../../types/game';
import type { ColliderBox } from '../../types/world';
import { BUILDINGS, PATHS } from '../../world/campusData';
import survey from '../../world/outdoorSurvey.json';
import { inPlay } from '../../world/campusLife/grounds';
import { onSportsCourt } from '../../world/sportsCourts';
import { geoToWorld } from '../../world/projection';
import { groundAt } from '../../world/landCover';
import { roadNetwork } from '../../world/roadNetwork';
import { sampleWalkingGround } from '../../world/walkingGround';
import { bakeFigure, FigureBatch, figureMaterial, type FigureShape } from '../people/figures';
import { peopleAssets } from '../people/assets';
import { Person } from '../people/person';
import type { PoseName } from '../people/poses';
import { clamp } from '../people/quat';
import { BAGS, bottomColour, seededRandom, TOPS, type Look } from '../people/wardrobe';
import { ColliderSpatialHash, sampleWalkableElevation } from '../physics';
import { type CompiledRoute, sampleRoute } from '../routes';
import { PLACES } from '../story/places';
import { Corridor, wallPush } from './corridor';
import { Walker } from './walker';

type Role = PedestrianState['role'];
/** Someone who stays: at a door, on a bench or waiting for a bus. */
interface Spot { x: number; y: number; z: number; yaw: number; seat?: number; pose: PoseName; mature?: boolean }

interface Agent {
  id: string;
  look: Look & { template: string; top: number; bottom: number; bag: number | null };
  role: Role;
  /** Set for those who walk. */
  way: Corridor | null;
  spot: Spot | null;
  cell: string;
  along: number; direction: 1 | -1; side: number; pace: number;
  x: number; y: number; z: number; yaw: number;
  /** Where the walk cycle stands, in radians. */
  stride: number;
  near: Walker | null;
  distance: number;
}

/** What the crowd lends: its shared bodies and the list it updates. */
export interface Host {
  grid: ColliderSpatialHash;
  adopt(walker: Walker): void;
  release(walker: Walker): void;
  /** Whether the player is talking to this person. */
  busy(id: string): boolean;
}

const CELL = 100;
const PLAIN = ['tee', 'long', 'jacket', 'shirt', 'sweater'];
/** Colours that read as scrubs, worn around the hospitals. */
const SCRUBS = [0x2f6f86, 0x24506e, 0x3b7f78, 0x6c7f93];
const keyOf = (x: number, z: number): string => `${Math.floor(x / CELL)}_${Math.floor(z / CELL)}`;
const WALKS = new Set(['concrete', 'red_paver', 'ridge_paver', 'cobble', 'asphalt_walk', 'snake_slate', 'boardwalk', 'earth', 'gravel']);
/** The great promenades, which are never empty by day. */
const BUSY = /library_walk|ridge_walk|warren_mall|872031852/;
const quests = Object.values(PLACES).filter((at): at is Extract<typeof at, { x: number }> => typeof at === 'object' && 'x' in at) as { x: number; z: number }[];

export class Populace {
  readonly group = new THREE.Group();
  private readonly random = seededRandom('populace');
  private readonly agents: Agent[] = [];
  private readonly corridors = new Map<string, Corridor>();
  /** Points every few metres along the paths, by square. */
  private readonly starts = new Map<string, { route: CompiledRoute; along: number; x: number; z: number }[]>();
  private readonly spotsBy = new Map<string, (() => Spot[])[]>();
  private readonly settled = new Set<string>();
  private readonly shapes = new Map<string, FigureShape>();
  private readonly batches = new Map<string, FigureBatch>();
  private readonly paint = figureMaterial();
  private readonly out = { x: 0, z: 0 };
  /** Starting points within reach, gathered again as the player moves on. */
  private pool: { route: CompiledRoute; along: number; x: number; z: number }[] = [];
  private pooled = { x: 1e9, z: 1e9 };
  private made = 0;
  private last = { x: 1e9, z: 1e9 };
  /** The first moments, and those after a fast journey, may fill the view at once. */
  private fresh = true;

  constructor(routes: Map<string, CompiledRoute>, colliders: ColliderBox[], private readonly host: Host) {
    this.group.name = 'ucsd_populace';
    this.group.userData.populace = this;
    for (const path of PATHS) {
      const route = routes.get(path.id);
      if (!route || path.stairs || path.wheels || path.isElevatedTrack || route.totalLength < 18) continue;
      // Car parks and back lanes get people walking to their cars, along the edge.
      const lane = /unclassified|living_street/.test(path.road?.class ?? '');
      if (!lane && (path.road || !WALKS.has(path.surface))) continue;
      for (let along = 4; along < route.totalLength; along += lane ? 26 : BUSY.test(path.id) ? 2.5 : path.widthMeters > 4 ? 6 : 10) {
        const { x, z } = sampleRoute(route, along), key = keyOf(x, z);
        let list = this.starts.get(key);
        if (!list) this.starts.set(key, list = []);
        list.push({ route, along, x, z });
      }
    }
    this.collectSpots(colliders);
  }

  // ---- Who stays where ------------------------------------------------------------------------------------------

  private offer(x: number, z: number, make: () => Spot[]): void {
    const key = keyOf(x, z);
    let list = this.spotsBy.get(key);
    if (!list) this.spotsBy.set(key, list = []);
    list.push(make);
  }

  private collectSpots(colliders: ColliderBox[]): void {
    for (const building of BUILDINGS) for (const { id, localOffset: [lx, , lz], facingYawRad } of building.doorPortals) {
      const origin = geoToWorld(building.coord), turn = (building.rotationDeg ?? 0) * Math.PI / 180, c = Math.cos(turn), s = Math.sin(turn);
      const x = origin.x + lx * c + lz * s, z = origin.z - lx * s + lz * c, yaw = facingYawRad + turn;
      this.offer(x, z, () => this.atDoor(id, x, z, yaw));
    }
    for (const box of colliders) if (/bench/.test(box.id) && box.halfH < 0.6 && box.halfW > 0.4) this.offer(box.cx, box.cz, () => this.onBench(box));
    for (const box of colliders) if (box.id.startsWith('trolley_platform_')) this.offer(box.cx, box.cz, () => this.onPlatform(box));
    for (const [x, z, name] of survey.shuttleStops as [number, number, string][]) this.offer(x, z, () => this.waiting(name, x, z));
    for (const [x, z, name] of survey.bikeRacks as [number, number, string][]) this.offer(x, z, () => this.standing(`rack_${name}_${x}`, x, z, 1, 0.3, 1.6));
    for (const [x, z, name] of survey.kiosks as [number, number, string][]) this.offer(x, z, () => this.standing(`kiosk_${name}`, x, z, 2, 0.7, 1.7));
  }

  /** Flat, open ground at this point, or null. */
  private open(x: number, z: number, room = 0.45): number | null {
    if (onSportsCourt(x, z) || inPlay(x, z) || quests.some((q) => Math.hypot(q.x - x, q.z - z) < 5)) return null;
    const ground = sampleWalkingGround(x, z), y = sampleWalkableElevation(x, z, this.host.grid, ground + 1.2);
    if (Math.abs(sampleWalkableElevation(x + 0.4, z, this.host.grid, ground + 1.2) - y) > 0.16 || Math.abs(sampleWalkableElevation(x, z + 0.4, this.host.grid, ground + 1.2) - y) > 0.16) return null;
    return wallPush(this.host.grid, x, y, z, room, this.out) ? null : y;
  }

  /** A pair or a small ring of friends, facing one another. */
  private chat(key: string, x: number, z: number, count: number): Spot[] {
    const random = seededRandom(key), turn = random() * 6.28, reach = count < 2 ? 0 : count === 2 ? 0.52 : 0.72, spots: Spot[] = [];
    for (let i = 0; i < count; i++) {
      const a = turn + i / count * Math.PI * 2, px = x + Math.sin(a) * reach, pz = z + Math.cos(a) * reach, y = this.open(px, pz);
      if (y === null) return [];
      const alone: PoseName[] = ['phone', 'phone', 'pocket', 'stand', 'straps', 'think'], together: PoseName[] = ['talk', 'stand', 'crossed', 'pocket', 'talk'];
      const list = count === 1 ? alone : i === 0 ? ['talk' as const] : together;
      spots.push({ x: px, y, z: pz, yaw: count === 1 ? turn : a + Math.PI, pose: list[Math.floor(random() * list.length)] });
    }
    return spots;
  }

  private standing(key: string, x: number, z: number, most: number, chance: number, reach: number): Spot[] {
    const random = seededRandom(key);
    if (random() > chance) return [];
    for (let i = 0; i < 6; i++) {
      const a = random() * 6.28, spots = this.chat(`${key}_${i}`, x + Math.sin(a) * reach, z + Math.cos(a) * reach, 1 + Math.floor(random() * most));
      if (spots.length) return spots;
    }
    return [];
  }

  private atDoor(id: string, x: number, z: number, yaw: number): Spot[] {
    const random = seededRandom(`door_${id}`), spots: Spot[] = [];
    // Beside the doorway, never in it.
    for (const side of [-1, 1]) {
      if (random() < 0.42) continue;
      const count = random() < 0.4 ? 1 : random() < 0.75 ? 2 : 3;
      for (let i = 0; i < 4; i++) {
        const across = side * (2.6 + random() * 3.2), out = 2.2 + random() * 3.6;
        const group = this.chat(`${id}_${side}_${i}`, x + Math.sin(yaw) * out + Math.cos(yaw) * across, z + Math.cos(yaw) * out - Math.sin(yaw) * across, count);
        if (group.length) { spots.push(...group); break; }
      }
    }
    return spots;
  }

  private onBench(box: ColliderBox): Spot[] {
    const random = seededRandom(`seat_${box.cx.toFixed(1)}_${box.cz.toFixed(1)}`), top = box.cy + box.halfH;
    if (random() > 0.5 || quests.some((q) => Math.hypot(q.x - box.cx, q.z - box.cz) < 3)) return [];
    const long = box.halfW >= box.halfD, half = Math.max(box.halfW, box.halfD), yaw = box.rotY + (long ? 0 : Math.PI / 2);
    const back = random() < 0.5 && !/^bench_\d+$/.test(box.id) ? Math.PI : 0, spots: Spot[] = [];
    for (const u of half > 0.8 && random() < 0.4 ? [-0.45, 0.4] : [(random() - 0.5) * half]) {
      const x = box.cx + Math.cos(yaw) * u, z = box.cz - Math.sin(yaw) * u, face = yaw + back, depth = Math.min(box.halfW, box.halfD);
      const floor = sampleWalkableElevation(x + Math.sin(face) * (depth + 0.35), z + Math.cos(face) * (depth + 0.35), this.host.grid, top - 0.15);
      if (top - floor < 0.3 || top - floor > 0.75) continue;
      if (wallPush(this.host.grid, x + Math.sin(face) * (depth + 0.4), floor, z + Math.cos(face) * (depth + 0.4), 0.2, this.out)) continue;
      const roll = random();
      spots.push({ x, y: floor, z, yaw: face, seat: clamp(top - floor, 0.36, 0.6), pose: roll < 0.5 ? 'sitPhone' : 'sit' });
    }
    return spots;
  }

  private waiting(name: string, x: number, z: number): Spot[] {
    const random = seededRandom(`stop_${name}`), count = Math.floor(random() * 5), turn = random() * 6.28, spots: Spot[] = [];
    for (let i = 0; i < count * 3 && spots.length < count; i++) {
      const px = x + (random() - 0.5) * 6, pz = z + (random() - 0.5) * 6;
      if (spots.some((s) => Math.hypot(s.x - px, s.z - pz) < 0.9)) continue;
      // The kerb side only: nobody waits in the road.
      if ((roadNetwork()?.edgeAt(px, pz) ?? 9) < 0.8) continue;
      const y = this.open(px, pz);
      if (y !== null) spots.push({ x: px, y, z: pz, yaw: turn + (random() - 0.5), pose: (['phone', 'stand', 'pocket', 'straps', 'crossed'] as const)[Math.floor(random() * 5)], mature: random() < 0.25 });
    }
    return spots;
  }

  private onPlatform(box: ColliderBox): Spot[] {
    const random = seededRandom(box.id), spots: Spot[] = [], c = Math.cos(box.rotY), s = Math.sin(box.rotY), top = box.cy + box.halfH;
    for (let i = Math.floor(random() * 4); i > 0; i--) {
      const u = (random() - 0.5) * box.halfW, v = (random() - 0.5) * 1.7 * box.halfD, x = box.cx + u * c + v * s, z = box.cz - u * s + v * c;
      if (wallPush(this.host.grid, x, top, z, 0.4, this.out) || spots.some((o) => Math.hypot(o.x - x, o.z - z) < 0.9)) continue;
      spots.push({ x, y: top, z, yaw: box.rotY + (random() < 0.5 ? 1.57 : -1.57) + (random() - 0.5) * 0.8, pose: (['phone', 'stand', 'pocket', 'straps', 'crossed'] as const)[Math.floor(random() * 5)], mature: random() < 0.3 });
    }
    return spots;
  }

  /** Friends on the grass, and people who stopped on open paving such as plazas and car parks. */
  private scattered(key: string): Spot[] {
    const random = seededRandom(`open_${key}`), [i, j] = key.split('_').map(Number), spots: Spot[] = [];
    for (let n = 0; n < 26; n++) {
      const x = (i + random()) * CELL, z = (j + random()) * CELL, size = 1 + Math.floor(random() * 3.4), roll = random(), ground = groundAt(x, z);
      if (!ground || ground.depth < 1.8 || spots.some((o) => Math.hypot(o.x - x, o.z - z) < 7)) continue;
      if (ground.kind === 'lawn' && roll < 0.62) {
        for (const spot of this.chat(`${key}_${n}`, x, z, size)) {
          if (Math.abs(sampleWalkingGround(spot.x + Math.sin(spot.yaw) * 0.7, spot.z + Math.cos(spot.yaw) * 0.7) - spot.y) > 0.09) continue;
          // Room for the legs of everyone in the ring.
          const out = size > 1 ? 0.5 : 0;
          spots.push({ ...spot, x: spot.x - Math.sin(spot.yaw) * out, z: spot.z - Math.cos(spot.yaw) * out, seat: 0.05, pose: spot.pose === 'phone' ? 'sitPhone' : 'sit' });
        }
      } else if (ground.kind === 'paved' && roll < 0.3 && (roadNetwork()?.edgeAt(x, z) ?? 9) > 1) spots.push(...this.chat(`${key}_${n}`, x, z, Math.min(size, 3)));
    }
    return spots;
  }

  // ---- Looks ----------------------------------------------------------------------------------------------------

  private dress(id: string, role: Role, x: number, z: number, mature?: boolean): Agent['look'] {
    const random = seededRandom(`${id}:dress`), pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
    const clinical = CLINICS.some(([cx, cz, radius]) => Math.hypot(cx - x, cz - z) < radius), scrubs = clinical && role === 'student' && random() < 0.4;
    const old = mature ?? (role === 'professor' || (clinical && random() < 0.35));
    const wear = role === 'runner' ? ['shorts', 'leggings', 'denim_shorts'] : scrubs ? PLAIN : null;
    let pool = peopleAssets().templates.filter((t) => t.id !== 'player' && (t.old > 0.2) === old);
    if (wear) { const dressed = pool.filter((t) => wear.includes(t.layers.top ?? '') || wear.includes(t.layers.bottom ?? '')); if (dressed.length) pool = dressed; }
    const template = pick(pool), scrub = pick(SCRUBS);
    return {
      template: template.id, mature: old, top: scrubs ? scrub : random() < 0.13 ? pick([0x182b49, 0x182b49, 0xf0b61f]) : pick(TOPS), bottom: scrubs ? scrub : bottomColour(template.layers.bottom, pick),
      bag: role === 'runner' || scrubs ? null : random() < (old ? 0.2 : 0.55) ? pick(BAGS) : null, scale: 0.97 + random() * 0.06,
    };
  }

  // ---- Coming and going -----------------------------------------------------------------------------------------

  private corridor(route: CompiledRoute): Corridor {
    let way = this.corridors.get(route.id);
    if (!way) this.corridors.set(route.id, way = new Corridor(route, this.host.grid));
    return way;
  }

  private add(agent: Omit<Agent, 'near' | 'distance' | 'stride' | 'x' | 'y' | 'z' | 'yaw'>): Agent {
    const made: Agent = { ...agent, x: 0, y: 0, z: 0, yaw: 0, stride: this.random() * 6, near: null, distance: 1e9 };
    if (made.spot) Object.assign(made, { x: made.spot.x, y: made.spot.y, z: made.spot.z, yaw: made.spot.yaw });
    else this.step(made, 0);
    this.agents.push(made);
    return made;
  }

  /** Sends one more walker out, at least `least` metres from the player. */
  private send(x: number, z: number, reach: number, least: number): boolean {
    const random = this.random, start = this.pool[Math.floor(random() * this.pool.length)];
    if (!start) return false;
    // Fewer with distance, so the paths near the player are the lively ones.
    const d = Math.hypot(start.x - x, start.z - z);
    if (d < least || d > reach || random() > Math.max(least, 60) / d) return false;
    // Nobody joins a knot of people.
    if (this.agents.filter((o) => o.way?.route === start.route && Math.hypot(o.x - start.x, o.z - start.z) < 12).length > 3) return false;
    const way = this.corridor(start.route).around(start.along);
    if (!way || way.length < 14) return false;
    const roll = random(), role: Role = roll > 0.95 ? 'professor' : roll > 0.87 ? 'runner' : 'student', id = `pop_${++this.made}`;
    const direction = random() < 0.5 ? 1 : -1, half = Math.max(0.4, Math.min(way.route.widthMeters * 0.36, 4));
    const along = start.along, look = this.dress(id, role, start.x, start.z);
    const pace = role === 'runner' ? 2.8 + random() : role === 'professor' ? 1.05 + random() * 0.3 : 1.15 + random() * 0.5;
    const walker = { id, role, look, way, spot: null, cell: '', along, direction, side: direction * (0.15 + 0.85 * random()) * half, pace } as const;
    this.add(walker);
    // Every third person has company.
    if (role === 'student' && half > 0.9 && random() < 0.34) {
      const other = `pop_${++this.made}`;
      this.add({ ...walker, id: other, look: this.dress(other, role, start.x, start.z), side: walker.side - Math.sign(walker.side) * 0.8 });
    }
    return true;
  }

  private step(a: Agent, dt: number): void {
    const way = a.way!;
    a.along += a.direction * a.pace * dt;
    if (a.along > way.to || a.along < way.from) { a.along = clamp(a.along, way.from, way.to); a.direction = a.direction > 0 ? -1 : 1; a.side = -a.side; }
    way.point(a.along, way.side(a.along, a.side), at);
    // Ease across when the clear width changes, so nobody slides sideways at once.
    const k = dt > 0 ? 1 - Math.exp(-2 * dt) : 1, px = a.x + Math.sin(a.yaw) * a.pace * dt, pz = a.z + Math.cos(a.yaw) * a.pace * dt;
    a.x = dt > 0 ? px + (at.x - px) * k : at.x;
    a.z = dt > 0 ? pz + (at.z - pz) * k : at.z;
    a.y = way.heightAt(a.along);
    a.yaw = Math.atan2(at.dirX * a.direction, at.dirZ * a.direction);
    a.stride += a.pace * dt * (a.pace > 2.4 ? 2.6 : 4.4);
  }

  private promote(a: Agent): void {
    const state: PedestrianState = {
      id: a.id, role: a.role, position: { x: a.x, y: a.y, z: a.z }, yaw: a.yaw, speedMps: a.spot ? 0 : a.pace, waypointIndex: 0, shirtColor: a.look.top, backpackColor: a.look.bag ?? 0x111a29,
    };
    const random = seededRandom(`${a.id}:life`), walker = new Walker(state, new Person(a.id, a.look), a.way ?? this.anyway(a), a.spot ? 0 : a.pace, random, this.host.grid);
    a.near = walker;
    if (a.spot) {
      const { pose, seat } = a.spot;
      walker.activity = seat === undefined ? 'stay' : 'sit';
      walker.body.fixed = true;
      walker.person.pose = walker.restPose = pose;
      if (seat !== undefined) walker.person.sit(seat);
    } else {
      walker.along = a.along; walker.direction = a.direction; walker.side = a.side;
      const roll = random();
      if (a.role !== 'runner') walker.walkPose = roll < 0.13 ? 'phone' : roll < 0.26 && a.look.bag !== null ? 'straps' : roll < 0.4 ? 'pocket' : 'stand';
    }
    walker.place(a.x, a.z, a.y + 0.1, a.yaw);
    if (!a.spot) walker.speed = a.pace;
    this.host.adopt(walker);
  }

  private anyway(a: Agent): Corridor { return this.corridors.values().next().value ?? this.corridor([...this.starts.values()][0][0].route ?? a); }

  private demote(a: Agent): void {
    const { near } = a;
    if (!near) return;
    if (a.way) { a.along = near.along; a.direction = near.direction; a.side = near.side; a.x = near.body.x; a.z = near.body.z; a.yaw = near.yaw; }
    a.near = null;
    this.host.release(near);
    near.person.dispose();
  }

  private remove(i: number): void {
    this.demote(this.agents[i]);
    this.agents[i] = this.agents[this.agents.length - 1];
    this.agents.pop();
  }

  update(dt: number, x: number, z: number): void {
    const { quality } = drawn, reach = Math.min(quality.peopleMeters, 280);
    if (Math.hypot(x - this.last.x, z - this.last.z) > 60) this.fresh = true;
    this.last = { x, z };

    // People at rest, square by square.
    const gap = (i: number, j: number): number => Math.hypot(clamp(x, i * CELL, i * CELL + CELL) - x, clamp(z, j * CELL, j * CELL + CELL) - z);
    let left = false;
    for (const key of this.settled) {
      const [i, j] = key.split('_').map(Number);
      if (gap(i, j) > reach + 40) { this.settled.delete(key); left = true; }
    }
    if (left) for (let i = this.agents.length - 1; i >= 0; i--) if (this.agents[i].cell && !this.settled.has(this.agents[i].cell)) this.remove(i);
    squares: for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i++) for (let j = Math.floor((z - reach) / CELL); j <= Math.floor((z + reach) / CELL); j++) {
      const key = `${i}_${j}`, makers = this.spotsBy.get(key);
      if (this.settled.has(key) || gap(i, j) > reach) continue;
      this.settled.add(key);
      for (const make of [...makers ?? [], () => this.scattered(key)]) for (const spot of make()) {
        const random = seededRandom(`${spot.x.toFixed(2)}_${spot.z.toFixed(2)}`);
        if (random() > quality.crowd / 280) continue;
        const id = `stay_${spot.x.toFixed(1)}_${spot.z.toFixed(1)}`, role: Role = spot.mature ? 'professor' : 'student';
        this.add({ id, role, look: this.dress(id, role, spot.x, spot.z, spot.mature), way: null, spot, cell: key, along: 0, direction: 1, side: 0, pace: 0 });
      }
      if (!this.fresh) break squares;
    }

    // Walkers, a few at a time once the first view is full.
    if (Math.hypot(x - this.pooled.x, z - this.pooled.z) > 30) {
      this.pooled = { x, z };
      this.pool = [];
      for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i++) for (let j = Math.floor((z - reach) / CELL); j <= Math.floor((z + reach) / CELL); j++) this.pool.push(...this.starts.get(`${i}_${j}`) ?? []);
    }
    // Those left behind go first, so a journey does not arrive somewhere empty.
    for (let i = this.agents.length - 1; i >= 0; i--) if (!this.agents[i].cell && Math.hypot(this.agents[i].x - x, this.agents[i].z - z) > reach + 30) this.remove(i);
    let walking = 0;
    for (const a of this.agents) if (a.way) walking++;
    for (let tries = this.fresh ? 2500 : 10, budget = this.fresh ? 1e9 : 1; tries > 0 && budget > 0 && walking < quality.crowd; tries--) {
      const before = this.agents.length, corridors = this.corridors.size;
      if (this.send(x, z, reach, this.fresh ? 7 : reach * 0.42)) walking += this.agents.length - before;
      // Measuring a new path is the costly part, so there is one of those a frame at most.
      if (this.agents.length > before || this.corridors.size > corridors) budget--;
    }
    const jumped = this.fresh;
    this.fresh = false;

    for (const batch of this.batches.values()) batch.count = 0;
    let swaps = jumped ? 40 : 1;
    const close = quality.closeMeters;
    for (let i = this.agents.length - 1; i >= 0; i--) {
      const a = this.agents[i];
      if (a.near) { a.x = a.near.body.x; a.y = a.near.body.y; a.z = a.near.body.z; a.along = a.near.along; }
      const d = a.distance = Math.hypot(a.x - x, a.z - z);
      if (a.near) {
        if (d > close + 9 && !this.host.busy(a.id)) this.demote(a);
        else continue;
      } else if (d < close && swaps > 0) { this.promote(a); swaps--; continue; }
      if (a.way) this.step(a, dt);
      this.show(a);
    }
    for (const batch of this.batches.values()) batch.commit();
  }

  private show(a: Agent): void {
    const seat = a.spot?.seat, low = seat !== undefined && seat < 0.2, sitting = seat !== undefined, name = a.look.template + (low ? ':low' : sitting ? ':sit' : '');
    let batch = this.batches.get(name);
    if (!batch) {
      let shape = this.shapes.get(name);
      if (!shape) this.shapes.set(name, shape = bakeFigure({ template: a.look.template, bag: 0x808080, cap: null }, sitting ? { pose: (p) => { p.pose = 'sit'; p.sit(low ? 0.05 : 0.45); } } : {}));
      batch = new FigureBatch(shape, this.paint.material, 48);
      this.batches.set(name, batch);
      this.group.add(batch.mesh);
    }
    if (batch.count >= batch.capacity) return;
    const i = batch.count++;
    batch.dress(i, a.look.top, a.look.bottom, a.look.bag);
    batch.place(i, a.x, a.y + (sitting && !low ? seat - 0.45 : 0), a.z, a.yaw, a.look.scale, a.stride, a.way ? (a.pace > 2.4 ? 0.8 : 0.42) : 0);
  }

  /** People within this distance, for counting. */
  within(metres: number): number { return this.agents.filter((a) => a.distance < metres).length; }

  dispose(): void {
    for (const a of this.agents) a.near?.person.dispose();
    for (const batch of this.batches.values()) batch.dispose();
    for (const { geometry } of this.shapes.values()) geometry.dispose();
    this.paint.material.dispose();
  }
}

const at = { x: 0, z: 0, dirX: 0, dirZ: 1 };
/** The two medical campuses and the veterans' hospital, as x, z and reach. */
const CLINICS = [[1130, 360, 230], [90, 600, 230], [500, 624, 170]] as const;
