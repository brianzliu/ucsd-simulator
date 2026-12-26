/** One train or bus: its sections on the line, its doors and its driving. */
import * as THREE from 'three';
import type { TrafficVehicleState } from '../../types/game';
import { type Body, BUS_FLOOR, busAxle, busBody, CAB_AT, CAR_REACH, FRONT_AXLE, REAR_AXLE, type Seat, TRAIN_FLOOR, trainBodies, WHEEL } from './bodies';
import { finishes, LedSign } from './coachwork';
import type { Line, Stop } from './lines';

const DOOR_SECONDS = 1.3;
/** How long the doors stay open. */
export const DWELL = { trolley: 15, bus: 8 };
/** Distance from the player within which a cabin is furnished. */
const CABIN_METERS = 95;

let farGlass: THREE.Material | null = null;
let axle: THREE.BufferGeometry | null = null;
let bus: Body | null = null;

export class Section {
  readonly group = new THREE.Group();
  readonly seats: readonly Seat[];
  readonly driver: Seat | null;
  /** Middles of the doors on the right-hand side. */
  readonly doors: readonly number[];
  private readonly glass: THREE.Mesh[] = [];
  private readonly furnishings: THREE.Object3D[] = [];
  private readonly leaves: Array<{ mesh: THREE.Mesh; side: 1 | -1; way: 1 | -1 }> = [];

  /** `offset` is how far ahead of the vehicle's middle it sits, and `flip` turns it to face backwards. */
  constructor(readonly body: Body, readonly offset: number, readonly flip = false) {
    const skin = finishes(), shell = new THREE.Group(), sign = flip ? -1 : 1;
    shell.rotation.y = flip ? Math.PI : 0;
    this.group.add(shell);
    for (const { geometry, finish, near } of body.parts) {
      const mesh = new THREE.Mesh(geometry, skin[finish]);
      mesh.castShadow = finish === 'paint';
      mesh.receiveShadow = finish === 'paint' || finish === 'cabin';
      if (finish === 'glass') { this.glass.push(mesh); mesh.renderOrder = 2; }
      if (near) this.furnishings.push(mesh);
      shell.add(mesh);
    }
    for (const { geometry, side, way } of body.leaves) {
      const mesh = new THREE.Mesh(geometry, skin.door);
      mesh.renderOrder = 1;
      this.leaves.push({ mesh, side, way });
      shell.add(mesh);
    }
    if (body.decals) shell.add(new THREE.Mesh(body.decals.geometry, body.decals.material));
    const turned = (seat: Seat): Seat => (flip ? { x: -seat.x, y: seat.y, z: -seat.z, yaw: seat.yaw + Math.PI } : seat);
    this.seats = body.seats.map(turned);
    this.driver = body.driver && turned(body.driver);
    this.doors = body.doors.filter(({ side }) => side * sign < 0).map(({ from, to }) => sign * (from + to) / 2);
  }
  /** Height of the floor under someone walking inside. The gangway of a train is lower than the plinths of its seats. */
  floorAt(x: number, z: number): number {
    if (this.body.half.z < 5.5) return Math.abs(x) > 0.3 && this.seats.some((seat) => Math.abs(seat.z - z) < 0.4) ? TRAIN_FLOOR + 0.1 : TRAIN_FLOOR;
    return z < -2.33 ? 0.76 : z < -2.05 ? 0.57 : BUS_FLOOR;
  }
  /** Something only worth drawing from close by. */
  furnish(object: THREE.Object3D): void { this.furnishings.push(object); this.group.add(object); }
  detail(near: boolean): void {
    farGlass ??= new THREE.MeshStandardMaterial({ color: 0x1b262b, roughness: 0.1, metalness: 0.4, envMap: (finishes().glass as THREE.MeshStandardMaterial).envMap, envMapIntensity: 0.8 });
    for (const object of this.furnishings) object.visible = near;
    for (const mesh of this.glass) mesh.material = near ? finishes().glass : farGlass;
  }
  open(share: number): void {
    const right = this.flip ? 1 : -1, t = share * share * (3 - 2 * share);
    for (const { mesh, side, way } of this.leaves) if (side === right) mesh.position.set(side * 0.07 * Math.min(1, share * 5), 0, way * 0.61 * t);
  }
}

export class Vehicle {
  readonly group = new THREE.Group();
  readonly sections: Section[] = [];
  readonly state: TrafficVehicleState;
  /** Middle to tip. */
  readonly reach: number;
  speed = 0;
  /** How far the doors are open, from 0 to 1. */
  doors = 0;
  /** Index of the stop it stands at or is heading for. */
  next = 0;
  /** Seconds since it halted at a stop, or null on the move. */
  halted: number | null = null;
  /** Someone on board has asked to get off at the stop ahead, which lights the sign. */
  requested = false;
  /** Someone at the stop ahead wants to get on. */
  hailed = false;
  /** Counts the legs between stops, so each gets its own passengers. */
  leg = 0;
  private leaving = false;
  /** True for the one step in which the doors start to close. */
  closing = false;
  private readonly wheels: THREE.Mesh[] = [];
  private readonly inside: LedSign;
  private readonly outside: LedSign;
  private readonly plea: LedSign | null = null;
  private near: boolean | null = null;

  constructor(readonly line: Line, serial: number, public d: number) {
    const trolley = line.kind === 'trolley';
    this.group.name = `${line.id}_${serial}`;
    this.inside = new LedSign('', '#ffb13b', 8);
    this.outside = new LedSign(line.sign, '#ffab2e', trolley ? 7 : 5.5);
    if (trolley) {
      const { front, rear, coupled, centre } = trainBodies(), car = CAR_REACH + 0.22;
      this.reach = car + CAR_REACH;
      this.sections.push(new Section(front, car + CAB_AT), new Section(centre, car), new Section(coupled, car - CAB_AT, true),
        new Section(coupled, -car + CAB_AT), new Section(centre, -car, true), new Section(rear, -car - CAB_AT, true));
      for (const section of this.sections) {
        if (section.body.driver) {
          const way = section.flip ? -1 : 1;
          section.furnish(this.inside.panel(1.15, [0, 2.6, way * 2.915], section.flip ? 0 : Math.PI));
        }
      }
      for (const [section, way] of [[this.sections[0], 1], [this.sections[5], -1]] as const) {
        const panel = this.outside.panel(1.45, [0, 2.615, way * 4.965], way > 0 ? 0 : Math.PI);
        panel.rotation.set(-0.52, way > 0 ? 0 : Math.PI, 0, 'YXZ');
        section.group.add(panel);
      }
    } else {
      this.reach = 6.1;
      const section = new Section(bus ??= busBody(), 0);
      this.sections.push(section);
      section.furnish(this.inside.panel(1.2, [0, 2.54, 4.27], Math.PI));
      this.plea = new LedSign('', '#ff4a35', 9);
      section.furnish(this.plea.panel(1.2, [0, 2.38, 4.27], Math.PI));
      section.group.add(this.outside.panel(1.35, [0, 2.53, 5.965], 0));
      const turn = -Math.PI / 2;
      section.group.add(this.outside.panel(0.8, [-1.285, 2.4 - 0.13, 3.0], turn));
      axle ??= busAxle();
      for (const z of [FRONT_AXLE, REAR_AXLE]) {
        const wheel = new THREE.Mesh(axle, finishes().paint);
        wheel.position.set(0, WHEEL, z);
        wheel.castShadow = true;
        this.wheels.push(wheel);
        section.group.add(wheel);
      }
    }
    for (const { group } of this.sections) this.group.add(group);
    this.state = {
      id: this.group.name, kind: trolley ? 'blue_line_trolley' : 'campus_shuttle', routeIndex: 0, segmentT: 0, speedMps: 0,
      position: { x: 0, y: 0, z: 0 }, yaw: 0, color: trolley ? 0xb00f1c : 0xf2c400,
    };
    this.head(d);
    this.place();
  }

  get stop(): Stop { return this.line.stops[this.next]; }
  /** The last stop before the line leaves the map. */
  get last(): boolean { return !this.line.loop && this.next === this.line.stops.length - 1; }
  /** Metres to the stop ahead. */
  get remaining(): number { return this.away(this.stop); }
  away({ at }: Stop): number {
    const left = at - this.d;
    return this.line.loop && left < -0.5 ? left + this.line.length : left;
  }
  /** Whether it will pull in at the stop ahead. Trains always do; a bus only for someone. */
  get calling(): boolean { return this.line.kind === 'trolley' || this.requested || this.hailed; }
  /** Whether there is still room to brake for the stop ahead. */
  get canCall(): boolean { return this.halted === null && this.remaining > this.speed ** 2 / (2 * this.line.brake * 0.7) + 6; }
  /** The first stop at which it can let someone off. */
  get exit(): Stop {
    const { stops } = this.line;
    return this.calling && this.halted === null || this.canCall ? this.stop : stops[(this.next + 1) % stops.length];
  }
  /** Asks for the stop ahead. Returns whether that lit the sign. */
  request(): boolean {
    if (this.requested || !this.canCall) return false;
    this.requested = true;
    this.plea?.write('STOP REQUESTED');
    return true;
  }
  private begin(): void {
    this.leg++;
    this.requested = this.hailed = false;
    this.plea?.write('');
    this.announce();
  }

  /** Seconds until it pulls in at a stop, given that it may be held up at the ones before. */
  due(stop: Stop): number {
    const { line, d } = this;
    if (this.halted !== null && !this.leaving && stop === this.stop) return 0;
    const wraps = stop.at - d < (this.halted !== null && stop === this.stop ? 0.5 : -0.5);
    // Braking to a halt, the doors and pulling away again.
    const pause = line.kind === 'trolley' ? DWELL.trolley + 15 : (DWELL.bus + 11) * 0.55;
    const from = (halt: Stop): number => (halt.at - d + (halt.at - d < (this.halted !== null && halt === this.stop ? 0.5 : -0.5) ? line.length : 0));
    const between = line.stops.filter((halt) => halt !== stop && from(halt) < from(stop)).length;
    const driving = line.run(stop.at) - line.run(d) + (wraps ? line.run(line.length) + (line.loop ? 0 : 2 * this.reach / 15) : 0);
    const here = this.halted !== null ? Math.max(0, DWELL[line.kind] - this.halted) + 6 : 0;
    return Math.max(0, driving) + between * pause + here + (driving > 8 ? 4 : 0);
  }

  /** Puts it down somewhere else on its line. */
  head(d: number): void {
    const { line } = this;
    this.d = d;
    this.halted = null;
    this.doors = 0;
    const ahead = line.stops.findIndex(({ at }) => at > d + 0.5);
    this.next = Math.max(0, ahead);
    this.begin();
  }

  /** Drives for `dt` seconds with `free` metres of clear road ahead. `held` keeps the doors open. */
  drive(dt: number, free: number, dwell: number, held: boolean): 'arrived' | 'left' | null {
    const { line } = this;
    this.closing = false;
    if (this.halted !== null) {
      this.halted += dt;
      this.speed = 0;
      if (!this.leaving && this.halted > dwell && !held) this.leaving = this.closing = true;
      this.doors = Math.min(1, Math.max(0, this.doors + (this.leaving ? -dt : this.halted > 0.5 ? dt : 0) / DOOR_SECONDS));
      if (!this.leaving || this.doors > 0) return null;
      this.halted = null;
      this.leaving = false;
      this.next = (this.next + 1) % line.stops.length;
      this.begin();
      return 'left';
    }
    // Past its last stop a train runs off the map at line speed.
    const done = !line.loop && this.d > line.stops[line.stops.length - 1].at + 0.5, remaining = done ? Infinity : this.remaining;
    const pull = this.calling ? Math.max(0.3, Math.sqrt(2 * line.brake * 0.82 * Math.max(0, remaining - 0.05))) : Infinity;
    const wanted = Math.min(line.limit(this.d), pull, Math.sqrt(2 * line.brake * 0.8 * Math.max(0, free - 2.5)));
    this.speed = Math.max(0, this.speed + Math.min(line.accel * dt, Math.max(-line.brake * 1.7 * dt, wanted - this.speed)));
    const step = this.speed * dt;
    if (remaining >= 0 && step >= remaining - 0.01 && !this.calling) {
      this.next = (this.next + 1) % line.stops.length;
      this.begin();
    } else if (remaining >= 0 && step >= remaining - 0.01) {
      this.d = this.stop.at;
      this.halted = 0;
      this.speed = 0;
      return 'arrived';
    }
    this.d += step;
    if (line.loop) this.d %= line.length;
    else if (this.d > line.length + this.reach) this.head(-this.reach);
    return null;
  }

  private announce(): void {
    this.inside.write(`Next stop: ${this.stop.name}`);
  }

  place(): void {
    const { line } = this;
    for (const { group, offset } of this.sections) {
      const [ahead, behind] = line.kind === 'bus' ? [FRONT_AXLE, REAR_AXLE] : [3, -3];
      const a = line.sample(this.d + offset + ahead), b = line.sample(this.d + offset + behind), t = -behind / (ahead - behind);
      const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
      group.position.set(b.x + dx * t, b.y + dy * t, b.z + dz * t);
      group.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0, 'YXZ');
      const at = this.d + offset;
      group.visible = line.loop || (at > 0 && at < line.length);
    }
    const middle = line.sample(this.d);
    this.state.position.x = middle.x;
    this.state.position.y = middle.y;
    this.state.position.z = middle.z;
    this.state.yaw = Math.atan2(middle.tx, middle.tz);
    this.state.speedMps = this.speed;
    this.group.updateMatrixWorld();
  }

  show(dt: number, distance: number, viewMeters: number): void {
    this.group.visible = distance - this.reach < viewMeters;
    if (!this.group.visible) return;
    const near = distance - this.reach < CABIN_METERS;
    if (near !== this.near) for (const section of this.sections) section.detail(near);
    this.near = near;
    for (const section of this.sections) section.open(this.doors);
    for (const wheel of this.wheels) wheel.rotation.x += this.speed * dt / WHEEL;
  }

  dispose(): void { this.inside.dispose(); this.outside.dispose(); this.plea?.dispose(); }
}
