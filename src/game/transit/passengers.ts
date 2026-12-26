/**
 * The people who use the trains and buses. One small group belongs to whichever vehicle is nearest to the player:
 * most of them sit in it, one may be waiting at the stop ahead, and at each stop some walk off and on.
 */
import * as THREE from 'three';
import type { WorldCoord } from '../../types/world';
import { sampleWalkingGround } from '../../world/walkingGround';
import { deterministicRand } from '../crowd/crowd';
import { Person } from '../people/person';
import type { PoseName } from '../people/poses';
import { wrapAngle } from '../people/quat';
import { TOPS } from '../people/wardrobe';
import { SEAT_M, type Seat } from './bodies';
import { cabinLight } from './coachwork';
import type { Section, Vehicle } from './vehicle';

const RIDERS = 13;
/** How many of them start out in a seat. The others can turn up at a stop. */
const SEATED = 10;
const IDLE: readonly PoseName[] = ['sit', 'sitPhone', 'sitPhone', 'sit'];
const PACE = 1.15;

interface Place { section: Section; seat: Seat }

/**
 * Where a person is and what they are doing. `space` is the section that carries them, or null out of doors.
 * A walker follows `path`; `then` says what happens at its end.
 */
interface Rider {
  person: Person;
  doing: 'away' | 'seated' | 'waiting' | 'walking';
  place: Place | null;
  space: Section | null;
  at: THREE.Vector3;
  yaw: number;
  path: THREE.Vector3[];
  then: 'sit' | 'enter' | 'step off' | 'leave';
  door: number;
}

export class Passengers {
  /** Holds those who are out of doors. */
  readonly street = new THREE.Group();
  private readonly riders: Rider[] = [];
  private readonly driver: Person;
  private vehicle: Vehicle | null = null;
  private pause = 0;
  /** The leg whose stop has been served, so doors opening count once. */
  private served = -1;

  constructor() {
    this.street.name = 'transit_passengers';
    for (let i = 0; i < RIDERS; i++) {
      const person = new Person(`passenger_${i}`, { top: TOPS[(i * 5 + 2) % TOPS.length], bag: null });
      person.body.setLevel(1);
      this.riders.push({ person, doing: 'away', place: null, space: null, at: new THREE.Vector3(), yaw: 0, path: [], then: 'sit', door: 0 });
    }
    this.driver = new Person('transit_driver', { mature: true, top: 0x24385c, bottom: 0x23262c, bag: null, wear: ['shirt', 'long'] });
    this.driver.pose = 'sit';
    this.driver.sit(SEAT_M);
    this.driver.indoors(cabinLight);
  }

  taken(seat: Seat): boolean { return this.riders.some(({ place }) => place?.seat === seat); }

  /** Clears a seat for the player. */
  yield(seat: Seat): void {
    const rider = this.riders.find(({ place }) => place?.seat === seat);
    if (rider) this.dismiss(rider);
  }

  /** Whether somebody is still in the doorway or on the way to a seat. */
  busy(vehicle: Vehicle): boolean {
    return vehicle === this.vehicle && this.riders.some(({ doing, then }) => doing === 'walking' && then !== 'leave');
  }

  /** Puts someone at the stop ahead of the vehicle. */
  wait(vehicle: Vehicle): void {
    if (vehicle !== this.vehicle) return;
    const rider = this.riders.find(({ doing }) => doing === 'away');
    if (!rider) return;
    const { section, door } = this.entrance(vehicle);
    const { x, z, y, tx, tz } = vehicle.line.sample(vehicle.stop.at + section.offset + door), aside = vehicle.line.kind === 'bus' ? 2.9 : 3.1;
    rider.at.set(x - tz * aside, 0, z + tx * aside);
    rider.at.y = this.pavement(rider.at, vehicle, y);
    rider.yaw = Math.atan2(tz, -tx);
    rider.door = door;
    rider.space = null;
    rider.doing = 'waiting';
    rider.person.pose = Math.random() < 0.5 ? 'phone' : 'stand';
    rider.person.indoors(null);
    this.street.add(rider.person.group);
    this.settle(rider);
  }

  private entrance(vehicle: Vehicle): { section: Section; door: number } {
    const sections = vehicle.sections.filter(({ doors }) => doors.length), section = sections[Math.min(1, sections.length - 1)];
    return { section, door: Math.max(...section.doors) };
  }

  private pavement(at: THREE.Vector3, vehicle: Vehicle, rail: number): number {
    return vehicle.line.kind === 'trolley' ? rail + 0.5 : sampleWalkingGround(at.x, at.z);
  }

  private dismiss(rider: Rider): void {
    rider.person.group.removeFromParent();
    Object.assign(rider, { doing: 'away', place: null, space: null, path: [] });
  }

  private seat(rider: Rider, place: Place, i: number): void {
    const { person } = rider, { seat, section } = place;
    Object.assign(rider, { doing: 'seated', place, space: section, yaw: seat.yaw, path: [] });
    rider.at.set(seat.x, seat.y, seat.z);
    person.pose = IDLE[i % IDLE.length];
    person.sit(SEAT_M);
    person.indoors(cabinLight);
    section.group.add(person.group);
  }

  /** Stands still from the first moment, without a stride left over from elsewhere. */
  private settle({ person, at, yaw, space }: Rider): void {
    if (space === null) person.mount = null;
    person.update(0, at.x, at.y, at.z, yaw, () => at.y);
    person.reset();
    person.update(1 / 60, at.x, at.y, at.z, yaw, () => at.y);
  }

  private adopt(vehicle: Vehicle | null): void {
    this.vehicle = vehicle;
    this.driver.group.removeFromParent();
    for (const rider of this.riders) this.dismiss(rider);
    if (!vehicle) return;
    this.served = vehicle.halted === null ? -1 : vehicle.leg;
    const seats = vehicle.sections.flatMap((section) => section.seats.map((seat) => ({ section, seat })));
    let salt = 0;
    for (const letter of vehicle.state.id) salt = (salt * 31 + letter.charCodeAt(0)) % 9973;
    for (let i = 0; i < SEATED; i++) {
      // Spread along the vehicle, each to a random seat of their own stretch.
      const from = Math.floor(seats.length * i / SEATED), to = Math.floor(seats.length * (i + 1) / SEATED);
      this.seat(this.riders[i], seats[from + Math.floor(deterministicRand(salt + i * 7) * (to - from))], i);
      this.settle(this.riders[i]);
    }
    const cab = vehicle.sections.find(({ driver }) => driver)!, { x, y, z, yaw } = cab.driver!;
    cab.group.add(this.driver.group);
    this.driver.update(1 / 60, x, y, z, yaw, () => y);
    if (vehicle.hailed && vehicle.halted === null) this.wait(vehicle);
  }

  /** The doors have opened: whoever asked gets up, and whoever waited comes in. */
  private serve(vehicle: Vehicle): void {
    this.served = vehicle.leg;
    const trolley = vehicle.line.kind === 'trolley';
    const leaving = trolley ? 2 : vehicle.requested ? 1 : 0;
    const seated = this.riders.filter(({ doing }) => doing === 'seated');
    for (let i = 0; i < leaving && seated.length > 4; i++) {
      // Someone by the aisle, so nobody has to climb over a neighbour.
      const free = seated.filter(({ place }) => Math.abs(place!.seat.x) < 0.7 || !this.riders.some((other) => other.place?.section === place!.section &&
        other.place.seat.z === place!.seat.z && other.place.seat.x * place!.seat.x > 0 && Math.abs(other.place.seat.x) < Math.abs(place!.seat.x)));
      const rider = free[Math.floor(Math.random() * free.length)];
      if (!rider) break;
      seated.splice(seated.indexOf(rider), 1);
      const { section, seat } = rider.place!;
      const near = section.doors.length ? section : null;
      if (!near) continue;
      const door = [...near.doors].sort((a, b) => Math.abs(a - seat.z) - Math.abs(b - seat.z))[0], ahead = Math.cos(seat.yaw) * 0.3;
      rider.path = [[seat.x, seat.z + ahead], [0, seat.z + ahead], [0, door], [-1.0, door], [-section.body.half.x - 0.9, door]].map(([x, z]) => new THREE.Vector3(x, 0, z));
      rider.person.mount = null;
      rider.person.pose = 'stand';
      Object.assign(rider, { doing: 'walking', then: 'step off', place: null, door });
    }
    for (const rider of this.riders) {
      if (rider.doing !== 'waiting') continue;
      const { section, door } = this.entrance(vehicle);
      const open = section.seats.filter((seat) => !this.taken(seat)).sort((a, b) => Math.abs(a.z - door) - Math.abs(b.z - door));
      if (!open.length) continue;
      rider.place = { section, seat: open[Math.floor(Math.random() * Math.min(6, open.length))] };
      rider.door = door;
      rider.person.pose = 'stand';
      rider.path = [section.group.localToWorld(new THREE.Vector3(-section.body.half.x - 0.7, 0.5, door))];
      Object.assign(rider, { doing: 'walking', then: 'enter' });
    }
  }

  private arrive(rider: Rider, vehicle: Vehicle, index: number): void {
    const { person, space, place, door, then } = rider;
    if (then === 'sit') { this.seat(rider, place!, index); return; }
    if (then === 'leave') { this.dismiss(rider); return; }
    if (then === 'enter') {
      const { section, seat } = place!, ahead = Math.cos(seat.yaw) * 0.3;
      section.group.worldToLocal(rider.at);
      rider.yaw = wrapAngle(rider.yaw - section.group.rotation.y);
      rider.space = section;
      section.group.add(person.group);
      person.indoors(cabinLight);
      rider.path = [[-1.0, door], [0, door], [0, seat.z + ahead], [seat.x, seat.z + ahead]].map(([x, z]) => new THREE.Vector3(x, 0, z));
      rider.then = 'sit';
    } else {
      // Off along the kerb or platform, towards the middle of the stop.
      const { group } = space!, turn = group.rotation.y, way = vehicle.line.kind === 'trolley' ? -Math.sign(space!.offset + door) || 1 : -1;
      group.localToWorld(rider.at);
      rider.yaw = wrapAngle(rider.yaw + turn);
      rider.space = null;
      this.street.add(person.group);
      person.indoors(null);
      const { x, z } = rider.at, go = vehicle.line.kind === 'trolley' ? 16 : 30;
      const out = (along: number, aside: number) => new THREE.Vector3(x + Math.sin(turn) * along * way - Math.cos(turn) * aside, 0, z + Math.cos(turn) * along * way + Math.sin(turn) * aside);
      rider.path = [out(1.2, 0.7), out(go, 0.9)];
      rider.then = 'leave';
    }
    person.reset();
  }

  private walk(rider: Rider, vehicle: Vehicle, index: number, dt: number): void {
    const { person, at, path, space } = rider, goal = path[0];
    if (!goal) return;
    const dx = goal.x - at.x, dz = goal.z - at.z, left = Math.hypot(dx, dz), step = PACE * person.gait.ease(false) * dt;
    if (left > 0.02) {
      const turn = wrapAngle(Math.atan2(dx, dz) - rider.yaw);
      rider.yaw += turn * (1 - Math.exp(-9 * dt));
      // Turn on the spot before setting off sideways.
      const go = Math.min(left, step * Math.max(0.15, Math.cos(turn)));
      at.x += dx / left * go;
      at.z += dz / left * go;
    }
    // A platform is as level as the spot they stand on.
    const level = at.y;
    const ground = space ? (x: number, z: number) => space.floorAt(x, z) : (x: number, z: number) => (vehicle.line.kind === 'trolley' ? level : sampleWalkingGround(x, z));
    at.y += (ground(at.x, at.z) - at.y) * (1 - Math.exp(-12 * dt));
    person.update(dt, at.x, at.y, at.z, rider.yaw, ground);
    if (left - step < 0.06) {
      path.shift();
      if (!path.length) this.arrive(rider, vehicle, index);
    }
  }

  update(dt: number, nearest: Vehicle | null, close: boolean, player?: WorldCoord): void {
    if (nearest !== this.vehicle) this.adopt(nearest);
    const { vehicle } = this;
    if (!vehicle) return;
    if (vehicle.doors >= 0.95 && this.served !== vehicle.leg) this.serve(vehicle);
    this.pause -= dt;
    const tick = close || this.pause <= 0, step = close ? dt : 0.1;
    if (tick) this.pause = 0.1;
    this.riders.forEach((rider, i) => {
      const { doing, person, at, yaw } = rider;
      if (doing === 'walking') {
        this.walk(rider, vehicle, i, dt);
        // Nobody left behind by a vehicle that is long gone.
        if (rider.then === 'leave' && player && Math.hypot(at.x - player.x, at.z - player.z) > 90) this.dismiss(rider);
      } else if (doing !== 'away' && tick) person.update(step, at.x, at.y, at.z, yaw, () => at.y);
    });
    if (!tick) return;
    const { x, y, z, yaw } = vehicle.sections.find(({ driver }) => driver)!.driver!;
    this.driver.update(step, x, y, z, yaw, () => y);
  }

  dispose(): void { for (const { person } of this.riders) person.dispose(); this.driver.dispose(); }
}
