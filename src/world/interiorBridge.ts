import type * as THREE from 'three';
import type { StudentController } from '../game/player';
import type { Outlook } from '../interiors/outlook';
import type { TimeOfDayLighting } from '../types/engine';
import type { ColliderBox, DoorPortalWorld, WorldCoord } from '../types/world';

export type InteriorSceneStatus = 'ready' | 'coming_soon';

/**
 * Runtime handle returned by an interior builder when streaming/swapping into
 * a building interior cell.
 */
export interface InteriorCellHandle {
  interiorSceneId: string;
  /** Name shown while inside. */
  title: string;
  /** Smaller line under the name. */
  note?: string;
  group: THREE.Group;
  colliders: ColliderBox[];
  exitPortals: DoorPortalWorld[];
  spawnCoord: WorldCoord;
  spawnYawRad: number;
  /** Pictures of the campus for the windows, taken before the campus is put away. */
  outlooks?: readonly Outlook[];
  /** Handles [F] at a marker inside, such as a chair. False means the marker is the way out. */
  interact?: (portal: DoorPortalWorld, player: StudentController) => boolean;
  /** A key worth pressing right now, shown with the other prompts. */
  hint?: () => { key: string; text: string } | null;
  /** The light of the room in place of daylight. */
  lighting?: () => TimeOfDayLighting;
  /** Optional per-frame update hook for interior animations (elevators, fans, screens). */
  update?: (dt: number, elapsedSec: number) => void;
  dispose(): void;
}

/**
 * Contract implemented by future interior modules (e.g. Geisel floors, Price Center
 * food court, Fallen Star tilted room, Peterson Hall 108) and registered by `interiorSceneId`.
 */
export interface InteriorCellHandler {
  interiorSceneId: string;
  displayName: string;
  status: InteriorSceneStatus;
  /** Optional human-readable summary of planned/implemented interior rooms. */
  plannedFeatures?: string;
  /** Builds or streams the interior cell and returns its handle (or performs custom transition). */
  load: (portal: DoorPortalWorld) => InteriorCellHandle | Promise<InteriorCellHandle> | void;
}

export interface PortalTransitionResult {
  entered: boolean;
  title: string;
  message: string;
  accentColor: string;
  portal: DoorPortalWorld;
  cell?: InteriorCellHandle | Promise<InteriorCellHandle>;
}

/**
 * Registry decoupling the 1:1 UCSD exterior campus from future streamable
 * building interior scenes (`geisel_interior`, `price_center_west_interior`, etc.).
 */
export class InteriorSceneRegistry {
  private readonly handlers = new Map<string, InteriorCellHandler>();

  register(handler: InteriorCellHandler): void {
    this.handlers.set(handler.interiorSceneId, handler);
  }

  unregister(interiorSceneId: string): boolean {
    return this.handlers.delete(interiorSceneId);
  }

  get(interiorSceneId: string): InteriorCellHandler | undefined {
    return this.handlers.get(interiorSceneId);
  }

  hasReadyInterior(interiorSceneId: string): boolean {
    const handler = this.handlers.get(interiorSceneId);
    return Boolean(handler && handler.status === 'ready');
  }

  listRegistered(): InteriorCellHandler[] {
    return Array.from(this.handlers.values());
  }

  enterPortal(portal: DoorPortalWorld): PortalTransitionResult {
    const { spec, buildingName } = portal;
    const handler = this.handlers.get(spec.interiorSceneId);

    if (handler && handler.status === 'ready') {
      const cell = handler.load(portal) ?? undefined;
      return {
        entered: true,
        title: `ENTERING ${buildingName.toUpperCase()}`,
        message: `${handler.displayName} • Spawn: ${spec.spawnPointId} (${spec.interiorSceneId})`,
        accentColor: '#36d67a',
        portal,
        cell,
      };
    }

    const effectiveStatus = handler?.status ?? spec.status;
    if (effectiveStatus === 'ready' && !handler) {
      return {
        entered: false,
        title: `${buildingName.toUpperCase()} — NO LOADER`,
        message: `Portal "${spec.id}" (${spec.interiorSceneId} @ ${spec.spawnPointId}) is marked ready, but no InteriorCellHandler is registered yet.`,
        accentColor: '#ff7b3a',
        portal,
      };
    }

    const plannedNote = handler?.plannedFeatures ? ` • ${handler.plannedFeatures}` : '';
    return {
      entered: false,
      title: `${buildingName.toUpperCase()} — INTERIOR COMING SOON`,
      message: `${spec.label} • Portal [${spec.id}] -> Scene [${spec.interiorSceneId}] @ Spawn [${spec.spawnPointId}]${plannedNote}`,
      accentColor: '#ffcd00',
      portal,
    };
  }
}

/** Global singleton registry used by the exterior campus runtime and future interior plugins. */
export const interiorSceneRegistry = new InteriorSceneRegistry();

/** Convenience helper for future interior modules to register themselves cleanly. */
export function registerInteriorCell(handler: InteriorCellHandler): void {
  interiorSceneRegistry.register(handler);
}

/**
 * Invoked when the player presses [F] at an exterior DoorPortalWorld marker.
 * Delegates to `interiorSceneRegistry` without coupling exterior gameplay to interior scenes.
 */
export function enterBuildingPortal(portal: DoorPortalWorld): PortalTransitionResult {
  return interiorSceneRegistry.enterPortal(portal);
}
