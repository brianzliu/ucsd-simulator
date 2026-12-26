import { edgesOf, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { clip, FLOOR, hash, inset, Parts, simplify, SKIN, type Rect } from './kit';
import { numeral, wallSign } from './letters';

/*
 * The four garden buildings of Seventh East (Carrier Johnson, 2011): smooth cream panels over grey siding, punched
 * windows with flared metal hoods at the ends, and open steel galleries on the courtyard side.
 */
interface Garden {
  digit: number;
  /** Open galleries, as lines along the wall in world metres, seen left to right from outside. */
  galleries: readonly (readonly [number, number, number, number])[];
  /** Ends whose floors are open stair landings; a point near the middle of each wall. */
  loggias?: readonly (readonly [number, number])[];
  /** West of this line the top floor is a roof terrace under an open frame. */
  terraceWestOf?: number;
  solar: readonly (readonly [number, number, number])[];
}

const GARDENS: Record<string, Garden> = {
  osm_village_east_building_2_180765928: { digit: 2, galleries: [[-384.2, -802.8, -341.6, -803]], solar: [[-374, -808, 18], [-352, -808, 16]] },
  osm_village_east_building_3_180765926: { digit: 3, galleries: [[-387.6, -780.7, -352, -781]], terraceWestOf: -396.2, solar: [[-390, -785.6, 18], [-368, -785.8, 16]] },
  osm_village_east_building_4_180765929: { digit: 4, galleries: [[-393, -761.3, -367, -759.2], [-368, -747.5, -394.8, -746]], loggias: [[-400.4, -768], [-398.1, -739]], solar: [[-392, -766.6, 14]] },
  osm_bldg_180765924: { digit: 5, galleries: [[-391, -714.6, -380.6, -714.6], [-378.8, -713.6, -380.7, -706.4]], loggias: [[-397.7, -719]], solar: [] },
};

function guard(b: Parts, e: FacadeEdge, u0: number, u1: number, y: number, out: number) {
  const { steel } = b.p, n = Math.max(1, Math.round((u1 - u0) / 1.6));
  b.box(steel, e, u0, u1, y + 1.02, y + 1.09, out - 0.035, 0.07);
  for (let i = 0; i < 5; i++) b.box(steel, e, u0, u1, y + 0.14 + i * 0.17, y + 0.158 + i * 0.17, out - 0.01, 0.02);
  for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; b.box(steel, e, u - 0.03, u + 0.03, y - 0.1, y + 1.05, out - 0.03, 0.06); }
}

/** Punched windows on every floor that stands clear of the ground, grey siding up to the first floor above it. */
function punched(b: Parts, e: FacadeEdge, y0: number, y1: number, seed: number, base = true, signTo = 0) {
  const { p } = b, holes: Rect[] = [], n = e.length < 2.1 ? 0 : Math.max(1, Math.round((e.length - 0.8) / 2.9));
  const door = b.door([e]), hasDoor = door.distance < 0.8, doorU = Math.min(e.length - 1.2, Math.max(1.2, door.u));
  const ground = Math.max(...[0, 0.5, 1].map((t) => b.ground(e, t * e.length))), lowest = Math.floor(b.c.lowestGround([e.a, e.b]) / FLOOR + 0.35);
  // The siding stops at the floor line at least a storey above the ground.
  const line = base ? Math.ceil((ground + 2.1) / FLOOR) * FLOOR : y0;
  for (let k = lowest; (k + 1) * FLOOR <= y1 + 0.1; k++) for (let i = 0; i < n; i++) {
    const bay = (e.length - 0.8) / n, end = e.length > 5 && (i === 0 || i === n - 1) || (n < 3 && e.length > 3.2);
    const w = Math.min(end || (i + k) % 3 === 0 ? 1.95 : 1.15, e.length - 0.8);
    const u = Math.min(e.length - w / 2 - 0.3, Math.max(w / 2 + 0.3, 0.4 + (i + 0.5) * bay + (end ? 0 : (hash(k, i + seed) - 0.5) * 0.7)));
    const r = { u0: u - w / 2, u1: u + w / 2, y0: k * FLOOR + 0.92, y1: k * FLOOR + 2.32 };
    if (r.y0 < b.ground(e, u) + 0.45 || r.y0 < y0) continue;
    if (hasDoor && r.y0 < b.ground(e, doorU) + 3.2 && Math.abs(u - doorU) < w / 2 + 1.35) continue;
    // THE ECOFLATS is painted on this stretch of the siding.
    if (r.u0 < signTo && r.y0 < FLOOR) continue;
    holes.push(r);
    b.window(e, r, w > 1.5 ? 2 : 1, -0.24, p.darkFrame);
    if (end && k * FLOOR >= line - 0.1) b.hood(e, r, 0.6);
  }
  if (line > y0) b.wall(p.baseSiding, e, y0, Math.min(line, y1), holes);
  if (line < y1) b.wall(p.cream, e, Math.max(line, y0), y1, holes);
  for (let y = line + FLOOR; y < y1 - 1; y += FLOOR) b.box(p.joint, e, 0.01, e.length - 0.01, y - 0.015, y + 0.015, 0, 0.01);
  if (hasDoor) b.entrance(e, doorU, b.ground(e, doorU), 0);
}

function openGallery(b: Parts, points: PlanPoint[], top: number) {
  const [e] = edgesOf(points), { p } = b;
  for (let k = 1; k * FLOOR < top + 0.1; k++) {
    const y = k * FLOOR;
    // Slabs start where people can walk beneath them.
    if (y < b.ground(e, 1, 0.8) + 2.6) continue;
    let u1 = e.length;
    while (u1 > 3 && y < b.ground(e, u1, 0.8) + 2.4) u1 -= 1;
    const roof = y > top - 0.1;
    b.box(roof ? p.steel : p.concrete, e, 0, u1, y - (roof ? 0.1 : 0.24), y, 0, 1.5);
    if (roof) continue;
    b.solid(e, 0, u1, y - 0.24, y, 0, 1.5, true);
    guard(b, e, 0.05, u1 - 0.05, y, 1.42);
  }
  const from = b.ground(e, 1, 0.8);
  for (let u = 0.2; u < e.length; u += 7.4) if (b.ground(e, u, 1.3) < from + 2) b.box(p.darkFrame, e, u - 0.09, u + 0.09, b.ground(e, u, 1.3) - 0.3, top, 1.22, 0.18);
}

/** Open landings: the floors run through to a guardrail at the wall line. */
function loggia(b: Parts, e: FacadeEdge, y0: number, y1: number) {
  const { p } = b, holes: Rect[] = [], low = b.ground(e, e.length / 2);
  for (let k = Math.ceil((low - 0.6) / FLOOR); (k + 1) * FLOOR <= y1 + 0.1; k++) {
    const y = k * FLOOR, floor = Math.max(y, low);
    holes.push({ u0: 0.45, u1: e.length - 0.45, y0: floor, y1: y + FLOOR - 0.34 });
    if (y > low + 1) { b.box(p.concrete, e, 0.45, e.length - 0.45, y - 0.26, y, -2.3, 2.28); guard(b, e, 0.45, e.length - 0.45, y, -0.1); }
    const mid = (floor + y + FLOOR) / 2;
    if ((k + 2) * FLOOR <= y1 + 0.1) {
      b.flight(e, 0.7, e.length - 1.7, floor, mid, -1.1, 0.95, p.steel);
      b.flight(e, e.length - 1.7, 0.7, mid, y + FLOOR, -2.2, 0.95, p.steel);
      b.box(p.steel, e, e.length - 1.7, e.length - 0.45, mid - 0.08, mid, -2.2, 2.05);
    }
  }
  b.wall(p.cream, e, y0, y1, holes);
}

function gardenBuilder(def: Garden): FacadeBuilder {
  return (c) => {
    const b = new Parts(c), { p } = b, ring = simplify(c.rings[0]), edges = edgesOf(ring), y0 = c.lowestGround(ring) - 0.7, y1 = c.spec.height;
    const open = new Set((def.loggias ?? []).map((point) => {
      const [[x, z]] = b.plan([point]);
      return edges.filter((e) => e.length > 3).map((e) => ({ e, d: Math.hypot((e.a[0] + e.b[0]) / 2 - x, (e.a[1] + e.b[1]) / 2 - z) })).sort((m, n) => m.d - n.d)[0].e.index;
    }));
    const core = inset(ring, edges.map((e) => open.has(e.index) ? 2.35 : SKIN));
    const cut = def.terraceWestOf === undefined ? undefined : def.terraceWestOf - c.origin.x;
    const split = cut === undefined ? y1 : y1 - FLOOR;
    c.batch.prism([p.roof, p.cream], core, y0, split - 0.35);
    edges.forEach((e) => open.has(e.index) ? loggia(b, e, y0, split) : punched(b, e, y0, split, e.index + def.digit * 13, true, cut !== undefined && e.normal[0] < -0.9 && e.length > 6 ? 5.2 : 0));
    if (cut !== undefined) terrace(b, ring, cut, split, y1);
    const roof = cut === undefined ? ring : clip(ring, ([x]) => x - cut);
    c.batch.prism(p.roof, inset(roof, 0.15), y1 - 0.4, y1 - 0.22);
    for (const e of edgesOf(roof)) b.box(p.frame, e, 0, e.length, y1, y1 + 0.06, -SKIN, SKIN + 0.02);
    for (const line of def.galleries) openGallery(b, b.plan([[line[0], line[1]], [line[2], line[3]]]), y1);
    for (const [x, z, length] of def.solar) {
      const [[px, pz]] = b.plan([[x, z]]);
      for (const row of [0, 1.9]) for (let u = 0; u < length; u += 2.05) {
        c.batch.box(p.solar, px + u, y1 + 0.35 + row * 0.02, pz + row, 1.95, 0.06, 1.5);
        c.batch.box(p.steel, px + u, y1 + 0.05, pz + row, 0.08, 0.6, 1.2);
      }
    }
    b.solidWalls(core, y0, y1);
    b.solidRoof(inset(roof, 0.2), y1 - 0.22);
    if (cut !== undefined) b.solidRoof(clip(ring, ([x]) => cut - x), split);
    return b.finish();
  };
}

/** The corner roof terrace of Quino: guardrails, steel posts and a cream frame lined in red. */
function terrace(b: Parts, ring: readonly PlanPoint[], cut: number, y: number, top: number) {
  const { p, c } = b, rooms = clip(ring, ([x]) => x - cut), deck = clip(ring, ([x]) => cut - x);
  c.batch.prism([p.roof, p.red], inset(rooms, SKIN), y - 0.36, top - 0.35);
  for (const e of edgesOf(rooms)) if (Math.min(e.a[0], e.b[0]) > cut + 0.01) punched(b, e, y, top, e.index + 71, false);
    else if (Math.max(e.a[0], e.b[0]) < cut + 0.01) b.wall(p.red, e, y, top);
    else punched(b, e, y, top, e.index + 71, false);
  c.batch.prism(p.concrete, inset(deck, 0.1), y - 0.36, y);
  for (const e of edgesOf(deck)) {
    if (Math.min(e.a[0], e.b[0]) > cut - 0.01) continue;
    guard(b, e, 0.05, e.length - 0.05, y, -0.12);
    b.box(p.cream, e, 0, e.length, top - 0.35, top + 0.4, -0.3, 0.3);
    b.box(p.red, e, 0.3, e.length, top - 0.45, top + 0.1, -0.75, 0.45);
    if (e.length > 4) for (const u of [0.55, e.length - 0.55]) b.box(p.darkFrame, e, u - 0.12, u + 0.12, y, top - 0.4, -0.75, 0.24);
  }
  const west = edgesOf(ring).filter((e) => e.normal[0] < -0.9).reduce((best, e) => e.length > best.length ? e : best);
  numeral(b, p.darkFrame, west, 3, west.length * 0.35, top + 0.04, 0.5, 0.04);
  wallSign(b, p.letter, west, 'THE', 1.6, 2.15, 0.62, 0.02, 0.05);
  wallSign(b, p.letter, west, 'ECOFLATS', 1.6, 1.35, 0.62, 0.02, 0.05);
}

export const gardens: Record<string, FacadeBuilder> = Object.fromEntries(Object.entries(GARDENS).map(([id, def]) => [id, gardenBuilder(def)]));
