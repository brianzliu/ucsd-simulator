import type * as THREE from 'three';
import { edgesOf, orientRing, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { groundAsl, Site, type Vec3 } from '../sio/kit';
import { block, box4, edgeNear, entrance, faces, on, pane, planter, shrub, sunshade, up, type Ring, type WallLook } from './kit';

/** Sanford Consortium for Regenerative Medicine (Fentress, 2011): stacked office boxes hung on a laboratory loft. */
export const sanfordConsortium: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, frame = m.plain(0xaab2b4, 0.4, 0.45), glass = pane(s, 0x7b9aa3, 0xffe2b0), metal = m.plain(0xb7bcbd, 0.4, 0.45), dark = m.plain(0x2c3032, 0.75), roofing = s.tone(0xcac8c0);
  const cells: WallLook['cells'] = { C: { width: 6, gap: 0.14, sill: 0.35, head: 0.5, cols: 5, rows: 2, flex: true }, s: { width: 0.75, gap: 1.5, sill: 0.4, head: 0.8 }, w: { width: 2.4, gap: 2, sill: 0.9, head: 0.8, cols: 2, rows: 2 }, G: { width: 5, gap: 0.3, sill: 0.05, head: 0.7, cols: 4, rows: 2, flex: true } };
  const concrete: WallLook = { wall: s.pattern('panels', 0xb9b3a6), frame, glass, dark, metal, roof: roofing, cells, parapet: 0.4 }, panel: WallLook = { ...concrete, wall: s.pattern('panels', 0xd5d3cc, 0.5, 0.15) };
  const lab: Ring = [[-613.2, -965.4], [-598, -965.4], [-598, -969.4], [-582.5, -969.4], [-582.5, -902.6], [-613.2, -902.6]], levels = [1.9, 6.8, 11.75, 16.7];
  block(s, concrete, lab, [levels[0]], levels[1], (e) => faces(e) === 'w' ? 's' : faces(e) === 's' ? 'G' : 'w', { depth: 0.5, roof: false });
  block(s, panel, lab, levels.slice(1), 21.5, (e) => faces(e) === 'e' ? 'w' : 'C', { depth: 0.35, foot: 6.5, solid: false });
  // Walkways behind the boxes, then the boxes: terracotta and white by turns.
  const terra = s.pattern('panels', 0xa2503a, 0.55, 0.1), pale = s.pattern('panels', 0xdedbd2, 0.5, 0.1);
  for (const y of [6.8, 11.75, 16.7]) {
    s.box(concrete.wall, -614.9, -934.8, up(y - 0.35), up(y), 3.6, 65);
    s.rail([[-616.6, up(y), -966.8], [-616.6, up(y), -902.8]], metal, { height: 1.05, infill: 'glass', collide: false });
  }
  const tiers: [number, number[]][] = [[7.1, [-962, -951.4, -941.6, -931.8, -921.4, -911.8]], [12, [-965, -956, -946.6, -937, -926.6, -917, -907]], [16.9, [-961.4, -949, -936.4, -928, -914, -906]]];
  tiers.forEach(([y, zs], t) => zs.forEach((z, i) => {
    const w = 7.6, h = 3.55, out = t === 1 ? 5.4 : 4.8, wall = (i + t) % 2 ? pale : terra, x0 = -614.6 - out, box = box4(x0, z - w / 2, -614.4, z + w / 2), e = edgeNear(box, x0, z);
    s.prism(wall, box, up(y), up(y + h));
    s.onEdge(dark, e, 0.4, e.length - 0.4, up(y + 0.65), up(y + h - 0.45), 0, 0.03);
    for (const k of [0, 1]) {
      const u0 = 0.5 + k * (e.length - 0.9) / 2, u1 = u0 + (e.length - 1.4) / 2;
      s.onEdge(frame, e, u0, u1, up(y + 0.7), up(y + h - 0.5), 0.02, 0.05);
      for (let p = 0; p < 3; p++) { const a = u0 + (u1 - u0) * p / 3, b = u0 + (u1 - u0) * (p + 1) / 3; s.onEdge(glass, e, a + 0.05, b - 0.05, up(y + 1.25), up(y + h - 0.57), 0.06, 0.02); s.onEdge(glass, e, a + 0.05, b - 0.05, up(y + 0.76), up(y + 1.19), 0.06, 0.02); if (p) s.onEdge(pale, e, a - 0.03, a + 0.03, up(y + 1.25), up(y + h - 0.57), 0.07, 0.4); }
    }
    const side = edgesOf(orientRing(box)).find((q) => faces(q) === 's')!;
    s.onEdge(frame, side, side.length * (side.dir[0] > 0 ? 0.68 : 0.08), side.length * (side.dir[0] > 0 ? 0.92 : 0.32), up(y + 0.1), up(y + 2.5), 0, 0.05);
  }));
  // Glazed south end with its open stair.
  const c = -608, deck = concrete.wall;
  for (let i = 1; i < 4; i++) {
    const y = levels[i]; s.box(deck, -601.8, -900.4, up(y - 0.3), up(y), 22, 4.2, 0, true, true); if (i > 1) s.rail([[-612.7, up(y), -898.4], [-591, up(y), -898.4]], metal, { height: 1.05, infill: 'glass' });
    if (i < 3) { const mid = (levels[i] + levels[i + 1]) / 2; s.stairs(deck, [c + 1, up(y), -897.4], [c + 8, up(mid), -897.4], 1.6, 0.17, 0.2); s.stairs(deck, [c + 8, up(mid), -895.6], [c + 1, up(levels[i + 1]), -895.6], 1.6, 0.17, 0.2); s.box(deck, c + 8.8, -896.5, up(mid - 0.25), up(mid), 1.8, 3.6, 0, true, true); s.box(deck, c + 0.2, -896.6, up(levels[i + 1] - 0.25), up(levels[i + 1]), 1.8, 3.8, 0, true, true); }
  }
  s.prism(panel.wall, box4(-614, -903, -590.6, -898.4), up(21.6), up(21.95));
  for (const x of [-612, -591.4]) s.column(deck, x, -898.8, up(1), up(21.6), 0.55, true);
  // Plant screens and stacks.
  s.box(m.plain(0xb9bdbc, 0.5, 0.4), -597.7, -933.6, up(21.5), up(25.8), 14, 48.6);
  for (const z of [-955, -950, -914, -909]) s.column(metal, -599, z, up(25.8), up(28.4), 1.3);
  // Terrace over the lower level, café and lecture theatre.
  const plinth: Ring = [[-620, -895.6], [-616.8, -902.6], [-560, -902.5], [-559.7, -891.6], [-596.2, -891], [-596.2, -884.5]];
  s.prism(s.pattern('paving', 0xc3bbad), orientRing(plinth), up(6.3), up(6.8)); s.deck(orientRing(plinth), up(6.2), up(6.8));
  block(s, { ...concrete, parapet: 0 }, plinth, [1.9], 6.4, (e) => faces(e) === 'w' || e.normal[1] > 0.3 ? 'G' : '', { depth: 0.6, roof: false });
  s.rail([[-616.8, up(6.8), -902.3], [-619.8, up(6.8), -895.7], [-596.4, up(6.8), -884.8]], metal, { height: 1.05, infill: 'glass' });
  s.rail([[-582, up(6.8), -902.3], [-560.2, up(6.8), -902.3], [-560.1, up(6.8), -900.8]], metal, { height: 1.05, infill: 'glass' });
  s.rail([[-560, up(6.8), -897.2], [-559.9, up(6.8), -892]], metal, { height: 1.05, infill: 'glass' });
  // Steps up from the east walk (inferred).
  s.stairs(deck, [-554.6, up(4.1), -899], [-559.95, up(6.8), -899], 3.2, 0.165);
  for (const z of [-900.7, -897.3]) s.rail([[-554.6, up(4.1), z], [-559.95, up(6.8), z]], metal, { rails: 2 });
  block(s, concrete, [[-596, -890.6], [-596, -874.1], [-566.4, -874.2], [-566.4, -891.4]], [1.9, 6.8], 11.5, (e, i) => i ? (faces(e) === 'n' ? 'GG' : 'C') : faces(e) === 's' ? 'G' : 's', { depth: 0.5 });
  const hall: PlanPoint[] = [[-566.4, -874], [-548.3, -864.5], [-540.3, -884.5], [-559.7, -891.6], [-566.4, -891.5]];
  block(s, { ...concrete, wall: terra, parapet: 0 }, hall, [3, 6.8], 11.3, (e, i) => i && faces(e) === 'e' ? 'C' : '', { depth: 0.4, roof: false });
  const lid: Vec3[] = [[-567, up(11.9), -873], [-547.8, up(13.2), -863.2], [-538.9, up(13), -885], [-559.7, up(11.9), -892.6], [-567, up(11.6), -892.2]];
  s.faces(roofing, [lid, lid.map(([x, y, z]): Vec3 => [x, y - 0.35, z])]); s.faces(panel.wall, lid.map((a, i) => { const b = lid[(i + 1) % 5]; return [a, b, [b[0], b[1] - 1.8, b[2]], [a[0], a[1] - 1.8, a[2]]] as Vec3[]; }));
  entrance(s, concrete, lab, -598, -902.6, 'Sanford Consortium', 6.8);
  return s.finish();
};

/** Torrey Pines Center North: brick bands and red steel balconies, with a mirror-glass front to the approach walk. */
export const torreyPinesNorth: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, red = m.plain(0x9c3f2c, 0.55, 0.15), glass = pane(s, 0x54676b, 0x94805a), brick = s.pattern('block', 0x7c4031), metal = m.plain(0xb4b6b4, 0.45, 0.4);
  const look: WallLook = { wall: brick, frame: red, glass, dark: m.plain(0x26292a, 0.7), metal, roof: s.tone(0xdad9d3), parapet: 0.5, cells: { R: { width: 5.4, gap: 0.3, sill: 0.85, head: 0.35, cols: 4, rows: 1, flex: true }, C: { width: 5.6, gap: 0.06, sill: 0.03, head: 0.03, cols: 4, rows: 3, flex: true }, w: { width: 0.7, gap: 1.8, sill: 1, head: 1.2 } } };
  const ring: Ring = [[-452.2, -1095.1], [-450, -1098.6], [-435.8, -1089], [-446.1, -1074.1], [-485.6, -1100.9], [-459.2, -1139.6], [-439.9, -1126.7], [-458.6, -1099.5]], floors = [9.6, 13, 16.3, 19.7], roof = 23;
  const mirror = edgeNear(ring, -466, -1087.5), inner = [edgeNear(ring, -449, -1113), edgeNear(ring, -443, -1093.8)];
  block(s, look, ring, floors, roof, (e) => e.length < 6 ? '' : Math.hypot(e.a[0] - mirror.a[0], e.a[1] - mirror.a[1]) < 0.1 ? 'C' : 'R', { depth: 0.4 });
  // Balconies with red rails round the entrance court.
  for (const e of inner) for (const y of floors.slice(1)) {
    const a = 1, b = e.length - 1, [p, q] = [on(e, a, 1.5), on(e, b, 1.5)];
    s.onEdge(brick, e, a, b, up(y - 0.7), up(y), 0, 1.5); s.collide((p[0] + q[0]) / 2 - e.normal[0] * 0.75, (p[1] + q[1]) / 2 - e.normal[1] * 0.75, up(y - 0.7), up(y), b - a, 1.5, e.yaw);
    s.rail([[p[0], up(y), p[1]], [q[0], up(y), q[1]]], red, { rails: 3, size: 0.07, collide: false });
  }
  for (const e of inner) for (let u = 1.2; u < e.length - 0.8; u += (e.length - 2.4) / 3) { const [x, z] = on(e, u, 1.4); s.box(s.tone(0xb9b2a4), x, z, groundAsl(x, z) - 0.6, up(20), 0.5, 0.5, e.yaw, true); }
  // White stair tower in the angle, and the canopy at the bridge to the mirror front.
  s.box(s.pattern('panels', 0xd3d2cd), -455.4, -1099.6, up(9), up(24.8), 5, 5, 0.6, true);
  sunshade(s, metal, mirror, mirror.length - 6, mirror.length - 1, up(13.6), 2, 9);
  for (const [x, z] of [[-459, -1126], [-452, -1118], [-462, -1112], [-467, -1101], [-456, -1091], [-446, -1086]]) { s.box(metal, x, z, up(23), up(23.8), 1.2, 1, 0.6); s.column(metal, x + 2.4, z - 1.6, up(23), up(23.5), 0.3); }
  const court = inner[0], [dx, dz] = on(court, court.length * 0.72, 0); entrance(s, look, ring, dx, dz);
  const [sx, sz] = [-433.6, -1108], g = groundAsl(sx, sz);
  s.box(brick, sx, sz, g - 0.6, g + 0.5, 0.9, 5, 0.59, true); s.box(s.tone(0xd8cfbd), sx, sz, g + 0.5, g + 1.9, 0.4, 4.2, 0.59, true);
  s.text('UCSD\nTorrey Pines Center North\n10300 North Torrey Pines Road', sx + 0.19, g + 1.2, sz - 0.13, Math.PI / 2 + 0.59, 0.28, '#2b2624', '600 90px Georgia, serif');
  return s.finish();
};

/** Torrey Pines Center South: three storeys round three planted courts. Plan and levels are surveyed; wall design follows the north building. */
export const torreyPinesSouth: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, look: WallLook = { wall: s.tone(0xc8bda9), frame: m.plain(0x6f6a62, 0.5, 0.3), glass: pane(s, 0x54676b, 0x94805a), dark: m.plain(0x26292a, 0.7), metal: m.plain(0xaeb0ae, 0.45, 0.4), roof: s.tone(0xe2e1db), parapet: 0.5, cells: { R: { width: 5.6, gap: 0.35, sill: 1, head: 0.7, cols: 4, flex: true }, G: { width: 4.6, gap: 0.5, sill: 0.1, head: 0.7, cols: 3, rows: 2 } } };
  const outer: Ring = [[-463.9, -1000], [-487.9, -999.4], [-497.9, -987.9], [-511, -987.1], [-510.7, -982.8], [-560.6, -979.9], [-563.6, -982.4], [-571.1, -982.2], [-571.3, -992.4], [-576, -992.3], [-576.9, -1031.4], [-574.4, -1031.4], [-574.6, -1040.8], [-565.8, -1041], [-565.8, -1044.6], [-518.2, -1045.8], [-518.1, -1042.8], [-511.9, -1043], [-512, -1046.1], [-508, -1046.2], [-508.1, -1049.2], [-502.2, -1049.5], [-502.4, -1055.3], [-449.8, -1056.9], [-450.4, -1033]];
  const courts: [Ring, number][] = [[box4(-546.6, -1030.6, -522.6, -999.6), 6.5], [box4(-512.6, -1031.6, -500, -999.4), 10.7], [box4(-485.4, -1040, -471.6, -1018), 10.7]], floors = [6.6, 10.6, 14.5], roof = 18.5;
  block(s, look, outer, floors, roof, (e, i) => e.length < 6 ? '' : i ? 'R' : 'G', { depth: 0.6, roof: false });
  const o = orientRing(outer), holes = courts.map(([ring]) => ring);
  s.prism(look.roof, o, up(roof - 0.3), up(roof), holes); s.band(look.wall, o, up(roof - 0.3), up(roof + 0.5), -0.3, 0.3);
  // Court walls face inwards.
  for (const [ring, base] of courts) {
    for (const e of edgesOf(orientRing(ring))) {
      const inside = { ...e, normal: [-e.normal[0], -e.normal[1]] as PlanPoint, yaw: e.yaw + Math.PI }, storeys = floors.filter((y) => y >= base - 0.3);
      s.onEdge(look.wall, inside, 0, e.length, up(base - 1), up(roof + 0.5), -0.4, 0.3);
      for (const y of storeys) { s.onEdge(look.frame, inside, 0.8, e.length - 0.8, up(y + 0.9), up(y + 3.2), -0.12, 0.06); const n = Math.round((e.length - 1.6) / 1.5); for (let i = 0; i < n; i++) s.onEdge(look.glass, inside, 0.86 + (e.length - 1.6) * i / n, 0.8 + (e.length - 1.6) * (i + 1) / n - 0.02, up(y + 0.96), up(y + 3.14), -0.07, 0.04); }
    }
    s.prism(s.pattern('paving', 0xb39a86), ring, up(base - 0.4), up(base));
  }
  // The connecting wing steps out into the two western courts, and its roof carries two grilles.
  for (const [box, base] of [[box4(-528.4, -1021, -522.4, -1012.6), 6.5], [box4(-503.6, -1021.6, -499.8, -1013.4), 10.7]] as const) {
    s.prism(look.wall, box, up(base - 0.4), up(roof + 0.45)); s.collideRing(box, up(base - 0.4), up(roof));
    for (const e of edgesOf(orientRing(box))) for (const y of floors) if (y >= base - 0.3 && e.length > 3) { s.onEdge(look.frame, e, 0.5, e.length - 0.5, up(y + 0.9), up(y + 3.2), 0, 0.05); s.onEdge(look.glass, e, 0.58, e.length - 0.58, up(y + 0.98), up(y + 3.12), 0.05, 0.02); }
  }
  for (const z of [-1019.8, -1014.4]) for (let i = 0; i < 7; i++) s.box(look.dark, -521.4 + i * 0.75, z, up(roof), up(roof + 0.35), 0.5, 2.2);
  for (const [x, z] of [[-562, -1036], [-564, -1026], [-560, -998], [-541, -994], [-513, -992], [-495, -1044], [-461, -1044], [-494, -1010], [-553, -1012]]) { s.column(look.metal, x, z, up(roof), up(roof + 0.55), 0.4); s.box(look.metal, x + 2.6, z, up(roof), up(roof + 0.8), 1.4, 1.1); }
  // Beds in the courts.
  const soil = s.ground('mulch', 0x6d543d), leaf = m.plain(0x55743a, 1), bed = (ring: Ring, height: number, n: number, seed: number) => {
    planter(s, look.wall, soil, ring, height);
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), [a, b, c, d] = [Math.min(...xs) + 0.5, Math.max(...xs) - 0.5, Math.min(...zs) + 0.5, Math.max(...zs) - 0.5], top = Math.max(...ring.map(([x, z]) => groundAsl(x, z))) + height - 0.15;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, k = i % 2 ? 0.3 : 0.7; shrub(s, leaf, b - a > d - c ? a + (b - a) * t : a + (b - a) * k, top, b - a > d - c ? c + (d - c) * k : c + (d - c) * t, 0.5, 0.8, seed + i * 7, 22); }
  };
  for (const [ring, base, seed] of [[box4(-545.4, -1029.6, -541.6, -1025.6), 6.5, 3], [box4(-538, -1029.6, -534, -1025.6), 6.5, 17], [box4(-545.4, -1009, -541.4, -1001), 6.5, 29], [box4(-511.4, -1030.4, -505.4, -1025.4), 10.7, 41], [box4(-511.4, -1010, -506.4, -1001), 10.7, 53], [box4(-484.4, -1038.8, -480.6, -1034.6), 10.7, 67], [box4(-484.4, -1031, -480.6, -1027), 10.7, 71], [box4(-484.4, -1023.4, -480.6, -1019.4), 10.7, 83]] as const) {
    s.band(look.wall, orientRing(ring), up(base - 0.1), up(base + 0.5), -0.3, 0.3); s.prism(soil, ring, up(base), up(base + 0.4));
    const x = (ring[0][0] + ring[2][0]) / 2, z = (ring[0][1] + ring[2][1]) / 2; for (let i = 0; i < 4; i++) shrub(s, leaf, x + (i % 2 ? 1 : -1), up(base + 0.35), z + (i > 1 ? 1.1 : -1.1), 0.8, 1.2, seed + i, 24);
  }
  // Open frame over the triangle at the road: beams from the wall to a raking edge beam.
  const tip: PlanPoint = [-437.4, -1057.4], heel: PlanPoint = [-450.2, -1036.6], rake = (z: number) => heel[0] + (tip[0] - heel[0]) * (z - heel[1]) / (tip[1] - heel[1]);
  s.beam(look.wall, [heel[0], up(18.1), heel[1]], [tip[0], up(18.1), tip[1]], 0.5, 0.8); s.beam(look.wall, [-450, up(18.1), -1057], [tip[0], up(18.1), tip[1]], 0.5, 0.8);
  for (const z of [-1054.2, -1050.8, -1047.4, -1044, -1040.6]) s.beam(m.plain(0x7d5a48, 0.8), [-450, up(18.15), z], [rake(z), up(18.15), z], 0.25, 0.45);
  for (const t of [0.52, 0.985]) { const x = heel[0] + (tip[0] - heel[0]) * t, z = heel[1] + (tip[1] - heel[1]) * t; s.box(look.wall, x, z, groundAsl(x, z) - 0.6, up(17.8), 0.7, 0.7, 0.55, true); }
  // Red-paved terrace along the south-east wing, with rows of beds.
  s.drape(s.pattern('paving', 0xa9766a), [[-486.8, -998.9], [-464.6, -999.4], [-461.6, -991.4], [-490, -990.4], [-493.6, -991.6]], 0.075, 1.5);
  bed(box4(-484, -998.4, -466.6, -997.4), 0.45, 12, 101); for (const x of [-484, -478, -472]) bed(box4(x, -993.8, x + 2.6, -992), 0.45, 4, 120 + x);
  const front = edgeNear(outer, -475, -999.7), [nx, nz] = on(front, front.length * 0.5, 0.14); s.text('10280', nx, up(17.75), nz, front.yaw, 0.7, '#8a6420', '600 100px Helvetica, Arial, sans-serif');
  entrance(s, look, outer, -492.9, -993.6, 'Torrey Pines Center South');
  return s.finish();
};

/** Alex G. Spanos Training Facility: tan block below a deep stucco fascia. */
export const spanosTraining: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, block_ = s.pattern('block', 0xa08d72), stucco = s.tone(0xc7bca6), look: WallLook = { wall: block_, frame: m.plain(0x575a5c, 0.5, 0.3), glass: pane(s, 0x566a70), dark: m.plain(0x26292a, 0.7), metal: m.plain(0xa8adae, 0.45, 0.4), roof: s.tone(0xc8c6be), parapet: 0.2, cells: { w: { width: 1.8, gap: 3.6, sill: 0.95, head: 1.75, cols: 2 } } };
  const ring: Ring = [[-272, -928.5], [-274.6, -988.9], [-253.2, -989.9], [-250.7, -928.8]];
  block(s, look, ring, [18.4], 22.6, (e) => e.length > 30 ? 'w' : '', { depth: 0.35 });
  s.band(stucco, ring, up(20.9), up(22.85), 0, 0.22);
  const north = edgeNear(ring, -264, -989.4), [tx, tz] = on(north, north.length * 0.5, 0.26);
  s.text('Alex G. Spanos\nTraining Facility', tx, up(21.9), tz, north.yaw, 0.55, '#3b3d3e');
  entrance(s, look, ring, -251.8, -950); // Roof as in the aerial: a walled well of cooling units on the west half, vents on the east.
  const well: Ring = box4(-272.2, -971.4, -262, -943.4);
  s.band(stucco, well, up(22.5), up(23.9), -0.25, 0.25); s.box(look.dark, -267.1, -957.4, up(22.6), up(22.66), 9.6, 27.4);
  for (const z of [-966.5, -960.5, -956, -948.8]) { s.box(look.metal, -266.4, z, up(22.6), up(23.7), 2, 2.4); s.column(look.dark, -266.4, z, up(23.7), up(23.78), 1.3); }
  for (const [x, z] of [[-256, -976], [-258, -968], [-254.5, -958], [-257.5, -943], [-255, -935], [-268, -980], [-268, -936]]) s.column(look.metal, x, z, up(22.5), up(23.05), 0.35);
  return s.finish();
};

/** Alex G. Spanos Athletic Performance Center (2015): tilt-up concrete in stepped panels, gold window hoods, and one timber-lined roof falling west. */
export const spanosPerformance: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, concrete = s.tone(0xc9c3b4), joint = m.plain(0x6f6d68, 0.9), gold = m.plain(0xe2a233, 0.6), wood = m.plain(0x8a4c2a, 0.75), steel = m.plain(0x3f4244, 0.5, 0.35), white = s.tone(0xe3e1da), glow = m.glass(0xe9dfc4, 0xffe0a0), glass = pane(s, 0x4e6a72, 0x94805a);
  const ring: Ring = [[-255.3, -1037.1], [-254.2, -1004.9], [-275.3, -1004.1], [-276.3, -1036.5]], base = 18.2, foot = 13, mid = base + 3.1, high = base + 7.5, low = base + 4.9;
  const edges = edgesOf(orientRing(ring)), wall = (f: string) => edges.find((e) => faces(e) === f)!, east = wall('e'), west = wall('w');
  // Underside of the roof by distance from the east wall.
  const roof = (d: number) => high + (low - high) * d / 21;
  const metres = (e: FacadeEdge, d: number, from: 's' | 'e') => (from === 's' ? e.dir[1] < 0 : e.dir[0] < 0) ? d : e.length - d;
  const put = (mat: THREE.Material, e: FacadeEdge, from: 's' | 'e', a: number, b: number, y0: number, y1: number, inset: number, depth: number) => { const u = metres(e, a, from), v = metres(e, b, from); s.onEdge(mat, e, Math.min(u, v), Math.max(u, v), up(y0), up(y1), inset, depth); };
  s.collideRing(ring, up(foot), up(low)); s.prism(steel, ring, up(foot), up(base + 0.05));

  // End walls: concrete under the slope of the roof, cut by glass from floor to soffit. Lengths run from the east corner.
  const end = (e: FacadeEdge, spans: readonly (readonly [number, number, 'c' | 'g' | 'j'])[]) => {
    for (const [a, b, kind] of spans) {
      const out = kind === 'c' ? 0.14 : 0, at = (d: number, y: number, o = out): Vec3 => { const [x, z] = on(e, metres(e, d, 'e'), o); return [x, up(y), z]; };
      if (kind === 'c') {
        s.faces(concrete, [[at(a, mid + 0.03), at(b, mid + 0.03), at(b, roof(b)), at(a, roof(a))], [at(a, foot, 0.2), at(b, foot, 0.2), at(b, mid - 0.03, 0.2), at(a, mid - 0.03, 0.2)], [at(a, mid - 0.03, 0.2), at(b, mid - 0.03, 0.2), at(b, mid + 0.03, 0), at(a, mid + 0.03, 0)]]);
        for (const d of [a, b]) s.faces(concrete, [[at(d, foot, 0), at(d, foot, 0.2), at(d, mid, 0.2), at(d, mid, 0.14), at(d, roof(d), 0.14), at(d, roof(d), 0)]]);
      } else {
        s.faces(glass, [[at(a, base), at(b, base), at(b, roof(b)), at(a, roof(a))]]);
        s.faces(concrete, [[at(a, foot, 0.1), at(b, foot, 0.1), at(b, base + 0.04, 0.1), at(a, base + 0.04, 0.1)]]);
        if (kind === 'j') continue;
        const n = Math.max(1, Math.round((b - a) / 1.15));
        for (let i = 0; i <= n; i++) { const d = a + 0.04 + (b - a - 0.08) * i / n; s.beam(steel, at(d, base, 0.05), at(d, roof(d), 0.05), 0.07, 0.09); }
        for (const y of [base + 0.06, mid - 0.08, mid + 0.08]) s.beam(steel, at(a, y, 0.05), at(b, y, 0.05), 0.08, 0.09);
      }
    }
  };
  end(wall('n'), [[0.35, 1.7, 'g'], [1.7, 7.6, 'c'], [7.6, 12, 'g'], [12, 15.4, 'c'], [15.4, 15.7, 'j'], [15.7, 21, 'c']]);
  end(wall('s'), [[0.35, 6.6, 'g'], [6.6, 11.6, 'c'], [11.6, 16, 'g'], [16, 21, 'c']]);
  // West wall under the low eave.
  put(concrete, west, 's', 0, west.length, foot, low, 0, 0.14);
  for (let d = 4; d < west.length - 2; d += 4.05) put(joint, west, 's', d - 0.02, d + 0.02, base - 2, low, 0.14, 0.01);
  for (let d = 5.2; d < west.length - 3; d += 8.1) { put(steel, west, 's', d, d + 2.5, low - 1.35, low - 0.35, 0.14, 0.05); put(glass, west, 's', d + 0.07, d + 2.43, low - 1.28, low - 0.42, 0.19, 0.02); }

  // East front: panels in two storeys that shift past each other. The upper ones rise above the roof.
  put(steel, east, 's', 0, east.length, foot, high - 0.05, -0.1, 0.1);
  const hood = (a: number, y0: number, y1: number, w = 2) => {
    put(steel, east, 's', a, a + w, y0, y1, 0.02, 0.06); put(glass, east, 's', a + 0.08, a + w - 0.08, y0 + 0.08, y1 - 0.08, 0.08, 0.03); put(steel, east, 's', a + w * 0.62, a + w * 0.62 + 0.06, y0, y1, 0.09, 0.05);
    put(gold, east, 's', a - 0.05, a + w + 0.12, y1, y1 + 0.09, 0.05, 1.15); put(gold, east, 's', a + w, a + w + 0.12, y0 - 0.06, y1, 0.05, 1.15);
  };
  const upper = [[0, 4.4], [7.2, 13.2], [16, 21.6], [24.4, 32.2]], lower = [[0, 6.2], [8.4, 14.2], [16.4, 23.2], [25.4, 32.2]];
  upper.forEach(([a, b], k) => {
    const n = 3; b = Math.min(b, east.length);
    for (let i = 0; i < n; i++) { const p = a + (b - a) * i / n, q = a + (b - a) * (i + 1) / n; put(concrete, east, 's', p, q - 0.05, mid + 0.04, high + 0.28 + (n - 1 - i) * 0.22, 0, 0.28 + (i % 2) * 0.07); }
    if (k < 3) hood(b + 0.35, mid + 0.5, high - 0.5);
    if (k) put(glow, east, 's', a + (b - a) * 2 / 3 - 0.06, a + (b - a) * 2 / 3 + 0.0, mid + 0.1, high + 0.3, 0.2, 0.18);
  });
  lower.forEach(([a, b], k) => {
    b = Math.min(b, east.length); const c = (a + b) / 2;
    put(concrete, east, 's', a, c - 0.05, foot, mid - 0.03, 0, 0.36); put(concrete, east, 's', c + 0.05, b, foot, mid - 0.03, 0, 0.36); put(glow, east, 's', c - 0.045, c + 0.045, base + 0.1, mid - 0.05, 0.1, 0.2);
    if (k < 3) { hood(b + 0.08, base + 0.1, mid - 0.35, 1.95); put(concrete, east, 's', b, b + 2.2, foot, base + 0.08, 0, 0.3); }
  });

  // One roof falling west: white membrane, timber underneath, lookouts in the overhangs.
  const at = (d: number, z: number, y: number): Vec3 => { const t = (z + 1037.1) / 32.2; return [-255.35 + 1.1 * t - d, up(roof(d) + y), z]; };
  const slab = (y: number): Vec3[] => [at(0.05, -1039, y), at(0.05, -1002.1, y), at(22.4, -1002.1, y), at(22.4, -1039, y)], under = slab(0.02), top = slab(0.38);
  s.faces(wood, [under]); s.faces(white, [top]); s.faces(steel, top.map((a, i) => { const j = (i + 1) % 4; return [a, top[j], under[j], under[i]]; }));
  for (const [z0, z1] of [[-1038.9, -1036.9], [-1004.2, -1002.2]]) for (let d = 0.6; d < 22; d += 1.15) s.beam(wood, at(d, z0, -0.1), at(d, z1, -0.1), 0.1, 0.24);
  for (const z of [-1033, -1027.5, -1022.5, -1017.5, -1012]) for (const d of [4.4, 14.4]) { const [x, y] = at(d, z, 0.38); s.column(white, x, z, y - 0.1, y + 0.32, 0.75); }
  // Work lights under the eaves.
  for (const [z, sign] of [[-1037.6, -1], [-1003.9, 1]] as const) for (const d of [3, 7.2, 13, 18]) { const [x, y] = at(d, z, -0.85); s.box(steel, x, z + sign * 0.1, y, y + 0.22, 0.2, 0.3); }

  // Entrance at the south-east corner, the leaning name wall, and the turf patio seen in the aerial.
  const south = wall('s'), door = 4, y = up(base);
  put(steel, south, 'e', door - 1.15, door + 1.15, base - 0.1, base + 2.6, 0.02, 0.12);
  for (const k of [-0.52, 0.52]) { put(glass, south, 'e', door + k - 0.45, door + k + 0.45, base + 0.12, base + 2.45, 0.12, 0.04); put(gold, south, 'e', door + k * 0.24 - 0.02, door + k * 0.24 + 0.02, base + 0.8, base + 1.5, 0.17, 0.05); }
  const x0 = -264.7, plate = (x: number): Vec3[] => [[x, y - 0.6, -1003.4], [x, y - 0.6, -998.2], [x, y + 2.75, -997.7], [x, y + 1.95, -1003.4]], a = plate(x0 - 0.16), b = plate(x0 + 0.16);
  s.faces(concrete, [a, b, ...a.map((p, i) => [p, a[(i + 1) % 4], b[(i + 1) % 4], b[i]])]); s.collide(x0, -1000.7, y - 0.5, y + 2.2, 0.36, 5.6);
  s.text('TRITONS', x0 + 0.19, y + 0.95, -1000.5, Math.PI / 2, 0.95, '#e2a233', '800 120px Helvetica, Arial, sans-serif');
  s.text('Alex G. Spanos Athletic Performance Center', x0 + 0.19, y + 1.72, -1000.4, Math.PI / 2, 0.17, '#55524c', '500 90px Helvetica, Arial, sans-serif');
  const turf = m.plain(0x355f96, 1), pave = s.pattern('paving', 0xc4b7a2);
  s.drape(pave, box4(-275.6, -1004.2, -250.4, -990.6), 0.05, 1.5);
  s.drape(turf, box4(-273.2, -1002.6, -266, -991.2), 0.11, 1.5); s.drape(turf, box4(-263.6, -1002.6, -252.6, -991.2), 0.11, 1.5);
  s.drape(pave, [[-253.1, -1037], [-250.9, -1037], [-250.4, -1004.2], [-252.2, -1004.2]], 0.08, 1.5);
  // The walk stands above the slope to the track.
  s.rail([[-250.2, y - 0.1, -1004], [-249.9, y - 0.1, -991]], steel, { infill: 'rails' });
  const rush = m.plain(0x7f9256, 1);
  for (let d = 8; d < 31; d += 1.05) { const [x, z] = on(east, metres(east, d, 's'), 0.85); if (![[6.2, 8.4], [14.2, 16.4], [23.2, 25.4]].some(([p, q]) => d > p - 0.4 && d < q + 0.3)) shrub(s, rush, x, groundAsl(x, z), z, 0.32, 0.65, d * 13, 14); }
  return s.finish();
};
