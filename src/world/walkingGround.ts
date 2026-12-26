import { sampleElevation } from './terrain';
import type { GroundCover } from './spotFinder';

let covers: readonly GroundCover[] = [];

/** Registers the paving meshes of the world being built, so people stand on them rather than in them. */
export function setWalkingCover(...next: GroundCover[]): void {
  covers = next;
}

/** Ground height as drawn: the terrain, plus any walk, thin paving or lawn laid over it. */
export function sampleWalkingGround(x: number, z: number): number {
  let lift = 0;
  for (const cover of covers) lift = Math.max(lift, cover.liftAt(x, z));
  return sampleElevation(x, z) + lift;
}
