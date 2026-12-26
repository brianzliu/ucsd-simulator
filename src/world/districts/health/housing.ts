import type * as THREE from 'three';
import type { FacadeBuilder, FacadeEdge } from '../facadeKit';
import { Build, footprint, offsetRing } from './kit';

const hash = (n: number) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

/** Two-light window with a pale panel beside it. */
function window(b: Build, e: FacadeEdge, u: number, y: number, w: number, h: number, out: number, panel?: THREE.Material) {
  const p = b.p;
  b.on(p.glassDark, e, u, u + w, y, y + h, out, 0.05);
  b.on(p.white, e, u + w * 0.5 - 0.04, u + w * 0.5 + 0.04, y, y + h, out + 0.04, 0.04);
  b.on(p.white, e, u - 0.07, u + w + 0.07, y - 0.09, y, out, 0.1);
  if (panel) b.on(panel, e, u + w, u + w + 0.7, y - 0.4, y + h + 0.4, out, 0.05);
}

/** One Miramar Street: four storeys of ochre, brown and grey siding on split-face block. */
const miramar = (roof: number): FacadeBuilder => (context) => {
  const b = new Build(context), p = b.p, ring = footprint(context), storey = 3.05;
  const foot = b.body(p.ochre, ring, roof - 0.35), ground = roof - 0.4 - storey * 4;
  const sidings = [p.ochre, p.siding, p.ochre, p.greySiding, p.rust];
  for (const e of b.edges(ring)) {
    if (e.length < 1.5) continue;
    const n = Math.max(1, Math.round(e.length / 4.4)), w = e.length / n, seed = Math.round(e.a[0] * 3 + e.a[1] * 7);
    for (let i = 0; i < n; i++) {
      const u = i * w, pick = Math.floor(hash(seed + i) * 5), out = pick === 1 || pick === 3 ? 0.4 : 0.12;
      const balcony = w > 3.6 && hash(seed + i * 5 + 2) > 0.7;
      b.on(p.stone, e, u, u + w, foot, ground + (hash(seed + i * 3) > 0.5 ? storey : 1.1), 0, out + 0.05);
      b.on(sidings[pick], e, u, u + w, ground + 1.1, roof - 0.35, 0, out);
      if (i % 2) b.on(sidings[(pick + 1) % 5], e, u, u + w, ground + storey * 2, ground + storey * 3, 0, out + 0.03);
      for (let f = 0; f < 4; f++) {
        const y = ground + f * storey, base = out + 0.04;
        if (y + 2.4 < b.ground(...(b.at(e, u + w / 2, 1) as [number, number]))) continue;
        if (balcony && f) {
          b.on(p.glassDark, e, u + 0.7, u + w - 0.7, y + 0.1, y + 2.3, base, 0.05);
          b.on(p.concretePale, e, u + 0.3, u + w - 0.3, y - 0.12, y + 0.06, out, 1.6);
          b.on(p.rail, e, u + 0.3, u + w - 0.3, y + 1.02, y + 1.09, out + 1.52, 0.06);
          b.uprights(p.rail, e, y, y + 1.05, 0.22, 0.03, 0.03, out + 1.53, u + 0.35, u + w - 0.35);
        } else {
          window(b, e, u + w * 0.2, y + 0.75, 1.1, 1.6, base, p.white);
          if (w > 3.9) window(b, e, u + w * 0.66, y + 0.75, 0.9, 1.6, base);
        }
      }
    }
  }
  b.prism(p.roofWhite, p.steel, offsetRing(ring, 0.75), roof - 0.35, roof);
  return b.done();
};

/** Nuevo West: white panel towers with green reveals above a charcoal ground floor. */
const nuevo = (top: number, floors: number): FacadeBuilder => (context) => {
  const b = new Build(context), p = b.p, ring = footprint(context), foot = b.body(p.panel, ring, top);
  const base = Math.max(foot + 0.8, b.ground(context.origin.x, context.origin.z)), first = base + 4, storey = (top - 0.6 - first) / (floors - 1);
  for (const [k, e] of b.edges(ring).entries()) {
    b.clad(p.charcoal, e, foot, first, 0, e.length, 0.06);
    b.clad(p.panel, e, top - 0.2, top + 0.8, 0, e.length, 0.16);
    if (e.length < 3) { if (k % 3 === 0) b.on(p.lime, e, 0, e.length, first, top + 0.4, 0, 0.12); continue; }
    const glazed = e.length > 6 && e.length < 14;
    const n = Math.max(1, Math.round(e.length / 4.6)), w = e.length / n;
    for (let i = 0; i < n; i++) {
      const u = i * w, accent = n > 4 && i % 5 === 2;
      if (accent) b.on(k % 2 ? p.lime : p.leaf, e, u - 0.5, u + 0.5, first, top + 0.3, 0, 0.24);
      if (i % 2) b.on(p.panel, e, u, u + w, first, top - 0.2, 0, 0.18);
      const out = i % 2 ? 0.18 : 0.02;
      b.on(p.glassDark, e, u + w * 0.3, u + w * 0.3 + 1.4, base + 0.9, base + 2.8, 0.06, 0.05);
      for (let f = 0; f < floors - 1; f++) {
        const y = first + f * storey;
        if (glazed && i === 0) b.on(p.glassBlue, e, u + 0.5, u + w - 0.6, y + 0.1, y + storey - 0.35, 0, 0.12);
        else for (const at of [0.2, 0.62]) window(b, e, u + w * at, y + 0.8, 0.95, 1.5, out);
      }
      b.on(p.block, e, u - 0.02, u + 0.02, first, top, out, 0.02);
    }
    for (let f = 1; f < floors - 1; f += 2) b.on(p.block, e, 0, e.length, first + f * storey - 0.02, first + f * storey + 0.02, 0.02, 0.18);
  }
  b.prism(p.roof, p.roof, offsetRing(ring, -2.2), top, top + 0.1);
  const [long] = [...b.edges(ring)].sort((s, t) => t.length - s.length);
  for (let i = 1; i < 5; i++) { const [x, z] = b.at(long, long.length * i / 5, -7); b.box(p.unit, x, z, top, top + 1.8, 4, 3, long.yaw); }
  return b.done();
};

export const housing: Record<string, FacadeBuilder> = {
  osm_one_miramar_street_building_4_234850952: miramar(1.6),
  osm_one_miramar_street_building_3_234850944: miramar(0.7),
  osm_one_miramar_street_building_2_234850789: miramar(-0.7),
  osm_one_miramar_street_building_1_234850739: miramar(-0.4),
  osm_brisa_605106219: nuevo(13.4, 7),
  osm_viento_605106218: nuevo(28, 12),
};

