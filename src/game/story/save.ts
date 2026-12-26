import type { LocomotionMode } from '../../types/game';
import type { Flags } from './types';

export const SAVE_VERSION = 1;
const SAVE_KEY = 'ucsd_sim_story_save';

/** The part of the save that belongs to the player rather than the plot. */
export interface PlayerSave {
  x: number;
  y: number;
  z: number;
  yaw: number;
  mode: LocomotionMode;
  cash: number;
  gpa: number;
  hour: number;
  distance: number;
  landmarks: string[];
}

export interface StorySave {
  flags: Flags;
  done: string[];
  /** Quest id to the id of its current step, plus the things already examined in that step. */
  active: Record<string, { step: string; seen: string[] }>;
  tracked: string | null;
}

export interface SaveData {
  version: number;
  savedAt: number;
  player: PlayerSave;
  story: StorySave;
  /** The save as it was when the final choice opened, for seeing another ending. */
  checkpoint?: { player: PlayerSave; story: StorySave };
}

const MODES: readonly LocomotionMode[] = ['foot', 'skateboard', 'scooter', 'jetpack'];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
const number = (value: unknown, fallback: number, min = -Infinity, max = Infinity): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

function readPlayer(value: unknown): PlayerSave | null {
  if (!isObject(value) || ![value.x, value.y, value.z].every(Number.isFinite)) return null;
  return {
    x: value.x as number, y: value.y as number, z: value.z as number,
    yaw: number(value.yaw, Math.PI),
    mode: MODES.find((mode) => mode === value.mode) ?? 'foot',
    cash: number(value.cash, 150, 0),
    gpa: number(value.gpa, 3.65, 0, 4),
    hour: number(value.hour, 10, 0, 24),
    distance: number(value.distance, 0, 0),
    landmarks: strings(value.landmarks),
  };
}

function readStory(value: unknown): StorySave | null {
  if (!isObject(value)) return null;
  const flags: Flags = {};
  for (const [key, flag] of Object.entries(isObject(value.flags) ? value.flags : {})) {
    if (['string', 'number', 'boolean'].includes(typeof flag)) flags[key] = flag as Flags[string];
  }
  const active: StorySave['active'] = {};
  for (const [id, entry] of Object.entries(isObject(value.active) ? value.active : {})) {
    if (isObject(entry)) active[id] = { step: String(entry.step ?? ''), seen: strings(entry.seen) };
  }
  return { flags, done: strings(value.done), active, tracked: typeof value.tracked === 'string' ? value.tracked : null };
}

/** Reads a save, dropping whatever is damaged. Returns null when there is nothing usable. */
export function parseSave(text: string | null): SaveData | null {
  if (!text) return null;
  try {
    const raw: unknown = JSON.parse(text);
    if (!isObject(raw) || raw.version !== SAVE_VERSION) return null;
    const player = readPlayer(raw.player);
    const story = readStory(raw.story);
    if (!player || !story) return null;
    const checkpoint = isObject(raw.checkpoint) ? raw.checkpoint : {};
    const checkpointPlayer = readPlayer(checkpoint.player);
    const checkpointStory = readStory(checkpoint.story);
    return {
      version: SAVE_VERSION, savedAt: number(raw.savedAt, 0), player, story,
      ...(checkpointPlayer && checkpointStory && { checkpoint: { player: checkpointPlayer, story: checkpointStory } }),
    };
  } catch {
    return null;
  }
}

export function loadSave(): SaveData | null {
  try {
    return parseSave(window.localStorage.getItem(SAVE_KEY));
  } catch {
    return null;
  }
}

/** Returns false when the browser refuses storage, such as in a private window. */
export function writeSave(data: SaveData): boolean {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
