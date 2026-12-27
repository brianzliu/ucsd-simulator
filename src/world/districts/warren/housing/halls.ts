import type * as THREE from 'three';
import type { FacadeBuilder } from '../../facadeKit';
import { Site, type Vec3 } from '../../sio/kit';
import { BATES, BROWN, FRANKFURTER, HARLAN, STEWART, type HallPlan } from './hallData';
import { asl, Massing, type Deck, type Rect, type Run, type Side } from './massing';
import { switchback } from './switchback';

/*
 * Warren's residence halls, from the Wikimedia Commons view over the green: cream stucco, red window frames that turn
 * the outside corners, red glazed living rooms with a balcony at the ends, and open stairs behind two tall pillars
 * under a red pergola. Faces without a photograph repeat the same parts.
 */
const palette = (site: Site) => ({
  stucco: site.tone(0xf2e0c6), roof: site.tone(0xd6d3ca), coping: site.m.plain(0xe6e5e0, 0.5, 0.15), plinth: site.tone(0xb4aea2), slab: site.tone(0xd5cdbf),
  joint: site.m.plain(0xbfb09a, 0.95), red: site.m.plain(0x8c2820, 0.55), rail: site.m.plain(0xa5473a, 0.5, 0.15), orange: site.m.plain(0xd9913a, 0.6),
  tan: site.m.plain(0xc9a986, 0.7), teal: site.m.plain(0x2e5a69, 0.6), door: site.m.plain(0x9a3a30, 0.6), vent: site.m.plain(0xc4c3bd, 0.6, 0.3), glass: site.glazing(),
  lamp: site.m.glass(0xe9dcc0, 0xffd9a0),
});
export type HallPalette = ReturnType<typeof palette>;

/** Two beams across the short way on their posts, rafters over them. */
export function pergola(plan: Massing, r: Rect, top: number, p: { post: THREE.Material; beam: THREE.Material }, foot: number | undefined, size = 0.5, above = 0.35) {
  const [u0, u1, v0, v1] = r, alongU = u1 - u0 > v1 - v0, long = alongU ? u1 - u0 : v1 - v0;
  const rect = (a0: number, a1: number, b0: number, b1: number): Rect => alongU ? [u0 + a0, u0 + a1, v0 + b0, v0 + b1] : [u0 + b0, u0 + b1, v0 + a0, v0 + a1];
  const wide = alongU ? v1 - v0 : u1 - u0;
  for (const b of [0.18, wide - 0.18]) plan.box(p.beam, rect(-0.45, long + 0.45, b - 0.09, b + 0.09), [top - 0.42, top - 0.14]);
  const count = Math.max(3, Math.round(long / 0.62));
  for (let i = 0; i <= count; i++) { const a = long * i / count; plan.box(p.beam, rect(a - 0.05, a + 0.05, -0.4, wide + 0.4), [top - 0.14, top]); }
  if (foot === undefined) return;
  for (const a of [0.25, long - 0.25]) for (const b of [0.18, wide - 0.18]) {
    const [u, v] = alongU ? [u0 + a, v0 + b] : [u0 + b, v0 + a];
    if (plan.top(u, v) > top - 1) continue;
    plan.box(p.post, [u - size / 2, u + size / 2, v - size / 2, v + size / 2], [Math.max(foot, plan.top(u, v)), top + above], true);
  }
}

const hall = (data: HallPlan): FacadeBuilder => (context) => {
  const site = Site.facade(context), p = palette(site), level = (k: number) => data.floor + data.storey * k;
  const probe = new Massing(site, context.origin, data.angle, data.blocks, [], -99);
  const lowest = Math.min(...data.blocks.flatMap(({ at: [a, b, c, d] }) => [[a, c], [b, c], [a, d], [b, d]].map(([u, v]) => probe.ground(u, v)))) - 0.6;
  const decks: Deck[] = data.patios.flatMap(({ balcony, floors }) => floors > 1 ? [{ at: balcony, kind: 'balcony' as const, floors: Array.from({ length: floors - 1 }, (_, i) => level(i + 1)) }] : []);
  for (const { at, floor } of data.terraces ?? []) decks.push({ at, kind: 'gallery', floors: [floor] });
  // Terraces are the roofs of the rooms below them.
  const blocks = [...data.blocks, ...(data.terraces ?? []).map(({ at, floor }) => ({ at, top: floor - 0.3 }))];
  const plan = new Massing(site, context.origin, data.angle, blocks, decks, lowest, 0.3);
  const ground = (u: number, v: number) => plan.ground(u, v);

  // Living rooms: red glazing the full height of each floor, a transom above the doors.
  for (const { side, u, v, width, floors } of data.patios) for (let k = 0; k < floors; k++) {
    const wall = plan.find(side, u, v, level(k) + 1), a = side.endsWith('u') ? v : u;
    if (!wall || Math.abs(wall.at - (side.endsWith('u') ? u : v)) > 1) continue;
    const foot = k ? level(k) + 0.05 : Math.max(level(0) + 0.05, ground(...wall.grid(a, 0.5)));
    wall.open({ a: [a - width / 2, a + width / 2], y: [foot, level(k) + 2.5], cols: width > 2 ? 4 : 2, frame: p.red, bar: 0.76, deep: 0.22, door: true });
    wall.box(p.red, [a - width / 2 - 0.12, a + width / 2 + 0.12], [level(k) + 2.5, level(k) + 2.66], [0, 0.14]);
  }

  // Stair bays: a red door on every landing, and no windows behind the flights.
  for (const stair of data.stairs) {
    const [u0, u1, v0, v1] = stair.at, alongU = stair.arrive.endsWith('u'), sign = stair.arrive.startsWith('+') ? 1 : -1;
    const end = alongU ? (sign > 0 ? u1 : u0) : sign > 0 ? v1 : v0, long = alongU ? u1 - u0 : v1 - v0, landing = long > 6 ? 2.4 : 1.45, half = long > 6 ? 1.4 : 1.15;
    const middle = end - sign * landing / 2, across = alongU ? (stair.inner === '+v' ? v1 : v0) : stair.inner === '+u' ? u1 : u0;
    const facing = (stair.inner.startsWith('+') ? stair.inner.replace('+', '-') : stair.inner.replace('-', '+')) as Side;
    const levels = [ground(alongU ? middle : (u0 + u1) / 2, alongU ? (v0 + v1) / 2 : middle)];
    for (let k = 1; k <= stair.floors; k++) if (level(k) > levels[0] + 1.6) levels.push(level(k));
    for (const y of levels) {
      const [u, v] = alongU ? [middle, across] : [across, middle], wall = plan.find(facing, u, v, y + 0.6);
      if (!wall || Math.abs(wall.at - across) > 1.2) continue;
      if (wall.open({ a: [middle - 0.48, middle + 0.48], y: [y + 0.02, y + 2.1], fill: p.door, frame: p.red, door: true, deep: 0.12 })) wall.box(p.lamp, [middle + 0.56, middle + 0.68], [y + 1.9, y + 2.1], [0, 0.1]);
    }
    switchback(plan, { at: stair.at, arrive: stair.arrive, inner: stair.inner, levels, landing, half, tread: p.slab, slab: p.slab, steel: p.rail, stringer: p.slab });
    // Two square pillars on the outer edge of the landing carry the pergola, two more stand against the wall above it.
    const roof: Rect = alongU ? [Math.min(end, end - sign * 3), Math.max(end, end - sign * 3), v0 - 0.15, v1 + 0.15] : [u0 - 0.15, u1 + 0.15, Math.min(end, end - sign * 3), Math.max(end, end - sign * 3)];
    const outer = alongU ? (across === v0 ? v1 : v0) : across === u0 ? u1 : u0, out = Math.sign(outer - across);
    for (const a of [end + sign * 0.2, end - sign * (landing + 0.35)]) for (const [b, low] of [[outer + out * 0.22, levels[0] - 0.5], [across + out * 0.2, plan.top(alongU ? a : across - out * 0.5, alongU ? across - out * 0.5 : a)]]) {
      if (low > stair.top - 0.6) continue;
      if (b !== outer + out * 0.22 && low === -Infinity) continue;
      const w = 0.24, at: Rect = alongU ? [a - w, a + w, b - w, b + w] : [b - w, b + w, a - w, a + w];
      const inside = b !== outer + out * 0.22;
      const placed: Rect = inside ? (alongU ? [at[0], at[1], at[2] - out * 0.75, at[3] - out * 0.75] : [at[0] - out * 0.75, at[1] - out * 0.75, at[2], at[3]]) : at;
      plan.box(p.stucco, placed, [low, stair.top + 0.38], !inside);
    }
    pergola(plan, roof, stair.top, { post: p.stucco, beam: p.red }, undefined);
  }
  const behind = (run: Run, a: number) => {
    const [u, v] = run.wall.grid(a, 0.5);
    return data.stairs.some(({ at: [u0, u1, v0, v1] }) => u > u0 - 0.3 && u < u1 + 0.3 && v > v0 - 0.3 && v < v1 + 0.3);
  };

  // Windows meet at the outside corners; long walls have single ones between.
  const posts = new Set<string>();
  for (let k = 0; k < 5; k++) for (const run of plan.runs([level(k) + 0.4, level(k) + 2.35])) {
    const { wall, a, corner } = run, length = a[1] - a[0], y = [level(k) + 0.5, level(k) + 2.3] as const;
    const teal = wall.side === '-u', window = (from: number, to: number) => {
      if (behind(run, (from + to) / 2) || !wall.open({ a: [from, to], y, frame: p.red, bar: 0.3, deep: 0.14, cols: to - from > 1.1 ? 2 : 1 })) return false;
      wall.box(p.stucco, [from - 0.05, to + 0.05], [y[0] - 0.16, y[0]], [0, 0.07]);
      wall.box(teal ? p.teal : p.tan, [from - 0.12, to + 0.12], [y[1] + 0.04, y[1] + 0.1], [0, 0.5]);
      wall.box(teal ? p.teal : p.red, [from - 0.14, to + 0.14], [y[1] + 0.02, y[1] + 0.12], [0.46, 0.52]);
      return true;
    };
    const wide = Math.min(length > 3 ? 1.25 : 0.75, (length - 0.3) / 2);
    if (wide > 0.35) for (const i of [0, 1] as const) {
      if (!corner[i]) continue;
      if (!window(i ? a[1] - wide : a[0], i ? a[1] : a[0] + wide)) continue;
      const key = wall.grid(a[i], 0).map((n) => n.toFixed(1)).join() + k;
      if (posts.has(key)) continue;
      posts.add(key);
      wall.box(p.red, i ? [a[1] - 0.15, a[1] - 0.005] : [a[0] + 0.005, a[0] + 0.15], y, [-0.15, -0.005]);
    }
    const from = a[0] + (corner[0] ? 2.4 : 1), to = a[1] - (corner[1] ? 2.4 : 1);
    const middle = to - from > 3.4 ? Math.round((to - from) / 3.2) : length > 2.6 && !(corner[0] && corner[1]) ? 1 : 0;
    for (let i = 0; i < middle; i++) { const at = from + (to - from) * (i + 0.5) / middle; window(at - 0.6, at + 0.6); }
  }

  // Balconies: thin slab with an orange edge and red rails.
  const line = (from: Vec3, to: Vec3) => {
    site.rail([from, to], p.rail, { height: 1.02, rails: 1, size: 0.05, spacing: 1.6, collide: false });
  };
  for (const { at, floors } of decks) for (const y of floors) plan.box(p.slab, at, [y - 0.24, y], true, true);
  for (const { at, kind, floors } of decks) if (kind === 'balcony') for (const y of floors) plan.box(p.orange, [at[0] + 0.04, at[1] - 0.04, at[2] + 0.04, at[3] - 0.04], [y - 0.32, y - 0.23]);
  for (const y of new Set(decks.flatMap(({ floors }) => floors))) for (const kind of ['balcony', 'gallery'] as const) for (const { side, at, a } of plan.deckEdges(kind, y)) {
    const alongU = side.endsWith('v'), sign = side.startsWith('+') ? 1 : -1, b = at - sign * 0.06;
    const point = (t: number): Vec3 => { const [x, z] = plan.at(alongU ? t : b, alongU ? b : t); return [x, asl(y), z]; };
    line(point(a[0] + 0.03), point(a[1] - 0.03));
    plan.collide(alongU ? [a[0], a[1], b - 0.05, b + 0.05] : [b - 0.05, b + 0.05, a[0], a[1]], [y, y + 1.05]);
    if (kind === 'gallery') plan.box(p.red, alongU ? [a[0], a[1], b - 0.05, b + 0.09] : [b - 0.05, b + 0.09, a[0], a[1]], [y - 0.36, y + 0.04]);
  }
  for (const { floor, pergola: roof, top } of data.terraces ?? []) {
    if (roof && top) pergola(plan, roof, top, { post: p.stucco, beam: p.red }, floor, 0.42);
  }
  for (const [r, top] of data.covers ?? []) pergola(plan, r, top, { post: p.stucco, beam: p.red }, ground((r[0] + r[1]) / 2, (r[2] + r[3]) / 2) - 0.4, 0.36, 0.15);

  const joints = Array.from({ length: 6 }, (_, k) => [level(k) + 0.2, level(k) + 2.62]).flat();
  plan.build({ wall: p.stucco, roof: p.roof, coping: p.coping, glass: p.glass, joint: p.joint, plinth: { material: p.plinth, top: data.floor + 0.08 } }, joints);
  for (const { at: [u0, u1, v0, v1] } of data.blocks) {
    if ((u1 - u0) * (v1 - v0) < 24) continue;
    const u = (u0 + u1) / 2 + 0.8, v = (v0 + v1) / 2 - 0.9, y = plan.top(u, v);
    plan.box(p.vent, [u - 0.5, u + 0.5, v - 0.4, v + 0.4], [y, y + 0.7]);
  }
  const [side, u, v, y] = data.sign, wall = plan.find(side, u, v, y);
  if (wall) { const [x, , z] = wall.point(side.endsWith('u') ? v : u, y, 0.03); site.text(data.name.toUpperCase(), x, asl(y), z, wall.yaw, 0.42, '#7c241d', '700 100px Helvetica, Arial, sans-serif'); }
  plan.flush();
  return site.finish();
};

export const halls: Record<string, FacadeBuilder> = {
  osm_bates_hall_31817939: hall(BATES),
  osm_brown_hall_31817687: hall(BROWN),
  osm_stewart_hall_31817117: hall(STEWART),
  osm_frankfurter_hall_31819503: hall(FRANKFURTER),
  osm_harlan_hall_31819997: hall(HARLAN),
};
