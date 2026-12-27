import * as THREE from 'three';
import { OCEAN_Y } from '../../terrain';
import type { DistrictMaterials, FacadeEdge, PlanPoint } from '../facadeKit';
import { healthPalette } from '../health/palette';
import type { Site, Vec3 } from '../sio/kit';

/** Metres above sea level at world y = 0. Site takes heights above sea level, this folder thinks in world y. */
export const UP = -OCEAN_Y;
export type Mat = THREE.Material;

/** Wall run from a to b. Walk it with the building on the left hand in plan (west to east along a south wall). */
export function run(a: PlanPoint, b: PlanPoint): FacadeEdge {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]), dir: PlanPoint = [(b[0] - a[0]) / length, (b[1] - a[1]) / length], normal: PlanPoint = [-dir[1], dir[0]];
  return { index: 0, a, b, length, dir, normal, yaw: Math.atan2(normal[0], normal[1]) };
}

const cache = new WeakMap<DistrictMaterials, ReturnType<typeof make>>();

/** Perforated sheet seen from outside: a tone up close, a haze from afar. Holes are drawn in the alpha. */
function perforated(color: number, opacity: number) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.25, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSheet;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvSheet = uv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSheet;')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
      {
        // uv is in metres. Rows of round holes 5 cm apart, every other row shifted.
        vec2 q = vSheet / 0.05; q.x += 0.5 * mod(floor(q.y), 2.0);
        float width = max(fwidth(q.x), fwidth(q.y)), seen = 1.0 - smoothstep(0.35, 0.9, width);
        float hole = 1.0 - smoothstep(0.3 - width, 0.34 + width, length(fract(q) - 0.5));
        diffuseColor.a = mix(diffuseColor.a, mix(0.92, 0.04, hole), seen);
      }`);
  };
  material.customProgramCacheKey = () => 'triton-veil';
  return material;
}

function make(m: DistrictMaterials) {
  const p = healthPalette(m);
  const silver = new THREE.MeshStandardMaterial({ color: 0xccccca, roughness: 0.34, metalness: 0.55, envMap: p.glassBlue.envMap, envMapIntensity: 0.9 });
  return {
    ...p, silver,
    roofWhite: m.plain(0xf1f1ed, 0.85), bench: m.plain(0x6f6052, 0.85), joint: m.plain(0x94928c, 0.6, 0.2), cream: m.masonry(0xf3e7d0), steelCream: m.plain(0xf0e2c6, 0.6), wallTan: m.masonry(0xdcbd97), slab: m.masonry(0xd3cbbd),
    grey: m.masonry(0xbdb9b0), blackPanel: m.plain(0x4a4f54, 0.5, 0.25), blackRib: m.plain(0x25282b, 0.5, 0.3), mullion: m.plain(0x2a3034, 0.5, 0.25), warmWood: m.plain(0xa8623a, 0.65),
    lamp: m.glass(0xf6ecd4, 0xffdf9e), hazard: m.plain(0xf0c022, 0.6), sky: m.plain(0x4aa7c4, 0.6), veilSteel: m.plain(0xb9b3a6, 0.5, 0.25),
    veilSheet: perforated(0xcbc4b6, 0.4), roofSheet: perforated(0xc4c6c6, 0.72), clay: m.plain(0xe07a35, 0.65),
  };
}
export type TritonPalette = ReturnType<typeof make>;
export function palette(m: DistrictMaterials): TritonPalette {
  let made = cache.get(m);
  if (!made) cache.set(m, made = make(m));
  return made;
}

export interface Curtain {
  glass: Mat; frame: Mat;
  /** Mullion spacing, how far mullions stand out, and heights of the cross bars. */
  pane?: number; fin?: number; bars?: readonly number[]; width?: number; sheet?: boolean;
}
/** Flat glass wall on an edge, between two heights in metres above sea level. */
export function curtain(s: Site, e: FacadeEdge, u0: number, u1: number, y0: number, y1: number, o: Curtain) {
  const n = Math.max(1, Math.round((u1 - u0) / (o.pane ?? 1.5))), fin = o.fin ?? 0.1, w = o.width ?? 0.07;
  if (o.sheet !== false) s.onEdge(o.glass, e, u0, u1, y0, y1, -0.12, 0.12);
  for (let i = 0; i <= n; i++) { const u = Math.min(u1 - w / 2, Math.max(u0 + w / 2, u0 + (u1 - u0) * i / n)); s.onEdge(o.frame, e, u - w / 2, u + w / 2, y0, y1, 0, fin); }
  for (const y of o.bars ?? []) if (y > y0 - 0.01 && y < y1 + 0.01) s.onEdge(o.frame, e, u0, u1, y - 0.04, y + 0.04, 0, Math.min(fin, 0.08));
}

/** Part of an upright cylinder. Angles are measured from south towards east. uv is in metres. */
export function drum(s: Site, m: Mat, c: PlanPoint, r: number, y0: number, y1: number, a0: number, a1: number, segments = Math.max(3, Math.ceil((a1 - a0) / 0.13))) {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, segments, 1, true, a0, a1 - a0).translate(c[0], (y0 + y1) / 2, c[1]), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * (a1 - a0), uv.getY(i) * (y1 - y0));
  s.solid(m, g);
}
export const onCircle = (c: PlanPoint, r: number, a: number): PlanPoint => [c[0] + Math.sin(a) * r, c[1] + Math.cos(a) * r];
export const circle = (c: PlanPoint, r: number, n = 48) => Array.from({ length: n }, (_, i) => onCircle(c, r, i / n * Math.PI * 2));

/** Horizontal glulam or steel member between two plan points at one height (underside y). */
export const tie = (s: Site, m: Mat, a: PlanPoint, b: PlanPoint, y: number, w: number, h: number) => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  s.box(m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y, y + h, d, w, Math.atan2(-(b[1] - a[1]), b[0] - a[0]));
};

/** Air handler with its duct, for the screened roof yards. */
export function airHandler(s: Site, p: TritonPalette, at: (u: number, v: number) => PlanPoint, yaw: number, y: number, w: number, d: number) {
  const [x, z] = at(0, 0), [dx, dz] = at(w * 0.72, 0), [bx, bz] = at(-w * 0.85, d * 0.2);
  s.box(p.dark, x, z, y, y + 0.2, w * 0.95, d * 0.9, yaw);
  s.box(p.precast, x, z, y + 0.2, y + 2.3, w, d, yaw);
  for (let i = 0; i < 5; i++) { const [lx, lz] = at(w * (-0.4 + i * 0.2), d / 2); s.box(p.unit, lx, lz, y + 0.4, y + 2.1, w * 0.02, 0.06, yaw); }
  s.box(p.unit, dx, dz, y + 0.5, y + 1.5, w * 0.5, d * 0.45, yaw);
  s.box(p.white, bx, bz, y, y + 1.9, w * 0.4, d * 0.6, yaw);
}

/** Lettering set on a wall: `size` is the height of the capitals. */
export function letters(s: Site, value: string, e: FacadeEdge, u: number, y: number, size: number, color: string, out = 0.08, font = '700 100px "Helvetica Neue", Arial, sans-serif') {
  const n = out, x = e.a[0] + e.dir[0] * u + e.normal[0] * n, z = e.a[1] + e.dir[1] * u + e.normal[1] * n;
  s.text(value, x, y, z, e.yaw, size * 1.8, color, font);
}

/** Textured panel standing on a wall. */
export function picture(s: Site, material: Mat, origin: { x: number; y: number; z: number }, e: FacadeEdge, u0: number, u1: number, y0: number, y1: number, out: number) {
  const u = (u0 + u1) / 2, mesh = new THREE.Mesh(new THREE.PlaneGeometry(u1 - u0, y1 - y0), material);
  mesh.position.set(e.a[0] + e.dir[0] * u + e.normal[0] * out - origin.x, (y0 + y1) / 2 - origin.y, e.a[1] + e.dir[1] * u + e.normal[1] * out - origin.z);
  mesh.rotation.y = e.yaw;
  s.batch.add(mesh);
}

export function canvasMap(width: number, height: number, draw: (pen: CanvasRenderingContext2D) => void): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const pen = canvas.getContext('2d');
  if (!pen) return null;
  draw(pen);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
export const lift = ([x, y, z]: Vec3): Vec3 => [x, y + UP, z];
