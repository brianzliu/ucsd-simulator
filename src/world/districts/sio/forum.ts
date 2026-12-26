import * as THREE from 'three';
import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { groundAsl, offsetRing, rect, Site } from './kit';
import type { Opening, Vec3 } from './kit';

/** The hall, its foyer ring and the cafe are cut from one fan with this centre. */
const FAN: PlanPoint = [-1554.3, 1853.5];
const fan = (r: number, degrees: number): PlanPoint => [FAN[0] + r * Math.cos(degrees * Math.PI / 180), FAN[1] + r * Math.sin(degrees * Math.PI / 180)];
const arc = (r: number, from: number, to: number, count: number) => Array.from({ length: count + 1 }, (_, i) => fan(r, from + (to - from) * i / count));

const GROUND = 10, TERRACE = 14.2;
const palette = (site: Site) => ({
  concrete: site.tone(0xd8c8ac), cedar: site.pattern('boardsH', 0xb98654), upright: site.pattern('boardsV', 0xb58150),
  slat: site.m.plain(0xa97044, 0.85), steel: site.m.plain(0xa3aaab, 0.6, 0.1), zinc: site.pattern('seam', 0x92a3b4, 0.5, 0.25),
  sash: site.m.plain(0xb4b9b9, 0.55, 0.1), white: site.m.plain(0xf0eee8, 0.85), glass: site.glazing(),
});

/** Robert Paine Scripps auditorium: cedar fan with a swept roof inside a concrete service ring. */
export const buildForumHall: FacadeBuilder = (context) => {
  const site = Site.facade(context), c = palette(site);
  const R0 = 7, R1 = 22.3, A0 = -31, A1 = 32;
  const height = (r: number, a: number) => 17.3 + 1.7 * ((a - 0.5) / 31.5) ** 2 + 0.9 * ((r - R0) / (R1 - R0)) ** 2;
  const hall = orientRing([...arc(R1, A0, A1, 10), ...arc(R0, A1, A0, 3)]);

  // Cedar drum: concrete band at terrace height, boards above, small slot windows in the band.
  site.walls(hall, 17.1, c.cedar, (edge) => {
    if (edge.length < 6) return [];
    return [{ u0: 0.02, u1: edge.length - 0.02, y0: TERRACE - 0.4, y1: 15.1, fill: c.concrete } as Opening,
      ...Array.from({ length: Math.floor(edge.length / 2.6) }, (_, i) => ({ u0: 1.2 + i * 2.6, u1: 1.95 + i * 2.6, y0: 15.35, y1: 15.95, frame: c.sash }))];
  }, { depth: 0.2, glass: c.glass });
  // Curved head of the walls and the swept white roof with its overhanging edge.
  const rows = 6, cols = 12, over = 0.7;
  const at = (i: number, j: number, inset: number): Vec3 => {
    const r = R0 - inset + (R1 + 2 * inset - R0) * i / rows, a = A0 - inset * 2 + (A1 - A0 + inset * 4) * j / cols;
    const [x, z] = fan(r, a);
    return [x, height(Math.min(R1, Math.max(R0, r)), Math.min(A1, Math.max(A0, a))), z];
  };
  const drop = (p: Vec3, y: number): Vec3 => [p[0], y, p[2]];
  for (let j = 0; j < cols; j++) for (let i = 0; i < rows; i++) {
    const loop = [at(i, j, over), at(i + 1, j, over), at(i + 1, j + 1, over), at(i, j + 1, over)];
    site.faces(c.white, [[loop[0], loop[1], loop[2]], [loop[0], loop[2], loop[3]]]);
    if (i === rows - 1) site.faces(c.white, [[loop[1], loop[2], drop(loop[2], loop[2][1] - 0.35), drop(loop[1], loop[1][1] - 0.35)]]);
    if (i === 0) site.faces(c.white, [[loop[0], loop[3], drop(loop[3], loop[3][1] - 0.35), drop(loop[0], loop[0][1] - 0.35)]]);
    for (const r of [0, rows]) if (i === Math.min(r, rows - 1)) site.faces(c.cedar, [[at(r, j, 0), at(r, j + 1, 0), drop(at(r, j + 1, 0), 17), drop(at(r, j, 0), 17)]]);
  }
  for (let i = 0; i < rows; i++) for (const j of [0, cols]) {
    site.faces(c.upright, [[at(i, j, 0), at(i + 1, j, 0), drop(at(i + 1, j, 0), 17), drop(at(i, j, 0), 17)]]);
    const a = at(i, j, over), b = at(i + 1, j, over);
    site.faces(c.white, [[a, b, drop(b, b[1] - 0.35), drop(a, a[1] - 0.35)]]);
  }

  // Service ring behind the hall, cut into the rising drive.
  const ring = orientRing([...arc(28, A0, A1 - 2, 12), ...arc(R1 + 0.2, A1 - 2, A0, 8)]);
  site.walls(ring, 14.9, c.concrete, (edge) => edge.length > 2 && edge.normal[0] > 0.6
    ? [{ u0: edge.length / 2 - 0.5, u1: edge.length / 2 + 0.5, y0: 13.4, y1: 14.2, frame: c.sash }] : [], { depth: 0.25, glass: c.glass });
  site.flatRoof(ring, 14.75, site.tone(0xd9d6cc), c.concrete, 0.55);
  for (const a of [-20, -6, 5, 17]) site.box(c.steel, ...fan(25.2, a), 14.7, 16.1, 2.2, 1.6, -a * Math.PI / 180);
  return site.finish();
};

/** Cafe wedge, sea-view pavilion with roof terrace, lobby, meeting rooms and their pergola. */
export const buildForum: FacadeBuilder = (context) => {
  const site = Site.facade(context), c = palette(site);

  // --- Pavilion: concrete piers either side of sliding glass, terrace above.
  const pavilion = orientRing([[-1555.4, 1845.4], [-1549.2, 1845.4], fan(7.2, -31), fan(7.2, 0), fan(7.2, 32), [-1549.2, 1860], [-1555.4, 1860]]);
  site.walls(pavilion, TERRACE, c.concrete, (edge) => {
    if (edge.normal[0] < -0.9 && edge.length > 10) return [
      { u0: 1.1, u1: 2.6, y0: GROUND + 0.05, y1: 13.2, frame: c.sash, door: true },
      { u0: 3.9, u1: 11.6, y0: GROUND + 0.03, y1: 13.3, cols: 6, frame: c.sash, door: true },
      { u0: 12.6, u1: 13.9, y0: GROUND + 0.05, y1: 13.2, frame: c.sash, door: true },
    ].map((o) => o);
    if (Math.abs(edge.normal[1]) > 0.9 && edge.length > 5) return [{ u0: 0.6, u1: edge.length - 0.6, y0: GROUND + 0.03, y1: 13.2, cols: 4, frame: site.m.plain(0x7a4d2e, 0.7), door: true }];
    return [];
  }, { depth: 0.35, glass: c.glass });
  site.prism(site.tone(0xc4b08f), offsetRing(pavilion, -0.1), TERRACE - 0.02, TERRACE + 0.02);
  const deck = (x0: number, z0: number, x1: number, z1: number) => site.collide((x0 + x1) / 2, (z0 + z1) / 2, TERRACE - 0.4, TERRACE, x1 - x0, z1 - z0, 0, true, 'sio_deck');
  deck(-1555.4, 1845.2, -1547.2, 1860);
  deck(-1552.9, 1844.6, -1547.4, 1845.3);
  const glassRail = { infill: 'glass' as const, spacing: 1.4 };
  site.rail([[-1547.3, TERRACE, 1858.6], [-1547.3, TERRACE, 1859.9], [-1549.4, TERRACE, 1859.9], [-1555.3, TERRACE, 1860], [-1555.3, TERRACE, 1845.2], [-1552.9, TERRACE, 1845.2]], c.sash, glassRail);
  // Trellis canopy over the west opening.
  site.trellis(c.slat, c.steel, -1559.2, 1848, -1555.4, 1857.4, 13.55, 'z');
  // Canted slat canopy carried on one post above the terrace.
  const wing = (u: number, v: number): Vec3 => [-1556.6 + 7.4 * u, 18.5 - 1.9 * u, 1848.2 + 9 * v];
  for (let i = 0; i <= 30; i++) site.beam(c.slat, wing(i / 30, 0), wing(i / 30, 1), 0.12, 0.05);
  for (const v of [0.02, 0.5, 0.98]) site.beam(c.steel, [...addY(wing(0, v), 0.12)], [...addY(wing(1, v), 0.12)], 0.12, 0.2);
  site.slab(site.m.plain(0xc8cfd0, 0.6), [wing(0, 0), wing(1, 0), wing(1, 1), wing(0, 1)].map((p) => addY(p, 0.36)), 0.08);
  site.column(c.steel, -1552.6, 1852.7, TERRACE, 17.8, 0.22, true);
  for (const [x, z] of [[-1554, 1846.9], [-1550.6, 1847.2], [-1550.6, 1858.4]]) {
    site.column(c.steel, x, z, TERRACE, 16.7, 0.06);
    site.solid(c.white, new THREE.ConeGeometry(1.45, 0.55, 8).translate(x, 16.65, z));
    site.column(c.sash, x, z, TERRACE + 0.7, TERRACE + 0.75, 1.1);
  }

  // --- Cafe: two-storey wedge with a deep timber soffit and a glazed ocean side.
  const cafe = orientRing([[-1549.3, 1840], [-1541.8, 1826.3], [-1536.3, 1830.6], [-1532.8, 1835.9], [-1544, 1843.7]]);
  site.walls(cafe, 17.9, c.cedar, (edge) => {
    const [nx, nz] = edge.normal, count = Math.max(1, Math.round(edge.length / 2.2));
    const lower: Opening = { u0: 0.02, u1: edge.length - 0.02, y0: 6, y1: TERRACE - 0.3, fill: c.concrete, door: true };
    if (nx < -0.6) return [
      { u0: 0.6, u1: edge.length - 0.6, y0: 11.1, y1: 13.1, cols: count, frame: c.sash },
      { u0: 0.4, u1: edge.length - 0.4, y0: TERRACE + 0.1, y1: 17.2, cols: count, rows: 1, frame: c.sash },
    ];
    if (nz < -0.4) return [{ u0: 0.5, u1: edge.length - 0.5, y0: TERRACE + 0.9, y1: 17, cols: count, frame: c.sash }, { u0: 0.8, u1: edge.length - 0.8, y0: 11.6, y1: 13, cols: count, frame: c.sash }];
    return nx > 0.6 ? [{ ...lower, y0: 9 }] : [{ u0: 0.5, u1: 2.4, y0: TERRACE + 0.03, y1: 16.6, cols: 2, frame: c.sash, door: true }];
  }, { depth: 0.22, glass: c.glass });
  site.band(c.concrete, cafe, TERRACE - 0.45, TERRACE + 0.05, 0, 0.18);
  const eaves = offsetRing(cafe, 1.3);
  site.prism(c.upright, eaves, 17.9, 18);
  site.prism(c.white, eaves, 18, 18.4);
  site.box(site.tone(0xe4e1d8), -1540, 1835.6, 18.4, 19.6, 8, 3.6, 0.95);
  const signEdge = edgesOf(cafe).find((e) => e.normal[1] > 0.8 && e.normal[0] < 0) ?? edgesOf(cafe)[0];
  site.text("Caroline's CAFE", (signEdge.a[0] + signEdge.b[0]) / 2 + signEdge.normal[0] * 0.06, 17.25, (signEdge.a[1] + signEdge.b[1]) / 2 + signEdge.normal[1] * 0.06, signEdge.yaw, 0.5, '#e8e4da');

  // Terrace link between cafe and hall, reached by stairs from the drive and from the north lawn.
  const link = orientRing([[-1552.6, 1845.4], [-1550.2, 1841.2], [-1549.3, 1840.2], [-1544, 1843.9], fan(20, -38.8), fan(20, -31.6), fan(7.2, -31.6)]);
  site.prism(site.tone(0xc4b08f), link, TERRACE - 0.35, TERRACE + 0.01);
  site.deck(link, TERRACE - 0.4, TERRACE);
  const mid = (r: number): PlanPoint => fan(r, -35.2);
  const [ax, az] = mid(14), [bx, bz] = mid(21), [fx, fz] = mid(28.4);
  site.collide((ax + bx) / 2, (az + bz) / 2, TERRACE - 0.4, TERRACE, 7.2, 2.4, 35.2 * Math.PI / 180, true, 'sio_deck');
  site.box(site.tone(0xc4b08f), (ax + bx) / 2, (az + bz) / 2, TERRACE - 0.36, TERRACE, 7.2, 2.4, 35.2 * Math.PI / 180);
  site.stairs(c.concrete, [fx, groundAsl(fx, fz), fz], [bx, TERRACE, bz], 2.3);
  const across: PlanPoint = [Math.sin(35.2 * Math.PI / 180) * 1.15, Math.cos(35.2 * Math.PI / 180) * 1.15];
  for (const s of [-1, 1]) site.rail([[fx + s * across[0], groundAsl(fx, fz), fz + s * across[1]], [bx + s * across[0], TERRACE, bz + s * across[1]], [ax + s * across[0], TERRACE, az + s * across[1]]].slice(0, s > 0 ? 2 : 3) as unknown as Vec3[], c.sash, { rails: 4 });
  const sf: PlanPoint = [-1544.4, 1826], st: PlanPoint = [-1551.6, 1839.6];
  site.stairs(c.concrete, [sf[0], groundAsl(...sf), sf[1]], [st[0], TERRACE, st[1]], 1.6);
  site.box(c.concrete, -1551.7, 1841.4, TERRACE - 0.35, TERRACE, 2.2, 3.8, -0.2);
  site.collide(-1551.7, 1841.6, TERRACE - 0.4, TERRACE, 2.4, 4.2, -0.2, true, 'sio_deck');
  site.rail([[sf[0] - 0.75, groundAsl(...sf), sf[1] - 0.35], [st[0] - 0.8, TERRACE, st[1] - 0.35], [-1553, TERRACE, 1843.6], [-1552.9, TERRACE, 1845.2]], c.sash, { rails: 4 });
  site.rail([[sf[0] + 0.75, groundAsl(...sf), sf[1] + 0.35], [st[0] + 0.75, TERRACE, st[1] + 0.35], [-1549.4, TERRACE, 1840.1]], c.sash, { rails: 4 });

  // --- Lobby: curved glass beneath a folded zinc roof on the court side.
  const lobby = orientRing([[-1549.2, 1858.6], fan(8, 32.6), fan(27.8, 32.6), [-1532.6, 1871.9], [-1535.6, 1871.4], [-1549.2, 1861.2]]);
  site.walls(lobby, 13.1, c.concrete, (edge) => edge.length > 10 && edge.normal[1] > 0
    ? [{ u0: 0.3, u1: edge.length - 0.5, y0: GROUND + 0.05, y1: 12.75, cols: 8, frame: c.sash }] : [], { depth: 0.2, glass: c.glass });
  const nose = offsetRing(lobby, 0.7);
  site.prism(c.zinc, nose, 13.1, 13.4);
  site.box(c.concrete, -1541.5, 1870.2, GROUND - 0.5, 11.35, 13, 0.3, -0.66, true);

  // --- Four meeting rooms: zinc roofs folded on the diagonal, high at the seaward corner.
  const rooms: { x0: number; z0: number; z1: number; peakSouth?: boolean }[] = [
    { x0: -1562.5, z0: 1867, z1: 1872 }, { x0: -1563.7, z0: 1872, z1: 1878 }, { x0: -1565.6, z0: 1878, z1: 1885.2 },
    { x0: -1568.2, z0: 1885.2, z1: 1894.5 }, { x0: -1566, z0: 1898.7, z1: 1908.8, peakSouth: true },
  ];
  const X1 = -1555.4;
  for (const { x0, z0, z1, peakSouth } of rooms) {
    const eave = 12.75, peak = 14.9, depth = z1 - z0, corner = peakSouth ? z1 : z0, far = peakSouth ? z0 : z1;
    const ring = rect(x0, z0 + 0.04, X1, z1 - 0.04);
    site.walls(ring, eave, c.cedar, (edge) => {
      const [nx, nz] = edge.normal, tall = Math.min(2.4, depth * 0.36);
      // Full-height glass wraps the high corner.
      const near = (a: PlanPoint) => Math.abs(a[1] - corner) < 0.1 && Math.abs(a[0] - x0) < 0.1;
      const span = near(edge.a) ? [0.12, tall] : near(edge.b) ? [edge.length - tall, edge.length - 0.12] : null;
      if (nx < -0.9) return [{ u0: span![0], u1: span![1], y0: GROUND + 0.05, y1: eave - 0.15, cols: 2, rows: 2, frame: c.sash, door: true },
        ...(depth > 6 ? [{ u0: edge.length / 2 + (near(edge.a) ? 0.4 : -2.2), u1: edge.length / 2 + (near(edge.a) ? 2.2 : -0.4), y0: 10.9, y1: 12.3, cols: 2, frame: c.sash }] : [])];
      if (Math.abs(nz) > 0.9 && span) return [{ u0: span[0], u1: span[1] - (near(edge.a) ? 0.8 : 0), y0: GROUND + 0.05, y1: eave - 0.15, cols: 1, rows: 2, frame: c.sash, door: true }];
      return [];
    }, { depth: 0.16, glass: c.glass });
    // East wall along the pergola is plain plaster with a timber door per room.
    site.box(c.concrete, X1 + 0.08, (z0 + z1) / 2, 9.4, eave, 0.18, depth);
    site.box(c.upright, X1 + 0.2, (z0 + z1) / 2, GROUND + 0.02, 12.2, 0.08, 1.05);
    const o = 0.55, hi: Vec3 = [x0 - o, peak, corner + (peakSouth ? o : -0.02)], hiFar: Vec3 = [X1 + 0.25, eave + 0.15, corner + (peakSouth ? o : -0.02)];
    const low: Vec3 = [X1 + 0.25, eave + 0.15, far], lowSea: Vec3 = [x0 - o, eave + 0.15, far];
    site.slab(c.zinc, [hi, hiFar, low], 0.2, c.steel);
    site.slab(c.zinc, [hi, low, lowSea], 0.2, c.steel);
    // Wedges of boarding between the level wall head and the folded roof.
    const wall = corner + (peakSouth ? -0.05 : 0.05);
    site.faces(c.cedar, [[[x0, eave, wall], [X1, eave, wall], [x0, peak - 0.32, wall]], [[x0 + 0.01, eave, wall], [x0 + 0.01, eave, far], [x0 + 0.01, peak - 0.32, wall]]]);
    site.trellis(c.slat, c.steel, x0 - 2.7, far + (peakSouth ? 0.4 : -depth * 0.6), x0 - 0.05, far + (peakSouth ? depth * 0.55 : -0.3), 12.4, 'z');
    site.box(c.concrete, x0 - 2.3, (z0 + z1) / 2 + (peakSouth ? -1 : 1), 9.5, 10.5, 0.5, Math.min(3.4, depth * 0.55), 0, true);
  }
  site.trellis(c.slat, c.steel, -1566, 1909.2, -1560.4, 1911.4, 12.4, 'z');

  // --- Pergola spine with slat screens and benches on the court side.
  site.trellis(c.slat, c.steel, -1555.2, 1860.2, -1552.9, 1909.4, 12.95, 'z', { posts: 3.1, eastOnly: true });
  for (let i = 0, z = 1862; z < 1907; i++, z += 3.1) {
    if (i % 3 !== 2) continue;
    for (let k = 0; k < 17; k++) site.box(c.slat, -1552.75, z + 0.1 + k * 0.17, 10.35, 12.8, 0.05, 0.1);
    for (const y of [10.7, 12.4]) site.box(c.slat, -1552.8, z + 1.5, y, y + 0.14, 0.06, 3);
  }
  for (const z of [1864, 1870.2, 1876.4, 1882.6, 1888.8]) {
    site.box(c.concrete, -1552.9, z, 10.3, 10.48, 0.55, 3.2, 0, true, true);
    for (const s of [-1.2, 1.2]) site.box(c.concrete, -1552.9, z + s, 9.6, 10.3, 0.45, 0.3);
  }

  // --- Curved kitchen and store at the south end.
  const store = orientRing([[-1552.6, 1898.6], [-1546.5, 1894.4], [-1542.5, 1892.4], [-1542.2, 1897], [-1543.6, 1901], [-1546.4, 1904.6], [-1549.8, 1907], [-1552.6, 1908]]);
  site.walls(store, 13.4, c.concrete, (edge) => edge.length > 5 && edge.normal[1] < 0 ? [{ u0: 1, u1: 2.1, y0: 10.9, y1: 13, fill: c.upright, door: true }] : [], { depth: 0.2 });
  site.flatRoof(store, 13.1, c.white, c.concrete, 0.45);
  site.box(c.steel, -1548.2, 1900.8, 13.1, 14.2, 3, 1.8, 0.7);
  return site.finish();
};

const addY = (p: Vec3, y: number): Vec3 => [p[0], p[1] + y, p[2]];
