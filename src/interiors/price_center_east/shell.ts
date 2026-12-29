/** Floors, walls, glass, stairs and roof. Three levels around an atrium that narrows to the south. */
import * as THREE from 'three';
import type { At } from '../room';
import { bar, CEILING1, CEILING2, DEN, edge, F1, F2, F3, LOUNGE, roof, type Build, type P } from './kit';
import { MOSAIC } from './site';

const [WEST, INNER, SOUTH] = [137.6, 155.4, 170.7];
/** Middle and heads of the great stair. */
export const STAIR = { x: 158.6, foot: 141.5, width: 2.6 } as const;
/** East wall of The Loft and of the den below it. */
export const slant = (z: number): number => 178.2 - (z - 170.9) * 9.1 / 27.1;
export const outside = (build: Build): Record<'north' | 'lounge' | 'plaza' | 'court', THREE.Material> => ({
  north: build.room.outlook(166.5, 1.6, 121.6), lounge: build.room.outlook(144, 1.8, 106.4), plaza: build.room.outlook(152.6, 5.6, 174.2), court: build.room.outlook(180.4, 1.4, 173.4),
});

export function buildShell(b: Build, view: ReturnType<typeof outside>): void {
  floors(b); perimeter(b, view); upperWalls(b); roofs(b); stairs(b);
  // Columns stand under the edges of the galleries and again above.
  for (const z of [129.5, 137.5, 145.5]) { b.column(edge(z) + 0.75, z, F1, CEILING1 + 0.3); b.column(edge(z) + 0.75, z, F2, z > 130 ? CEILING2 : 7.4); b.column(154.7, z, F1, CEILING1 + 0.3, 0.6); }
  for (const [x, z] of [[163.6, 152], [172.6, 156], [177.4, 135], [177.4, 145], [177.2, 158.5], [161, 169.6], [170, 169.6]] as const) b.column(x, z, F1, CEILING1 + 0.3);
  b.column(172.6, 156, F2, CEILING2); b.column(161, 165, F2, CEILING2); b.column(171.4, 166, F2, CEILING2);
}

function floors({ room, m }: Build): void {
  room.sheet(m.floor, [[134.4, 121.5], [153.4, 121.5], [153.4, 126.3], [174.2, 126.3], [176, 123.2], [187.6, 123.2], [187.6, 158], [184.2, 158], [184.2, 170.6], [slant(170.6), 170.6], [slant(179.6), 179.6], [155.4, 179.6], [155.4, SOUTH], [WEST, SOUTH], [WEST, 122.6]], F1);
  room.sheet(m.oak, [[153.4, 108.6], [136.3, 108.6], [134.6, 121.5], [153.4, 121.5]], LOUNGE);
  room.sheet(m.den, [[155.4, 179.6], [slant(179.6), 179.6], [168.6, 197.4], [161.9, 197.4], [161.9, 198.4], [155.4, 198.4]], DEN);
  room.solid(130, 153.4, LOUNGE - 1.4, LOUNGE, 105, 121.5, { walkableTop: true });
  room.solid(130, 192, F1 - 0.6, F1, 121.4, 179.6, { walkableTop: true });
  room.solid(150, 192, DEN - 0.6, DEN, 179.5, 202, { walkableTop: true });
  // Teal and dark patches laid into the concrete, as in the food court.
  const patch = (material: THREE.Material, x: number, z: number, w: number, d: number, yaw: number): void => room.block(material, x, F1, z, yaw, w, 0.006, d, false, false);
  for (const [x, z, w, d, yaw] of [[164.5, 131, 3.4, 0.9, 0.25], [170.5, 139.4, 4.2, 0.8, 0.25], [163.4, 146.8, 2.8, 1.1, 0.25], [175.4, 152.4, 4.6, 0.8, 0.1], [180, 163.6, 3, 1, 0]] as const) patch(m.teal, x, z, w, d, yaw);
  for (const [x, z, w, d, yaw] of [[166.4, 135.2, 1.1, 5.2, 0.25], [172.6, 146, 1, 4.4, 0.25], [166.6, 157, 5.4, 0.9, 0]] as const) patch(m.dark, x, z, w, d, yaw);

  room.sheet(m.oak, [[136.4, 108.5], [154, 108.5], [154, 123.6], [136.4, 123.6]], F2);
  room.sheet(m.pale, [[152.2, 123.6], [INNER, 123.6], [INNER, 151], [163, 151], [169.3, 126.3], [174.2, 126.3], [176, 123.2], [187.6, 123.2], [187.6, 158], [184.2, 158], [184.2, 170.6], [WEST, SOUTH], [WEST, 151], [152.2, 151]], F2);
  const slab = (x0: number, x1: number, z0: number, z1: number, y: number): void => room.solid(x0, x1, y - 0.4, y, z0, z1, { walkableTop: true });
  slab(130, INNER, 105, 151, F2); slab(130, 190, 151, 171, F2); slab(169.3, 190, 121, 151, F2);
  room.solidAt(169.54, F2 - 0.4, 139.5, Math.atan2(-24.7, -6.3), 25.5, 0.4, 7, { walkableTop: true });

  room.sheet(m.pale, [[bar(134), 134], [bar(134) + 3.17, 134], [bar(163.5) + 3.17, 163.5], [174.75, 163.5], [174.75, SOUTH], [INNER, SOUTH], [INNER, 163.5], [bar(163.5), 163.5]], F3);
  slab(INNER, 174.75, 163.5, 171, F3);
  const run = 29.5 / Math.cos(0.3249);
  room.solidAt((bar(134) + bar(163.5)) / 2 + 1.5 * 0.948, F3 - 0.4, 148.75 + 1.5 * 0.319, Math.atan2(-29.5, bar(163.5) - bar(134)), run, 0.4, 3, { walkableTop: true });
}

function perimeter(b: Build, view: ReturnType<typeof outside>): void {
  const { room, m } = b, wall = (a: P, c: P, y0: number, y1: number, material: THREE.Material = m.white): void => room.wall(material, a, c, y0, y1);
  // Drive side.
  b.glazing(view.north, [174.3, 126.3], [INNER, 126.3], F1, 10.1, 1.55, 5);
  b.glazing(view.north, [187.4, 123.2], [176, 123.2], F1, 5.8, 1.5, 3); b.glazing(view.north, [176, 123.2], [174.2, 126.3], F1, 5.8, 1.5, 3);
  room.box(m.white, 174.2, 187.7, CEILING1 + 0.1, F2, 123.3, 123.5);
  // Porch of the drive doors, and the door to the bridge above it.
  room.box(m.dark, 164.1, 169.9, 2.05, 2.35, 126.4, 126.75); for (const x of [164.1, 167, 169.8]) room.box(m.dark, x, x + 0.12, F1, 2.1, 126.4, 126.75);
  doorway(b, 165.7, F1, 126.42, 2.1); doorway(b, 168.3, F1, 126.42, 2.1); doorway(b, 171.1, F2, 126.42, 1.7);
  wall([153.4, 126.35], [INNER, 126.35], F1, CEILING1 + 0.3);
  // The studio over the lounge.
  b.glazing(view.lounge, [154, 108.5], [136.4, 108.5], 4.52, 8.78, 1.22, 1); wall([154, 108.45], [136.4, 108.45], F2, 4.52); wall([154, 108.45], [136.4, 108.45], 8.78, 9.3);
  // The lounge.
  b.glazing(view.lounge, [153.4, 108.6], [136.3, 108.6], LOUNGE, CEILING1 + 0.1, 1.75, 1); b.glazing(view.lounge, [136.3, 108.6], [134.5, 122.6], LOUNGE, CEILING1 + 0.1, 1.75, 1); b.glazing(view.lounge, [153.4, 126.3], [153.4, 108.6], LOUNGE, CEILING1 + 0.1, 1.75, 1);
  doorway(b, 138.8, LOUNGE, 108.72, 2.2);
  wall([153.4, 126.3], [153.4, 121.4], F1, LOUNGE); wall([134.6, 121.4], [134.5, 122.7], F1, LOUNGE); wall([134.3, 122.7], [WEST, 122.7], F1, CEILING1 + 0.3);
  wall([WEST, 122.6], [WEST, SOUTH], F1, CEILING1 + 0.3); wall([WEST, SOUTH], [155.5, SOUTH], F1, CEILING1 + 0.3);
  // The den.
  wall([155.5, SOUTH], [155.5, 180.3], DEN, CEILING1 + 0.3, m.cast);
  b.glazing(view.plaza, [155.4, 180.3], [155.4, 198.4], DEN, 6.4, 1.45, 3); b.glazing(view.plaza, [155.4, 198.4], [161.9, 198.4], DEN, 6.4, 1.45, 3);
  room.box(m.dark, 155.45, 161.9, 1.85, 3.1, 198.2, 198.34);
  wall([161.9, 198.5], [161.9, 197.3], DEN, CEILING1 + 0.3);
  b.glazing(view.court, [161.9, 197.4], [168.4, 197.4], DEN, 2, 1.9, 1); b.glazing(view.court, [168.4, 197.4], [177.4, 170.6], DEN, 2, 1.9, 1);
  wall([161.9, 197.4], [168.5, 197.4], 2, CEILING1 + 0.3); wall([168.4, 197.5], [177.4, 170.6], 2, CEILING1 + 0.3);
  // The south court.
  b.glazing(view.court, [176.9, 170.6], [184.2, 170.6], F1, 11.3, 1.45, 4); doorway(b, 180.5, F1, 170.48, 2.4);
  room.box(m.white, 176.9, 184.2, CEILING1, F2, 170.35, 170.52);
  wall([184.2, 170.7], [184.2, 158], F1, 11.3); wall([184.2, 158], [187.7, 158], F1, CEILING2 + 0.1); wall([187.6, 158], [187.6, 123.1], F1, CEILING2 + 0.1);
  // Plaza side of level 2, with the scatter of small windows over the doors.
  windowWall(b, view.plaza);
  for (const x of [149, 151.6, 154]) doorway(b, x, F2, SOUTH - 0.12, 2);
  b.glazing(view.plaza, [INNER, 170.8], [159.72, 170.8], F2, 12.95, 1.4, 4);
  // The Loft is entered between these two.
  wall([159.7, SOUTH], [165.4, SOUTH], F2, 10.6); wall([168.2, SOUTH], [177, SOUTH], F2, 10.6); wall([165.4, SOUTH], [168.2, SOUTH], 6.1, 10.6);
}

/** Two glazed leaves in a dark frame, seen from inside. */
function doorway({ room, m }: Build, x: number, y: number, z: number, width: number): void {
  for (const s of [-1, 0, 1]) room.box(m.black, x + s * width / 2 - 0.05, x + s * width / 2 + 0.05, y, y + 2.35, z - 0.05, z + 0.05);
  room.box(m.black, x - width / 2, x + width / 2, y + 2.25, y + 2.4, z - 0.05, z + 0.05); room.box(m.black, x - width / 2, x + width / 2, y, y + 0.16, z - 0.04, z + 0.04);
  const inner = z > 150 || z < 109 && z > 200 ? -0.1 : 0.1;
  for (const s of [-1, 1]) room.bar(m.steel, [x + s * 0.12, y + 0.85, z + inner], [x + s * 0.12, y + 1.35, z + inner], 0.035);
  room.box(m.dark, x - width / 2, x + width / 2, y, y + 0.012, z > 150 ? z - 1.5 : z + 0.1, z > 150 ? z - 0.1 : z + 1.5);
}

function windowWall({ room, m }: Build, view: THREE.Material): void {
  const [x0, x1, y0, y1] = [WEST, INNER, F2, 9.9], shape = new THREE.Shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const [x, y, w, h] of MOSAIC) shape.holes.push(new THREE.Path([[x - w / 2, y], [x - w / 2, y + h], [x + w / 2, y + h], [x + w / 2, y]].map(([u, v]) => new THREE.Vector2(u, v))));
  // Thick enough that the windows have deep white reveals. The doors are cut out as well.
  for (const x of [149, 151.6, 154]) shape.holes.push(new THREE.Path([[x - 1, y0 + 0.01], [x - 1, y0 + 2.35], [x + 1, y0 + 2.35], [x + 1, y0 + 0.01]].map(([u, v]) => new THREE.Vector2(u, v))));
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false }), m.white);
  mesh.position.z = SOUTH - 0.24; mesh.receiveShadow = true; room.group.add(mesh);
  room.wall(view, [141, SOUTH + 0.07], [x1, SOUTH + 0.07], y0, 9.6, 0.01, false);
  room.solid(x0, x1, y0, y1, SOUTH - 0.24, SOUTH + 0.2);
  const inks = [m.red, m.ochre, m.teal, m.blue];
  MOSAIC.forEach(([x, y, w, h], i) => { if (i % 2) room.box(inks[(i >> 1) % 4], x - w / 2 - 0.05, x + w / 2 + 0.05, y - 0.06, y, SOUTH - 0.3, SOUTH - 0.1); else room.box(inks[(i >> 1) % 4], x - w / 2 - 0.06, x - w / 2, y, y + h, SOUTH - 0.3, SOUTH - 0.1); });
}

function upperWalls(b: Build): void {
  const { room, m } = b, wall = (a: P, c: P, y0: number, y1: number, material: THREE.Material = m.white): void => room.wall(material, a, c, y0, y1);
  // Studio and ballroom.
  wall([136.4, 108.4], [136.4, 123.7], F2, 9.3); wall([154, 108.4], [154, 123.7], F2, 9.3); wall([136.3, 123.7], [152.6, 123.7], F2, 9.3); wall([154.6, 123.7], [INNER + 0.1, 123.7], F2, 9.3);
  room.wall(m.white, [152.6, 123.7], [154.6, 123.7], F2 + 2.4, 9.3, 0.2, false);
  wall([INNER + 0.05, 123.6], [INNER + 0.05, 126.4], F2, 10.4); wall([INNER, 126.35], [153.4, 126.35], F2 - 0.7, F2);
  wall([WEST, 123.6], [WEST, SOUTH], F2, 9.9);
  for (const [z0, z1] of [[123.6, 131], [133.4, 143], [145.4, 151]] as const) wall([152.2, z0], [152.2, z1], F2, 8.9, m.green);
  for (const z of [131, 143]) room.wall(m.green, [152.2, z], [152.2, z + 2.4], F2 + 2.5, 8.9, 0.2, false);
  wall([WEST, 151.1], [INNER + 0.1, 151.1], F2 + 3, 9.9); wall([WEST, 151.1], [152.3, 151.1], F2, F2 + 3.1);
  // Upper walls of the atrium follow the slope of the roof.
  const up = (x0: number, z0: number, x1: number, z1: number, low: number): [At, At, At, At] => [[x0, low, z0], [x1, low, z1], [x1, roof(z1), z1], [x0, roof(z0), z0]];
  b.faces(m.sheer, [
    up(INNER, 126.3, INNER, 151, 6.5), up(INNER, 151, INNER, 171, 9.7),
    up(bar(126.3), 126.3, bar(134), 134, 7.2), up(bar(134), 134, bar(163.5), 163.5, 10.5), up(bar(163.5), 163.5, bar(170.8), 170.8, 10.5),
    [[INNER, 12.8, 170.75], [159.8, 12.8, 170.75], [159.8, 13.1, 170.75], [INNER, 13.1, 170.75]],
  ]);
  room.box(m.white, INNER, bar(126.3), 10.05, 10.5, 126.3, 126.45);
  room.solid(INNER - 0.15, INNER + 0.05, 6.5, 13, 126, 171.2); room.solid(171.8, 175.2, F3 - 0.4, F3, 133.9, 136.6, { walkableTop: true });
  // Edges of the floors.
  wall([INNER, 126.3], [INNER, 151], CEILING1 - 0.05, F2 - 0.001); wall([INNER, 151], [163, 151], CEILING1 - 0.05, F2 - 0.001); wall([163, 151], [169.3, 126.3], CEILING1 - 0.05, F2 - 0.001);
  wall([bar(134), 134], [bar(163.5), 163.5], CEILING2 - 0.05, F3 - 0.001); wall([bar(163.5), 163.5], [INNER, 163.5], CEILING2 - 0.05, F3 - 0.001); wall([174.75, 163.5], [174.75, SOUTH], CEILING2 - 0.05, F3 - 0.001);
  // Long slots in the high east wall.
  for (const [z, y, l] of [[128.6, 9, 2.4], [131, 8.2, 2]] as const) room.wall(m.dark, [bar(z) - 0.02, z], [bar(z + l) - 0.02, z + l], y, y + 0.32, 0.03, false);
  // Level 3: offices behind the gallery, the lounge at the south end, and the tall space of the link.
  const back = (z: number): P => [bar(z) + 3.17, z];
  wall([bar(134), 134], back(134), F3, 10.6, m.green); wall([bar(163.5) + 3, 163.5], [174.8, 163.5], F3, 10.6);
  wall(back(133.9), back(163.5), F3, 10.6, m.green);
  wall([174.75, 160], [174.75, 163.6], CEILING2, 11.4); wall([174.7, 160], [184.3, 160], CEILING2, 11.4); room.wall(m.white, [174.75, 163.5], [174.75, SOUTH], 10.4, 11.4, 0.2, false);
  // The guards.
  b.guard([INNER, 126.5], [INNER, 151], F2); b.guard([INNER, 151], [STAIR.x - 1.3, 151], F2); b.guard([STAIR.x + 1.3, 151], [163, 151], F2); b.guard([163, 151], [169.26, 126.5], F2);
  b.guard([bar(134.1), 134.1], [bar(163.5), 163.5], F3); b.guard([bar(163.5), 163.5], [INNER + 0.1, 163.5], F3); b.guard([174.75, 163.6], [174.75, 167.3], F3); b.guard([174.75, 169.5], [174.75, SOUTH], F3);
}

function roofs(b: Build): void {
  const { room, m } = b;
  // The roof of the atrium with its two skylights at the bottom of deep white wells.
  const wells = [[156, 163.6, 129.4, 135.8], [156, 161, 144, 150.6]] as const;
  const shape = new THREE.Shape([[INNER, 126.2], [bar(126.2), 126.2], [bar(171), 171], [INNER, 171]].map(([x, z]) => new THREE.Vector2(x, z)));
  for (const [x0, x1, z0, z1] of wells) shape.holes.push(new THREE.Path([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector2(x, z))));
  const flat = new THREE.ShapeGeometry(shape), at = flat.getAttribute('position');
  for (let i = 0; i < at.count; i++) { const z = at.getY(i); at.setXYZ(i, at.getX(i), roof(z), z); }
  flat.computeVertexNormals();
  const lid = new THREE.Mesh(flat, m.sheer); lid.receiveShadow = true; room.group.add(lid);
  for (const [x0, x1, z0, z1] of wells) {
    const rise = 1.1, side = (ax: number, az: number, bx: number, bz: number): [At, At, At, At] => [[ax, roof(az), az], [bx, roof(bz), bz], [bx, roof(bz) + rise, bz], [ax, roof(az) + rise, az]];
    b.faces(m.sheer, [side(x0, z0, x1, z0), side(x1, z0, x1, z1), side(x1, z1, x0, z1), side(x0, z1, x0, z0)]);
    b.faces(m.sky, [[[x0, roof(z0) + rise, z0], [x1, roof(z0) + rise, z0], [x1, roof(z1) + rise, z1], [x0, roof(z1) + rise, z1]]]);
    for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / Math.round((x1 - x0) / 1.25)) room.bar(m.white, [x, roof(z0) + rise - 0.08, z0], [x, roof(z1) + rise - 0.08, z1], 0.09, true, false);
    for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 4) room.bar(m.white, [x0, roof(z) + rise - 0.08, z], [x1, roof(z) + rise - 0.08, z], 0.09, true, false);
  }
  const lid1 = CEILING1 + 0.3;
  room.sheet(m.black, [[134.2, 108.4], [153.5, 108.4], [153.5, 126.3], [INNER, 126.3], [INNER, 151], [163, 151], [169.3, 126.3], [174.2, 126.3], [176, 123.2], [187.6, 123.2], [187.6, 158], [184.2, 158], [184.2, 170.7], [slant(SOUTH), SOUTH], [168.5, 197.5], [162, 197.5], [162, 198.5], [155.3, 198.5], [155.3, SOUTH], [WEST, SOUTH], [WEST, 122.6], [134.2, 122.6]], lid1, true);
  const open = (x: number, z: number): boolean => z > 151.2 || x > edge(z) + 0.15 && (x < 176 || z > 123.4) && (x > 174.2 || z > 126.4);
  b.slats(163.3, 187.5, 123.4, 158, CEILING1, open); b.slats(155.6, 163.2, 151.2, 170.6, CEILING1); b.slats(163.3, 184.1, 158, 170.6, CEILING1);
  // Timber battens over the lounge, a plain pale slab over the den.
  b.slats(134.8, 153.3, 108.7, 121.3, CEILING1, (x, z) => x > 136.5 - (z - 108.6) * 0.13, m.batten);
  room.sheet(m.trim, [[155.5, 170.8], [slant(170.8), 170.8], [168.4, 197.4], [161.9, 197.4], [161.9, 198.4], [155.5, 198.4]], CEILING1 + 0.02, true);
  room.sheet(m.ceiling, [[134.4, 121.3], [153.4, 121.3], [153.4, 126.3], [INNER, 126.3], [INNER, 170.7], [WEST, 170.7], [WEST, 122.6], [134.4, 122.6]], CEILING1 + 0.02, true);

  room.sheet(m.dark, [[136.4, 108.4], [154, 108.4], [154, 123.7], [136.4, 123.7]], 9.25, true);
  room.sheet(m.ceiling, [[WEST, 123.7], [152.2, 123.7], [152.2, 151], [WEST, 151]], 8.8, true);
  room.sheet(m.ceiling, [[152.1, 123.7], [INNER, 123.7], [INNER, 151.1], [152.1, 151.1]], 6.55, true);
  room.sheet(m.ceiling, [[WEST, 151], [INNER, 151], [INNER, 170.8], [WEST, 170.8]], 9.8, true);
  room.sheet(m.ceiling, [[bar(126.3), 126.3], [176, 126.3], [187.6, 126.3], [187.6, 158], [184.2, 158], [184.2, 160], [174.75, 160], [174.75, 170.8], [INNER, 170.8], [INNER, 163.5], [bar(163.5), 163.5]], CEILING2, true);
  room.sheet(m.ceiling, [[174.2, 126.4], [176, 123.1], [187.7, 123.1], [187.7, 126.4]], 5.78, true); room.box(m.white, 174.2, 187.7, 5.78, CEILING2, 126.3, 126.45);
  room.sheet(m.ceiling, [[174.75, 160], [184.2, 160], [184.2, 170.8], [174.75, 170.8]], 11.3, true);
  room.sheet(m.ceiling, [[bar(134), 134], [bar(134) + 3.17, 134], [bar(163.5) + 3.17, 163.5], [174.75, 163.5], [174.75, 170.8], [bar(170.8), 170.8]], 10.5, true);
}

function stairs(b: Build): void {
  const { room, m } = b, { x, foot, width } = STAIR, half = 2.325, side = width / 2 + 0.04, top = foot + 9.52;
  room.stairs(m.cast, x, F1, foot, 0, width, half); room.box(m.cast, x - width / 2, x + width / 2, F1 + half - 0.35, F1 + half, foot + 4.06, foot + 5.46, 'walk');
  room.stairs(m.cast, x, F1 + half, foot + 5.46, 0, width, half);
  // White stringers, thin steel nosings, guards of perforated sheet.
  for (const s of [-1, 1]) {
    const u = x + s * side, y1 = F1 + half;
    b.faces(m.sheer, [[[u, F1, foot - 0.1], [u, F1 + 0.35, foot - 0.1], [u, y1 + 0.12, foot + 4.06], [u, y1 - 0.5, foot + 4.06]], [[u, y1 - 0.5, foot + 4.06], [u, y1 + 0.12, foot + 4.06], [u, y1 + 0.12, foot + 5.46], [u, y1 - 0.5, foot + 5.46]], [[u, y1 - 0.5, foot + 5.46], [u, y1 + 0.12, foot + 5.46], [u, F2 + 0.1, top], [u, F2 - 0.62, top]]]);
    b.guard([u, foot], [u, foot + 4.06], F1 + 0.12, y1 + 0.12); b.guard([u, foot + 4.06], [u, foot + 5.46], y1 + 0.12); b.guard([u, foot + 5.46], [u, top], y1 + 0.12, F2 + 0.1);
  }
  for (let i = 0; i < 28; i++) { const z = foot + i * 0.29 + (i > 13 ? 1.4 : 0), y = F1 + (i + 1) * half / 14; room.box(m.steel, x - width / 2, x + width / 2, y - 0.03, y + 0.004, z, z + 0.03); }
  room.box(m.blue, x - 1.2, x + 1.2, F1, F1 + 1.55, foot + 4.3, foot + 5.3, true);
  // From level 2 to level 3, along the glass of the south court.
  room.stairs(m.steel, 182, F2, 168.4, -Math.PI / 2, 2.1, F3 - F2, 0.29, true);
  for (const s of [-1, 1]) { const v = 168.4 + s * 1.09; b.guard([182, v], [174.75, v], F2 + 0.12, F3 + 0.1); room.bar(m.white, [182.1, F2 + 0.05, v], [174.75, F3 - 0.1, v], 0.14, true, false); }
  // Down to the food court from the lounge, and on down to the den.
  room.stairs(m.cast, 144, F1, 123.24, Math.PI, 18.8, 1);
  const wide = slant(179.6) - 155.6; room.stairs(m.cast, 155.6 + wide / 2, DEN, 181.05, Math.PI, wide, F1 - DEN);
  for (const u of [140, 144, 148]) { b.f.rail([u, 123.3], [u, 121.4], F1, LOUNGE); } for (const u of [160.4, 165.4, 170]) b.f.rail([u, 181.1], [u, 179.6], DEN, F1);
}
