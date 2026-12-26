/** A player on a field: runs, turns, jumps, strikes and catches, and can be stopped for a talk. */
import * as THREE from 'three';
import { Bystander } from '../../game/bystanders';
import { bone } from '../../game/people/body';
import { Motion, type MoveName, type StanceName } from '../../game/people/moves';
import { Person } from '../../game/people/person';
import type { PoseName } from '../../game/people/poses';
import { clamp, wrapAngle } from '../../game/people/quat';
import type { Look } from '../../game/people/wardrobe';
import type { LocalKind } from '../../types/game';
import { showAt, unpickable } from '../coast/cast';

/** A point of the field: u to the side, v along it, h above the ground. */
export interface Spot { u: number; v: number }
export interface Point extends Spot { h: number }

/** A flat frame laid on the ground. `yaw` is the world heading of +v; +u is then to the left of it. */
export class Field {
  private readonly c: number;
  private readonly s: number;
  private readonly heights = new Map<number, number>();

  constructor(readonly x: number, readonly z: number, readonly yaw: number, private readonly sample: (x: number, z: number) => number) {
    this.c = Math.cos(yaw); this.s = Math.sin(yaw);
  }

  worldX(u: number, v: number): number { return this.x + u * this.c + v * this.s; }
  worldZ(u: number, v: number): number { return this.z - u * this.s + v * this.c; }
  local(x: number, z: number): Spot { const dx = x - this.x, dz = z - this.z; return { u: dx * this.c - dz * this.s, v: dx * this.s + dz * this.c }; }

  /** Ground height in the world, remembered every metre and a half and straight in between. */
  readonly ground = (x: number, z: number): number => {
    const i = x / 1.5, j = z / 1.5, a = Math.floor(i), b = Math.floor(j), fi = i - a, fj = j - b;
    const at = (p: number, q: number): number => {
      const key = p * 100003 + q;
      let y = this.heights.get(key);
      if (y === undefined) this.heights.set(key, y = this.sample(p * 1.5, q * 1.5));
      return y;
    };
    return (at(a, b) * (1 - fi) + at(a + 1, b) * fi) * (1 - fj) + (at(a, b + 1) * (1 - fi) + at(a + 1, b + 1) * fi) * fj;
  };
  floor(u: number, v: number): number { return this.ground(this.worldX(u, v), this.worldZ(u, v)); }
}

export interface AthleteSpec {
  id: string; look: Look; kind: LocalKind; at: Spot;
  heading?: number;
  /** Metres per second flat out. */
  fast?: number;
  left?: boolean;
  pose?: PoseName; seat?: number;
  /** Height of what they stand on over the ground. */
  lift?: number;
}

const GRAVITY = 9.81;

export class Athlete {
  person: Person | null = null;
  who: Bystander | null = null;
  readonly motion: Motion;
  u: number; v: number;
  /** Heading in the frame of the field: 0 looks along +v. */
  heading: number;
  du = 0; dv = 0;
  h = 0;
  private climb = 0;
  private goal: Spot | null = null;
  private pace = 0;
  /** What they watch and turn towards when not running flat out. */
  watch: Spot | null = null;
  /** Keeps facing this way, for a stance at the plate or a throw. */
  fixed: number | null = null;
  pose: PoseName;
  /** Seconds until the next picture, kept by the game. */
  due = Math.random() * 0.1;
  /** Something swung with the hands, or worn. */
  tool: THREE.Object3D | null = null;
  worn: { object: THREE.Object3D; bone: string; x: number; y: number; z: number }[] = [];
  readonly fast: number;
  tired = 0;
  /** Held in the air by others, so gravity waits. */
  borne = false;

  constructor(readonly field: Field, readonly spec: AthleteSpec) {
    this.u = spec.at.u; this.v = spec.at.v;
    this.heading = spec.heading ?? 0;
    this.fast = spec.fast ?? 6.2;
    this.pose = spec.pose ?? 'stand';
    this.motion = new Motion(1, spec.left);
  }

  get speed(): number { return Math.hypot(this.du, this.dv); }
  get talking(): boolean { return this.who?.talking ?? false; }
  get airborne(): boolean { return this.h > 0 || this.climb > 0; }
  distance(p: Spot): number { return Math.hypot(p.u - this.u, p.v - this.v); }

  /** Makes the body, once somebody is near enough to see it. */
  embody(parent: THREE.Object3D): void {
    const { spec } = this, person = this.person = unpickable(new Person(spec.id, { bag: null, headphones: null, ...spec.look }));
    person.pose = this.pose;
    if (spec.seat !== undefined) person.sit(spec.seat);
    (this.motion as { size: number }).size = person.body.template.height / 1.75;
    person.motion = this.motion;
    this.who = new Bystander(spec.id, spec.kind, person, this.pose, spec.seat);
    parent.add(person.group);
    if (this.tool) person.body.mesh.add(this.tool);
    this.draw(0.3);
  }

  go(u: number, v: number, pace = this.fast): void { this.goal = this.target; this.target.u = u; this.target.v = v; this.pace = Math.min(pace, this.fast); }
  private readonly target: Spot = { u: 0, v: 0 };
  stay(): void { this.goal = null; }
  arrived(within = 0.4): boolean { return !this.goal || this.distance(this.goal) < within; }

  play(name: MoveName, options?: Parameters<Motion['play']>[1]): number { return this.motion.play(name, options); }
  hold(name: StanceName | null): void { this.motion.hold(name); }
  jump(height: number): void { if (!this.airborne) this.climb = Math.sqrt(2 * GRAVITY * height); }

  step(dt: number): void {
    let wu = 0, wv = 0;
    if (this.goal && !this.talking) {
      const du = this.goal.u - this.u, dv = this.goal.v - this.v, d = Math.hypot(du, dv);
      if (d > 0.08) { const pace = Math.min(this.pace, Math.sqrt(2 * 5 * d), d * 4); wu = du / d * pace; wv = dv / d * pace; }
    }
    const cu = wu - this.du, cv = wv - this.dv, change = Math.hypot(cu, cv), most = (this.airborne ? 1 : 8) * dt, k = change > most ? most / change : 1;
    this.du += cu * k; this.dv += cv * k;
    this.u += this.du * dt; this.v += this.dv * dt;
    if (this.airborne && !this.borne) {
      this.h += this.climb * dt - GRAVITY / 2 * dt * dt;
      this.climb -= GRAVITY * dt;
      if (this.h <= 0) { this.h = 0; this.climb = 0; }
    }
    const { speed } = this;
    let want = this.heading;
    if (this.fixed !== null) want = this.fixed;
    else if (speed > 2.6 || (speed > 0.5 && !this.watch)) want = Math.atan2(this.du, this.dv);
    else if (this.watch && this.distance(this.watch) > 0.3) want = Math.atan2(this.watch.u - this.u, this.watch.v - this.v);
    this.heading = wrapAngle(this.heading + clamp(wrapAngle(want - this.heading) * 12, -9, 9) * dt);
    this.motion.update(dt);
  }

  /** Shows the body where it now is. */
  draw(dt: number): void {
    const { person, who, field } = this;
    if (!person || !who) return;
    const x = field.worldX(this.u, this.v), z = field.worldZ(this.u, this.v), y = field.ground(x, z) + this.h + (this.spec.lift ?? 0);
    const yaw = who.face(dt, x, y, z, field.yaw + this.heading);
    if (!who.talking) person.pose = this.pose;
    person.update(dt, x, y, z, yaw, field.ground, this.h > 0.02);
    if (this.tool) this.motion.place(this.tool, person.body.at, bone(this.motion.left ? 'handL' : 'handR') * 3);
    for (const w of this.worn) person.attach(w.object, w.bone, w.x, w.y, w.z);
  }

  /** Where a hand is, in the frame of the field. */
  hand(side: 'L' | 'R', reach = 0.09): Point {
    const { person } = this;
    let x = side === 'L' ? 0.25 : -0.25, y = 1, z = 0.35;
    if (person) {
      const i = bone('hand' + side) * 3, f = bone('fingers' + side) * 3, { at, mesh } = person.body, k = mesh.scale.x;
      x = (at[i] + (at[f] - at[i]) / 0.09 * reach) * k; y = (at[i + 1] + (at[f + 1] - at[i + 1]) / 0.09 * reach) * k; z = (at[i + 2] + (at[f + 2] - at[i + 2]) / 0.09 * reach) * k;
    }
    return this.ahead(x, y, z);
  }

  /** A point given in body space, in the frame of the field. */
  ahead(x: number, y: number, z: number): Point {
    const c = Math.cos(this.heading), s = Math.sin(this.heading);
    return { u: this.u + x * c + z * s, v: this.v - x * s + z * c, h: this.h + y };
  }

  show(distance: number): void { if (this.person) showAt(this.person, distance); }

  dispose(): void { this.who?.leave(); this.person?.dispose(); }
}

/** Walks off by way of a corner that keeps clear of the stands, and on through the door. */
export function walkOff(a: Athlete, corner: Spot, door: Spot, pace: number): void {
  if (a.v < corner.v - 0.7) a.go(corner.u, corner.v, pace); else a.go(door.u, door.v + (a.distance(door) < 1.5 || a.v > door.v ? 4 : 0), pace);
}
/** Still beyond the corner on the way back. */
export function walkOn(a: Athlete, corner: Spot, pace: number): boolean {
  if (a.v < corner.v + 0.6) return false;
  a.go(corner.u, corner.v, pace);
  return true;
}

/** A ball under gravity that bounces, rolls and rests, or sits in somebody's hands. */
export class Ball implements Point {
  u = 0; v = 0; h = 0;
  du = 0; dv = 0; dh = 0;
  held = false;
  readonly mesh: THREE.Object3D;
  private readonly spin = new THREE.Vector3(1, 0, 0);

  constructor(private readonly field: Field, readonly radius: number, look: THREE.Object3D | THREE.Material, private readonly bounce = 0.6, private readonly drag = 1.6) {
    this.mesh = look instanceof THREE.Object3D ? look : new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 10), look);
    this.mesh.traverse((o) => { o.castShadow = true; o.raycast = () => {}; });
    this.h = radius;
  }

  get speed(): number { return Math.hypot(this.du, this.dv); }

  /** Sends it so that it arrives at the point after `time` seconds. */
  send(to: Point, time: number): void {
    this.held = false;
    this.du = (to.u - this.u) / time; this.dv = (to.v - this.v) / time;
    this.dh = (to.h - this.h) / time + GRAVITY / 2 * time;
  }
  /** Rolls it along the ground so that it is still moving at `end` metres per second there. */
  roll(to: Spot, end: number): void {
    const du = to.u - this.u, dv = to.v - this.v, d = Math.hypot(du, dv) || 1, speed = Math.sqrt(end * end + 2 * this.drag * d);
    this.held = false;
    this.du = du / d * speed; this.dv = dv / d * speed; this.dh = 0;
  }
  carry(p: Point): void { this.held = true; this.u = p.u; this.v = p.v; this.h = p.h; this.du = this.dv = this.dh = 0; }
  stop(): void { this.du = this.dv = this.dh = 0; }

  /** Seconds until it comes down to this height, or 0 when it is there already. */
  falls(to: number): number {
    const under = this.dh * this.dh + 2 * GRAVITY * (this.h - to);
    return under < 0 ? 0 : Math.max(0, (this.dh + Math.sqrt(under)) / GRAVITY);
  }
  /** Where it will be shortly. Rolling slows it down. */
  after(t: number): Spot {
    const { speed } = this;
    if (this.h > this.radius + 0.1 || Math.abs(this.dh) > 0.4) return { u: this.u + this.du * t, v: this.v + this.dv * t };
    const s = Math.min(t, speed / this.drag), k = speed > 0.01 ? (speed * s - this.drag / 2 * s * s) / speed : 0;
    return { u: this.u + this.du * k, v: this.v + this.dv * k };
  }

  step(dt: number): void {
    if (this.held) return;
    this.u += this.du * dt; this.v += this.dv * dt;
    this.h += this.dh * dt - GRAVITY / 2 * dt * dt;
    this.dh -= GRAVITY * dt;
    if (this.h < this.radius) {
      this.h = this.radius;
      if (this.dh < -0.9) { this.dh *= -this.bounce; this.du *= 0.82; this.dv *= 0.82; } else this.dh = 0;
      const { speed } = this, slow = Math.max(0, speed - this.drag * dt);
      if (speed > 0) { this.du *= slow / speed; this.dv *= slow / speed; }
    }
  }

  draw(dt: number, lift = 0): void {
    const { field, mesh } = this, x = field.worldX(this.u, this.v), z = field.worldZ(this.u, this.v), wx = this.du * Math.cos(field.yaw) + this.dv * Math.sin(field.yaw), wz = -this.du * Math.sin(field.yaw) + this.dv * Math.cos(field.yaw);
    mesh.position.set(x, field.ground(x, z) + this.h + lift, z);
    const speed = Math.hypot(wx, wz);
    if (speed > 0.05 && !this.held) mesh.rotateOnWorldAxis(this.spin.set(wz / speed, 0, -wx / speed), Math.min(speed / this.radius, 24) * dt);
  }
}
