import { handheld } from './device';

/** How much the game draws. No level lowers the resolution while playing: a slow machine sees less far instead. */
export type QualityLevel = 'light' | 'balanced' | 'full';

export interface Quality {
  label: string;
  /** Distance the haze is set for, in metres. Whatever it hides is not drawn. */
  viewMeters: number;
  /** Device pixels per page pixel, at most. */
  pixelRatio: number;
  shadowsPerSecond: number;
  /** Share of the grass blades and fallen leaves. */
  grass: number;
  /** Trees nearer than this get their full set of leaves. */
  leafyMeters: number;
  /** People farther than this are not drawn. */
  peopleMeters: number;
  /** Walkers kept around the player, and how near they turn from a distant figure into a full body. */
  crowd: number;
  closeMeters: number;
}

export const QUALITY: Record<QualityLevel, Quality> = {
  light: { label: 'Light', viewMeters: 680, pixelRatio: 1, shadowsPerSecond: 15, grass: 0.3, leafyMeters: 35, peopleMeters: 140, crowd: 90, closeMeters: 24 },
  balanced: { label: 'Balanced', viewMeters: 1000, pixelRatio: 1.5, shadowsPerSecond: 24, grass: 0.6, leafyMeters: 60, peopleMeters: 220, crowd: 240, closeMeters: 34 },
  full: { label: 'Full', viewMeters: 1250, pixelRatio: 1.5, shadowsPerSecond: 32, grass: 1, leafyMeters: 90, peopleMeters: 420, crowd: 320, closeMeters: 50 },
};
export const QUALITY_LEVELS = Object.keys(QUALITY) as QualityLevel[];

/** Pixels per page pixel to draw. The small, dense screen of a phone would show anything less than two as blur. */
export const pixelRatio = (): number => (handheld ? 2 : drawn.quality.pixelRatio);

/** The level in use. Plants, grass and people read it as they update. Review pages and tools keep everything. */
export const drawn: { level: QualityLevel; quality: Quality } = { level: 'full', quality: QUALITY.full };

const KEY = 'ucsd_sim_graphics_v1';

export function setQuality(level: QualityLevel): void {
  drawn.level = level;
  drawn.quality = QUALITY[level];
}

export function loadQuality(): QualityLevel {
  try {
    const saved = window.localStorage.getItem(KEY) as QualityLevel;
    if (QUALITY_LEVELS.includes(saved)) return saved;
  } catch { /* Storage can be blocked. */ }
  // Phones have little memory to spare.
  return handheld ? 'light' : 'balanced';
}

export function saveQuality(level: QualityLevel): void {
  try {
    window.localStorage.setItem(KEY, level);
  } catch { /* Lasts until the page closes. */ }
}
