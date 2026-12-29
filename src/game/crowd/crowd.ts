/** Everyone on campus who is not the player: who they are, where they start and how often they update. */
import * as THREE from 'three';
import { drawn } from '../../engine/quality';
import type { PedestrianState } from '../../types/game';
import type { ColliderBox, PathSpec, WorldCoord } from '../../types/world';
import { PATHS } from '../../world/campusData';
import { ridgeRide } from '../../world/scooterLanes/paths';
import { roadRides } from '../../world/scooterLanes/roadLanes';
import { sampleWalkingGround } from '../../world/walkingGround';
import { createPedestrianIdentity } from '../characterAppearance';
import { Person } from '../people/person';
import type { PoseName } from '../people/poses';
import { buildBicycle, buildLaptop, buildScooter, buildSkateboard, type Prop } from '../people/props';
import { clamp } from '../people/quat';
import { Rider } from '../people/riding';
import { BAGS, type Look, seededRandom, TOPS } from '../people/wardrobe';
import { ColliderSpatialHash, sampleWalkableElevation } from '../physics';
import { compileRoute, type CompiledRoute, sampleRoute } from '../routes';
import { Corridor, wallPush } from './corridor';
import { Populace } from './populace';
import { type Body2D, type ChatGroup, type Motor, type Surroundings, Walker } from './walker';

type Role = PedestrianState['role'];

const MAIN_ROUTES: { id: string; count: number }[] = [
  { id: 'library_walk', count: 22 }, { id: 'ridge_walk', count: 13 }, { id: 'ridge_ride', count: 7 }, { id: 'warren_mall', count: 14 },
  { id: 'lane_ride_scholars_drive_north', count: 7 }, { id: 'lane_ride_voigt_drive', count: 3 }, { id: 'lane_ride_scholars_drive_south', count: 3 }, { id: 'snake_path', count: 5 }, { id: 'scripps_boardwalk', count: 5 },
];
const WALK_SURFACES = ['concrete', 'red_paver', 'ridge_paver', 'cobble', 'asphalt_walk'];
const OFFICER_NAVY = 0x16243d;
/** The campus ambassador beside the player's first steps. */
const GREETER = { x: 3.4, z: 73.6, yaw: Math.atan2(-3.4, 1.4) };
const HELMETS = [0x1e2b3e, 0xd9483b, 0xeae6dc, 0x2f6f73];
const BIKES = [0x182b49, 0xb8382c, 0x0e8598, 0x2a2f38, 0xd8d4c8];
/** Update interval in seconds by distance from the player, and the level of detail that goes with it. */
const RINGS = [
  { within: 9, every: 0, level: 0 }, { within: 24, every: 0, level: 1 }, { within: 45, every: 1 / 40, level: 2 },
  { within: 90, every: 1 / 14, level: 2 }, { within: 420, every: 1 / 6, level: 3 }, { within: Infinity, every: 0.5, level: 3 },
];

/** The same number for the same seed, so everyone is where they were last time. */
export function deterministicRand(seed: number): number {
  const x = Math.sin(seed * 91.3458 + 17.13) * 47453.5453;
  return x - Math.floor(x);
}

/** `wheels` says who may ride here: some do, everyone does in a scooter lane, and nobody on the walk beside one. */
type Wheels = 'none' | 'some' | 'all' | 'boards';
function chooseRole(roll: number, wheels: Wheels): Role {
  if (wheels === 'all') return roll < 0.38 ? 'cyclist' : roll < 0.62 ? 'skater' : 'student';
  if (roll > 0.93) return 'parking_officer';
  if (roll > 0.84) return 'professor';
  if (wheels === 'some' && roll > 0.74) return 'cyclist';
  if (wheels !== 'none' && roll > 0.64) return 'skater';
  return roll > 0.5 ? 'runner' : 'student';
}

function choosePace(role: Role, roll: number, scooter: boolean): number {
  if (scooter) return 4.4 + roll * 1.4;
  switch (role) {
    case 'cyclist': return 4.6 + roll * 1.4;
    case 'skater': return 3.4 + roll * 1.3;
    case 'runner': return 2.9 + roll * 0.95;
    case 'professor': return 1.02 + roll * 0.33;
    default: return 1.12 + roll * 0.55;
  }
}

function lookFor(role: Role, id: string, random: () => number): Look {
  const { ethnicity, masculine } = createPedestrianIdentity(id, role);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
  const look: Look = { family: ethnicity, masculine, mature: role === 'professor', top: pick(TOPS), bag: random() < 0.48 ? pick(BAGS) : null };
  if (role === 'parking_officer') Object.assign(look, { top: OFFICER_NAVY, bottom: 0x23262c, cap: OFFICER_NAVY, bag: null, wear: ['shirt', 'long', 'jacket'] });
  if (role === 'runner') Object.assign(look, { wear: ['shorts', 'leggings', 'denim_shorts'], bag: null });
  if (role === 'cyclist') Object.assign(look, { helmet: pick(HELMETS), headphones: null });
  if (role === 'skater' && random() < 0.4) look.cap = 0x24262a;
  if (role === 'professor') look.bag = random() < 0.3 ? 0x5a4632 : null;
  return look;
}

export class Crowd {
  readonly group = new THREE.Group();
  private readonly walkers: Walker[] = [];
  private readonly byId = new Map<string, Walker>();
  private readonly chats: ChatGroup[] = [];
  private readonly props: Prop[] = [];
  private readonly grid: ColliderSpatialHash | null;
  private readonly bodies: Body2D[] = [];
  private readonly waiting: number[] = [];
  private readonly around: Surroundings;
  private readonly player: Body2D = { x: 0, y: 0, z: 0, vx: 0, vz: 0, radius: 0.4, fixed: false };
  /** Bodies used last, so neighbours do not look like twins. */
  private recent: string[] = [];
  private conversing: string | null = null;
  private readonly speech = { mouth: 0 };
  private speechTarget = 0;
  /** Everyone beyond the named walks, who gather wherever the player is. */
  private readonly populace: Populace | null = null;

  constructor(routes: Map<string, CompiledRoute>, colliders?: ColliderBox[]) {
    routes = new Map(routes).set('ridge_ride', compileRoute(ridgeRide(PATHS)));
    const streets = roadRides(PATHS);
    for (const ride of streets) routes.set(ride.id, compileRoute(ride));
    this.group.name = 'ucsd_pedestrians';
    this.grid = colliders ? new ColliderSpatialHash(colliders, 8) : null;
    this.around = { grid: this.grid, others: this.bodies, player: null, playerHead: new THREE.Vector3() };
    const corridors = new Map<string, Corridor>();
    const corridor = (id: string): Corridor => {
      let made = corridors.get(id);
      if (!made) corridors.set(id, (made = new Corridor(routes.get(id)!, this.grid)));
      return made;
    };
    const lanes = new Set(['ridge_ride', ...streets.map((ride) => ride.id), ...PATHS.filter((p) => p.wheels).map((p) => p.id)]);
    let count = 0;
    for (const entry of this.plan(routes)) {
      if (!routes.has(entry.id)) continue;
      const own = corridor(entry.id);
      // A path walled off end to end sends its people to the main walk.
      const way = own.length >= 12 ? own : corridor('library_walk');
      const first = this.walkers.length;
      for (let i = 0; i < entry.count; i++) {
        const greeter = entry.id === 'library_walk' && i === entry.count - 1;
        const wheels = lanes.has(way.route.id) ? 'all' : way.route.id === 'ridge_walk' ? 'none'
          : MAIN_ROUTES.some((r) => r.id === entry.id) || routes.get(entry.id)!.totalLength >= 250 ? 'some' : 'boards';
        this.spawn(++count, way, greeter, wheels);
      }
      if (entry.count >= 5) this.gather(this.walkers.slice(first), way);
    }
    if (colliders) this.seat(count, colliders);
    this.walkers.forEach((_, i) => this.waiting.push(deterministicRand(i) * 0.2));
    if (this.grid && colliders) {
      this.populace = new Populace(routes, colliders, { grid: this.grid, adopt: (w) => this.adopt(w), release: (w) => this.release(w), busy: (id) => id === this.conversing });
      this.group.add(this.populace.group);
    }
  }

  /** The named walks first, then long paths spread evenly over the campus. */
  private plan(routes: Map<string, CompiledRoute>): { id: string; count: number }[] {
    const plan = [...MAIN_ROUTES];
    const named = new Set(plan.map((r) => r.id));
    const cells = new Map<string, number>();
    const long = PATHS.filter((p: PathSpec) => !named.has(p.id) && !p.stairs && !/^scooter_lane_(marshall|sixth|revelle|urey)$/.test(p.id) && WALK_SURFACES.includes(p.surface))
      .map((p) => routes.get(p.id)).filter((r): r is CompiledRoute => Boolean(r && r.totalLength >= 80))
      .sort((a, b) => b.totalLength - a.totalLength);
    for (const route of long) {
      const mid = sampleRoute(route, route.totalLength * 0.5);
      const cell = `${Math.round(mid.x / 180)}_${Math.round(mid.z / 180)}`;
      const used = cells.get(cell) ?? 0;
      if (used >= 2) continue;
      cells.set(cell, used + 1);
      plan.push({ id: route.id, count: route.totalLength > 550 ? 3 : route.totalLength > 220 ? 2 : 1 });
      if (plan.length >= 84) break;
    }
    return plan;
  }

  private add(id: string, role: Role, way: Corridor, pace: number, look: Look, random: () => number): Walker {
    const state: PedestrianState = {
      id, role, position: { x: 0, y: 0, z: 0 }, yaw: 0, speedMps: pace, waypointIndex: 0,
      shirtColor: look.top ?? 0xffffff, backpackColor: look.bag ?? 0x111a29,
    };
    const person = new Person(id, { ...look, not: this.recent });
    this.recent = [person.body.template.id, ...this.recent].slice(0, 5);
    const walker = new Walker(state, person, way, pace, random, this.grid);
    this.walkers.push(walker);
    this.byId.set(id, walker);
    this.bodies.push(walker.body);
    const { group } = walker.person, place = group.updateMatrixWorld;
    // Nobody sees where the limbs of a hidden person are.
    group.updateMatrixWorld = (force) => { if (group.visible) place.call(group, force); };
    this.group.add(group);
    return walker;
  }

  private adopt(w: Walker): void {
    this.walkers.push(w);
    this.byId.set(w.state.id, w);
    this.bodies.push(w.body);
    this.waiting.push(0);
    this.group.add(w.person.group);
  }

  private release(w: Walker): void {
    const i = this.walkers.indexOf(w);
    for (const list of [this.walkers, this.bodies, this.waiting]) list.splice(i, 1);
    this.byId.delete(w.state.id);
  }

  private spawn(n: number, way: Corridor, greeter: boolean, wheels: Wheels): void {
    const seed = n * 13.7;
    const [r1, r2, r3, r4] = [0, 1.1, 2.3, 3.7].map((k) => deterministicRand(seed + k));
    const id = `ped_${n}`;
    const role: Role = greeter ? 'student' : chooseRole(r4, wheels), scooter = wheels === 'all' && role === 'student';
    const random = seededRandom(`${id}:crowd`);
    const look = lookFor(role, id, random);
    if (scooter) Object.assign(look, { helmet: random() < 0.4 ? HELMETS[Math.floor(random() * HELMETS.length)] : null, headphones: null });
    if (greeter) Object.assign(look, { top: 0xf4be00, bag: null, cap: null, headphones: null });
    const w = this.add(id, role, way, greeter ? 0 : choosePace(role, r2, scooter), look, random);
    if (greeter) {
      w.activity = 'post';
      w.place(GREETER.x, GREETER.z, sampleWalkingGround(GREETER.x, GREETER.z), GREETER.yaw);
      return;
    }
    if (scooter || role === 'cyclist' || role === 'skater') this.mount(w, scooter ? 'scooter' : role, random);
    else if (role !== 'runner') {
      const roll = random();
      const pose: PoseName = roll < 0.13 ? 'phone' : roll < 0.24 && look.bag ? 'straps' : roll < 0.38 ? 'pocket' : 'stand';
      w.walkPose = pose;
    }
    w.along = way.from + r1 * way.length;
    w.direction = way.loop || r2 > 0.5 ? 1 : -1;
    // Keep right, more or less, as people on a shared walk do.
    const half = Math.max(0.5, Math.min(way.route.widthMeters * 0.36, 4.5));
    // In a lane each half has its own direction.
    w.side = w.direction * (way.loop ? 0 : wheels === 'all' ? way.route.widthMeters / 4 : (0.15 + 0.85 * r3) * half);
    const at = { x: 0, z: 0, dirX: 0, dirZ: 1 };
    way.point(w.along, way.side(w.along, w.side), at);
    w.place(at.x, at.z, way.heightAt(w.along) + 0.1, Math.atan2(at.dirX * w.direction, at.dirZ * w.direction));
  }

  private mount(w: Walker, on: Role | 'scooter', random: () => number): void {
    w.rider = new Rider(w.person);
    w.body.radius = on === 'cyclist' ? 0.5 : 0.4;
    if (on === 'cyclist') {
      const bike = buildBicycle(BIKES[Math.floor(random() * BIKES.length)]);
      w.prop = bike;
      w.crank = bike.crank;
    } else if (on === 'scooter') {
      w.prop = buildScooter();
      w.scooter = true;
    } else w.prop = buildSkateboard();
    this.props.push(w.prop);
    w.person.group.add(w.prop.group);
  }

  /** Turns some of a busy path's walkers into standing groups and pairs. */
  private gather(all: Walker[], way: Corridor): void {
    const free = all.filter((w) => w.activity === 'walk' && !w.rider && w.state.role !== 'runner' && w.state.role !== 'parking_officer');
    const at = { x: 0, z: 0, dirX: 0, dirZ: 1 }, out = { x: 0, z: 0 };
    const random = seededRandom(way.route.id);
    for (const size of all.length >= 14 ? [3, 2] : [2]) {
      if (free.length < size + 2) break;
      const members = free.splice(0, size);
      for (let attempt = 0; attempt < 30; attempt++) {
        const along = way.from + (0.08 + random() * 0.84) * way.length;
        const edge = (random() < 0.5 ? -1 : 1) * 9;
        const side = way.side(along, edge);
        way.point(along, side - Math.sign(side) * 0.45, at);
        const y = way.heightAt(along);
        const places = members.map((_, i) => {
          const a = (i / size) * Math.PI * 2 + attempt;
          const reach = size === 2 ? 0.52 : 0.68;
          return { x: at.x + Math.sin(a) * reach, z: at.z + Math.cos(a) * reach, yaw: a + Math.PI };
        });
        const clear = places.every((p) => (!this.grid || !wallPush(this.grid, p.x, y, p.z, 0.5, out))
          && this.bodies.every((b) => !b.fixed || Math.hypot(b.x - p.x, b.z - p.z) > 2.5));
        if (!clear) continue;
        const chat: ChatGroup = { members, speaker: 0, next: 3 };
        members.forEach((m, i) => {
          m.activity = 'chat';
          m.group = chat;
          m.body.fixed = true;
          m.restPose = (['stand', 'crossed', 'pocket', 'straps'] as const)[Math.floor(random() * 4)];
          m.place(places[i].x, places[i].z, y + 0.1, places[i].yaw);
        });
        this.chats.push(chat);
        break;
      }
    }
    // Friends walking side by side.
    for (let i = 0; i + 1 < free.length && i < 4; i += 2) {
      const [lead, friend] = [free[i], free[i + 1]];
      friend.companion = lead;
      lead.leads = friend;
      lead.walkPose = friend.walkPose = 'stand';
      friend.along = lead.along;
      friend.direction = lead.direction;
      way.point(lead.along, way.side(lead.along, lead.side + (lead.side > 0 ? -0.78 : 0.78)), at);
      friend.place(at.x, at.z, way.heightAt(lead.along) + 0.1, lead.yaw);
    }
  }

  /** Sits people on the benches nearest the middle of campus. */
  private seat(count: number, colliders: ColliderBox[]): void {
    const benches = colliders.filter((box) => /^bench_\d+$/.test(box.id))
      .sort((a, b) => Math.hypot(a.cx, a.cz - 60) - Math.hypot(b.cx, b.cz - 60)).slice(0, 26);
    const way = this.walkers[0]?.corridor;
    if (!way) return;
    benches.forEach((box, i) => {
      if (deterministicRand(i * 3.1 + 5) > 0.5) return;
      const id = `ped_${++count}`;
      const random = seededRandom(`${id}:crowd`);
      const w = this.add(id, 'student', way, 0, { ...lookFor('student', id, random), bag: null }, random);
      const across = random() < 0.5 ? -0.42 : 0.42, back = -0.05;
      const c = Math.cos(box.rotY), s = Math.sin(box.rotY);
      const top = box.cy + box.halfH, x = box.cx + across * c + back * s, z = box.cz - across * s + back * c;
      const floor = sampleWalkableElevation(box.cx + 0.6 * s, box.cz + 0.6 * c, this.grid ?? undefined, top - 0.2);
      w.activity = 'sit';
      w.body.fixed = true;
      const roll = random();
      w.person.pose = w.restPose = roll < 0.45 ? 'sitPhone' : roll < 0.75 ? 'laptop' : 'sit';
      w.person.sit(clamp(top - floor, 0.38, 0.6));
      w.place(x, z, floor - 0.4, box.rotY);
      if (w.restPose === 'laptop') {
        const laptop = buildLaptop();
        laptop.group.position.set(0, top - floor + 0.145, 0.33);
        w.person.group.add(laptop.group);
        this.props.push(laptop);
      }
    });
  }

  update(dt: number, player?: WorldCoord): void {
    this.speech.mouth += (this.speechTarget - this.speech.mouth) * (1 - Math.exp(-26 * dt));
    const p = this.player;
    if (player) {
      const first = !this.around.player;
      const vx = (player.x - p.x) / dt, vz = (player.z - p.z) / dt;
      const jumped = first || Math.hypot(vx, vz) > 60;
      p.vx = jumped ? 0 : vx;
      p.vz = jumped ? 0 : vz;
      p.x = player.x; p.y = player.y; p.z = player.z;
      this.around.player = p;
      this.around.playerHead.set(player.x, player.y + 1.66, player.z);
    }
    if (player) this.populace?.update(dt, player.x, player.z);
    for (const chat of this.chats) {
      chat.next -= dt;
      if (chat.next < 0) {
        chat.speaker = (chat.speaker + 1 + Math.floor(Math.random() * (chat.members.length - 1))) % chat.members.length;
        chat.next = 2.5 + Math.random() * 4;
      }
    }
    for (let i = 0; i < this.walkers.length; i++) {
      const w = this.walkers[i];
      const d = player ? Math.hypot(w.body.x - p.x, w.body.z - p.z) : 0;
      const ring = RINGS.find((r) => d < r.within)!;
      this.waiting[i] += dt;
      if (this.waiting[i] < ring.every) continue;
      // Long gaps are stepped in pieces, so nobody jumps through a wall.
      let left = Math.min(this.waiting[i], 0.6);
      this.waiting[i] = 0;
      w.person.body.setLevel(ring.level);
      w.person.body.mesh.castShadow = d < 60;
      w.person.group.visible = d < drawn.quality.peopleMeters;
      while (left > 1e-6) {
        const step = Math.min(left, 0.17);
        w.update(step, this.around, w.state.id === this.conversing ? this.speech : null);
        left -= step;
      }
    }
  }

  /** Tells the riders in the street lanes where the cars and buses are. */
  set street(motors: readonly Motor[]) { this.around.street = motors; }

  states(): PedestrianState[] { return this.walkers.map((w) => w.state); }
  find(id: string): Walker | undefined { return this.byId.get(id); }

  converse(id: string | null): void {
    this.conversing = id;
    if (!id) this.speechTarget = this.speech.mouth = 0;
  }

  speak(id: string | null, open: number): void {
    this.speechTarget = id && id === this.conversing ? clamp(open, 0, 1) : 0;
  }

  dispose(): void {
    this.populace?.dispose();
    for (const w of this.walkers) w.person.dispose();
    for (const prop of this.props) prop.dispose();
  }
}
