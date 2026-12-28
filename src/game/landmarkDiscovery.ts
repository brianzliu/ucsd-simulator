import type { StudentState } from '../types/game';
import type { WorldCoord } from '../types/world';
import { hasOwnName } from '../world/buildingNames';
import { BUILDINGS, STUART_ARTWORKS } from '../world/campusData';
import { distanceMeters2D, geoToWorld } from '../world/projection';

export const LANDMARK_CASH = 25;

interface Landmark {
  id: string;
  name: string;
  at: WorldCoord;
  radius: number;
}

/** Pays the player the first time they come near a building or an artwork. */
export class LandmarkDiscovery {
  private readonly landmarks: Landmark[] = [
    // A hall known only by its letter or number is not much of a find.
    ...BUILDINGS.filter(({ name }) => hasOwnName(name)).map((building) => ({
      id: `bldg_${building.id}`,
      name: building.name,
      at: geoToWorld(building.coord, 0),
      radius: Math.max(building.width, building.depth) * 0.68 + 14,
    })),
    ...STUART_ARTWORKS.map((art) => ({
      id: `art_${art.id}`,
      name: `${art.title} (${art.artist})`,
      at: geoToWorld(art.coord, 0),
      radius: art.radiusMeters ?? 26,
    })),
  ];

  /** Names of the places found this frame. */
  update(state: StudentState): string[] {
    const found = this.landmarks.filter(({ id, at, radius }) =>
      distanceMeters2D(state.position, at) <= radius && !state.discoveredLandmarks.includes(id));
    for (const { id } of found) state.discoveredLandmarks.push(id);
    state.tritonCash += LANDMARK_CASH * found.length;
    return found.map(({ name }) => name);
  }
}
