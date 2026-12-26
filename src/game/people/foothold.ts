/** Finds where a foot can stand: whole on a tread, or on its ball where the tread is too short. */
import type { Frame } from './body';
import { clamp } from './quat';

/** Ground height near `y` at a world point. */
export type Ground = (x: number, z: number, y: number) => number;

interface Standing { y: number; scale: number; ground: Ground }

/** Look this far above the body for ground: treads ahead on a steep flight are well over knee height. */
export const FOOT_REACH = 0.85;

/** Feet reach down a step or two, not over the edge of a wall. */
export const groundNear = (p: Standing, x: number, z: number): number => clamp(p.ground(x, z, p.y), p.y - 0.62, p.y + 0.62);

/** The latest answer of `findFoothold`. */
export const foothold = {
  /** World point on the ground below the ankle of the flat foot. */
  x: 0, y: 0, z: 0,
  /** Uphill angle along the foot. */
  slope: 0,
  /** Step edges close to the landing, and the depth of a tread when there are two of them or more. */
  edges: 0, tread: 0,
};

const GRID = 0.014, SPAN = 0.3;
/** A height change over one grid cell that is a step rather than a slope. */
const EDGE = 0.045;
const heights = new Float32Array(80);

/**
 * Looks along the foot, pointed along `yaw`, around a wanted point. Level and sloping ground costs five samples.
 * `other` is the height of the foot that carries the weight, which tells a climb from a descent. `treads` is how
 * many the step should take.
 */
export function findFoothold(p: Standing, sole: Frame['sole'], x: number, z: number, yaw: number, other: number, treads: number): void {
  const k = p.scale, ux = Math.sin(yaw), uz = Math.cos(yaw);
  const heel = sole.heel * k, ball = sole.ball * k, toe = (sole.toe + 0.004) * k;
  const at = (along: number): number => groundNear(p, x + ux * along, z + uz * along);
  foothold.x = x; foothold.z = z;
  foothold.edges = foothold.tread = 0;
  const h0 = at(heel - SPAN * 0.75), h1 = at(heel), h2 = at(ball), h3 = at(toe + 0.1), h4 = at(toe + SPAN);
  const slope = (h2 - h1) / (ball - heel);
  const off = (h: number, along: number): number => Math.abs(h - h1 - slope * (along - heel));
  if (Math.abs(slope) < 0.5 && off(h0, heel - SPAN * 0.75) < 0.035 && off(h3, toe + 0.1) < 0.03 && off(h4, toe + SPAN) < 0.045) {
    foothold.y = h1 - slope * heel;
    foothold.slope = Math.atan(slope);
    return;
  }

  const start = heel - SPAN - GRID, count = Math.min(heights.length, Math.ceil((toe - heel + 2 * SPAN) / GRID) + 3);
  let edges = 0, first = 0, last = 0, sign = 0;
  for (let i = 0; i < count; i++) {
    heights[i] = at(start + i * GRID);
    if (!i) continue;
    const step = heights[i] - heights[i - 1];
    if (Math.abs(step) < EDGE) continue;
    // Two cells can share one riser.
    if (edges && (i - last) * GRID < 0.12) { last = i; continue; }
    if (edges && Math.sign(step) !== sign) { edges++; continue; }
    if (!edges) { first = i; sign = Math.sign(step); }
    last = i;
    edges++;
  }
  foothold.edges = Math.max(1, edges);
  if (edges >= 2 && last > first) {
    const depth = ((last - first) * GRID) / (edges - 1);
    if (depth > 0.18 && depth < 0.75) foothold.tread = depth;
  }
  const index = (along: number): number => clamp(Math.round((along - start) / GRID), 0, count - 1);
  const under = (along: number): number => clamp(Math.floor((along - start) / GRID + 0.02), 0, count - 2);
  const height = (along: number): number => heights[index(along)];
  let best = Infinity, move = 0, level = Math.max(h1, h2);
  const reach = Math.floor(SPAN / GRID);
  for (let i = -reach; i <= reach; i++) {
    const s = i * GRID, stand = height(s + ball), climbing = stand > other + 0.02;
    let cost = Math.abs(s);
    // A ledge too high to step onto, a drop, or the tread after next is no place to stand while there is another.
    if (Math.abs(stand - other) > (treads > 1 ? 0.46 : 0.26)) cost += treads > 1 ? 0.5 : 0.16;
    // In a flight each foot takes its own tread.
    if (edges > 1 && Math.abs(stand - other) < 0.05) cost += 0.12;
    // Nothing may stick up through the foot, in front of the toes or behind the heel.
    for (let j = under(s + heel - (climbing ? 0 : 0.008)); j <= under(s + toe) + 1; j++) if (heights[j] > stand + 0.03) cost += 1;
    if (height(s + heel) < stand - 0.03) cost += climbing ? 0.035 : 0.12;
    if (height(s) < stand - 0.03) cost += 0.13;
    if (height(s + (heel + ball) / 2) < stand - 0.03) cost += 0.1;
    if (height(s + ball + 0.02) < stand - 0.03) cost += 0.3;
    if (height(s + toe) < stand - 0.03) cost += climbing ? 0.08 : 0.05;
    if (cost < best) { best = cost; move = s; level = stand; }
  }
  foothold.x = x + ux * move;
  foothold.z = z + uz * move;
  // A tread can fall a little for drainage.
  const back = height(move + heel), tilt = (level - back) / (ball - heel);
  foothold.slope = Math.abs(tilt) < 0.12 ? Math.atan(tilt) : 0;
  foothold.y = Math.abs(tilt) < 0.12 ? back - tilt * heel : level;
}
