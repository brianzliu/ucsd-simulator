import * as THREE from 'three';
import { PartKit } from '../../propKit';

/** Outdoor furniture of Seventh College, seen in the photographs listed in map-agents/areas/seventh/refs/SOURCES.md. */
export interface SiteFurniture {
  body(): THREE.BufferGeometry;
  /** Half width, height and half depth of its collider. */
  half: readonly [number, number, number];
}

const BLACK = 0x25282a, STEEL = 0x555b5c, WOOD = 0x94704a, CONCRETE = 0xb9b1a1;

/** Market umbrella: a shallow pyramid on ribs. */
function umbrella(kit: PartKit, color: number, reach: number, sides: number) {
  kit.post(0.024, 0.024, 2.55, 0, 0, 0, 0x8d7a5c, 6)
    .add(new THREE.CylinderGeometry(0.03, reach, 0.52, sides, 1, true).toNonIndexed().rotateY(Math.PI / sides).translate(0, 2.42, 0), color)
    .add(new THREE.CylinderGeometry(reach, 0.03, 0.5, sides, 1, true).toNonIndexed().rotateY(Math.PI / sides).rotateX(Math.PI).translate(0, 2.4, 0), color);
}

/** Table with two attached benches, 1.9 m long. */
function picnicTable(kit: PartKit, top: number, seat: number, legs: number, slats: number) {
  const plank = 0.78 / slats;
  for (let i = 0; i < slats; i++) kit.box(1.9, 0.05, plank - (slats > 1 ? 0.015 : 0), 0, 0.75, -0.39 + (i + 0.5) * plank, top);
  for (const z of [-0.7, 0.7]) kit.box(1.8, 0.05, 0.3, 0, 0.45, z, seat);
  for (const x of [-0.68, 0.68]) kit.box(0.07, 0.72, 0.08, x, 0.36, -0.2, legs).box(0.07, 0.72, 0.08, x, 0.36, 0.2, legs)
    .box(0.06, 0.06, 1.5, x, 0.39, 0, legs).box(0.06, 0.44, 0.06, x, 0.21, -0.72, legs).box(0.06, 0.44, 0.06, x, 0.21, 0.72, legs);
}

function cafeChair(kit: PartKit, x: number, z: number) {
  const back = Math.atan2(x, z), at = (r: number, side: number): [number, number] => [x + Math.sin(back) * r + Math.cos(back) * side, z + Math.cos(back) * r - Math.sin(back) * side];
  kit.post(0.2, 0.2, 0.03, x, 0.43, z, BLACK, 10);
  for (const [r, s] of [[-0.14, -0.14], [-0.14, 0.14], [0.14, -0.14], [0.14, 0.14]]) { const [px, pz] = at(r, s); kit.box(0.022, 0.44, 0.022, px, 0.22, pz, BLACK); }
  const [ax, az] = at(0.2, -0.17), [bx, bz] = at(0.24, 0), [cx, cz] = at(0.2, 0.17);
  kit.tube([[ax, 0.44, az], [ax, 0.78, az], [bx, 0.88, bz], [cx, 0.78, cz], [cx, 0.44, cz]], 0.014, BLACK, 8, 4);
}

function cafeSet(shade: boolean): THREE.BufferGeometry {
  const kit = new PartKit().post(0.4, 0.4, 0.03, 0, 0.72, 0, BLACK, 14).post(0.03, 0.03, 0.72, 0, 0, 0, BLACK, 6).post(0.24, 0.26, 0.03, 0, 0, 0, BLACK, 10);
  for (const a of shade ? [0.4, 2.2, 4.4] : [0.2, 3.3]) cafeChair(kit, Math.sin(a) * 0.72, Math.cos(a) * 0.72);
  if (shade) umbrella(kit, 0xc79a63, 1.35, 8);
  return kit.build();
}

const kitOf = (draw: (kit: PartKit) => unknown) => () => { const kit = new PartKit(); draw(kit); return kit.build(); };

export const SITE_FURNITURE: Record<string, SiteFurniture> = {
  bench: { half: [0.9, 0.85, 0.28], body: kitOf((kit) => {
    for (let i = 0; i < 4; i++) kit.box(1.8, 0.04, 0.095, 0, 0.45, -0.17 + i * 0.115, WOOD);
    for (let i = 0; i < 3; i++) kit.box(1.8, 0.09, 0.035, 0, 0.58 + i * 0.12, -0.25 - i * 0.02, WOOD, -0.14);
    for (const x of [-0.72, 0.72]) kit.box(0.06, 0.43, 0.05, x, 0.215, 0.17, STEEL).box(0.06, 0.86, 0.05, x, 0.43, -0.24, STEEL, -0.1).box(0.06, 0.05, 0.46, x, 0.41, 0, STEEL);
  }) },
  bike_rack: { half: [1.2, 0.85, 0.3], body: kitOf((kit) => {
    for (const x of [-1.1, -0.37, 0.37, 1.1]) kit.tube([[x, -0.05, -0.28], [x, 0.66, -0.28], [x, 0.84, -0.14], [x, 0.84, 0.14], [x, 0.66, 0.28], [x, -0.05, 0.28]], 0.028, BLACK, 12, 5);
  }) },
  lamp: { half: [0.12, 4.4, 0.12], body: kitOf((kit) => kit.box(0.34, 0.1, 0.34, 0, 0.05, 0, 0x8d8a82).box(0.13, 4.5, 0.13, 0, 2.25, 0, BLACK)
    .box(0.62, 0.16, 0.42, 0.34, 4.5, 0, BLACK).box(0.5, 0.02, 0.32, 0.36, 4.41, 0, 0xe8e2c8)) },
  trash_station: { half: [0.62, 1, 0.3], body: kitOf((kit) => {
    for (const [x, color] of [[-0.31, 0x4c5557], [0.31, 0x2b68a4]]) kit.box(0.56, 0.9, 0.56, x, 0.5, 0, color).box(0.6, 0.07, 0.6, x, 0.98, 0, BLACK).box(0.34, 0.13, 0.02, x, 0.8, 0.285, 0x121415);
  }) },
  // Green top and navy benches in the west courts; timber on the Bistro terrace.
  picnic_table: { half: [0.95, 0.78, 0.85], body: kitOf((kit) => picnicTable(kit, 0x3c8f70, 0x2b3f63, 0x2b3f63, 1)) },
  umbrella_table: { half: [0.95, 0.78, 0.85], body: kitOf((kit) => { picnicTable(kit, WOOD, WOOD, STEEL, 5); umbrella(kit, 0xc62f22, 1.75, 4); }) },
  cafe_table: { half: [0.4, 0.75, 0.4], body: () => cafeSet(false) },
  cafe_umbrella: { half: [0.4, 0.75, 0.4], body: () => cafeSet(true) },
  // Board-smooth concrete seat box along the galleries, open towards the walk.
  seat_box: { half: [1.3, 0.62, 0.48], body: kitOf((kit) => kit.box(2.6, 0.42, 0.62, 0, 0.21, 0.13, CONCRETE).box(2.6, 0.78, 0.2, 0, 0.39, -0.36, CONCRETE)
    .box(0.2, 0.62, 0.92, -1.2, 0.31, 0, CONCRETE).box(0.2, 0.62, 0.92, 1.2, 0.31, 0, CONCRETE)) },
  raised_bed: { half: [1.2, 0.45, 0.55], body: kitOf((kit) => {
    for (const z of [-0.53, 0.53]) for (const y of [0.11, 0.34]) kit.box(2.4, 0.21, 0.05, 0, y, z, WOOD);
    for (const x of [-1.18, 1.18]) for (const y of [0.11, 0.34]) kit.box(0.05, 0.21, 1.06, x, y, 0, WOOD);
    kit.box(2.32, 0.38, 1.02, 0, 0.19, 0, 0x4a3524);
  }) },
  grill: { half: [0.3, 1.05, 0.25], body: kitOf((kit) => kit.post(0.05, 0.05, 0.75, 0, 0, 0, BLACK, 8).box(0.56, 0.24, 0.42, 0, 0.87, 0, BLACK).box(0.52, 0.02, 0.38, 0, 1, 0, 0x7b7f80)
    .box(0.1, 0.03, 0.16, 0.34, 0.95, 0.12, BLACK)) },
  bollard: { half: [0.09, 1, 0.09], body: kitOf((kit) => kit.post(0.085, 0.085, 0.86, 0, 0, 0, BLACK, 12).post(0.075, 0.075, 0.09, 0, 0.86, 0, 0xe6dcc0, 12).post(0.088, 0.088, 0.05, 0, 0.95, 0, BLACK, 12)) },
};
