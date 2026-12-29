import * as THREE from 'three';
import type { FacadeBuilder, FacadeEdge, PlanPoint } from '../facadeKit';
import { orientRing } from '../facadeKit';
import { palette, surface, type Palette } from './palette';
import { bays, insetRing, Site, type Rect } from './site';

/** Aggregate balustrade panels in a dark frame, the shared end-balcony detail of Bonner and Mayer. */
function balustrade(s: Site, p: Palette, e: FacadeEdge, u0: number, u1: number, y: number) {
  s.on(p.frame, e, u0, u1, y + 1, y + 1.06, -0.2, 0.1);
  for (const [a, b] of bays(u1 - u0, 3.2)) s.on(p.aggregate, e, u0 + a + 0.05, u0 + b - 0.05, y + 0.14, y + 0.96, -0.2, 0.1);
}

/** Rooftop plant between two kerbs, screened by a row of upright louvre blades across it. */
function louvreSpine(s: Site, p: Palette, [x0, x1, z0, z1]: Rect, y: number, top: number, pitch: number) {
  const alongX = x1 - x0 > z1 - z0, [lo, hi] = alongX ? [x0, x1] : [z0, z1], [a, b] = alongX ? [z0, z1] : [x0, x1], mid = (a + b) / 2;
  const put = (m: THREE.Material, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number) => s.box(m, alongX ? [u0, u1, v0, v1] : [v0, v1, u0, u1], y0, y1);
  put(p.dark, lo + 1, hi - 1, a + 1.6, b - 1.6, y, y + 0.05);
  for (const v of [a + 0.9, b - 1.1]) {
    put(p.cream, lo, hi, v, v + 0.2, y, y + 0.35);
    put(p.aluminium, lo, hi, v + 0.02, v + 0.18, top - 0.9, top - 0.75);
  }
  for (const [u0] of bays(hi - lo, pitch)) {
    put(p.cream, lo + u0, lo + u0 + 0.14, a, b, top - 0.75, top);
    for (const v of [a + 0.92, b - 1.06]) put(p.aluminium, lo + u0, lo + u0 + 0.12, v, v + 0.12, y, top - 0.75);
  }
  // Fans, coils and ducts on the floor of the well.
  for (const [i, [u0, u1]] of bays(hi - lo - 4, 5.2).entries()) {
    const c = lo + 2 + (u0 + u1) / 2, h = y + 0.9 + (i * 0.37) % 0.7;
    put(i % 3 ? p.aluminium : p.white, c - 1.3, c + 1.1, mid - 1.4, mid + 0.9, y, h);
    put(p.spandrel, c + 1.3, c + 2.1, mid - 0.6, mid + 1.4, y, h - 0.3);
  }
  put(p.aluminium, lo + 2, hi - 2, mid + 1.5, mid + 1.9, y + 0.5, y + 0.9);
}

/** Photovoltaic rows flat on a roof: dark modules in aluminium joints. */
function solarField(s: Site, p: Palette, [x0, x1, z0, z1]: Rect, y: number) {
  s.box(p.aluminium, [x0, x1, z0, z1], y + 0.14, y + 0.2);
  const rows = Math.round((z1 - z0) / 1.7), depth = (z1 - z0) / rows;
  for (let r = 0; r < rows; r++) for (const [u0, u1] of bays(x1 - x0, 3.1)) s.box(p.solar, [x0 + u0 + 0.05, x0 + u1 - 0.05, z0 + depth * r + 0.05, z0 + depth * (r + 1) - 0.05], y + 0.2, y + 0.25);
}

/** Bonner Hall: aggregate panels and window ribbons between white slabs, open balconies at the ends. */
export const bonnerHall: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  const [x0, x1] = [-270.9, -240];
  const [n0, n1, z0, z1] = [515.6, 598.9, 521, 593.2];
  const floors = [14.5, 18.15, 21.8, 25.1];

  s.box(p.dark, [x0 + 2.2, x1 - 2.6, z0, z1], 7.5, 18);
  s.box(p.darkGlass, [x0 + 0.35, x1 - 0.35, z0 + 0.3, z1 - 0.3], 14.5, 25.1);
  s.box(p.cream, [x0 - 1.4, x1 + 1.4, n0 - 0.4, n1 + 0.3], 25.1, 25.55); // thin floating roof
  for (const y of floors.slice(0, 3)) s.box(p.cream, [x0 - 0.35, x1 + 0.35, n0, n1], y - 0.3, y);
  for (const z of [z0, z1]) s.box(p.cream, [x0, x1, z - 0.3, z + 0.3], 8, 25.1);

  const west = s.face('w', x0, z0, z1), east = s.face('e', x1, z0, z1);
  const band = (e: FacadeEdge, y0: number, y1: number) => {
    s.on(p.aggregate, e, 0, e.length, y0, y0 + 0.95, -0.35, 0.3);
    s.on(p.aggregate, e, 0, e.length, y1 - 1.05, y1, -0.35, 0.3);
    for (const [u] of bays(e.length, 1.5)) s.on(p.frame, e, u - 0.04, u + 0.04, y0, y1, -0.35, 0.37);
  };
  for (let i = 0; i < 3; i++) {
    if (i) band(west, floors[i], floors[i + 1] - (i < 2 ? 0.3 : 0));
    band(east, floors[i], floors[i + 1] - (i < 2 ? 0.3 : 0));
  }
  // West ground floor sits back behind square columns; the east side falls to an open undercroft.
  s.box(p.cream, [x0 + 1.8, x0 + 2.4, z0, z1], 9, 14.3);
  for (const [u0, u1] of bays(west.length, 6)) {
    s.on(p.cream, west, u0, u0 + 0.5, 8, 17.9, -0.6, 0.5);
    s.on(p.brick, west, u0 + 0.8, u1 - 0.3, 14.5, 15.4, -2.25, 0.1);
    s.on(p.darkGlass, west, u0 + 0.8, u1 - 0.3, 15.4, 17.4, -2.25, 0.08);
    s.on(p.cream, east, u0, u0 + 0.5, 7.5, 14.2, -0.7, 0.5);
    s.on(p.darkGlass, east, u0 + 0.9, u1 - 0.4, 10.9, 13.6, -2.65, 0.1);
  }
  // End balconies with a cross beam and centre columns.
  for (const [side, edge, inner] of [['s', n1, z1], ['n', n0, z0]] as const) {
    const [lo, hi] = [Math.min(edge, inner), Math.max(edge, inner)];
    const front = s.face(side, edge, x0, x1);
    for (const x of [-263.2, -255.5, -247.7]) {
      const z = edge + (side === 's' ? -1.6 : 1.6);
      s.box(p.cream, [x - 0.25, x + 0.25, z - 0.25, z + 0.25], 8, 25.1);
      s.box(p.cream, [x - 0.2, x + 0.2, lo, hi], 24.6, 25.1);
      s.box(p.cream, [x - 0.2, x + 0.2, lo, hi], 21, 21.5);
      s.box(p.cream, [x - 0.2, x + 0.2, lo, hi], 17.35, 17.85);
    }
    for (const y of [18.15, 21.8]) {
      balustrade(s, p, front, 0.2, front.length - 0.2, y);
      balustrade(s, p, s.face('w', x0, lo, hi), 0.2, hi - lo - 0.2, y);
      balustrade(s, p, s.face('e', x1, lo, hi), 0.2, hi - lo - 0.2, y);
    }
    // Door recess behind the balconies and the stair flight visible on the south-west corner.
    const wall = s.face(side, inner + (side === 's' ? 0.3 : -0.3), x0, x1);
    for (const y of floors.slice(0, 3)) for (const u of [9, 20]) s.on(p.dark, wall, u, u + 2, y, y + 2.3, 0, 0.05);
  }
  for (const [y, dir] of [[14.5, 1], [18.15, -1]] as const) {
    s.beam(p.cream, [-268.5 + (dir < 0 ? 5 : 0), y, 595.2], [-268.5 + (dir > 0 ? 5 : 0), y + 3.65, 595.2], 1.3, 0.35);
  }

  // Louvred plant spine, lift tower and the one-storey west wing.
  s.box(surface(0x9a9186), [x0 - 1, x1 + 1, n0, n1 - 0.1], 25.55, 25.57);
  s.box(p.roof, [-266.5, -259.6, 566, 575.7], 25.57, 25.59);
  louvreSpine(s, p, [-259.5, -250.3, 518.4, 594.6], 25.57, 28.3, 1.45);
  for (const [x, z] of [[-268.5, 524], [-266, 548], [-268, 586], [-244, 530], [-243, 572], [-245, 590]] as const) {
    s.column(p.aluminium, x, z, 0.16, 25.55, 26.3);
    s.box(p.aluminium, [x + 1, x + 1.7, z, z + 0.6], 25.55, 26);
  }
  s.box(p.cream, [-252, -235.2, 547.2, 553.6], 8, 28.1);
  s.box(p.cream, [-243.6, -236, 547.2, 550.2], 28.1, 29.35);
  for (const y of [14.5, 18.15, 21.8, 25.4]) for (const r of [[-252, -235.2, 547.17, 547.2], [-252, -235.2, 553.6, 553.63], [-235.2, -235.17, 547.2, 553.6]] as const) s.box(p.tan, r, y - 0.03, y + 0.03);
  for (const y of [11.6, 15.6, 19.2, 22.8]) s.on(p.darkGlass, s.face('e', -235.2, 547.2, 553.6), 2.4, 4, y, y + 1.6, 0, 0.04);
  s.box(p.cream, [-279.4, x0, 545.6, 576.6], 8, 17.8);
  s.box(p.gravel, [-279.4, x0, 545.6, 576.6], 17.8, 18.1);

  s.solid([x0 + 1.6, x1 - 2.4, z0, z1], 7, 25.4);
  s.solid([x0, x1, z0, z1], 17.9, 25.4);
  s.solid([x0, x1, z1, n1], 14.1, 14.5, true);
  s.solid([-279.4, x0 + 2, 545.6, 576.6], 7, 18.1);
  s.solid([-252, -235.2, 547.2, 553.6], 7, 28.6);
  return { colliders: s.finish() };
};

/** Mayer Hall: the 1963 bar with its blue-grey curtain wall, and the curved 2009 addition (MBT). */
export const mayerHall: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials), m = context.materials;
  const terracotta = surface(0xa8846a), brown = m.plain(0x857467, 0.75), blind = m.plain(0xb9c0c4, 0.8);
  const [x0, x1, z0, z1] = [-273.6, -204, 631, 657.8];
  const floors = [14.45, 18.05, 21.7, 25.3, 28.6];

  s.box(p.dark, [x0, x1, z0 + 2.4, z1 - 2.2], 8.8, 18);
  s.box(p.glass, [x0 + 0.3, x1, z0 + 0.35, z1 - 0.35], 18, 28.5);
  s.box(p.cream, [-279.3, -203.2, z0 - 1.6, z1 + 2.2], 28.6, 29.05);
  s.box(p.roof, [-278.8, -203.6, z0 - 1.1, z1 + 1.7], 29.05, 29.1);
  s.box(p.cream, [x0 - 0.3, x0 + 0.3, z0 - 0.3, z1 + 0.3], 9, 28.6);
  for (const y of floors.slice(0, 4)) s.box(p.cream, [-278.8, x1, z0 - (y > 15 ? 0.6 : 0), z1 + (y > 15 ? 0.6 : 0)], y - 0.35, y);
  for (const e of [s.face('n', z0, x0, x1), s.face('s', z1, x0, x1)]) {
    for (let i = 1; i < 4; i++) s.ribbon(e, floors[i], floors[i + 1] - (i < 3 ? 0.35 : 0), p.blueSpandrel, 0.95, p.aluminium, 1.5, -0.3);
    for (let i = 1; i < 4; i++) {
      const head = floors[i + 1] - (i < 3 ? 0.35 : 0);
      s.on(p.spandrel, e, 0, e.length, head - 0.5, head, -0.3, 0.05);
      s.on(p.aluminium, e, 0, e.length, head - 0.55, head - 0.48, -0.3, 0.09);
      s.on(p.aluminium, e, 0, e.length, (floors[i] + 0.95 + head - 0.5) / 2 + 0.35, (floors[i] + 0.95 + head - 0.5) / 2 + 0.41, -0.3, 0.08);
      for (const [k, [u0, u1]] of bays(e.length, 1.5).entries()) if ((k * 7 + i * 3) % 11 < 3) s.on(blind, e, u0 + 0.06, u1, floors[i] + 1.6, head - 0.5, -0.3, 0.03);
    }
    const north = e.normal[1] < 0;
    for (const [u0, u1] of bays(e.length, 6.1)) {
      s.on(p.cream, e, u0, u0 + 0.45, 8.8, 17.7, -0.5, 0.45);
      s.on(p.darkGlass, e, u0 + 0.7, u1 - 1.4, 14.7, 17.4, north ? -2.35 : -2.15, 0.08);
      s.on(p.cream, e, u1 - 1.3, u1 - 0.1, 14.45, 17.7, north ? -2.38 : -2.18, 0.1);
      s.on(p.darkGlass, e, u0 + 0.9, u1 - 0.9, 11, 13.6, north ? -2.35 : -2.15, 0.08);
    }
  }
  // Open west balconies under the floating roof.
  const westEnd = s.face('w', -278.8, z0, z1);
  for (const y of floors.slice(1, 4)) {
    balustrade(s, p, westEnd, 0.2, westEnd.length - 0.2, y);
    balustrade(s, p, s.face('n', z0, -278.8, x0), 0.2, 5, y);
    balustrade(s, p, s.face('s', z1, -278.8, x0), 0.2, 5, y);
    for (const z of [637, 645, 653]) {
      s.box(p.cream, [-278.6, x0, z - 0.2, z + 0.2], y - 0.85, y - 0.35);
      s.on(p.dark, s.face('w', x0 - 0.3, z0, z1), z - z0 - 1, z - z0 + 1, y, y + 2.3, 0, 0.05);
    }
  }
  for (const z of [637, 645, 653]) s.box(p.cream, [-277.2, -276.7, z - 0.25, z + 0.25], 12, 28.6);

  // Roof louvres and photovoltaic rows seen in the aerial.
  louvreSpine(s, p, [-277.2, -206.4, 640.3, 649.6], 29.1, 32, 1.45);
  solarField(s, p, [-269.6, -208.2, 631.2, 636.9], 29.1);
  solarField(s, p, [-277.6, -207.2, 650.4, 658.8], 29.1);

  // 2009 addition: stair screen at the curved north tip, curtain wall along the drive.
  const curve: PlanPoint[] = [[-217.3, 598.6], [-211.6, 595.8], [-206, 599.6], [-200.4, 606.6], [-194.8, 614], [-190, 620.4], [-186, 626.4], [-182.6, 633.4], [-180.9, 641], [-180.3, 651], [-180.6, 663], [-182, 675.2]];
  const ring = orientRing([...curve, [-203.8, 675.2], [-203.8, 622], [-217.3, 622]]);
  const levels = [14.45, 18.05, 21.7, 25.3, 29.2];
  s.prism(p.dark, insetRing(ring, 2), 6.5, 14.2);
  s.prism(p.glass, insetRing(ring, 0.3), 14.2, 29.1);
  s.prism([p.roof, p.cream], insetRing(ring, 0.05), 29.1, 29.6);
  s.prism(p.cream, insetRing(ring, 0.1), 14, 14.4);
  for (const e of s.edges(ring)) {
    const mid = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
    if (e.a[0] < -203 && e.b[0] < -203 && mid[1] > 622.5 && mid[1] < 675) continue; // joined to the old bar
    s.on(p.cream, e, 0.1, 0.6, 7, 14, -0.8, 0.5);
    if (e.length > 9) s.on(p.cream, e, e.length / 2, e.length / 2 + 0.5, 7, 14, -0.8, 0.5);
    if (mid[1] < 611 && mid[0] > -215) {
      s.on(brown, e, -0.05, e.length + 0.05, 13.2, 33, -0.1, 0.35);
      for (let k = 0; k < 6; k++) { // scattered slot windows
        const u = e.length * ((k * 0.37 + mid[0] * 0.13) % 1 + 1) % 1;
        s.on(p.dark, e, Math.max(0.3, u * (e.length - 2.2)), Math.max(0.3, u * (e.length - 2.2)) + 1.7, 15.4 + k * 2.9, 16.1 + k * 2.9, 0.2, 0.08);
      }
    } else if (Math.abs(mid[1] - 675.2) < 0.2) {
      s.punched(e, levels, { wall: terracotta, pitch: e.length, width: e.length - 3, sill: 0.2, head: 0.35, depth: 0.4 });
      for (const y of levels.slice(0, 4)) {
        s.on(p.concrete, e, -0.2, e.length + 0.2, y - 0.2, y + 0.15, -0.1, 0.35);
        s.on(p.blueSpandrel, e, 1.5, e.length - 1.5, y + 0.2, y + 1.1, -0.35, 0.1);
      }
      for (const [u] of bays(e.length - 3, 1.7)) s.on(p.frame, e, u + 1.5, u + 1.57, 14.5, 29, -0.36, 0.14);
    } else if (mid[0] < -216) { // brown court wall with small balconies
      s.on(brown, e, 0, e.length, 14, 29.6, -0.25, 0.3);
      for (const y of levels.slice(0, 4)) {
        s.on(p.concrete, e, e.length - 6.5, e.length - 2.5, y - 0.15, y + 0.05, 0.05, 1.3);
        s.on(p.aluminium, e, e.length - 6.5, e.length - 2.5, y + 0.1, y + 1.05, 1.28, 0.06);
        for (const u of [2, 5.5, 9]) s.on(p.darkGlass, e, u, u + 2, y + 1, y + 2.9, 0.05, 0.05);
      }
    } else {
      for (let i = 0; i < 4; i++) {
        s.ribbon(e, levels[i], levels[i + 1], p.blueSpandrel, 1, p.aluminium, 1.6, -0.3);
        s.on(p.blueSpandrel, e, 0, e.length, levels[i + 1] - 0.75, levels[i + 1], -0.3, 0.05);
      }
      s.on(p.aluminium, e, 0, 0.16, 14, 29.6, -0.2, 0.45);
    }
  }
  s.box(p.aluminium, [-203, -187.5, 641, 659], 29.6, 32.6);
  s.box(p.aluminium, [-205, -199.5, 613, 624], 29.6, 32.4);
  solarField(s, p, [-201.5, -186.4, 662, 673], 29.6);

  s.solid([x0, x1, z0 + 2.2, z1 - 2], 8, 29);
  s.solid([x0, x1, z0, z1], 17.8, 29);
  s.solid([-278.8, x0, z0, z1], 14, 14.45, true);
  s.solidRing(insetRing(ring, 1.6), 6, 29);
  return { colliders: s.finish() };
};

/** The hexagonal mushroom-column breezeway between Bonner and Mayer (OSM way/1157052514). */
export const hexBreezeway: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  const shell = surface(0xe8dcc0);
  const R = 2.75;
  // One zigzag chain of cells, from the OSM outline of the roof.
  const cells = [[-245.75, 603.4], [-243.4, 607.4], [-245.75, 611.9], [-243.4, 615.8], [-245.75, 620.4], [-243.4, 624.3], [-245.75, 628.6]] as const;
  const profile = [[0.27, 0], [0.3, 0.45], [0.42, 0.85], [0.7, 1.25], [1.25, 1.62], [2.1, 1.86], [R * 0.98, 1.95]].map(([r, y]) => new THREE.Vector2(r, y));
  const flare = new THREE.LatheGeometry(profile, 6);
  const hex = new THREE.CylinderGeometry(R, R, 1, 6);
  const decks = [14.45, 18.1, 21.75, 25.3];
  for (const [i, y] of decks.entries()) {
    for (const [x, z] of cells) {
      s.shape(hex, shell, x, y - 0.13, z, [1, 0.26, 1]);
      s.shape(flare, shell, x, y - 2.2, z);
      s.column(shell, x, z, 0.27, i ? decks[i - 1] : 8.6, y - 2.1);
      if (i === 3) continue; // the roof hexagons carry no rail
      for (let k = 0; k < 6; k++) {
        const corner = (n: number): [number, number, number] => [x + R * 0.96 * Math.cos(Math.PI / 3 * n + Math.PI / 6), y, z + R * 0.96 * Math.sin(Math.PI / 3 * n + Math.PI / 6)];
        const [a, b] = [corner(k), corner(k + 1)];
        const mx = x + (a[0] + b[0] - 2 * x) * 0.6, mz = z + (a[2] + b[2] - 2 * z) * 0.6;
        if (cells.some(([cx, cz]) => (cx !== x || cz !== z) && Math.hypot(cx - mx, cz - mz) < R)) continue;
        if (mz < 601.5 || mz > 631) continue;
        s.rail(p.frame, [a, b], 1.05, 3);
      }
    }
  }
  for (const y of decks.slice(0, 3)) {
    s.box(shell, [-247, -244.5, 598.8, 601.6], y - 0.26, y);
    s.solid([-248, -241, 598.6, 631], y - 0.3, y, true);
  }
  for (const [x, z] of cells) s.solid([x - 0.3, x + 0.3, z - 0.3, z + 0.3], 8, 14);
  return { colliders: s.finish() };
};
