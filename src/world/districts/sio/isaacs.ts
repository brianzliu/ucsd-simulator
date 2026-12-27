import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { Fittings, Grid, row, type Hole, type Side, type Span } from './grid';
import { offsetRing, Site } from './kit';

/*
 * Isaacs Hall: stucco panels and paired windows in a frame of grey posts and fascias, two storeys to the road and a workshop
 * storey to the south yard. The road front follows a photograph; roof, plant, yard deck and east stairs the aerial. The
 * north, east and yard windows are an estimate that repeats the road front.
 */
export const buildIsaacs: FacadeBuilder = (context) => {
  const site = Site.facade(context), g = new Grid(site, [-1388.1, 1253.5], [24.3, 0.6]), f = new Fittings(g), { m } = site;
  const stucco = site.tone(0xc7b69c), grey = site.tone(0x77746d), sash = m.plain(0x3a3b3a, 0.55, 0.1), red = m.plain(0x93382c, 0.6), slat = m.plain(0x6d4c37, 0.85), glass = site.glazing(0x26333a);
  const ONE = 52.45, TWO = 56.3, TOP = 60.1, YARD = 50.85, BURY = 48.6;
  const outline: PlanPoint[] = [[0, 0], [24.3, 0], [24.3, 11.5], [31.1, 11.5], [31.1, 31.5], [7.3, 31.5], [7.3, 18.5], [0, 18.5]], ring = g.ring(outline);
  const walls: [Side, number, Span][] = [['w', 0, [0, 18.5]], ['n', 0, [0, 24.3]], ['e', 24.3, [0, 11.5]], ['n', 11.5, [24.3, 31.1]], ['e', 31.1, [11.5, 31.5]], ['s', 31.5, [7.3, 31.1]], ['w', 7.3, [18.5, 31.5]], ['s', 18.5, [0, 7.3]]];
  const dry = (h: Hole) => { const c = (h.along[0] + h.along[1]) / 2, [s, , t] = [h.side === 'w' ? h.at - 0.9 : h.side === 'e' ? h.at + 0.9 : c, 0, h.side === 'n' ? h.at - 0.9 : h.side === 's' ? h.at + 0.9 : c]; return g.ground(s, t) < h.y[0] - 0.15; };
  const door: Hole = { side: 'w', at: 0, along: [10, 12.5], y: [ONE + 0.02, ONE + 2.4], cols: 3, rows: 1, frame: red, door: true };
  const bays = (length: number) => Math.max(1, Math.round(length / 4.6));
  const holes: Hole[] = walls.flatMap(([side, at, along]) => {
    const n = bays(along[1] - along[0]), w = (along[1] - along[0]) / n;
    return [ONE, TWO].flatMap((floor) => Array.from({ length: n }, (_, i) => {
      const a = along[0] + w * i;
      return row(side, at, [a + 0.25, a + w - 0.25], [floor + 1.05, floor + 2.95], 2, w / 2 - 0.42, { cols: 2, rows: 1, frame: sash });
    }).flat());
  }).filter(dry).filter((h) => !(h.side === 'w' && h.at === 0 && h.y[0] < TWO && h.along[1] > 9.4 && h.along[0] < 13.1));
  const upperDoor: Hole = { side: 'e', at: 31.1, along: [13.2, 14.9], y: [TWO + 0.32, TWO + 2.6], cols: 2, frame: red, door: true };
  g.walls(ring, [BURY, TOP], stucco, [...holes.filter((h) => !(h.side === 'e' && h.at === 31.1 && h.along[0] < 15.2)), door, upperDoor], { depth: 0.26, glass });
  f.trims(holes, grey, undefined, 0.07);
  // Frame: posts over both storeys, a deep fascia and a band at the upper floor.
  for (const [side, at, along] of walls) {
    const n = bays(along[1] - along[0]), w = (along[1] - along[0]) / n;
    for (let i = 0; i <= n; i++) g.onWall(grey, side, at, [along[0] + w * i - 0.13, along[0] + w * i + 0.13], [BURY, TOP], [0, 0.34]);
  }
  site.band(grey, ring, TOP - 0.35, TOP + 0.42, 0, 0.62); site.band(grey, ring, TWO - 0.3, TWO + 0.12, 0, 0.36);
  g.onWall(grey, 'w', 0, [4.7, 18.5], [TWO - 0.62, TWO + 0.12], [0.3, 0.44]);
  g.text('Isaacs Hall', 'w', 0, 13.2, TWO - 0.25, 0.5, '#ebe6da', '600 100px Palatino, Georgia, serif', 0.47); g.text('8602', 'w', 0, 17.4, TWO - 0.25, 0.3, '#ebe6da', undefined, 0.47);
  // Red doors beside a cream panel, on a landing with a curved walk to the road.
  g.onWall(m.plain(0xe2c987, 0.7), 'w', 0, [8.3, 9.7], [ONE + 0.1, ONE + 2.5], [0, 0.06]);
  f.door('w', 0, door.along, ONE + 0.02); f.lamp('w', 0, 13, ONE + 2.1);
  const land = g.ground(-1.6, 11.2);
  g.box(f.concrete, [-2.2, 0], [9.6, 12.9], [land - 0.7, ONE + 0.01], true, true);
  if (ONE - land > 0.2) g.stairs(f.concrete, [-3.6, g.ground(-3.6, 11.2), 11.2], [-2.2, ONE + 0.01, 11.2], 3.3);
  site.path(site.pattern('paving', 0xc2b8a6), [g.at(-3.4, 11.2), g.at(-5, 11.6), g.at(-6.6, 13), g.at(-8, 15.4), g.at(-10.4, 18)], 1.9, 0.1);
  // Flagpole on the bank.
  const pole = g.ground(-3.2, 7.6);
  g.column(f.metal, -3.2, 7.6, [pole - 0.3, pole + 11.5], 0.13, true); g.column(f.metal, -3.2, 7.6, [pole + 11.5, pole + 11.7], 0.24); g.column(f.concrete, -3.2, 7.6, [pole - 0.3, pole + 0.12], 0.7);

  // Cream roof with its plant, two slatted screens above the road front and an aerial mast.
  site.prism(site.tone(0xe3d6c0, 0.95), offsetRing(ring, 0.1), TOP + 0.1, TOP + 0.36);
  const roof = TOP + 0.36;
  for (const t of [[1.4, 7.4], [9, 14.6]] as Span[]) {
    for (let h = 0; h < 5; h++) g.onWall(slat, 'w', 1.4, t, [roof + 0.14 + h * 0.19, roof + 0.27 + h * 0.19], [0, 0.05]);
    for (const c of [t[0] + 0.2, (t[0] + t[1]) / 2, t[1] - 0.2]) g.box(sash, [1.42, 1.5], [c - 0.04, c + 0.04], [roof, roof + 1.1]);
    f.handler([2, 3.8], [t[0] + 0.7, t[1] - 0.7], roof, 0.95, 2);
  }
  g.column(f.metal, 4.4, 11.8, [roof, roof + 5.2], 0.06); for (const h of [4.2, 4.7, 5.1]) g.box(f.metal, [4.38, 4.42], [11.1, 12.5], [roof + h, roof + h + 0.03]);
  f.handler([13.4, 15.2], [16.6, 21.4], roof, 1.3, 2); f.handler([16.2, 17.8], [20, 24.6], roof, 1.4, 2); f.handler([18.6, 19.8], [19.2, 21], roof, 1, 1);
  g.box(f.metal, [11.2, 13.4], [20.2, 20.7], [roof + 0.5, roof + 0.95]); g.box(f.metal, [15.2, 16.2], [17.6, 18.1], [roof + 0.6, roof + 1.05]);
  for (const [s, t] of [[8, 9.2], [17.4, 17.2], [20.6, 17], [25.8, 15.4], [23.4, 23]]) f.skylight([s - 0.7, s + 0.7], [t - 0.7, t + 0.7], roof, 0.3);
  f.vents(roof, [[4.4, 5.2, 0.8, 0.4], [9.6, 12.4, 0.5, 0.2], [20, 26.6, 0.9, 0.35], [26.6, 20.4, 0.6, 0.2], [12, 28, 0.5, 0.2], [27, 28, 0.6, 0.2]]);
  for (const [side, at, a] of [['n', 0, 8.3], ['n', 0, 16.4], ['s', 31.5, 15.3], ['s', 31.5, 23.2]] as [Side, number, number][]) f.downpipe(grey, side, at, a, [side === 'n' ? g.ground(a, -0.7) : TWO + 0.3, TOP - 0.3]);

  // Workshop front with roller doors, and the deck on its roof.
  const shop = g.rect([4, 31.1], [31.5, 35.9]), front = 35.9;
  const wicket: Hole[] = [8.4, 21.6].map((s) => ({ side: 's', at: front, along: [s, s + 1.05], y: [YARD + 0.03, YARD + 2.2], frame: red, fill: red, door: true }) as Hole);
  const vents: Hole[] = row('s', front, [4.6, 30.6], [YARD + 3.4, YARD + 4.3], 6, 2.4, { cols: 3, frame: sash });
  g.walls(shop, [48.8, TWO - 0.05], stucco, [...wicket, ...vents], { depth: 0.24, glass });
  for (const s of [5, 11, 16.4, 24.4]) f.shutter(f.metal, 's', front, [s, s + 3], [YARD, YARD + 2.9]);
  for (const s of wicket) f.lamp('s', front, s.along[1] + 0.4, YARD + 2.1);
  site.deck(shop, TWO - 0.3, TWO); site.prism(site.tone(0x8c7763), shop, TWO - 0.3, TWO); site.band(grey, shop, TWO - 0.45, TWO + 0.05, 0, 0.2);
  g.rail([[4.1, TWO, 31.5], [4.1, TWO, front - 0.1], [31, TWO, front - 0.1], [31, TWO, 31.6]], slat, { rails: 4, size: 0.07 });
  f.handler([8.6, 10.6], [32.4, 34.6], TWO, 1.4, 1); f.handler([14.6, 16.2], [32.2, 33.8], TWO, 1, 1);
  f.umbrella(24.2, 33.6, f.pale, TWO);
  // Yard-side deck door.
  g.onWall(red, 's', 31.5, [19.2, 20.6], [TWO + 0.12, TWO + 2.4], [0, 0.05]);
  // Upper door on the parking side.
  const lot = g.ground(33, 14);
  g.box(f.concrete, [31.1, 33], [12.8, 15.3], [Math.min(lot, TWO) - 1, TWO + 0.31], true, true); g.onWall(grey, 'e', 31.1, [12.8, 15.3], [TWO + 2.85, TWO + 3.02], [0, 1.6]);
  return site.finish();
};
