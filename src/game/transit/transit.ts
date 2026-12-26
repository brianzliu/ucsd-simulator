/** Everything that runs to a timetable: the Blue Line and the two Triton Transit loops. */
import * as THREE from 'three';
import { drawn } from '../../engine/quality';
import type { TrafficVehicleState } from '../../types/game';
import type { ColliderBox, WorldCoord } from '../../types/world';
import { CENTRAL_CAMPUS_STATION } from '../../world/blueLineAlignment';
import { geoToWorld } from '../../world/projection';
import { ArrivalBoards } from './boards';
import { buildLines, type Line, type Stop } from './lines';
import { Passengers } from './passengers';
import { DWELL, type Section, Vehicle } from './vehicle';

const FLEET = { trolley: 3, bus: 6 };

export interface Boarding { vehicle: Vehicle; section: Section; door: number }
export interface Waiting { line: Line; stop: Stop; vehicle: Vehicle; seconds: number }

/** Metres of clear road ahead of (x, z, yaw), given what else is on it. */
export function clearAhead(me: TrafficVehicleState, myReach: number, others: Iterable<{ state: TrafficVehicleState; reach: number }>): number {
  const sin = Math.sin(me.yaw), cos = Math.cos(me.yaw);
  let free = Infinity;
  for (const { state, reach } of others) {
    if (state === me) continue;
    const dx = state.position.x - me.position.x, dz = state.position.z - me.position.z, along = dx * sin + dz * cos;
    if (along <= 0 || along > 60 || Math.abs(state.position.y - me.position.y) > 4) continue;
    if (Math.abs(dx * cos - dz * sin) > 1.7 + along * 0.03 || Math.cos(state.yaw - me.yaw) < 0.5) continue;
    free = Math.min(free, along - reach - myReach);
  }
  return Math.max(0, free);
}

export class Transit {
  readonly group = new THREE.Group();
  readonly vehicles: Vehicle[] = [];
  /** The vehicle the player rides, which keeps its passengers and its cabin. */
  ridden: Vehicle | null = null;
  readonly passengers = new Passengers();
  /** A passenger or the player has just lit the stop sign. */
  onRequest: ((vehicle: Vehicle, far: number, inside: boolean) => void) | null = null;
  /** What each vehicle has in store for the leg it is on: metres before the stop at which someone rings, or null. */
  private readonly plans = new Map<Vehicle, { leg: number; ring: number | null }>();
  onDoors: ((vehicle: Vehicle, opening: boolean, far: number, inside: boolean) => void) | null = null;
  private readonly lines = buildLines();
  private readonly station = geoToWorld(CENTRAL_CAMPUS_STATION.coord);
  private readonly spot = new THREE.Vector3();

  private readonly boards: ArrivalBoards;

  constructor(colliders: readonly ColliderBox[] = []) {
    this.group.name = 'campus_transit';
    this.boards = new ArrivalBoards(this.lines, colliders);
    this.group.add(this.passengers.street, this.boards.group);
    for (const line of this.lines) {
      const count = FLEET[line.kind];
      for (let i = 0; i < count; i++) {
        const vehicle = new Vehicle(line, i, line.length * ((i + (line.id.endsWith('h') ? 0.3 : 0.62)) / count) % line.length);
        this.vehicles.push(vehicle);
        this.group.add(vehicle.group);
      }
    }
  }

  update(dt: number, player: WorldCoord | undefined, cars: ReadonlyArray<{ state: TrafficVehicleState; reach: number }>): void {
    const buses = this.vehicles.filter(({ line }) => line.kind === 'bus'), road = [...cars, ...buses];
    let nearest: Vehicle | null = null, best = 70;
    for (const vehicle of this.vehicles) {
      const { state, line } = vehicle, away = player ? Math.hypot(state.position.x - player.x, state.position.z - player.z) : Infinity;
      let free = line.kind === 'bus' ? clearAhead(state, vehicle.reach, road) : Infinity;
      if (player && line.kind === 'bus' && vehicle !== this.ridden && away < 45) {
        const sin = Math.sin(state.yaw), cos = Math.cos(state.yaw), dx = player.x - state.position.x, dz = player.z - state.position.z, along = dx * sin + dz * cos;
        if (along > 0 && Math.abs(dx * cos - dz * sin) < 1.7 && Math.abs(player.y - state.position.y) < 3) free = Math.min(free, Math.max(0, along - vehicle.reach));
      }
      this.plan(vehicle, player);
      const held = Boolean(player && vehicle.halted !== null && vehicle.halted < 40 && vehicle !== this.ridden && this.boarding(player, vehicle, 9)) || (vehicle.halted !== null && vehicle.halted < 40 && this.passengers.busy(vehicle));
      const event = vehicle.drive(dt, free, DWELL[line.kind], held);
      if (event === 'arrived' || vehicle.closing) this.onDoors?.(vehicle, event === 'arrived', Math.max(0, away - vehicle.reach * 0.7), vehicle === this.ridden);
      vehicle.place();
      vehicle.show(dt, away, drawn.quality.viewMeters);
      const gap = vehicle === this.ridden ? -Infinity : away - vehicle.reach;
      if (gap < best) { best = gap; nearest = vehicle; }
    }
    this.passengers.update(dt, nearest, best < 16, player);
    this.boards.update(dt, player, (line, stop) => this.vehicles.filter((vehicle) => vehicle.line === line).map((vehicle) => ({ line, seconds: vehicle.due(stop) })));
  }

  /** Decides who gets on and off at the stop ahead, and rings the bell when the time comes. */
  private plan(vehicle: Vehicle, player: WorldCoord | undefined): void {
    let plan = this.plans.get(vehicle);
    if (plan?.leg !== vehicle.leg) {
      this.plans.set(vehicle, plan = { leg: vehicle.leg, ring: Math.random() < 0.36 ? 70 + Math.random() * 170 : null });
      const watched = player ? Math.hypot(vehicle.stop.x - player.x, vehicle.stop.z - player.z) < 45 : false;
      if (!watched && Math.random() < 0.34) {
        vehicle.hailed = true;
        this.passengers.wait(vehicle);
      }
    }
    if (vehicle.line.kind !== 'bus' || vehicle.halted !== null) return;
    if (player && vehicle !== this.ridden && !vehicle.hailed && vehicle.canCall && Math.abs(player.y - vehicle.stop.y) < 3 &&
      Math.hypot(vehicle.stop.x - player.x, vehicle.stop.z - player.z) < 14) vehicle.hailed = true;
    if (plan.ring !== null && vehicle.remaining < plan.ring) { plan.ring = null; this.ring(vehicle, player); }
  }

  ring(vehicle: Vehicle, player: WorldCoord | undefined): void {
    if (!vehicle.request()) return;
    const { x, z } = vehicle.state.position;
    this.onRequest?.(vehicle, player ? Math.max(0, Math.hypot(x - player.x, z - player.z) - 5) : Infinity, vehicle === this.ridden);
  }

  /** The open door within `reach` metres of a person outside. */
  boarding(at: WorldCoord, only?: Vehicle, reach = 2.9): Boarding | null {
    let found: Boarding | null = null, best = reach;
    for (const vehicle of only ? [only] : this.vehicles) {
      if (!only && vehicle.doors < 0.6) continue;
      const { x, z } = vehicle.state.position;
      if (Math.hypot(at.x - x, at.z - z) > vehicle.reach + reach) continue;
      for (const section of vehicle.sections) for (const door of section.doors) {
        section.group.localToWorld(this.spot.set(-section.body.half.x, 0.5, door));
        const d = Math.hypot(this.spot.x - at.x, this.spot.z - at.z);
        if (d < best && Math.abs(this.spot.y - at.y) < 1.7) { best = d; found = { vehicle, section, door }; }
      }
    }
    return found;
  }

  /** What someone standing here is waiting for. */
  waiting(at: WorldCoord): Waiting | null {
    let next: Waiting | null = null;
    for (const line of this.lines) for (const stop of line.stops) {
      const dx = at.x - stop.x, dz = at.z - stop.z;
      if (line.kind === 'bus') {
        if (Math.hypot(dx, dz) > 13 || Math.abs(at.y - stop.y) > 3) continue;
      } else {
        // Only the platform on the right of its track.
        const { tx, tz } = line.sample(stop.at), aside = dz * tx - dx * tz;
        if (Math.abs(at.y - stop.y - 0.5) > 1.6 || aside < 0.6 || aside > 7 || Math.abs(dx * tx + dz * tz) > 38) continue;
      }
      for (const vehicle of this.vehicles) {
        if (vehicle.line !== line) continue;
        const seconds = vehicle.due(stop);
        if (!next || seconds < next.seconds) next = { line, stop, vehicle, seconds };
      }
    }
    return next;
  }

  /** A spot on the platform of the station at `at`, or null for any other place. The middle of a station is between its tracks. */
  platformAt(at: WorldCoord): WorldCoord | null {
    for (const line of this.lines) for (const stop of line.kind === 'trolley' ? line.stops : []) {
      if (Math.hypot(stop.x - at.x, stop.z - at.z) > 7) continue;
      const { x, y, z, tx, tz } = line.sample(stop.at + 8);
      return { x: x - tz * 3, y: y + 0.55, z: z + tx * 3 };
    }
    return null;
  }

  /** Keeps a person outside every body. Changes `at`. */
  keepOut(at: WorldCoord): void {
    for (const vehicle of this.vehicles) {
      const { x, z } = vehicle.state.position;
      if (Math.hypot(at.x - x, at.z - z) > vehicle.reach + 1) continue;
      for (const { group, body: { half } } of vehicle.sections) {
        if (!group.visible || at.y < group.position.y - 1.5 || at.y > group.position.y + 3.3) continue;
        const local = group.worldToLocal(this.spot.set(at.x, at.y, at.z)), wide = half.x + 0.32, long = half.z + 0.3;
        if (Math.abs(local.x) >= wide || Math.abs(local.z) >= long) continue;
        if (wide - Math.abs(local.x) < long - Math.abs(local.z) + 0.6) local.x = wide * (Math.sign(local.x) || 1);
        else local.z = long * (Math.sign(local.z) || 1);
        group.localToWorld(local);
        at.x = local.x;
        at.z = local.z;
      }
    }
  }

  /** Brings the camera in front of any body that stands between it and the player. */
  keepInView(at: WorldCoord, camera: THREE.Camera): void {
    const from = this.spot.clone(), to = this.spot.clone();
    let share = 1;
    for (const vehicle of this.vehicles) {
      const { x, z } = vehicle.state.position;
      if (!vehicle.group.visible || Math.hypot(camera.position.x - x, camera.position.z - z) > vehicle.reach + 28) continue;
      for (const { group, body: { half } } of vehicle.sections) {
        group.worldToLocal(from.set(at.x, at.y + 1.6, at.z));
        group.worldToLocal(to.copy(camera.position));
        // Slab test against the body's box.
        let enter = 0, leave = 1;
        for (const [a, b, low, high] of [[from.x, to.x, -half.x - 0.2, half.x + 0.2], [from.y, to.y, 0, 3.6], [from.z, to.z, -half.z - 0.2, half.z + 0.2]]) {
          const d = b - a;
          if (Math.abs(d) < 1e-6) { if (a < low || a > high) leave = -1; continue; }
          enter = Math.max(enter, Math.min((low - a) / d, (high - a) / d));
          leave = Math.min(leave, Math.max((low - a) / d, (high - a) / d));
        }
        if (enter < leave && enter > 0) share = Math.min(share, enter);
      }
    }
    if (share < 1) camera.position.lerpVectors(from.set(at.x, at.y + 1.6, at.z), camera.position, Math.max(0.08, share - 0.03));
  }

  /** Middle of the train nearest to Central Campus. */
  trolleyPosition(): WorldCoord | null {
    let best = Infinity, found: WorldCoord | null = null;
    for (const { line, state: { position } } of this.vehicles) {
      const far = line.kind === 'trolley' ? Math.hypot(position.x - this.station.x, position.z - this.station.z) : Infinity;
      if (far < best) { best = far; found = position; }
    }
    return found;
  }

  /** Has the next San Ysidro train pull in at Central Campus within seconds. */
  bringTrolley(metres = 62): void {
    const line = this.lines.find(({ id }) => id === 'blue_line_south')!, stop = line.stops.find(({ x, z }) => Math.hypot(x - this.station.x, z - this.station.z) < 30)!;
    const train = this.vehicles.filter((vehicle) => vehicle.line === line && vehicle !== this.ridden).sort((a, b) => a.due(stop) - b.due(stop))[0];
    if (!train || train.halted !== null && train.stop === stop) return;
    if (train.due(stop) < 9) return;
    train.head(stop.at - metres);
    train.speed = Math.sqrt(2 * line.brake * 0.8 * metres);
    train.place();
  }

  states(): TrafficVehicleState[] { return this.vehicles.map(({ state }) => state); }

  dispose(): void { this.passengers.dispose(); this.boards.dispose(); for (const vehicle of this.vehicles) vehicle.dispose(); }
}
