import * as THREE from 'three';
import { sampleElevation } from '../../terrain';
import { FacadeBatch, type DistrictMaterials } from '../facadeKit';
import type { DistrictLandscape } from '../index';
import { palette, surface, type Palette } from './palette';
import { buildMorsePole, laJollaProject } from './art';
import { Site, type Rect } from './site';

/** Brick joint centrelines traced from the aerial; the slabs sit between them. */
const JOINTS_X = [-339.3, -332.7, -326.1, -319.2, -312.5, -305.9, -299.3, -292.6, -286, -279.3];
const JOINTS_Z = [682, 688.7, 695.3, 702, 708.7, 715.5, 722, 728.8];
const NORTH_COLUMN = 5; // the paving north of z 695 starts at this joint
const PAVING = 14.02;
const JOINT = 0.55;
export const FOUNTAIN = { x: -292.4, z: 721.4, half: 3.6, pool: 2.9 };

function roundedSlab() {
  const h = 0.5, r = 0.13, shape = new THREE.Shape();
  shape.moveTo(-h + r, -h).lineTo(h - r, -h).quadraticCurveTo(h, -h, h, -h + r).lineTo(h, h - r)
    .quadraticCurveTo(h, h, h - r, h).lineTo(-h + r, h).quadraticCurveTo(-h, h, -h, h - r).lineTo(-h, -h + r).quadraticCurveTo(-h, -h, -h + r, -h);
  return new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2);
}

function plaza(s: Site, p: Palette, m: DistrictMaterials) {
  const brick = surface(0x8b7365), slab = surface(0xc9bba6), lawn = surface(0x5f8a3a, 'lawn'), rock = surface(0x6a4a44);
  // Ridge Walk's ribbon runs just under this paving and is itself drawn with a depth bias.
  for (const material of [brick, slab]) Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });
  const main: Rect = [-339.6, -279.3, 695, 729.1], north: Rect = [-306.2, -279.3, 681.7, 695];
  for (const r of [main, north]) {
    s.box(brick, r, 13.2, PAVING - 0.03);
    s.solid(r, 13, PAVING, true);
  }
  const shape = roundedSlab();
  for (let j = 0; j < JOINTS_Z.length - 1; j++) {
    for (let i = j < 2 ? NORTH_COLUMN : 0; i < JOINTS_X.length - 1; i++) {
      const [x0, x1, z0, z1] = [JOINTS_X[i], JOINTS_X[i + 1], JOINTS_Z[j], JOINTS_Z[j + 1]];
      s.shape(shape, slab, (x0 + x1) / 2, PAVING - 0.1, (z0 + z1) / 2, [x1 - x0 - JOINT, 0.1, z1 - z0 - JOINT]);
    }
  }
  // Lawns with their concrete kerbs.
  for (const [rect, y] of [[[-344, -306.4, 682, 694.8], 14.06], [[-332.6, -285.6, 729.3, 750.2], 14.26], [[-332.4, -286, 751.2, 761], 13.62]] as const) {
    const [x0, x1, z0, z1] = rect;
    s.box(p.concrete, [x0 - 0.18, x1 + 0.18, z0 - 0.18, z1 + 0.18], y - 1, y - 0.02);
    s.box(lawn, rect, y - 0.9, y + 0.03);
    s.solid(rect, y - 1, y, true);
  }
  // Lava-rock walls round the north lawn, the entry gap at Ridge Walk and the lower Galbraith lawn.
  const walls: Rect[] = [
    [-344.8, -297, 680.9, 681.5], [-289, -273.6, 680.9, 681.5], [-344.8, -344.2, 681, 695], [-344.8, -339.6, 694.5, 695.1],
    [-274.2, -273.6, 681, 695.2], [-279.2, -273.6, 694.6, 695.2], [-332.6, -285.6, 750.3, 751],
  ];
  for (const wall of walls) {
    const y = 14 + (wall[2] > 749 ? 0.75 : 0.85);
    s.box(rock, wall, 13, y);
    s.solid(wall, 13, y);
  }
  // Raised planting beds at the south corners.
  const mulch = surface(0x6b5a42, 'mulch');
  for (const bed of [[-344.4, -339, 729.4, 743.6], [-279.2, -272.6, 729.6, 749.6], [-279, -274.2, 682, 694.6]] as const) {
    s.box(rock, bed, 13, 14.7);
    s.box(mulch, [bed[0] + 0.35, bed[1] - 0.35, bed[2] + 0.35, bed[3] - 0.35], 14.5, 14.85);
    s.solid(bed, 13, 14.7);
  }
  const shrub = new THREE.IcosahedronGeometry(1, 1), leaves = [surface(0x5d7443, 'lawn'), surface(0x7d8a52, 'lawn')];
  for (const [bx0, bx1, bz0, bz1] of [[-344, -339.4, 730, 743], [-278.6, -273.2, 730.4, 749]]) {
    for (let i = 0; i < 26; i++) {
      const [a, b] = [(i * 0.61803) % 1, (i * 0.7548 + 0.13) % 1], r = 0.45 + 0.4 * ((i * 0.77) % 1);
      s.shape(shrub, leaves[i % 2], bx0 + (bx1 - bx0) * a, 14.85 + r * 0.3, bz0 + (bz1 - bz0) * b, [r, r * 0.75, r]);
    }
  }
  // Three low steps up to the terrace in front of York Hall.
  for (let i = 0; i < 3; i++) {
    const step: Rect = [-279.3 + i * 0.42, -276, 695.4, 729.4];
    s.box(p.concrete, step, 13.4, 14.17 + i * 0.15);
    s.solid(step, 13, 14.17 + i * 0.15, true);
  }
  // Concrete slab benches on two feet.
  const bench = (x: number, z: number, alongZ: boolean) => {
    const at = (l: number, w: number): Rect => alongZ ? [x - w, x + w, z - l, z + l] : [x - l, x + l, z - w, z + w];
    s.box(p.concrete, at(1.75, 0.3), PAVING + 0.32, PAVING + 0.48);
    for (const k of [-1.1, 1.1]) s.box(p.concrete, alongZ ? [x - 0.22, x + 0.22, z + k - 0.2, z + k + 0.2] : [x + k - 0.2, x + k + 0.2, z - 0.22, z + 0.22], PAVING - 0.05, PAVING + 0.32);
    s.solid(at(1.75, 0.3), 13.9, PAVING + 0.48);
  };
  for (const x of [-329, -322.4, -315.8, -309.2]) bench(x, 696.5, false);
  for (const x of [-322.2, -315.6, -309]) bench(x, 727.2, false);
  for (const z of [685.3, 692]) { bench(-304.7, z, true); bench(-280.7, z, true); }

  // Food kiosk with its red roof, and the flagpole on the lawn.
  s.box(p.white, [-287.7, -283.6, 682.6, 685.2], PAVING, 16.6);
  s.box(p.darkGlass, [-287.2, -284.1, 685.2, 685.28], 15.05, 16.2);
  s.box(p.aluminium, [-287.4, -283.9, 685.2, 685.65], 14.95, 15.05);
  s.box(surface(0xa6402f), [-288.1, -283.2, 682.1, 685.9], 16.6, 16.85);
  s.box(p.aluminium, [-283.2, -282, 683, 685.4], PAVING, 16.1);
  s.solid([-287.7, -282, 682.6, 685.4], 13, 16.8);
  s.box(p.concrete, [-312.9, -311.4, 738.8, 740.2], 13.5, 14.75);
  s.solid([-312.9, -311.4, 738.8, 740.2], 13.5, 14.75);
  s.column(p.aluminium, -312.2, 739.5, 0.07, 14.7, 29);
  for (let i = 0; i < 13; i++) s.box(m.plain(i % 2 ? 0xf2f0ea : 0xa8283a, 0.8), [-312.1, -309.6, 739.48, 739.52], 28.6 - i * 0.1, 28.7 - i * 0.1);
  s.box(m.plain(0x2b3358, 0.8), [-312.1, -311.1, 739.46, 739.54], 28, 28.7);
}

/** Cafe tables under market umbrellas. */
function umbrellas(s: Site, p: Palette, m: DistrictMaterials) {
  const cone = new THREE.ConeGeometry(1, 1, 8, 1, true);
  const blue = m.plain(0x5f8fc4, 0.8), yellow = m.plain(0xe3b22c, 0.8);
  for (const mat of [blue, yellow]) mat.side = THREE.DoubleSide;
  const spots: Array<[number, number, THREE.Material]> = [];
  for (const z of [689.6, 692.9, 696.2]) for (const x of [-287, -283.8]) spots.push([x, z, blue]);
  for (const x of [-421, -415.5, -410]) spots.push([x, 686, blue], [x + 2.5, 691, blue]);
  // South patio as in the aerial: blue to the west, yellow to the east.
  for (const [i, x] of [-420, -414.5, -409.5, -404.5].entries()) for (const z of [732.6, 736.4, 740.3]) spots.push([x, z, i < 2 || (i === 2 && z > 738) ? blue : yellow]);
  for (const [x, z, mat] of spots) {
    const y = z > 688 && x > -300 ? PAVING : sampleElevation(x, z);
    s.shape(cone, mat, x, y + 2.45, z, [1.35, 0.5, 1.35]);
    s.column(p.aluminium, x, z, 0.03, y, y + 2.6);
    s.column(p.cream, x, z, 0.5, y + 0.7, y + 0.75);
    for (const [dx, dz] of [[0.85, 0], [-0.85, 0], [0, 0.85], [0, -0.85]]) s.box(p.dark, [x + dx - 0.2, x + dx + 0.2, z + dz - 0.2, z + dz + 0.2], y + 0.4, y + 0.46);
    s.solid([x - 0.5, x + 0.5, z - 0.5, z + 0.5], y - 0.5, y + 0.75);
  }
}

/** Dark square basin cantilevered over a recessed foot, with an arching ring of jets round a central plume. */
function fountain(s: Site, group: THREE.Group, m: DistrictMaterials) {
  const { x, z, half, pool } = FOUNTAIN, stone = surface(0x6d6f70), top = PAVING + 1;
  const square: Array<readonly [number, number]> = [[x - half, z - half], [x + half, z - half], [x + half, z + half], [x - half, z + half]];
  const circle = Array.from({ length: 40 }, (_, i) => [x + pool * Math.cos(i * Math.PI / 20), z + pool * Math.sin(i * Math.PI / 20)] as const);
  s.prism(stone, square, PAVING + 0.4, top, [circle]);
  s.box(stone, [x - half + 0.7, x + half - 0.7, z - half + 0.7, z + half - 0.7], 13.4, PAVING + 0.5);
  s.solid([x - half, x + half, z - half, z + half], 13, top);
  s.column(m.plain(0x4f7480, 0.12, 0.25), x, z, pool, PAVING + 0.5, top - 0.18);

  const arcs = 26, drops = 16, plume = 260, count = arcs * drops + plume;
  const positions = new Float32Array(count * 3);
  const geometry = new THREE.BufferGeometry();
  const attribute = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute('position', attribute);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, top + 1.5, z), 5);
  const water = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xf4fafc, size: 0.09, transparent: true, opacity: 0.8, depthWrite: false }));
  group.add(water);
  const update = (t: number) => {
    for (let i = 0; i < count; i++) {
      const arc = i < arcs * drops;
      const seed = (i * 0.61803) % 1;
      const phase = arc ? ((i % drops) / drops + t * 0.9) % 1 : (seed + t * (0.55 + 0.2 * ((i * 0.37) % 1))) % 1;
      const angle = arc ? Math.floor(i / drops) / arcs * Math.PI * 2 : i * 2.39996;
      const reach = arc ? 0.35 + 2.15 * phase : 0.05 + 0.55 * phase * ((i * 0.71) % 1);
      const height = arc ? 4.6 * phase * (1 - phase) : (2.2 + 0.9 * ((i * 0.29) % 1)) * 4 * phase * (1 - phase);
      attribute.setXYZ(i, x + reach * Math.cos(angle), top - 0.15 + height, z + reach * Math.sin(angle));
    }
    attribute.needsUpdate = true;
  };
  update(0);
  return update;
}

/** Courts of the Fleet: angled concrete seats by the lawn, serpentine seat walls, red umbrellas and a shade sail. */
function fleetCourts(s: Site, p: Palette, m: DistrictMaterials) {
  const slab = (x: number, z: number, w: number, d: number, high: number, yaw = 0) => {
    const y = sampleElevation(x, z);
    s.turned(p.concrete, x, z, w, d, y - 0.4, y + high, yaw);
    s.solidTurned(x, z, w, d, y - 0.4, y + high, yaw, true);
  };
  for (const [x, z] of [[-408.5, 759.5], [-409.4, 764.7], [-410.4, 769.5], [-411.9, 774.5], [-413.4, 779.5]]) {
    slab(x, z, 1.9, 0.55, 0.45, 0.2);
    slab(x - 0.75, z + 0.95, 0.55, 1.5, 0.45, 0.2);
  }
  for (const [x, z0, z1, side] of [[-427, 791, 801, 1], [-410.5, 795, 802.5, -1]]) {
    const at = (t: number) => [x + side * Math.sin(t * Math.PI * 1.6) * 1.1, z0 + (z1 - z0) * t] as const;
    for (let i = 0; i < 9; i++) {
      const a = at(i / 9), b = at((i + 1) / 9);
      slab((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.42, Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.12, 0.5, Math.atan2(b[0] - a[0], b[1] - a[1]));
    }
  }
  const cone = new THREE.ConeGeometry(1, 1, 8, 1, true), red = m.plain(0xb23a2c, 0.8);
  red.side = THREE.DoubleSide;
  for (const [x, z] of [[-459, 791.8], [-400, 796.6]]) {
    const y = sampleElevation(x, z);
    s.shape(cone, red, x, y + 2.45, z, [1.35, 0.5, 1.35]);
    s.column(p.aluminium, x, z, 0.03, y, y + 2.6);
    s.column(p.cream, x, z, 0.5, y + 0.7, y + 0.75);
    for (const [dx, dz] of [[0.85, 0], [-0.85, 0], [0, 0.85], [0, -0.85]]) s.box(p.dark, [x + dx - 0.2, x + dx + 0.2, z + dz - 0.2, z + dz + 0.2], y + 0.4, y + 0.46);
    s.solid([x - 0.5, x + 0.5, z - 0.5, z + 0.5], y - 0.5, y + 0.75);
  }
}

/** White walls holding up the terraces round the sunken court between Bonner and Mayer. */
function court(s: Site, p: Palette) {
  const [n, f] = COURT_STAIR.entry, top = 14.6, floor = 10.15;
  for (const wall of [[-264.2, -263.9, 600, n], [-264.2, -263.9, f, 628.2], [-264.2, -240, 627.9, 628.2]] as const) {
    s.box(p.white, wall, 9, 14.75);
    s.solid(wall, 9, 15.5);
  }
  s.box(p.white, [-264.2, -263.9, n, f], 9, top);
  s.rail(p.frame, [[-264.05, 14.75, 600], [-264.05, 14.75, n]], 0.95, 4);
  s.rail(p.frame, [[-264.05, 14.75, f], [-264.05, 14.75, 628.05], [-249, 14.75, 628.05]], 0.95, 4);

  // Two switchback stairs share the entry landing: out along the wall to a half landing, then back beside it.
  const { x: [x0, x1, x2], turns } = COURT_STAIR, middle = (top + floor) / 2;
  const deck = (rect: Rect, y: number) => { s.box(p.concrete, rect, floor - 0.8, y); s.solid(rect, floor - 0.8, y, true); };
  deck([-265.8, x1, n, f], top);
  s.rail(p.frame, [[x1 - 0.06, top, n], [x1 - 0.06, top, f]], 0.95, 4);
  const flight = (x: number, wide: number, z0: number, y0: number, z1: number, y1: number) => {
    const steps = Math.round((y0 - y1) / 0.16), tread = (z1 - z0) / steps;
    for (let i = 0; i < steps; i++) {
      const a = z0 + tread * i, b = a + tread;
      s.box(p.concrete, [x - wide / 2, x + wide / 2, Math.min(a, b), Math.max(a, b)], floor - 0.8, y0 - (y0 - y1) * (i + 1) / steps);
    }
    s.ramp([x, y0, z0], [x, y1, z1], wide);
  };
  for (const [start, turn] of [[n, turns[0]], [f, turns[1]]]) {
    const out = Math.sign(turn - start), end = turn + out * (x2 - x1), wide = x1 - x0;
    deck([x0, x2, Math.min(turn, end), Math.max(turn, end)], middle);
    flight((x0 + x1) / 2, wide, start, top, turn, middle);
    flight((x1 + x2) / 2, x2 - x1, turn, middle, start, floor + 0.05);
    s.rail(p.frame, [[x1, top, start], [x1, middle, turn]], 0.95, 4);
    s.rail(p.frame, [[x2 - 0.06, floor, start], [x2 - 0.06, middle, turn], [x2 - 0.06, middle, end], [x0, middle, end]], 0.95, 4);
  }
}

/**
 * OpenStreetMap maps both flights 2 m further west, inside the terrace. They stand in the court here, against the
 * retaining wall, so the terrain needs no slot cut into it.
 */
const COURT_STAIR = { entry: [610.7, 617.1], turns: [603.4, 624.6], x: [-263.9, -262.2, -260.5] } as const;

/** Ramp from Ridge Walk up to Tata Hall's second level. */
function tataRamp(s: Site, p: Palette) {
  const stops: Array<[number, number, number]> = [[-302, sampleElevation(-302, 573) + 0.03, 573], [-350, 15, 552.5], [-383, 16.6, 538.6]];
  for (let i = 0; i < 2; i++) {
    const [a, b] = [stops[i], stops[i + 1]];
    s.beam(p.concrete, [a[0], a[1] - 0.2, a[2]], [b[0], b[1] - 0.2, b[2]], 3.2, 0.4);
    s.ramp(a, b, 3.2, 0.4);
    const length = Math.hypot(b[0] - a[0], b[2] - a[2]), [nx, nz] = [-(b[2] - a[2]) / length * 1.5, (b[0] - a[0]) / length * 1.5];
    for (const k of [-1, 1]) s.rail(p.aluminium, [[a[0] + nx * k, a[1], a[2] + nz * k], [b[0] + nx * k, b[1], b[2] + nz * k]], 1.07, 4);
    for (let d = 14; d < length - 1; d += 9) {
      const t = d / length, [x, z, y] = [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t, a[1] + (b[1] - a[1]) * t];
      if (y - sampleElevation(x, z) > 0.8) s.column(p.concrete, x, z, 0.3, sampleElevation(x, z) - 1, y - 0.35);
    }
  }
  s.box(p.concrete, [-397.4, -381.6, 535.4, 540.4], 16.2, 16.6);
  s.solid([-397.4, -381.6, 535.2, 540.4], 16.2, 16.6, true);
  s.rail(p.aluminium, [[-397.3, 16.6, 535.6], [-397.3, 16.6, 540.3], [-384.8, 16.6, 540.3]], 1.07, 4);
  for (const x of [-396.4, -390]) s.column(p.concrete, x, 539.6, 0.3, 10, 16.2);
}

export function revelleLandscape(m: DistrictMaterials): DistrictLandscape {
  const batch = new FacadeBatch(), s = new Site(batch, 0, 0, 0, 'revelle'), p = palette(m);
  plaza(s, p, m);
  umbrellas(s, p, m);
  const water = fountain(s, batch.group, m);
  court(s, p);
  fleetCourts(s, p, m);
  tataRamp(s, p);
  laJollaProject(s);
  const morse = buildMorsePole(s, batch.group);
  const colliders = s.finish();
  return { group: batch.finish(), colliders, animatedCallbacks: [water, morse] };
}
