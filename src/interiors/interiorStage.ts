/** Swaps the campus for the inside of a building and back again. `main.ts` asks it which walls, doors and light are in use. */
import * as THREE from 'three';
import type { FollowCameraController } from '../game/camera';
import type { StudentController } from '../game/player';
import type { TimeOfDayLighting } from '../types/engine';
import type { ColliderBox, DoorPortalWorld, WorldCoord } from '../types/world';
import type { InteriorCellHandle } from '../world/interiorBridge';
import { sampleWalkingGround } from '../world/walkingGround';
import type { Outlook } from './outlook';

interface StageOptions {
  scene: THREE.Scene;
  player: StudentController;
  camera: FollowCameraController;
  /** Everything that is only seen outdoors. It leaves the scene while the player is inside, so that nothing of it is drawn or even looked at. */
  outdoors: readonly THREE.Object3D[];
  host: HTMLElement;
  /** Doors on the campus map. A way out with the id of one of them leads there. */
  doors: readonly DoorPortalWorld[];
  /** Photographs the campus for the windows of a room. */
  photograph(outlook: Outlook): void;
  /** Told where the player would be if they were still outside, or null once they are. */
  onChange(cell: InteriorCellHandle | null, door: WorldCoord | null): void;
}

export class InteriorStage {
  private cell: InteriorCellHandle | null = null;
  private door: { at: WorldCoord; yaw: number } | null = null;
  private name = '';
  /** The chair in use, and how far back the view was before. Sitting brings it close, over the heads of the row behind. */
  private seat: { x: number; z: number; distance: number } | null = null;
  private busy = false;
  private readonly curtain = document.createElement('div');
  private readonly wall = new THREE.Color(0x0e1626);
  private background: THREE.Scene['background'] = null;

  constructor(private readonly options: StageOptions) {
    Object.assign(this.curtain.style, { position: 'fixed', inset: '0', background: '#0e1a30', opacity: '0', pointerEvents: 'none', transition: 'opacity 0.35s', zIndex: '30' });
    options.host.appendChild(this.curtain);
  }

  get inside(): boolean { return this.cell !== null; }
  /** Name of the place, for the map. */
  get place(): string | null { return this.cell ? this.name : null; }
  /** A line under the name, such as the floor or what is on. */
  get note(): string { return this.cell?.note ?? ''; }
  get hint(): { key: string; text: string } | null { return this.cell?.hint?.() ?? null; }
  get colliders(): ColliderBox[] | null { return this.cell?.colliders ?? null; }
  get portals(): DoorPortalWorld[] | null { return this.cell?.exitPortals ?? null; }

  /** Goes in through a door. The room is built behind a curtain. */
  async enter(portal: DoorPortalWorld, coming: InteriorCellHandle | Promise<InteriorCellHandle>): Promise<void> {
    if (this.busy || this.cell) return;
    this.busy = true;
    await this.cover(true);
    try {
      const cell = await coming, { player, scene, outdoors } = this.options;
      this.door = this.outside(portal);
      for (const outlook of cell.outlooks ?? []) this.options.photograph(outlook);
      player.setLocomotionMode('foot', true);
      scene.remove(...outdoors);
      this.background = scene.background;
      scene.background = this.wall;
      scene.add(cell.group);
      this.cell = cell;
      this.name = cell.title;
      this.stand(cell.spawnCoord, cell.spawnYawRad, false);
      this.options.onChange(cell, this.door.at);
    } finally {
      this.busy = false;
      await this.cover(false);
    }
  }

  /** Where somebody stands who has just come out. */
  private outside({ worldPos: { x, y, z }, worldYawRad: yaw }: DoorPortalWorld): { at: WorldCoord; yaw: number } {
    return { at: { x: x + Math.sin(yaw) * 2.6, y, z: z + Math.cos(yaw) * 2.6 }, yaw };
  }

  /** Shows a room to the start screen, without the player, or the campus again. The caller keeps the room. */
  preview(cell: InteriorCellHandle | null): void {
    const { scene, outdoors } = this.options;
    if (this.cell === cell) return;
    if (this.cell) { scene.remove(this.cell.group); scene.background = this.background; }
    this.cell = cell;
    if (cell) scene.remove(...outdoors); else scene.add(...outdoors);
    if (!cell) return;
    this.background = scene.background;
    scene.background = this.wall;
    scene.add(cell.group);
  }

  /** Handles [F] while inside. Returns false when the player is outdoors. */
  interact(portal: DoorPortalWorld): boolean {
    if (!this.cell) return false;
    const { player, camera } = this.options, { x, y, z } = player.getState().position;
    if (!this.cell.interact?.(portal, player)) {
      const other = this.options.doors.find(({ spec }) => spec.id === portal.spec.id);
      if (other) this.door = this.outside(other);
      void this.leaveSlowly();
    }
    // Somebody who sat down looks where the seat looks.
    else if (player.sitting && Math.hypot(player.getState().position.x - x, player.getState().position.z - z) > 0.01) {
      this.seat ??= { x: 0, z: 0, distance: camera.getDistance() };
      this.seat.x = player.getState().position.x; this.seat.z = player.getState().position.z;
      camera.setOrbitView(player.getState().yaw + Math.PI, 0.4, 2.6);
      camera.snapToTarget(player.getState().position);
    } else if (Math.hypot(player.getState().position.x - x, player.getState().position.z - z) > 0.01 || Math.abs(player.getState().position.y - y) > 0.01) {
      // Taken to another floor.
      camera.setOrbitView(player.getState().yaw + Math.PI, 0.16);
      camera.snapToTarget(player.getState().position);
    }
    return true;
  }

  private async leaveSlowly(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    await this.cover(true);
    this.leave();
    this.busy = false;
    await this.cover(false);
  }

  /** Puts the campus back at once, at the door they came in by. */
  leave(): void {
    const { cell, door } = this;
    if (!cell || !door) return;
    const { player, scene, outdoors, onChange } = this.options;
    this.cell = this.door = null;
    player.takeSeat(null);
    scene.remove(cell.group);
    cell.dispose();
    scene.background = this.background;
    scene.add(...outdoors);
    onChange(null, null);
    // The view comes from one side, clear of the marker at the door.
    // On a roof or a bridge they stay at the height of the door and settle there.
    const { x, y, z } = door.at, raised = y > sampleWalkingGround(x, z) + 1.5;
    this.stand(raised ? { x, y: y + 0.12, z } : door.at, door.yaw, !raised, 0.9);
  }

  private stand(at: WorldCoord, yaw: number, ground: boolean, aside = 0): void {
    const { player, camera } = this.options;
    player.teleportTo(at, ground, this.cell?.colliders ?? undefined);
    player.setYaw(yaw);
    camera.setOrbitView(yaw + Math.PI + aside, 0.16);
    camera.snapToTarget(player.getState().position);
  }

  private cover(on: boolean): Promise<void> {
    this.curtain.style.opacity = on ? '1' : '0';
    return new Promise((resolve) => { window.setTimeout(resolve, 380); });
  }

  update(dt: number, elapsedSec: number): void {
    this.cell?.update?.(dt, elapsedSec);
    const { seat, options: { player, camera } } = this, { x, z } = player.getState().position;
    if (seat && Math.hypot(x - seat.x, z - seat.z) > 0.01) { camera.setOrbitView(camera.getYaw(), 0.2, seat.distance); this.seat = null; }
  }

  /** The light of the room in place of daylight. */
  light(outside: TimeOfDayLighting): TimeOfDayLighting { return this.cell?.lighting?.() ?? outside; }
  /** No haze indoors. Call after the lighting rig has set its own. */
  clearHaze(fog: THREE.Fog): void { if (this.cell) { fog.near = 4000; fog.far = 9000; } }

  dispose(): void { this.leave(); this.curtain.remove(); }
}
