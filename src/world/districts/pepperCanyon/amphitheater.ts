import * as THREE from 'three';
import { sampleElevation } from '../../terrain';
import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { orientRing } from '../facadeKit';
import { groundAsl, Site, type Vec3 } from '../sio/kit';
import { hash, UP } from './shared';

/** Stage floor and the leaf-shaped shell, from the orthophoto and the lidar ground. */
const ORCHESTRA = UP - 11.6, STAGE = ORCHESTRA + 0.95;
const TIP_W: PlanPoint = [393.9, 236.5], TIP_E: PlanPoint = [419.4, 252];
const MID: PlanPoint = [(TIP_W[0] + TIP_E[0]) / 2, (TIP_W[1] + TIP_E[1]) / 2];
const HALF = Math.hypot(TIP_E[0] - TIP_W[0], TIP_E[1] - TIP_W[1]) / 2;
const AXIS: PlanPoint = [(TIP_E[0] - TIP_W[0]) / 2 / HALF, (TIP_E[1] - TIP_W[1]) / 2 / HALF];
/** Towards the audience. */
const OUT: PlanPoint = [AXIS[1], -AXIS[0]];
const LIP = 14.2, BACK = 8.2;

/** Shell surface: u -1..1 from tip to tip, v 0 at the raised lip to 1 on the roof berm. */
function shell(u: number, v: number, lift = 0): Vec3 {
  const arch = 1 - u * u;
  const reach = (1 - 2 * v) * 10 * arch;
  const lip = STAGE - 0.6 + LIP * arch, back = STAGE - 0.6 + BACK * arch;
  const y = lip + (back - lip) * v + 4 * v * (1 - v) * 2.7 * arch + lift;
  return [MID[0] + AXIS[0] * u * HALF + OUT[0] * reach, y, MID[1] + AXIS[1] * u * HALF + OUT[1] * reach];
}

function membrane(lift: (u: number, v: number) => number, flip: boolean) {
  const nu = 72, nv = 20, position: number[] = [], index: number[] = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = -1 + 2 * i / nu, v = j / nv;
    position.push(...shell(u, v, lift(u, v)));
    if (i === nu || j === nv) continue;
    const a = i * (nv + 1) + j, b = a + nv + 1;
    index.push(...(flip ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Seating fan: centre, and wedges between the planted strips as bearings in degrees (0 = east, -90 = north). */
const FAN: PlanPoint = [412, 241];
const LOWER = { r0: 14.6, r1: 25.2, step: 1.15, wedges: [[-109, -93.5], [-88.5, -66.5], [-61.5, -39.5], [-34.5, -13]] };
const HIGHER = { r0: 28.4, r1: 41.5, step: 1.25, wedges: [[-111, -97.8], [-94.2, -84], [-71, -61.8], [-58.2, -52], [-40, -29.8], [-26.2, -13]] };
const polar = (r: number, deg: number): PlanPoint => [FAN[0] + Math.cos(deg * Math.PI / 180) * r, FAN[1] + Math.sin(deg * Math.PI / 180) * r];

/** Epstein Family Amphitheater (Safdie Rabines, 2022). */
export const amphitheater: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s;
  const film = m.plain(0xdde5ec, 0.3, 0.15), inside = m.plain(0xeef0f1, 0.8), rib = m.plain(0x3c4146, 0.45, 0.5), truss = m.plain(0xe8e9e7, 0.5, 0.2);
  const concrete = s.pattern('boardForm', 0xc0b49c), pale = s.tone(0xd9cbb0), deck = m.plain(0x9b9d9c, 0.8), wood = m.plain(0x8d6446, 0.8), steel = m.plain(0x9a9fa0, 0.45, 0.5);
  inside.emissive.setHex(0x8d949c); // daylight glows through the film
  inside.emissiveIntensity = 0.4;
  const black = m.plain(0x17181a, 0.7), glow = m.glass(0xf4e6c8, 0xffe2a4);

  // ETFE cushions: puffed between ribs, with a white lining below.
  const RIBS = 11;
  s.solid(film, membrane((u, v) => 0.34 * Math.abs(Math.sin((u + 1) / 2 * RIBS * Math.PI)) * Math.min(1, 4 * (1 - u * u)) * Math.min(1, 8 * v * (1 - v) + 0.15), false));
  s.solid(inside, membrane(() => -0.35, true));
  const curve = (mat: THREE.Material, point: (t: number) => Vec3, n: number, size: number, h = size) => {
    for (let i = 0; i < n; i++) s.beam(mat, point(i / n), point((i + 1) / n), size, h);
  };
  for (let k = 1; k < RIBS; k++) curve(rib, (t) => shell(-1 + 2 * k / RIBS, t, 0.05), 12, 0.16, 0.2);
  curve(rib, (t) => shell(-1 + 2 * t, 0), 40, 0.6, 0.75);
  curve(rib, (t) => shell(-1 + 2 * t, 1), 32, 0.4, 0.5);
  for (const v of [0.2, 0.42, 0.66]) curve(truss, (t) => shell(-0.92 + 1.84 * t, v, -0.95), 18, 0.13);
  for (let k = 1; k < 15; k++) for (const [v0, v1] of [[0.02, 0.2], [0.2, 0.42], [0.42, 0.66]]) {
    const u = -0.92 + 1.84 * k / 15;
    s.beam(truss, shell(u, v0, -0.4), shell(u + (k % 2 ? 0.05 : -0.05), v1, -0.95), 0.08);
  }
  // Lighting truss and line arrays below the lip.
  s.beam(black, shell(-0.45, 0.22, -2.4), shell(0.45, 0.22, -2.4), 0.4, 0.5);
  for (const u of [-0.42, 0.42]) { const [x, y, z] = shell(u, 0.12, -1.6); for (let k = 0; k < 6; k++) s.box(black, x + OUT[0] * k * -0.07, z + OUT[1] * k * -0.07, y - 0.45 * (k + 1), y - 0.45 * k - 0.03, 1.15, 0.7, Math.atan2(-AXIS[1], AXIS[0])); }

  // Stage: curved apron towards the audience, back wall under the shell.
  const front = Array.from({ length: 21 }, (_, i): PlanPoint => {
    const u = -1 + i / 10, bulge = 12.2 * (1 - u * u) - 0.6;
    return [MID[0] + AXIS[0] * u * HALF * 0.99 + OUT[0] * bulge, MID[1] + AXIS[1] * u * HALF * 0.99 + OUT[1] * bulge];
  });
  const rear = Array.from({ length: 13 }, (_, i): PlanPoint => {
    const u = 0.94 - 1.88 * i / 12, dip = -4.6 * (1 - u * u);
    return [MID[0] + AXIS[0] * u * HALF + OUT[0] * dip, MID[1] + AXIS[1] * u * HALF + OUT[1] * dip];
  });
  const stage = orientRing([...front, ...rear]);
  s.prism(deck, stage, ORCHESTRA - 1.4, STAGE);
  s.deck(stage, ORCHESTRA - 1.4, STAGE, 1);
  s.band(pale, stage, ORCHESTRA - 1, STAGE + 0.03, 0, 0.14);
  rear.slice(1).forEach((b, i) => {
    const a = rear[i], head = (k: number) => shell(0.94 - 1.88 * k / 12, 0.73)[1] - 0.45;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    s.faces(inside, [[[a[0], STAGE - 0.2, a[1]], [b[0], STAGE - 0.2, b[1]], [b[0], head(i + 1), b[1]], [a[0], head(i), a[1]]]]);
    s.collide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, STAGE - 1, head(i + 0.5), l + 0.08, 0.35, yaw);
  });
  // Steps up to the stage at the west end.
  const [sx, sz] = [front[3][0] + OUT[0] * 2.2, front[3][1] + OUT[1] * 2.2];
  s.stairs(pale, [sx, ORCHESTRA, sz], [sx - OUT[0] * 2.5, STAGE, sz - OUT[1] * 2.5], 3, 0.16);

  /** Curved retaining wall with a stainless rail on top. */
  const retaining = (points: readonly PlanPoint[], top: (x: number, z: number) => number, foot: (x: number, z: number) => number, thick = 0.4, rail = true) => {
    points.slice(1).forEach((b, i) => {
      const a = points[i], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, y = top(x, z);
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      s.box(concrete, x, z, foot(x, z) - 0.8, y, l + thick * 0.5, thick, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), true);
    });
    if (rail) s.rail(points.map(([x, z]): Vec3 => [x, top(x, z), z]), steel, { height: 1, rails: 4, size: 0.045, spacing: 2, collide: false });
  };
  const fine = (points: readonly PlanPoint[], step: number) => points.flatMap((a, i) => {
    const b = points[i + 1];
    if (!b) return [a];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    return Array.from({ length: n }, (_, k): PlanPoint => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  });
  const high = (x: number, z: number, d = 2.2) => Math.max(...[[0, 0], [d, 0], [-d, 0], [0, d], [0, -d]].map(([i, j]) => groundAsl(x + i, z + j)));
  const low = (x: number, z: number, d = 2.2) => Math.min(...[[0, 0], [d, 0], [-d, 0], [0, d], [0, -d]].map(([i, j]) => groundAsl(x + i, z + j)));
  // Berm edge behind the shell, wrapping round to the west service door.
  retaining(Array.from({ length: 17 }, (_, i): PlanPoint => {
    const u = -1 + i / 8, dip = -11.4 * (1 - u * u * 0.96);
    return [MID[0] + AXIS[0] * u * (HALF + 0.9) + OUT[0] * dip, MID[1] + AXIS[1] * u * (HALF + 0.9) + OUT[1] * dip];
  }), (x, z) => Math.min(UP - 2.7, high(x, z, 1.2) + 0.25), (x, z) => low(x, z, 1), 0.45);
  // Long wall between Rupertus Walk and the ramps; it carries the lit name beside the stage.
  const name: PlanPoint[] = fine([[419.6, 253.7], [458.4, 247.1]], 3);
  retaining(name, (x, z) => high(x, z, 2.6) + 0.3, (x, z) => low(x, z, 2), 0.4);
  const yaw = Math.atan2(-6.6, 38.8) * -1 + Math.PI;
  s.text('Epstein Family\nAmphitheater', 429.6, UP - 7.9, 251.62, yaw, 1.05, '#f3efe4', '500 100px Helvetica, Arial, sans-serif');
  // The name is lit after dark; keep it legible in the wall's own shade.
  const letters = s.batch.group.children.at(-1);
  if (letters instanceof THREE.Mesh) { letters.material.emissive.setHex(0xffffff); letters.material.emissiveMap = letters.material.map; letters.material.emissiveIntensity = 0.5; }
  // West wall above the service road.
  retaining(fine([[380.5, 179], [394.6, 196.5], [398, 206], [400.6, 216], [403.6, 229]], 3), (x, z) => high(x, z, 2.4) + 0.35, (x, z) => low(x, z, 1.8), 0.4);

  // Seat terraces: concrete risers with timber seats and backs, following the graded bowl.
  for (const tier of [LOWER, HIGHER]) for (let r = tier.r0; r <= tier.r1; r += tier.step) for (const [a0, a1] of tier.wedges) {
    const arc = (a1 - a0) * Math.PI / 180 * r, n = Math.max(1, Math.round(arc / 2.7));
    const levels = Array.from({ length: n }, (_, i) => sampleElevation(...polar(r + 0.4, a0 + (a1 - a0) * (i + 0.5) / n)) + UP);
    const y = levels.reduce((sum, v) => sum + v, 0) / n;
    for (let i = 0; i < n; i++) {
      const mid = a0 + (a1 - a0) * (i + 0.5) / n, [x, z] = polar(r, mid), turn = Math.PI / 2 - mid * Math.PI / 180, w = arc / n - 0.04;
      const floor = Math.max(y, levels[i] - 0.15) + 0.03, [bx, bz] = polar(r + 0.34, mid);
      s.box(pale, x, z, floor - 1.3, floor + 0.45, w, 0.62, turn, true, true);
      s.box(wood, bx, bz, floor + 0.45, floor + 0.86, w - 0.06, 0.07, turn);
      if (hash(i * 3 + r * 11) < 0.16) s.box(glow, ...polar(r - 0.27, mid), floor + 0.12, floor + 0.2, 0.5, 0.03, turn);
    }
  }
  // Warm concrete under the seating, the orchestra and the cross aisle; planted strips stay ground cover.
  const sector = (r0: number, r1: number, a0: number, a1: number) => {
    const n = Math.max(2, Math.round((a1 - a0) / 6)), at = (r: number) => Array.from({ length: n + 1 }, (_, i) => polar(r, a0 + (a1 - a0) * i / n));
    return orientRing([...at(r0), ...at(r1).reverse()]);
  };
  s.drape(pale, sector(13.2, 28, -112, -12), 0.08, 0.9);
  for (const [a0, a1] of [[-112, -83.5], [-71.5, -51.5], [-40.5, -12]]) s.drape(pale, sector(28, 42.6, a0, a1), 0.08, 0.9);
  s.drape(pale, sector(6, 13.2, -128, -33), 0.08, 0.9);

  // Light and speaker masts around the bowl.
  for (const [x, z] of [[417, 194.6], [429.5, 197], [439.3, 207.6], [402.5, 214], [449.5, 217]]) {
    const g = groundAsl(x, z), aim = Math.atan2(FAN[0] - x, FAN[1] - z);
    s.column(pale, x, z, g - 0.6, g + 0.7, 1.1, true);
    s.column(steel, x, z, g + 0.6, g + 12, 0.42);
    for (const h of [9.6, 10.6, 11.6]) {
      s.box(steel, x, z, g + h, g + h + 0.1, 1.7, 0.12, aim);
      for (const k of [-0.6, 0, 0.6]) s.box(black, x + Math.cos(aim) * k + Math.sin(aim) * 0.3, z - Math.sin(aim) * k + Math.cos(aim) * 0.3, g + h - 0.45, g + h, 0.32, 0.5, aim);
    }
  }
  return s.finish();
};
