import * as THREE from 'three';
import type { FacadeContext, FacadeResult, PlanPoint } from '../facadeKit';
import { Site } from '../sio/kit';
import { COMMUNICATION as ORIGIN } from './grid';
import { asl, laceStucco, Plan, row, type Hole, type Span } from './plan';

/*
 * Two storeys of cream stucco cut into the slope. Ridge Walk meets the upper floor on the west. The lower floor
 * opens south-east on a brick patio, under the corner that carries the name. The upper corner overhangs the
 * entrance and rests on one square post.
 */
const LOWER = 14.5, UPPER = 18.65, ROOF = 23.1, PARAPET = 23.35, HIGH = 23.9, SOFFIT = 17.4;

export function communication(context: FacadeContext): FacadeResult {
  const p = new Plan(Site.facade(context), ORIGIN), { site } = p, { m } = site;
  const mat = {
    stucco: laceStucco(m, 0xdccdb3), joint: m.plain(0xada38f, 0.95), coping: m.plain(0xe0dccf, 0.6, 0.1), gravel: site.tone(0x9c8c77, 0.97),
    bronze: m.plain(0x2c2621, 0.45, 0.5), dark: m.plain(0x1c1b1a, 0.8), soffit: m.plain(0xc6bba4, 0.95), metal: m.plain(0xb4b8b8, 0.45, 0.5),
    dish: m.plain(0xc9cccb, 0.6, 0.2), concrete: site.tone(0xb9b3a5), brick: site.pattern('block', 0x9a6756, 0.94), lamp: m.plain(0xfff1d0, 0.4),
    door: m.plain(0x4a4238, 0.55, 0.3),
  };

  // --- Openings. Studios fill most of the lower floor, so it is nearly blank. -------------------------------------
  const slot = { cols: 1, rows: 2, frame: mat.bronze };
  const upper: Span = [UPPER + 0.7, UPPER + 3.1];
  const holes: Hole[] = [
    ...row('sw', -21.1, [-7.6, 19.6], upper, 8, 1.25, slot),
    ...row('nw', -20.4, [-8.8, 7.4], upper, 6, 1.6, { ...slot, cols: 2 }),
    ...row('nw', -19.1, [-18.2, -9.8], upper, 3, 1.6, { ...slot, cols: 2 }),
    ...row('nw', -19, [8.6, 17], upper, 3, 1.6, { ...slot, cols: 2 }),
    ...row('ne', 17.6, [-18, -3.6], upper, 4, 1.25, slot),
    ...row('ne', 15.7, [-1.6, 14.4], upper, 4, 1.25, slot),
    ...row('se', 15.35, [3, 15], [19.7, 21.7], 4, 1.6, { cols: 2, frame: mat.bronze }),
    // Bronze glazing beside the overhang on both floors.
    { side: 'se', at: 15.35, along: [-12.9, -10.6], y: [LOWER + 0.05, SOFFIT - 0.1], cols: 2, rows: 2, frame: mat.bronze, door: true },
    { side: 'se', at: 15.35, along: [-12.9, -10.6], y: [19.2, 21.9], cols: 2, rows: 1, frame: mat.bronze },
    { side: 'se', at: 15.35, along: [-6.8, 1.6], y: [LOWER + 0.5, LOWER + 2.9], cols: 6, rows: 2, frame: mat.bronze },
    { side: 'se', at: 15.35, along: [-6.8, 1.6], y: [19.4, 21.8], cols: 6, rows: 1, frame: mat.bronze },
    { side: 'ne', at: -13.1, along: [16.4, 21], y: [19.4, 21.8], cols: 3, frame: mat.bronze },
    // Ridge Walk entrance.
    { side: 'sw', at: -21.1, along: [-12.9, -9.4], y: [UPPER + 0.05, UPPER + 2.7], cols: 4, rows: 2, frame: mat.bronze, door: true },
  ];

  // --- Main block ---------------------------------------------------------------------------------------------------
  const main: PlanPoint[] = [[-21.1, -13.4], [-18.8, -13.4], [-18.8, -19.1], [-9.3, -19.1], [-9.3, -20.4], [8, -20.4], [8, -19], [17.6, -19],
    [17.6, -2.6], [15.7, -2.6], [15.7, 15.35], [-21.1, 15.35]];
  p.walls(p.ring(main), [12, ROOF - 0.2], mat.stucco, holes);
  // South corner: the upper floor alone, over the open porch.
  p.walls(p.rect([-21.1, -13.1], [15.35, 22.1]), [SOFFIT, ROOF - 0.2], mat.stucco, holes);
  const roofline = p.ring([...main.slice(0, 11), [-13.1, 15.35], [-13.1, 22.1], [-21.1, 22.1]]);
  p.roof(roofline, ROOF, PARAPET, mat.gravel, mat.stucco, mat.coping);
  p.joints(mat.joint, roofline, [21.95]);
  p.joints(mat.joint, p.ring(main), [UPPER - 0.35]);
  // The north-west range carries a taller parapet that returns across the roof.
  const northRange = p.ring([[-18.8, -10], [-18.8, -19.1], [-9.3, -19.1], [-9.3, -20.4], [8, -20.4], [8, -19], [17.6, -19], [17.6, -2.6], [11.3, -2.6], [11.3, -9.2], [-17.5, -9.2], [-17.5, -10]]);
  p.band(mat.stucco, northRange, [PARAPET - 0.1, HIGH], -0.3, 0.303);
  p.band(mat.coping, northRange, [HIGH, HIGH + 0.06], -0.33, 0.39);

  // --- Porch under the south corner -----------------------------------------------------------------------------------
  p.box(mat.soffit, [-21, -13.15], [15.4, 22.05], [SOFFIT - 0.05, SOFFIT]);
  p.box(mat.stucco, [-21.1, -17.7], [15.35, 22.05], [12.6, SOFFIT], true);
  // The left half comes down to the ground on a base that stands a little proud.
  p.box(mat.stucco, [-21.35, -17.55], [15.6, 22.4], [12.6, 17.05], true);
  p.box(mat.stucco, [-14.25, -13.8], [21.25, 21.7], [13.8, SOFFIT], true);
  p.box(mat.brick, [-17.55, -13.1], [15.4, 22.45], [LOWER - 0.6, LOWER + 0.09], true, true);
  // Entrance glazing at the back of the porch.
  p.box(m.glass(0x241d17, 0xc99a5a), [-17.6, -13.1], [17.2, 17.24], [LOWER, SOFFIT]);
  p.block([-17.7, -13], [15.4, 17.24], [LOWER - 0.5, SOFFIT]);
  p.box(mat.dark, [-13.14, -13.1], [15.35, 17.24], [LOWER, SOFFIT]);
  for (const u of [-17.56, -16.4, -15.25, -14.1, -13.14]) p.onWall(mat.bronze, 'se', 17.24, [u - 0.05, u + 0.05], [LOWER, SOFFIT], [-0.04, 0.08]);
  for (const y of [LOWER + 0.06, LOWER + 2.3, SOFFIT - 0.06]) p.onWall(mat.bronze, 'se', 17.24, [-17.6, -13.1], [y - 0.06, y + 0.06], [-0.04, 0.07]);
  for (const u of [-15.42, -15.08]) p.onWall(mat.metal, 'se', 17.24, [u - 0.02, u + 0.02], [LOWER + 0.8, LOWER + 1.4], [0.08, 0.14]);
  for (const [u, v] of [[-16.4, 18.8], [-14.6, 18.8], [-16.4, 20.8], [-14.6, 20.8]]) p.column(mat.lamp, p.at(u, v), [SOFFIT - 0.07, SOFFIT - 0.045], 0.22);
  // One vertical joint splits the wall above the porch, and the name fills the overhanging part.
  p.onWall(mat.joint, 'se', 22.1, [-17.72, -17.69], [17.05, PARAPET], [0, 0.006]);
  p.text('Communication', 'se', 22.1, -15.42, 19.25, 0.74, '#2b2420', '700 100px Palatino, "Palatino Linotype", Georgia, serif');
  // Shallow bay with a canted side next to the porch.
  const bay = p.ring([[-10.4, 15.3], [-9.7, 16.3], [-7.6, 16.3], [-7.6, 15.3]]);
  p.walls(bay, [13.6, PARAPET], mat.stucco, [], { core: false });
  p.prism(mat.coping, bay, [PARAPET, PARAPET + 0.06]);

  // --- Single-storey studio wing on the east ------------------------------------------------------------------------------
  const studio = p.ring([[2.4, 15.35], [15.7, 15.35], [15.7, 9.2], [20.4, 9.2], [20.4, 24.6], [2.4, 24.6]]);
  p.walls(studio, [12.8, 18.65], mat.stucco, [
    { side: 'ne', at: 20.4, along: [11.2, 13], y: [LOWER - 0.2, LOWER + 2.1], cols: 2, frame: mat.bronze, fill: mat.door, door: true },
    { side: 'sw', at: 2.4, along: [17.2, 19.1], y: [LOWER + 0.02, LOWER + 2.2], cols: 2, frame: mat.bronze, door: true },
    ...row('se', 24.6, [3.6, 19.2], [LOWER + 2.2, LOWER + 3.1], 4, 2.4, { cols: 3, frame: mat.bronze }),
  ]);
  p.roof(studio, 18.85, 19.3, mat.gravel, mat.stucco, mat.coping);
  p.joints(mat.joint, studio, [16.6]);
  for (const u of [8.4, 14.4]) p.onWall(mat.joint, 'se', 24.6, [u - 0.012, u + 0.012], [13.6, 18.8], [0, 0.005]);

  // --- North-west garden wall, plant enclosure and the service yard --------------------------------------------------------
  const plant = p.ring([[5.7, -21.6], [20.3, -21.6], [20.3, -11.6], [17.6, -11.6], [17.6, -19], [8, -19], [8, -20.4], [5.7, -20.4]]);
  p.walls(plant, [12.4, 18.5], mat.stucco, [
    { side: 'ne', at: 20.3, along: [-18.4, -16.2], y: [15.2, 17.4], cols: 2, frame: mat.door, fill: mat.door, door: true },
  ], { core: false });
  p.roof(plant, 18.6, 19.4, mat.gravel, mat.stucco, mat.coping);
  p.box(mat.stucco, [-17.9, 5.7], [-21.35, -21.1], [15.6, 18.15], true);
  p.box(mat.coping, [-17.9, 5.7], [-21.38, -21.07], [18.15, 18.2]);
  p.box(mat.metal, [18.5, 19.8], [-20.4, -19], [18.6, 19.7]);
  // Roll-up door at the bottom of the yard, and the sloped shed roof over the ramp beside it.
  p.onWall(mat.door, 'ne', 17.6, [-9.8, -6.6], [13.2, 16.6], [0, 0.06]);
  for (let y = 13.45; y < 16.6; y += 0.28) p.onWall(mat.dark, 'ne', 17.6, [-9.8, -6.6], [y, y + 0.03], [0.06, 0.075]);
  p.onWall(mat.door, 'ne', 17.6, [-5.6, -4.6], [13.3, 15.4], [0, 0.06]);
  const shed = p.rect([15.7, 22.8], [-2.55, 5.9]);
  p.walls(shed, [12.4, 16], mat.stucco, [], { core: false });
  const corner = (u: number, y: number, v: number) => p.point(u, y, v);
  site.slab(mat.concrete, [corner(15.7, 15.95, -2.7), corner(20.2, 17.1, -2.7), corner(20.2, 17.1, 6.05), corner(15.7, 15.95, 6.05)], 0.18);
  site.slab(mat.concrete, [corner(20.2, 17.1, -2.7), corner(23.1, 16, -2.7), corner(23.1, 16, 6.05), corner(20.2, 17.1, 6.05)], 0.18);
  site.faces(mat.stucco, [-2.5, 5.85].map((v) => [corner(15.8, 15.8, v), corner(22.8, 15.8, v), corner(20.2, 16.95, v)]));

  // --- Roof: three satellite dishes, hatches and vents ----------------------------------------------------------------------
  for (const [u, v] of [[-3.9, -4.7], [2.9, -4.5], [-1.9, -0.6]]) dish(p, mat.dish, mat.metal, u, v);
  for (const [u, v, w, d, h] of [[-9.6, -15.1, 3.2, 3.3, 1.3], [-15.9, -12.2, 2.3, 2.1, 0.8], [-12.5, -10.8, 1.8, 1.7, 0.7], [-5.3, -12.1, 1.8, 1.7, 0.8],
    [1.5, -8.1, 1.3, 1.2, 0.8], [6.3, -7.9, 0.9, 0.9, 0.9], [15.2, -3.9, 1.2, 1.2, 0.8], [11.7, -0.9, 1.3, 1.2, 0.8], [-9, 14.5, 1.1, 1.1, 0.9], [-18.8, 20.4, 1, 1, 0.9]]) {
    p.box(mat.metal, [u - w / 2, u + w / 2], [v - d / 2, v + d / 2], [ROOF, ROOF + h]);
    p.box(mat.coping, [u - w / 2 - 0.06, u + w / 2 + 0.06], [v - d / 2 - 0.06, v + d / 2 + 0.06], [ROOF + h, ROOF + h + 0.06]);
  }
  for (const [u, v] of [[-13.4, 9], [-12.6, 9], [5.7, 7.8], [6.4, 7.8], [7.5, -10.6]]) p.column(mat.metal, p.at(u, v), [ROOF, ROOF + 0.7], 0.2);
  for (const [u, v, tall] of [[-2.9, -11.6, 3.2], [11.9, -4.9, 3.6], [14.3, -7.5, 2.6]]) {
    p.column(mat.metal, p.at(u, v), [ROOF, ROOF + tall], 0.05);
    for (const k of [0.62, 0.78, 0.94]) p.box(mat.metal, [u - 0.5, u + 0.5], [v - 0.015, v + 0.015], [ROOF + tall * k, ROOF + tall * k + 0.03]);
  }

  return site.finish();
}

/** Mesh dish about 3 m across on a steel stand, turned to the satellites over the southern sky. */
function dish(p: Plan, shell: THREE.Material, steel: THREE.Material, u: number, v: number) {
  const profile = Array.from({ length: 9 }, (_, i) => { const r = 1.55 * i / 8; return new THREE.Vector2(r, r * r / 4.4); });
  const aim = new THREE.Vector3(0.28, 0.95, 0.9).normalize();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), aim);
  const [x, z] = p.at(u, v), y = ROOF + 1.55, place = new THREE.Matrix4().compose(new THREE.Vector3(x, asl(y), z), turn, new THREE.Vector3(1, 1, 1));
  p.site.solid(shell, new THREE.LatheGeometry(profile, 24).applyMatrix4(place));
  // The same surface wound the other way, so the back shows too.
  const back = new THREE.LatheGeometry(profile, 24), index = back.index!;
  for (let i = 0; i < index.count; i += 3) { const a = index.getX(i); index.setX(i, index.getX(i + 1)); index.setX(i + 1, a); }
  back.deleteAttribute('normal');
  back.computeVertexNormals();
  p.site.solid(shell, back.applyMatrix4(place));
  const horn = new THREE.Vector3(0, 1.15, 0).applyMatrix4(place);
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3, rim = new THREE.Vector3(Math.cos(a) * 1.5, 0.52, Math.sin(a) * 1.5).applyMatrix4(place);
    p.site.beam(steel, rim.toArray(), horn.toArray(), 0.03);
  }
  p.site.box(steel, horn.x, horn.z, horn.y - 0.12, horn.y + 0.12, 0.2, 0.2);
  p.site.column(steel, x, z, asl(ROOF), asl(y + 0.05), 0.16);
  for (const [a, b] of [[0.7, 0.5], [-0.7, 0.5], [0, -0.8]]) p.site.beam(steel, [x + a, asl(ROOF + 0.02), z + b], [x, asl(ROOF + 1.1), z], 0.06);
}
