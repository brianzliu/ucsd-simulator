/** Getting on, riding and getting off, with the view from the seat. */
import * as THREE from 'three';
import type { ColliderBox, WorldCoord } from '../../types/world';
import { sampleElevation } from '../../world/terrain';
import { isTouch } from '../../ui/touch';
import type { FollowCameraController } from '../camera';
import { sampleWalkableElevation } from '../physics';
import type { StudentController } from '../player';
import { SEAT_M, type Seat } from './bodies';
import { minutesText } from './boards';
import type { Boarding, Transit } from './transit';
import type { Section, Vehicle } from './vehicle';

const EYES_M = 1.19;
const SEAT_FOV = 72;

export interface RiderGame {
  transit: Transit;
  player: StudentController;
  camera: THREE.PerspectiveCamera;
  cameraController: FollowCameraController;
  colliders: ColliderBox[];
  /** Where the prompts go. */
  prompts: HTMLElement;
  /** Why the player may not leave right now, or null. */
  refusal(): string | null;
  toast(title: string, text: string): void;
}

const waitText = (seconds: number): string => (seconds < 40 ? 'is arriving' : `in ${minutesText(seconds)}`);

export class TransitRider {
  private vehicle: Vehicle | null = null;
  private section: Section | null = null;
  private seat: Seat | null = null;
  private outside = false;
  /** Set once the player has asked to get off. */
  private leaving = false;
  private heading = 0;
  private door: Boarding | null = null;
  private held = false;
  private shown = '';
  private readonly strip = document.createElement('div');
  private readonly keys = document.createElement('div');
  private readonly eye = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  private readonly turn = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(private readonly game: RiderGame) {
    this.strip.className = 'ride-strip';
    this.strip.setAttribute('role', 'status');
    this.keys.className = 'key-prompt';
    game.prompts.append(this.strip, this.keys);
    window.addEventListener('keydown', this.onKey);
  }

  get riding(): boolean { return this.vehicle !== null; }

  private readonly onKey = (e: KeyboardEvent): void => {
    if (this.held || e.repeat || /^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement | null)?.tagName ?? '')) return;
    if (!this.vehicle) {
      if (e.code === 'KeyF' && this.door) this.getOn(this.door);
      return;
    }
    if (e.code === 'KeyF') {
      this.leaving = !this.leaving;
      if (this.leaving && this.vehicle.doors > 0.6) this.getOff();
    } else if (e.code === 'KeyC') this.setOutside(!this.outside);
    else if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.move(-1);
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') this.move(1);
  };

  private getOn({ vehicle, section, door }: Boarding): void {
    const { transit, cameraController } = this.game, why = this.game.refusal();
    if (why) { this.game.toast('Not right now', why); return; }
    // A window seat that faces forward, near the door. In a bus the wheel houses block the view from the first row.
    const from = vehicle.line.kind === 'bus' ? Math.min(door, 1.4) : door;
    const score = ({ x, z, yaw }: Seat): number => Math.abs(z - from) + (Math.abs(x) > 0.9 ? 0 : 4) + (Math.cos(yaw) > 0 ? 0 : 3);
    const free = section.seats.filter((seat) => !transit.passengers.taken(seat));
    const seat = (free.length ? free : [...section.seats]).sort((a, b) => score(a) - score(b))[0];
    this.vehicle = transit.ridden = vehicle;
    this.door = null;
    this.leaving = false;
    cameraController.setRiding(true);
    this.take(section, seat);
    this.setOutside(false);
    this.game.toast(vehicle.line.title, `Next stop: ${vehicle.line.stops[(vehicle.next + 1) % vehicle.line.stops.length].name}`);
  }

  private take(section: Section, seat: Seat): void {
    this.section = section;
    this.seat = seat;
    this.game.transit.passengers.yield(seat);
    this.game.player.board(section.group, seat, SEAT_M);
    section.group.updateWorldMatrix(true, false);
    this.heading = section.group.rotation.y;
    // Look ahead and a little out of the window.
    this.game.cameraController.setOrbitView(this.heading + seat.yaw + Math.PI + Math.sign(seat.x) * (Math.cos(seat.yaw) > 0 ? 0.42 : -0.42), 0.04);
  }

  private move(by: 1 | -1): void {
    const { vehicle, seat } = this;
    if (!vehicle || !seat) return;
    const seats = vehicle.sections.flatMap((section) => section.seats.map((one) => ({ section, one })));
    let i = seats.findIndex(({ one }) => one === seat);
    do i = (i + by + seats.length) % seats.length; while (seats[i].one !== seat && this.game.transit.passengers.taken(seats[i].one));
    this.take(seats[i].section, seats[i].one);
  }

  private setOutside(outside: boolean): void {
    const { camera, cameraController, player } = this.game;
    this.outside = outside;
    player.getMesh().visible = outside;
    camera.fov = outside ? 60 : SEAT_FOV;
    camera.updateProjectionMatrix();
    if (outside) cameraController.setOrbitView(this.heading + Math.PI + 0.7, 0.2);
    else if (this.seat) cameraController.setOrbitView(this.heading + this.seat.yaw + Math.PI, 0.04);
  }

  private getOff(): void {
    const { vehicle, section, seat } = this;
    if (!vehicle || !section || !seat) return;
    const { player, cameraController, colliders, transit } = this.game;
    const exits = vehicle.sections.flatMap((one) => one.doors.map((door) => ({ one, door, far: Math.abs(one.offset + door - section.offset - seat.z) })));
    const { one, door } = exits.sort((a, b) => a.far - b.far)[0];
    const floor = one.group.localToWorld(new THREE.Vector3(0, one.seats[0].y, door)).y;
    const at = one.group.localToWorld(new THREE.Vector3(-one.body.half.x - 1.05, 0.4, door));
    const spot: WorldCoord = { x: at.x, y: sampleWalkableElevation(at.x, at.z, colliders, floor + 0.35), z: at.z };
    const yaw = one.group.rotation.y;
    this.end();
    player.alight(spot, yaw, colliders);
    transit.ridden = null;
    // Look along the platform or kerb: behind the player there is a wall of paint.
    cameraController.setOrbitView(yaw + Math.PI, 0.2);
    cameraController.snapToTarget(player.getState().position);
  }

  private end(): void {
    this.vehicle = this.section = this.seat = null;
    this.game.transit.ridden = null;
    this.game.cameraController.setRiding(false);
  }

  /** Leaves at once, for a jump to somewhere else on the campus. */
  abandon(): void {
    if (!this.vehicle) return;
    const { player, colliders } = this.game;
    this.end();
    player.alight({ ...player.getState().position }, player.getState().yaw, colliders);
  }

  /** Call after the traffic has moved. `held` is true while a menu or conversation is open. */
  update(dt: number, held: boolean): void {
    this.held = held;
    const { transit, player } = this.game, state = player.getState();
    if (!this.vehicle || !this.section || !this.seat) {
      if (state.mode !== 'jetpack' || state.grounded) transit.keepOut(state.position);
      this.door = held ? null : transit.boarding(state.position);
      if (this.door) state.nearbyPortal = null;
      if (!held) transit.keepInView(state.position, this.game.camera);
      this.tellOutside(held);
      return;
    }
    const { vehicle, section, seat } = this, { group } = section;
    const change = group.rotation.y - this.heading;
    this.heading = group.rotation.y;
    const { cameraController } = this.game;
    cameraController.setOrbitView(cameraController.getYaw() + Math.atan2(Math.sin(change), Math.cos(change)));
    player.carry(dt, group.localToWorld(this.eye.set(seat.x, seat.y, seat.z)), this.heading + seat.yaw);
    this.look();
    if (this.leaving && vehicle.line.kind === 'bus') transit.ring(vehicle, state.position);
    if (vehicle.doors > 0.95 && (this.leaving || (vehicle.last && vehicle.halted !== null && vehicle.halted > 3))) {
      if (!this.leaving) this.game.toast('Last stop on this map', vehicle.stop.name);
      this.getOff();
      return;
    }
    this.tellInside(vehicle, held);
  }

  private look(): void {
    const { camera, cameraController } = this.game, { section, seat, vehicle } = this;
    if (!section || !seat || !vehicle) return;
    const yaw = cameraController.getYaw(), pitch = cameraController.getPitch();
    if (!this.outside) {
      section.group.localToWorld(camera.position.set(seat.x * 0.97, seat.y + EYES_M, seat.z + Math.cos(seat.yaw) * 0.1));
      camera.quaternion.setFromEuler(this.turn.set(-pitch, yaw, 0));
      return;
    }
    const far = vehicle.line.kind === 'bus' ? 13 : 19, flat = Math.cos(pitch) * far;
    section.group.localToWorld(this.aim.set(0, 2.2, 0));
    camera.position.set(this.aim.x + Math.sin(yaw) * flat, this.aim.y + Math.sin(pitch) * far, this.aim.z + Math.cos(yaw) * flat);
    camera.position.y = Math.max(camera.position.y, sampleElevation(camera.position.x, camera.position.z) + 0.7);
    camera.lookAt(this.aim);
  }

  private tellOutside(held: boolean): void {
    const { transit, player } = this.game;
    if (held) { this.tell('', []); return; }
    if (this.door) {
      const { line } = this.door.vehicle;
      this.tell(line.title, [['F', 'Get on']]);
      return;
    }
    const next = transit.waiting(player.getState().position);
    this.tell(next ? `${next.line.title} ${next.vehicle.halted !== null && next.vehicle.stop === next.stop ? 'is here' : waitText(next.seconds)}` : '', []);
  }

  private tellInside({ line, stop, halted, last, doors, exit, requested, calling }: Vehicle, held: boolean): void {
    const here = halted !== null;
    const keys: Array<[string, string]> = [['F', here && doors > 0.6 ? 'Get off here' : this.leaving ? 'Stay on' : `${!calling || exit !== stop ? 'Request' : 'Get off at'} ${exit.name}`], ...(isTouch() ? [] : [['A', ''] as [string, string]]), ['D', 'Change seat'], ['C', this.outside ? 'Sit inside' : 'Look from outside']];
    this.tell(`${line.title}: ${here ? 'at' : this.leaving && exit === stop ? 'getting off at' : last ? 'last stop' : 'next stop'} ${stop.name}${requested && !here && !this.leaving ? ', stop requested' : ''}`, held ? [] : keys);
  }

  private tell(text: string, keys: ReadonlyArray<readonly [string, string]>): void {
    const now = `${text}|${keys.join()}`;
    if (now === this.shown) return;
    this.shown = now;
    this.strip.textContent = text;
    this.strip.classList.toggle('visible', text !== '');
    this.keys.classList.toggle('visible', keys.length > 0);
    this.keys.replaceChildren(...keys.map(([key, label]) => {
      const span = document.createElement('span'), cap = document.createElement('kbd');
      cap.textContent = key;
      span.append(cap, label);
      span.classList.toggle('bare', !label);
      return span;
    }));
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKey);
    this.strip.remove();
    this.keys.remove();
  }
}
