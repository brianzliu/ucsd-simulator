import * as THREE from 'three';
import { edgesOf, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { inset, notch, Parts, SKIN, type Rect } from './kit';
import { lettering, numeral, wallSign } from './letters';

/*
 * The two red buildings on The Strand (Carrier Johnson, 2011). Photographs fix the street, terrace and Strand
 * sides of both; the rest continues the same siding, stucco and slots.
 */

/** Vertical face over a list of (u, y) points on a wall, for slanting stucco and siding. */
function panel(b: Parts, material: THREE.Material, e: FacadeEdge, outline: readonly (readonly [number, number])[], out: number, depth: number) {
  const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([u, y]) => new THREE.Vector2(u, y))), { depth, bevelEnabled: false });
  geometry.rotateY(e.yaw);
  geometry.translate(e.a[0] + e.normal[0] * out, 0, e.a[1] + e.normal[1] * out);
  b.c.batch.add(new THREE.Mesh(geometry, material));
}

/** Steel bench-high plinth and siding with a few louvred openings, for the service sides. */
function serviceBase(b: Parts, e: FacadeEdge, low: number, top: number) {
  const holes: Rect[] = [], n = Math.floor(e.length / 6);
  for (let i = 0; i < n; i++) holes.push({ u0: (i + 0.5) * e.length / n - 1, u1: (i + 0.5) * e.length / n + 1, y0: 1.1, y1: 2.4 });
  b.wall(b.p.baseSiding, e, low, top, holes);
  for (const h of holes) b.storefront(e, h, 1, -0.2, 0.4);
}

/** Tall slots with white reveals and small sun fins, cut through the stucco. */
function slots(b: Parts, e: FacadeEdge, us: readonly number[], y0: number, y1: number, sill: number, head: number) {
  const holes = us.map((u) => ({ u0: u - 0.5, u1: u + 0.5, y0: sill, y1: head }));
  b.wall(b.p.red, e, y0, y1, holes);
  for (const h of holes) {
    b.box(b.p.white, e, h.u0, h.u1, h.y0, h.y1, -SKIN + 0.01, 0.03);
    b.box(b.p.glass, e, h.u0 + 0.42, h.u1 - 0.05, h.y0 + 0.4, h.y1 - 0.05, -SKIN + 0.04, 0.02);
    b.box(b.p.hood, e, h.u0 - 0.35, h.u1 + 0.35, head - 1.25, head - 1.19, 0, 0.6);
  }
}

/** The shopping trolley drawn in white on the grey wall. */
function trolley(b: Parts, e: FacadeEdge, u: number, y: number) {
  const line = (x0: number, y0: number, x1: number, y1: number, w = 0.035) => b.beam(b.p.bright, b.at(e, u + x0, y + y0, 0.04), b.at(e, u + x1, y + y1, 0.04), 0.03, w);
  line(-0.35, 1.75, 0.95, 1.95, 0.06); line(-0.12, 0.98, 0.78, 1.1, 0.06); line(-0.35, 1.75, -0.12, 0.98, 0.05); line(0.95, 1.95, 0.78, 1.1, 0.05);
  for (let i = 1; i < 7; i++) line(-0.35 + i * 0.186, 1.75 + i * 0.029, -0.12 + i * 0.129, 0.98 + i * 0.017);
  for (let i = 1; i < 4; i++) line(-0.35 + i * 0.058, 1.75 - i * 0.19, 0.95 - i * 0.043, 1.95 - i * 0.21);
  line(-0.35, 1.75, -0.62, 1.86, 0.06); line(0.1, 1, -0.3, 0.28, 0.07); line(0.6, 1.06, 1.15, 0.36, 0.07); line(-0.3, 0.4, 0.5, 0.72, 0.05);
  for (const [x, z] of [[-0.3, 0.2], [1.18, 0.28], [0.25, 0.46], [0.62, 0.5]]) line(x - 0.07, z, x + 0.07, z, 0.16);
}

const STREET = [[-400.4, -723.6], [-424.1, -723.4], [-427, -707.1], [-400.3, -702.5]] as const;

export const market: FacadeBuilder = (c) => {
  const b = new Parts(c), { p } = b, ring = b.plan(STREET), edges = edgesOf(ring), [strand, street, south, east] = edges;
  const low = c.lowestGround(ring) - 0.7, deck = 4, top = c.spec.height + 0.4, passage = 8.4;
  // The upper floor bridges a passage at the north-east corner; the ground floor stops short of it.
  const ground = notch(ring, 0, 0, passage, 8.4).slice(1);
  const groundEdges = edgesOf(ground), inner = groundEdges.slice(0, 2);
  c.batch.prism(p.charcoal, inset(ground, SKIN), low, deck);
  c.batch.prism(p.red, inset(ring, SKIN), deck, top - 0.35);
  c.batch.prism(p.roof, inset(ring, 0.2), top - 0.42, top - 0.2);

  // Corner shopfront towards The Strand and the first bay of the street.
  const front = groundEdges.find((e) => Math.abs(e.normal[1] + 1) < 0.1 && e.length > 10)!;
  const lowFront = b.ground(front, front.length - 3), glassTop = deck - 0.12, doorU = Math.min(front.length - 2.4, Math.max(4, b.door([front]).u));
  b.wall(p.charcoal, front, low, deck, [{ u0: 0.3, u1: front.length - 0.1, y0: lowFront + 0.02, y1: glassTop }]);
  for (const [u0, u1] of [[0.3, doorU - 1.05], [doorU + 1.05, front.length - 0.1]]) b.storefront(front, { u0, u1, y0: lowFront + 0.02, y1: glassTop }, 1.5, -0.24, 1.3);
  b.box(p.darkFrame, front, doorU - 1.05, doorU + 1.05, lowFront + 2.5, glassTop, -SKIN, 0.18);
  b.entrance(front, doorU, lowFront + 0.02, -0.24, false);
  wallSign(b, p.aqua, front, 'THE', 1.1, lowFront + 2.15, 0.85, -0.2, 0.02);
  wallSign(b, p.aqua, front, 'MARKET', 1.1, lowFront + 1.05, 0.85, -0.2, 0.02);
  const lowStreet = b.ground(street, 8), corner = 4.2, wallTop = 2.75;
  b.wall(p.charcoal, street, low, deck, [{ u0: 0.1, u1: corner, y0: lowStreet + 0.05, y1: glassTop }, { u0: corner, u1: street.length - 0.3, y0: wallTop, y1: glassTop }]);
  b.storefront(street, { u0: 0.1, u1: corner, y0: lowStreet + 0.05, y1: glassTop }, 1.4, -0.24, 1.3);
  b.box(p.glass, street, corner, street.length - 0.3, wallTop, glassTop, -0.3, 0.03);
  for (let u = corner + 1.5; u < street.length - 0.4; u += 1.5) b.box(p.darkFrame, street, u - 0.04, u + 0.04, wallTop, glassTop, -0.27, 0.08);
  b.box(p.concrete, street, corner, street.length, low, lowStreet + 0.55, 0, 0.12);
  wallSign(b, p.bright, street, 'THE', corner + 0.6, lowStreet + 2.12, 1.12, 0.02, 0.1);
  wallSign(b, p.bright, street, 'MARKET', corner + 0.6, lowStreet + 0.82, 1.12, 0.02, 0.1);
  trolley(b, street, corner + 6.9, lowStreet + 0.85);
  for (const e of groundEdges) if (e.length > 9 && e !== front && e.normal[1] > -0.5 && e.normal[0] > -0.5) serviceBase(b, e, low, deck);
  wallSign(b, p.bright, east, 'THE MARKET', east.length - 13, deck + 1.4, 0.7, 0.02, 0.06);

  slots(b, strand, [passage + 3.4, passage + 6.6, passage + 9.8, passage + 13], deck, top, deck + 0.95, top - 0.75);
  slots(b, street, [2.4, 5.2, 8, 10.8, 13.6], deck, top, deck + 0.95, top - 0.75);
  slots(b, south, [3, 7.2, 11.4, 15.6, 19.8, 24], deck, top, deck + 0.95, top - 0.75);
  slots(b, east, [3, 6.4], deck, top, deck + 0.95, top - 0.75);
  numeral(b, p.bright, street, 6, 0.75, top - 0.75, 0.75, 0.05);
  for (const e of edges) b.box(p.frame, e, 0, e.length, top, top + 0.07, -SKIN, SKIN + 0.03);

  // Passage: white side walls, red soffit with THE STRAND painted on it and one concrete column.
  for (const e of inner) b.wall(p.white, e, low, deck, [], 0, e.length, 0, 0.03);
  const soffit = (a: number, d: number, y: number) => b.at(strand, a, y, -d);
  lettering(b, p.bright, 'THE', (a, t, d) => soffit(0.95 + a, 2.5 - t * 1.4, deck - 0.01 - d * 0.03), { width: 2.9 });
  lettering(b, p.bright, 'STRAND', (a, t, d) => soffit(0.95 + a, 4.3 - t * 1.4, deck - 0.01 - d * 0.03), { width: 6 });
  b.box(p.concrete, strand, 0, passage, deck - 0.75, deck, -0.6, 0.55);
  b.box(p.concrete, strand, 0.15, 0.85, low, deck, -0.75, 0.7);
  b.solid(strand, 0.15, 0.85, low, deck, -0.75, 0.7);
  b.solidWalls(ground, low, deck);
  b.solidWalls(inset(ring, SKIN), deck, top);
  b.solidRoof(inset(ring, 0.2), top - 0.2);
  return b.finish();
};

const BISTRO = [[-403.9, -765.4], [-416.9, -766.2], [-422.2, -735.7], [-404.9, -735.9], [-401.5, -745], [-402.6, -758]] as const;

export const bistro: FacadeBuilder = (c) => {
  const b = new Parts(c), { p } = b, ring = b.plan(BISTRO), edges = edgesOf(ring), [north, street, south] = edges;
  const low = c.lowestGround(ring) - 0.7, deck = 3.75, flat = 7.4, peak = 9.1, L = street.length, kink = L * 0.62;
  // Roof height depends only on the distance along the street wall.
  const along = ([x, z]: PlanPoint) => (x - street.a[0]) * street.dir[0] + (z - street.a[1]) * street.dir[1];
  const height = (u: number) => u < kink ? flat : flat + (peak - flat) * (u - kink) / (L - kink);
  const upper = inset(ring, [1.5, SKIN, SKIN, SKIN, SKIN, SKIN]);
  const block = (part: PlanPoint[], y0: number, drop: number, material: THREE.Material | [THREE.Material, THREE.Material]) => {
    const mesh = c.batch.prism(material, part, y0, 100), at = mesh.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++) if (at.getY(i) > 50) at.setY(i, height(along([at.getX(i), at.getZ(i)])) - drop);
    mesh.geometry.computeVertexNormals();
  };
  const clipAt = (part: readonly PlanPoint[], side: 1 | -1): PlanPoint[] => part.flatMap((a, i) => {
    const q = part[(i + 1) % part.length], da = side * (along(a) - kink), db = side * (along(q) - kink);
    const cut: PlanPoint[] = da * db < 0 ? [[a[0] + (q[0] - a[0]) * da / (da - db), a[1] + (q[1] - a[1]) * da / (da - db)]] : [];
    return da >= 0 ? [a, ...cut] : cut;
  });
  const lower = inset(ring, [2.4, 0.55, SKIN, SKIN, SKIN, SKIN]);
  c.batch.prism(p.charcoal, lower, low, deck);
  for (const side of [1, -1] as const) {
    block(clipAt(upper, side), deck, 0.3, p.red);
    block(clipAt(inset(ring, 0.05), side), flat - 0.5, 0.02, [p.hood, p.red]);
  }
  c.batch.prism(p.red, inset(ring, 0.02), deck - 0.12, deck + 0.25);

  // Terrace end: a deep red picture frame over the glazed dining room.
  const sill = deck + 0.75, head = flat - 0.65, view = { u0: 0.75, u1: north.length - 0.55, y0: sill, y1: head };
  b.wall(p.red, north, deck - 0.12, flat, [view]);
  b.box(p.cream, north, view.u0, view.u1, sill - 0.05, sill + 0.03, -1.5, 1.35);
  b.box(p.cream, north, view.u0, view.u1, head, head + 0.06, -1.5, 1.35);
  for (const u of [view.u0, view.u1 - 0.06]) b.box(p.cream, north, u, u + 0.06, sill, head, -1.5, 1.35);
  b.storefront(north, { u0: view.u0 + 0.2, u1: view.u1 - 0.2, y0: sill + 0.1, y1: head - 0.08 }, 0.95, -1.36, 0.1);
  const dining = edgesOf(lower)[0], lowNorth = b.ground(dining, dining.length / 2, 1), doorU = Math.min(3.6, Math.max(1.6, b.door([dining]).u));
  b.storefront(dining, { u0: 0.15, u1: doorU - 0.95, y0: lowNorth + 0.03, y1: deck - 0.12 }, 1.35, 0.05, 0.9);
  b.storefront(dining, { u0: doorU + 0.95, u1: dining.length - 0.1, y0: lowNorth + 0.03, y1: deck - 0.12 }, 1.35, 0.05, 0.9);
  b.box(c.materials.plain(0x93d63c, 0.6), dining, doorU - 0.95, doorU + 0.95, lowNorth, deck - 0.12, 0, 0.12);
  b.entrance(dining, doorU, lowNorth + 0.03, 0.1, false);
  for (const u of [2, 4.6, 7.2, 9.8]) b.box(p.bright, north, u - 0.16, u + 0.16, deck - 0.14, deck - 0.11, -1.4, 0.32);

  // Street wall: red stucco whose lower edge dips to the pavement, corrugated siding below it, and the letters.
  const dip = L * 0.52, glassEnd = 7.2;
  const hem = (u: number) => u < dip ? deck - 0.12 + (0.95 - deck) * Math.max(0, u - 1) / (dip - 1) : 0.83 + 2.3 * (u - dip) / (L - dip);
  panel(b, p.red, street, [[0, deck - 0.12], [1, deck - 0.12], [dip, hem(dip)], [L, hem(L)], [L, peak], [kink, flat], [0, flat]], -0.36, 0.36);
  panel(b, p.siding, street, [[glassEnd, low], [L, low], [L, hem(L)], [dip, hem(dip)], [glassEnd, hem(glassEnd)]], -0.44, 0.36);
  const side = edgesOf(lower)[1];
  b.storefront(side, { u0: 0.1, u1: glassEnd - 2.2, y0: lowNorth + 0.03, y1: deck - 0.14 }, 1.35, 0.05, 0.9);
  lettering(b, p.letter, 'THE STRAND', (a, t, d) => {
    const u = 0.35 + a, foot = hem(u) + 0.14, cap = Math.min(height(u), flat + 0.75) - 0.12;
    return b.at(street, u, foot + (cap - foot) * t, 0.01 + d * 0.26);
  }, { width: L - 3.6 });
  numeral(b, p.bright, street, 7, L - 0.95, peak - 1, 0.95, 0.05);

  // South wall: louvred screens hung over the stucco, siding below.
  const base = hem(L);
  b.wall(p.red, south, base, peak, []);
  b.wall(p.siding, south, low, base, []);
  for (const u of [2.6, 7.2, 11.8]) {
    b.box(p.darkFrame, south, u - 1, u + 1, 4.4, 7.6, 0, 0.16);
    for (let y = 4.55; y < 7.5; y += 0.26) b.box(p.solar, south, u - 0.95, u + 0.95, y, y + 0.14, 0.16, 0.08);
  }
  for (const e of edges.slice(3)) {
    serviceBase(b, e, low, deck);
    const y1 = Math.min(height(Math.min(L, Math.max(0, along(e.a)))), height(Math.min(L, Math.max(0, along(e.b)))));
    b.wall(p.red, e, deck, y1 - 0.05, []);
  }
  b.solidWalls(lower, low, deck);
  b.solidWalls(inset(ring, SKIN), deck, flat);
  b.solidRoof(inset(ring, 0.2), flat - 0.05);
  return b.finish();
};
