import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { block, own } from './blocks';
import type { Door } from './blocks';
import { Fittings, Grid } from './grid';
import { groundAsl, offsetRing, rect, Site } from './kit';

const redwoods = (site: Site) => ({
  board: site.pattern('boardsV', 0x74412a), dark: site.m.plain(0x4b3023, 0.85), deck: site.pattern('boardsH', 0x8a6a50),
  slat: site.m.plain(0x8d5337, 0.85), rail: site.m.plain(0x54575a, 0.6, 0.2), gravel: site.tone(0xc9c5bb),
  stucco: site.tone(0xd9c7aa), glass: site.glazing(0x222b2c),
});

/** Slatted redwood sunshade carried on outrigger beams around a roof. */
function sunshade(site: Site, ring: readonly PlanPoint[], y: number, inner: number, outer: number) {
  const { slat, dark } = redwoods(site);
  for (let at = inner; at <= outer; at += 0.24) site.band(slat, offsetRing(orientRing(ring), at), y + 0.02, y + 0.12, 0, 0.09);
  for (const edge of edgesOf(orientRing(ring))) {
    const n = Math.max(1, Math.round(edge.length / 3.6));
    for (let i = 0; i <= n; i++) site.onEdge(dark, edge, edge.length * i / n - 0.07, edge.length * i / n + 0.07, y - 0.22, y + 0.02, -0.3, outer + 0.55);
  }
}

/** Judith and Walter Munk Laboratory: long redwood bar with continuous balconies over the bluff. */
export const buildMunk: FacadeBuilder = (context) => {
  const site = Site.facade(context), c = redwoods(site);
  const upper = 36.4, roof = 39.6;
  const bar = rect(-1475.8, 1414.2, -1401.3, 1431.6);
  // Cream stucco lower floor, visible on the seaward and court sides.
  block(site, {
    ring: rect(-1474.6, 1415.4, -1402.4, 1430.6), floors: [32.2], top: upper - 0.3, wall: c.stucco, windows: 'punched', frame: c.dark,
    sill: 1.1, head: 2.7, pitch: 4.4, width: 2.2, cols: 2, roof: c.gravel, parapet: 0.02, depth: 0.24,
  });
  site.prism(c.deck, bar, upper - 0.3, upper);
  const walls = rect(-1473.4, 1416.2, -1403, 1429.6);
  site.walls(walls, roof, c.board, (edge) => {
    const n = Math.max(1, Math.round(edge.length / 3.6)), bay = edge.length / n;
    return Array.from({ length: n }, (_, i) => i % 4 === 3 && edge.length > 20 ? [] : [
      { u0: bay * i + 0.12, u1: bay * (i + 1) - 0.12, y0: upper + (i % 3 === 1 ? 0.85 : 0.08), y1: upper + 2.35, cols: 2, frame: c.dark },
      { u0: bay * i + 0.12, u1: bay * (i + 1) - 0.12, y0: upper + 2.5, y1: roof - 0.12, cols: 2, frame: c.dark },
    ]).flat();
  }, { y0: upper - 0.1, depth: 0.14, glass: c.glass });
  for (const edge of edgesOf(bar)) {
    const n = Math.max(1, Math.round(edge.length / 3.6));
    for (let i = 0; i <= n; i++) site.onEdge(c.dark, edge, Math.max(0, edge.length * i / n - 0.09), Math.min(edge.length, edge.length * i / n + 0.09), upper, roof, -0.45, 0.18);
  }
  const y = upper, r = { post: c.rail, spacing: 1.8, rails: 3, collide: false };
  site.rail([[-1403, y, 1431.4], [-1475.6, y, 1431.4], [-1475.6, y, 1414.4], [-1436, y, 1414.4]], c.rail, r);
  site.prism(c.gravel, offsetRing(bar, -0.4), roof, roof + 0.34);
  site.band(c.dark, offsetRing(bar, -0.4), roof - 0.04, roof + 0.42, 0, 0.12);
  sunshade(site, bar, roof + 0.1, 0.1, 1.9);
  for (const x of [-1462, -1447, -1421]) site.box(site.m.plain(0xa9a69d, 0.7), x, 1423, roof + 0.3, roof + 1.2, 3.4, 2.2);

  // Court wings: lower redwood blocks north and south of the bar.
  const wings: { ring: PlanPoint[]; floors: number[]; top: number; doors: Door[] }[] = [
    { ring: rect(-1435, 1431.7, -1419, 1468.2), floors: [31.1, 34.4], top: 37.2, doors: [{ x: -1427, z: 1468.2, width: 2.2, height: 2.4 }] },
    { ring: rect(-1435, 1400.3, -1418.3, 1414.1), floors: [32, 35.6], top: 38.4, doors: [] },
  ];
  for (const wing of wings) {
    block(site, {
      ...wing, wall: c.board, windows: 'ribbon', frame: c.dark, sill: 0.8, head: 2.4, pitch: 1.2, end: 1.2, glass: c.glass, depth: 0.16, roof: c.gravel,
      eave: { out: 1.25, thick: 0.36, fascia: c.dark, soffit: c.board }, posts: { material: c.dark, pitch: 3.7, size: 0.16 },
    });
  }
  return site.finish();
};

interface Lab { floors: number[]; top: number; out?: number; roof: (f: Fittings, y: number) => void }

/** Revelle Laboratory buildings: flat gravel roofs, buff stucco spandrels, redwood boards, strip windows. */
const revelleLab = (lab: Lab): FacadeBuilder => (context) => {
  const { site, ring, door } = own(context), c = redwoods(site);
  block(site, {
    ring, floors: lab.floors, top: lab.top, wall: c.board, windows: 'ribbon', frame: c.dark, sill: 0.9, head: 2.5, pitch: 1.3, end: 0.8,
    glass: c.glass, depth: 0.2, roof: c.gravel, eave: { out: lab.out ?? 1.5, thick: 0.4, fascia: c.slat, soffit: c.board },
    posts: { material: c.dark, pitch: 4, size: 0.2 }, doors: [{ ...door, width: 2, height: 2.3 }],
  });
  // Stucco spandrel under each strip window.
  for (const edge of edgesOf(orientRing(ring))) if (edge.length > 5) for (const floor of lab.floors)
    site.onEdge(c.stucco, edge, 0.8, edge.length - 0.8, floor - 0.35, floor + 0.85, 0, 0.1);
  lab.roof(new Fittings(new Grid(site, [0, 0])), lab.top + 0.44);
  return site.finish();
};

export const buildLab1000 = revelleLab({ floors: [43.6], top: 46.9, out: 1.7, roof: (f, y) => { f.skylight([-1386, -1384.6], [1396, 1398.4], y, 0.25); f.vents(y, [[-1383, 1405, 0.5, 0.2], [-1377, 1424, 0.5, 0.2]]); } });
export const buildLab2000 = revelleLab({ floors: [38.9, 42.4], top: 45.5, roof: (f, y) => { for (let i = 0; i < 4; i++) f.skylight([-1388.6, -1385.2], [1474 + i * 1.9, 1475.7 + i * 1.9], y, 0.2); f.vents(y, [[-1380, 1467, 0.5, 0.2], [-1386, 1489, 0.6, 0.25]]); } });
export const buildLab3000 = revelleLab({ floors: [43.9, 47.4], top: 50.4, roof: (f, y) => { f.vents(y, [[-1367, 1487.6, 0.6, 0.45], [-1365, 1471, 0.5, 0.2]]); f.handler([-1366.4, -1364.6], [1476, 1478.6], y, 0.9, 1); } });
export const buildLab4000 = revelleLab({ floors: [45.1, 48.5, 51.9], top: 55, roof: (f, y) => {
  for (const x of [-1367.8, -1360.6, -1353.4]) for (const z of [1402, 1406.2]) f.skylight([x - 2.5, x + 2.5], [z - 0.7, z + 0.7], y, 0.35);
  f.vents(y, [[-1355.4, 1416, 0.6, 0.45], [-1354.6, 1426.4, 0.6, 0.45]]); f.skylight([-1357.6, -1356.4], [1428.4, 1429.6], y);
} });

/** Scripps Crossing: cable-stayed footbridge over La Jolla Shores Drive with its red lift tower. */
export function buildCrossing(site: Site) {
  const red = site.m.plain(0x7e3327, 0.7), concrete = site.tone(0xc3bdb0), steel = site.m.plain(0xc7cbcb, 0.5, 0.2), glass = site.glazing(0x51666c);
  const line: PlanPoint[] = [[-1356.5, 1441.2], [-1346, 1444.6], [-1334, 1449.6], [-1322, 1455.2], [-1312.5, 1461]];
  const high = Math.max(groundAsl(-1311, 1462), groundAsl(-1355.4, 1441.6) + 6.2);
  const low = high - 0.3, y = (i: number) => low + (high - low) * i / (line.length - 1);
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1];
    site.beam(concrete, [a[0], y(i) - 0.22, a[1]], [b[0], y(i + 1) - 0.22, b[1]], 2.7, 0.44);
    site.ramp([a[0], y(i), a[1]], [b[0], y(i + 1), b[1]], 2.6);
  }
  for (const side of [-1.25, 1.25]) site.rail(line.map(([x, z], i) => [x - side * 0.42, y(i), z + side * 0.9] as const), steel, { spacing: 1.7, rails: 4 });
  site.rail([[-1356.4, low, 1440], [-1356.4, low, 1442.5]], steel, { rails: 4 }); // The lift opens here.
  // One mast on the uphill side carries the stays.
  const [mx, mz] = [-1313.2, 1457.2], top = high + 17;
  site.column(concrete, mx, mz, groundAsl(mx, mz) - 1, top, 0.95, true);
  for (let i = 0; i < 9; i++) {
    const t = 0.08 + i * 0.085, k = t * (line.length - 1), j = Math.floor(k), a = line[j], b = line[j + 1];
    site.beam(steel, [mx, top - 0.5 - i * 0.55, mz], [a[0] + (b[0] - a[0]) * (k - j) + 0.5, y(k) + 0.05, a[1] + (b[1] - a[1]) * (k - j) - 1.2], 0.05, 0.05, 'cylinder');
  }
  // Lift tower: glazed shaft in a red timber frame with a pergola cap.
  const [tx, tz] = [-1357.8, 1440.4], base = groundAsl(tx, tz), head = high + 3.4;
  site.box(glass, tx, tz, base - 0.4, head, 2.5, 2.5, 0, true);
  for (const sx of [-1.5, 1.5]) for (const sz of [-1.5, 1.5]) site.box(red, tx + sx, tz + sz, base - 0.5, head + 0.9, 0.36, 0.36);
  for (let h = base + 2.9; h < head; h += 3) site.band(red, rect(tx - 1.5, tz - 1.5, tx + 1.5, tz + 1.5), h, h + 0.3, -0.1, 0.2);
  for (const o of [-1.5, -0.5, 0.5, 1.5]) {
    site.box(red, tx, tz + o, head + 0.9, head + 1.2, 5, 0.2);
    site.box(red, tx + o, tz, head + 1.2, head + 1.45, 0.2, 5);
  }
}
