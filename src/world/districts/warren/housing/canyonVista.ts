import type * as THREE from 'three';
import type { FacadeBuilder } from '../../facadeKit';
import { Site, type Vec3 } from '../../sio/kit';
import { pergola } from './halls';
import { asl, Massing, type Block, type Deck, type Rect, type Side } from './massing';

/*
 * Canyon Vista, Warren's dining hall. It stands on two levels: the offices and serving hall at the top of the bank,
 * the marketplace entrance and the tiled pavilion on the plaza 4.5 m below. Plan and heights from the 2024 lidar and
 * the aerial, the sign, rails and glazing from the 2019 project photographs. Both buildings use one grid.
 */
const ORIGIN = { x: 408.32, z: -308.63 }, ANGLE = 45.39;
const LOW = -14.4, HIGH = -9.85, ROOF = -5.45;

const look = (site: Site) => ({
  stucco: site.tone(0xf0e2cb), roof: site.tone(0xb3b5a9), coping: site.m.plain(0xe9e6de, 0.6), joint: site.m.plain(0xc4b8a4, 0.95), base: site.tone(0xcbb596),
  red: site.m.plain(0xa03c30, 0.6), rail: site.m.plain(0xb7babb, 0.45, 0.4), frame: site.m.plain(0x2b2c2d, 0.5, 0.3), glass: site.glazing(), slab: site.tone(0xd3cdc0),
  tile: site.pattern('paving', 0xb7a48c), vent: site.m.plain(0xc4c3bd, 0.6, 0.3), sign: site.m.plain(0xb8322a, 0.55), white: site.m.plain(0xf3f2ee, 0.6),
});
type Look = ReturnType<typeof look>;

/** Rails along the free edges of the upper decks, with gaps where stairs arrive. */
function guards(site: Site, plan: Massing, p: Look, y: number, gaps: readonly Rect[]) {
  for (const { side, at, a } of plan.deckEdges('gallery', y)) {
    const alongU = side.endsWith('v'), b = at - (side.startsWith('+') ? 0.1 : -0.1);
    const point = (t: number): Vec3 => { const [x, z] = plan.at(alongU ? t : b, alongU ? b : t); return [x, asl(y), z]; };
    let from = a[0];
    const cuts = gaps.filter((g) => alongU ? b > g[2] && b < g[3] : b > g[0] && b < g[1]).map((g) => alongU ? [g[0], g[1]] : [g[2], g[3]]).sort((m, n) => m[0] - n[0]);
    for (const [c0, c1] of [...cuts, [a[1], a[1]]]) {
      if (c0 - from > 0.2 && from < a[1]) site.rail([point(from), point(Math.min(c0, a[1]))], p.rail, { height: 1.07, rails: 4, spacing: 1.8 });
      from = Math.max(from, c1);
    }
  }
}

/** Glazing in a wall: middle, width, foot and head. */
type Pane = readonly [side: Side, u: number, v: number, width: number, foot: number, head: number, cols: number];
function glaze(plan: Massing, p: Look, panes: readonly Pane[]) {
  for (const [side, u, v, width, foot, head, cols] of panes) {
    const a = side.endsWith('u') ? v : u;
    plan.find(side, u, v, foot + 1)?.open({ a: [a - width / 2, a + width / 2], y: [foot, head], cols, frame: p.frame, bar: 0.72, deep: 0.25, door: true });
  }
}
/** Ordinary windows wherever a long wall still has room. */
function windows(plan: Massing, p: Look, floor: number, pitch = 4.2) {
  for (const { wall, a } of plan.runs([floor + 0.7, floor + 3.4])) {
    const count = Math.floor((a[1] - a[0]) / pitch);
    for (let i = 0; i < count; i++) { const at = a[0] + (a[1] - a[0]) * (i + 0.5) / count; wall.open({ a: [at - 1.05, at + 1.05], y: [floor + 0.85, floor + 2.75], cols: 3, frame: p.frame, bar: 0.72, deep: 0.2 }); }
  }
}
/** White piers with a red cap carry the red beams. */
function trellis(plan: Massing, p: Look, r: Rect, top: number) {
  pergola(plan, r, top, { post: p.stucco, beam: p.red }, undefined);
  const [u0, u1, v0, v1] = r;
  for (const u of [u0 + 0.3, u1 - 0.3]) for (const v of [v0 + 0.3, v1 - 0.3]) {
    // A narrow walkway keeps its inner side free: there the beams rest on the wall.
    if (plan.top(u, v) > top - 1 || (u1 - u0 < 2 && plan.top(u - 0.6, v) > top)) continue;
    const roof = plan.top(u, v), foot = Math.max(roof, plan.floorAt(u, v, HIGH) ? HIGH : -99, plan.ground(u, v)) - 0.1;
    if (top - foot < 1.6) continue;
    plan.box(p.stucco, [u - 0.28, u + 0.28, v - 0.28, v + 0.28], [foot, top + 0.6], true);
    plan.box(p.red, [u - 0.33, u + 0.33, v - 0.33, v + 0.33], [top + 0.6, top + 0.7]);
  }
}

const hall: FacadeBuilder = (context) => {
  const site = Site.facade(context), p = look(site);
  const block = (top: number, ...rects: Rect[]): Block[] => rects.map((at) => ({ at, top }));
  const solidDecks: Rect[] = [[-10.7, -5, -20, -10.4], [-10, -4.8, 9.4, 19.2], [-12.3, -10.7, -12.3, -8], [8.6, 20.6, -11.8, -7.7]];
  const overhangs: Rect[] = [[-7, 5, -24, -21.4], [3.5, 6.7, -21.4, -18.4], [6.7, 8.6, -20, -10.4]];
  const blocks = [
    ...block(ROOF, [-5, 3.5, -21.4, -18.4], [-5, 6.7, -18.4, -10.4], [-10.7, 9, -10.4, -7.7], [-20.2, 17, -7.7, -5], [-20.2, 20.2, -5, 3.3], [-23.2, -20.2, -4.4, 4.3], [-20.2, 17.4, 3.3, 9.4], [-4.8, 17.4, 9.4, 17], [-2.3, 0.3, -27.5, -21.4]),
    ...block(-2.8, [-10.4, 6.6, -4.8, 3.7], [-4.9, 3.7, -10.4, 9.4]), ...block(-2.6, [-2.3, 0.3, -27.5, -24.4]),
    ...solidDecks.map((at) => ({ at, top: HIGH - 0.3 })),
  ];
  const decks: Deck[] = [...solidDecks, ...overhangs].map((at) => ({ at, floors: [HIGH], kind: 'gallery' }));
  const plan = new Massing(site, ORIGIN, ANGLE, blocks, decks, -15.6, 0.3);

  glaze(plan, p, [
    ['+u', 6.7, -15.4, 7.2, LOW + 0.05, LOW + 3.6, 6], ['+u', 6.7, -15.4, 6, HIGH + 0.05, HIGH + 3.2, 5], ['-v', -3.6, -21.4, 2, LOW + 0.05, LOW + 3.4, 2], ['-v', 1.9, -21.4, 2.6, LOW + 0.05, LOW + 3.4, 3],
    ['-v', 13, -7.7, 5.4, HIGH + 0.05, HIGH + 3.2, 5], ['+v', -1.2, 17, 4.8, HIGH + 0.05, HIGH + 3.2, 4], ['-u', -5, -14.4, 5, HIGH + 0.05, HIGH + 3.2, 4], ['-u', -4.8, 13.2, 4.4, HIGH + 0.05, HIGH + 3.2, 4],
    ['+u', 20.2, -0.9, 5, HIGH + 0.05, HIGH + 3.2, 4], ['-u', -23.2, 0, 5.4, HIGH + 0.7, HIGH + 3.2, 5], ['-v', -1, -27.5, 1, -4.6, -3.4, 1], ['+u', 0.3, -26, 1, -4.6, -3.4, 1],
  ]);
  windows(plan, p, HIGH);
  windows(plan, p, LOW, 5);
  for (const { wall, a } of plan.runs([-4.6, -3.2])) {
    const count = Math.floor((a[1] - a[0]) / 4.4);
    for (let i = 0; i < count; i++) { const at = a[0] + (a[1] - a[0]) * (i + 0.5) / count; wall.open({ a: [at - 0.9, at + 0.9], y: [-4.75, -3.55], cols: 3, frame: p.frame, deep: 0.16 }); }
  }

  for (const { at } of decks) plan.box(p.slab, at, [HIGH - 0.28, HIGH], true, true);
  for (const [u, v] of [[-6.6, -23.6], [-3.2, -23.6], [1.6, -23.6], [4.6, -23.6], [6.3, -21], [8.2, -19.6]]) plan.box(p.stucco, [u - 0.28, u + 0.28, v - 0.28, v + 0.28], [LOW - 0.5, HIGH - 0.28], true);
  guards(site, plan, p, HIGH, [[-12.4, -11.9, -10.2, -8.1], [-10.9, -4.7, 18.9, 19.3], [20.2, 20.8, -11.8, -7.7], [-10.6, -7, -20.2, -19.7], [-7.2, -6.7, -23.3, -21.5]]);

  // The stair from the lower yard up to the west deck.
  const at = (u: number, v: number, y: number): Vec3 => { const [x, z] = plan.at(u, v); return [x, asl(y), z]; };
  site.stairs(p.slab, at(-20.4, -9.15, LOW), at(-12.3, -9.15, HIGH), 1.9, 0.165, 0.2);
  site.rail([at(-20.4, -10.05, LOW), at(-12.3, -10.05, HIGH)], p.rail, { rails: 2, spacing: 2 });
  for (const [r, top] of [[[-13.5, -12, -20, -12.4], -11.45], [[-12, -10.72, -20, -12.4], -10.9]] as const) { plan.box(p.stucco, r, [LOW - 0.5, top], true); plan.box(site.m.plain(0x55683f, 1), [r[0] + 0.15, r[1] - 0.15, r[2] + 0.2, r[3] - 0.2], [top - 0.1, top + 0.3]); }

  // Red panel over the marketplace doors.
  plan.box(p.sign, [8.95, 9.02, -18.1, -13.5], [-12.25, -5.1]);
  for (const v of [-17.4, -14.2]) plan.box(p.frame, [8.5, 8.96, v - 0.05, v + 0.05], [-5.6, -5.45]);
  for (const v of [-17.4, -14.2]) plan.box(p.frame, [8.5, 8.96, v - 0.05, v + 0.05], [HIGH - 0.2, HIGH - 0.08]);
  const text = (value: string, y: number, height: number, font: string) => { const [x, h, z] = at(9.04, -15.8, y); site.text(value, x, h, z, Math.PI / 2 + plan.yaw, height, '#f7f3ec', font); };
  text('CANYON', -6.05, 1.12, '800 100px "DIN Alternate", Helvetica, Arial, sans-serif');
  text('VISTA', -7.2, 1.12, '800 100px "DIN Alternate", Helvetica, Arial, sans-serif');
  text('MARKETPLACE', -11.6, 0.58, '700 100px "DIN Alternate", Helvetica, Arial, sans-serif');

  for (const [r, top] of [[[-19, -12.4, -10.75, -7.65], -6.4], [[-10.4, -5.4, -19.6, -11.2], -6.3], [[6.85, 8.55, -20, -12], -6.2], [[9.6, 17.2, -10.8, -8.2], -6.3], [[20.5, 22.8, -4.6, 2.9], -6.3],
    [[-9.7, -5, 9.8, 16.8], -6.3], [[-4.6, 7, 17.3, 19.6], -6.3], [[-25.2, -23.4, -4.2, 4.2], -6.3]] as const) trellis(plan, p, r, top);
  plan.build({ wall: p.stucco, roof: p.roof, coping: p.coping, glass: p.glass, joint: p.joint, plinth: { material: p.base, top: LOW + 0.9 } }, [HIGH + 0.02, HIGH + 3.35]);
  for (const [u, v] of [[-2, -1.8], [-2, 2.4], [2.2, -1.8], [2.2, 2.4], [-15, -2], [-14, 5], [12, 0], [2, -14]]) { const y = plan.top(u, v); plan.box(p.vent, [u - 0.5, u + 0.5, v - 0.5, v + 0.5], [y, y + 0.6]); }
  plan.box(p.red, [7, 8.6, -3.2, 3], [ROOF, ROOF + 1.4]);
  for (const v of [-2, 0, 2]) { const [x, z] = plan.at(7.8, v); site.column(p.vent, x, z, asl(ROOF + 1.4), asl(ROOF + 2.1), 0.9); }
  plan.flush();
  return site.finish();
};

const pavilion: FacadeBuilder = (context) => {
  const site = Site.facade(context), p = look(site), room: Rect = [-22, -7, -33, -20.02];
  const plan = new Massing(site, ORIGIN, ANGLE, [{ at: room, top: HIGH - 0.3 }], [{ at: room, floors: [HIGH], kind: 'gallery' }], -15.4, 0.3);
  glaze(plan, p, [
    ['-v', -12.4, -33, 3.6, LOW + 0.05, LOW + 3.2, 4], ['-v', -18.4, -33, 3.6, LOW + 0.5, LOW + 3.2, 4], ['-v', -8.6, -33, 1.6, LOW + 0.5, LOW + 3.2, 2],
    ...[-30.4, -26.5, -22.6].flatMap((v): Pane[] => [['-u', -22, v, 2.8, LOW + 0.5, LOW + 3.2, 3], ['+u', -7, v, 2.8, LOW + 0.5, LOW + 3.2, 3]]),
  ]);
  plan.box(p.tile, room, [HIGH - 0.28, HIGH], true, true);
  guards(site, plan, p, HIGH, [[-10.6, -7, -20.3, -19.8], [-7.3, -6.8, -23.3, -21.5]]);
  pergola(plan, [-18.6, -10.4, -30.6, -22.4], -6, { post: p.stucco, beam: p.red }, HIGH, 0.5, 0.5);
  trellis(plan, p, [-21, -8, -35.2, -33.1], -10.5);
  trellis(plan, p, [-24.1, -22.1, -32, -21], -10.5);
  tables(plan, p, [[-16.5, -28.5], [-12.6, -28.4], [-14.6, -24.6], [-20, -22], [-9, -30.6]], HIGH);
  plan.build({ wall: p.stucco, roof: p.roof, coping: p.coping, glass: p.glass, joint: p.joint, plinth: { material: p.base, top: LOW + 0.45 } }, [LOW + 3.5]);
  plan.flush();
  return site.finish();
};

/** Square tables with four stools. */
export function tables(plan: Massing, p: { vent: THREE.Material; white: THREE.Material }, places: readonly (readonly [u: number, v: number])[], floor?: number) {
  for (const [u, v] of places) {
    const y = floor ?? plan.ground(u, v);
    plan.box(p.white, [u - 0.45, u + 0.45, v - 0.45, v + 0.45], [y + 0.7, y + 0.76]);
    plan.box(p.vent, [u - 0.05, u + 0.05, v - 0.05, v + 0.05], [y, y + 0.7]);
    for (const [du, dv] of [[0.85, 0], [-0.85, 0], [0, 0.85], [0, -0.85]]) plan.box(p.vent, [u + du - 0.2, u + du + 0.2, v + dv - 0.2, v + dv + 0.2], [y + 0.02, y + 0.45]);
    plan.collide([u - 0.45, u + 0.45, v - 0.45, v + 0.45], [y, y + 0.76]);
  }
}

export const canyonVista: Record<string, FacadeBuilder> = {
  osm_canyon_vista_administration_building_31818563: hall,
  osm_canyon_vista_restaurant_439620065: pavilion,
};
