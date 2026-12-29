/** One pedestrian: how they follow a path, make room for others, and what they do when they stop. */
import * as THREE from 'three';
import type { PedestrianState } from '../../types/game';
import type { WorldCoord } from '../../types/world';
import { FOOT_REACH } from '../people/foothold';
import type { Person } from '../people/person';
import type { PoseName } from '../people/poses';
import type { Prop } from '../people/props';
import { clamp, damp, wrapAngle } from '../people/quat';
import type { Rider } from '../people/riding';
import { type ColliderSpatialHash, sampleWalkableElevation } from '../physics';
import { type Corridor, wallPush } from './corridor';

/** Anything a walker steps around, including the player. */
export interface Body2D { x: number; y: number; z: number; vx: number; vz: number; radius: number; fixed: boolean }

export type Activity = 'walk' | 'pause' | 'chat' | 'sit' | 'post' | 'stay';

export interface ChatGroup { members: Walker[]; speaker: number; next: number }

export interface Surroundings {
  grid: ColliderSpatialHash | null;
  others: readonly Body2D[];
  player: Body2D | null;
  playerHead: THREE.Vector3;
  /** Cars and buses on the streets, which the riders in the street lanes look out for. */
  street?: readonly Motor[];
}

/** Where the middle of a car or bus is, which way it points, how far its ends are, its speed, and whether its doors are open. */
export interface Motor { x: number; z: number; yaw: number; reach: number; speed: number; boarding: boolean }

const push = { x: 0, z: 0 };
const spot = { x: 0, z: 0, dirX: 0, dirZ: 1 };
const bend = { x: 0, z: 0, dirX: 0, dirZ: 1 };
const PAUSE_POSES: readonly PoseName[] = ['phone', 'phone', 'stand', 'pocket', 'think', 'straps'];

export class Walker {
  readonly body: Body2D = { x: 0, y: 0, z: 0, vx: 0, vz: 0, radius: 0.36, fixed: false };
  activity: Activity = 'walk';
  /** Metres along the corridor, which way, and the preferred distance to the right of its middle. */
  along = 0;
  direction: 1 | -1 = 1;
  side = 0;
  yaw = 0;
  /** Yaw held while standing. */
  restYaw = 0;
  speed = 0;
  walkPose: PoseName = 'stand';
  restPose: PoseName = 'stand';
  group: ChatGroup | null = null;
  /** Walks beside this person. */
  companion: Walker | null = null;
  leads: Walker | null = null;
  prop: Prop | null = null;
  rider: Rider | null = null;
  crank: THREE.Object3D | null = null;
  /** Rides a scooter rather than a board. */
  scooter = false;
  dapTimer = 0;
  dapYaw = 0;
  waveTimer = 0;
  private waved = false;
  private timer: number;
  private stuck = 0;
  private rolled = 0;
  private clock = 0;
  private lean = 0;
  private lookFor = 0;
  private lookRest: number;
  private readonly gaze = new THREE.Vector3();
  private readonly groundAt: (x: number, z: number, y: number) => number;
  /** The same for the feet, which look further up a flight than the body steps. */
  private readonly footAt: (x: number, z: number, y: number) => number;

  constructor(
    readonly state: PedestrianState, readonly person: Person, readonly corridor: Corridor,
    readonly pace: number, private readonly random: () => number, private readonly grid: ColliderSpatialHash | null,
  ) {
    this.timer = 15 + random() * 80;
    this.lookRest = random() * 6;
    this.clock = random() * 100;
    this.groundAt = (x, z, y) => sampleWalkableElevation(x, z, this.grid ?? undefined, y + 0.55);
    this.footAt = (x, z, y) => sampleWalkableElevation(x, z, this.grid ?? undefined, y + FOOT_REACH);
  }

  /** Stands the walker at a point without any motion. */
  place(x: number, z: number, y: number, yaw: number): void {
    const b = this.body;
    b.x = x; b.z = z;
    b.y = this.groundAt(x, z, y);
    this.yaw = this.restYaw = yaw;
    b.vx = b.vz = this.speed = 0;
    this.show(0, 0);
    this.person.reset();
    this.show(1 / 60, 0);
  }

  update(dt: number, around: Surroundings, talkingTo: { mouth: number } | null): void {
    this.clock += dt;
    const { person } = this;
    this.watch(dt, around);
    person.mouth = null;
    let wanted: number | null = null;
    let yaw = this.restYaw;
    const toPlayer = around.player ? Math.atan2(around.player.x - this.body.x, around.player.z - this.body.z) : yaw;
    if (talkingTo) {
      yaw = this.activity === 'sit' || this.rider ? this.yaw : toPlayer;
      person.gaze = around.player ? this.gaze.copy(around.playerHead) : null;
      person.mouth = talkingTo.mouth;
      if (this.activity !== 'sit') person.pose = talkingTo.mouth > 0.04 ? 'talk' : this.walkPose === 'phone' ? 'stand' : this.walkPose;
      wanted = 0;
    } else if (this.dapTimer > 0) {
      this.dapTimer -= dt;
      yaw = this.rider ? this.yaw : this.dapYaw;
      if (this.activity !== 'sit') person.pose = 'dap';
      wanted = 0;
    } else if (this.activity === 'walk') {
      this.walk(dt, around);
      return;
    } else {
      wanted = 0;
      yaw = this.rest(dt, around, toPlayer);
    }
    this.speed = damp(this.speed, wanted, 7, dt);
    const turn = wrapAngle(yaw - this.yaw);
    this.yaw += clamp(turn * (1 - Math.exp(-6 * dt)), -4 * dt, 4 * dt);
    this.advance(dt, around, 0);
  }

  /** Standing, sitting and chatting. Returns the yaw to hold. */
  private rest(dt: number, around: Surroundings, toPlayer: number): number {
    const { person } = this;
    if (this.activity === 'pause') {
      person.pose = this.restPose;
      this.timer -= dt;
      if (this.timer < 0) {
        this.activity = 'walk';
        this.timer = 30 + this.random() * 90;
        this.side = (this.random() * 2 - 1) * 2;
      }
      return this.restYaw;
    }
    if (this.activity === 'post') {
      const d = around.player ? Math.hypot(around.player.x - this.body.x, around.player.z - this.body.z) : 99;
      if (d < 7 && !this.waved) { this.waved = true; this.waveTimer = 2.4; }
      if (d > 20) this.waved = false;
      this.waveTimer = Math.max(0, this.waveTimer - dt);
      person.pose = this.waveTimer > 0 ? 'wave' : 'stand';
      if (d < 14) person.gaze = this.gaze.copy(around.playerHead);
      return d < 14 ? toPlayer : this.restYaw;
    }
    if (this.activity === 'stay') person.pose = this.restPose;
    if (this.group) {
      const { members, speaker } = this.group;
      const talker = members[speaker];
      person.speaking = talker === this;
      person.pose = talker === this ? 'talk' : this.restPose;
      if (this.lookFor <= 0) {
        const other = talker === this ? members[(speaker + 1 + Math.floor(this.clock / 3) % Math.max(1, members.length - 1)) % members.length] : talker;
        if (other !== this) person.gaze = other.headPoint(this.gaze);
      }
    }
    return this.restYaw;
  }

  headPoint(out: THREE.Vector3): THREE.Vector3 {
    return out.set(this.body.x, this.body.y + this.person.height * (this.activity === 'sit' ? 0.68 : 0.93), this.body.z);
  }

  /** People glance at someone who comes close, then look away again. */
  private watch(dt: number, { player, playerHead }: Surroundings): void {
    this.lookFor -= dt;
    this.lookRest -= dt;
    if (this.lookFor > 0) { this.person.gaze = this.gaze.copy(playerHead); return; }
    this.person.gaze = null;
    if (!player || this.lookRest > 0) return;
    const dx = player.x - this.body.x, dz = player.z - this.body.z;
    if (Math.hypot(dx, dz) < 5 && Math.abs(wrapAngle(Math.atan2(dx, dz) - this.yaw)) < 1.3) {
      this.lookFor = 1 + this.random() * 1.8;
      this.lookRest = this.lookFor + 4 + this.random() * 9;
    }
  }

  private walk(dt: number, around: Surroundings): void {
    const { body, corridor, person } = this;
    const lead = this.companion;
    let pace = this.pace;
    if (lead) {
      // Keep level with the other person rather than with the clock.
      this.direction = lead.direction;
      this.side = lead.side + (lead.side > 0 ? -0.78 : 0.78);
      pace = clamp(lead.speed + (lead.along - this.along) * this.direction * 0.9, 0, this.pace * 1.35);
      if (lead.activity !== 'walk') pace = clamp((lead.along - this.along) * this.direction * 0.9, 0, this.pace);
      const talks = Math.floor(this.clock / 5) % 2 === 0;
      person.speaking = talks;
      lead.person.speaking = !talks && lead.activity === 'walk';
      if (this.lookFor <= 0 && Math.floor(this.clock / 2.5) % 2 === 0) {
        person.gaze = lead.headPoint(this.gaze);
        if (lead.lookFor <= 0) lead.person.gaze = this.headPoint(lead.gaze);
      }
    }
    person.pose = this.walkPose;
    if (!this.rider) pace *= person.gait.ease(this.pace > 2.4);

    // Where the path is beside us, and a point ahead of us to walk toward.
    corridor.point(this.along, 0, spot);
    const progress = ((body.x - spot.x) * spot.dirX + (body.z - spot.z) * spot.dirZ) * this.direction;
    const before = this.along;
    this.along = corridor.wrap(this.along + this.direction * Math.max(clamp(progress, -0.3, 1.2), this.speed * dt * 0.3));
    const end = this.direction > 0 ? corridor.to : corridor.from;
    if (Math.abs(end - this.along) < 0.8 + this.speed * 0.4 && !lead && !corridor.loop) this.turnBack();
    const ahead = corridor.wrap(this.along + this.direction * (1.5 + this.speed * 0.75));
    corridor.point(ahead, corridor.side(ahead, this.side), spot);
    let wx = spot.x - body.x, wz = spot.z - body.z;
    const far = Math.hypot(wx, wz) || 1;
    wx /= far; wz /= far;

    let slow = this.avoid(around, wx, wz);
    if (corridor.loop && around.street) slow = Math.min(slow, this.behindBus(around.street), this.beforeTurn(corridor, around.street));
    wx += steer.x; wz += steer.z;
    const turn = wrapAngle(Math.atan2(wx, wz) - this.yaw);
    const quick = this.rider ? 2.4 : 3.6;
    this.yaw += clamp(turn * (1 - Math.exp(-5 * dt)), -quick * dt, quick * dt);
    const corner = Math.max(this.rider ? 0.25 : 0.04, Math.cos(clamp(turn * 1.15, -1.55, 1.55)));
    this.speed = damp(this.speed, pace * corner * slow, this.speed > pace * slow ? 5 : 2.6, dt);

    if (!this.rider && !lead && !this.leads) {
      this.timer -= dt;
      if (this.timer < 3) this.side = clamp(this.side, -1, 1) * 9; // drift to the edge first
      if (this.timer < 0) {
        this.activity = 'pause';
        this.restPose = PAUSE_POSES[Math.floor(this.random() * PAUSE_POSES.length)];
        this.restYaw = this.yaw + (this.random() - 0.5) * 1.4;
        this.timer = 5 + this.random() * 16;
      }
    }
    this.stuck = Math.abs(this.along - before) < this.pace * dt * 0.12 ? this.stuck + dt : 0;
    if (this.stuck > 4 && !lead && !corridor.loop) { this.turnBack(); this.stuck = 0; }
    this.advance(dt, around, slow);
  }

  /** Slows down for a bus at its stop, because people step across the lane there. */
  private behindBus(street: readonly Motor[]): number {
    let slow = 1;
    for (const { x, z, yaw, reach, boarding } of street) {
      if (!boarding) continue;
      const dx = x - this.body.x, dz = z - this.body.z;
      if (Math.abs(dx) > 40 || Math.abs(dz) > 40 || Math.cos(yaw - this.yaw) < 0.6) continue;
      const sin = Math.sin(yaw), cos = Math.cos(yaw), gap = dx * sin + dz * cos - reach;
      if (gap > -1 && Math.abs(dx * cos - dz * sin) < 4) slow = Math.min(slow, clamp((gap - 1.5) / 9, 0, 1));
    }
    return slow;
  }

  /** At the end of a street lane, waits until the road is empty before crossing to the other side. */
  private beforeTurn(corridor: Corridor, street: readonly Motor[]): number {
    corridor.point(this.along, 0, bend);
    const { dirX, dirZ } = bend, bends = (metres: number) => { corridor.point(corridor.wrap(this.along + metres), 0, bend); return bend.dirX * dirX + bend.dirZ * dirZ; };
    // Only while still in the lane: once across the line, a rider keeps going.
    if (bends(6) > 0.8 || bends(1) < 0.96) return 1;
    bends(11);
    for (const { x, z, yaw, reach, speed } of street) {
      const dx = bend.x - x, dz = bend.z - z, sin = Math.sin(yaw), cos = Math.cos(yaw), gap = dx * sin + dz * cos;
      if (Math.abs(dx * cos - dz * sin) < 9 && gap > -reach - 6 && gap < reach + Math.max(9, speed * 7)) return 0;
    }
    return 1;
  }

  private turnBack(): void {
    this.direction = this.direction > 0 ? -1 : 1;
    this.side = -this.side;
  }

  /** Bends the course around anyone on a collision path. Returns a speed factor. */
  private avoid(around: Surroundings, ux: number, uz: number): number {
    const { body } = this;
    let ax = 0, az = 0, slow = 1;
    const lx = uz, lz = -ux; // left of the course
    const consider = (o: Body2D, extra: number): void => {
      const rx = o.x - body.x, rz = o.z - body.z;
      const reach = 2.4 + this.speed * 1.6;
      if (Math.abs(rx) > reach || Math.abs(rz) > reach || Math.abs(o.y - body.y) > 1.6) return;
      const front = rx * ux + rz * uz;
      if (front < -0.35) return;
      const vx = ux * this.pace - o.vx, vz = uz * this.pace - o.vz;
      const vv = vx * vx + vz * vz;
      const t = vv > 0.02 ? clamp((rx * vx + rz * vz) / vv, 0, 2.6) : 0;
      const cx = rx - vx * t, cz = rz - vz * t;
      const miss = Math.hypot(cx, cz), room = body.radius + o.radius + extra;
      if (miss >= room) return;
      const lateral = cx * lx + cz * lz;
      // Dead ahead, everyone keeps to their own right.
      const away = Math.abs(lateral) < 0.06 ? -1 : -Math.sign(lateral);
      const force = (1 - miss / room) * (1 - t / 3) * 1.9 + 0.15;
      ax += lx * away * force;
      az += lz * away * force;
      const d = Math.hypot(rx, rz);
      if (d < room + 0.35 && front > 0 && Math.abs(rx * lx + rz * lz) < room * 0.8) slow = Math.min(slow, clamp((d - room * 0.75) / 0.6, 0.12, 1));
    };
    for (const o of around.others) if (o !== body && o !== this.companion?.body && o !== this.leads?.body) consider(o, this.rider ? 0.45 : 0.22);
    if (around.player) consider(around.player, 0.4);
    const size = Math.hypot(ax, az);
    const cap = size > 1.3 ? 1.3 / size : 1;
    steer.x = ax * cap; steer.z = az * cap;
    return slow;
  }

  /** Moves the body, keeps it out of people and walls, then poses it. */
  private advance(dt: number, around: Surroundings, _slow: number): void {
    const { body } = this;
    const x0 = body.x, z0 = body.z;
    body.x += Math.sin(this.yaw) * this.speed * dt;
    body.z += Math.cos(this.yaw) * this.speed * dt;
    const fixed = this.activity === 'sit' || this.activity === 'chat' || this.activity === 'post' || this.activity === 'stay';
    body.fixed = fixed;
    if (!fixed) {
      let px = 0, pz = 0;
      const apart = (o: Body2D): void => {
        const rx = body.x - o.x, rz = body.z - o.z;
        const d = Math.hypot(rx, rz), room = (body.radius + o.radius) * 0.86;
        if (d >= room || Math.abs(o.y - body.y) > 1.6) return;
        const k = (room - d) * (o.fixed ? 1 : 0.55) / (d || 1);
        px += (rx || 0.01) * k; pz += rz * k;
      };
      for (const o of around.others) if (o !== body) apart(o);
      if (around.player) apart(around.player);
      const size = Math.hypot(px, pz), most = 1.5 * dt;
      if (size > most) { px *= most / size; pz *= most / size; }
      body.x += px; body.z += pz;
      if (around.grid && wallPush(around.grid, body.x, body.y, body.z, 0.34, push)) { body.x += push.x; body.z += push.z; }
    }
    body.vx = (body.x - x0) / dt;
    body.vz = (body.z - z0) / dt;
    if (!fixed) {
      const ground = this.groundAt(body.x, body.z, body.y);
      body.y = Math.abs(ground - body.y) > 1.5 ? ground : damp(body.y, ground, this.rider ? 30 : 16, dt);
    }
    this.show(dt, Math.hypot(body.x - x0, body.z - z0) / dt);
  }

  private show(dt: number, speed: number): void {
    const { body, state, person } = this;
    if (this.rider && dt > 0) {
      this.rolled += speed * dt;
      const motion = { speed, rolled: this.rolled, time: this.clock, lean: this.lean, grounded: true, vertical: 0 };
      if (this.crank) { this.rider.bicycle(motion); this.crank.rotation.x = this.rolled / 0.92; }
      else if (this.scooter) this.rider.scooter(motion);
      else this.rider.skateboard(dt, motion, true);
      for (const wheel of this.prop!.wheels) wheel.rotation.x += (speed * dt) / this.prop!.wheelRadius;
    }
    person.update(dt, body.x, body.y, body.z, this.yaw, this.footAt);
    state.position.x = body.x;
    state.position.y = body.y;
    state.position.z = body.z;
    state.yaw = this.yaw;
    state.speedMps = speed;
  }

  dap(player: WorldCoord): void {
    this.dapYaw = Math.atan2(player.x - this.body.x, player.z - this.body.z);
    this.dapTimer = 0.72;
  }
}

const steer = { x: 0, z: 0 };
