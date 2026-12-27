import type { FacadeBuilder } from '../facadeKit';
import { Fittings, Grid, row, type Hole } from './grid';
import { groundAsl, Site } from './kit';
import type { Vec3 } from './kit';

/*
 * Marine Science Development Center: four plain workshops round a yard. The brown sheet roofs, the grey corrugated hall of
 * building D with its pale rooflights and the plant between the buildings are read from the aerial, and the tan walls with
 * small windows under a dark fascia from a view off the hill. Doors on the yard side are an estimate.
 */
const parts = (context: Parameters<FacadeBuilder>[0], origin: [number, number], east: [number, number]) => {
  const site = Site.facade(context), g = new Grid(site, origin, east), f = new Fittings(g), { m } = site;
  return { site, g, f, m, buff: site.tone(0xd8c8a6), base: site.tone(0xb5a58a), frame: m.plain(0x4b3d32, 0.7), fascia: m.plain(0x4f392c, 0.8), roof: site.tone(0x7c5f4b, 0.97),
    roll: m.plain(0xa8b0b1, 0.55, 0.2), leaf: m.plain(0x5d6f6c, 0.55), pipe: m.plain(0xd0c3a6, 0.7) };
};
type Parts = ReturnType<typeof parts>;

/** Flat brown roof with a deep dark fascia. */
function sheet({ site, g, fascia, roof }: Parts, s: [number, number], t: [number, number], top: number, out = 0.75) {
  const ring = g.rect([s[0] - out, s[1] + out], [t[0] - out, t[1] + out]);
  site.prism(fascia, ring, top, top + 0.36); site.prism(roof, g.rect([s[0] - out + 0.06, s[1] + out - 0.06], [t[0] - out + 0.06, t[1] + out - 0.06]), top + 0.35, top + 0.4);
}

const AB: [[number, number], [number, number]] = [[-1506.6, 1590.1], [27.7, 9.1]];

export const buildMsdcA: FacadeBuilder = (context) => {
  const k = parts(context, ...AB), { site, g, f, buff, base, frame, roll, leaf, pipe, m } = k, W = 9.62, T0 = 9.17, T1 = 29.9, TOP = 13.35, w = { cols: 2, frame };
  const holes: Hole[] = [
    ...row('w', 0, [T0 + 0.6, T1 - 0.6], [11.2, 12.6], 6, 2, w), ...row('w', 0, [T0 + 7, T1 - 0.6], [8.2, 9.4], 4, 1.8, w),
    ...row('s', T1, [0.6, W - 0.6], [11.2, 12.6], 2, 2.2, w), ...row('e', W, [T0 + 7.8, T1 - 5.4], [11.2, 12.6], 2, 2, w),
  ];
  const doors: Hole[] = [
    { side: 'e', at: W, along: [T0 + 5.6, T0 + 6.7], y: [10.02, 12.2], frame, fill: leaf, door: true }, { side: 'e', at: W, along: [T1 - 2.4, T1 - 1], y: [10.02, 12.25], cols: 1, rows: 2, frame, door: true },
  ];
  g.walls(g.rect([0, W], [T0, T1]), [5.6, TOP], buff, [...holes, ...doors], { depth: 0.2 });
  g.onWall(base, 'w', 0, [T0, T1], [5.6, 9.95], [0, 0.06]); g.onWall(base, 's', T1, [0, W], [5.6, 9.95], [0, 0.06]);
  f.trims(holes, pipe, undefined, 0.08); sheet(k, [0, W], [T0 + 0.8, T1], TOP);
  f.shutter(roll, 'e', W, [T0 + 1.6, T0 + 4.8], [9.95, 12.6]); f.shutter(roll, 'e', W, [T1 - 5, T1 - 2.8], [9.95, 12.4]);
  for (const t of [T0 + 5.2, T1 - 0.7]) f.lamp('e', W, t, 12.3);
  for (const t of [T0 + 0.5, T1 - 0.2]) f.downpipe(pipe, 'e', W, t, [10, TOP]); f.downpipe(pipe, 'w', 0, T1 - 0.3, [7, TOP]);
  g.text('MSDC A', 'e', W, T0 + 7.6, 12.85, 0.3, '#4b3d32'); f.door('e', W, [T1 - 2.4, T1 - 1], 10.02, 0.2);
  f.vents(TOP + 0.4, [[3, 15, 0.5, 0.25], [6.6, 20.4, 0.4, 0.15], [4.4, 26, 0.6, 0.3]]); f.handler([4.2, 6], [11.6, 13.6], TOP + 0.4, 0.9, 1);
  // Timber sea deck along the coast path.
  const y = g.ground(-1.6, 24);
  f.bench([-2.6, -2.1], [23.2, 25], y, m.plain(0x8b6a4c, 0.85));
  return site.finish();
};

export const buildMsdcB: FacadeBuilder = (context) => {
  const k = parts(context, ...AB), { site, g, f, buff, frame, roll, leaf, pipe, m } = k, L = 29.15, D = 9.17, TOP = 13.35, w = { cols: 2, frame };
  const holes: Hole[] = [
    ...row('n', 0, [0.6, L - 0.6], [11.75, 12.75], 7, 2, w), ...row('w', 0, [0.8, D - 0.4], [11.4, 12.7], 2, 1.9, w), ...row('e', L, [0.6, 5], [11.4, 12.7], 1, 2, w),
    ...row('s', D, [15.6, 24.4], [11.4, 12.7], 2, 2, w),
  ];
  const doors: Hole[] = [
    { side: 's', at: D, along: [14, 15.1], y: [10.12, 12.3], rows: 2, frame, door: true }, { side: 's', at: D, along: [24.9, 26], y: [10.35, 12.5], frame, fill: leaf, door: true },
    { side: 'e', at: L, along: [5.8, 7.4], y: [10.5, 12.65], cols: 2, frame, door: true },
  ];
  g.walls(g.rect([0, L], [0, D]), [7.2, TOP], buff, [...holes, ...doors], { depth: 0.2 });
  f.trims(holes, pipe, undefined, 0.08); sheet(k, [0, L], [0, D], TOP);
  f.shutter(roll, 's', D, [10.2, 13.4], [10, 12.7]);
  for (const s of [13.7, 26.4]) f.lamp('s', D, s, 12.3); f.lamp('e', L, 7.8, 12.3);
  for (const s of [9.9, 20, L - 0.3]) f.downpipe(pipe, 's', D, s, [10, TOP]);
  g.text('MSDC B', 's', D, 18.6, 13.05, 0.26, '#4b3d32'); f.door('s', D, [14, 15.1], 10.12, 0.2); f.door('e', L, [5.8, 7.4], 10.5, 0.2);
  g.onWall(k.fascia, 'e', L, [5.4, 7.8], [12.85, 12.98], [0, 1.2]);
  // Pipe runs at the west end and pale vents elsewhere.
  const top = TOP + 0.4;
  g.box(f.metal, [1.4, 6.4], [3.6, 3.9], [top, top + 0.3]); g.box(f.metal, [2.2, 5.6], [4.6, 4.8], [top, top + 0.25]);
  f.skylight([6.8, 8], [5, 6.4], top, 0.25); f.vents(top, [[4.4, 1.8, 0.8, 0.3], [12, 6, 0.4, 0.15], [18, 3, 0.4, 0.15], [25.4, 6.2, 0.9, 0.35], [21, 6.6, 0.5, 0.2]]);
  const y = g.ground(L + 1, 1.6); g.box(m.plain(0x4d6a55, 0.7), [L + 0.3, L + 1.9], [0.4, 2.6], [y, y + 1.25], true);
  return site.finish();
};

export const buildMsdcC: FacadeBuilder = (context) => {
  const k = parts(context, [-1472.6, 1601.4], [13.7, -3.4]), { site, g, f, buff, frame, roll, leaf, pipe, m } = k, W = 14.1, L = 32.4, TOP = 14.7, w = { cols: 2, frame };
  const holes: Hole[] = [
    ...row('w', 0, [11.2, 26], [11.7, 13.2], 4, 2.1, w), ...row('n', 0, [5.2, 11], [13, 14.2], 2, 1.9, w), ...row('s', L, [4, 13], [12.6, 14], 3, 1.9, w),
    ...row('e', W, [18, L - 0.6], [13.7, 14.4], 4, 2, w),
  ];
  const doors: Hole[] = [
    { side: 'w', at: 0, along: [9.6, 10.8], y: [10.45, 12.7], rows: 2, frame, door: true }, { side: 'n', at: 0, along: [1.2, 3.2], y: [11.3, 13.5], cols: 2, frame, door: true },
  ];
  g.walls(g.rect([0, W], [0, L]), [9.4, TOP], buff, [...holes, ...doors], { depth: 0.2 });
  f.trims(holes, pipe, undefined, 0.08); sheet(k, [0, W], [0, L], TOP);
  f.shutter(roll, 'w', 0, [1, 4.4], [10.35, 13.2]); f.shutter(roll, 'w', 0, [5.4, 8.8], [10.35, 13.2]);
  g.onWall(leaf, 'w', 0, [27.2, 28.3], [10.6, 12.8], [0, 0.05]);
  for (const t of [4.9, 9.2]) f.lamp('w', 0, t, 13.5); f.lamp('n', 0, 3.6, 13);
  for (const t of [0.3, 11, 22, L - 0.4]) f.downpipe(pipe, 'w', 0, t, [10.3, TOP]);
  g.text('MSDC C', 'w', 0, 13.4, 13.75, 0.3, '#4b3d32'); f.door('w', 0, [9.6, 10.8], 10.45, 0.2); f.door('n', 0, [1.2, 3.2], 11.3, 0.2);
  // Lap joint of the two roof sheets, the row of vents near the south end, and plant on the bank.
  const top = TOP + 0.4;
  g.box(k.fascia, [-0.6, W + 0.6], [19.4, 19.46], [top, top + 0.03]);
  f.vents(top, [[1.6, 12.6, 0.5, 0.5], [1.6, 21, 0.5, 0.5], [5.4, 21.4, 0.4, 0.5], [1.4, 30.6, 0.5, 0.3], [5.4, 30.8, 0.5, 0.3], [6.8, 30.8, 0.4, 0.2], [9.8, 25, 0.4, 0.15]]);
  const y = g.ground(W + 1.2, 16.6); f.handler([W + 0.5, W + 1.8], [15.4, 17.6], y - 0.2, 1.3, 2); g.block([W + 0.4, W + 1.9], [15.3, 17.7], [y - 0.2, y + 1.2]);
  g.box(m.plain(0xe6e4dc, 0.6), [2, 5], [L + 0.4, L + 2], [g.ground(3.5, L + 1.2) - 0.2, g.ground(3.5, L + 1.2) + 1.7], true);
  return site.finish();
};

export const buildMsdcD: FacadeBuilder = (context) => {
  // The hall runs north-east; `t` points away from the yard.
  const k = parts(context, [-1502.4, 1645.5], [21.2, -26.8]), { site, g, f, m, buff, frame, roll, leaf, fascia, roof } = k;
  const metal = site.pattern('seam', 0xb9bcb8, 0.55, 0.15), sheetMetal = site.pattern('seam', 0xaeb4b4, 0.5, 0.2), clear = m.plain(0xdfe4de, 0.35), L = 34.1, D = 16.9, EAVE = 14.1, RIDGE = 15.6, w = { cols: 2, frame };
  const holes: Hole[] = [
    ...row('n', 0, [0.8, 15.4], [11.5, 12.7], 4, 1.8, w), ...row('n', 0, [27.6, L - 0.6], [11.5, 12.7], 2, 1.8, w), ...row('e', L, [6, D - 0.6], [11.5, 12.7], 3, 1.8, w),
    ...row('s', D, [1, 24], [13.1, 13.8], 6, 1.9, w),
    { side: 'n', at: 0, along: [16.2, 17.3], y: [10.05, 12.2], rows: 2, frame, door: true }, { side: 'e', at: L, along: [1.6, 3.6], y: [10.15, 12.4], cols: 2, frame, door: true },
  ];
  const ring = g.rect([0, L], [0, D]);
  g.walls(ring, [9.2, EAVE], metal, holes, { depth: 0.18 });
  site.band(site.tone(0xa89c86), ring, 9.2, 10.75, 0, 0.05);
  f.shutter(roll, 'n', 0, [18.4, 22.2], [9.95, 13.5]); f.shutter(roll, 'n', 0, [23, 26.8], [9.95, 13.5]);
  g.onWall(fascia, 'n', 0, [15.8, 17.7], [12.35, 12.47], [0, 1.1]); f.lamp('n', 0, 17.75, 12); f.lamp('n', 0, 22.6, 13.6);
  // Low gable of corrugated steel; one sheet in seven is a rooflight.
  const at = (s: number, y: number, t: number): Vec3 => g.p(s, y, t), mid = D / 2;
  site.slab(sheetMetal, [at(-0.5, EAVE, -0.5), at(L + 0.5, EAVE, -0.5), at(L + 0.5, RIDGE, mid), at(-0.5, RIDGE, mid)], 0.14, f.metal);
  site.slab(sheetMetal, [at(-0.5, RIDGE, mid), at(L + 0.5, RIDGE, mid), at(L + 0.5, EAVE, D + 0.5), at(-0.5, EAVE, D + 0.5)], 0.14, f.metal);
  for (const s of [0.02, L - 0.02]) site.faces(metal, [[at(s, EAVE - 0.1, 0.05), at(s, RIDGE - 0.12, mid), at(s, EAVE - 0.1, D - 0.05)]]);
  const rise = (t: number) => EAVE + (RIDGE - EAVE) * (1 - Math.abs(t + 0 - mid) / (mid + 0.5)) + 0.025;
  for (const s of [5, 11.5, 18, 24.5, 30.5]) for (const [t0, t1] of [[2.2, 5], [D - 5, D - 2.2]] as const) site.faces(clear, [[at(s, rise(t0), t0), at(s + 0.75, rise(t0), t0), at(s + 0.75, rise(t1), t1), at(s, rise(t1), t1)]]);
  g.box(f.metal, [-0.5, L + 0.5], [mid - 0.2, mid + 0.2], [RIDGE - 0.02, RIDGE + 0.06]);
  g.box(f.metal, [-0.5, L + 0.5], [-0.68, -0.5], [EAVE - 0.16, EAVE]); for (const s of [0.2, 17.8, L - 0.2]) f.downpipe(f.metal, 'n', 0, s, [10, EAVE - 0.05]);
  for (const s of [8, 21]) { g.column(f.metal, s, mid, [RIDGE, RIDGE + 0.55], 0.6); g.column(f.metal, s, mid, [RIDGE + 0.55, RIDGE + 0.72], 0.95); }
  g.text('MSDC D', 'n', 0, 14.7, 13.35, 0.34, '#4b4d4d'); g.text('Marine Science\nDevelopment Center', 'e', L, 2.6, 13.2, 0.24, '#4b4d4d');
  f.door('n', 0, [16.2, 17.3], 10.05, 0.18); f.door('e', L, [1.6, 3.6], 10.15, 0.18); f.lamp('e', L, 4, 12.1);

  // Low brown-roofed shops along the bank and across the south end.
  const shop = g.rect([1.4, 24.4], [D, 23]), low = 13;
  g.walls(shop, [9.8, low], buff, [...row('s', 23, [2.4, 24], [12.2, 12.9], 5, 1.6, w)], { depth: 0.2 });
  site.prism(fascia, g.rect([0.8, 25], [D, 23.6]), low, low + 0.3); site.prism(roof, g.rect([0.86, 24.94], [D, 23.54]), low + 0.29, low + 0.33);
  const annex = g.rect([24.4, 32.4], [D, 22.6]);
  g.walls(annex, [9.8, low + 0.2], buff, [{ side: 'e', at: 32.4, along: [18, 19.6], y: [10.7, 12.8], frame, fill: leaf, door: true }], { depth: 0.2 });
  site.prism(f.pale, g.rect([24, 32.8], [D, 23]), low + 0.2, low + 0.45); f.vents(low + 0.45, [[27, 19, 0.5, 0.4], [30, 20.6, 0.4, 0.2]]);
  const front = new Grid(site, [-1506.7, 1659.5], [14.5, 6.1]), ff = new Fittings(front);
  const wing = [[-1502.4, 1645.5], [-1506.7, 1659.5], [-1492.2, 1665.6], [-1482.5, 1658.7], [-1490.6, 1657.8]] as [number, number][];
  front.walls(wing, [9.3, low], buff, [
    { side: 's', at: 0, along: [1.2, 3.8], y: [11.5, 12.6], cols: 2, frame }, { side: 's', at: 0, along: [5, 6.8], y: [10.62, 12.7], cols: 2, frame, door: true }, { side: 's', at: 0, along: [8.4, 14], y: [11.5, 12.6], cols: 4, frame },
  ], { depth: 0.2 });
  const over = wing.map(([x, z], i): [number, number] => i === 0 || i === 4 ? [x, z] : i === 1 ? [x - 0.7, z + 0.2] : i === 2 ? [x + 0.05, z + 0.75] : [x + 0.6, z + 0.4]);
  site.prism(fascia, over, low, low + 0.3); site.prism(roof, over, low + 0.28, low + 0.33);
  ff.door('s', 0, [5, 6.8], 10.62, 0.2); ff.lamp('s', 0, 7.2, 12.3); front.box(f.concrete, [4.6, 7.2], [0, 1.6], [9.8, 10.62], true, true);
  front.text('8655 Marine Science', 's', 0, 11.2, 12.8, 0.2, '#4b4d4d');
  // Compressors on their slab beside building C.
  const [cx, cz] = g.at(20, 24.6), y = groundAsl(cx, cz); f.handler([18.4, 21.6], [23.8, 25.4], y - 0.4, 1.6, 2); g.block([18.4, 21.6], [23.8, 25.4], [y - 0.4, y + 1.2]);
  site.path(site.pattern('paving', 0xc2b8a6), [[-1500.9, 1661.6], [-1501.6, 1663.6], [-1505.4, 1666.2]], 1.6, 0.1);
  return site.finish();
};
