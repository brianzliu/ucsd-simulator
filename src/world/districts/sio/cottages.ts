import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { own } from './blocks';
import { Frame, groundAsl, lowest, Site, turned } from './kit';
import type { Opening } from './kit';

const paints = (site: Site) => ({
  clap: site.pattern('boardsH', 0xe6dfc9), trim: site.m.plain(0x8d938b, 0.75), roof: site.pattern('shingle', 0x8c8e8a), sash: site.m.plain(0x2b2f31, 0.6),
  deck: site.pattern('boardsH', 0x8f8a80), rail: site.m.plain(0x84817a, 0.85), white: site.m.plain(0xf0ede2, 0.7),
});

/** Clapboard box with sash windows in painted surrounds under a shingled gable. */
function gable(site: Site, cx: number, cz: number, long: number, wide: number, yaw: number, floor: number, head: number, rise: number, doorAt?: PlanPoint, hip = false) {
  const c = paints(site), ring = turned(cx, cz, long, wide, yaw);
  site.walls(ring, head, c.clap, (edge) => {
    const n = Math.max(1, Math.round(edge.length / 3.4)), holes: Opening[] = [];
    const u = doorAt ? (doorAt[0] - edge.a[0]) * edge.dir[0] + (doorAt[1] - edge.a[1]) * edge.dir[1] : -1;
    const near = doorAt && u > 0 && u < edge.length && Math.abs((doorAt[0] - edge.a[0]) * edge.normal[0] + (doorAt[1] - edge.a[1]) * edge.normal[1]) < 2;
    if (near) holes.push({ u0: u - 0.55, u1: u + 0.55, y0: floor, y1: floor + 2.1, fill: c.trim, door: true });
    for (let i = 0; i < n; i++) {
      const m = edge.length * (i + 0.5) / n;
      if (near && Math.abs(m - u) < 1.6) continue;
      holes.push({ u0: m - 0.75, u1: m + 0.75, y0: floor + 0.95, y1: floor + 2.1, cols: 2, rows: 2, frame: c.sash });
      for (const s of [-0.83, 0.83]) site.onEdge(c.trim, edge, m + s - 0.09, m + s + 0.09, floor + 0.8, floor + 2.26, 0, 0.05);
      for (const y of [floor + 0.82, floor + 2.14]) site.onEdge(c.trim, edge, m - 0.92, m + 0.92, y, y + 0.13, 0, 0.06);
    }
    return holes;
  }, { depth: 0.14 });
  for (const edge of edgesOf(orientRing(ring))) for (const u of [0.06, edge.length - 0.06]) site.onEdge(c.white, edge, u - 0.06, u + 0.06, lowest(ring) - 0.4, head, 0, 0.04);
  site.pitched(c.roof, cx, cz, long + 1.1, wide + 1.2, yaw, head - 0.05, rise, hip, c.trim, c.clap, 0.16);
}

/** Martin Johnson House (T-29): cream clapboard cottage with a broad sea deck. */
export const buildMartinJohnson: FacadeBuilder = (context) => {
  const site = Site.facade(context), c = paints(site), floor = 44.75;
  const main = new Frame(-1435.05, 1340.2, 0.565, 0.825);
  const [cx, cz] = main.at(0, -3.3);
  gable(site, cx, cz, 15.6, 6.6, main.yaw, floor, 47.4, 2);
  gable(site, -1426.7, 1333.3, 8.2, 6.6, 0.6, floor, 47.4, 2, [-1424.8, 1336]);
  // Porch bay breaking forward onto the deck.
  gable(site, ...main.at(0.6, 1), 5.2, 3.6, main.yaw + Math.PI / 2, floor, 47.4, 1.5);
  const sign = turnedFace(-1426.7, 1333.3, 0.6, 4.18);
  site.text('Martin Johnson House', sign[0], 47.35, sign[1], 0.6 + Math.PI / 2, 0.22, '#f2efe4', undefined, '#4d5148');
  // Deck: grey boards, baluster rail, white clapboard skirt, steps at the south end.
  const deck = main.rect(-8.5, 0.05, 8.8, 7.4), [dx, dz] = main.at(0.15, 3.7), foot = lowest(deck) - 0.5;
  site.prism(c.clap, main.rect(-8.3, 0.1, 8.6, 7.2), foot, floor - 0.12);
  site.prism(c.deck, deck, floor - 0.14, floor);
  site.collide(dx, dz, foot, floor, 17.3, 7.35, main.yaw, true, 'sio_deck');
  const p = (s: number, t: number) => main.p(s, floor, t), rail = { infill: 'pickets' as const, height: 0.95, spacing: 1.9, size: 0.09 };
  site.rail([p(-8.4, 0.2), p(-8.4, 7.3), p(8.7, 7.3), p(8.7, 4.4)], c.rail, rail);
  site.rail([p(8.7, 2.2), p(8.7, 0.2)], c.rail, rail);
  const [sx, sz] = main.at(8.8, 3.3), [fx, fz] = main.at(10.6, 3.3);
  site.stairs(c.deck, [fx, groundAsl(fx, fz), fz], [sx, floor, sz], 2);
  return site.finish();
};

const turnedFace = (x: number, z: number, yaw: number, along: number): PlanPoint => [x + Math.cos(yaw) * along, z - Math.sin(yaw) * along];

/** T-31, a smaller cottage of the same row. */
export const buildT31: FacadeBuilder = (context) => {
  const { site, door } = own(context);
  gable(site, -1416.3, 1300.1, 13, 7.6, -1.04, 47.35, 50, 2.1, [door.x, door.z]);
  return site.finish();
};

/** Old Director's House (T-16): two-storey clapboard house under a brown hipped roof. */
export const buildOldDirector: FacadeBuilder = (context) => {
  const { site, door } = own(context), c = paints(site), brown = site.pattern('shingle', 0x6d5342), yaw = 0.45;
  const [x, z] = [-1435, 1685.8], ring = turned(x, z, 11.6, 12.6, yaw), floor = 20.2;
  site.walls(ring, 26, c.clap, (edge) => {
    const n = 4, u = (door.x - edge.a[0]) * edge.dir[0] + (door.z - edge.a[1]) * edge.dir[1];
    const near = edge.normal[1] > 0.7;
    return [floor, floor + 3].flatMap((y, level) => Array.from({ length: n }, (_, i): Opening => {
      const m = edge.length * (i + 0.5) / n;
      return near && !level && Math.abs(m - u) < edge.length / n / 2
        ? { u0: m - 0.6, u1: m + 0.6, y0: floor, y1: floor + 2.2, fill: c.sash, door: true }
        : { u0: m - 0.6, u1: m + 0.6, y0: y + 0.8, y1: y + 2.2, cols: 2, rows: 2, frame: c.white };
    }));
  }, { depth: 0.16 });
  site.pitched(brown, x, z, 13.2, 14, yaw, 25.95, 3, true, c.white);
  site.box(site.pattern('block', 0x8d5a45), x + 2.6, z - 2, 26.5, 30, 0.9, 0.7, yaw);
  return site.finish();
};
