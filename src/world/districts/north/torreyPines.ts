import { edgesOf, orientRing, type FacadeBuilder, type PlanPoint } from '../facadeKit';
import { groundAsl, Site, type Vec3 } from '../sio/kit';
import { block, box4, edgeNear, entrance, faces, on, pane, sunshade, up, type Ring, type WallLook } from './kit';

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
  const s = Site.facade(context), { m } = s, red = m.plain(0x9c3f2c, 0.55, 0.15), glass = pane(s, 0x54676b, 0xffd696), brick = s.pattern('block', 0x7c4031), metal = m.plain(0xb4b6b4, 0.45, 0.4);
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
  const court = inner[0], [dx, dz] = on(court, court.length * 0.72, 0); entrance(s, look, ring, dx, dz);
  const [sx, sz] = [-433.6, -1108], g = groundAsl(sx, sz);
  s.box(brick, sx, sz, g - 0.6, g + 0.5, 0.9, 5, 0.59, true); s.box(s.tone(0xd8cfbd), sx, sz, g + 0.5, g + 1.9, 0.4, 4.2, 0.59, true);
  s.text('UCSD\nTorrey Pines Center North\n10300 North Torrey Pines Road', sx + 0.19, g + 1.2, sz - 0.13, Math.PI / 2 + 0.59, 0.28, '#2b2624', '600 90px Georgia, serif');
  return s.finish();
};

/** Torrey Pines Center South: three storeys round three planted courts. Plan and levels are surveyed; wall design follows the north building. */
export const torreyPinesSouth: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, look: WallLook = { wall: s.tone(0xc8bda9), frame: m.plain(0x6f6a62, 0.5, 0.3), glass: pane(s, 0x54676b, 0xffd696), dark: m.plain(0x26292a, 0.7), metal: m.plain(0xaeb0ae, 0.45, 0.4), roof: s.tone(0xe2e1db), parapet: 0.5, cells: { R: { width: 5.6, gap: 0.35, sill: 1, head: 0.7, cols: 4, flex: true }, G: { width: 4.6, gap: 0.5, sill: 0.1, head: 0.7, cols: 3, rows: 2 } } };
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
  // Pergola at the road end and the terrace by the car park.
  for (let i = 0; i < 6; i++) s.beam(look.wall, [-449.6 + i * 2.4, up(18), -1056.8], [-450.4 + i * 0.6, up(18), -1034 - i * 3.6], 0.35, 0.5);
  s.beam(look.wall, [-449.8, up(18), -1056.8], [-435, up(18), -1057], 0.4, 0.6); s.beam(look.wall, [-450.4, up(18), -1033.4], [-435, up(18), -1057], 0.4, 0.6); s.box(look.wall, -435.6, -1056.4, groundAsl(-435.6, -1056.4) - 0.6, up(18.3), 0.8, 0.8, 0, true);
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
  entrance(s, look, ring, -251.8, -950); s.box(look.metal, -265, -945, up(22.6), up(23.6), 6, 10);
  return s.finish();
};

/** Alex G. Spanos Athletic Performance Center (2016): pale tilt-up panels, high corner glass and gold sunscreens. */
export const spanosPerformance: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, panel = s.pattern('panels', 0xd6d0c1), gold = m.plain(0xe0aa2a, 0.55, 0.15), look: WallLook = { wall: panel, frame: m.plain(0x4d5254, 0.5, 0.35), glass: pane(s, 0x64808a, 0xffe7b8), dark: m.plain(0x26292a, 0.7), metal: m.plain(0xa8adae, 0.45, 0.4), roof: s.tone(0xcfcdc6), parapet: 0.4, cells: { W: { width: 3.4, gap: 4.2, sill: 0.1, head: 0.9, cols: 2, rows: 3 }, h: { width: 2.4, gap: 3.6, sill: 3.4, head: 0.8, cols: 2 } } };
  const ring: Ring = [[-255.3, -1037.1], [-254.2, -1004.9], [-275.3, -1004.1], [-276.3, -1036.5]], base = 18.2;
  block(s, look, ring, [base], base + 6.6, (e) => faces(e) === 'e' ? 'W' : faces(e) === 's' ? '.......W' : 'h', { depth: 0.35 });
  const o = orientRing(ring);
  for (const e of edgesOf(o)) {
    if (faces(e) === 'e' || faces(e) === 's') { const n = faces(e) === 'e' ? 4 : 1; for (let i = 0; i < n; i++) { const u = n === 1 ? e.length - 3.6 : e.length * (i + 0.5) / n; s.onEdge(gold, e, u - 1.9, u + 1.9, up(base + 5.6), up(base + 5.72), 0, 1.2); s.onEdge(gold, e, u + 1.8, u + 1.88, up(base + 1), up(base + 5.7), 0, 1.2); } }
    for (const u of [e.length * 0.12, e.length * 0.15, e.length * 0.18]) s.onEdge(look.dark, e, u, u + 0.06, up(15), up(base + 6.9), 0, 0.02);
  }
  const south = edgeNear(ring, -264.7, -1004.5), [tx, tz] = on(south, south.length * 0.55, 0.06);
  s.text('Alex G. Spanos\nAthletic Performance Center', tx, up(base + 4.5), tz, south.yaw, 0.5, '#4a4c4d');
  s.prism(look.metal, box4(-276, -1004.6, -254, -1002.2), up(base + 6), up(base + 6.2));
  entrance(s, look, ring, -270.5, -1004.2);
  return s.finish();
};
