import * as THREE from 'three';
import { edgesOf, type FacadeBuilder, type FacadeEdge } from '../facadeKit';
import { FLOOR, hash, inset, Parts, SKIN, type Rect } from './kit';
import { wallSign } from './letters';

/**
 * Hyperion, the Tower East (Carrier Johnson, 2011): a tall white block, with a lower block of corrugated steel
 * against its south-west side. The two floors above the steel are red and glass behind a frame of steel tubes.
 */
const WHITE = [[-329.3, -821], [-329.4, -840.8], [-385, -840.3], [-385, -829.6], [-352.9, -829.6], [-352.4, -820.8]] as const;
const STEEL = [[-385, -829.6], [-382.6, -828.8], [-393.1, -825.9], [-391.6, -820.3], [-352.7, -820.8], [-352.7, -829.6]] as const;
const LEVELS = 13, STEEL_TOP = 11 * FLOOR + 0.9;

/** Hooded windows, single and paired, that shift from floor to floor. */
function hooded(b: Parts, wall: THREE.Material, e: FacadeEdge, floors: readonly number[], y0: number, y1: number, seed: number) {
  const n = Math.max(1, Math.round((e.length - 1) / 3.5)), bay = (e.length - 1) / n, holes: Rect[] = [];
  for (const k of floors) for (let i = 0; i < n; i++) {
    const roll = hash(k * 3.7 + seed, i * 5.3), y = k * FLOOR;
    if (n > 3 && roll < 0.09) continue;
    const wide = roll > 0.62, w = wide ? 2.05 : 1.15, u = 0.5 + (i + 0.5) * bay + (wide ? 0 : (k + i) % 2 ? 0.55 : -0.55);
    const r = { u0: u - w / 2, u1: u + w / 2, y0: y + 0.85, y1: y + 2.3 };
    holes.push(r);
    b.window(e, r, wide ? 2 : 1, -0.24, b.p.darkFrame);
    b.hood(e, r, 0.62 + 0.22 * roll);
  }
  b.wall(wall, e, y0, y1, holes);
}

export const hyperion: FacadeBuilder = (c) => {
  const b = new Parts(c), { p } = b, white = b.plan(WHITE), steel = b.plan(STEEL);
  const [ew, nw, ww, , , sw] = edgesOf(white), [, , sWest, sSouth] = edgesOf(steel), sNorth = edgesOf(steel)[1];
  const low = Math.min(c.lowestGround(white), c.lowestGround(steel)) - 0.7, top = c.spec.height, floors = Array.from({ length: LEVELS - 1 }, (_, k) => k + 1);
  c.batch.prism(p.white, inset(white, SKIN), low, top - 0.35);
  c.batch.prism(p.roof, inset(white, 0.2), top - 0.42, top - 0.2);
  for (const [i, e] of [ew, nw, ww, sw].entries()) {
    hooded(b, p.white, e, floors, FLOOR, top, i * 11 + 1);
    b.box(p.frame, e, 0, e.length, top, top + 0.07, -SKIN, SKIN + 0.02);
    // Ground floor in grey siding, with shaded windows between the piers.
    const holes: Rect[] = [], n = Math.floor(e.length / 5.2);
    for (let k = 0; k < n; k++) holes.push({ u0: (k + 0.5) * e.length / n - 1.5, u1: (k + 0.5) * e.length / n + 1.5, y0: 0.5, y1: 2.5 });
    const door = b.door([e]);
    const clear = door.distance < 1 ? holes.filter((h) => Math.abs((h.u0 + h.u1) / 2 - door.u) > 2.8) : holes;
    for (const h of clear) b.storefront(e, h, 1.5, -0.2, 0.5);
    b.wall(p.baseSiding, e, low, FLOOR, clear);
    if (door.distance < 1) b.entrance(e, Math.min(e.length - 1.2, Math.max(1.2, door.u)), b.ground(e, door.u), 0);
  }
  // The dark glazed slot where the two blocks meet.
  b.box(p.dark, sw, -0.05, 0.85, 0.2, top - 1.2, 0, 0.05);

  // Corrugated block, carried on columns over the recessed lobby.
  c.batch.prism(p.siding, inset(steel, SKIN), FLOOR + 0.55, STEEL_TOP - 0.3);
  c.batch.prism(p.roof, inset(steel, 0.2), STEEL_TOP - 0.4, STEEL_TOP - 0.25);
  const lobby = b.plan([[-385, -829.6], [-385.6, -823.4], [-352.7, -823.4], [-352.7, -829.6]]);
  c.batch.prism(p.charcoal, inset(lobby, 0.1), low, FLOOR + 0.6);
  for (const e of edgesOf(lobby).slice(0, 2)) b.storefront(e, { u0: 0.2, u1: e.length - 0.2, y0: 0.02, y1: FLOOR + 0.35 }, 1.5, 0.05);
  wallSign(b, p.bright, edgesOf(lobby)[1], 'THE TOWER EAST', 1.4, 1.35, 0.62, 0.08, 0.02);
  for (const [e, us] of [[sSouth, [1, 9.5, 18, 26.5, 36.5]], [sWest, [0.6]], [sNorth, [9.6]]] as const) for (const u of us) {
    b.box(p.concrete, e, u - 0.42, u + 0.42, low, FLOOR + 0.56, -1.25, 0.85);
    b.solid(e, u - 0.42, u + 0.42, low, FLOOR + 0.5, -1.25, 0.85);
  }
  for (const [i, e] of [sWest, sSouth, sNorth].entries()) hooded(b, p.siding, e, floors.filter((k) => k < 11).map((k) => k), FLOOR + 0.5, STEEL_TOP, 40 + i * 7);

  // Red and glass penthouse behind the terrace.
  const upper = b.plan([[-385, -829.6], [-385, -823.6], [-352.7, -823.6], [-352.7, -829.6]]);
  c.batch.prism([p.roof, p.red], inset(upper, 0.05), STEEL_TOP - 0.3, top - 0.6);
  const [, pent] = edgesOf(upper);
  b.storefront(pent, { u0: pent.length * 0.42, u1: pent.length - 0.2, y0: STEEL_TOP - 0.2, y1: top - 0.9 }, 1.35, 0.08, 2.6);
  b.window(pent, { u0: 3, u1: 5.2, y0: STEEL_TOP + 0.9, y1: STEEL_TOP + 2.4 }, 2, 0.07);
  b.rail(sSouth, 0.4, sSouth.length - 0.4, STEEL_TOP, -0.3, 0.6);
  b.rail(sWest, 0.4, sWest.length - 0.4, STEEL_TOP, -0.3, 0.6);

  // Tube frame: a sloping sunscreen along the south edge that runs on past the west end as an open cage.
  const u0 = -4.2, u1 = sSouth.length - 0.4, high = top + 1.5, at = (u: number, y: number, out: number) => b.at(sSouth, u, y, out);
  for (const [out, y] of [[1.7, high - 0.7], [0.2, high - 0.45], [-1.3, high - 0.2], [-2.8, high]]) b.beam(p.steel, at(u0, y, out), at(u1, y, out), 0.14);
  for (let u = u0; u <= u1; u += 1.45) b.beam(p.steel, at(u, high - 0.68, 1.7), at(u, high + 0.02, -2.8), 0.07, 0.12);
  for (let u = 0.6; u < u1; u += 6.2) {
    b.beam(p.steel, at(u, STEEL_TOP, -0.5), at(u, high - 0.35, -0.5), 0.14);
    b.beam(p.steel, at(u, high - 2, -0.5), at(u, high - 0.6, 1.6), 0.09);
  }
  for (const out of [1.7, -1.2, -4.1, -7]) b.beam(p.steel, at(u0, STEEL_TOP - 1.4, out), at(u0, high - (out > 0 ? 0.7 : 0.1), out), 0.12);
  for (const y of [STEEL_TOP - 1.4, STEEL_TOP + 1.2, STEEL_TOP + 3.8, high - 0.1]) {
    b.beam(p.steel, at(u0, y, 1.7), at(u0, y, -7), 0.1);
    for (const out of [1.7, -7]) b.beam(p.steel, at(u0, y, out), at(0.8, y, out > 0 ? -0.3 : out), 0.1);
  }
  b.solidWalls(inset(white, SKIN), low, top);
  b.solidWalls(lobby, low, FLOOR + 0.6);
  b.solidWalls(inset(steel, SKIN), FLOOR + 0.6, STEEL_TOP);
  b.solidWalls(upper, STEEL_TOP - 0.3, top - 0.6);
  b.solidRoof(inset(white, 0.2), top - 0.2);
  b.solidRoof(inset(steel, 0.2), STEEL_TOP - 0.25);
  return b.finish();
};
