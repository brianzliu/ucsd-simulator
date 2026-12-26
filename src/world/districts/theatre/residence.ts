import type * as THREE from 'three';
import type { FacadeEdge, PlanPoint } from '../facadeKit';
import { offsetRing, type Build, type Ring } from '../health/kit';
import { rail, tones } from './kit';

export interface Skin {
  wall: THREE.Material;
  /** Colours of the window stacks, lowest band first. */
  accents: readonly THREE.Material[];
  /** Window stack spacing and glazed width. */
  bay: number;
  slot: number;
  /** Storeys before the stacks jump sideways, and how far they jump. */
  band: number;
  shift: number;
  /** Projection of the jambs either side of a stack; the towers have deep pale fins. */
  jamb: number;
  jambMat?: THREE.Material;
  /** Only every other stack takes the accent; the rest are pale grey. */
  sparse?: boolean;
  /** Moulding at every band line. */
  line?: THREE.Material;
}

interface Upper {
  y0: number; top: number; floors: number; skin: Skin; glass?: THREE.Material;
  /** Points near walls that are curtain wall, open balconies, or hidden by a neighbour. */
  curtain?: Ring; balcony?: Ring; hidden?: Ring; blank?: Ring;
}

const nearest = (b: Build, ring: Ring, points: Ring = []) => new Set(points.map(([x, z]) => b.face(ring, x, z).index));

/** Student-room storeys: panels with stacks of windows that step sideways every few floors. */
function rooms(b: Build, e: FacadeEdge, y0: number, storey: number, floors: number, s: Skin) {
  const plain = tones(b).joint, depth = 0.26, n = Math.max(1, Math.round((e.length - 1.2) / s.bay)), pitch = (e.length - 1.2) / n;
  for (let f = 0, k = 0; f < floors; f += s.band, k++) {
    const lo = y0 + f * storey, hi = y0 + Math.min(floors, f + s.band) * storey, tint = s.accents[Math.min(k, s.accents.length - 1)];
    const starts = Array.from({ length: n }, (_, i) => 0.6 + i * pitch + (pitch - s.slot) / 2 + (k % 2 ? 0.5 : -0.5) * s.shift);
    let u = -depth;
    for (const a of [...starts, e.length + depth]) {
      b.on(s.wall, e, u, Math.min(a, e.length + depth), lo, hi, 0, depth);
      u = a + s.slot;
    }
    starts.forEach((a, i) => {
      const accent = s.sparse && (i + k) % 2 ? plain : tint;
      for (let j = f; j < Math.min(floors, f + s.band); j++) b.on(accent, e, a, a + s.slot, y0 + j * storey, y0 + j * storey + 0.95, 0, depth * 0.7);
      for (const v of [a - 0.07, a + s.slot - 0.07]) b.on(s.jambMat ?? accent, e, v, v + 0.14, lo, hi, 0, depth + s.jamb);
      b.on(b.p.dark, e, a + s.slot * 0.62, a + s.slot * 0.62 + 0.06, lo, hi, 0, 0.1);
    });
    if (s.line) b.clad(s.line, e, lo - 0.12, lo + 0.12, 0, e.length, depth + 0.24);
  }
}

/** Curtain wall with a dark slab edge at every storey. */
function curtain(b: Build, e: FacadeEdge, y0: number, storey: number, floors: number) {
  for (let j = 0; j <= floors; j++) b.clad(tones(b).panel, e, y0 + j * storey - 0.25, y0 + j * storey + 0.3, 0, e.length, 0.1);
  b.uprights(b.p.dark, e, y0, y0 + floors * storey, 1.5, 0.08, 0.16);
}

function balconies(b: Build, e: FacadeEdge, y0: number, storey: number, floors: number) {
  for (let j = 0; j < floors; j++) {
    const y = y0 + j * storey;
    b.on(b.p.white, e, -0.2, e.length + 0.2, y - 0.28, y, 0, 1.6);
    rail(b, b.p.rail, e, y, 1.5);
  }
  const [x, z] = b.at(e, e.length / 2, 1.2);
  b.cylinder(b.p.white, x, z, y0, y0 + floors * storey, 0.32);
}

/** Room storeys over a plan ring, from the soffit up to the parapet. */
export function upper(b: Build, ring: Ring, o: Upper) {
  const p = b.p, t = tones(b), storey = (o.top - 0.9 - o.y0) / o.floors;
  b.prism(p.roofWhite, o.glass ?? p.glassDark, ring, o.y0 - 0.5, o.top - 0.8);
  b.blockRing(ring, o.y0 - 0.5, o.top);
  const [glazed, open, hidden, blank] = [o.curtain, o.balcony, o.hidden, o.blank].map((points) => nearest(b, ring, points));
  for (const e of b.edges(ring)) {
    if (hidden.has(e.index)) continue;
    b.clad(o.skin.wall, e, o.top - 0.9, o.top, 0, e.length, 0.26);
    b.clad(p.frame, e, o.top, o.top + 0.08, 0, e.length, 0.34, -0.06);
    b.clad(t.panel, e, o.y0 - 0.5, o.y0, 0, e.length, 0.2);
    if (open.has(e.index)) balconies(b, e, o.y0, storey, o.floors);
    else if (glazed.has(e.index)) curtain(b, e, o.y0, storey, o.floors);
    else if (blank.has(e.index) || e.length < 4) b.clad(o.skin.wall, e, o.y0, o.top - 0.9, 0, e.length, 0.26);
    else rooms(b, e, o.y0, storey, o.floors, o.skin);
  }
}

/** Recessed ground floor of pale block and glass behind round columns. */
export function groundFloor(b: Build, ring: Ring, soffit: number, inset = 1.8, columns = true) {
  const p = b.p, t = tones(b), inner = offsetRing(ring, -inset), foot = b.body(p.glassDark, inner, soffit);
  for (const e of b.edges(inner)) {
    const g = Math.max(b.ground(...e.a), b.ground(...e.b));
    b.openings(t.blockPale, e, foot, soffit, { rows: [[g + 0.35, Math.min(soffit - 0.5, g + 3.8)]], bay: 6.4, pier: 2, end: 1.4, lites: 3, frame: p.dark, depth: 0.2 });
  }
  if (columns) for (const e of b.edges(offsetRing(ring, -0.6))) {
    const n = Math.max(1, Math.round(e.length / 6.6));
    for (let i = 0; i < n; i++) {
      const [x, z] = b.at(e, e.length * i / n), g = b.ground(x, z);
      b.cylinder(p.concretePale, x, z, g - 0.8, soffit, 0.32);
      b.collide(x, z, g - 0.8, soffit, 0.56, 0.56);
    }
  }
}

/** Single-storey podium: pale block and glass under an oversailing dark roof. */
export function podium(b: Build, ring: Ring, top: number, o: { overhang?: number; near?: readonly PlanPoint[]; solid?: boolean } = {}) {
  const { overhang = 1 } = o, p = b.p, t = tones(b), foot = b.body(o.solid ? t.blockPale : p.glassDark, ring, top - 0.6, { roof: t.darkRoof });
  const open = o.near && new Set(o.near.map(([x, z]) => b.face(ring, x, z).index));
  if (overhang) b.prism(t.darkRoof, t.panel, offsetRing(ring, overhang), top - 0.55, top);
  else for (const e of b.edges(ring)) b.clad(t.blockPale, e, top - 0.7, top + 0.1, 0, e.length, 0.25);
  if (o.solid) return;
  for (const e of b.edges(ring)) {
    const g = Math.max(b.ground(...b.at(e, 0, 1)), b.ground(...b.at(e, e.length, 1)));
    if (open && !open.has(e.index)) b.clad(t.blockPale, e, foot, top - 0.5, 0, e.length, 0.22);
    else b.openings(t.blockPale, e, foot, top - 0.55, { rows: [[g + 0.3, Math.max(g + 1.2, Math.min(top - 1.1, g + 4))]], bay: 7.2, pier: 1.8, end: 1.4, lites: 4, frame: p.dark, depth: 0.22 });
  }
}

/** Stair and lift overruns on the roof. */
export function overrun(b: Build, mat: THREE.Material, ring: Ring, y: number, top: number) {
  b.prism(b.p.roofWhite, mat, ring, y, top);
}
