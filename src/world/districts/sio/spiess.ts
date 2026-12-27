import type * as THREE from 'three';
import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { Fittings, Grid, row, type Hole, type Side, type Span } from './grid';
import { groundAsl, offsetRing, Site } from './kit';

/** Shellback Way runs under Spiess Hall here (NAIP shows the road on both sides of the link): [west, east] in world x. */
export const SPIESS_PASSAGE = [-1247.6, -1237.2] as const;

/*
 * Spiess Hall: buff base walls, weathered redwood boards and strip glazing hung in an olive steel frame. Its main floor
 * crosses Shellback Way on a braced bridge. Bridge, sign wall and hillside wing follow photographs from Nierenberg Hall,
 * the lift tower and gallery stair a photograph from the north lot, terrace and roof plant the aerial. Courtyard walls and
 * the hill side are an estimate. The grid is the world plan: s is x and t is z.
 */
export const steelAndRedwood = (site: Site) => ({
  buff: site.tone(0xc4b290), board: site.pattern('boardsH', 0x7c5139), steel: site.m.plain(0x5f6156, 0.6, 0.15), rod: site.m.plain(0x9a9c94, 0.45, 0.3),
  red: site.m.plain(0x7d3a30, 0.6), slat: site.m.plain(0xa9a493, 0.65), roof: site.tone(0xa59e92, 0.96), glass: site.glazing(0x4d7488),
});

/** X of twin rods with round end plates, in front of a wall plane. */
export function brace(g: Grid, rod: THREE.Material, plate: THREE.Material, side: Side, at: number, along: Span, y: Span, out = 0.2, twin = 0.09) {
  for (const o of twin ? [-twin, twin] : [0]) {
    g.site.beam(rod, g.before(side, at, along[0], y[0] + o, out), g.before(side, at, along[1], y[1] + o, out), 0.045, 0.045);
    g.site.beam(rod, g.before(side, at, along[0], y[1] + o, out + 0.05), g.before(side, at, along[1], y[0] + o, out + 0.05), 0.045, 0.045);
  }
  for (const a of along) for (const h of y) g.onWall(plate, side, at, [a - 0.17, a + 0.17], [h - 0.17, h + 0.17], [out - 0.04, out]);
}

/** Flat steel sunshade: outrigger frame filled with slats. */
export function shade(g: Grid, steel: THREE.Material, slat: THREE.Material, side: Side, at: number, along: Span, y: number, out: number, bay = 3.6) {
  const n = Math.max(1, Math.round((along[1] - along[0]) / bay)), w = (along[1] - along[0]) / n;
  for (let i = 0; i <= n; i++) g.onWall(steel, side, at, [along[0] + w * i - 0.05, along[0] + w * i + 0.05], [y - 0.16, y], [0, out]);
  g.onWall(steel, side, at, along, [y - 0.2, y + 0.02], [out - 0.08, out]);
  for (let o = 0.18; o < out - 0.12; o += 0.2) g.onWall(slat, side, at, along, [y, y + 0.06], [o, o + 0.09]);
}

export const buildSpiess: FacadeBuilder = (context) => {
  const site = Site.facade(context), g = new Grid(site, [0, 0]), f = new Fittings(g), { m } = site;
  const { buff, board, steel, rod, red, slat, roof, glass } = steelAndRedwood(site), blue = m.plain(0x2f4a6b, 0.55), dark = m.plain(0x34362f, 0.55, 0.1);
  const [road0, road1] = SPIESS_PASSAGE, LOW = 67.15, MAIN = 71.6, UPPER = 75.5, WEST_TOP = 75.4, EAST_TOP = 79.4, UNDER = 71.05;
  const X0 = -1281.55, X1 = -1273.8, XT = -1255.5, XE = -1228.45, X2 = -1213.75, N = 1333, NB = 1330.15, S = 1342.15, SW = 1358.2, SE = 1360.8;
  const strip = { rows: 2, frame: dark }, above = (side: Side, at: number, h: Hole) => {
    const m0 = (h.along[0] + h.along[1]) / 2, p = side === 'n' || side === 's' ? groundAsl(m0, at + (side === 's' ? 0.8 : -0.8)) : groundAsl(at + (side === 'e' ? 0.8 : -0.8), m0);
    return p < h.y[0] + 0.1;
  };
  const strips = (side: Side, at: number, along: Span, floors: readonly number[], bay = 4.1): Hole[] => floors.flatMap((y) => {
    const n = Math.max(1, Math.round((along[1] - along[0]) / bay));
    return row(side, at, along, [y + 0.95, y + 2.95], n, (along[1] - along[0]) / n - 0.3, { ...strip, cols: 3 }).filter((h) => above(side, at, h));
  });

  // --- West block: entrance storey in buff wall below, redwood and glass above -------------------------------------------------
  const west: PlanPoint[] = [[X0, N], [XT, N], [XT, S], [X1, S], [X1, SW], [X0, SW]], westRing = g.ring(west);
  const door: Hole = { side: 'n', at: N, along: [-1268.4, -1265.6], y: [LOW + 0.02, LOW + 2.5], cols: 3, rows: 1, frame: dark, door: true };
  const lower: Hole[] = [
    ...strips('n', N, [X0 + 5.2, XT - 0.4], [LOW], 4.2).filter((h) => h.along[1] < door.along[0] - 0.2 || h.along[0] > door.along[1] + 0.2), door,
    ...strips('w', X0, [N + 9, SW - 0.6], [LOW]), ...strips('s', S, [X1 + 0.6, XT - 5], [LOW]), ...strips('e', X1, [S + 0.6, SW - 0.6], [LOW]),
  ];
  g.walls(westRing, [64.6, MAIN], buff, lower, { depth: 0.3, glass });
  const deckDoor: Hole = { side: 'e', at: XT, along: [N + 4, N + 6], y: [MAIN + 0.02, MAIN + 2.45], cols: 2, rows: 1, frame: dark, door: true };
  const upper: Hole[] = [
    ...strips('n', N, [X0 + 0.4, XT - 0.4], [MAIN]), ...strips('w', X0, [N + 0.4, SW - 0.4], [MAIN]), ...strips('s', S, [X1 + 0.4, XT - 0.4], [MAIN]),
    ...strips('e', X1, [S + 0.4, SW - 0.4], [MAIN]), ...strips('s', SW, [X0 + 0.4, X1 - 0.4], [MAIN]), deckDoor,
  ];
  g.walls(westRing, [MAIN, WEST_TOP], board, upper, { depth: 0.24, glass });
  site.band(steel, westRing, MAIN - 0.32, MAIN, 0, 0.16);
  // Buff panel with the building number at the west end of the lot front.
  g.onWall(buff, 'n', N, [X0 - 0.2, X0 + 4.6], [66, MAIN + 1.3], [0, 0.3]);
  g.text('8820', 'n', N, X0 + 2.2, 70.6, 0.5, '#5d5a50', undefined, 0.34);
  // Blue door panels between the windows upstairs.
  for (const s of [-1268.9, -1260.6]) g.onWall(blue, 'n', N, [s - 0.55, s + 0.55], [MAIN + 0.05, MAIN + 2.9], [0, 0.05]);

  // --- Terrace over a buff sign wall, reached by the gallery stair and the lift tower ---------------------------------------------
  const terrace = g.rect([XT, road0], [NB, S]);
  g.walls(terrace, [64.6, MAIN - 0.3], buff, [], { core: false });
  site.deck(terrace, MAIN - 0.3, MAIN); site.prism(site.pattern('paving', 0xb9a38c), terrace, MAIN - 0.3, MAIN);
  site.band(steel, terrace, MAIN - 0.35, MAIN - 0.02, 0, 0.14);
  g.onWall(board, 's', S, [XT, road0], [MAIN - 0.02, MAIN + 0.75], [0, 0.12]);
  g.rail([[XT, MAIN + 0.35, S - 0.05], [road0, MAIN + 0.35, S - 0.05]], red, { rails: 4, height: 0.85 });
  g.text('Spiess Hall\n8820', 's', S, -1251.4, 69.6, 0.62, '#5d594f', undefined, 0.05);
  f.umbrella(-1252.6, 1339.4, board, MAIN); f.umbrella(-1251.2, 1335.6, board, MAIN);
  // Stair along the north wall: foot by the entrance walk, head at the terrace.
  const foot = Math.max(groundAsl(-1263.6, 1331.6), LOW - 0.1);
  g.box(steel, [XT - 1.6, XT], [NB + 0.55, N - 0.05], [MAIN - 0.25, MAIN], false, true); g.block([XT - 1.6, XT], [NB + 0.55, N - 0.05], [MAIN - 0.25, MAIN], true);
  g.openStairs(site.tone(0xb9b2a4), red, [XT - 9.2, foot, 1331.85], [XT - 1.6, MAIN, 1331.85], 1.5, red);
  g.rail([[XT - 1.6, MAIN, NB + 0.6], [XT, MAIN, NB + 0.6]], red, { rails: 4 });
  // Buff tower with a timber screen on its north face.
  const TX: Span = [-1253.3, -1249.7], TZ: Span = [1326.9, NB];
  g.walls(g.rect(TX, TZ), [65.5, 80.3], buff, [{ side: 'n', at: TZ[0], along: [-1252.1, -1250.9], y: [groundAsl(-1251.5, 1326.2) + 0.03, groundAsl(-1251.5, 1326.2) + 2.2], cols: 2, frame: f.metal, fill: f.metal, door: true }], { depth: 0.2 });
  site.prism(roof, g.rect(TX, TZ), 80.1, 80.3); site.band(steel, g.rect(TX, TZ), 80.15, 80.45, -0.1, 0.2);
  for (let y = 70.3; y < 80; y += 0.24) g.onWall(board, 'n', TZ[0], [TX[0] + 0.15, TX[1] - 0.15], [y, y + 0.13], [0.1, 0.18]);
  for (const s of [TX[0] + 0.2, TX[1] - 0.2]) g.onWall(steel, 'n', TZ[0], [s - 0.06, s + 0.06], [70, 80.1], [0, 0.22]);
  for (let y = 70.2; y < 79; y += 3.2) brace(g, rod, steel, 'n', TZ[0], [TX[0] + 0.3, TX[1] - 0.3], [y, y + 3], 0.24, 0);

  // --- Bridge over the road ---------------------------------------------------------------------------------------------------------
  const bridge = g.rect([road0, XE], [NB, S]), rim = g.rect([road0 + 0.05, XE], [NB + 0.35, S - 0.35]);
  const inner: Hole[] = [{ side: 'w', at: road0 + 0.05, along: [1335.2, 1337.2], y: [MAIN + 0.02, MAIN + 2.45], cols: 2, frame: dark, door: true },
    ...row('w', road0 + 0.05, [1337.6, S - 0.6], [MAIN + 0.4, MAIN + 2.9], 2, 1.7, { ...strip, cols: 1 }), ...strips('n', NB + 0.35, [road0 + 0.8, XE - 0.4], [MAIN], 3.8)];
  g.walls(rim, [UNDER, WEST_TOP], board, inner, { depth: 0.22, glass });
  site.prism(site.tone(0x8d8878), bridge, UNDER - 0.1, MAIN - 0.05);
  for (const side of ['n', 's'] as const) {
    const at = side === 's' ? S - 0.35 : NB + 0.35, bays = 5, w = (XE - road0) / bays;
    g.onWall(steel, side, at, [road0, XE], [UNDER - 0.1, UNDER + 0.42], [0, 0.35]);
    g.onWall(steel, side, at, [road0, XE], [WEST_TOP - 0.42, WEST_TOP - 0.05], [0, 0.35]);
    g.onWall(board, side, at, [road0, XE], [WEST_TOP - 0.05, WEST_TOP + 0.95], [0.02, 0.24]);
    for (let i = 0; i <= bays; i++) g.onWall(steel, side, at, [road0 + w * i - 0.09, road0 + w * i + 0.09], [UNDER, WEST_TOP], [0, 0.26]);
    if (side === 's') for (let i = 0; i < bays; i++) brace(g, rod, steel, side, at, [road0 + w * i + 0.18, road0 + w * (i + 1) - 0.18], [UNDER + 0.7, WEST_TOP - 0.7]);
  }
  g.onWall(m.plain(0xe0b62e, 0.6), 's', S, [-1243.6, -1241.2], [UNDER - 0.02, UNDER + 0.28], [0.01, 0.04]);
  g.text('CLEARANCE', 's', S, -1242.4, UNDER + 0.13, 0.17, '#2c2a22', undefined, 0.05);
  for (const s of [road0 + 2.4, road1 - 2.4]) g.box(m.plain(0xf3ead2, 0.5), [s - 0.15, s + 0.15], [1335.4, 1336.9], [UNDER - 0.16, UNDER - 0.09]);
  // The bridge lands on a buff wall beyond the road; steel posts carry its near corners.
  g.walls(g.rect([road1, XE], [NB + 0.5, S - 0.5]), [64.6, UNDER], buff, [], { core: false });
  for (const t of [NB + 0.25, S - 0.2]) g.column(steel, road0 + 0.02, t, [64.8, UNDER], 0.36, true);

  // --- Hillside wing: two glazed storeys above a buff base, with a gallery and flat sunshades --------------------------------------
  const east: PlanPoint[] = [[XE, 1331], [X2, 1331], [X2, SE], [XE, SE]], eastRing = g.ring(east), step = 4.05;
  g.walls(eastRing, [64.6, MAIN], buff, [], { core: false });
  const bays: [Side, number, Span][] = [['w', XE, [S + 0.2, SE]], ['s', SE, [XE, X2]], ['e', X2, [1331, SE]], ['n', 1331, [XE, X2]]];
  const wide: Hole[] = bays.flatMap(([side, at, along]) => strips(side, at, along, [MAIN, UPPER], step));
  const galleryDoor: Hole = { side: 'w', at: XE, along: [1343, 1344.1], y: [MAIN + 0.02, MAIN + 2.3], frame: blue, fill: blue, door: true };
  g.walls(eastRing, [MAIN, EAST_TOP], board, [...wide.filter((h) => !(h.side === 'w' && h.y[0] < UPPER && h.along[0] < 1344.3)), galleryDoor], { depth: 0.2, glass });
  site.band(steel, eastRing, MAIN - 0.3, MAIN, 0, 0.16); site.band(steel, eastRing, UPPER - 0.25, UPPER + 0.05, 0, 0.16); site.band(steel, eastRing, EAST_TOP - 0.3, EAST_TOP + 0.05, 0, 0.16);
  for (const [side, at, along] of bays) {
    const n = Math.round((along[1] - along[0]) / step), w = (along[1] - along[0]) / n;
    for (let i = 0; i <= n; i++) g.onWall(steel, side, at, [along[0] + w * i - 0.09, along[0] + w * i + 0.09], [MAIN - 0.2, EAST_TOP], [0, 0.2]);
    brace(g, rod, steel, side, at, [along[0] + w + 0.12, along[0] + 2 * w - 0.12], [UPPER + 0.4, EAST_TOP - 0.5], 0.24, 0);
    if (side !== 'e') brace(g, rod, steel, side, at, [along[0] + w + 0.12, along[0] + 2 * w - 0.12], [MAIN + 0.4, UPPER - 0.5], 0.24, 0);
    shade(g, steel, slat, side, at, along, EAST_TOP - 0.02, 1.75, step);
  }
  // Red-railed gallery along the west front.
  const walk: Span = [XE - 1.7, XE];
  g.box(site.pattern('paving', 0xa89c88), walk, [S + 0.05, SE], [MAIN - 0.16, MAIN]); g.block(walk, [S + 0.05, SE], [MAIN - 0.2, MAIN], true);
  g.onWall(steel, 'w', XE, [S + 0.05, SE], [MAIN - 0.42, MAIN - 0.1], [1.62, 1.76]);
  for (let t = S + 2; t < SE; t += step) site.beam(steel, g.p(XE, MAIN - 1.5, t), g.p(XE - 1.6, MAIN - 0.3, t), 0.1, 0.1);
  g.rail([[XE, MAIN, SE], [XE - 1.64, MAIN, SE], [XE - 1.64, MAIN, S + 0.1]], red, { rails: 5, spacing: 2.02, size: 0.055 });
  // Terrace on the buff block at the north-west corner of the wing.
  const nook = g.rect([-1229.35, -1223.6], [1325.9, 1331]);
  g.walls(nook, [65, MAIN - 0.05], buff, [], { core: false }); site.deck(nook, MAIN - 0.3, MAIN); site.prism(site.pattern('paving', 0xa89c88), nook, MAIN - 0.2, MAIN);
  g.rail([[-1229.2, MAIN, 1331], [-1229.2, MAIN, 1326.05], [-1223.75, MAIN, 1326.05], [-1223.75, MAIN, 1331]], red, { rails: 5 });

  // --- Roofs --------------------------------------------------------------------------------------------------------------------------
  site.flatRoof(westRing, WEST_TOP + 0.05, roof, steel, 0.3); site.flatRoof(rim, WEST_TOP + 0.05, roof, board, 0.4);
  shade(g, steel, slat, 'w', X0, [N, SW], WEST_TOP, 1.6); shade(g, steel, slat, 'n', N, [X0, XT], WEST_TOP, 1.5); shade(g, steel, slat, 'e', X1, [S + 1.8, SW], WEST_TOP, 1.4);
  shade(g, steel, slat, 'n', NB + 0.35, [road1 + 1, XE], WEST_TOP + 0.95, 1.4);
  const well = g.rect([-1224.8, -1220.8], [1340.4, 1354.4]);
  site.prism(roof, offsetRing(eastRing, -0.1), EAST_TOP - 0.2, EAST_TOP + 0.1, [well]); site.band(steel, eastRing, EAST_TOP, EAST_TOP + 0.4, -0.25, 0.25);
  site.prism(site.tone(0x55524b), well, EAST_TOP - 1.2, EAST_TOP - 1.1); site.band(buff, well, EAST_TOP - 1.15, EAST_TOP + 0.95, 0, 0.18);
  for (const [t0, t1] of [[1341.2, 1344.4], [1346, 1349], [1350.4, 1353.4]]) f.handler([-1224.2, -1221.5], [t0, t1], EAST_TOP - 1.1, 1.7, 2);
  // Screened plant in the north-west corner and chillers beside the terrace.
  f.handler([-1280.6, -1277.6], [1334.2, 1337.4], WEST_TOP + 0.05, 1.3, 2); f.handler([-1276.9, -1275.4], [1339, 1341.6], WEST_TOP + 0.05, 1.2, 1);
  site.band(slat, g.rect([X0 + 0.4, -1274.9], [N + 0.5, 1338.4]), WEST_TOP + 0.2, WEST_TOP + 1.5, 0, 0.08);
  f.vents(WEST_TOP + 0.05, [[-1270, 1337, 0.5, 0.2], [-1264, 1339, 0.4, 0.15], [-1241, 1336, 0.5, 0.2]]);
  f.vents(EAST_TOP + 0.1, [[-1217, 1343, 0.5, 0.2], [-1217, 1350, 0.5, 0.2]]);

  // Entrance: steel canopy on two posts, landing, lamps, downpipes.
  const [d0, d1] = door.along, c = (d0 + d1) / 2, out = groundAsl(c, N - 2);
  f.door('n', N, door.along, LOW + 0.02); g.box(f.concrete, [d0 - 0.8, d1 + 0.8], [N - 1.9, N], [Math.min(out, LOW) - 0.6, LOW + 0.01], true, true);
  g.onWall(steel, 'n', N, [d0 - 0.9, d1 + 0.9], [LOW + 2.75, LOW + 2.95], [0, 2.2]);
  for (const s of [d0 - 0.75, d1 + 0.75]) g.column(steel, s, N - 2.05, [out - 0.3, LOW + 2.75], 0.11, true);
  g.text('Spiess Hall', 'n', N, c, LOW + 3.3, 0.34, '#4f4c43', undefined, 0.03);
  for (const s of [d0 - 0.45, d1 + 0.45]) f.lamp('n', N, s, LOW + 2);
  f.downpipe(steel, 's', S, X1 + 0.35, [65.9, WEST_TOP]); f.downpipe(steel, 's', S, XT - 0.3, [65.9, WEST_TOP]); f.downpipe(steel, 'e', X1, SW - 0.4, [65.9, WEST_TOP]);
  // Service doors to the yard.
  f.shutter(f.metal, 's', S, [-1261, -1257.4], [groundAsl(-1259, 1343), groundAsl(-1259, 1343) + 3]);
  return site.finish();
};
