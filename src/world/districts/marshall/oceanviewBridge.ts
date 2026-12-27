import type { PlanPoint } from '../facadeKit';
import { groundAsl, type Site, type Vec3 } from '../sio/kit';
import { asl } from './plan';

/**
 * Footbridge from the dining floor of Oceanview Terrace over Scholars Drive to the walk that leads on to Ridge Walk.
 * The line is that of OpenStreetMap way 77707337 and of the aerial, and the ends are the dining floor and the walk.
 */
const WEST: PlanPoint = [-461.1, -200.3], EAST: PlanPoint = [-416, -178.2], HIGH = asl(20.95), WIDTH = 2.5, WALL = -201.42;

export function oceanviewBridge(site: Site): void {
  const { m } = site, concrete = site.tone(0xb9b3a5), dark = m.plain(0x3b3a37, 0.55, 0.35), glass = m.glass(0x6794a8, 0xffdfa8), rail = m.plain(0x4c5254, 0.5, 0.4);
  const low = groundAsl(...EAST) + 0.08, dx = EAST[0] - WEST[0], dz = EAST[1] - WEST[1], run = Math.hypot(dx, dz), sx = dx / run, sz = dz / run, yaw = Math.atan2(sx, sz);
  /** `t` along the deck from the west, `side` metres to the south of its middle. */
  const at = (t: number, side = 0, up = 0): Vec3 => [WEST[0] + dx * t - sz * side, HIGH + (low - HIGH) * t + up, WEST[1] + dz * t + sx * side];
  const half = WIDTH / 2;

  site.beam(concrete, at(0, 0, -0.14), at(1, 0, -0.14), WIDTH, 0.28);
  for (const side of [-0.75, 0.75]) site.beam(concrete, at(0, side, -0.55), at(1, side, -0.55), 0.42, 0.6);
  site.ramp(at(0), at(1), WIDTH, true);
  site.box(concrete, EAST[0], EAST[1], groundAsl(...EAST) - 2.2, low - 0.03, WIDTH + 0.3, 0.7, yaw, true, true);
  // One pier on the verge of the car park and one in the bank, clear of the road and its pavements.
  for (const x of [-452.2, -433.4]) {
    const t = (x - WEST[0]) / dx, [px, y, pz] = at(t);
    site.box(concrete, px, pz, y - 1.3, y - 0.8, WIDTH - 0.3, 0.7, yaw);
    site.column(concrete, px, pz, groundAsl(px, pz) - 0.8, y - 1.2, 0.75, true);
  }

  // Landing against the building, which narrows to the west.
  const south = at(0, half), back: PlanPoint = [-464.6, south[2] + (-464.6 - south[0]) * sz / sx];
  const landing: PlanPoint[] = [[-464.6, WALL], [at(0, -half)[0], WALL], [south[0], south[2]], back];
  site.prism(concrete, landing, HIGH - 0.4, HIGH);
  site.deck(landing, HIGH - 0.4, HIGH, 0.3);
  site.column(concrete, -463.2, -200.9, groundAsl(-463.2, -200.9) - 0.8, HIGH - 0.3, 0.55, true);
  const railing = { infill: 'pickets', spacing: 2.4, size: 0.045, height: 1.1 } as const, edge = half - 0.07;
  site.rail([at(0, -edge), at(1, -edge)], rail, railing);
  site.rail([[-464.53, HIGH, WALL + 0.05], [-464.53, HIGH, back[1] - 0.07], at(0, edge), at(1, edge)], rail, railing);
  for (const side of [-half, half]) { const [x, y, z] = at(0.5, side); site.collide(x, z, y - 0.8, y + 1.9, 0.08, run, yaw); }
  site.collide(-464.6, (WALL + back[1]) / 2, HIGH, HIGH + 1.1, 0.08, back[1] - WALL);
  site.collide((-464.6 + south[0]) / 2, (back[1] + south[2]) / 2, HIGH, HIGH + 1.1, 0.08, Math.hypot(south[0] + 464.6, south[2] - back[1]), yaw);

  // Pair of glazed doors in the southern window of the dining room.
  const x = OCEANVIEW_BRIDGE_DOOR[0], z = WALL + 0.06;
  site.box(glass, x, z + 0.02, HIGH, HIGH + 2.3, 1.6, 0.05);
  for (const off of [-0.8, 0, 0.8]) site.box(dark, x + off, z + 0.05, HIGH, HIGH + 2.38, off ? 0.1 : 0.12, 0.1);
  for (const [y0, y1] of [[0, 0.14], [2.28, 2.4]]) site.box(dark, x, z + 0.05, HIGH + y0, HIGH + y1, 1.7, 0.1);
  for (const off of [-0.13, 0.13]) site.beam(rail, [x + off, HIGH + 0.75, z + 0.14], [x + off, HIGH + 1.35, z + 0.14], 0.03);
}

/** Outline that trunks and crowns keep clear of: the deck between its middle line and 1.5 m to each side. */
export const OCEANVIEW_BRIDGE: Array<[number, number]> = [[-463.4, -199.8], [-462.1, -202.5], [-415.3, -179.5], [-416.7, -176.9]];
/** Middle of the doors on the campus map. */
export const OCEANVIEW_BRIDGE_DOOR: PlanPoint = [-461.9, WALL];
