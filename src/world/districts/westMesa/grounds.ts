import * as THREE from 'three';
import { orientRing, type DistrictMaterials, type PlanPoint } from '../facadeKit';
import type { DistrictLandscape } from '../index';
import type { ColliderBox } from '../../../types/world';
import { roadNetwork } from '../../roadNetwork';
import { sampleElevation } from '../../terrain';
import { groundAsl, offsetRing, Site, turned } from '../sio/kit';
import data from './grounds.json';
import { GARDENS } from './homes';

/** Drives, lawns, pools, courts and street hedges read from the aerial and lidar. Decimetres. */
const { pools, lawns, drives, courts, hedges } = data as unknown as {
  pools: number[][]; lawns: number[][]; drives: number[][]; courts: [number, number, number, number, number, string, string][]; hedges: number[][];
};
const pairs = (flat: readonly number[], from = 0): PlanPoint[] => Array.from({ length: (flat.length - from) >> 1 }, (_, i) => [flat[from + i * 2] / 10, flat[from + i * 2 + 1] / 10]);

function pool(s: Site, ring: PlanPoint[]) {
  const o = orientRing(ring), heights = o.map(([x, z]) => groundAsl(x, z)), y = Math.max(...heights) + 0.06, foot = Math.min(...heights) - 0.5;
  const deck = offsetRing(o, 1.5), rim = offsetRing(o, 0.3);
  s.prism(s.tone(0xcfc4b1), deck, foot, y, [o]);
  s.band(s.tone(0xe9e4da), rim, y - 0.1, y + 0.05, -0.3, 0.3);
  s.prism(s.m.plain(0x3fa3b8, 0.12, 0.1), o, foot, y - 0.07);
  // Low, so walkers step over the rim while plants keep out.
  s.deck(deck, foot, y, 1.2);
}

/** Tennis and sport courts: coloured surround, playing area, white lines, net and mesh fence. */
function court(s: Site, [x10, z10, l10, w10, turn, sport, rgb]: typeof courts[number]) {
  const x = x10 / 10, z = z10 / 10, length = Math.max(l10, w10) / 10, width = Math.min(l10, w10) / 10, yaw = turn * Math.PI / 180 + (l10 < w10 ? Math.PI / 2 : 0);
  const c = Math.cos(yaw), k = Math.sin(yaw), at = (u: number, v: number): PlanPoint => [x + u * c + v * k, z - u * k + v * c];
  const red = parseInt(rgb.slice(0, 2), 16), blue = parseInt(rgb.slice(4), 16), play = blue > red + 12 ? 0x47657f : red > blue + 14 ? 0x80503f : 0x5b7260, around = play === 0x5b7260 ? 0x4b6153 : 0x55695a;
  const ground = turned(x, z, length, width, yaw).map(([a, b]) => groundAsl(a, b)), y = Math.max(...ground, groundAsl(x, z)) + 0.05;
  s.prism(s.tone(around), turned(x, z, length, width, yaw), Math.min(...ground) - 0.5, y);
  s.collide(x, z, Math.min(...ground) - 0.5, y, length, width, yaw, true);
  const L = sport === 't' ? Math.min(23.77, length - 3) : Math.min(24, length - 1.5), W = sport === 't' ? Math.min(10.97, width - 2) : Math.min(13, width - 1.2);
  s.box(s.tone(play), x, z, y, y + 0.012, L, W, yaw);
  const white = s.m.plain(0xf2f2ec, 0.8), line = (u: number, v: number, a: number, b: number) => { const [px, pz] = at(u, v); s.box(white, px, pz, y, y + 0.022, a, b, yaw); };
  for (const e of [-1, 1]) { line(e * L / 2, 0, 0.07, W); line(0, e * W / 2, L, 0.07); }
  if (sport === 't') {
    for (const e of [-1, 1]) { line(0, e * W * 0.375, L, 0.06); line(e * 6.4, 0, 0.06, W * 0.75); }
    line(0, 0, 12.8, 0.06);
    s.box(s.m.plain(0x2f3a36, 0.9), x, z, y + 0.1, y + 0.9, 0.03, W + 1.6, yaw); s.box(white, x, z, y + 0.88, y + 0.96, 0.06, W + 1.6, yaw);
    s.collide(x, z, y, y + 0.95, 0.1, W + 1.6, yaw);
  } else line(0, 0, 0.06, W);
  const fence = s.m.plain(0x3c4a43, 0.7, 0.2), corners = [at(-length / 2, -width / 2), at(length / 2, -width / 2), at(length / 2, width / 2), at(-length / 2, width / 2)];
  corners.forEach((a, i) => { const b = corners[(i + 1) % 4]; if (i % 2 || sport !== 't') return; s.rail([[a[0], y, a[1]], [b[0], y, b[1]]], fence, { height: 2.9, spacing: 3, size: 0.045, rails: 5 }); });
  // One end has a gate-wide opening.
  if (sport === 't') for (const [e, v0, v1] of [[-1, -width / 2, width / 2], [1, -width / 2, width / 2 - 2.4]]) { const [a, b] = [at(e * length / 2, v0), at(e * length / 2, v1)]; s.rail([[a[0], y, a[1]], [b[0], y, b[1]]], fence, { height: 2.9, spacing: 3, size: 0.045, rails: 5 }); }
}

/** Forecourts, terraces and garden lawns of University House and the Estancia hotel, traced from the aerial. */
function estates(site: (at: PlanPoint) => Site, lawn: THREE.Material) {
  const lay = (material: THREE.Material, ring: PlanPoint[], lift: number) => site(ring[0]).drape(material, orientRing(ring), lift + 0.07, 2.2), s = site([-1000, 180]), asphalt = s.ground('asphalt', 0x5a5b5d), tan = s.ground('hard', 0xb79a78);
  // University House: asphalt court, terrace on the canyon side, walled entry garden.
  lay(asphalt, [[-1019, 153.5], [-1007, 148.5], [-992, 145], [-990, 147.5], [-1000, 152], [-1003, 157], [-999, 165], [-992, 175], [-989, 184], [-975, 188.5], [-975, 191.5], [-987, 191], [-1002, 189], [-1009, 184], [-1015.5, 173], [-1017.5, 163.5]], 0.075);
  // The canyon terrace is level, on its own low wall.
  for (const ring of [[[-1052, 199.6], [-1036.4, 197.8], [-1027.5, 200], [-1027.5, 206], [-1032, 205.5], [-1046, 206.5], [-1052.5, 203.5]], [[-1018.4, 204], [-988, 204.8], [-986, 210], [-1002, 210.5], [-1018.4, 208.6]]] as PlanPoint[][]) {
    const o = orientRing(ring), heights = o.map(([x, z]) => groundAsl(x, z)), y = Math.max(...heights) + 0.1, foot = Math.min(...heights) - 0.8;
    s.prism(tan, o, foot, y); s.deck(o, foot, y, 1);
  }
  lay(tan, [[-1033, 179], [-1019, 166], [-1016, 176], [-1013.5, 188.5], [-1018, 190.5], [-1031, 187.8]], 0.05); lay(lawn, [[-1026, 172.5], [-1020, 168], [-1017.4, 174], [-1021, 178]], 0.075);
  // Estancia: garden court, long lawn, drive and the north parking.
  const walk = s.ground('hard', 0xc9b48f), brick = s.ground('hard', 0xa9826a);
  lay(walk, [[-667.6, -463], [-647.4, -463], [-647.4, -440], [-667.6, -440]], 0.05); lay(lawn, Array.from({ length: 16 }, (_, i): PlanPoint => [-658 + Math.cos(i * Math.PI / 8) * 6.6, -453 + Math.sin(i * Math.PI / 8) * 6.6]), 0.075);
  lay(walk, [[-688, -434], [-659.5, -434], [-659.5, -394], [-688, -394]], 0.05); lay(lawn, [[-678, -424], [-670, -424], [-667.5, -416], [-667.5, -404], [-671, -397], [-677, -396.5], [-681, -402], [-681, -416]], 0.075);
  for (const [x0, z0, x1, z1] of [[-717, -497, -686, -487.7], [-717, -474.3, -686, -465], [-717, -487.7, -709.7, -474.3], [-687.3, -487.7, -686, -474.3]]) lay(tan, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.02);
  lay(asphalt, [[-692, -354], [-665, -354], [-665, -312], [-692, -312]], 0.055); lay(brick, [[-684, -336], [-677, -336], [-677, -322], [-684, -322]], 0.075);
  lay(asphalt, [[-674, -536], [-628, -536], [-628, -499], [-674, -499]], 0.055); lay(s.ground('mulch', 0x6d5a45), [[-661, -522], [-636, -522], [-636, -515], [-661, -515]], 0.08);
  const white = s.m.plain(0xe6e6df, 0.85);
  for (let i = 0; i < 16; i++) for (const z of [-533.5, -513, -501.6]) if (z < -520 || i > 2) site([-650, -515]).box(white, -672 + i * 2.75, z, groundAsl(-672 + i * 2.75, z) - 0.05, groundAsl(-672 + i * 2.75, z) + 0.075, 0.1, 4.6);
}

/** Ends a drive at the kerb rather than under the road, so its edge stays straight. */
function kerbStop(points: PlanPoint[]) {
  const roads = roadNetwork();
  if (!roads || points.length < 2) return;
  const [b, a] = [points[points.length - 1], points[points.length - 2]], length = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (u: number): PlanPoint => [a[0] + (b[0] - a[0]) * u / length, a[1] + (b[1] - a[1]) * u / length];
  let u = length;
  while (u > 0.6 && roads.edgeAt(...at(u)) < 0.12) u -= 0.1;
  points[points.length - 1] = at(u);
}

export function neighbourhoodGrounds(materials: DistrictMaterials): DistrictLandscape {
  // One site per map square keeps the merged meshes small enough to cull.
  const squares = new Map<string, Site>(), site = ([x, z]: PlanPoint) => {
    const key = `${Math.floor(x / 192)}_${Math.floor(z / 192)}`;
    let found = squares.get(key);
    if (!found) squares.set(key, found = Site.ground(`west_grounds_${key}`, materials));
    return found;
  };
  const s = site([0, 0]);
  const paving = [s.ground('hard', 0xb9b1a4), s.ground('hard', 0xa69e92), s.ground('slabs', 0xc3b8a6), s.ground('hard', 0xa8806c)], lawn = s.ground('lawn', 0x5f8145);
  for (const [i, d] of drives.entries()) {
    const points = pairs(d, 1).filter((p, k, all) => !k || Math.hypot(p[0] - all[k - 1][0], p[1] - all[k - 1][1]) > 0.5);
    kerbStop(points);
    if (points.length > 1) site(points[0]).path(paving[i * 7 % paving.length], points, d[0] / 10, 0.07);
  }
  for (const flat of lawns) { const ring = orientRing(pairs(flat)); site(ring[0]).drape(lawn, ring, 0.05, 4); }
  const bushes: THREE.Matrix4[] = [], turn = new THREE.Quaternion(), mulch = s.ground('mulch', 0x6d5a45);
  const bush = (x: number, z: number, wide: number, tall: number) => bushes.push(new THREE.Matrix4().compose(new THREE.Vector3(x, sampleElevation(x, z) + tall * 0.9, z), turn, new THREE.Vector3(wide, tall, wide)));
  for (const { bed, shrubs } of GARDENS()) {
    for (const ring of bed) site(ring[0]).drape(mulch, orientRing(ring), 0.05, 4.6);
    for (const [x, z, size] of shrubs) bush(x, z, size, size * 0.8);
  }
  estates(site, lawn);
  for (const flat of pools) { const ring = pairs(flat); pool(site(ring[0]), ring); }
  for (const c of courts) court(site([c[0] / 10, c[1] / 10]), c);
  // Clipped evergreens along the street: the plant field swaps the green balls for real shrubs. Low runs are garden walls.
  const stucco = [s.tone(0xe6dac4), s.tone(0xd9cbb2)];
  hedges.forEach((h, n) => {
    const points = pairs(h, 1), height = h[0] / 10;
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length > 8) continue;
      if (height < 1.7) {
        const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, y = groundAsl(x, z), top = Math.max(groundAsl(...a), groundAsl(...b)) + 1.25;
        site(a).box(stucco[n % 2], x, z, y - 0.8, top, length + 0.12, 0.24, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), true);
        continue;
      }
      const steps = Math.max(1, Math.round(length / 1.45));
      for (let k = 0; k < steps; k++) {
        const x = a[0] + (b[0] - a[0]) * k / steps, z = a[1] + (b[1] - a[1]) * k / steps, tall = Math.min(1.45, height * 0.55);
        bush(x, z, 1.15, tall);
      }
    }
  });
  const hedge = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), materials.plain(0x4c6a34, 0.95), bushes.length);
  bushes.forEach((matrix, i) => hedge.setMatrixAt(i, matrix));
  const root = new THREE.Group(), colliders: ColliderBox[] = [];
  for (const square of squares.values()) { square.finish(); root.add(square.batch.finish()); colliders.push(...square.colliders); }
  root.add(hedge);
  return { group: root, colliders };
}
