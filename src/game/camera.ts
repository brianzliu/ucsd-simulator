import * as THREE from 'three';
import type { ColliderBox, WorldCoord } from '../types/world';
import { OCEAN_Y, sampleElevation } from '../world/terrain';
import { isTouch } from '../ui/touch';
import { raycastCameraObstruction } from './physics';

export type CameraPreset = 'close' | 'medium' | 'far' | 'overhead';

interface PresetConfig {
  distance: number;
  defaultPitch: number;
  lookHeight: number;
  fov: number;
}

const PRESETS: Record<CameraPreset, PresetConfig> = {
  close: { distance: 3.8, defaultPitch: 0.22, lookHeight: 1.55, fov: 62 },
  medium: { distance: 6.5, defaultPitch: 0.28, lookHeight: 1.65, fov: 60 },
  far: { distance: 10.5, defaultPitch: 0.34, lookHeight: 1.85, fov: 58 },
  overhead: { distance: 18.0, defaultPitch: 0.78, lookHeight: 1.5, fov: 55 },
};

/** Radians per page pixel. A thumb travels less far than a mouse. */
const TOUCH_LOOK = 0.0062;

const PRESET_ORDER: CameraPreset[] = ['close', 'medium', 'far', 'overhead'];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function shortestAngleDiff(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/**
 * Third-person follow camera with pointer-lock look, drag-to-orbit fallback,
 * scroll-wheel zoom, [C] preset cycling, and terrain/OBB obstruction clamping.
 */
export class FollowCameraController {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;

  private presetIndex = 1; // Starts at 'medium' (6.5m)
  private yaw = Math.PI; // Facing North (-Z) behind student toward Geisel
  private pitch = PRESETS.medium.defaultPitch;
  private targetDistance = PRESETS.medium.distance;
  private currentDistance = PRESETS.medium.distance;

  private readonly smoothedTarget = new THREE.Vector3();
  private initialized = false;
  /** Climb rate of the view, so stairs and kerbs reach it as one smooth rise. */
  private riseSpeed = 0;
  /** Share of the wanted distance that is free of walls. Closes in fast and backs off slowly. */
  private clearShare = 1;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerLocked = false;
  private inputPaused = false;
  /** Set while the player rides a train or bus: the view belongs to the ride, which only reads where the mouse looks. */
  private riding = false;
  private conversationFocus: {
    lookPoint: THREE.Vector3;
    savedYaw: number;
    savedPitch: number;
    savedDistance: number;
    goalYaw: number;
    goalPitch: number;
    goalDistance: number;
  } | null = null;
  /** How far the picture is pushed up during a talk, as a share of its height. The words cover the lower half of a phone. */
  private raised = 0;
  private returnBlend: { yaw: number; pitch: number } | null = null;

  private onPresetChanged?: (preset: CameraPreset) => void;

  private readonly onMouseMoveBound: (e: MouseEvent) => void;
  private readonly onMouseDownBound: (e: MouseEvent) => void;
  private readonly onMouseUpBound: () => void;
  private readonly onWheelBound: (e: WheelEvent) => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onPointerLockChangeBound: () => void;

  constructor(
    camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    initialYaw = Math.PI,
    onPresetChanged?: (preset: CameraPreset) => void
  ) {
    this.camera = camera;
    this.domElement = domElement;
    this.yaw = initialYaw;
    this.onPresetChanged = onPresetChanged;

    const cfg = PRESETS[this.getPreset()];
    this.camera.fov = cfg.fov;
    this.camera.updateProjectionMatrix();

    this.onMouseMoveBound = this.handleMouseMove.bind(this);
    this.onMouseDownBound = this.handleMouseDown.bind(this);
    this.onMouseUpBound = () => {
      this.isDragging = false;
    };
    this.onWheelBound = this.handleWheel.bind(this);
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onPointerLockChangeBound = this.handlePointerLockChange.bind(this);

    this.domElement.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    this.domElement.addEventListener('wheel', this.onWheelBound, { passive: false });
    window.addEventListener('keydown', this.onKeyDownBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
  }

  private handlePointerLockChange(): void {
    this.pointerLocked = document.pointerLockElement === this.domElement;
    if (this.pointerLocked) {
      this.isDragging = false;
    }
  }

  private handleMouseDown(e: MouseEvent): void {
    if (this.inputPaused) return;
    if (e.target !== this.domElement) return;
    if (e.button !== 0 && e.button !== 2) return;

    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (!this.pointerLocked && e.button === 0 && typeof this.domElement.requestPointerLock === 'function') {
      try {
        const res = this.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            // Drag-to-orbit fallback remains active if pointer lock is declined
          });
        }
      } catch {
        // Fallback silently to drag-to-orbit
      }
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    if (this.inputPaused) return;
    this.returnBlend = null;

    const sensitivity = 0.0032;
    if (this.pointerLocked) {
      this.turn(e.movementX * sensitivity, e.movementY * sensitivity);
    } else if (this.isDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.turn(dx * sensitivity * 1.2, dy * sensitivity * 1.2);
    }
  }

  private turn(yaw: number, pitch: number): void {
    this.yaw -= yaw;
    this.pitch = clamp(this.pitch + pitch, -0.25, 1.32);
  }

  /** Looks around by a finger that moved this far over the screen, in page pixels. */
  look(dx: number, dy: number): void {
    if (this.inputPaused) return;
    this.returnBlend = null;
    this.turn(dx * TOUCH_LOOK, dy * TOUCH_LOOK);
  }

  /** Moves the camera nearer or farther by a pinch. */
  zoom(factor: number): void {
    if (!this.inputPaused) this.targetDistance = clamp(this.targetDistance * factor, 2.6, 26.0);
  }

  private handleWheel(e: WheelEvent): void {
    if (this.inputPaused) return;
    e.preventDefault();
    const delta = Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY) * 0.012, 2.2);
    this.targetDistance = clamp(this.targetDistance + delta, 2.6, 26.0);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.inputPaused) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.repeat) return;

    if (e.code === 'KeyC' && !this.riding) {
      this.returnBlend = null;
      this.cyclePreset();
    }
  }

  cyclePreset(): CameraPreset {
    this.presetIndex = (this.presetIndex + 1) % PRESET_ORDER.length;
    const preset = this.getPreset();
    const cfg = PRESETS[preset];
    this.targetDistance = cfg.distance;
    this.pitch = cfg.defaultPitch;
    this.camera.fov = cfg.fov;
    this.camera.updateProjectionMatrix();
    this.onPresetChanged?.(preset);
    return preset;
  }

  getPreset(): CameraPreset {
    return PRESET_ORDER[this.presetIndex];
  }

  getYaw(): number {
    return this.yaw;
  }

  getPitch(): number {
    return this.pitch;
  }

  setOrbitView(yaw: number, pitch?: number, distance?: number): void {
    this.yaw = yaw;
    if (pitch !== undefined) {
      this.pitch = clamp(pitch, -0.25, 1.32);
    }
    if (distance !== undefined) {
      this.targetDistance = clamp(distance, 2.6, 26.0);
      this.currentDistance = this.targetDistance;
    }
  }

  setRiding(riding: boolean): void {
    this.riding = riding;
    this.conversationFocus = this.returnBlend = null;
    if (riding) return;
    this.camera.fov = PRESETS[this.getPreset()].fov;
    this.camera.updateProjectionMatrix();
  }

  getDistance(): number {
    return this.targetDistance;
  }

  isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  setInputPaused(paused: boolean): void {
    this.inputPaused = paused;
    if (paused && this.pointerLocked && document.exitPointerLock) {
      document.exitPointerLock();
    }
    this.isDragging = false;
  }

  snapToTarget(targetPos: WorldCoord): void {
    this.conversationFocus = null;
    this.returnBlend = null;
    const cfg = PRESETS[this.getPreset()];
    this.smoothedTarget.set(targetPos.x, targetPos.y + cfg.lookHeight, targetPos.z);
    this.currentDistance = this.targetDistance;
    this.initialized = true;
    this.riseSpeed = 0;
    this.clearShare = 1;
    this.applyCameraTransform(undefined, 0);
  }

  /** Smoothly pans & zooms in to frame the NPC you are talking to. */
  startConversationFocus(playerPos: WorldCoord, npcPos: WorldCoord, eyes = 1.5): void {
    const savedYaw = this.conversationFocus?.savedYaw ?? this.returnBlend?.yaw ?? this.yaw;
    const savedPitch = this.conversationFocus?.savedPitch ?? this.returnBlend?.pitch ?? this.pitch;
    const savedDistance = this.conversationFocus?.savedDistance ?? this.targetDistance;
    this.returnBlend = null;

    const dx = npcPos.x - playerPos.x;
    const dz = npcPos.z - playerPos.z;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 1e-3 ? dx / dist : 0;
    const dirZ = dist > 1e-3 ? dz / dist : -1;
    // Up close the camera swings further round, or the player's own back would hide the other person.
    const shoulderOffset = clamp(0.48 / Math.max(dist, 0.1), 0.16, 0.65);
    const goalYaw = dist > 1e-3 ? Math.atan2(-dx, -dz) + shoulderOffset : this.yaw;
    const goalPitch = 0.06;
    const goalDistance = clamp(1.75 + dist * 0.12, 1.85, 2.25);

    const lookPoint = new THREE.Vector3(
      npcPos.x - dirX * 0.12,
      npcPos.y + eyes - 0.1,
      npcPos.z - dirZ * 0.12
    );

    this.conversationFocus = {
      lookPoint,
      savedYaw,
      savedPitch,
      savedDistance,
      goalYaw,
      goalPitch,
      goalDistance,
    };
  }

  /** Smoothly restores the previous third-person orbit after ending NPC dialogue. */
  endConversationFocus(): void {
    if (!this.conversationFocus) return;
    const { savedYaw, savedPitch, savedDistance } = this.conversationFocus;
    this.conversationFocus = null;
    this.targetDistance = savedDistance;
    this.returnBlend = { yaw: savedYaw, pitch: savedPitch };
  }

  update(dt: number, targetPos: WorldCoord, colliders?: ColliderBox[]): void {
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    const cfg = PRESETS[this.getPreset()];

    let desiredX = targetPos.x;
    let desiredY = targetPos.y + cfg.lookHeight;
    let desiredZ = targetPos.z;

    if (this.conversationFocus) {
      const focus = this.conversationFocus;
      desiredX = focus.lookPoint.x;
      desiredY = focus.lookPoint.y;
      desiredZ = focus.lookPoint.z;
      this.targetDistance = focus.goalDistance;

      const orbitBlend = 1 - Math.exp(-7.5 * clampedDt);
      this.yaw += shortestAngleDiff(this.yaw, focus.goalYaw) * orbitBlend;
      this.pitch += (focus.goalPitch - this.pitch) * orbitBlend;
    } else if (this.returnBlend) {
      const restoreBlend = 1 - Math.exp(-9 * clampedDt);
      const yawDiff = shortestAngleDiff(this.yaw, this.returnBlend.yaw);
      const pitchDiff = this.returnBlend.pitch - this.pitch;
      this.yaw += yawDiff * restoreBlend;
      this.pitch += pitchDiff * restoreBlend;
      if (Math.abs(yawDiff) < 0.004 && Math.abs(pitchDiff) < 0.004) {
        this.yaw = this.returnBlend.yaw;
        this.pitch = this.returnBlend.pitch;
        this.returnBlend = null;
      }
    }

    if (!this.initialized) {
      this.smoothedTarget.set(desiredX, desiredY, desiredZ);
      this.initialized = true;
    } else {
      const horizRate = this.conversationFocus ? 1 - Math.exp(-8.5 * clampedDt) : 1 - Math.exp(-15 * clampedDt);
      this.smoothedTarget.x += (desiredX - this.smoothedTarget.x) * horizRate;
      // A damped spring evens out treads. It tightens over larger gaps, so jumps and flight are followed closely.
      const gap = desiredY - this.smoothedTarget.y;
      const stiff = 9 + 17 * clamp((Math.abs(gap) - 0.35) / 0.9, 0, 1);
      this.riseSpeed = (this.riseSpeed + stiff * stiff * gap * clampedDt) / (1 + 2 * stiff * clampedDt + stiff * stiff * clampedDt * clampedDt);
      this.smoothedTarget.y += this.riseSpeed * clampedDt;
      this.smoothedTarget.z += (desiredZ - this.smoothedTarget.z) * horizRate;
    }

    const zoomBlend = 1 - Math.exp(-(this.conversationFocus ? 7.5 : 10) * clampedDt);
    this.currentDistance += (this.targetDistance - this.currentDistance) * zoomBlend;

    this.applyCameraTransform(colliders, clampedDt);
    this.raise(clampedDt);
  }

  private raise(dt: number): void {
    const goal = this.conversationFocus && isTouch() ? (window.innerWidth > window.innerHeight ? 0.3 : 0.12) : 0;
    if (goal === 0 && this.raised === 0) return;
    this.raised += (goal - this.raised) * (1 - Math.exp(-7.5 * dt));
    if (goal === 0 && this.raised < 0.002) {
      this.raised = 0;
      this.camera.clearViewOffset();
      return;
    }
    const width = window.innerWidth, height = Math.max(1, window.innerHeight);
    this.camera.setViewOffset(width, height, 0, this.raised * height, width, height);
  }

  private applyCameraTransform(colliders: ColliderBox[] | undefined, dt: number): void {
    const cosPitch = Math.cos(this.pitch);
    const offsetX = Math.sin(this.yaw) * cosPitch * this.currentDistance;
    const offsetY = Math.sin(this.pitch) * this.currentDistance;
    const offsetZ = Math.cos(this.yaw) * cosPitch * this.currentDistance;

    const from: WorldCoord = {
      x: this.smoothedTarget.x,
      y: this.smoothedTarget.y,
      z: this.smoothedTarget.z,
    };
    const desiredTo: WorldCoord = {
      x: from.x + offsetX,
      y: from.y + offsetY,
      z: from.z + offsetZ,
    };

    const free = raycastCameraObstruction(from, desiredTo, colliders, 0.16);
    this.clearShare += (free - this.clearShare) * (1 - Math.exp(-(free < this.clearShare ? 40 : 4) * dt));
    // Never lag far enough inside a wall to see through it.
    const frac = (this.clearShare = Math.min(this.clearShare, free + 0.06));
    let camX = from.x + offsetX * frac;
    let camY = from.y + offsetY * frac;
    let camZ = from.z + offsetZ * frac;

    // Final ground clearance clamp
    const minGroundY = Math.max(sampleElevation(camX, camZ), OCEAN_Y) + 0.45;
    if (camY < minGroundY) {
      camY = minGroundY;
    }

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(this.smoothedTarget);
  }

  dispose(): void {
    this.domElement.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    this.domElement.removeEventListener('wheel', this.onWheelBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
  }
}
