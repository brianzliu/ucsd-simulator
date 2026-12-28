import type { DistrictMaterials, PlanPoint } from '../facadeKit';
import type { DistrictLandscape } from '../index';
import { rect, Site } from '../sio/kit';
import { ground, lowWall, Planting, up } from './labKit';

/*
 * Ground beside the lecture hall, Data Science and the recording centre: beds, low walls, name signs, seats, bicycle
 * racks and steps, from the aerial and the photographs in map-agents/areas/warren/refs/SOURCES.md.
 */
export function labGrounds(materials: DistrictMaterials): DistrictLandscape {
  const s = Site.ground('warren_lab_grounds', materials), { m } = s, plants = new Planting();
  const block = s.pattern('block', 0xb7b1a3, 0.93), tan = s.pattern('block', 0xc0ad8a, 0.93), cast = s.tone(0xc9c4b6), mulch = s.ground('mulch', 0x6b4a34), gravel = s.ground('mulch', 0x9c8468), dark = m.plain(0x2d3033, 0.65, 0.2), wood = m.plain(0x9c7a55, 0.85), steel = m.plain(0x8f9698, 0.45, 0.5);
  const glow = m.glass(0xf6e6c4, 0xffd9a0), cream = m.plain(0xe7e3d8, 0.7);
  const bed = (ring: readonly PlanPoint[], material = mulch) => s.drape(material, ring, 0.2, 2);

  // --- Lecture hall court: bark, two small trees and a cast kerb -------------------------------------------------------
  bed(rect(323.6, 30.4, 330.4, 45)); s.band(cast, rect(323.5, 30.3, 330.5, 45.1), up(ground(327, 38) - 0.6), up(ground(327, 38) + 0.3), -0.15, 0.2);
  plants.bed(324, 31, 330, 36, 1.5, ['shrub', 'grass', 'shrub']); plants.bed(324, 38, 330, 44.6, 1.7, ['shrub', 'grass']);
  // Notice pillars, bins and racks outside the west doors.
  for (const x of [289.6, 292.2]) { const y = ground(x, 21.4); s.column(cast, x, 21.4, up(y - 0.1), up(y + 2), 0.85, true); s.column(dark, x, 21.4, up(y + 2), up(y + 2.12), 1); }
  for (const x of [303.6, 304.3]) { const y = ground(x, 26.9); s.box(dark, x, 26.9, up(y), up(y + 1), 0.55, 0.55, 0, true); }
  const rack = (x: number, z: number, count: number, alongX: boolean, pitch = 0.9) => { for (let i = 0; i < count; i++) {
    const px = x + (alongX ? i * pitch : 0), pz = z + (alongX ? 0 : i * pitch), y = up(ground(px, pz)), dx = alongX ? 0 : 0.35, dz = alongX ? 0.35 : 0;
    s.beam(steel, [px - dx, y - 0.05, pz - dz], [px - dx, y + 0.85, pz - dz], 0.05); s.beam(steel, [px + dx, y - 0.05, pz + dz], [px + dx, y + 0.85, pz + dz], 0.05); s.beam(steel, [px - dx, y + 0.85, pz - dz], [px + dx, y + 0.85, pz + dz], 0.05);
    s.collide(px, pz, y, y + 0.85, alongX ? 0.1 : 0.75, alongX ? 0.75 : 0.1);
  } };
  rack(279.5, 20.6, 8, true);
  lowWall(s, block, cast, [[278, 23.5], [292.3, 23.5], [292.3, 25.4]], ground(286, 23) + 0.5, 0.35);
  bed(rect(278.2, 23.7, 292.1, 25.7)); plants.bed(278.5, 24, 291.8, 25.5, 1.3, ['shrub', 'grass', 'shrub']);
  // Hedge and low wall in front of the mural.
  lowWall(s, tan, undefined, [[343.9, 27.2], [343.9, 45.2], [342.3, 45.2]], ground(343, 36) + 0.6, 0.25);
  bed(rect(342.1, 27.2, 343.8, 45)); plants.bed(342.3, 27.6, 343.7, 44.8, 1, ['grass', 'grass', 'shrub'], undefined, 0.8);
  // Magnolia beds between the lecture hall and Data Science, as in the aerial.
  bed([[336.2, 45.4], [341.6, 45.4], [341.6, 52.6], [338, 52.6], [338, 51.8], [336.2, 51.8]]); plants.bed(336.6, 45.8, 341.4, 51.6, 1.6, ['shrub']);
  bed(rect(332.4, 63.8, 338.6, 78)); plants.bed(333.4, 66.4, 338.2, 74.2, 1.7, ['shrub']);
  bed(rect(334.6, 80, 339.2, 99.4)); plants.bed(334.9, 80.4, 338.8, 99, 1.7, ['shrub', 'shrub', 'grass']);
  bed(rect(343.2, 75.2, 347.6, 96.4)); plants.bed(343.6, 75.8, 347.4, 96, 1.6, ['shrub', 'shrub', 'grass']);
  bed(rect(300.8, 104.6, 340, 107.6)); plants.bed(301.4, 106.2, 339.6, 107.4, 1.8, ['shrub', 'grass']);
  bed(rect(271.4, 58.4, 274.8, 90.4)); plants.bed(271.8, 59, 274.6, 90, 1.5, ['shrub', 'grass']);

  // --- Walk beside Data Science ---------------------------------------------------------------------------------------------
  // The strip widens at its north end, where a perforated panel carries the institute's name.
  bed(rect(347.9, 28.8, 350.8, 43.6), gravel); plants.bed(348.1, 29.8, 350.6, 43.2, 0.95, ['agave', 'grass', 'grass', 'agave']);
  bed([[352, 28.4], [361.4, 28.4], [366, 34], [366, 35.4], [362, 35.4], [361.8, 32], [352, 31]]); plants.bed(353, 28.8, 361, 30.8, 1.4, ['grass', 'agave', 'shrub']); plants.bed(362.4, 33, 365.6, 35, 1.3, ['grass']);
  const front = ground(349.4, 28.5);
  s.box(dark, 349.4, 28.5, up(front - 0.4), up(front + 0.62), 3.4, 0.16, 0, true); s.box(dark, 351.1, 29.5, up(front - 0.4), up(front + 0.62), 0.16, 2, 0, true);
  for (let i = 0; i < 26; i++) for (let j = 0; j < 4; j++) if ((i * 7 + j * 3) % 4) s.box(glow, 347.9 + i * 0.12, 28.41, up(front + 0.07 + j * 0.07), up(front + 0.1 + j * 0.07), 0.03, 0.01);
  s.text('HALICIOĞLU DATA SCIENCE', 349.4, up(front + 0.44), 28.4, Math.PI, 0.2, '#eef0ee');
  s.box(wood, 346.6, 27.4, up(front + 0.38), up(front + 0.46), 0.5, 2.4); for (const z of [26.5, 28.3]) s.box(cast, 346.6, z, up(front - 0.2), up(front + 0.38), 0.4, 0.25); s.collide(346.6, 27.4, up(front), up(front + 0.46), 0.5, 2.4, 0, true);
  // Bollard lights.
  for (const z of [31, 35.5, 40, 44.5]) { const y = ground(344.4, z); s.column(dark, 344.4, z, up(y - 0.1), up(y + 0.85), 0.14, true); s.column(glow, 344.4, z, up(y + 0.72), up(y + 0.8), 0.15); }
  for (const z of [47, 50]) { const y = ground(347.9, z); s.box(cast, 347.9, z, up(y - 0.2), up(y + 0.45), 0.5, 2, 0, true, true); }

  // Monument sign on a block base, south of the stair tower.
  const mx = 349.6, mz = 108.2, my = ground(mx, mz);
  s.box(block, mx, mz, up(my - 0.5), up(my + 0.5), 5.4, 0.4, 0.12, true); s.box(dark, mx, mz, up(my + 0.5), up(my + 1.7), 5.6, 0.26, 0.12, true);
  const turn = (a: number, out: number): PlanPoint => [mx + a * Math.cos(0.12) + out * Math.sin(0.12), mz - a * Math.sin(0.12) + out * Math.cos(0.12)];
  for (let i = 0; i < 42; i++) for (let j = 0; j < 8; j++) if ((i * 5 + j * 11 + (i * j) % 7) % 5 > j / 3) { if (j > 2 && j < 6) continue; const [x, z] = turn(-2.68 + i * 0.13, 0.135); s.box(glow, x, z, up(my + 0.58 + j * 0.13), up(my + 0.62 + j * 0.13), 0.045, 0.012, 0.12); }
  const [tx, tz] = turn(0, 0.15); s.text('HALICIOĞLU DATA SCIENCE INSTITUTE', tx, up(my + 1.15), tz, 0.12, 0.27, '#eef0ee');
  bed([[344.6, 103.4], [355.6, 103.2], [357.8, 100.9], [361.2, 100.9], [356, 107.4], [346.4, 109.4], [344.6, 109.4]]);
  plants.bed(346, 104, 354, 107, 1.5, ['shrub', 'grass', 'agave']);
  lowWall(s, block, cast, [[344.8, 97.4], [344.8, 102.6], [350.6, 102.6]], ground(347, 100) + 0.5); bed(rect(345, 97.4, 350.8, 102.4)); plants.bed(345.4, 98, 350.4, 102, 1.4, ['shrub']);

  // --- Garden terrace in the south-east corner ----------------------------------------------------------------------------------
  const pave = s.tone(0xc4bbaa), t = ground(371, 69);
  s.drape(pave, rect(366.2, 65.6, 379, 73), 0.2, 2);
  lowWall(s, block, cast, [[366.4, 74.4], [366.4, 78.1], [373.4, 78.1], [373.4, 73.1], [376, 73.1]], t + 0.9, 0.3); lowWall(s, block, cast, [[379, 73.1], [379.1, 67]], t + 0.9, 0.3);
  // Timber pergola over the seating corner.
  for (const [x, z] of [[366.9, 73.6], [372.9, 73.6], [366.9, 77.6], [372.9, 77.6]] as const) s.box(wood, x, z, up(ground(x, z) - 0.2), up(t + 2.6), 0.16, 0.16, 0, true);
  for (const z of [73.6, 77.6]) s.box(wood, 369.9, z, up(t + 2.6), up(t + 2.8), 6.6, 0.12);
  for (let x = 366.8; x < 373.1; x += 0.36) s.box(wood, x, 75.6, up(t + 2.8), up(t + 2.94), 0.06, 4.7);
  s.drape(pave, rect(366.5, 73, 373.3, 78), 0.2, 2);
  const table = (x: number, z: number, y = ground(x, z) + 0.2) => {
    s.column(steel, x, z, up(y), up(y + 0.7), 0.09); s.column(cream, x, z, up(y + 0.7), up(y + 0.75), 1, true);
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + x; s.column(dark, x + Math.cos(a), z + Math.sin(a), up(y), up(y + 0.4), 0.04); s.box(dark, x + Math.cos(a), z + Math.sin(a), up(y + 0.4), up(y + 0.46), 0.42, 0.42, -a); s.box(dark, x + Math.cos(a) * 1.2, z + Math.sin(a) * 1.2, up(y + 0.46), up(y + 0.85), 0.05, 0.42, -a); }
  };
  for (const [x, z] of [[368.4, 75.6], [371.4, 75.6], [369.4, 69.6], [373.6, 68.4], [376.6, 70.6]] as const) table(x, z);
  bed([[380, 65.8], [386.4, 65.8], [373.8, 84], [364, 92.4], [362.6, 92.4], [362.6, 78.6], [373.8, 78.6], [373.8, 73.6], [379.6, 73.6]]);
  for (const [x0, z0, x1, z1] of [[363, 79, 367.6, 88], [368, 79.2, 373, 82.6], [374.4, 74.2, 378, 77.4], [380, 67, 383, 70]] as const) plants.bed(x0, z0, x1, z1, 1.7, ['shrub', 'shrub', 'grass']);

  // --- Recording centre ----------------------------------------------------------------------------------------------------------
  const picnic = (x: number, z: number, yaw: number) => { const y = ground(x, z) + 0.15; s.box(cast, x, z, up(y + 0.68), up(y + 0.76), 1.9, 0.8, yaw, true); s.box(cast, x, z, up(y), up(y + 0.68), 1.1, 0.3, yaw); for (const k of [-0.75, 0.75]) s.box(cast, x + Math.sin(yaw) * k, z + Math.cos(yaw) * k, up(y), up(y + 0.45), 1.9, 0.3, yaw); };
  picnic(229.4, 55.4, Math.PI / 2); picnic(233.2, 54, 0.05); picnic(233, 57, 0.05);
  bed(rect(224.4, 49.4, 233.6, 51.6)); plants.bed(224.8, 49.8, 233.2, 51.4, 1.4, ['shrub', 'grass']); bed(rect(236.4, 47, 240.6, 60)); plants.bed(236.6, 47.6, 240.4, 59.6, 1.5, ['shrub']);
  lowWall(s, block, cast, [[223, 61.8], [242, 61.8]], ground(232, 61) + 0.5, 0.35);
  bed(rect(191.8, 89.7, 213.4, 92.6)); plants.bed(192, 90, 213.2, 92.4, 1.6, ['shrub', 'shrub', 'grass']);
  bed([[190, 46.2], [203, 46.2], [203, 52.4], [209, 52.4], [209, 57.8], [190.6, 57.8]]); plants.bed(191, 46.6, 202.8, 48.4, 1.6, ['shrub', 'grass']);
  // The hedge under the name sign keeps bins and benches off it.
  s.collide(210.8, 28.9, up(ground(211, 28.9)), up(ground(211, 28.9) + 0.9), 11.4, 1.6);
  rack(193, 95.2, 14, true, 1.35);

  // --- Engineering laboratories: beds along the road and the west walk --------------------------------------------------------------
  for (const [x, z, w] of [[228, 189.6, 1.8], [246, 186.6, 1.8], [262, 184, 1.8]] as const) { const y = ground(x, z); s.box(cast, x, z, up(y - 0.2), up(y + 0.45), w, 0.5, 0.163, true, true); }
  rack(214.4, 189.2, 5, true, 0.9);

  const result = s.finish(), group = s.batch.finish();
  group.name = 'warren_lab_grounds';
  for (const mesh of plants.meshes()) group.add(mesh);
  return { group, colliders: result.colliders ?? [] };
}
