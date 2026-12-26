import { edgesOf, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { FLOOR, inset, notch, Parts, SKIN, type Rect } from './kit';
import { numeral, wallSign } from './letters';

/*
 * The seven stucco slabs of Seventh West (2009, MVE and SVA). Long sides are ribbons of windows over plum panels;
 * the courtyard side of the lower buildings is an open gallery below the top floor. Each slab ends in a stair
 * tower with a tall opening and a rusted number. Sources: map-agents/areas/seventh/refs/SOURCES.md.
 */
type Role = 'ribbon' | 'gallery' | 'tower' | 'blank' | 'colonnade' | 'store';
interface Slab {
  digit: number;
  levels: number;
  /** First floor of the window ribbons; the floors below are a colonnade or shopfronts. */
  first: number;
  walls: readonly (readonly [x: number, z: number, role: Role])[];
}

const BAY = 3.1, GALLERY = 1.75, TOWER = 4.4;

const SLABS: Record<string, Slab> = {
  osm_village_west_building_2_67750296: { digit: 2, levels: 5, first: 2, walls: [
    [-443.4, -790, 'tower'], [-453.6, -790.1, 'blank'], [-454.3, -787.6, 'blank'], [-459.6, -789, 'colonnade'], [-472.4, -741.3, 'blank'],
    [-469.7, -740.6, 'blank'], [-471.2, -735.2, 'tower'], [-458.1, -735.3, 'blank'], [-457.6, -737.4, 'blank'], [-456.2, -737, 'store'],
    [-450.6, -757.5, 'blank'], [-452, -757.9, 'store']] },
  osm_village_west_building_3_67750295: { digit: 3, levels: 5, first: 2, walls: [
    [-461.2, -723.3, 'tower'], [-471.4, -723.3, 'blank'], [-471.6, -721.5, 'blank'], [-477.2, -722.9, 'colonnade'], [-489.9, -675.2, 'blank'],
    [-487.3, -674.5, 'blank'], [-487.8, -672.5, 'blank'], [-478.5, -667.5, 'blank'], [-479.2, -666.2, 'tower'], [-469.4, -660.5, 'store'],
    [-458.1, -702.9, 'blank'], [-466.3, -705.4, 'ribbon']] },
  osm_village_west_building_4_67750292: { digit: 4, levels: 4, first: 0, walls: [
    [-502, -715.6, 'tower'], [-512.2, -715.8, 'gallery'], [-519.1, -689.9, 'tower'], [-510.2, -685, 'blank'], [-508.9, -690, 'blank'],
    [-501.9, -688.2, 'ribbon'], [-496.4, -708.7, 'blank'], [-503.4, -710.6, 'blank']] },
  osm_village_west_building_5_449875235: { digit: 5, levels: 3, first: 0, walls: [
    [-515.6, -722.8, 'tower'], [-528, -722.7, 'blank'], [-528.5, -720.8, 'blank'], [-533.6, -722.2, 'ribbon'], [-539, -701.6, 'blank'],
    [-534, -700.3, 'blank'], [-534.5, -698.5, 'tower'], [-523.7, -692.6, 'gallery']] },
  osm_village_west_building_6_67750293: { digit: 6, levels: 3, first: 0, walls: [
    [-497.8, -789.6, 'tower'], [-510.2, -789.5, 'blank'], [-510.6, -787.9, 'blank'], [-515.7, -789.3, 'ribbon'], [-529.3, -738.3, 'blank'],
    [-524.2, -737, 'blank'], [-524.7, -734.8, 'tower'], [-512.4, -735, 'gallery']] },
  osm_village_west_building_7_67750297: { digit: 7, levels: 4, first: 0, walls: [
    [-476.7, -782.6, 'blank'], [-483.7, -784.5, 'blank'], [-482.3, -789.4, 'tower'], [-492.5, -789.8, 'gallery'], [-499.4, -763.8, 'tower'],
    [-490.5, -758.9, 'blank'], [-489.2, -763.9, 'blank'], [-482.2, -762, 'ribbon']] },
  osm_village_west_building_8_67750294: { digit: 8, levels: 3, first: 0, walls: [
    [-459.8, -866.3, 'tower'], [-475.1, -874.1, 'ribbon'], [-508, -808.1, 'blank'], [-503.3, -805.7, 'blank'], [-505.3, -801.7, 'tower'],
    [-492, -801.8, 'gallery']] },
};

/** One storey of windows over plum panels between pale piers, sunk into the skin. */
function ribbon(b: Parts, e: FacadeEdge, floors: readonly number[], y0: number, y1: number, doorAt?: number) {
  const n = Math.max(1, Math.floor((e.length - 0.7) / BAY)), bay = (e.length - 0.7) / n;
  const holes: Rect[] = [];
  let door = doorAt;
  for (let i = 0; i < n; i++) {
    const u0 = 0.35 + i * bay + 0.24, u1 = 0.35 + (i + 1) * bay - 0.24, low = b.ground(e, (u0 + u1) / 2);
    for (const k of floors) {
      const y = k * FLOOR;
      if (y + 0.9 < low) continue;
      if (door !== undefined && k === floors[0] && door > u0 - 0.24 && door < u1 + 0.24) {
        door = (u0 + u1) / 2;
        const sill = Math.max(low, y);
        holes.push({ u0, u1, y0: sill, y1: y + 2.62 });
        b.box(b.p.plum, e, u0, u1, sill, y + 2.62, -SKIN, 0.05);
        b.entrance(e, door, sill, -0.24);
        continue;
      }
      holes.push({ u0, u1, y0: y + 0.14, y1: y + 2.52 });
      b.box(b.p.plum, e, u0, u1, y + 0.14, y + 1.08, -SKIN, 0.2);
      b.window(e, { u0, u1, y0: y + 1.08, y1: y + 2.52 }, 4);
    }
  }
  b.wall(b.p.cream, e, y0, y1, holes);
}

/** Open galleries behind the wall line, under a top floor of ribbon windows. */
function gallery(b: Parts, e: FacadeEdge, levels: number, y0: number, y1: number) {
  const { p } = b, top = (levels - 1) * FLOOR, end = 1.9, g0 = end, g1 = e.length - end;
  ribbon(b, e, [levels - 1], top - 0.42, y1);
  for (const [a, c] of [[0, g0], [g1, e.length]]) {
    b.box(p.cream, e, a, c, y0, top - 0.42, -GALLERY - SKIN, GALLERY + SKIN);
    b.solid(e, a, c, y0, top, -GALLERY - SKIN, GALLERY + SKIN);
  }
  b.box(p.cream, e, g0, g1, top - 0.42, top - 0.05, -GALLERY - SKIN, GALLERY);
  for (let k = 1; k < levels - 1; k++) {
    b.box(p.cream, e, g0, g1, k * FLOOR - 0.38, k * FLOOR, -GALLERY - SKIN, GALLERY + SKIN);
    b.solid(e, g0, g1, k * FLOOR - 0.38, k * FLOOR, -GALLERY - SKIN, GALLERY + SKIN, true);
    b.rail(e, g0, g1, k * FLOOR, -0.1);
  }
  const n = Math.round((g1 - g0) / 4.6), bay = (g1 - g0) / n, back = -GALLERY - SKIN;
  const door = b.door([e]);
  for (let k = 0; k < levels - 1; k++) for (let i = 0; i < n; i++) {
    const u = g0 + i * bay, y = k * FLOOR, low = Math.max(y, k ? y : b.ground(e, u + bay / 2, -1));
    if (!k && door.distance < 1 && door.u > u && door.u <= u + bay) { b.entrance(e, u + bay / 2, low, back, false); continue; }
    b.box(p.plum, e, u + 0.25, u + 2.35, low + 0.1, y + 0.95, back, 0.05);
    b.window(e, { u0: u + 0.25, u1: u + 2.35, y0: y + 0.95, y1: y + 2.4 }, 3, back + 0.06);
    b.box(p.door, e, u + 2.75, u + 3.65, low + 0.04, y + 2.2, back, 0.06);
    b.box(p.steel, e, u + 3.5, u + 3.56, low + 1, low + 1.12, back + 0.06, 0.05);
    b.window(e, { u0: u + 3.85, u1: u + bay - 0.12, y0: y + 0.95, y1: y + 2.4 }, 1, back + 0.06);
  }
}

/** Where the tall opening of a stair tower sits, counted from the west as in the photographs. */
function towerOpening(e: FacadeEdge) {
  const width = Math.min(4.4, e.length * 0.4), start = Math.max(2.3, e.length * (e.length > 11 ? 0.38 : 0.3));
  return e.dir[0] > 0 ? { u0: start, u1: start + width } : { u0: e.length - start - width, u1: e.length - start };
}

function tower(b: Parts, e: FacadeEdge, slab: Slab, y0: number, y1: number) {
  const { p } = b, { u0, u1 } = towerOpening(e), low = b.ground(e, (u0 + u1) / 2);
  const decks = Array.from({ length: slab.levels - 1 }, (_, k) => k + 1).filter((k) => k <= Math.max(1, slab.levels - 2));
  const last = decks[decks.length - 1];
  b.wall(p.cream, e, y0, y1, [
    { u0, u1, y0: Math.min(low, 0) - 0.05, y1: FLOOR - 0.42 },
    ...decks.map((k) => ({ u0, u1, y0: k * FLOOR + 0.02, y1: k === last ? y1 - 1.05 : (k + 1) * FLOOR - 0.42 })),
  ]);
  for (const k of decks) {
    b.box(p.cream, e, u0, u1, k * FLOOR - 0.42, k * FLOOR, -TOWER, TOWER - 0.01);
    b.rail(e, u0, u1, k * FLOOR, -0.12);
  }
  for (const k of [0, ...decks.slice(0, -1)]) {
    const y = k ? k * FLOOR : low, half = (y + (k + 1) * FLOOR) / 2;
    b.flight(e, u0 + 1.1, u1 - 1.2, y, half, -TOWER + 1.45, 1.15);
    b.box(p.concrete, e, u1 - 1.2, u1, half - 0.12, half, -TOWER + 0.1, 2.6);
    b.flight(e, u1 - 1.2, u0 + 1.1, half, (k + 1) * FLOOR, -TOWER + 0.15, 1.15);
  }
  b.solid(e, u0 + 0.6, u1, low - 1, FLOOR - 0.4, -TOWER, 3.1);
  b.box(p.concrete, e, u0, u1, low - 0.3, low + 0.03, -TOWER, TOWER);
  // The number faces the visitor on the pier at the courtyard side.
  const pier = e.dir[0] > 0 ? Math.min(u1 + 1.55, e.length - 0.9) : Math.max(u0 - 1.55, 0.9);
  numeral(b, p.corten, e, slab.digit, pier, slab.levels === 3 ? 6.5 : slab.levels === 4 ? 7.4 : 10.2, 2.1);
  // A band light under the soffit, as in the evening photographs.
  b.box(p.bright, e, u0 + 0.9, u1 - 0.9, y1 - 1.13, y1 - 1.06, -1.6, 0.12);
}

function blank(b: Parts, e: FacadeEdge, y0: number, y1: number, levels: number) {
  b.wall(b.p.cream, e, y0, y1);
  if (e.length < 4) return;
  for (let k = 1; k < levels; k++) b.box(b.p.joint, e, 0.02, e.length - 0.02, k * FLOOR - 0.02, k * FLOOR + 0.01, 0, 0.012);
}

/** Two tall floors of glass behind concrete columns, under the ribbon floors (the west side of Harbor). */
function colonnade(b: Parts, e: FacadeEdge, first: number, y0: number) {
  const { p } = b, top = first * FLOOR, back = -2.6 - SKIN;
  b.box(p.cream, e, 0, e.length, top - 0.62, top, back, 2.6 + SKIN);
  const n = Math.round(e.length / 6.2), bay = e.length / n;
  for (let i = 0; i <= n; i++) {
    const u = Math.min(e.length - 0.35, Math.max(0.35, i * bay));
    b.box(p.concrete, e, u - 0.32, u + 0.32, y0, top - 0.6, -0.72, 0.64);
    b.solid(e, u - 0.32, u + 0.32, y0, top, -0.72, 0.64);
  }
  for (let i = 0; i < n; i++) {
    const u0 = i * bay + 0.5, u1 = (i + 1) * bay - 0.5, low = b.ground(e, (u0 + u1) / 2, -2);
    b.storefront(e, { u0, u1, y0: low + 0.05, y1: low + 2.9 }, 1.5, back + 0.1);
    b.window(e, { u0, u1, y0: Math.max(low + 3.5, top - 2.6), y1: top - 0.75 }, 4, back + 0.1);
  }
}

/** Shopfronts under a metal canopy, along the street. */
function store(b: Parts, e: FacadeEdge, y0: number, y1: number, doorAt?: number) {
  const { p } = b, low = b.ground(e, e.length / 2), top = low + 3.7;
  const u0 = 0.6, u1 = e.length - 0.6;
  b.wall(p.cream, e, y0, y1, [{ u0, u1, y0: low + 0.02, y1: top }]);
  if (doorAt === undefined) b.storefront(e, { u0, u1, y0: low + 0.02, y1: top });
  else {
    const d = Math.min(u1 - 1.4, Math.max(u0 + 1.4, doorAt));
    b.storefront(e, { u0, u1: d - 1.05, y0: low + 0.02, y1: top });
    b.storefront(e, { u0: d + 1.05, u1, y0: low + 0.02, y1: top });
    b.box(p.darkFrame, e, d - 1.05, d + 1.05, low + 2.4, top, -SKIN, 0.2);
    b.entrance(e, d, low + 0.03, -0.24, false);
  }
  canopy(b, e, 0.3, e.length - 0.3, top + 0.55);
  return top;
}

function canopy(b: Parts, e: FacadeEdge, u0: number, u1: number, y: number, reach = 2.4) {
  b.slope(b.p.steel, e, u0, u1, 0, y, reach, y + 0.42, 0.07);
  b.box(b.p.steel, e, u0, u1, y + 0.32, y + 0.5, reach - 0.05, 0.07);
  const n = Math.max(1, Math.round((u1 - u0) / 3.1));
  for (let i = 0; i <= n; i++) {
    const u = u0 + 0.1 + (u1 - u0 - 0.2) * i / n;
    b.beam(b.p.darkFrame, b.at(e, u, y - 0.28, 0), b.at(e, u, y + 0.24, reach - 0.1), 0.09, 0.2);
  }
}

function slabBuilder(slab: Slab): FacadeBuilder {
  return (c) => {
    const b = new Parts(c), { p } = b, points = b.plan(slab.walls.map(([x, z]) => [x, z]));
    const edges = edgesOf(points), y0 = c.lowestGround(points) - 0.7, y1 = c.spec.height;
    const door = b.door(edges.filter((_, i) => ['ribbon', 'gallery', 'store'].includes(slab.walls[i][2])));
    // The core steps back behind galleries, colonnades and stair towers.
    const setbacks = (lower: boolean) => slab.walls.map(([, , role]) => SKIN + (lower && role === 'gallery' ? GALLERY : lower && role === 'colonnade' ? 2.6 : 0));
    const cut = (ring: PlanPoint[]) => {
      let out = ring;
      for (let i = edges.length - 1; i >= 0; i--) if (slab.walls[i][2] === 'tower') {
        const e = edgesOf(out)[i], outer = towerOpening(edges[i]), shift = (e.a[0] - edges[i].a[0]) * e.dir[0] + (e.a[1] - edges[i].a[1]) * e.dir[1];
        out = notch(out, i, outer.u0 - shift, outer.u1 - shift, TOWER - SKIN);
      }
      return out;
    };
    const split = slab.first ? slab.first * FLOOR : (slab.levels - 1) * FLOOR, lower = cut(inset(points, setbacks(true)));
    c.batch.prism(p.cream, lower, y0, split);
    c.batch.prism(p.cream, cut(inset(points, setbacks(false))), split, y1 - 0.42);
    c.batch.prism(p.roof, inset(points, 0.2), y1 - 0.48, y1 - 0.3);
    edges.forEach((e, i) => {
      const role = slab.walls[i][2], doorAt = door.edge === e ? door.u : undefined;
      const upper = Array.from({ length: slab.levels - slab.first }, (_, k) => slab.first + k);
      if (role === 'tower') tower(b, e, slab, y0, y1);
      else if (role === 'gallery') gallery(b, e, slab.levels, y0, y1);
      else if (role === 'ribbon') ribbon(b, e, upper.concat(slab.first ? [slab.first - 1] : []).sort((m, n) => m - n), y0, y1, doorAt);
      else if (role === 'colonnade') { colonnade(b, e, slab.first, y0); ribbon(b, e, upper, slab.first * FLOOR - 0.02, y1); }
      else if (role === 'store') {
        ribbon(b, e, upper, slab.first * FLOOR - 0.02, y1);
        if (slab.digit !== 3) store(b, e, y0, slab.first * FLOOR, doorAt);
      } else blank(b, e, y0, y1, slab.levels);
      // Dark metal coping.
      b.box(p.frame, e, 0, e.length, y1, y1 + 0.07, -SKIN, SKIN + 0.03);
    });
    for (const e of edges.filter((e, i) => slab.walls[i][2] === 'ribbon' && e.length > 15)) {
      for (let u = 9.6; u < e.length - 4; u += BAY * 4) b.box(p.steel, e, u - 0.05, u + 0.05, Math.max(b.ground(e, u), 0), y1 - 0.4, 0.01, 0.1);
    }
    // Low skylight curbs and vents of the white roof (aerial photograph).
    const spine = edges.reduce((best, e) => e.length > best.length ? e : best);
    for (let u = 5; u < spine.length - 5; u += 8.5) b.box(p.frame, spine, u, u + 3.4, y1 - 0.4, y1 + 0.12, -6.4, 1.1);
    if (slab.digit === 2) wallSign(b, p.bright, edges[11], 'SEVENTH COLLEGE', 4, b.ground(edges[11], 8) + 2.1, 0.55, -0.17, 0.02);
    if (slab.digit === 3) podium(b, y0, door.u);
    b.solidWalls(lower, y0, split + 0.01);
    b.solidWalls(inset(points, SKIN), split, y1);
    b.solidRoof(inset(points, 0.2), y1 - 0.3);
    return b.finish();
  };
}

/** The glazed shop floor of Amanecer, which stands three metres in front of the rooms above it. */
function podium(b: Parts, y0: number, doorAt: number) {
  const { c, p } = b, ring = b.plan([[-469.4, -660.5], [-466.6, -658.9], [-455, -702.4], [-458.1, -702.9]]);
  const [south, street, north] = edgesOf(ring), low = b.ground(street, 20), top = low + 4.5;
  c.batch.prism(p.cream, inset(ring, SKIN), y0, top);
  for (const e of [south, street, north]) {
    b.wall(p.cream, e, y0, top, [{ u0: 0.3, u1: e.length - 0.3, y0: low + 0.03, y1: low + 3.4 }]);
  }
  b.storefront(south, { u0: 0.3, u1: south.length - 0.3, y0: low + 0.03, y1: low + 3.4 });
  const d = Math.min(street.length - 4, Math.max(4, doorAt));
  b.storefront(street, { u0: 0.3, u1: d - 1.05, y0: low + 0.03, y1: low + 3.4 });
  b.storefront(street, { u0: d + 1.05, u1: street.length - 0.3, y0: low + 0.03, y1: low + 3.4 });
  b.box(p.darkFrame, street, d - 1.05, d + 1.05, low + 2.5, low + 3.4, -SKIN, 0.2);
  b.entrance(street, d, low + 0.03, -0.24, false);
  canopy(b, street, -1.6, street.length, top - 0.42, 2.2);
  canopy(b, south, -0.4, south.length + 2, top - 0.42, 2.2);
  b.solidWalls(ring, y0, top);
}

export const west: Record<string, FacadeBuilder> = Object.fromEntries(Object.entries(SLABS).map(([id, slab]) => [id, slabBuilder(slab)]));
