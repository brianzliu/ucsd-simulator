/** Loads a room when somebody opens its door. */
import type { InteriorCellHandle } from '../world/interiorBridge';

/** What rooms may ask of the game. */
export interface Visit {
  /** Id of the campus door the player came by. */
  from?: string;
  /** Shows a notice. */
  say(title: string, text: string): void;
  /** To be awaited between the parts of a room. It lets the game draw a frame when the room is being made in passing. */
  pause(): Promise<void>;
}
export type OpenRoom = (visit: Visit) => Promise<InteriorCellHandle>;

export const ROOMS: Record<string, () => Promise<{ open: OpenRoom }>> = {
  price_center: () => import('./price_center'),
  bookstore: () => import('./bookstore'),
  price_center_east: () => import('./price_center_east'),
  geisel: () => import('./geisel'),
  center_hall: () => import('./center_hall'),
  cse: () => import('./cse'),
  data_science: () => import('./data_science'),
  jacobs: () => import('./jacobs'),
  fallen_star: () => import('./fallen_star'),
  sixth_dining: () => import('./sixth_dining'),
  oceanview: () => import('./oceanview'),
};
