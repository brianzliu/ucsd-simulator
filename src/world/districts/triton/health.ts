import * as THREE from 'three';
import type { FacadeBuilder, FacadeEdge, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { Frame, Site, offsetRing, type Vec3 } from '../sio/kit';
import { along, doors, openStair, sconce } from '../central/shell';
import { airHandler, canvasMap, curtain, letters, palette, picture, run, UP, type Mat, type TritonPalette } from './kit';

const GRADE = -0.9;
const y = (h: number) => UP + GRADE + h;
const LEVELS = [4.3, 8.4, 12.5, 16.6] as const;
const BODY: PlanPoint[] = [[93.3, 332.6], [116.6, 329], [120.6, 355.5], [124.1, 355], [129.8, 391.6], [96.3, 396.8], [90.7, 360.9], [97.3, 359.9]];
/** Runs north along the plaza front; t is the distance out from the glass. */
const FRONT = new Frame(129.8, 391.6, 124.1 - 129.8, 355 - 391.6);
const COLUMNS = [0.4, 9.45, 18.5, 27.55, 36.6] as const, OUT = 5.4, DECK = 2.3;

/** Concrete grid with a deep glazed bay in every opening. */
function grid(s: Site, p: TritonPalette, e: FacadeEdge, bays: number, foot: number) {
  const pitch = e.length / bays, tops = [foot, ...LEVELS.map(y)];
  for (let i = 0; i <= bays; i++) { const u = Math.min(e.length - 0.32, Math.max(0.32, pitch * i)); s.onEdge(p.cream, e, u - 0.32, u + 0.32, foot, y(LEVELS[3] + 0.35), -0.6, 0.6); }
  LEVELS.forEach((h, k) => s.onEdge(p.cream, e, 0, e.length, y(h - (k === 3 ? 0.35 : 0.3)), y(h + 0.35), -0.6, 0.6));
  for (let i = 0; i < bays; i++) for (let k = 0; k < 4; k++) {
    const u0 = pitch * i + 0.32, u1 = pitch * (i + 1) - 0.32, low = k ? tops[k] + 0.35 : y(0), high = tops[k + 1] - 0.3;
    for (const t of [0, 1 / 3, 2 / 3, 1]) { const u = u0 + 0.05 + (u1 - u0 - 0.1) * t; s.onEdge(p.mullion, e, u - 0.05, u + 0.05, low, high, -0.56, 0.14); }
    for (const v of [low + 0.05, low + (high - low) * 0.3, high - 0.05]) s.onEdge(p.mullion, e, u0, u1, v - 0.04, v + 0.04, -0.56, 0.12);
  }
  s.onEdge(p.cream, e, 0, e.length, foot, y(0.12), -0.6, 0.6);
}

let screens: THREE.MeshStandardMaterial[] | undefined;
/** The two video walls. The pictures are our own, in the colours of the photographed idle screen. */
function screenMaterials(): THREE.MeshStandardMaterial[] {
  return screens ??= [0, 1].map((k) => {
    const map = canvasMap(512, 288, (pen) => {
      const sky = pen.createLinearGradient(0, 0, 512, 288);
      sky.addColorStop(0, k ? '#6f6f8c' : '#7a6f86'); sky.addColorStop(0.45, '#6b7887'); sky.addColorStop(1, k ? '#58a3bd' : '#5b93ad');
      pen.fillStyle = sky; pen.fillRect(0, 0, 512, 288);
      const disc = (x: number, z: number, r: number, from: string, to: string) => { const g = pen.createLinearGradient(x - r, z - r, x + r, z + r); g.addColorStop(0, from); g.addColorStop(1, to); pen.fillStyle = g; pen.beginPath(); pen.arc(x, z, r, 0, 7); pen.fill(); };
      if (k) { disc(330, 170, 105, '#58c3de', '#4f8fb5'); disc(240, 60, 44, '#ef9a4e', '#9a62c4'); } else { disc(70, 40, 125, '#f2a94a', '#9b6cb4'); disc(165, 130, 62, '#54bfe0', '#4d9cc4'); disc(480, 170, 50, '#8b5fb0', '#6f7f9c'); }
      pen.strokeStyle = 'rgba(214,190,96,0.55)'; pen.lineWidth = 2; pen.strokeRect(250 - k * 170, 90, 180, 130);
    });
    return new THREE.MeshStandardMaterial({ color: map ? 0xffffff : 0x6b7887, map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: map ? 0.1 : 0, roughness: 0.4 });
  });
}

export const health: FacadeBuilder = (context) => {
  const s = Site.facade(context), p = palette(s.m), ring = orientRing(BODY), foot = UP + Math.min(-1.7, context.lowestGround(context.rings[0]) + context.baseY - 0.6);
  const plaza = (e: FacadeEdge) => e.length > 30 && e.normal[0] > 0.9, at = FRONT.at.bind(FRONT), yaw = FRONT.yaw;
  s.prism(p.glassNavy, offsetRing(ring, -0.5), foot, y(LEVELS[3]));
  for (const e of edgesOf(ring)) if (!plaza(e)) grid(s, p, e, Math.max(1, Math.round(e.length / 6)), foot);
  s.collideRing(ring, foot, y(LEVELS[3] + 0.4));

  // Roof: white membrane with a railed edge and a tall perforated screen round the plant.
  s.prism(p.roofWhite, offsetRing(ring, -0.3), y(16.5), y(16.7));
  s.deck(ring, y(16.2), y(16.7), 3);
  s.rail([...ring, ring[0]].map(([x, z]): Vec3 => [x + (110 - x) * 0.03, y(16.9), z + (363 - z) * 0.02]), p.rail, { rails: 2, spacing: 2.4, collide: false });
  FRONT.box(s, p.brownRoof, 0, FRONT_LENGTH, -3.2, -0.3, y(16.7), y(16.78));
  const yard: PlanPoint[] = orientRing([[96.4, 342], [115.2, 339], [122.6, 386.3], [104, 389.3]]);
  for (const e of edgesOf(yard)) {
    s.onEdge(p.roofSheet, e, 0, e.length, y(17), y(20), -0.04, 0.08);
    const n = Math.round(e.length / 2.4);
    for (let i = 0; i <= n; i++) { const u = e.length * i / n; s.onEdge(p.rib, e, u - 0.05, u + 0.05, y(16.6), y(20.05), -0.16, 0.12); }
    for (const h of [17, 18.5, 20]) s.onEdge(p.rib, e, 0, e.length, y(h - 0.05), y(h + 0.05), -0.06, 0.12);
  }
  for (const [cx, cz] of [[108, 352.5], [106.5, 370]] as const) airHandler(s, p, (u, v) => [cx + u * 0.989 + v * 0.15, cz - u * 0.15 + v * 0.989], 0.15, y(16.7), 9.5, 3.6);
  s.box(p.white, 117.5, 370.5, y(16.7), y(19.6), 4.2, 6.4, 0.155);
  s.box(p.white, 114.6, 382, y(16.7), y(19.2), 7, 3.6, 0.155);

  // Plaza front: glass set back behind balconies and an open concrete frame.
  const face = run(at(0, 0), at(FRONT_LENGTH, 0)), L = FRONT_LENGTH;
  s.onEdge(p.glassNavy, face, 0, L, foot, y(LEVELS[3]), -0.5, 0.42);
  for (let k = 0; k < 4; k++) curtain(s, face, 0, L, y(k ? LEVELS[k - 1] : 0), y(LEVELS[k] - 0.4), { glass: p.glassDark, frame: p.mullion, pane: 1.55, fin: 0.12, bars: [y((k ? LEVELS[k - 1] : 0) + 1)], sheet: true });
  for (const h of LEVELS) s.onEdge(p.cream, face, 0, L, y(h - 0.45), y(h), -0.4, 0.55);
  // Yellow room dividers seen through the glass.
  for (const [u, k] of [[4, 1], [6.6, 2], [12.4, 2], [22, 1], [25, 2], [31, 2], [34.6, 1], [2.4, 2]] as const) s.onEdge(p.hazard, face, u, u + 1.1, y(LEVELS[k] + 0.5), y(LEVELS[k] + 2.9), -0.02, 0.03);

  for (const h of LEVELS) {
    const top = h === LEVELS[3];
    FRONT.box(s, p.cream, 0, L, OUT - 0.4, OUT + 0.4, y(h - 0.8), y(h));
    for (const c of COLUMNS) FRONT.box(s, p.cream, c - 0.3, c + 0.3, 0, OUT - 0.4, y(h - 0.7), y(h));
    if (top) continue;
    FRONT.box(s, p.slab, 0.1, L - 0.1, 0.1, DECK, y(h - 0.28), y(h), true, true);
  }
  for (const c of COLUMNS) {
    const [x, z] = at(c, OUT);
    s.box(p.cream, x, z, foot, y(LEVELS[3]), 0.8, 0.8, yaw, true);
    const e = run(at(c - 0.4, OUT + 0.4), at(c + 0.4, OUT + 0.4));
    sconce(s, p.dark, e, 0.4, y(2.9)); s.onEdge(p.lamp, e, 0.32, 0.48, y(2.84), y(2.9), 0.02, 0.12);
  }
  // Louvred shades under the beams of the end bays.
  for (const [a, b] of [[0.8, 9.05], [18.9, 27.15]] as const) for (const h of LEVELS) if (!(a > 10 && h === LEVELS[0])) for (let i = 0; i < 6; i++) FRONT.box(s, p.bronzeFrame, a, b, OUT - 1.7 + i * 0.22, OUT - 1.58 + i * 0.22, y(h - 0.12), y(h + 0.02));

  // Balcony rails, open where a flight arrives or leaves.
  const rail = (s0: number, t0: number, s1: number, t1: number, h: number) => s.rail([FRONT.p(s0, y(h), t0), FRONT.p(s1, y(h), t1)], p.rail, { infill: 'pickets', spacing: 1.8 });
  const [L2, L3, L4] = LEVELS;
  rail(0.2, DECK, 18.6, DECK, L2); rail(19.6, DECK, 35.6, DECK, L2);
  rail(0.2, DECK, 26.5, DECK, L3); rail(27.5, DECK, L - 0.2, DECK, L3);
  rail(0.2, DECK, 18.6, DECK, L4); rail(19.6, DECK, L - 0.2, DECK, L4);
  for (const h of [L2, L3, L4]) { rail(0.2, 0.2, 0.2, DECK, h); if (h !== L2) rail(L - 0.2, 0.2, L - 0.2, DECK, h); }

  // Outside stair: ground to second floor in the north bay, then up through the middle bay.
  const steel: Mat = p.rail, tread: Mat = p.slab;
  const flight = (s0: number, h0: number, s1: number, h1: number, t: number) => {
    openStair(s, tread, steel, FRONT.p(s0, y(h0), t), FRONT.p(s1, y(h1), t), 1.25);
    for (const side of [-0.66, 0.66]) s.rail([FRONT.p(s0, y(h0), t + side), FRONT.p(s1, y(h1), t + side)], steel, { infill: 'pickets', spacing: 1.5 });
  };
  const landing = (s0: number, s1: number, t1: number, h: number) => {
    FRONT.box(s, p.slab, s0, s1, DECK - 0.02, t1, y(h - 0.22), y(h), true, true);
    return t1;
  };
  flight(28.4, GROUND, 35.6, L2, 3.05); landing(35.6, L - 0.1, 3.75, L2);
  rail(35.7, 3.75, L - 0.1, 3.75, L2); rail(L - 0.1, 0.2, L - 0.1, 3.75, L2);
  flight(19.6, L2, 26.5, L3, 3.05); landing(18.5, 19.6, 3.75, L2); landing(26.5, 27.6, 4.98, L3);
  rail(18.5, 3.75, 19.5, 3.75, L2); rail(18.5, DECK, 18.5, 3.75, L2);
  rail(26.6, 4.98, 27.6, 4.98, L3); rail(27.6, DECK, 27.6, 4.98, L3);
  flight(26.5, L3, 19.6, L4, 4.3); landing(18.5, 19.6, 4.98, L4);
  rail(18.5, 4.98, 19.5, 4.98, L4); rail(18.5, DECK, 18.5, 4.98, L4); rail(19.6, DECK, 19.6, 3.6, L4);
  for (const h of [L2, L3, L4]) for (const u of h === L3 ? [23, 31] : [14, 33]) doors(s, p.dark, p.glassDark, face, u, y(h + 0.03), 1.8, 2.4, 0.05);

  // Entrance in the middle bay under a timber soffit.
  FRONT.box(s, p.warmWood, 18.9, 27.2, DECK + 0.02, OUT - 0.42, y(L2 - 0.62), y(L2 - 0.5));
  FRONT.box(s, p.warmWood, 18.9, 27.2, 0.6, DECK + 0.02, y(L2 - 0.42), y(L2 - 0.29));
  for (let i = 0; i < 4; i++) FRONT.box(s, p.lamp, 20 + i * 2, 20.2 + i * 2, 1.4, 1.6, y(L2 - 0.44), y(L2 - 0.41));
  const entry = along(face, 126.1, 367.6);
  doors(s, p.dark, p.glassDark, face, entry, y(0.03), 2.2, 2.5, 0.05);
  doors(s, p.dark, p.glassDark, face, entry + 2.6, y(0.03), 2.2, 2.5, 0.05);
  letters(s, 'TRITON\nHEALTH AND\nWELLNESS\nBUILDING', face, entry - 3.1, y(2), 0.2, '#e9ebea', 0.16);
  const beam = run(at(0, OUT + 0.4), at(L, OUT + 0.4));
  letters(s, 'UC San Diego Health', beam, 23, y(L2 - 0.4), 0.42, '#3a3f44', 0.02, '500 100px Georgia, "Times New Roman", serif');

  // Video walls on the frame.
  const base = { x: context.origin.x, y: UP + context.baseY, z: context.origin.z };
  for (const [k, a, b] of [[0, 9.2, 18.8], [1, 27.3, 36.9]] as const) {
    FRONT.box(s, p.dark, a, b, OUT + 0.42, OUT + 0.72, y(4.5), y(9.6), false);
    picture(s, screenMaterials()[k], base, beam, a + 0.08, b - 0.08, y(4.58), y(9.52), 0.335);
  }
  // Low graphics on the ground floor of the south bay.
  for (const [u, m] of [[1.6, p.pink], [4.2, p.white], [6.6, p.pink]] as const) s.onEdge(m, face, u, u + 1.9, y(0.5), y(2.8), 0.02, 0.03);
  // Dark louvres over the service notch on the west side.
  for (const e of edgesOf(ring)) if (Math.abs(e.length - 6.7) < 0.4 && e.normal[1] < -0.8) for (let i = 0; i < 22; i++) s.onEdge(p.blackRib, e, 0.7, e.length - 0.1, y(4.9 + i * 0.36), y(5.04 + i * 0.36), 0, 0.12);
  return s.finish();
};
const FRONT_LENGTH = Math.hypot(124.1 - 129.8, 355 - 391.6);
/** Paving under the frame lies about level with the floor. */
const GROUND = 0.06;
