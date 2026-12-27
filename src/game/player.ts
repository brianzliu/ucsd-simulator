import * as THREE from 'three';
import type { LocomotionMode, StudentState } from '../types/game';
import type { ColliderBox, DoorPortalWorld, WorldCoord } from '../types/world';
import { DISTRICTS } from '../world/campusData';
import { distanceMeters2D, geoToWorld } from '../world/projection';
import { sampleElevation } from '../world/terrain';
import { FOOT_REACH } from './people/foothold';
import { Person } from './people/person';
import { buildJetpack, type Jetpack } from './people/jetpack';
import { buildScooter, buildSkateboard, type Prop } from './people/props';
import { clamp, damp, wrapAngle } from './people/quat';
import { Rider } from './people/riding';
import { cabinLight } from './transit/coachwork';
import { resolvePlayerPhysics, sampleWalkableElevation } from './physics';

/** An easy jog: the campus is large, and true walking pace feels slow on screen. */
const SPEED_WALK = 3.4;
const SPEED_SPRINT = 7;
const SPEED_SKATEBOARD = 10.5;
const SPEED_SKATEBOARD_BOOST = 15.5;
const SPEED_SCOOTER = 13.5;
const SPEED_SCOOTER_BOOST = 19.5;
const SPEED_JETPACK = 22.0;
const SPEED_JETPACK_BOOST = 38.0;

const JUMP_VELOCITY_FOOT = 7.4;
const JUMP_VELOCITY_SKATE = 8.1;
const JUMP_VELOCITY_SCOOTER = 7.2;
const JETPACK_ASCEND_SPEED = 16.0;
const JETPACK_ASCEND_BOOST_SPEED = 24.0;
const JETPACK_DESCEND_SPEED = 15.0;
const JETPACK_DESCEND_BOOST_SPEED = 22.0;
const JETPACK_MAX_Y = 650;


interface DistrictCacheEntry {
  id: StudentState['currentDistrict'];
  name: string;
  subtitle: string;
  worldPos: WorldCoord;
  radiusMeters: number;
}

const DISTRICT_CENTERS: DistrictCacheEntry[] = DISTRICTS.map((d) => ({
  id: d.id,
  name: d.name,
  subtitle: d.subtitle,
  worldPos: geoToWorld(d.center, 0),
  radiusMeters: d.radiusMeters,
}));

export interface StudentControllerHooks {
  onPortalInteract?: (portal: DoorPortalWorld) => void;
  onJump?: (mode: LocomotionMode) => void;
  onLand?: (impactSpeed: number) => void;
  onModeChange?: (mode: LocomotionMode) => void;
  /** The player is being moved somewhere else while sitting in a train or bus. */
  onUnseated?: () => void;
}

/** A chair: where the hips go, the height of the seat, and where to stand up. */
export interface SeatedAt { at: WorldCoord; yaw: number; seat: number; stand: WorldCoord; /** Offered on [F] while seated. */ next?: DoorPortalWorld }

/** The player: input, movement physics, riding gear and the body that shows it. */
export class StudentController {
  private readonly state: StudentState;
  private readonly rootGroup = new THREE.Group();
  private readonly person: Person;
  private readonly rider: Rider;
  private readonly skateboard: Prop;
  private readonly scooter: Prop;
  private readonly jetpack: Jetpack;
  private readonly boardPivot = new THREE.Group();

  private readonly keysDown = new Set<string>();
  /** What a thumb on the touch stick asks for: right and ahead, together at most 1 long. */
  private readonly stick = { right: 0, ahead: 0, sprint: false };
  private jumpQueued = false;
  private inputPaused = false;
  private dapTimer = 0;
  private rolled = 0;
  private clock = 0;
  private lean = 0;
  private lastYaw = Math.PI;
  /** Where the body is turning to while standing, or null to hold still. */
  private faceYaw: number | null = null;
  private colliders: ColliderBox[] | undefined;
  private seated: SeatedAt | null = null;
  private inWater = false;
  /** The seat of a train or bus, in the frame of the section that carries the player. */
  private seat: { x: number; y: number; z: number; yaw: number } | null = null;
  private outdoors: THREE.Object3D | null = null;
  private hooks: StudentControllerHooks;

  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onBlurBound: () => void;

  constructor(initialCoord?: WorldCoord, hooks: StudentControllerHooks = {}) {
    this.hooks = hooks;

    const startX = initialCoord?.x ?? 0;
    const startZ = initialCoord?.z ?? 44;
    const startY = initialCoord?.y ?? sampleElevation(startX, startZ);

    this.state = {
      position: { x: startX, y: startY, z: startZ },
      velocity: { x: 0, y: 0, z: 0 },
      yaw: Math.PI, // Facing North (-Z) toward Geisel Library
      grounded: true,
      sprinting: false,
      mode: 'foot',
      tritonCash: 150,
      gpa: 3.65,
      stressStars: 0,
      timeOfDayHours: 14.5, // 14:30 La Jolla afternoon
      currentDistrict: 'central',
      currentDistrictLabel: 'Central Campus',
      nearbyPortal: null,
      activeObjectiveIndex: 0,
      completedObjectives: [],
      discoveredLandmarks: [],
      distanceTraveledMeters: 0,
    };

    this.rootGroup.name = 'ucsd_student_player';
    this.person = new Person('player', {
      template: 'player', scale: 1, top: 0x2c4a7c, bottom: 0xffffff, shoes: 0xffffff, bag: 0x3d4450, glasses: false, cap: null, headphones: null,
    });
    this.rider = new Rider(this.person);
    this.skateboard = buildSkateboard();
    this.scooter = buildScooter();
    this.jetpack = buildJetpack();
    this.boardPivot.add(this.skateboard.group, this.scooter.group);
    this.person.group.add(this.boardPivot);
    this.rootGroup.add(this.person.group);
    this.showGear();

    this.updateDistrict();
    this.placeBody();

    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onBlurBound = () => {
      this.keysDown.clear();
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.inputPaused) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const code = e.code;
    if (
      code === 'Space' ||
      code === 'Tab' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    this.keysDown.add(code);

    if (e.repeat || this.seat) return;

    if (code === 'Space') {
      if (this.state.mode !== 'jetpack') {
        this.jumpQueued = true;
      }
    } else if (code === 'Digit1') {
      this.setLocomotionMode('foot');
    } else if (code === 'Digit2') {
      this.setLocomotionMode('skateboard');
    } else if (code === 'Digit3') {
      this.setLocomotionMode('scooter');
    } else if (code === 'Digit4') {
      this.setLocomotionMode('jetpack');
    } else if (code === 'Tab') {
      const order: LocomotionMode[] = ['foot', 'skateboard', 'scooter', 'jetpack'];
      const next = order[(order.indexOf(this.state.mode) + 1) % order.length];
      this.setLocomotionMode(next);
    } else if (code === 'KeyF') {
      if (this.state.nearbyPortal) {
        this.hooks.onPortalInteract?.(this.state.nearbyPortal);
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysDown.delete(e.code);
  }

  setLocomotionMode(mode: LocomotionMode, silent = false): void {
    if (this.state.mode === mode) return;
    this.state.mode = mode;
    this.jumpQueued = false;
    this.showGear();
    if (!silent) {
      this.hooks.onModeChange?.(mode);
    }
  }

  private showGear(): void {
    const { mode } = this.state;
    this.skateboard.group.visible = mode === 'skateboard';
    this.scooter.group.visible = mode === 'scooter';
    this.jetpack.group.visible = mode === 'jetpack';
    for (const part of ['pack', 'straps'] as const) this.person.body.show(part, mode !== 'jetpack');
  }

  /** Sits down in a moving vehicle, or moves to another seat of it. */
  board(section: THREE.Object3D, seat: { x: number; y: number; z: number; yaw: number }, cushion: number): void {
    if (!this.seat) {
      this.outdoors = this.rootGroup.parent;
      this.setLocomotionMode('foot', true);
      this.rider.dismount();
    }
    this.seat = seat;
    this.jumpQueued = false;
    section.add(this.rootGroup);
    for (const part of ['pack', 'straps'] as const) this.person.body.show(part, false);
    this.person.pose = 'sit';
    this.person.sit(cushion);
    this.person.indoors(cabinLight);
    this.person.reset();
    Object.assign(this.state, { grounded: true, sprinting: false, nearbyPortal: null });
    Object.assign(this.state.velocity, { x: 0, y: 0, z: 0 });
  }

  /** Goes along with the vehicle. `at` is where the seat is in the world. */
  carry(dt: number, at: THREE.Vector3, yaw: number): void {
    if (!this.seat) return;
    const { x, y, z } = this.seat, { position } = this.state;
    this.state.distanceTraveledMeters += Math.hypot(at.x - position.x, at.z - position.z);
    Object.assign(position, { x: at.x, y: at.y, z: at.z });
    this.state.yaw = this.lastYaw = yaw;
    this.updateDistrict();
    this.person.update(dt, x, y, z, this.seat.yaw, () => y);
  }

  /** Steps off the vehicle onto the ground at `at`. */
  alight(at: WorldCoord, yaw: number, colliders: ColliderBox[]): void {
    if (!this.seat) return;
    this.seat = null;
    this.outdoors?.add(this.rootGroup);
    this.rootGroup.visible = true;
    this.person.mount = null;
    this.person.indoors(null);
    this.person.pose = 'stand';
    this.showGear();
    this.state.yaw = this.lastYaw = yaw;
    this.teleportTo(at, false, colliders);
  }

  setHooks(hooks: StudentControllerHooks): void {
    this.hooks = { ...this.hooks, ...hooks };
  }

  setInputPaused(paused: boolean): void {
    this.inputPaused = paused;
    if (paused) {
      this.keysDown.clear();
      this.jumpQueued = false;
      this.stick.right = this.stick.ahead = 0;
    }
  }

  /** Moves by touch, beside the keys. A light push goes slowly. */
  steer(right: number, ahead: number): void {
    this.stick.right = this.inputPaused ? 0 : right;
    this.stick.ahead = this.inputPaused ? 0 : ahead;
  }

  setTouchSprint(on: boolean): void { this.stick.sprint = on; }

  /** Turns the player toward a world coordinate and settles into an idle stance. */
  faceToward(target: WorldCoord): void {
    const dx = target.x - this.state.position.x;
    const dz = target.z - this.state.position.z;
    if (dx * dx + dz * dz > 1e-4) {
      this.faceYaw = Math.atan2(dx, dz);
    }
    this.state.velocity.x = 0;
    this.state.velocity.z = 0;
    this.state.sprinting = false;
  }

  /** Teleports student cleanly to a 1:1 WorldCoord (with optional walkable surface snap). */
  teleportTo(coord: WorldCoord, snapToGround = false, colliders?: ColliderBox[]): void {
    if (this.seat) this.hooks.onUnseated?.();
    const y = snapToGround ? sampleWalkableElevation(coord.x, coord.z, colliders) : coord.y;
    this.state.position.x = coord.x;
    this.state.position.y = y;
    this.state.position.z = coord.z;
    this.state.velocity.x = 0;
    this.state.velocity.y = 0;
    this.state.velocity.z = 0;
    this.state.grounded = true;
    this.faceYaw = null;
    this.colliders = colliders ?? this.colliders;
    this.updateDistrict();
    this.placeBody();
  }

  setYaw(yaw: number): void {
    this.state.yaw = this.lastYaw = yaw;
    this.faceYaw = null;
    this.placeBody();
  }

  get sitting(): boolean { return this.seated !== null; }

  /** Sits the player down until they move or jump, or stands them up again. */
  takeSeat(seat: SeatedAt | null): void {
    const { position } = this.state;
    if (!seat && this.seated) Object.assign(position, this.seated.stand);
    this.seated = seat;
    this.person.mount = null;
    if (seat) {
      this.setLocomotionMode('foot', true);
      Object.assign(position, seat.at);
      this.state.velocity.x = this.state.velocity.y = this.state.velocity.z = 0;
      this.setYaw(seat.yaw);
      this.person.sit(seat.seat);
    }
    this.jumpQueued = false;
  }

  /** Plays a physical right-hand dap-up animation. */
  triggerDap(): void {
    this.dapTimer = 0.65;
  }

  getMesh(): THREE.Group {
    return this.rootGroup;
  }

  getState(): StudentState {
    return this.state;
  }

  addCash(amount: number): void {
    this.state.tritonCash = Math.max(0, Math.round(this.state.tritonCash + amount));
  }

  adjustGpa(delta: number): void {
    this.state.gpa = Math.min(4.0, Math.max(0.0, Math.round((this.state.gpa + delta) * 100) / 100));
  }

  setStressStars(stars: number): void {
    this.state.stressStars = Math.max(0, Math.min(5, Math.round(stars)));
  }

  adjustTimeOfDay(deltaHours: number): void {
    let h = (this.state.timeOfDayHours + deltaHours) % 24;
    if (h < 0) h += 24;
    this.state.timeOfDayHours = h;
  }

  setTimeOfDay(hours: number): void {
    let h = hours % 24;
    if (h < 0) h += 24;
    this.state.timeOfDayHours = h;
  }

  update(
    dt: number,
    cameraYaw: number,
    colliders: ColliderBox[],
    portals: DoorPortalWorld[]
  ): void {
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);

    // 1. Read movement input relative to camera yaw
    let inputForward = 0;
    let inputRight = 0;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) inputForward += 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) inputForward -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) inputRight += 1;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) inputRight -= 1;

    const byKey = inputForward !== 0 || inputRight !== 0;
    if (!byKey) {
      inputForward = this.stick.ahead;
      inputRight = this.stick.right;
    }

    const inputLen = Math.hypot(inputForward, inputRight);
    const hasMove = inputLen > 0.01;
    if (hasMove) {
      inputForward /= inputLen;
      inputRight /= inputLen;
    }
    const push = byKey ? 1 : clamp(inputLen * 1.25, 0.35, 1);

    if (this.seated) {
      if (!hasMove && !this.jumpQueued) {
        this.state.nearbyPortal = this.seated.next ?? null;
        this.animate(clampedDt, 0);
        return;
      }
      this.takeSeat(null);
    }

    // Camera forward on XZ = (-sin(yaw), -cos(yaw)), camera right = (cos(yaw), -sin(yaw))
    const sinY = Math.sin(cameraYaw);
    const cosY = Math.cos(cameraYaw);
    const wishX = -sinY * inputForward + cosY * inputRight;
    const wishZ = -cosY * inputForward - sinY * inputRight;

    // 2. Target speed for current locomotion mode
    const shiftDown = this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight') || this.stick.sprint;
    const isJetpack = this.state.mode === 'jetpack';
    const ascendDown = this.keysDown.has('Space');
    const descendDown =
      this.keysDown.has('KeyQ') ||
      this.keysDown.has('ControlLeft') ||
      this.keysDown.has('ControlRight');

    const canSprint = this.state.mode === 'foot' && hasMove && shiftDown;
    const canVehicleBoost =
      (this.state.mode === 'skateboard' || this.state.mode === 'scooter') &&
      hasMove &&
      shiftDown;
    const jetpackBoosting = isJetpack && shiftDown && (hasMove || ascendDown || descendDown);
    this.state.sprinting = isJetpack ? jetpackBoosting : canSprint || canVehicleBoost;

    let maxSpeed = SPEED_WALK;
    if (this.state.mode === 'foot') {
      maxSpeed = (canSprint ? SPEED_SPRINT : SPEED_WALK) * (this.state.grounded ? this.person.gait.ease(canSprint) : 1);
    } else if (this.state.mode === 'skateboard') {
      maxSpeed = canVehicleBoost ? SPEED_SKATEBOARD_BOOST : SPEED_SKATEBOARD;
    } else if (this.state.mode === 'scooter') {
      maxSpeed = canVehicleBoost ? SPEED_SCOOTER_BOOST : SPEED_SCOOTER;
    } else {
      maxSpeed = shiftDown ? SPEED_JETPACK_BOOST : SPEED_JETPACK;
    }

    const targetVx = hasMove ? wishX * maxSpeed * push : 0;
    const targetVz = hasMove ? wishZ * maxSpeed * push : 0;

    // Legs push off at once and brake a little harder. Wheels and flight carry momentum.
    const accelRate =
      this.state.mode === 'foot'
        ? this.state.grounded
          ? hasMove ? (canSprint ? 6.5 : 11.0) : 13.0
          : 4.0
        : this.state.mode === 'skateboard'
          ? 7.5
          : this.state.mode === 'scooter'
            ? 9.0
            : 5.5;
    const blend = 1 - Math.exp(-accelRate * clampedDt);
    this.state.velocity.x += (targetVx - this.state.velocity.x) * blend;
    this.state.velocity.z += (targetVz - this.state.velocity.z) * blend;

    // 3. Jump or Jetpack Vertical Thrust
    if (isJetpack) {
      let targetVy = 0;
      if (ascendDown && !descendDown) {
        targetVy = shiftDown ? JETPACK_ASCEND_BOOST_SPEED : JETPACK_ASCEND_SPEED;
      } else if (descendDown && !ascendDown) {
        targetVy = -(shiftDown ? JETPACK_DESCEND_BOOST_SPEED : JETPACK_DESCEND_SPEED);
      }

      if (this.state.grounded && ascendDown && !descendDown) {
        this.state.grounded = false;
        this.hooks.onJump?.('jetpack');
      }

      if (!this.state.grounded || ascendDown) {
        const vertRate = ascendDown || descendDown ? 6.5 : 8.5;
        const vertBlend = 1 - Math.exp(-vertRate * clampedDt);
        this.state.velocity.y += (targetVy - this.state.velocity.y) * vertBlend;
      } else {
        this.state.velocity.y = 0;
      }
    } else if (this.jumpQueued) {
      this.jumpQueued = false;
      if (this.state.grounded) {
        this.state.velocity.y =
          this.state.mode === 'skateboard'
            ? JUMP_VELOCITY_SKATE
            : this.state.mode === 'scooter'
              ? JUMP_VELOCITY_SCOOTER
              : JUMP_VELOCITY_FOOT;
        this.state.grounded = false;
        this.hooks.onJump?.(this.state.mode);
      }
    }

    // 4. Capsule / Terrain / OBB Ramp Physics
    const prevX = this.state.position.x;
    const prevZ = this.state.position.z;
    const preImpactVy = this.state.velocity.y;
    const wasGrounded = this.state.grounded;

    const phys = resolvePlayerPhysics(
      this.state.position,
      this.state.velocity,
      clampedDt,
      this.state.grounded,
      colliders,
      isJetpack ? { gravityScale: 0, skipSlopeAdhesion: true } : undefined
    );
    if (isJetpack && this.state.position.y > JETPACK_MAX_Y) {
      this.state.position.y = JETPACK_MAX_Y;
      this.state.velocity.y = Math.min(0, this.state.velocity.y);
    }
    this.state.grounded = phys.grounded;

    if (!wasGrounded && phys.grounded && preImpactVy < -3.5) {
      this.hooks.onLand?.(Math.abs(preImpactVy));
    }

    // Track horizontal distance traveled
    const stepDist = Math.hypot(this.state.position.x - prevX, this.state.position.z - prevZ);
    this.state.distanceTraveledMeters += stepDist;

    // 5. Smoothly turn character toward velocity / input direction
    const horizSpeed = Math.hypot(this.state.velocity.x, this.state.velocity.z);
    if (hasMove && horizSpeed > 0.2) {
      const turn = wrapAngle(Math.atan2(wishX, wishZ) - this.state.yaw);
      // Quick feet at a walk, wider turns at a run or on wheels.
      const rate = this.state.mode === 'foot' ? 13 - Math.min(horizSpeed, 6) * 0.6 : 8;
      const limit = (this.state.mode === 'foot' ? 11 : 7) * clampedDt;
      this.state.yaw += clamp(turn * (1 - Math.exp(-rate * clampedDt)), -limit, limit);
      this.faceYaw = null;
    } else if (this.faceYaw !== null) {
      const turn = wrapAngle(this.faceYaw - this.state.yaw);
      this.state.yaw += clamp(turn * (1 - Math.exp(-9 * clampedDt)), -5.5 * clampedDt, 5.5 * clampedDt);
      if (Math.abs(turn) < 0.01) this.faceYaw = null;
    }

    // 6. Update district & nearby portal
    this.updateDistrict();
    this.updateNearbyPortal(portals);

    // 7. Pose the body and its gear
    this.colliders = colliders;
    this.inWater = phys.inWater;
    // Walls stop the feet too, so the stride follows the ground actually covered.
    this.animate(clampedDt, clampedDt > 0 ? Math.min(horizSpeed, stepDist / clampedDt) : 0);
  }

  /** Keeps the body alive while input is paused: it finishes its step, turns to face and breathes. */
  idle(dt: number): void {
    if (this.seat) return;
    const step = Math.min(Math.max(dt, 0), 0.05);
    this.state.velocity.x = this.state.velocity.z = 0;
    if (this.faceYaw !== null) {
      const turn = wrapAngle(this.faceYaw - this.state.yaw);
      this.state.yaw += clamp(turn * (1 - Math.exp(-9 * step)), -5.5 * step, 5.5 * step);
      if (Math.abs(turn) < 0.01) this.faceYaw = null;
    }
    this.animate(step, 0);
  }

  private updateDistrict(): void {
    let best = DISTRICT_CENTERS[0];
    let bestScore = Number.POSITIVE_INFINITY;

    for (let i = 0; i < DISTRICT_CENTERS.length; i++) {
      const d = DISTRICT_CENTERS[i];
      const dist = distanceMeters2D(this.state.position, d.worldPos);
      // Normalized score inside district radius, plus fallback nearest distance
      const score = dist <= d.radiusMeters * 1.15 ? dist / d.radiusMeters : 2.0 + dist / 1000;
      if (score < bestScore) {
        bestScore = score;
        best = d;
      }
    }

    this.state.currentDistrict = best.id;
    this.state.currentDistrictLabel = best.name;
  }

  private updateNearbyPortal(portals: DoorPortalWorld[]): void {
    let nearest: DoorPortalWorld | null = null;
    let nearestDist = Infinity;

    for (let i = 0; i < portals.length; i++) {
      const p = portals[i];
      const d2d = distanceMeters2D(this.state.position, p.worldPos);
      const dy = Math.abs(this.state.position.y - p.worldPos.y);
      // A lift has a marker on each floor, one above the other, so height counts too.
      if (d2d < 4.6 && dy < 4.5 && d2d + dy < nearestDist) {
        nearestDist = d2d + dy;
        nearest = p;
      }
    }
    this.state.nearbyPortal = nearest;
  }

  private readonly groundAt = (x: number, z: number, y: number): number =>
    this.inWater ? y : sampleWalkableElevation(x, z, this.colliders, y + FOOT_REACH);

  private animate(dt: number, speed: number): void {
    const { mode, grounded, position, velocity, yaw } = this.state;
    const { person, rider } = this;
    this.clock += dt;
    this.rolled += speed * dt;
    const turnRate = dt > 0 ? wrapAngle(yaw - this.lastYaw) / dt : 0;
    this.lastYaw = yaw;
    this.lean = damp(this.lean, clamp(turnRate * speed * 0.03, -0.42, 0.42), 7, dt);
    const motion = { speed, rolled: this.rolled, time: this.clock, lean: this.lean, grounded, vertical: velocity.y };
    if (mode === 'skateboard') rider.skateboard(dt, motion, true);
    else if (mode === 'scooter') rider.scooter(motion);
    else if (mode === 'jetpack' && !grounded) rider.jetpack(motion);
    else {
      rider.dismount();
      person.pose = this.keysDown.has('KeyU') ? 'trident' : this.seated ? 'sit' : 'stand';
    }
    if (this.dapTimer > 0) {
      this.dapTimer = Math.max(0, this.dapTimer - dt);
      person.pose = 'dap';
    }
    person.update(dt, position.x, position.y, position.z, yaw, this.groundAt, !grounded);

    const prop = mode === 'skateboard' ? this.skateboard : mode === 'scooter' ? this.scooter : null;
    if (prop) {
      this.boardPivot.rotation.z = mode === 'scooter' ? -this.lean * 0.55 : -this.lean * 0.3;
      for (const wheel of prop.wheels) wheel.rotation.x += (speed * dt) / prop.wheelRadius;
    }
    if (mode === 'jetpack') {
      person.attach(this.jetpack.group, 'chest', 0, 0.02, 0.03);
      const climb = Math.max(0, velocity.y / 16) * 0.85;
      const power = (grounded ? 0.18 : 0.72) + Math.min(speed / 24, 1.35) * 0.45 + climb + (this.state.sprinting ? 0.48 : 0);
      this.jetpack.setThrust(power * (velocity.y < -1.5 ? 0.38 : 1), grounded, this.clock);
    }
  }

  /** Stands the body at the current position without carrying over any motion. */
  private placeBody(): void {
    const { position, yaw, grounded } = this.state;
    this.person.update(0, position.x, position.y, position.z, yaw, this.groundAt, !grounded);
    this.person.reset();
    this.person.update(1 / 60, position.x, position.y, position.z, yaw, this.groundAt, !grounded);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    for (const prop of [this.skateboard, this.scooter, this.jetpack]) prop.dispose();
    this.person.dispose();
  }
}
