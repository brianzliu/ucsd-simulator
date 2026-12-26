/** What the campus needs to know about a room before anyone goes in. Plain data: node scripts read it too, so import nothing here. */

/**
 * A room is drawn this far above its building. Move it straight down by this much and it fits the real walls, which is what
 * lets the windows outside show it in the right place.
 */
export const LIFT = 100;

/** Glass seen from outside, standing left to right as the passer-by sees it. World metres, 1 to 3 cm in front of the glass as drawn. */
export interface Pane { from: readonly [x: number, z: number]; to: readonly [x: number, z: number]; y0: number; y1: number }

/**
 * One picture of a room for its windows, taken all round from `eye` together with the distance to everything in it.
 * The windows trace into it, so the room shifts behind the glass as you walk past.
 */
export interface RoomView {
  id: string;
  /** World metres at the real building, not lifted. Best 1.5 to 3 m inside the glass, at head height, clear of furniture. */
  eye: readonly [x: number, y: number, z: number];
  panes: readonly Pane[];
  /** How far away the view still shows, in metres. */
  reach?: number;
  /** Share of the room that gets through the glass by day, 0 to 1. Geisel's coated panes mirror the sky and show next to nothing before dark: about 0.05. */
  clear?: number;
}

export interface InteriorSite {
  id: string;
  /** Shown while inside. */
  title: string;
  /** Smaller line under it. */
  note?: string;
  /** Ids of the campus doors (`DoorPortalSpec.id`) that lead here. */
  doors: readonly string[];
  views: readonly RoomView[];
}
