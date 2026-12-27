import type { FacadeBuilder } from '../facadeKit';
import { Fittings, Grid, row, type Hole } from './grid';
import { Site } from './kit';

/** Corner of the building over the beach, and the direction of its north wall. */
export const COASTAL_GRID = { origin: [-1533.5, 1628.3], east: [17.7, 4.8] } as const;

/*
 * Center for Coastal Studies after its 2019 renewal: two storeys of white concrete on the beach under a new timber floor.
 * Weathered cedar boards, orange garapa in the recesses, black steel, and a slatted sunscreen along the sea.
 */
export const buildCoastalStudies: FacadeBuilder = (context) => {
  const site = Site.facade(context), g = new Grid(site, COASTAL_GRID.origin, COASTAL_GRID.east), f = new Fittings(g), { m } = site;
  const white = site.tone(0xe9e5da), cedar = site.pattern('boardsH', 0x857b71, 0.9), garapa = site.pattern('boardsH', 0xb86f37, 0.75), plank = m.plain(0xa9612f, 0.75);
  const black = m.plain(0x232425, 0.5, 0.3), steel = m.plain(0x343536, 0.55, 0.35), cream = site.pattern('boardsH', 0xcdb891, 0.8), concrete = f.concrete;
  const E = 18.33, S = 22.17, JOIN = 9.3, FLOOR = 9.9, TOP = 14.05, HIGH = 15.35, IN = 21.6;
  const glass = site.glazing(0x1d2b31, 0xffcf8a), win = { cols: 1, frame: black };

  // --- White concrete storeys -------------------------------------------------------------------------------------------
  const base: Hole[] = [
    ...row('w', 0.35, [0.6, 21.2], [7.1, 8.45], 8, 0.95, win), ...row('w', 0.35, [0.6, 21.2], [4.75, 6.05], 8, 0.95, win),
    { side: 'n', at: 0.15, along: [3.9, 5.1], y: [6.95, 8.35], cols: 2, frame: black }, { side: 'n', at: 0.15, along: [6.4, 7.6], y: [6.95, 8.35], cols: 2, frame: black },
    { side: 'n', at: 0.15, along: [8.7, 9.9], y: [6.24, 8.65], cols: 1, rows: 2, frame: black, door: true },
    { side: 'n', at: 0.15, along: [11.3, 13.9], y: [6.24, 8.7], frame: black, fill: m.plain(0x3a3d3f, 0.6, 0.2), door: true },
    ...row('s', 22, [2, 9], [7.1, 8.4], 2, 1, win),
    { side: 's', at: 22, along: [-0.05 + 0.6, 1.5], y: [6.92, 9.05], frame: black, fill: m.plain(0x47413a, 0.6), door: true },
  ];
  g.walls(g.rect([0.35, 18.2], [0.15, 22]), [1.4, JOIN], white, base, { glass });
  f.trims(base.filter((h) => !h.door), f.pale, undefined, 0.05);
  g.onWall(site.pattern('boardForm', 0xb8a988), 'w', 0.35, [0.15, 22], [1.4, 4.4], [0, 0.06]);
  for (const c of [8, 10.6, 14.6]) f.lamp('n', 0.15, c, 8.75);

  // --- Timber floor -------------------------------------------------------------------------------------------------------
  const upper: Hole[] = [
    { side: 'w', at: 0, along: [0.5, 21.7], y: [10.75, 13.45], cols: 15, rows: 1, frame: black },
    { side: 'n', at: 0, along: [13.9, 15.4], y: [10.75, 12.95], cols: 2, rows: 1, frame: black },
    { side: 'n', at: 0, along: [10.6, 11.9], y: [10.1, 13.15], cols: 1, rows: 2, frame: black },
    { side: 'n', at: 0, along: [7.7, 8.8], y: [11.3, 12.95], cols: 2, frame: black }, { side: 'n', at: 0, along: [4.9, 6], y: [11.3, 12.95], cols: 2, frame: black },
    { side: 'n', at: 0, along: [2.45, 3.35], y: [10.1, 13.15], cols: 1, rows: 2, frame: black },
    { side: 'e', at: E, along: [2, 2.75], y: [10.3, 13.1], rows: 2, frame: black }, { side: 'e', at: E, along: [6, 6.75], y: [10.3, 13.1], rows: 2, frame: black },
    { side: 'e', at: E, along: [9.2, 11.6], y: [10.8, 12.9], cols: 3, frame: black },
    // South: exit to the beach stair, then the entrance and the lounge window.
    { side: 's', at: IN, along: [4.6, 5.9], y: [FLOOR + 0.02, 12.9], cols: 2, rows: 1, frame: black, door: true },
    { side: 's', at: IN, along: [10.2, 13], y: [FLOOR + 0.02, 13.25], cols: 3, rows: 1, frame: black, door: true },
    { side: 's', at: IN, along: [13.35, 17.9], y: [10.75, 13.25], cols: 4, rows: 1, frame: black },
  ];
  const ring = g.ring([[0, 0], [E, 0], [E, IN], [10, IN], [10, S], [7.2, S], [7.2, IN], [4.2, IN], [4.2, S], [0, S]]);
  g.walls(ring, [JOIN, TOP], cedar, upper, { depth: 0.24, glass });
  site.prism(black, ring, JOIN - 0.09, JOIN + 0.02);
  site.flatRoof(ring, TOP - 0.05, site.tone(0xdad7cd), cedar, 0.22, black);
  // Tall cedar box between the two recesses.
  site.walls(g.rect([7.2, 10], [18.6, S + 0.12]), HIGH, cedar, () => [], { y0: JOIN, core: false });
  g.box(black, [7.14, 10.06], [18.54, S + 0.18], [HIGH, HIGH + 0.07]);
  // Orange boards in the recesses, black lintels over them.
  for (const [a, b] of [[4.2, 7.2], [10, 18.28]] as const) {
    g.clad(garapa, 's', IN, [a, b], [FLOOR + 0.35, TOP - 0.45], upper);
    g.clad(black, 's', IN, [a, b], [JOIN, FLOOR + 0.35], upper);
    g.clad(black, 's', IN, [a, b], [TOP - 0.45, TOP + 0.2], upper);
  }
  for (const [a, b] of [[10.45, 12.05], [2.3, 3.5]] as const) {
    g.clad(garapa, 'n', 0, [a, b], [10, TOP - 0.35], upper, 0.03);
    g.clad(black, 'n', 0, [a, b], [JOIN, 10], upper, 0.03);
    g.clad(black, 'n', 0, [a, b], [TOP - 0.35, TOP + 0.18], upper, 0.03);
  }
  // Garapa reveals beside the punched windows.
  for (const h of upper) if ((h.side === 'n' || h.side === 'e') && h.y[0] > 10.2) for (const c of h.along) g.onWall(plank, h.side, h.at, [c - 0.045, c + 0.045], h.y, [-0.2, 0.03]);
  // Low box on the road side.
  site.walls(g.rect([E - 0.1, E + 1.3], [13.2, 19.4]), 13.3, cedar, () => [], { y0: JOIN, core: false });
  g.box(black, [E, E + 1.36], [13.14, 19.46], [13.3, 13.37]);
  for (const t of [13.6, 19]) g.box(concrete, [E, E + 1.1], [t - 0.15, t + 0.15], [g.ground(E + 1, t) - 0.5, JOIN]);

  // --- Sunscreen over the sea windows ------------------------------------------------------------------------------------
  g.onWall(cream, 'w', 0, [0.2, S - 0.2], [JOIN + 0.1, 10.7], [0, 0.07]);
  for (let y = 11.95; y < TOP + 0.1; y += 0.15) g.onWall(plank, 'w', 0, [0.05, S - 0.05], [y, y + 0.045], [0.4, 0.52]);
  for (let i = 0; i <= 15; i++) { const t = 0.12 + (S - 0.24) * i / 15; g.onWall(black, 'w', 0, [t - 0.03, t + 0.03], [10.55, TOP + 0.1], [0.02, 0.42]); }
  g.onWall(black, 'w', 0, [0, S], [TOP + 0.05, TOP + 0.2], [0, 0.56]);
  g.onWall(black, 'w', 0, [0, S], [10.68, 10.75], [0, 0.42]);

  // --- Entrance from the pier road ----------------------------------------------------------------------------------------
  g.box(concrete, [9.9, 13.4], [IN, 23.7], [6.4, FLOOR], true, true);
  const foot = Math.min(g.ground(11.4, 26), g.ground(12.6, 26));
  g.stairs(concrete, [11.65, foot, 23.7 + (FLOOR - foot) * 2.05], [11.65, FLOOR, 23.7], 3.1, 0.16, 1.5);
  const reach = 23.7 + (FLOOR - foot) * 2.05;
  const rail = m.plain(0x9a7350, 0.6, 0.2);
  for (const s of [10.15, 13.2]) g.rail([[s, FLOOR, IN + 0.3], [s, FLOOR, 23.7], [s, foot, reach]], rail, { rails: 4, post: steel, spacing: 1.2 });
  g.box(f.pale, [9.5, 9.78], [22.35, 25.6], [6, 11.2], true);
  g.text('Center for\nCoastal Studies', 'w', 9.5, 23.95, 10.75, 0.34, '#4b4d4d');
  g.text('Center for\nCoastal Studies', 's', 25.6, 9.64, 10.2, 0.045, '#4b4d4d');
  f.door('s', IN, [10.2, 12], FLOOR, 0.24);
  f.lamp('s', S + 0.12, 8.6, 12.1);
  f.lamp('s', S, 3.7, 12.1);
  // Black louvre frame in front of the lounge window.
  for (const y of [11.1, 11.7, 12.3, 12.9]) g.onWall(black, 's', IN, [13.2, 18.1], [y, y + 0.045], [0.4, 0.56]);
  for (let i = 0; i <= 4; i++) { const s = 13.2 + 4.9 * i / 4; g.onWall(black, 's', IN, [s - 0.03, s + 0.03], [10.6, 13.5], [0.02, 0.46]); }
  g.box(concrete, [13.7, 18.2], [22.3, 23.4], [7.4, FLOOR - 0.45], true);

  // --- Steel stair from the upper floor to the beach ------------------------------------------------------------------------
  const plate = m.plain(0x6d6f6e, 0.6, 0.35), low = g.ground(3.9, 22.7), mid = 6.9;
  g.box(plate, [4.5, 7.15], [IN, 24.3], [FLOOR - 0.1, FLOOR], true, true);
  g.openStairs(plate, black, [0.6, mid, 23.7], [4.5, FLOOR, 23.7], 1.15, rail);
  g.box(plate, [-0.75, 0.6], [22.05, 24.3], [mid - 0.1, mid], true, true);
  g.openStairs(plate, black, [0.6 + (mid - low) * 1.3, low, 22.7], [0.6, mid, 22.7], 1.05, rail);
  g.rail([[7.1, FLOOR, 21.8], [7.1, FLOOR, 24.25], [4.5, FLOOR, 24.25]], rail, { rails: 4, post: steel });
  g.rail([[4.5, FLOOR, 23.05], [4.5, FLOOR, 22.25]], rail, { rails: 4, post: steel });
  g.rail([[0.55, mid, 24.25], [-0.7, mid, 24.25], [-0.7, mid, 22.1]], rail, { rails: 4, post: steel });
  for (const [s, t, y] of [[4.6, 24.2, FLOOR], [7.05, 24.2, FLOOR], [-0.65, 24.2, mid], [0.5, 24.2, mid], [-0.65, 22.15, mid]] as const) g.box(black, [s - 0.08, s + 0.08], [t - 0.08, t + 0.08], [g.ground(s, t) - 0.6, y]);
  g.box(black, [4.5, 7.15], [24.2, 24.32], [FLOOR - 0.32, FLOOR - 0.08]);

  // --- Workshop apron and steps to the sand on the north -----------------------------------------------------------------------
  g.box(concrete, [8, 14.6], [-2.9, 0.15], [2.6, 6.2], true, true);
  const sand = g.ground(3.6, -1.6);
  g.stairs(concrete, [8 - (6.2 - sand) * 1.7, sand, -1.65], [8, 6.2, -1.65], 1.7);
  for (const t of [-2.5, -0.8]) g.rail([[8, 6.2, t], [8 - (6.2 - sand) * 1.7, sand, t]], f.metal, { rails: 2 });
  g.rail([[8, 6.2, -2.8], [12.6, 6.2, -2.8]], f.metal, { rails: 2 });
  f.door('n', 0.15, [8.7, 9.9], 6.24);

  // --- Beach wall in front, raw concrete with a coping -----------------------------------------------------------------------------
  const wall = site.pattern('boardForm', 0xb9a785);
  g.box(wall, [-2, -1.55], [-1.5, 25.6], [0.4, 4.5], true);
  g.box(concrete, [-2.08, -1.47], [-1.5, 25.7], [4.5, 4.62]);
  for (const t of [3, 9, 15, 21]) g.box(wall, [-2.4, -2], [t, t + 0.35], [0.4, 3.6]);

  // --- Roof plant ------------------------------------------------------------------------------------------------------------------------
  f.handler([10.8, 14.2], [8.6, 10.8], TOP, 1.35, 2); f.handler([11, 13.4], [12.6, 14.4], TOP, 1.2, 1);
  g.box(f.pale, [14.2, 15.2], [9.2, 10], [TOP + 0.35, TOP + 0.9]); g.box(f.pale, [14.7, 15.2], [9.2, 13.4], [TOP + 0.35, TOP + 0.9]);
  f.vents(TOP, [[4, 6, 0.6, 0.2], [5.4, 14, 0.7, 0.1], [7.8, 4.4, 0.5, 0.25], [15.6, 17.2, 0.8, 0.1], [3.2, 17.6, 0.5, 0.2]]);
  f.skylight([5.2, 6.6], [9.4, 10.8], TOP);
  return site.finish();
};
