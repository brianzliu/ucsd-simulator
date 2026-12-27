import type { FacadeBuilder, FacadeEdge, PlanPoint } from '../facadeKit';
import { edgeNear, pane } from '../north/kit';
import { rect, Site, type Opening } from '../sio/kit';
import { cut, doors, ground, lowWall, onLine, rooftopUnit, slabAlongZ, spread, up, vent, volume } from './labKit';

/*
 * Center for Memory and Recording Research: grey concrete block in stepped volumes with white copings, ribbon
 * windows under deep cast hoods and red frames. Volumes from the 2014 lidar and the aerial, fronts from photographs.
 */
const ROOF = 10.87;
const MAIN: PlanPoint[] = [[190.2, 58.4], [222.7, 58.4], [222.7, 81.5], [219.3, 81.5], [219.3, 83.6], [217.4, 83.6], [217.4, 85.1], [213.9, 85.1], [213.9, 87.2], [192, 87.2], [192, 85.6], [190.2, 85.6]];

export const recordingCenter: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s;
  const block = s.pattern('block', 0xbdb7aa, 0.93), cast = s.tone(0xcbc7bb), red = m.plain(0x9a3a2c, 0.55, 0.1), dark = m.plain(0x24272a, 0.75);
  const glass = pane(s, 0x35424a, 0x8f8068), metal = m.plain(0xbfc3c1, 0.45, 0.4), brown = s.tone(0x5d4a3d, 0.97), tan = s.tone(0xa9774f, 0.95), coping = m.plain(0xe6e2d8, 0.7);
  const look = { wall: block, roof: brown, coping }, deck = { ...look, roof: tan }, glassBlock = m.plain(0x6f847f, 0.3, 0.1), pale = m.plain(0xaebbb4, 0.5);
  const ribbon = (e: FacadeEdge, from: number, to: number, y0: number, y1: number, pitch = 1) => cut(e, from, to, y0, y1, { frame: red, cols: Math.max(1, Math.round(Math.abs(to - from) / pitch)) });

  // Three-storey laboratory block.
  const openings = (e: FacadeEdge): Opening[] => {
    if (onLine(e, 's', 87.2)) return [0, 1, 2, 3].flatMap((i) => { const x = 192.5 + i * 5.35; return [ribbon(e, x, x + 4.9, 7.6, 9.2), ribbon(e, x, x + 4.9, 3.85, 5.4), ...(i ? [ribbon(e, x, x + 4.9, 0.3, 1.45)] : [])]; });
    if (onLine(e, 'n', 58.4)) return [...[190.8, 196.2, 201.6].flatMap((x) => [ribbon(e, x, x + 5, 7.7, 9.1), ribbon(e, x, x + 5, 3.5, 5)]), ribbon(e, 192, 204.6, -0.3, 1.2)];
    if (onLine(e, 'e', 222.7)) return [...[62.6, 66.4, 76.6].map((z) => cut(e, z, z + 0.5, 7.4, 9.2, { frame: red })), ...[62.6, 69.4].map((z) => cut(e, z, z + 0.5, 3.6, 5.4, { frame: red })), cut(e, 72.6, 75, 7.6, 8.8, { frame: red, cols: 2 })];
    if (onLine(e, 'w', 190.2)) return [[60, 70.6], [76.4, 81.4]].flatMap(([a, b]) => a > 70 ? [cut(e, a + 0.6, b, ROOF - 4.1, ROOF - 1.9, { frame: red, cols: 4, door: true })] : [cut(e, 62.4, 70.4, ROOF - 4.1, ROOF - 1.9, { frame: red, cols: 6, door: true })]);
    // Glass-block corner over the service door.
    if (onLine(e, 's', 83.6) || onLine(e, 'e', 219.3)) return [[2.9, 5.4], [7, 9.5]].map(([y0, y1]) => ({ u0: 0, u1: e.length, y0: up(y0), y1: up(y1), frame: pale, fill: glassBlock, cols: 9, rows: 11 }));
    if (onLine(e, 's', 85.1)) return [{ ...cut(e, 214.4, 217.1, -1.75, 0.75, { frame: dark, fill: dark, cols: 9, rows: 8 }), door: true }];
    return [];
  };
  volume(s, look, MAIN, ROOF, 0.45, openings, { core: true, glass, depth: 0.35 });
  for (const [y0, y1] of [[2.9, 5.4], [7, 9.5]]) for (const y of [y0, y1]) { s.box(red, 218.35, 83.6, up(y - 0.05), up(y + 0.05), 2, 0.12); s.box(red, 219.3, 82.55, up(y - 0.05), up(y + 0.05), 0.12, 2.1); }
  for (const [y0, y1] of [[2.9, 5.4], [7, 9.5]]) for (const [x, z] of [[219.3, 83.6], [217.42, 83.6], [219.3, 81.55]]) s.box(red, x, z, up(y0), up(y1), 0.1, 0.1);
  // Deep cast hoods: flat underside, top falling to the lip.
  const hood = (x0: number, x1: number, z: number, out: number, y: number, h = 1) => slabAlongZ(s, cast, [[z, y], [z + out, y], [z + out, y + 0.45], [z, y + h]], x0, x1);
  hood(191.6, 213.9, 87.2, 2, 9.28); hood(191.6, 213.9, 87.2, 2, 5.48, 0.95); hood(191.6, 213.9, 87.2, 1.4, 1.55, 0.6);
  hood(190.4, 208.8, 58.4, -1.2, 9.18, 0.8); hood(190.4, 205.6, 58.4, -1.2, 5.08, 0.8);
  for (let i = 0; i < 5; i++) for (const y of [9.28, 5.48]) slabAlongZ(s, cast, [[87.2, y - 0.55], [87.2, y], [89, y]], 192 + i * 5.35, 192.25 + i * 5.35);
  s.text('Center for Memory &\nRecording Research', 215.75, up(1.6), 85.16, 0, 0.3, '#2b2a28', '600 100px Georgia, serif');

  // Lower blocks around it.
  volume(s, look, rect(222.7, 71.4, 227.4, 79.6), 2.87, 0.35, (e) => onLine(e, 'e', 227.4) ? [cut(e, 72.4, 78.8, 1.2, 1.95, { frame: dark, cols: 5 })] : onLine(e, 's', 79.6) ? [cut(e, 223.2, 227, 1.2, 1.95, { frame: dark, cols: 3 })] : [], { core: true, glass });
  volume(s, look, rect(219.3, 81.5, 222.8, 87.7), 0.5, 0.35);
  volume(s, look, rect(216, 54.3, 219.9, 59.4), 9.4, 0.35);
  // West terraces, stepped down, between two long raking walls.
  volume(s, look, rect(169.9, 67.6, 176.6, 80.1), 3.1, 0.3, (e) => onLine(e, 'w', 169.9) ? spread(e, 69, 79, 3, 1.4, 0.4, 1.8, { frame: red }) : [], { core: true, glass });
  volume(s, deck, rect(176.6, 59.6, 184, 71.4), 2.76, 0.75); volume(s, deck, rect(184, 58.4, 190.2, 71.4), 6.72, 0.75);
  volume(s, deck, rect(176.8, 75.6, 184, 82.2), 2.76, 0.75); volume(s, deck, rect(184, 75.6, 190.2, 82.2), 6.72, 0.75);
  volume(s, look, rect(176.4, 59.6, 179.3, 63.9), 3.9, 0.3); volume(s, look, rect(183, 58.3, 186, 61.9), 7.6, 0.3);
  const rake = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    s.slabWall(block, [[x0, up(-2.4)], [x1, up(-2.4)], [x1, up(y1)], [x0, up(y0)]], z0, z1);
    s.slabWall(coping, [[x0 - 0.05, up(y0)], [x1, up(y1)], [x1, up(y1 + 0.1)], [x0 - 0.05, up(y0 + 0.1)]], z0 - 0.05, z1 + 0.05);
    for (let i = 0; i < 4; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / 4; s.collide(x, (z0 + z1) / 2, up(-2.4), up(y0 + (y1 - y0) * i / 4), (x1 - x0) / 4, z1 - z0); }
  };
  rake(176.6, 190.3, 3.6, 10, 71.4, 75.6); rake(174.9, 192, 2.2, 9.6, 82.2, 85.6);

  // North wing: offices in steps toward the mall.
  volume(s, look, rect(209.5, 43.5, 223.5, 58.5), 6.83, 0.45, (e) => onLine(e, 'n', 43.5) ? [ribbon(e, 210.4, 222.8, 5.35, 6.3)] : onLine(e, 'e', 223.5) ? [cut(e, 51.4, 56.8, 3.4, 4.8, { frame: red, cols: 5 }), cut(e, 51.6, 57.6, -1.4, 0.9, { frame: red, cols: 6, door: true })] : [], { core: true, glass });
  volume(s, look, rect(206, 37.5, 223, 50.5), 4.55, 0.35, (e) => onLine(e, 'n', 37.5) ? [ribbon(e, 209.8, 222.7, 3, 3.85, 1.6), ribbon(e, 217, 222.7, 1.75, 2.45, 1.5)] : onLine(e, 'w', 206) ? [cut(e, 46.6, 49.8, 1.6, 3, { frame: red, cols: 3 })] : [], { core: true, glass });
  volume(s, look, rect(223, 34.6, 234, 48.9), 3.06, 0.35, (e) => onLine(e, 's', 48.9) ? [cut(e, 225, 233, -1.3, 0.9, { frame: red, cols: 8, door: true })] : [], { core: true, glass });
  volume(s, look, rect(234, 38.7, 237.4, 45), 1.47, 0.35, (e) => onLine(e, 'e', 237.4) ? [cut(e, 41.2, 42.3, -1.4, 0.8, { fill: red, door: true })] : []);
  volume(s, look, rect(204.6, 30.1, 209.4, 41.7), 2.9, 0.35);
  volume(s, look, rect(209.4, 30.1, 216.8, 37.5), 1.48, 0.35);
  volume(s, look, rect(199.6, 35.3, 204.6, 45), 2.29, 0.35, (e) => onLine(e, 'w', 199.6) ? [cut(e, 36.2, 39.4, -0.6, 1, { frame: red, cols: 3 })] : [], { core: true, glass });
  volume(s, look, rect(195.2, 40.1, 201.2, 45.4), 2.3, 0.35, (e) => onLine(e, 's', 45.4) ? [ribbon(e, 195.8, 200.8, -0.8, 1.2)] : [], { core: true, glass });
  volume(s, look, rect(189.4, 41.7, 195.2, 45.4), 1.5, 0.35, (e) => onLine(e, 's', 45.4) ? [ribbon(e, 190, 194.6, -0.8, 0.8)] : [], { core: true, glass });
  volume(s, look, rect(203.5, 45.5, 209.5, 51.7), 4.59, 0.35, (e) => onLine(e, 'w', 203.5) ? [cut(e, 46.6, 50.8, 1.8, 3.4, { frame: red, cols: 4 })] : [], { core: true, glass });
  s.text('Center for Memory & Recording Research', 212.9, up(0.75), 30.04, Math.PI, 0.44, '#2b2a28', '600 100px Georgia, serif');

  // Entrance portal: a cast lintel over a deep recess with red doors.
  const portal = rect(216.8, 35.3, 223, 37.5), floor = -1.2;
  volume(s, look, portal, 1.47, 0.35);
  s.box(cast, 220.4, 34, up(1.05), up(1.9), 7.2, 3); s.box(brown, 220.4, 34, up(1.9), up(1.93), 6.9, 2.7);
  s.box(block, 222.95, 34, up(-2.4), up(1.05), 2, 3, 0, true);
  const back = edgeNear(portal, 219.9, 35.3);
  doors(s, red, glass, back, 217.4, 219.4, floor, 2.15, 2, 0.02); doors(s, red, glass, back, 219.75, 221.5, floor, 2.15, 2, 0.02);
  s.box(m.glass(0xf0e6cd, 0xffd9a0), 219.4, 33.8, up(1), up(1.05), 1.2, 0.35);
  // Broad steps from the mall and the landing in front of the doors.
  s.box(cast, 219.4, 30.95, up(-2.2), up(floor), 5, 8.7, 0, true, true);
  s.stairs(cast, [219.4, up(ground(219.4, 23.9) + 0.14), 23.9], [219.4, up(floor), 26.6], 5, 0.16);
  lowWall(s, block, coping, [[224, 31.2], [229.5, 31.2]], -0.6);

  // Plant well in the main roof with its condensers and ducts running east.
  for (const [x, z, w, d] of [[211.2, 71.6, 0.3, 10.8], [216.2, 66.2, 10.2, 0.3], [214.6, 77, 7, 0.3]] as const) { s.box(block, x, z, up(ROOF), up(ROOF + 0.9), w, d); s.box(coping, x, z, up(ROOF + 0.9), up(ROOF + 0.97), w + 0.08, d + 0.08); }
  s.box(dark, 215.9, 71.6, up(ROOF), up(ROOF + 0.04), 9, 10.4);
  rooftopUnit(s, metal, dark, 216.4, 71.8, ROOF, 1.7, 5, 2.3);
  for (const z of [69.8, 71.7, 73.6]) { s.column(metal, 213.9, z, up(ROOF + 0.2), up(ROOF + 1.5), 1.5); s.column(dark, 213.9, z, up(ROOF + 1.5), up(ROOF + 1.56), 1.2); }
  for (const z of [70.2, 71.6, 73]) s.beam(metal, [217.2, up(ROOF + 1.2), z], [221.6, up(ROOF + 1.2), z - 0.2], 0.75, 0.75, 'cylinder');
  rooftopUnit(s, metal, dark, 220.8, 60.2, ROOF, 0.9, 1.4, 0.9); rooftopUnit(s, metal, dark, 225.3, 73, 2.87, 1.2, 1.4, 1);
  for (const [x, z, y] of [[199.4, 65, ROOF], [199.4, 66.6, ROOF], [213.8, 83.4, ROOF], [212.8, 83.4, ROOF], [199, 84, ROOF], [212.2, 34, 1.48], [214, 34, 1.48], [207.6, 48.6, 4.59], [235.6, 40.8, 1.47], [172, 72, 3.1]] as const) vent(s, metal, x, z, y, 0.5, 0.26);
  s.column(dark, 221.8, 58.9, up(ROOF), up(ROOF + 4.5), 0.05);

  // Service yard beside the glass-block corner.
  rooftopUnit(s, metal, dark, 224, 84.5, ground(224, 84.5), 1.3, 2.4, 1.6);
  lowWall(s, block, coping, [[214, 87.9], [214, 94.6]], -0.3);
  return s.finish();
};
