import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { Fittings, Grid, row, type Hole } from './grid';
import { offsetRing, Site } from './kit';

/*
 * Scholander Hall, 1965: a three-storey bar in blue-grey courses with a pale window strip up its west end, and a cream block
 * beside it whose upper floor leans out over the lower one. West end and cream block follow the photograph; the brown roof,
 * its sunken plant well and the patio come from the aerial. The north and south windows are an estimate.
 */
export const buildScholander: FacadeBuilder = (context) => {
  const site = Site.facade(context), g = new Grid(site, [-1518, 1679.1], [28.8, 9.9]), f = new Fittings(g), { m } = site;
  const grey = site.pattern('block', 0x8c9aa1, 0.88), cream = site.tone(0xdccfb4), pale = m.plain(0xe9e4d6, 0.7), dark = m.plain(0x262b2d, 0.5, 0.2), roof = site.tone(0x7a6250, 0.97);
  const white = site.tone(0xe9e7df), concrete = f.concrete, brown = m.plain(0x5a4031, 0.8);
  const L = 30.46, D = 11.77, TOP = 21.6, floors = [9.9, 13.85, 17.6], w = { cols: 2, rows: 1, frame: dark };

  // --- Bar: courses of grey block between tall window bays ----------------------------------------------------------------
  const holes: Hole[] = floors.flatMap((y, level) => [
    ...row('n', 0, [1, L - 1], [y + 0.95, y + 2.75], 9, 1.9, w).filter((h) => level || g.ground((h.along[0] + h.along[1]) / 2, -0.8) < y + 0.8),
    ...row('s', D, [16.8, L - 0.8], [y + 0.95, y + 2.75], 4, 1.9, w).filter(() => level > 0),
    ...(level === 2 ? row('s', D, [1, 16], [y + 1.2, y + 2.75], 4, 1.9, w) : []),
    ...(level ? row('e', L, [1.2, D - 1.2], [y + 0.95, y + 2.75], 2, 1.6, w) : []),
  ]);
  const c = 5.75;
  const strip: Hole[] = [
    { side: 'w', at: 0, along: [c - 0.72, c + 0.72], y: [9.92, 12.2], cols: 2, rows: 1, frame: pale, door: true },
    { side: 'w', at: 0, along: [c - 0.72, c + 0.72], y: [14.6, 16.5], frame: dark }, { side: 'w', at: 0, along: [c - 0.5, c + 0.5], y: [18.9, 20.5], frame: dark },
  ];
  const back: Hole = { side: 's', at: D, along: [18.6, 20.6], y: [13.45, 15.8], cols: 2, frame: dark, door: true };
  const clear = holes.filter((h) => !(h.side === 's' && h.y[0] < 16 && h.along[1] > 18.4 && h.along[0] < 20.8));
  g.walls(g.rect([0, L], [0, D]), [8.2, TOP], grey, [...clear, ...strip, back], { depth: 0.3 });
  f.trims(clear, pale, undefined, 0.06);
  // Bays of darker spandrel panels link the north windows upwards.
  const panel = m.plain(0x5f6b70, 0.6);
  for (const h of row('n', 0, [1, L - 1], [0, 0], 9, 1.9)) for (const y of floors.slice(1)) g.onWall(panel, 'n', 0, h.along, [y - 1.1, y + 0.86], [0, 0.04]);
  // Pale strip: grey courses stand proud on both sides of it.
  g.onWall(grey, 'w', 0, [0, c - 0.75], [8.2, TOP + 0.35], [0, 0.24]); g.onWall(grey, 'w', 0, [c + 0.75, D], [8.2, TOP + 0.35], [0, 0.24]);
  g.clad(pale, 'w', 0, [c - 0.75, c + 0.75], [9.6, TOP + 0.05], strip, 0.04);
  g.onWall(dark, 'w', 0, [c - 0.45, c + 0.45], [21, 21.35], [0.04, 0.06]);
  // Thin entrance canopy on two pipe posts, with the name on the wall beside it.
  g.onWall(dark, 'w', 0, [c - 1.9, c + 1.5], [12.45, 12.6], [0.1, 2.5]);
  for (const t of [c - 1.75, c + 1.35]) g.column(f.metal, -2.35, t, [8.9, 12.45], 0.08, true);
  const step = g.ground(-1.4, c);
  g.box(concrete, [-2.6, 0], [c - 1.9, c + 1.5], [step - 0.6, 9.91], true, true);
  g.box(concrete, [-3, -2.6], [c - 1.9, c + 1.5], [step - 0.6, (step + 9.91) / 2], true, true);
  g.text('Scholander Hall', 'w', 0, 2.7, 12.05, 0.34, '#eceae2', undefined, 0.27); g.text('8655', 'w', 0, 2.7, 11.6, 0.24, '#eceae2', undefined, 0.27);
  f.lamp('w', -0.24, c + 0.95, 11.7); f.door('w', 0, [c - 0.72, c + 0.72], 9.92);
  f.door('s', D, [18.6, 20.6], 13.45); f.lamp('s', D, 21, 15.2);

  // Roof with its sunken plant well.
  const well: PlanPoint[] = g.rect([12.6, 25.2], [2.6, 9]), ring = g.rect([0, L], [0, D]);
  site.prism(roof, offsetRing(ring, -0.15), TOP - 0.3, TOP - 0.05, [well]);
  site.band(grey, ring, TOP - 0.3, TOP + 0.3, -0.3, 0.3); site.band(f.metal, ring, TOP + 0.3, TOP + 0.36, -0.33, 0.4);
  site.prism(site.tone(0x3f3a35), well, TOP - 1.05, TOP - 0.95); site.band(brown, well, TOP - 1, TOP + 0.35, 0, 0.18);
  f.handler([13.4, 17], [4.6, 6.8], TOP - 0.95, 1.7, 2); f.handler([18, 22.4], [3.4, 5.4], TOP - 0.95, 1.8, 3); f.handler([18.6, 21.4], [6.2, 8.4], TOP - 0.95, 1.6, 2); f.handler([22.8, 24.6], [5, 8], TOP - 0.95, 1.4, 1);
  for (let s = 13; s < 25; s += 1.4) g.box(brown, [s, s + 0.06], [2.6, 4.2], [TOP + 0.3, TOP + 0.4]);
  f.skylight([26.6, 27.8], [9.4, 10.4], TOP - 0.05, 0.5); f.vents(TOP - 0.05, [[6, 5.4, 0.4, 0.15], [9.4, 9.6, 0.4, 0.15], [28.6, 5, 0.6, 0.2], [27.6, 2.4, 0.4, 0.15]]);
  for (const s of [0.5, 15.2, L - 0.4]) f.downpipe(f.metal, 'n', 0, s, [g.ground(s, -0.6), TOP + 0.2]);

  // --- Cream block over the seawater tank ------------------------------------------------------------------------------------
  const plan: PlanPoint[] = [[2.7, D], [16.4, D], [16.4, 19.8], [10.6, 19.8], [10.6, 21.4], [5.9, 25.1], [2.7, 25.2]];
  const lower = g.ring([[3.6, D], [15.6, D], [15.6, 19], [9.8, 19], [9.8, 20.6], [5.6, 24], [3.6, 24.1]]), upper = g.ring(plan);
  g.walls(lower, [8.6, 13], cream, [
    ...row('w', 3.6, [13.2, 23], [11.1, 12.5], 3, 1.8, w), { side: 'w', at: 3.6, along: [12.05, 13.1], y: [9.92, 12.1], frame: dark, fill: m.plain(0x55605f, 0.55), door: true },
    ...row('s', 19, [10.4, 15.2], [11.6, 12.7], 1, 2.4, w),
  ], { depth: 0.26 });
  const long = { rows: 1, frame: dark };
  g.walls(upper, [13, 17.3], cream, [
    { side: 'w', at: 2.7, along: [12.4, 24.4], y: [14.25, 16], cols: 9, ...long }, { side: 's', at: 19.8, along: [11.2, 15.8], y: [14.4, 16], cols: 3, ...long },
    { side: 'e', at: 16.4, along: [12.6, 14.4], y: [13.45, 15.8], cols: 2, frame: dark, door: true }, { side: 'e', at: 16.4, along: [15.4, 19], y: [14.4, 16], cols: 3, ...long },
  ], { depth: 0.3 });
  site.prism(cream, upper, 12.86, 13.02); site.band(dark, upper, 13, 13.06, 0, 0.02);
  // Broad upper wall leaning over the window band.
  site.band(cream, upper, 16.1, 17.55, 0, 0.32); site.band(cream, upper, 13.05, 14.12, 0, 0.14);
  site.flatRoof(offsetRing(upper, 0.3), 17.3, white, cream, 0.28, f.pale);
  f.vents(17.3, [[6, 15, 0.4, 0.2], [12, 14, 0.4, 0.2], [8, 20.4, 0.5, 0.15]]);
  f.door('e', 16.4, [12.6, 14.4], 13.45, 0.3); f.lamp('e', 16.4, 14.9, 15.2); f.lamp('w', 3.6, 13.35, 11.8);

  // Patio with pink umbrellas behind the block, on its own terrace against the slope.
  const yard = 13.4;
  g.box(site.pattern('paving', 0xc2b8a6), [16.4, 24.4], [D, 18.4], [9.6, yard], true, true);
  const rose = m.plain(0xd9a7a0, 0.85);
  f.umbrella(18.6, 15.8, rose, yard); f.umbrella(21.2, 14.6, rose, yard); f.umbrella(21.6, 17, rose, yard);
  g.rail([[16.6, yard, 18.3], [21.4, yard, 18.3]], f.metal, { rails: 4 });
  return site.finish();
};
