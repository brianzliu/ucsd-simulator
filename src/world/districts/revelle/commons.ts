import * as THREE from 'three';
import type { FacadeBuilder } from '../facadeKit';
import { palette } from './palette';
import { bays, Site, type Rect, type Side } from './site';

/** Greyscale breaking-wave supergraphic beside the 64 Degrees door (abstracted, no photograph used). */
function waveMural(width: number, height: number): THREE.Mesh | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 288;
  const c = canvas.getContext('2d');
  if (!c) return null;
  const sky = c.createLinearGradient(0, 0, 0, 288);
  sky.addColorStop(0, '#6d6f74');
  sky.addColorStop(0.55, '#b9bbbe');
  sky.addColorStop(1, '#57595e');
  c.fillStyle = sky;
  c.fillRect(0, 0, 768, 288);
  for (let i = 0; i < 70; i++) { // curling face of the wave, light spray over dark water
    const t = i / 70;
    c.strokeStyle = i % 3 ? `rgba(${40 + 150 * t},${42 + 150 * t},${48 + 150 * t},0.75)` : 'rgba(240,240,242,0.7)';
    c.lineWidth = 2 + 4 * ((i * 7) % 5) / 5;
    c.beginPath();
    c.moveTo(60 + 60 * t, 288);
    c.bezierCurveTo(200 + 150 * t, 250 - 40 * t, 330 + 120 * t, 40 + 110 * t, 768, 10 + 190 * t);
    c.stroke();
  }
  for (let i = 0; i < 260; i++) {
    const a = i * 2.399, r = 4 + (i * 13) % 26;
    c.fillStyle = `rgba(245,246,248,${0.12 + ((i * 17) % 40) / 100})`;
    c.beginPath();
    c.arc(170 + 120 * Math.cos(a) * ((i % 17) / 17), 190 + 70 * Math.sin(a) * ((i % 11) / 11), r / 2, 0, 7);
    c.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map, roughness: 0.5 }));
}

/** Deep tan fascia over recessed glazing: the 1966 dining commons language shared by all three buildings. */
function pavilion(s: Site, p: ReturnType<typeof palette>, rect: Rect, ground: number, roof: number, fascia: number,
  open: Partial<Record<Side, number>>, pitch = 4.6) {
  const [x0, x1, z0, z1] = rect;
  const soffit = roof - fascia;
  const inner: Rect = [x0 + (open.w ?? 0.4), x1 - (open.e ?? 0.4), z0 + (open.n ?? 0.4), z1 - (open.s ?? 0.4)];
  s.box(p.tan, rect, soffit, roof);
  s.box(p.white, [x0 + 0.3, x1 - 0.3, z0 + 0.3, z1 - 0.3], roof - 0.1, roof + 0.04);
  s.box(p.cream, [x0 + 0.1, x1 - 0.1, z0 + 0.1, z1 - 0.1], soffit - 0.08, soffit);
  s.box(p.darkGlass, inner, ground - 1.5, soffit);
  for (const side of ['n', 's', 'e', 'w'] as const) {
    const outer = s.faces(rect)[side], e = s.faces(inner)[side];
    for (const [u] of bays(outer.length, 4)) s.on(p.aggregate, outer, u - 0.015, u + 0.015, soffit, roof, 0, 0.012);
    if (roof - ground > 7) s.on(p.tan, e, 0, e.length, ground + 3.2, soffit, 0, 0.2); // solid band above the shopfront
    s.on(p.concrete, e, 0, e.length, ground - 1.5, ground + 0.45, 0, 0.2);
    for (const [u0, u1] of bays(e.length, pitch)) {
      s.on(p.tan, e, u0, u0 + 0.45, ground, soffit, 0, 0.3);
      s.on(p.frame, e, (u0 + u1) / 2, (u0 + u1) / 2 + 0.07, ground, Math.min(soffit, ground + 3.2), 0, 0.1);
    }
  }
  s.solid(inner, ground - 3, roof);
  return inner;
}

/** 64 Degrees dining hall, 9.2 m to the roof (lidar). East mural and south patio front from photographs. */
export const sixtyFourDegrees: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  const rect: Rect = [-425, -395.4, 696, 729.8];
  const inner = pavilion(s, p, rect, 13.55, 23.2, 2.3, { s: 5, e: 2.6, n: 2.4, w: 0.6 });
  for (const x of [-421.5, -412.8, -404.2, -397]) {
    s.column(p.tan, x, 727.6, 0.6, 12.5, 20.9);
    s.solid([x - 0.6, x + 0.6, 727, 728.2], 12, 20.9);
  }
  const east = s.faces(inner).e, at = (z: number) => inner[3] - z;
  const mural = waveMural(18.5, 6.6);
  if (mural) {
    mural.position.set(inner[1] + 0.42 - context.origin.x, 17.2 - context.baseY, 714.5 - context.origin.z);
    mural.rotation.y = Math.PI / 2;
    s.batch.add(mural);
  }
  s.on(p.dark, east, at(723.9), at(705.1), 13.8, 20.6, 0.2, 0.2);
  s.on(p.cream, east, at(709.6), at(705.1), 13.8, 16.4, 0.4, 0.08);
  s.sign('64°', east, at(707.3), 15.1, 2, '#e0a820', 0.5, '800');
  s.on(p.dark, east, at(703.8), at(701), 13.4, 16.3, 0.2, 0.08);
  for (const z of [703.6, 702.4, 701.2]) s.on(p.aluminium, east, at(z), at(z) + 0.1, 13.4, 16.3, 0.28, 0.05);
  // Patio side: big yellow sign and the dark mesh awning on struts.
  s.sign('64°', s.face('s', 729.8, rect[0], rect[1]), 9.4, 19.9, 2.6, '#e0a820', 0.15, '800');
  s.beam(p.dark, [-403, 20.2, 726], [-403, 17.3, 731.6], 14.5, 0.06);
  for (const x of [-410, -406.5, -403, -399.5, -396]) {
    s.beam(p.frame, [x, 17.2, 731.5], [x, 16.7, 725.2], 0.08, 0.08);
    s.beam(p.frame, [x, 16.7, 725.2], [x, 18.7, 729], 0.06, 0.06);
  }
  return { colliders: s.finish() };
};

/** Revelle Commons kitchens and conference rooms: a low flat roof at 19.2 m with a small light court. */
export const revelleCommons: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  pavilion(s, p, [-471, -425.3, 701.5, 745.3], 13.4, 19.2, 1.5, { s: 2.6, w: 0.8, n: 0.4, e: 0.4 });
  s.box(p.cream, [-466, -427, 745.3, 748], 16.7, 17);
  for (let x = -464; x < -427; x += 7) s.box(p.cream, [x, x + 0.3, 747.4, 747.7], 12.5, 16.7);
  s.box(p.dark, [-457.5, -448, 726.5, 735.5], 19.2, 19.27); // light court, seen from above
  s.box(p.aluminium, [-453.5, -449, 708, 719], 19.2, 21);
  s.box(p.roof, [-463, -454.5, 704, 722], 19.2, 20.1);
  s.box(p.roof, [-441, -437, 703, 724], 19.2, 20.6);
  return { colliders: s.finish() };
};

export const sixtyFourNorth: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  pavilion(s, p, [-442.6, -424.6, 680.5, 701.6], 13.5, 19.2, 1.5, { e: 2.4, w: 0.5, n: 1.8 });
  s.sign('64 North', s.face('e', -424.6, 680.5, 701.6), 10.5, 18.45, 0.7, '#e0a820', 0.05, '700');
  return { colliders: s.finish() };
};
