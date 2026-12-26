import * as THREE from 'three';
import { orientRing, type DistrictMaterials, type PlanPoint } from '../facadeKit';
import type { DistrictLandscape } from '../index';
import { groundAsl, Site, turned, type Vec3 } from '../sio/kit';
import { hash } from './shared';

/** White market umbrellas and tents along Rupertus Walk and the trolley plaza, from the 2024 orthophoto. */
const UMBRELLAS: PlanPoint[] = [
  [447.9, 255.2], [460.2, 254.6], [418.6, 259.4], [422.3, 260], [430, 260.5], [483.3, 235.8], [481.5, 240.4], [480.1, 244.6],
  [484.9, 271.1], [486.1, 280.7],
];
/** Parasols over the terrace tables above the lawn. */
const TERRACE: PlanPoint[] = [[441.5, 171.6], [445, 172.4], [448.4, 173.6], [451.6, 173], [444, 175.6], [447.4, 177], [451, 176.8], [454.2, 176], [450, 180.4], [453.6, 180], [457, 179.6], [455.6, 183], [459, 183]];

export function buildPepperCanyonLandscape(m: DistrictMaterials): DistrictLandscape {
  const s = Site.ground('pepper_canyon_grounds', m);
  const canvas = m.plain(0xefeee8, 0.8), steel = m.plain(0x8f9698, 0.45, 0.5), dark = m.plain(0x35393c, 0.5, 0.4), wood = m.plain(0x9a6c45, 0.8);
  const pale = s.tone(0xcfc3ab), pavers = s.pattern('paving', 0xb9b0a2), white = m.plain(0xf1f1ee, 0.4, 0.05), orange = m.plain(0xd9762c, 0.7);
  const lawn = s.ground('lawn', 0x4f7a34), leaf = m.plain(0x51703a, 1), boulder = s.tone(0xa89a83);

  // Paved forecourts around the kiosk and at the foot of the station stairs.
  s.drape(pavers, orientRing([[456, 226.5], [463.5, 219], [478, 219.5], [488, 224], [484, 246], [482.5, 251], [467, 253.6], [466.5, 243], [462.6, 233]]), 0.06);
  s.drape(pavers, orientRing([[471, 263.6], [504, 261.6], [501.4, 273.8], [492, 277.4], [486, 287], [477, 290], [476, 280.6]]), 0.06);
  // Lawns inside the two Pepper Canyon West courts.
  s.drape(lawn, orientRing([[433.5, 294], [464, 289.6], [464, 296], [457, 309.6], [447, 314], [436.2, 313.4]]), 0.05);
  s.drape(lawn, orientRing([[454, 410], [461, 405.4], [469, 406], [474.4, 420], [466, 425.6], [456, 426], [451.4, 420]]), 0.05);
  // Amphitheatre lawn and the small green beside the stage.
  s.drape(lawn, orientRing([[414, 184], [419, 176], [431, 174.6], [441, 178], [452, 186], [461.6, 190], [459, 197], [449, 203], [441, 200.6], [430, 192.6], [420, 187.4]]), 0.05);
  s.drape(lawn, orientRing([[423, 239.4], [430.6, 238.4], [431.4, 245.6], [423.4, 247]]), 0.05);

  // Zigzag accessible ramps between the seating and Rupertus Walk.
  const ramp: PlanPoint[] = [[433.4, 239.6], [436.6, 249], [438.6, 248.4], [436.2, 238], [438.4, 237], [444.4, 247], [446.4, 246.6], [447.6, 236.8], [449.6, 236.2], [452.9, 245.6], [454.8, 245.4], [456.2, 236.8], [459.4, 233]];
  s.path(pale, ramp, 1.8, 0.07);
  for (const side of [-0.95, 0.95]) for (let i = 0; i + 1 < ramp.length; i++) {
    const a = ramp[i], b = ramp[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 4) continue; // landings stay open
    const nx = -(b[1] - a[1]) / l * side, nz = (b[0] - a[0]) / l * side, n = Math.round(l / 2.5);
    const pts = Array.from({ length: n + 1 }, (_, k): Vec3 => {
      const t = 0.14 + 0.72 * k / n, x = a[0] + (b[0] - a[0]) * t + nx, z = a[1] + (b[1] - a[1]) * t + nz;
      return [x, groundAsl(x, z) + 0.08, z];
    });
    s.rail(pts, steel, { height: 0.95, rails: 1, size: 0.05, collide: false });
  }

  // Kiosk: folded white roof on slim columns, orange soffit, white service box.
  const roof: PlanPoint[] = [[466.4, 231], [467.6, 229.9], [477, 233.4], [477.6, 234.6], [474.6, 242], [473.4, 242.8], [472.2, 242.2]];
  const top = groundAsl(472, 236) + 4.2, centre: PlanPoint = [472.6, 235.6];
  s.prism(orange, orientRing(roof.map(([x, z]) => [centre[0] + (x - centre[0]) * 0.94, centre[1] + (z - centre[1]) * 0.94] as PlanPoint)), top - 0.12, top);
  s.prism(white, orientRing(roof), top, top + 0.42);
  s.faces(white, roof.map((a, i): Vec3[] => { const b = roof[(i + 1) % roof.length]; return [[a[0], top + 0.42, a[1]], [centre[0], top + 1, centre[1]], [b[0], top + 0.42, b[1]]]; }));
  for (const t of [0, 2, 4]) { const [x, z] = roof[t + (t === 4 ? 1 : 0)]; s.column(white, x + (centre[0] - x) * 0.14, z + (centre[1] - z) * 0.14, top - 4.8, top, 0.18, true); }
  const box = turned(472.4, 235.4, 4.6, 3.4, -0.36);
  s.prism(white, box, top - 5, top); s.collideRing(box, top - 5, top);
  s.box(dark, 471.8, 237.1, top - 3, top - 1.5, 2.6, 0.12, -0.36);

  // Umbrellas with tables below.
  const parasol = (x: number, z: number, span: number, height: number, turn: number) => {
    const g = groundAsl(x, z), e = span / 2, c = Math.cos(turn), k = Math.sin(turn);
    const at = (u: number, v: number, y: number): Vec3 => [x + u * c + v * k, y, z - u * k + v * c];
    const rim = [at(-e, -e, g + height), at(e, -e, g + height), at(e, e, g + height), at(-e, e, g + height)];
    s.faces(canvas, rim.map((a, i) => [a, at(0, 0, g + height + span * 0.2), rim[(i + 1) % 4]]));
    s.column(steel, x, z, g - 0.2, g + height + span * 0.18, 0.07);
    s.column(dark, x, z, g + 0.7, g + 0.75, Math.min(1.1, span * 0.45));
    for (let i = 0; i < 4; i++) { const a = turn + i * Math.PI / 2 + 0.6, r = Math.min(0.95, span * 0.42); s.box(wood, x + Math.cos(a) * r, z + Math.sin(a) * r, g + 0.42, g + 0.47, 0.42, 0.42, -a); s.box(dark, x + Math.cos(a) * r, z + Math.sin(a) * r, g, g + 0.42, 0.3, 0.05, -a); }
  };
  UMBRELLAS.forEach(([x, z], i) => parasol(x, z, 3.3, 2.5, 0.16 + hash(i) * 0.4));
  TERRACE.forEach(([x, z], i) => parasol(x, z, 1.9, 2.25, hash(i) * 1.5));

  // Restroom pavilions cut into the lawn's banks, each under a solar roof.
  for (const [x, z, w, d, yaw] of [[413.4, 173.8, 9.4, 3, 0.13], [464.8, 200.2, 11.4, 3, 1.55]] as const) {
    const g = Math.min(groundAsl(x - 3, z), groundAsl(x + 3, z), groundAsl(x, z + 3));
    s.box(pale, x, z, g - 0.8, g + 2.9, w, d, yaw, true);
    s.box(steel, x, z, g + 3.2, g + 3.34, w + 0.8, d + 1, yaw);
    s.box(m.plain(0x2a3038, 0.35, 0.3), x, z, g + 3.34, g + 3.4, w + 0.4, d + 0.6, yaw);
  }

  // Timber benches, boulders and low beds in the Pepper Canyon West courts.
  const seat = (x: number, z: number, length: number, yaw: number) => {
    const g = groundAsl(x, z);
    s.box(pale, x, z, g - 0.4, g + 0.4, length, 0.5, yaw, true, true);
    s.box(wood, x, z, g + 0.4, g + 0.47, length - 0.1, 0.52, yaw);
  };
  for (const [x, z, l, yaw] of [[466.4, 313, 3, 0.5], [471.8, 322, 3, 0.3], [437.6, 330, 3.4, 1.4], [440.8, 331, 3.4, 1.4], [445, 329, 3.4, 1.4], [483.4, 272.4, 2.6, 0.2], [493, 270.4, 2.6, -0.3],
    [476.2, 398.6, 3.2, 0.1], [483, 400.4, 3.2, 0.1], [470, 402.6, 3.2, 0.5], [478, 412, 3, 1.2], [446, 416, 3, 1.4], [411, 384, 2.6, 1.4], [401, 300, 3, 1.5], [402.4, 322, 3, 1.5]] as const) seat(x, z, l, yaw);
  const stone = (x: number, z: number, r: number, n: number) => {
    const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = 0.8 + 0.35 * hash(Math.round(p.getX(i) * 40) + Math.round(p.getY(i) * 70) * 3 + Math.round(p.getZ(i) * 90) * 7 + n); p.setXYZ(i, p.getX(i) * v * 1.25, p.getY(i) * v * 0.7, p.getZ(i) * v); }
    g.computeVertexNormals(); g.rotateY(n).translate(x, groundAsl(x, z) + r * 0.2, z);
    s.solid(boulder, g);
  };
  for (let i = 0; i < 46; i++) {
    const t = hash(i * 3.3), x = 470 + 17 * t + 5 * (hash(i * 5.1) - 0.5), z = 295 + 27 * t - 14 * hash(i * 9.7) + 8;
    stone(x, z, 0.25 + 0.4 * hash(i * 1.7), i);
  }
  for (let i = 0; i < 30; i++) {
    const [x, z] = [[466.6, 239.6], [452, 262.6], [488.6, 270.6], [497, 266.4]][i % 4];
    const a = hash(i) * 6.28, r = 1.4 * hash(i * 7), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, g = groundAsl(px, pz);
    s.box(leaf, px, pz, g - 0.1, g + 0.35 + 0.3 * hash(i * 2), 0.6, 0.55, a);
  }

  // Building names and wayfinding.
  const totem = (x: number, z: number, yaw: number, text: string) => {
    const g = groundAsl(x, z);
    s.box(dark, x, z, g - 0.4, g + 2.3, 0.75, 0.16, yaw, true);
    s.text(text, x + Math.sin(yaw) * 0.09, g + 1.75, z + Math.cos(yaw) * 0.09, yaw, 0.13, '#f2f2ee');
    s.text(text, x - Math.sin(yaw) * 0.09, g + 1.75, z - Math.cos(yaw) * 0.09, yaw + Math.PI, 0.13, '#f2f2ee');
  };
  totem(465.4, 257.4, 0.16, 'Epstein\nFamily\nAmphitheater');
  totem(470.4, 292, 1.4, 'Pepper\nCanyon\nWest');
  const { colliders = [] } = s.finish();
  const group = s.batch.finish();
  group.name = 'pepper_canyon_landscape';
  return { group, colliders };
}
