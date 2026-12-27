import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { Fittings, Grid, type Hole, type Side, type Span } from './grid';
import { Site, type Vec3 } from './kit';

/*
 * Center for Marine Biodiversity and Conservation building (Marine Conservation Facility), as renewed in 2017: a 1960s
 * concrete bar with open galleries and blue panels, a board-formed tower, and a new wing of smooth concrete with a cedar box,
 * a roof terrace, a meeting room behind sliding glass and curved slatted shades on a deck over the parking court.
 *
 * Drawn from the architect's photographs. The plan is measured on USGS NAIP, because the mapped outline sits about 8 m too
 * far north and also covers the drive. Levels fit the photographs to the 1 m ground and are an estimate of about 0.5 m.
 * s runs north-east along the bar from its south-west end, t runs inland from its sea front.
 */
export const buildMarineConservation: FacadeBuilder = (context) => {
  const site = Site.facade(context), g = new Grid(site, [-1376.9, 1134.4], [0.73, -0.683]), f = new Fittings(g), { m } = site;
  const old = site.pattern('boardForm', 0xaaa498), smooth = site.pattern('panels', 0xcdc9bf), cedar = site.pattern('boardsH', 0xb9834f), stone = site.pattern('paving', 0xd6cab2);
  const blue = m.plain(0x23456f, 0.55), frame = m.plain(0x8f938f, 0.5, 0.2), post = m.plain(0xb3ada0, 0.6, 0.1), slat = m.plain(0xc08c57, 0.8), rust = m.plain(0x6b402b, 0.85), glass = site.glazing(0x36505a);
  const bed = site.ground('mulch', 0x6f5f44), leaf = m.plain(0x6c8a4d, 0.9), bloom = m.plain(0xd9583a, 0.8), white = site.tone(0xe6e3db);
  const ONE = 62.9, DECK = 67, THREE = 70.95, TOP = 74.8, L = 43.5, W = 16;
  const clear = { infill: 'glass' as const, spacing: 1.9 };

  // --- Old bar: panels and glass set back behind a frame of concrete fins -------------------------------------------------------------
  const bays = 11, bay = L / bays, levels = [ONE, DECK, THREE], ring = g.rect([0, L], [0, W]);
  const holes: Hole[] = [];
  for (const side of ['n', 's'] as const) for (const y of levels) for (let i = 0; i < bays; i++) {
    const at = side === 'n' ? 0 : W, a = bay * i + 0.3, b = bay * (i + 1) - 0.3, c = a + (b - a) * 0.36;
    if (g.ground((a + b) / 2, at + (side === 'n' ? -1 : 1)) > y + 0.6) continue;
    if (side === 's' && i > 9) continue;
    const door = i % 2 === 0;
    holes.push(door ? { side, at, along: [a, c], y: [y + 0.02, y + 2.5], frame, fill: blue, door: true } : { side, at, along: [a, c], y: [y + 0.9, y + 2.5], frame });
    holes.push({ side, at, along: [c + 0.1, b], y: [y + 0.95, y + 2.5], cols: 2, rows: 1, frame }, { side, at, along: [a, b], y: [y + 2.62, y + 3.25], cols: 3, rows: 1, frame });
  }
  for (const y of levels.slice(1)) holes.push({ side: 'w', at: 0, along: [6.6, 9.4], y: [y + 0.02, y + 2.6], cols: 3, rows: 1, frame, door: true });
  g.walls(ring, [58.6, TOP], old, holes, { depth: 0.3, glass });
  for (const h of holes) if (!h.door && h.y[1] - h.y[0] > 1.5 && h.along[1] - h.along[0] < 1.6) g.onWall(blue, h.side, h.at, h.along, [h.y[0] - 0.85, h.y[0]], [0, 0.04]);
  for (const side of ['n', 's'] as const) {
    const at = side === 'n' ? 0 : W, deep = side === 'n' ? 1.9 : 1.6, end = side === 'n' ? L : bay * 9;
    for (const y of [...levels.slice(1), TOP]) {
      const last = y === TOP, walk = !last || side === 'n';
      if (!walk) continue;
      g.onWall(old, side, at, [0, last ? L : end], [y - 0.28, y], [0, deep]);
      if (!last) {
        g.block([0, end], side === 'n' ? [-deep, 0] : [W, W + deep], [y - 0.28, y], true);
        const edge = side === 'n' ? -deep + 0.08 : W + deep - 0.08, open = side === 'n' && y === DECK ? 41.2 : end;
        g.rail([...(side === 'n' ? [] : [[0.1, y, at] as Vec3]), [0.1, y, edge], [open, y, edge], ...(open === end ? [[end, y, at] as Vec3] : [])], f.metal, clear);
      }
      // Beam ends that carry every gallery.
      for (let i = 0; i <= bays; i++) if (bay * i <= end + 0.1 || last) g.onWall(old, side, at, [Math.max(0, bay * i - 0.16), Math.min(L, bay * i + 0.16)], [y - 0.75, y - 0.28], [0, deep + (last ? 0.25 : 0.05)]);
    }
    for (let i = 0; i <= bays; i++) g.onWall(old, side, at, [Math.max(0, bay * i - 0.16), Math.min(L, bay * i + 0.16)], [60.5, TOP + 0.2], [0, 0.42]);
  }
  // White roof with rows of pale exhaust boxes, a long duct and a yellow rail beside the tower.
  site.flatRoof(ring, TOP + 0.05, white, old, 0.45, f.metal);
  for (let i = 0; i < 10; i++) {
    g.box(f.pale, [2.6 + i * 3.7, 3.5 + i * 3.7], [2.2, 4.6], [TOP + 0.05, TOP + 0.95]); g.column(f.metal, 3.05 + i * 3.7, 3.4, [TOP + 0.95, TOP + 1.5], 0.35);
    if (i % 3 === 1) f.handler([2.8 + i * 3.7, 5 + i * 3.7], [10.4, 12.2], TOP + 0.05, 1.1, 1);
  }
  g.box(f.metal, [2.4, 38], [6.7, 7.3], [TOP + 0.35, TOP + 0.85]); for (let s = 5; s < 38; s += 5.5) g.box(f.metal, [s, s + 0.35], [4.6, 6.7], [TOP + 0.4, TOP + 0.75]);
  g.rail([[38.6, TOP + 0.05, 1.6], [38.6, TOP + 0.05, 7.8], [42.8, TOP + 0.05, 7.8]], m.plain(0xd9ad2f, 0.6), { collide: false });
  for (const s of [bay * 2, bay * 6]) f.downpipe(f.metal, 's', W, s + 0.32, [63.3, TOP]);
  // Concrete stair with glass sides climbs the south-west end, from the drive to both galleries.
  const base = g.ground(-2.4, 20.8);
  g.openStairs(old, old, [-2.4, base, 20.8], [-2.4, DECK, 8.8], 1.5, f.metal); g.box(old, [-3.2, 0], [6.4, 8.8], [DECK - 0.25, DECK]); g.block([-3.2, 0], [6.4, 8.8], [DECK - 0.25, DECK], true);
  g.openStairs(old, old, [-2.4, DECK, 6.4], [-2.4, THREE, -0.9], 1.5, f.metal);
  g.box(old, [-3.2, 0], [-3, -0.9], [THREE - 0.25, THREE]); g.block([-3.2, 0], [-3, -0.9], [THREE - 0.25, THREE], true);
  g.rail([[-3.1, THREE, -0.9], [-3.1, THREE, -2.9], [0, THREE, -2.9], [0, THREE, -1.9]], f.metal, clear);
  g.rail([[-3.1, DECK, 8.8], [-3.1, DECK, 6.4]], f.metal, clear); g.rail([[0, DECK, 8.7], [-1.6, DECK, 8.7]], f.metal, { ...clear, collide: false });

  // Walk round the corner from the lower landing to the sea gallery.
  g.box(old, [-1.55, 0], [-1.9, 6.4], [DECK - 0.25, DECK]); g.block([-1.55, 0], [-1.9, 6.4], [DECK - 0.25, DECK], true);
  g.rail([[-1.5, DECK, 6.4], [-1.5, DECK, -1.82], [0, DECK, -1.82]], f.metal, clear); g.rail([[0, THREE, -0.9], [0, THREE, 0]], f.metal, clear);

  // --- Tower --------------------------------------------------------------------------------------------------------------------------------
  const TS: Span = [41.6, 46.2], TT: Span = [8, 13];
  g.walls(g.rect(TS, TT), [62, 80.6], old, [], { core: false, depth: 0.4 }); site.prism(old, g.rect(TS, TT), 80.2, 80.45);
  for (let y = 66; y < 80; y += 2.4) site.band(f.concrete, g.rect(TS, TT), y, y + 0.03, 0, 0.015);
  for (const t of [9.2, 10.2]) { g.column(f.metal, 41.15, t, [TOP, 81.4], 0.5); g.column(f.metal, 41.15, t, [81.4, 81.55], 0.66); }

  // --- New wing: concrete below, cedar box above ---------------------------------------------------------------------------------------------
  const wing: PlanPoint[] = [[44.4, -11], [59.4, -11], [59.4, 14], [44.4, 14]], wingRing = g.ring(wing), landing = 67.02;
  const door: Hole = { side: 's', at: 14, along: [47.4, 49.6], y: [landing, landing + 2.5], cols: 2, rows: 1, frame, door: true };
  const base2: Hole[] = [door,
    { side: 's', at: 14, along: [51.4, 56.8], y: [68.1, 69.5], cols: 6, rows: 1, frame },
    { side: 'e', at: 59.4, along: [10.6, 11.7], y: [landing + 0.3, landing + 2.5], frame, fill: slat, door: true }, { side: 'e', at: 59.4, along: [-9.8, -8.2], y: [landing + 0.05, landing + 2.7], frame, door: true },
    { side: 'n', at: -11, along: [45.2, 58.8], y: [DECK + 0.02, DECK + 2.85], cols: 7, rows: 1, frame, door: true }, { side: 'w', at: 44.4, along: [-10.4, -3.4], y: [DECK + 0.02, DECK + 2.85], cols: 4, rows: 1, frame, door: true }];
  g.walls(wingRing, [61.6, THREE - 0.2], smooth, base2, { depth: 0.35, glass });
  for (const s of [46.4, 53.4]) f.lamp('s', 14, s === 46.4 ? 50.2 : 57.6, landing + 2);
  // Cedar box over the inland half, glazed towards the terrace.
  const box = g.rect([46.4, 59.4], [2.4, 14]);
  const cedarHoles: Hole[] = [{ side: 'n', at: 2.4, along: [47, 58.9], y: [THREE + 0.02, THREE + 2.75], cols: 7, rows: 1, frame, door: true },
    { side: 'e', at: 59.4, along: [3, 5.4], y: [THREE + 0.02, THREE + 2.75], cols: 2, rows: 1, frame }, { side: 'e', at: 59.4, along: [8.6, 9.7], y: [THREE + 0.4, THREE + 2.6], frame },
    { side: 's', at: 14, along: [48, 49.2], y: [THREE + 0.6, THREE + 2.6], frame }];
  g.walls(box, [THREE - 0.2, 75], cedar, cedarHoles, { depth: 0.22, glass });
  site.flatRoof(box, 75.05, white, cedar, 0.3, f.metal); f.handler([49, 53], [6.4, 9], 75.05, 1.2, 2); f.skylight([55, 57], [8, 11], 75.05); f.vents(75.05, [[48, 12, 1.1, 0.25], [57.6, 5, 0.7, 0.2]]);

  // Roof terrace: stone paving, planters, glass rail and a slatted roof on steel posts.
  const terrace = g.ring([[44.4, -11], [59.4, -11], [59.4, 2.4], [46.4, 2.4], [46.4, 8], [44.4, 8]]);
  site.prism(stone, terrace, THREE - 0.25, THREE); site.deck(terrace, THREE - 0.3, THREE);
  for (const [side, at, along] of [['n', -11, [44.4, 59.4]], ['w', 44.4, [-11, 1.2]], ['e', 59.4, [-11, -3.4]]] as [Side, number, Span][]) g.onWall(smooth, side, at, along, [THREE - 0.35, THREE + 0.55], [-0.3, 0]);
  g.rail([[44.55, THREE + 0.5, 1.2], [44.55, THREE + 0.5, -10.85], [59.25, THREE + 0.5, -10.85], [59.25, THREE + 0.5, -3.4]], f.metal, { ...clear, height: 0.65 });
  g.rail([[59.25, THREE, -1.4], [59.25, THREE, 2.4]], f.metal, clear);
  const planter = (s: Span, t: Span, y: number, wall = smooth, high = 0.55) => {
    g.box(wall, s, t, [y - 0.05, y + high], true); g.box(bed, [s[0] + 0.12, s[1] - 0.12], [t[0] + 0.12, t[1] - 0.12], [y + high, y + high + 0.03]);
    const long = s[1] - s[0] > t[1] - t[0], length = long ? s[1] - s[0] : t[1] - t[0];
    for (let o = 0.5, i = 0; o < length - 0.3; o += 0.75, i++) {
      const c = 0.5 + (i % 2 ? 0.16 : -0.16), a = long ? s[0] + o : s[0] + (s[1] - s[0]) * c, b = long ? t[0] + (t[1] - t[0]) * c : t[0] + o;
      for (let k = 0; k < 5; k++) { const an = k * 1.257 + i, r = 0.36; site.beam(leaf, g.p(a, y + high, b), g.p(a + Math.cos(an) * r, y + high + 0.4, b + Math.sin(an) * r), 0.1, 0.05); }
      if (i % 3 === 0) { site.beam(leaf, g.p(a, y + high, b), g.p(a, y + high + 0.75, b), 0.03); g.column(bloom, a, b, [y + high + 0.7, y + high + 0.95], 0.17); }
    }
  };
  planter([45, 58.6], [-10.55, -9.55], THREE); planter([45, 46.2], [-8.6, -2.6], THREE); planter([53, 57], [-5.4, -4.2], THREE);
  // Slats over a frame: `top` gives the height of the curved roof.
  const slats = (s: Span, t: Span, top: (t: number) => number, pitch = 0.22) => {
    for (let a = s[0]; a <= s[1]; a += pitch) for (let j = 0; j < 4; j++) {
      const t0 = t[0] + (t[1] - t[0]) * j / 4, t1 = t[0] + (t[1] - t[0]) * (j + 1) / 4;
      site.beam(slat, g.p(a, top(t0), t0), g.p(a, top(t1), t1), 0.09, 0.045);
    }
    for (let j = 0; j <= 4; j++) { const c = t[0] + (t[1] - t[0]) * j / 4; site.beam(post, g.p(s[0], top(c) + 0.12, c), g.p(s[1], top(c) + 0.12, c), 0.1, 0.16); }
  };
  const rise = (t: number) => 73.72 + 0.055 * (2.4 - t) - 0.014 * (2.4 - t) * (t + 7) + (t < -4 ? 0.02 * (t + 4) ** 2 : 0);
  slats([46.4, 59.4], [-7, 2.4], rise);
  for (const s of [47.4, 52.9, 58.4]) for (const t of [-5, -0.6]) g.column(post, s, t, [THREE, rise(t)], 0.16, true);
  for (const [s, t] of [[49.6, -7.9], [55.6, -7.8], [50.4, -2.6], [55.4, -2.2]]) f.umbrella(s, t, slat, THREE - 0.001);

  // Stair with glass sides from the terrace to the walk on the north-east.
  const toe = g.ground(66.4, -2.4);
  g.openStairs(smooth, smooth, [66.4, toe, -2.4], [59.4, THREE, -2.4], 1.7, f.metal);
  site.path(site.pattern('paving', 0xcabfa9), [g.at(66.2, -2.4), g.at(67.6, -2.4), g.at(67.8, 3), g.at(66.4, 9), g.at(62.6, 13.4), g.at(57, 16.4), g.at(49, 16.6)], 1.8, 0.1);

  // --- Meeting-room terrace towards the bluff, level with the deck -------------------------------------------------------------------------------
  const court = g.ring([[42.2, -18.5], [44.2, -30.6], [60.4, -30.6], [60.4, -11], [42.2, -11]]);
  g.walls(court, [58.8, DECK - 0.02], smooth, [], { core: false }); site.prism(stone, court, DECK - 0.35, DECK); site.deck(court, DECK - 0.35, DECK);
  const roofY = (t: number) => 70.02 - 0.02 * (-11 - t);
  slats([43, 60.6], [-18.4, -11], roofY); for (const s of [44, 49.4, 54.8, 60]) g.column(post, s, -16.8, [DECK, roofY(-16.8)], 0.18, true);
  g.box(slat, [43, 60.6], [-18.5, -18.38], [69.8, 70.1]);
  g.rail([[42.4, DECK, -17.5], [44.3, DECK, -30.4], [57, DECK, -30.4]], post, { rails: 6, spacing: 1.7 });
  planter([45.6, 56.4], [-29.8, -28.6], DECK, smooth, 0.5); planter([58.8, 60], [-28, -20], DECK, smooth, 0.5);
  g.rail([[60.3, DECK, -30.4], [60.3, DECK, -13.2]], post, { rails: 6, spacing: 1.7 });

  // --- Deck over the parking court ------------------------------------------------------------------------------------------------------------
  const outer = (s: number) => -13 - 4.6 * (s - 8.4) / 33.8;
  const deck = g.ring([[8.4, outer(8.4)], [42.2, outer(42.2)], [42.2, -5.2], [8.4, -5.2]]), link = g.rect([41, 44.4], [-11, -1.9]);
  site.prism(smooth, deck, DECK - 0.75, DECK - 0.04); site.prism(stone, deck, DECK - 0.04, DECK); site.deck(deck, DECK - 0.4, DECK);
  site.prism(smooth, link, DECK - 0.4, DECK - 0.03); site.prism(stone, link, DECK - 0.03, DECK + 0.004); site.deck(link, DECK - 0.4, DECK);
  for (let i = 0; i < 6; i++) { const s = 9.6 + i * 6.2; for (const t of [outer(s) + 1, -6.2]) g.column(smooth, s, t, [g.ground(s, t) - 0.6, DECK - 0.7], 0.5, true); }
  site.beam(smooth, g.p(8.4, DECK + 0.02, outer(8.4)), g.p(42.2, DECK + 0.02, outer(42.2)), 0.3, 0.55);
  g.rail([[8.55, DECK, -5.3], [8.55, DECK, outer(8.4) + 0.2], ...[16, 24, 32, 42.2].map((s): Vec3 => [s, DECK + 0.25, outer(s) + 0.12])], post, { rails: 6, spacing: 1.8 });
  g.rail([[8.55, DECK, -5.3], [40.9, DECK, -5.3], [40.9, DECK, -2]], post, { rails: 6, spacing: 1.8 });
  // Leaf-shaped shades held by C-frames, each over a long bench beside planted beds.
  const shadeLeaf = (c: number, half: number, frames: number) => {
    const t = -10.2, y = DECK + 2.75, wide = 1.75;
    const at = (a: number, b: number): Vec3 => g.p(c + a, y + 0.12 * b + 0.32 * (1 - (a / half) ** 2), t + b);
    const breadth = (a: number) => wide * Math.sqrt(Math.max(0, 1 - (a / half) ** 2));
    for (let a = -half + 0.12; a < half; a += 0.2) { const b = breadth(a); if (b > 0.15) site.beam(slat, at(a, -b), at(a, b), 0.1, 0.05); }
    const rim = Array.from({ length: 24 }, (_, i) => { const an = i * Math.PI / 12, a = Math.cos(an) * half; return at(a, Math.sin(an) * wide); });
    rim.forEach((p, i) => site.beam(slat, p, rim[(i + 1) % 24], 0.1, 0.12)); site.beam(slat, at(-half, 0), at(half, 0), 0.1, 0.12);
    for (let i = 0; i < frames; i++) {
      const a = -half * 0.8 + half * 1.6 * i / (frames - 1), high = y + 0.95;
      g.box(post, [c + a - 0.09, c + a + 0.09], [t + 2.15, t + 2.4], [DECK, high], true); g.box(post, [c + a - 0.09, c + a + 0.09], [t - 0.2, t + 2.4], [high - 0.24, high]);
      g.box(post, [c + a - 0.05, c + a + 0.05], [t - 0.1, t + 0.1], [y + 0.2, high]);
    }
    f.bench([c - half * 0.6, c + half * 0.6], [t + 0.2, t + 0.75], DECK, slat);
  };
  shadeLeaf(17.6, 4.4, 5); shadeLeaf(33.6, 5.6, 6);
  planter([12.4, 23], [-7.6, -5.9], DECK, rust, 0.5); planter([27.4, 39.2], [-7.6, -5.9], DECK, rust, 0.5);

  // Main entrance: landing, thin canopy and the building's name.
  const out = g.ground(48.5, 16.2);
  g.box(f.concrete, [46.6, 50.4], [14, 16], [out - 0.7, landing], true, true); if (landing - out > 0.22) g.stairs(f.concrete, [48.5, out, 17], [48.5, landing, 16], 3.8);
  g.onWall(slat, 's', 14, [46.6, 50.4], [landing + 2.75, landing + 2.9], [0, 1.9]); g.onWall(post, 's', 14, [46.6, 50.4], [landing + 2.9, landing + 3], [0, 1.95]);
  g.text('Marine Conservation Facility', 's', 14, 54.2, 70.15, 0.4, '#4a4944', undefined, 0.03);
  f.door('s', 14, door.along, landing);
  if (g.ground(56, 17.6) < 67.6) f.bikes(53, 17.8, 5, 's');
  return site.finish();
};
