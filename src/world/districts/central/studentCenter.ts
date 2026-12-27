import type { FacadeBuilder, FacadeEdge, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { coolGlass } from '../pepperCanyon/shared';
import { groundAsl, Site, type Opening, type Vec3 } from '../sio/kit';
import { lined } from './kit';
import { along, bench, clumps, doors, holds, leaf, mural, paintedBoard, picnic, planter, point, repeat, shell, unit, UP, wallAt, type Mat } from './shell';

/** Court level and the upper floor. */
const F = UP + 10.95, U = F + 4;

function tones(s: Site) {
  const { m } = s;
  return {
    m, siding: lined(m, 0x746a5e, { angle: Math.PI / 4 }), trim: m.plain(0x453e37, 0.75), red: m.plain(0x8f3b31, 0.75), redBoards: lined(m, 0xb4493a, { angle: Math.PI / 4 }),
    frame: m.plain(0x2f2b28, 0.55, 0.3), glass: coolGlass(m, 0x34454e, 0x8c8470), roof: s.tone(0xdedbd0), coping: m.plain(0x514a42, 0.6, 0.2),
    galv: m.plain(0xaab0b0, 0.45, 0.45), white: m.plain(0xe9e7df, 0.6), paving: s.pattern('paving', 0xb7a88e), concrete: s.tone(0xb2ada2), dark: m.plain(0x22211f, 0.85),
    wood: m.plain(0x9b5a37, 0.8), louvre: m.plain(0x5c5349, 0.7), leaves: [m.plain(0x4c6b35, 1), m.plain(0x5f7f3c, 1), m.plain(0x3c5830, 1)] as const, soil: m.plain(0x4f4032, 1),
  };
}
type Tones = ReturnType<typeof tones>;

/** Perforated sign panel: warm and teal fields split by pale sweeping strokes, in a steel frame. */
function panel(s: Site, t: Tones, e: FacadeEdge, u: number, y: number, w: number, h: number, out: number) {
  [0xb0673a, 0x8a3a33, 0x9a7a3c, 0x456f6c].forEach((color, i) => {
    const x = i % 2 ? 0 : -w / 2, z = i < 2 ? 0 : -h / 2;
    s.onEdge(t.m.plain(color, 0.6), e, u + x, u + x + w / 2, y + z, y + z + h / 2, out, 0.04);
  });
  for (const k of [-1, 1]) {
    s.onEdge(t.galv, e, u - w / 2 - 0.05, u + w / 2 + 0.05, y + k * h / 2 - 0.05, y + k * h / 2 + 0.05, out - 0.02, 0.1);
    s.onEdge(t.galv, e, u + k * w / 2 - 0.05, u + k * w / 2 + 0.05, y - h / 2, y + h / 2, out - 0.02, 0.1);
  }
  for (const line of [[[-0.06, -0.5], [-0.1, 0], [0.02, 0.35], [0.4, 0.48]], [[-0.46, -0.12], [-0.2, 0.3], [0.02, 0.35]], [[-0.1, 0], [0.18, -0.12], [0.34, -0.45]], [[-0.08, 0.05], [0.25, 0], [0.48, -0.16]]]) {
    for (let i = 1; i < line.length; i++) s.beam(t.white, point(e, u + line[i - 1][0] * w, y + line[i - 1][1] * h, out + 0.06), point(e, u + line[i][0] * w, y + line[i][1] * h, out + 0.06), 0.02, Math.min(0.22, h * 0.05));
  }
}
const sign = (s: Site, e: FacadeEdge, u: number, y: number, out: number, text: string, height: number, color = '#f0ece2', font?: string) => {
  const [x, , z] = point(e, u, y, out);
  s.text(text, x, y, z, e.yaw, height, color, font);
};

interface Shop { at: PlanPoint; width: number; name?: string; colour: number }
/** Co-op fronts along the boardwalk court. The food co-op and bookshop fronts follow the photographed one: red posts, louvred base, name over the glass. */
const SHOPS: Shop[] = [
  { at: [-219.7, 436.6], width: 7.4, name: 'Food Co-op', colour: 0x8f3b31 },
  { at: [-219.7, 450.6], width: 7, name: 'Groundwork Books', colour: 0x2f6a70 },
  { at: [-223.9, 441], width: 6.4, colour: 0xb0702f },
  { at: [-223.9, 455], width: 6.4, name: 'KSDT Radio', colour: 0x8f3b31 },
  { at: [-207.9, 426.4], width: 4.4, colour: 0x5d7a3c },
];

/** Original Student Center: boarded two-storey blocks around a court, painted end walls, and the slatted south building. */
export const studentCenter: FacadeBuilder = (context) => {
  const s = Site.facade(context), t = tones(s), { m } = s;
  const shopAt = (e: FacadeEdge) => SHOPS.filter(({ at }) => holds(e, ...at)).map((shop) => ({ shop, u: along(e, ...shop.at) }));
  // Painted walls keep their lower half free of windows.
  const PAINTED: PlanPoint[] = [[-210, 432], [-230, 432.1], [-214.5, 419]];

  const block = (points: PlanPoint[], top: number, floor: number, storeys = 2) => {
    const ring = shell(s, points, { wall: t.siding, roof: t.roof, coping: t.coping, top, glass: t.glass, depth: 0.22 }, (e) => {
      if (e.length < 3) return [];
      const shops = shopAt(e), holes: Opening[] = shops.map(({ shop, u }) => ({ u0: u - shop.width / 2, u1: u + shop.width / 2, y0: F + 0.55, y1: F + 2.8, cols: 4, rows: 1, frame: t.frame, door: true }));
      const pair = { cols: 2, frame: t.frame }, painted = PAINTED.some((p) => holds(e, ...p));
      if (!painted) holes.push(...repeat(0.7, e.length - 0.7, 4.2, 2.7, [floor + 0.8, floor + 2.6], pair).filter((o) => shops.every(({ shop, u }) => o.u1 < u - shop.width / 2 - 0.3 || o.u0 > u + shop.width / 2 + 0.3)));
      if (storeys > 1) holes.push(...repeat(0.7, e.length - 0.7, 4.2, 2.7, [floor + 4.5, floor + 6.3], pair));
      return holes;
    });
    // A dark belt marks the upper floor and boards close each corner.
    if (storeys > 1) s.band(t.trim, ring, floor + 3.72, floor + 3.95, 0, 0.05);
    s.band(t.trim, ring, top - 0.4, top, 0, 0.06);
    for (const e of edgesOf(ring)) if (e.length > 3) for (const u of [0.07, e.length - 0.07]) s.onEdge(t.trim, e, u - 0.07, u + 0.07, floor - 1, top - 0.4, 0, 0.05);
    for (const e of edgesOf(ring)) for (const { shop, u } of shopAt(e)) shopfront(e, u, shop);
    return ring;
  };
  const shopfront = (e: FacadeEdge, u: number, { width, name, colour }: Shop) => {
    const paint = m.plain(colour, 0.75), half = width / 2;
    s.onEdge(paint, e, u - half - 0.25, u + half + 0.25, F + 2.8, F + 3.6, 0, 0.12);
    s.onEdge(t.trim, e, u - half - 0.3, u + half + 0.3, F + 3.6, F + 3.7, 0, 0.55);
    for (let i = 0; i <= 4; i++) s.onEdge(i % 2 ? t.trim : paint, e, u - half + width * i / 4 - 0.1, u - half + width * i / 4 + 0.1, F - 0.1, F + 2.8, 0, 0.09);
    for (const i of [0, 1, 3]) for (let k = 0; k < 4; k++) s.onEdge(t.louvre, e, u - half + width * i / 4 + 0.12, u - half + width * (i + 1) / 4 - 0.12, F + 0.04 + k * 0.13, F + 0.13 + k * 0.13, 0, 0.05 + (k % 2) * 0.02);
    doors(s, t.frame, t.glass, e, u + width / 8, F + 0.02, width / 4 - 0.3, 2.3, 0);
    if (name) sign(s, e, u, F + 3.2, 0.14, name, 0.5, '#f4e9cf', '700 100px Futura, "Trebuchet MS", sans-serif');
  };

  block([[-281.2, 412.4], [-266.6, 412.4], [-266.6, 420.8], [-281.1, 420.9]], UP + 16.8, UP + 12.75, 1);
  const west = block([[-266.6, 412.6], [-237.6, 412.2], [-234.6, 411.5], [-234.8, 422.6], [-239, 423.8], [-266.6, 424]], UP + 19.6, UP + 11.85);
  const north = block([[-214.5, 414.8], [-203.7, 414.7], [-197.3, 419.8], [-182.5, 419.5], [-182.3, 431.7], [-193.4, 431.8], [-196, 429.3], [-204.5, 429.4], [-211.2, 423.4], [-214.5, 423.4]], UP + 18.9, F);
  const long = block([[-236.6, 432.2], [-224.2, 432.1], [-223.8, 472.5], [-235.2, 472.5], [-236.5, 465]], UP + 18.7, F);
  const middle = block([[-219.7, 432], [-201, 431.8], [-201, 435], [-206.1, 440.8], [-206.1, 459.6], [-219.3, 456]], UP + 18.7, F);
  for (const [x, z, w] of [[-230, 440, 1.6], [-230, 449, 1.3], [-229.6, 462, 1.5], [-213, 438, 1.6], [-212, 450, 2], [-200, 424, 1.6], [-190, 425, 1.4]]) unit(s, t.white, t.galv, x, z, UP + 18.2, w, w * 0.9, 0.9);
  for (const [x, z, w, d] of [[-262, 414.6, 7, 1.6], [-245, 415.4, 4.6, 1.5], [-257.5, 419.2, 1.8, 1.4], [-249.8, 419, 1.7, 1.3]]) unit(s, t.white, t.galv, x, z, UP + 19.1, w, d, 1);

  // Painted walls close the yard on three sides; the paintings are our own.
  mural(s, wallAt(middle, -210, 432), 1.2, 17.4, F + 0.35, F + 3.6, 1);
  mural(s, wallAt(long, -230, 432.1), 0.8, 11.6, F + 0.35, F + 3.6, 0);
  mural(s, wallAt(north, -214.5, 419), 0.5, 8.1, F + 0.35, F + 3.6, 4);
  mural(s, wallAt(west, -237, 423), 0.3, 4.1, F + 0.9, F + 3.4, 3);

  const court = wallAt(middle, -206.1, 446), entry = along(court, -206.1, 446);
  s.onEdge(t.trim, court, entry - 1.6, entry + 1.6, F - 0.5, F + 3, 0, 0.14);
  doors(s, t.frame, t.glass, court, entry, groundAsl(-205.4, 446) + 0.03, 2, 2.3, 0.14);
  s.onEdge(t.red, court, entry - 2, entry + 2, F + 2.9, F + 3.1, 0, 1.5);

  // Red entrance tower with the lit sign, at the east end of the north block.
  const tower = orientRing([[-187.4, 419.2], [-182, 419.2], [-182, 424.8], [-187.4, 424.8]]);
  s.walls(tower, UP + 20.8, t.redBoards, () => [], { core: false });
  s.prism(t.trim, tower, UP + 20.8, UP + 20.95);
  for (const e of edgesOf(tower)) for (const u of [0.08, e.length - 0.08]) s.onEdge(t.trim, e, u - 0.1, u + 0.1, UP + 11, UP + 20.8, 0, 0.06);
  for (const at of [[-182, 422], [-184.7, 419.2]] as PlanPoint[]) {
    const e = wallAt(tower, at[0], at[1]), u = e.length / 2;
    panel(s, t, e, u, UP + 17.7, 3.9, 3.7, 0.1);
    sign(s, e, u - 0.1, UP + 18.15, 0.24, 'Student', 0.95, '#f4f1e8', 'italic 700 100px Georgia, serif');
    sign(s, e, u + 0.2, UP + 17.2, 0.24, 'Center', 0.95, '#f4f1e8', 'italic 700 100px Georgia, serif');
    s.onEdge(t.red, e, u - 1.9, u + 1.9, UP + 15, UP + 15.06, 0.1, 0.05);
    for (const k of [-1.7, 0, 1.7]) s.onEdge(t.dark, e, u + k - 0.08, u + k + 0.08, UP + 15.02, UP + 15.26, 0.08, 0.3);
  }

  slatted(s, t);

  // Boardwalk court: beams between the blocks, a bed, benches and tables. The west terrace sits above the lawn.
  s.drape(t.paving, [[-224, 424], [-214.4, 424], [-211.2, 423.6], [-204.5, 429.6], [-196.4, 429.6], [-196.4, 432], [-219.5, 432], [-219.5, 460.6], [-214.4, 461.4], [-214.4, 473], [-223.6, 473], [-223.8, 432], [-236, 432], [-236, 424.2]].map(([x, z]) => [x, z] as PlanPoint), 0.05);
  for (const z of [433, 438.6, 446, 454]) s.beam(t.trim, [-223.9, U + 2.9, z], [-219.6, U + 2.9, z], 0.16, 0.3);
  planter(s, t.concrete, t.soil, t.leaves, -221.7, 445, 1.1, 3.4, 0, 0.45, F);
  for (const z of [430.4, 425.6]) bench(s, t.wood, t.concrete, -222.4, z, 0, 2.2);
  planter(s, t.concrete, t.soil, t.leaves, -229.5, 428, 5, 2.2);
  for (const [x, z] of [[-216.8, 427.4], [-213.4, 429.2]] as const) picnic(s, { top: t.red, leg: t.dark }, x, z);

  const patio: PlanPoint[] = orientRing([[-256.4, 424], [-239, 423.9], [-238.9, 439], [-256.4, 438.8]]), level = UP + 13.6, foot = UP + 10.2;
  s.walls(patio, level - 0.12, t.siding, () => [], { core: false, solid: false });
  s.prism(t.paving, patio, level - 0.14, level);
  s.collide(-247.65, 431.4, foot, level, 17.5, 15, 0, true, 'sio_deck');
  s.rail([[-256.2, level, 429.6], [-256.2, level, 424.6]], t.galv);
  s.rail([[-256.2, level, 433], [-256.2, level, 438.6], [-239.1, level, 438.6], [-239.1, level, 424.6]], t.galv);
  // Stair from the lawn up to the terrace, and doors behind it.
  const low = groundAsl(-261, 431.3);
  s.stairs(t.concrete, [-256.4 - (level - low) * 2, low, 431.3], [-256.4, level, 431.3], 3);
  for (const z of [429.9, 432.7]) s.rail([[-256.4 - (level - low) * 2, low, z], [-256.4, level, z]], t.galv, { rails: 1 });
  const store = wallAt(west, -248, 424);
  for (const x of [-252.4, -246.4]) { s.onEdge(t.trim, store, along(store, x, 424) - 1.5, along(store, x, 424) + 1.5, level, level + 2.75, 0, 0.05); doors(s, t.frame, t.glass, store, along(store, x, 424), level, 2.3, 2.4, 0.05); }
  const cloth = m.plain(0xc0392f, 0.85);
  for (const [x, z] of [[-250.4, 427.4], [-242.6, 426.8], [-251.4, 435.6], [-246.6, 435.8], [-242.2, 435.4]] as const) picnic(s, { top: t.white, leg: t.dark }, x, z, { cloth, y: level });

  // Boards for student painting in the grove east of the court.
  for (const [x, z, yaw, slot] of [[-198.4, 443.4, 1.2, 5], [-195, 449.6, 1.45, 0], [-197.6, 456.2, 1.75, 3]] as const) paintedBoard(s, t.white, x, z, yaw, slot);
  return s.finish();
};

/** South building of 2008: concrete-block ground floor, timber slats above, open slat screens on the grove side. */
function slatted(s: Site, t: Tones) {
  const { m } = s, [x0, x1, z0, z1] = [-214.1, -199.8, 461.2, 478.2];
  const ring = orientRing([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]), masonry = s.pattern('block', 0xb7a586), boards = s.pattern('boardsH', 0x9a5636, 0.8), silver = m.plain(0xc9cdcd, 0.45, 0.45);
  const side = (e: FacadeEdge) => e.normal[0] < -0.9 ? 'w' : e.normal[0] > 0.9 ? 'e' : e.normal[1] < -0.9 ? 'n' : 's';
  const split = F + 3.55, top = UP + 19.2;
  s.walls(ring, split, masonry, (e) => {
    const front = { rows: 3, cols: 4, frame: silver, door: true };
    if (side(e) === 'w') return [[1.6, 4.6], [9.2, 11], [13.4, 15.2]].map(([u0, u1], i) => ({ u0, u1, y0: F + 0.04, y1: F + 3, ...front, cols: i ? 2 : 4 }));
    if (side(e) === 'n') return [];
    return repeat(0.8, e.length - 0.8, 4.6, 1.8, [F + 0.5, F + 3], { cols: 2, rows: 2, frame: silver });
  }, { glass: t.glass, depth: 0.22 });
  s.walls(ring, top - 0.5, boards, (e) => side(e) === 'w' || side(e) === 'n' ? repeat(0.6, e.length - 0.6, 2.9, 1, [split + 0.9, split + 3.3], { rows: 3, frame: silver })
    : repeat(0.5, e.length - 0.5, 4.3, 3.6, [split + 0.3, split + 3.4], { cols: 3, frame: silver }), { glass: t.glass, depth: 0.2, y0: split, solid: false });
  s.collideRing(ring, split, top);
  s.prism(t.galv, orientRing([[x0 - 0.3, z0 - 0.3], [x1 + 1.1, z0 - 0.3], [x1 + 1.1, z1 + 1.1], [x0 - 0.3, z1 + 1.1]]), top - 0.5, top - 0.15);
  s.prism(s.tone(0xc6c6bf), orientRing([[x0 - 0.2, z0 - 0.2], [x1 + 1, z0 - 0.2], [x1 + 1, z1 + 1], [x0 - 0.2, z1 + 1]]), top - 0.15, top - 0.1);
  for (const e of edgesOf(ring)) {
    if (side(e) === 'w') {
      sign(s, e, 3.1, F + 3.28, 0.02, 'General Store Co-op', 0.42, '#5b2f63', '700 100px Futura, "Trebuchet MS", sans-serif');
      leaf(s, m.plain(0xb89a3c, 0.6), silver, e, 7, F + 0.02);
      s.onEdge(t.galv, e, 0, e.length, split + 3.55, split + 3.63, 0, 0.12);
      continue;
    }
    if (side(e) === 'n') {
      // Pierced block screen.
      for (let r = 0; r < 7; r++) for (let c = 0; c < 9; c++) if ((r + c) % 2) s.onEdge(t.dark, e, 1 + c * 1.35, 1.42 + c * 1.35, F + 0.7 + r * 0.32, F + 0.9 + r * 0.32, 0, 0.012);
      s.onEdge(t.galv, e, 0, e.length, split + 3.55, split + 3.63, 0, 0.12);
      continue;
    }
    const n = 4, pitch = e.length / n;
    for (let i = 0; i <= n; i++) { const u = Math.min(e.length - 0.08, Math.max(0.08, i * pitch)); s.onEdge(t.galv, e, u - 0.07, u + 0.07, F - 0.8, top - 0.5, 0.78, 0.14); }
    s.onEdge(t.galv, e, 0, e.length, split - 0.05, split + 0.12, 0, 0.85);
    for (let i = 0; i < n; i++) {
      // One bay stays open as a balcony at the corner over the name wall.
      const open = side(e) === 'e' ? i === 0 : i === n - 1, u0 = i * pitch, u1 = u0 + pitch;
      for (let y = F - 0.1; y < F + 1.25; y += 0.17) s.onEdge(t.wood, e, u0, u1, y, y + 0.1, 0.92, 0.04);
      for (let y = split - 0.5; y < (open ? split + 1.1 : top - 0.55); y += 0.17) s.onEdge(t.wood, e, u0, u1, y, y + 0.1, 0.92, 0.04);
      if (open) for (let y = split + 3; y < top - 0.55; y += 0.17) s.onEdge(t.wood, e, u0, u1, y, y + 0.1, 0.92, 0.04);
    }
    s.collide(...plan(point(e, e.length / 2, 0, 0.9)), F - 0.6, F + 1.25, e.length, 0.16, e.yaw);
  }
  // Board-formed name wall over a gravel bed.
  const wall = edgesOf(orientRing([[-196.9, 464], [-196.6, 464], [-196.6, 477.4], [-196.9, 477.4]])).find((e) => e.normal[0] > 0.9)!;
  s.onEdge(s.pattern('boardForm', 0xaaa69c), wall, 0, wall.length, UP + 9, F + 1.75, -0.3, 0.3);
  sign(s, wall, wall.length * 0.62, F + 1.05, 0.03, 'Student Center', 0.8, '#5a4a42', '600 100px Georgia, serif');
  s.collide(-196.75, 470.7, F - 1.5, F + 1.75, 0.3, 13.4);
  s.drape(s.ground('hard', 0xc4b7a0), [[-196.4, 464], [-194.2, 465], [-194.2, 477], [-196.4, 477.6]], 0.05);
  clumps(s, t.leaves, 1.4, 11, (u, v) => { const [x, z] = [-195.3 + u, 470.8 + v]; return [x, groundAsl(x, z), z]; }, 0.42);
  // Terrace between the two buildings.
  for (const z of [464.6, 469.4]) picnic(s, { top: t.wood, leg: t.dark }, -219, z, { cloth: t.white });
  s.box(t.concrete, -216.3, 471.6, F - 0.4, F + 0.45, 0.45, 3.2, 0, true, true);
}
const plan = ([x, , z]: Vec3): [number, number] => [x, z];

/** The Pub: a low boarded hall behind a copper-roofed glass bay, with a tall wedge beside the entry. */
export const pub: FacadeBuilder = (context) => {
  const s = Site.facade(context), t = tones(s), { m } = s;
  const copper = m.plain(0xc98262, 0.5, 0.3), y = UP + 10.6, top = y + 4, grass = [m.plain(0xb08d4c, 1), m.plain(0x9a7a40, 1)] as const;
  const ring: PlanPoint[] = [[-186.6, 469.5], [-186.5, 464.8], [-184.5, 462.4], [-184.5, 453.9], [-187.7, 451], [-187.6, 445.5], [-171.4, 445.6], [-164.5, 439], [-161.7, 439], [-161.4, 445], [-155.3, 451], [-155.3, 461.1], [-169.7, 461.2], [-169.7, 472.5], [-174.5, 472.6], [-176.8, 469.7]];
  const body = shell(s, ring, { wall: t.siding, roof: t.roof, coping: t.coping, top, well: 0.35, glass: t.glass, depth: 0.2 }, (e) => {
    if (e.length < 3 || holds(e, -180, 445.5) || holds(e, -168, 442.4)) return [];
    if (holds(e, -162, 461.2)) return [{ u0: 2, u1: 5, y0: y + 0.05, y1: y + 2.7, cols: 4, rows: 2, frame: t.frame, door: true }, { u0: 7, u1: 12.4, y0: y + 0.8, y1: y + 2.7, cols: 5, frame: t.frame }];
    return repeat(0.8, e.length - 0.8, 5.2, 2.2, [y + 1, y + 2.5], { cols: 2, frame: t.frame });
  });
  s.band(t.trim, body, top - 0.35, top, 0, 0.05);

  // Wedge: its roof climbs away from the entry.
  const wedge = orientRing([[-171.4, 445.6], [-164.5, 439], [-161.7, 439], [-161.4, 451], [-168.6, 451.6]]), high = (x: number) => top + 0.3 + (x + 171.4) * 0.22;
  s.faces(t.siding, wedge.map(([x, z], i) => { const [q, r] = wedge[(i + 1) % wedge.length]; return [[x, top - 0.5, z], [q, top - 0.5, r], [q, high(q), r], [x, high(x), z]] as Vec3[]; }));
  s.slab(t.roof, wedge.map(([x, z]) => [x, high(x) + 0.08, z] as Vec3), 0.16, t.trim);
  s.prism(t.siding, orientRing([[-171.45, 445.7], [-164.52, 438.96], [-161.68, 438.96], [-162, 440], [-164, 440], [-170.6, 446.4]]), top - 0.6, top + 0.02);

  // North front: door in the corner by the wedge, a block with a raked cheek, then the glass bay under copper.
  const e = wallAt(body, -180, 445.5), at = (x: number) => along(e, x, 445.5), reach = 3.2;
  const span = (x0: number, x1: number): [number, number] => [Math.min(at(x0), at(x1)), Math.max(at(x0), at(x1))];
  const box = (mat: Mat, x0: number, x1: number, y0: number, y1: number, out: number, deep: number) => s.onEdge(mat, e, ...span(x0, x1), y0, y1, out, deep);
  const p = (x: number, n: number, h: number): Vec3 => point(e, at(x), h, n);
  const sill = groundAsl(-173, 443) + 0.02;
  doors(s, t.frame, t.glass, e, at(-173), sill, 2, 2.3, 0.02);
  box(t.trim, -174.4, -171.5, y + 2.55, y + 3.55, 0, reach - 0.9);
  box(t.white, -174.4, -171.5, y + 3.55, y + 3.8, 0, reach - 0.85);
  panel(s, t, e, at(-172.95), y + 3.05, 2.8, 0.86, reach - 0.88);
  sign(s, e, at(-172.95), y + 3.05, reach - 0.74, 'The Pub', 0.72, '#f7f4ec', 'italic 700 100px Georgia, serif');
  box(t.siding, -178, -174.4, UP + 9.6, top + 0.02, 0, reach);
  box(t.coping, -178.05, -174.35, top, top + 0.08, 0, reach + 0.05);
  s.collide(...plan(point(e, at(-176.2), 0, reach / 2)), UP + 9.6, top, 3.6, reach, e.yaw);
  // Raked cheek beside the bay.
  s.faces(t.siding, [[p(-178.02, 0, y - 1), p(-178.02, reach, y - 1), p(-178.02, reach, y + 2), p(-178.02, 0.2, top)]]);
  s.beam(t.trim, p(-178.05, reach + 0.1, y + 1.95), p(-178.05, 0.1, top + 0.05), 0.2, 0.16);
  s.slab(copper, [p(-178, reach + 0.25, y + 2.1), p(-187.5, reach + 0.25, y + 2.1), p(-187.5, 0, top - 0.05), p(-178, 0, top - 0.05)], 0.1);
  for (let x = -178.2, i = 0; x > -187.5; x -= 0.46, i++) s.beam(i % 7 === 1 || i % 7 === 2 ? t.white : copper, p(x, reach + 0.27, y + 2.17), p(x, 0.05, top + 0.01), i % 7 === 1 || i % 7 === 2 ? 0.3 : 0.05, 0.06);
  box(t.siding, -187.5, -178, UP + 9.6, y + 0.35, 0, reach);
  box(t.glass, -187.4, -178.1, y + 0.35, y + 2, reach - 0.14, 0.05);
  for (let i = 0; i <= 4; i++) box(t.trim, -187.5 + i * 2.37, -187.36 + i * 2.37, y + 0.3, y + 2.05, reach - 0.14, 0.14);
  for (const h of [y + 0.3, y + 1.95]) box(t.trim, -187.5, -178, h, h + 0.12, reach - 0.14, 0.16);
  s.faces(t.siding, [[p(-187.45, 0, y - 1), p(-187.45, reach, y - 1), p(-187.45, reach, y + 2), p(-187.45, 0, top - 0.1)]]);
  s.collide(...plan(point(e, at(-182.75), 0, reach / 2)), UP + 9.6, y + 2.6, 9.5, reach, e.yaw);
  clumps(s, grass, 9, 0.9, (u, v) => { const q = point(e, at(-182.6) + u, 0, reach + 0.75 + v); return [q[0], groundAsl(q[0], q[2]), q[2]]; }, 0.5);
  s.drape(t.paving, [[-174.5, 443], [-171.4, 445.4], [-168.4, 441.8], [-171.6, 436], [-178, 433.6], [-188.6, 433.4], [-188.8, 436.4], [-179, 437], [-176, 439.6]], 0.06);
  s.box(t.concrete, -178.2, 439.4, UP + 9.8, groundAsl(-178.2, 439.4) + 0.5, 3.6, 0.45, 0.35, true, true);

  // Beer garden in the south corner, behind a slatted fence with an open gate on the east.
  s.drape(t.paving, [[-169.6, 461.3], [-156, 461.3], [-156, 471], [-169.6, 471]], 0.05);
  const ground = groundAsl(-163, 466);
  for (const [a, b] of [[[-169.4, 471], [-156, 471]], [[-156, 471], [-156, 466.4]]] as const) {
    for (let h = 0.2; h < 1.2; h += 0.17) s.beam(t.wood, [a[0], ground + h, a[1]], [b[0], ground + h, b[1]], 0.03, 0.1);
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
    for (let i = 0; i <= n; i++) s.box(t.trim, a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, ground - 0.4, ground + 1.3, 0.1, 0.1);
    s.collide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ground - 0.3, ground + 1.2, Math.abs(b[0] - a[0]) + 0.12, Math.abs(b[1] - a[1]) + 0.12);
  }
  const cloth = m.plain(0x2f6a70, 0.85);
  for (const [x, z] of [[-166.6, 468], [-162.4, 467.6], [-158.4, 463.6]] as const) picnic(s, { top: t.wood, leg: t.dark }, x, z, { cloth });
  const awning = wallAt(body, -162, 461.2);
  s.onEdge(t.trim, awning, 1.6, 5.4, y + 2.75, y + 2.9, 0, 1.6);
  unit(s, t.white, t.galv, -176.5, 456, top - 0.35, 3, 2.2, 1.4);
  unit(s, t.white, t.galv, -180.5, 449.5, top - 0.35, 2, 1.8, 1.1);
  unit(s, t.white, t.galv, -172.6, 465.5, top - 0.35, 1.8, 2.4, 1.1);
  return s.finish();
};
