import { edgesOf, orientRing, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { groundAsl, offsetRing, Site, type Vec3 } from '../sio/kit';
import { block, box4, edgeNear, entrance, faces, on, pane, planter, random, shrub, sunshade, up, type Ring, type WallLook } from './kit';

const v = (x: number, y: number, z: number): Vec3 => [x, up(y), z];

function look(s: Site, wall: WallLook['wall'], glass = 0x426a80): WallLook {
  const { m } = s;
  return {
    wall, frame: m.plain(0x8b9194, 0.5, 0.35), glass: pane(s, glass, 0x868472), dark: m.plain(0x26292b, 0.7), louvre: s.pattern('boardsH', 0x6f757a, 0.6, 0.1), metal: m.plain(0xa7acad, 0.45, 0.4), roof: s.tone(0xc6c5bf), parapet: 0.6,
    cells: {
      O: { width: 12, gap: 0.1, sill: 0.8, head: 0.8, flex: true, kind: 'office' }, o: { width: 0.75, gap: 3.4, sill: 0.95, head: 1.75 },
      p: { width: 2.8, gap: 1.6, sill: 0.9, head: 1.15, cols: 3, rows: 2 }, B: { width: 5.2, gap: 0.6, sill: 0.4, head: 0.7, cols: 4, rows: 2, flex: true },
      R: { width: 6, gap: 0.12, sill: 1.05, head: 1.35, cols: 5, flex: true }, r: { width: 2.6, gap: 0.5, sill: 1.05, head: 1.35, cols: 2 },
      w: { width: 1.4, gap: 1.5, sill: 1, head: 1.1, cols: 1, rows: 2 }, q: { width: 2.2, gap: 1.6, sill: 0.8, head: 0.9, cols: 2, rows: 2 },
      G: { width: 4.6, gap: 0.4, sill: 0.05, head: 0.7, cols: 3, rows: 2 }, C: { width: 4.4, gap: 0.08, sill: 0.02, head: 0.02, cols: 3, rows: 3, flex: true },
      D: { width: 2.2, gap: 0.6, sill: 0.02, head: 1.2, cols: 2, rows: 2, kind: 'door' }, l: { width: 3.4, gap: 1.2, sill: 0.3, head: 0.8, kind: 'louvre' },
    },
  };
}

/** Deep concrete picture frame round a wall of glass, with upright steel fins standing in front of it. */
function framedEnd(s: Site, l: WallLook, e: FacadeEdge, y0: number, y1: number, floors: readonly number[], open: boolean) {
  const t = 0.85, reach = 2.1, a = up(y0), b = up(y1), L = e.length, fin = s.m.plain(open ? 0x3d474d : 0x5d6970, 0.5, 0.3);
  s.onEdge(l.wall, e, 0, L, a, a + t, 0, reach); s.onEdge(l.wall, e, 0, L, b - t * 0.7, b, 0, reach);
  s.onEdge(l.wall, e, 0, t * 0.8, a + t, b - t * 0.7, 0, reach); s.onEdge(l.wall, e, L - t * 0.8, L, a + t, b - t * 0.7, 0, reach);
  s.onEdge(l.glass, e, t * 0.8, L - t * 0.8, a + t, b - t * 0.7, 0, 0.08);
  for (const y of floors) s.onEdge(l.dark, e, t, L - t, up(y) - 0.35, up(y) + 0.2, 0.08, 0.08);
  const n = Math.round((L - 2 * t) / (open ? 0.95 : 0.62));
  // The south box is almost closed by its fins; the north one shows the rooms behind.
  for (let i = 0; i <= n; i++) { const u = t + (L - 2 * t) * i / n; s.onEdge(fin, e, u - 0.05, u + 0.05, a + t, b - t * 0.7, 0.45, open ? 0.3 : 0.62); }
  for (const y of [...floors.map((f) => up(f)), a + t + 0.1, b - t * 0.7 - 0.1, ...floors.map((f) => up(f) - 2)]) if (y > a + t && y < b - t * 0.7) s.onEdge(fin, e, t, L - t, y - 0.05, y + 0.05, 0.4, 0.12);
}

/** Slatted steel shades over every ribbon of a sunny wall, in runs with gaps between them. */
function shades(s: Site, l: WallLook, e: FacadeEdge, heads: readonly number[], run: number) {
  const n = Math.max(1, Math.round(e.length / run));
  for (const y of heads) for (let i = 0; i < n; i++) sunshade(s, l.metal, e, e.length * i / n + 0.7, e.length * (i + 1) / n - 0.7, up(y), 1.35, 6);
}

/** Air handler: ribbed housing on a kerb with a fan ring on top. */
function plantBox(s: Site, ribbed: WallLook['wall'], dark: WallLook['wall'], x: number, z: number, y: number, w: number, h: number, d: number, yaw = 0) {
  s.box(ribbed, x, z, up(y + 0.2), up(y + h), w, d, yaw); s.box(dark, x, z, up(y), up(y + 0.2), w * 0.92, d * 0.9, yaw);
  const c = Math.cos(yaw), k = Math.sin(yaw), n = Math.max(1, Math.floor(w / 3.4));
  for (let i = 0; i < n; i++) { const u = w * ((i + 0.5) / n - 0.5); s.column(dark, x + u * c, z - u * k, up(y + h), up(y + h + 0.3), Math.min(d, 2.6) * 0.62); }
}

/** San Diego Supercomputer Center: the 1985 machine hall, the 1995 office bar and the 2008 east expansion (EHDD). */
export const supercomputerCenter: FacadeBuilder = (context) => {
  const s = Site.facade(context), concrete = look(s, s.pattern('boardForm', 0xc6bba5)), precast = look(s, s.pattern('panels', 0xc2b8a4)), stucco = look(s, s.tone(0xc9c5b8), 0x426a80);
  const { m } = s, roof = 28.7, floors = [8.3, 12.5, 16.6, 20.7, 24.7], soffit = 19.9;

  // South wing: the two top storeys fly out over the plaza on three round columns.
  const base = box4(-187, -362.4, -133.5, -345.8), tube = box4(-187, -362.5, -121.2, -345.7);
  block(s, concrete, base, floors.slice(0, 3), 20.16, (e, i) => faces(e) === 'e' ? 'p' : faces(e) === 'n' ? (i ? 'B' : 'q.') : i === 2 ? 'RRR' : i ? 'p' : 'q.', { depth: 0.4, roof: false });
  block(s, concrete, tube, [20.7, 24.7], roof, (e) => faces(e) === 's' || faces(e) === 'n' ? 'RRR' : '', { depth: 0.4, foot: soffit, solid: false });
  const lip = edgeNear(tube, -121.2, -354), sunny = edgeNear(tube, -154, -345.7);
  framedEnd(s, concrete, lip, soffit, 29.5, [24.7], false);
  shades(s, concrete, sunny, [23.3, 27.3], 13);
  s.text('SAN DIEGO SUPERCOMPUTER CENTER', ...((p) => [p[0], up(soffit + 0.44), p[1]] as const)(on(lip, lip.length * 0.5, 2.13)), lip.yaw, 0.62, '#54575a', '700 100px Futura, "Avenir Next", Helvetica, sans-serif');
  for (const z of [-360.9, -354, -347.2]) s.column(s.tone(0xc4beb0), -122.4, z, groundAsl(-122.4, z) - 0.5, up(soffit + 0.05), 0.95, true);
  for (const x of [-129.5, -125]) for (const z of [-358, -350]) s.column(m.plain(0xfff1d2, 0.4), x, z, up(soffit - 0.02), up(soffit + 0.03), 0.3);
  s.box(s.tone(0xc6bba5), -127, -354, up(soffit - 0.02), up(soffit + 0.02), 12, 16.6);

  // North wing: two set-back storeys carry a three-storey glass front in a concrete frame.
  const wing: Ring = [[-178, -368.9], [-181.4, -383.8], [-145.7, -391.7], [-142.3, -376.8]];
  const low = offsetRing(orientRing(wing), -0.7);
  block(s, look(s, s.pattern('block', 0x8d8172)), low, [8.3], 12.5, (e) => faces(e) === 'e' ? 'lll' : e.length > 20 ? 'q.' : '', { depth: 0.4, roof: false });
  block(s, concrete, low, [12.5], 16.86, (e) => faces(e) === 'e' ? 'pp' : e.length > 20 ? 'RRR' : 'w', { depth: 0.4, foot: 12.2, roof: false, solid: false });
  block(s, concrete, wing, floors.slice(2), roof, (e) => faces(e) === 's' || faces(e) === 'n' ? 'RRR' : faces(e) === 'w' ? 'w' : '', { depth: 0.4, foot: 16.2, solid: false });
  const north = edgeNear(wing, -144, -384);
  framedEnd(s, concrete, north, 16.1, 29.6, floors.slice(3), true);
  shades(s, concrete, edgeNear(wing, -160, -372.8), [19.3, 23.3, 27.3], 12);
  for (const t of [0.06, 0.94]) { const [x, z] = on(north, north.length * t, 1.4); s.column(s.tone(0xc4beb0), x, z, groundAsl(x, z) - 0.5, up(16.2), 0.8, true); }

  // Glazed link: open landings behind steel mullions, above the entrance steps.
  const link: Ring = [[-187, -367.4], [-178, -368.9], [-164.9, -370.6], [-163.1, -362.4], [-187, -362.4]];
  block(s, concrete, link, floors, roof - 0.6, (e) => faces(e) === 'e' ? 'CC' : e.length > 5 ? 'r' : '', { depth: 0.25, skip: (e) => faces(e) === 's' });
  const glassFront = edgeNear(link, -164, -366.5);
  for (const y of floors.slice(1)) s.onEdge(concrete.wall, glassFront, 0, glassFront.length, up(y - 0.4), up(y), 0, 0.5);
  for (const y of floors.slice(2)) { const a = on(glassFront, 0.1, 0.45), b = on(glassFront, glassFront.length - 0.1, 0.45); s.rail([v(a[0], y, a[1]), v(b[0], y, b[1])], concrete.metal, { rails: 4, collide: false }); }
  const paving = s.pattern('paving', 0xcabfa9), cast = s.tone(0xbdb4a2);
  s.stairs(paving, v(-150.4, 8.05, -369.4), v(-155.6, 9.9, -369.4), 7, 0.16); s.prism(paving, box4(-163, -373.4, -155.6, -362.6), up(8), up(9.9)); s.deck(box4(-163, -373.4, -155.6, -362.6), up(8), up(9.9));
  for (const z of [-372.7, -369.4, -366.1]) s.rail([v(-150.6, 8.1, z), v(-155.6, 9.9, z)], concrete.metal, { rails: 1, height: 0.92 });
  s.rail([v(-155.7, 9.9, -373.3), v(-162.4, 9.9, -373.3)], concrete.metal, { rails: 4 }); s.rail([v(-155.7, 9.9, -365.8), v(-155.7, 9.9, -362.8)], concrete.metal, { rails: 4 });
  entrance(s, concrete, link, -164, -366.5, '', 9.9);

  // Forecourt: board-formed seat walls, beds and a hedge along Hopkins Drive.
  const soil = s.ground('mulch', 0x5d4736), leaf = m.plain(0x6d7f33, 1), bronze = m.plain(0x7b5a34, 1), r = random(23);
  for (const [ring, h] of [[[[-131.5, -360], [-124.4, -360], [-124.4, -348.4], [-131.5, -348.4]], 0.4], [[[-139.4, -374.6], [-128, -377.2], [-127, -373.2], [-138.6, -371.4]], 0.45]] as [Ring, number][]) {
    planter(s, cast, soil, ring, h);
    const xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]), y = Math.max(...ring.map(([x, z]) => groundAsl(x, z))) + h - 0.12;
    for (let i = 0; i < 14; i++) { const x = Math.min(...xs) + 1 + r() * (Math.max(...xs) - Math.min(...xs) - 2), z = Math.min(...zs) + 1.2 + r() * (Math.max(...zs) - Math.min(...zs) - 2.4); shrub(s, i % 3 ? leaf : bronze, x, y, z, 0.6, 0.7 + r() * 0.4, i * 5 + 3, 26); }
  }
  for (const [x, z] of [[-143.5, -365.4], [-146.6, -365.4]] as const) { const g = groundAsl(x, z); s.box(cast, x, z, g - 0.3, g + 0.46, 2, 0.6, 0, true, true); }

  // Roof plant and photovoltaics from the aerial.
  const plant = s.pattern('seam', 0xc9ccca, 0.5, 0.35), dark = m.plain(0x4c5459, 0.6, 0.3), solar = m.plain(0x1d2a40, 0.3, 0.35), steel = m.plain(0xa3a9ab, 0.5, 0.4);
  for (const [x, z, w, d, h] of [[-166.6, -355.6, 5.6, 4.6, 2.6], [-159.8, -355.6, 6.4, 4.6, 2.9], [-152.4, -355.6, 6, 5.2, 3.4], [-146, -356, 4.6, 3.6, 2]] as const) plantBox(s, plant, dark, x, z, roof, w, h, d);
  for (const [t, w, h] of [[-9.4, 6, 2.6], [-2.6, 6, 2.9], [4, 5.4, 3.4]] as const) plantBox(s, plant, dark, -161.6 + t * 0.976, -380.3 - t * 0.217, roof, w, h, 5, 0.217);
  // Slatted screens each side of the plant.
  for (const z of [-359.7, -351.3]) for (let k = 0; k < 5; k++) s.box(steel, -156, z, up(roof + 0.5 + k * 0.5), up(roof + 0.72 + k * 0.5), 29, 0.08);
  for (const side of [-3.9, 3.9]) for (let k = 0; k < 5; k++) s.box(steel, -161.6 - side * 0.217, -380.3 + side * 0.976, up(roof + 0.5 + k * 0.5), up(roof + 0.72 + k * 0.5), 24, 0.08, 0.217);
  const array = (ax: number, bx: number, z0: number, z1: number, y: number) => { for (let z = z0; z < z1; z += 1.7) { s.beam(solar, v(ax, y + 0.45, z + 0.7), v(bx, y + 0.45, z + 0.7), 1.45, 0.05); s.box(steel, (ax + bx) / 2, z + 0.7, up(y), up(y + 0.42), bx - ax - 0.6, 0.06); } };
  array(-179.4, -171, -360.6, -350, roof); array(-137.4, -124.8, -359.6, -350, roof); array(-190, -177.4, -344.6, -337, 21.5);

  // Machine hall with its white roof: ribbed precast, truck doors and louvres to the service road.
  const machine: Ring = [[-249.6, -361.2], [-193, -361.2], [-187, -361.2], [-187, -345.6], [-177.1, -345.6], [-177.1, -333.8], [-249.3, -333.2]];
  block(s, { ...precast, roof: s.tone(0xe4e3dd) }, machine, [12.3, 16.6], 21.6, (e, i) => faces(e) === 's' && e.length > 40 ? (i ? 'w.w.' : 'l..q') : faces(e) === 'e' ? 'l' : '', { depth: 0.4 });
  const service = edgeNear(machine, -213, -333.4);
  for (let u = 3; u < service.length - 1; u += 6) s.onEdge(precast.wall, service, u - 0.3, u + 0.3, up(10), up(21.9), 0, 0.28);
  s.onEdge(dark, service, 0, service.length, up(20.7), up(20.86), 0, 0.06);
  for (const [x, z, w, d] of [[-199, -338, 4, 3], [-209, -336.4, 3, 2], [-196, -354, 2.4, 2.4], [-240, -350, 2, 2]] as const) plantBox(s, plant, dark, x, z, 21.6, w, 1.5, d);
  // Older office tower with its cooling dishes.
  block(s, precast, [[-217.3, -390], [-217.4, -401.5], [-193.6, -401.6], [-193.4, -361.2], [-206.2, -361.2], [-206.4, -390]], [12.6, 17.2, 21.4, 25.5, 29.6], 33.8, (e, i) => e.length > 8 ? (i ? 'RR' : 'w') : '', { depth: 0.45 });
  block(s, precast, [[-217.3, -390], [-206.4, -390], [-206.2, -361.2], [-212, -361.2], [-212, -370.3], [-217.2, -370.3]], [17], 21.3, (e) => faces(e) === 'w' ? 'G' : '', { depth: 0.4 });
  const dish = (x: number, z: number, r0: number, tilt: number) => {
    const y = up(33.8) + r0 * 0.9; s.column(steel, x, z, up(33.8), y, 0.45);
    const ring = (q: number, h: number): Vec3[] => Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8, c = Math.cos(a) * q; return [x + c * Math.cos(tilt) - h * Math.sin(tilt), y + c * Math.sin(tilt) + h * Math.cos(tilt), z + Math.sin(a) * q]; });
    const rim = ring(r0, r0 * 0.42), mid = ring(r0 * 0.6, r0 * 0.14), hub = ring(0.12, 0);
    for (const [a, b] of [[hub, mid], [mid, rim]]) s.faces(m.plain(0xc8cccb, 0.5, 0.15), a.map((p, i) => [p, b[i], b[(i + 1) % 16], a[(i + 1) % 16]]));
    s.beam(steel, hub[0], [x - Math.sin(tilt) * r0, y + Math.cos(tilt) * r0, z], 0.08);
  };
  dish(-199.4, -381.6, 2.6, 0.5); dish(-206, -397.6, 1.6, 0.7); dish(-201, -369, 2.3, 0.45);
  for (const [x, z, w, d] of [[-199.6, -375.4, 4, 3], [-198, -390, 5, 3.4], [-210.6, -396, 2.4, 2.4]] as const) plantBox(s, plant, dark, x, z, 33.8, w, 1.6, d);

  // Office bar by Gwathmey Siegel: ribbon windows and an open end stair.
  const bar: Ring = [[-268.3, -392.4], [-266.3, -383.6], [-223.9, -392.3], [-226, -401.8]];
  block(s, stucco, bar, [21.3, 25.4, 29.5, 33.5], 37.6, (e, i) => e.length > 20 ? (i ? 'O' : 'w') : '', { depth: 0.4 });
  block(s, stucco, [[-245.8, -387.6], [-245.7, -383], [-238.9, -383.2], [-239, -389]], [21.3], 33.5, () => '', { depth: 0.4 });
  block(s, stucco, [[-225, -397.5], [-223.9, -392.4], [-217.4, -392.4], [-217.4, -397.3]], [21, 25.4, 29.5, 33.5], 37, (e) => faces(e) === 's' ? 'r' : '', { depth: 0.4 });
  const west = edgeNear(bar, -267.3, -388);
  for (const y of [22.6, 26.6, 30.6, 34.4]) { s.onEdge(stucco.dark, west, 3, 6, up(y), up(y + 2.1), 0, 0.05); s.onEdge(stucco.metal, west, 2.8, 6.2, up(y + 0.95), up(y + 1), 0.12, 0.05); }
  for (let i = 0; i < 7; i++) { const t = 0.12 + i * 0.13, x = -268.3 + 42.3 * t + 1, z = -392.4 - 9.4 * t + 4; s.box(i % 2 ? plant : dark, x, z, up(37.6), up(38.2 + (i % 3) * 0.3), 1.4 + (i % 3) * 0.6, 1.2, 0.217); }
  return s.finish();
};

/** Social Sciences Building (Gwathmey Siegel, 1995): white tiled office floors over a concrete base on Ridge Walk, and two wings with open stairs in their east ends. */
export const socialSciences: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, grey = look(s, s.tone(0xb4b0a3), 0x44708f), white = look(s, s.pattern('smallTile', 0xe6e5de, 0.6), 0x44708f), floors = [20.3, 23.7, 27.1, 30.4, 33.8], roof = 37.1;
  const greyMetal = m.plain(0x9aa1a5, 0.55, 0.2), deck = s.tone(0x9aa294);
  for (const l of [white, grey]) { l.roof = deck; l.frame = greyMetal; }
  const cast = { ...grey, wall: s.pattern('panels', 0xb3b0a7) };
  const ribbon = (e: FacadeEdge, i: number) => e.length > 14 ? (i ? 'O' : 'w.') : e.length > 6 && i ? 'O' : '';
  // Upper floors stand 0.7 m proud of the base; the north half steps out again.
  const upper: Ring = [[-272, -367.6], [-261, -367.6], [-261, -337], [-258.8, -330.5], [-258.8, -290], [-270.2, -290], [-270.2, -330.6], [-272, -330.6]];
  const ground: Ring = [[-271, -367.4], [-261, -367.4], [-261, -337], [-258.8, -330.5], [-258.8, -290], [-269.4, -290], [-269.4, -330.6], [-271, -330.6]];
  block(s, cast, ground, [floors[0]], floors[1] + 0.26, (e) => faces(e) === 'w' ? 'o' : faces(e) === 'e' && e.length > 30 ? 'G.G' : '', { depth: 0.5, roof: false });
  block(s, white, upper, floors.slice(1), roof, (e) => faces(e) === 'e' && e.length > 30 ? 'w.w' : ribbon(e, 1), { depth: 0.5, foot: 23.2, solid: false });
  // Round piers and open bays along Ridge Walk.
  const pier = m.plain(0xaeaca3, 0.9);
  for (const [x, a, b] of [[-271.35, -366.6, -331.4], [-269.75, -329.8, -290.8]] as const) { const n = Math.round((b - a) / 7.1); for (let i = 0; i <= n; i++) s.column(pier, x, a + (b - a) * i / n, up(19), up(23.25), 0.85, true); }
  for (const z of [-337.5, -326, -312, -300.5]) {
    const e = edgeNear(ground, z < -331 ? -271 : -269.4, z < -331 ? -349 : -310), u = (z - e.a[1]) * e.dir[1], g = groundAsl(...on(e, u, 0.6));
    s.onEdge(cast.dark, e, u - 1.7, u + 1.7, g - 0.2, up(22.9), 0, 0.04); s.onEdge(greyMetal, e, u - 1.7, u + 1.7, up(22.9), up(23), 0.02, 0.06);
    for (const k of [-0.9, 0, 0.9]) s.onEdge(grey.glass, e, u + k - 0.41, u + k + 0.41, g + 0.06, g + 2.2, 0.04, 0.03);
  }
  // South block: concrete, with an open frame over its roof terrace.
  const south: Ring = [[-268.6, -290], [-248.9, -290], [-248.9, -286.4], [-257.3, -286.4], [-257.3, -276.5], [-249, -276.5], [-249, -269.6], [-255.7, -269.4], [-255.7, -265.6], [-266.4, -265.6], [-268.3, -269.7]];
  block(s, grey, south, floors, roof, (e, i) => faces(e) === 'w' ? (i ? 'O' : 'o') : ribbon(e, i), { depth: 0.5 });
  const crown: Ring = [[-268.4, -289.6], [-257.6, -289.6], [-257.6, -266], [-266.4, -266], [-268.2, -270]];
  s.band(grey.wall, orientRing(crown), up(39.5), up(40.9), -0.5, 0.5);
  for (const e of edgesOf(orientRing(crown))) { const n = Math.max(1, Math.round(e.length / 6)); for (let i = 0; i < n; i++) { const [x, z] = on(e, e.length * i / n + 0.3, -0.25); s.box(grey.wall, x, z, up(roof), up(39.6), 0.55, 0.5, e.yaw); } }
  s.box(grey.wall, -254, -288.2, up(roof), up(40.9), 7, 3.4);

  // Open access balconies on the garden side.
  for (const y of floors.slice(1)) {
    const ring = box4(-259, -329, -256.4, -303);
    s.prism(white.wall, ring, up(y - 0.3), up(y)); s.deck(ring, up(y - 0.3), up(y)); s.box(white.wall, -256.5, -316, up(y - 0.3), up(y + 1.05), 0.2, 26, 0, true);
    for (const z of [-325, -318, -311]) { s.box(grey.dark, -258.74, z, up(y + 0.02), up(y + 2.1), 0.06, 0.95); s.box(grey.louvre!, -258.74, z + 2.2, up(y + 0.9), up(y + 2.1), 0.05, 1.5); }
  }
  for (const z of [-327, -320.6, -314.2, -307.8]) s.column(pier, -256.9, z, up(19.4), up(roof), 0.7, true);
  // Round balconies hung off the gallery, seen from the garden.
  for (const y of floors.slice(1, 4)) { const half = orientRing(Array.from({ length: 11 }, (_, i): PlanPoint => { const a = -Math.PI / 2 + Math.PI * i / 10; return [-256.4 + Math.cos(a) * 2.6, -319 + Math.sin(a) * 3]; })); s.prism(white.wall, half, up(y - 0.3), up(y)); s.band(white.wall, half, up(y), up(y + 1.05), -0.18, 0.18); }

  /** Wing with ribbon windows and a stair standing in a tall opening in its concrete end wall. */
  const stairWing = (ring: Ring, mx: number, mz: number, flights: number, from: number) => {
    const e = edgeNear(ring, mx, mz), L = e.length, u0 = L * 0.34, u1 = L * 0.82, deep = 3, o = orientRing(ring);
    const at = o.findIndex((p) => Math.hypot(p[0] - e.a[0], p[1] - e.a[1]) < 0.05), notch = [...o.slice(0, at + 1), on(e, u0), on(e, u0, -deep), on(e, u1, -deep), on(e, u1), ...o.slice(at + 1)];
    const low = up(from), high = up(roof - 0.7), clad = (x: FacadeEdge) => Math.hypot((x.a[0] + x.b[0]) / 2 - mx, (x.a[1] + x.b[1]) / 2 - mz) < 7 && x.length < L;
    block(s, white, notch, [17.7, ...floors.slice(1)], roof, (x, i) => clad(x) ? '' : ribbon(x, i), { depth: 0.5 });
    // Concrete end wall with the opening, a smaller one below it and a steel door at the foot.
    const small = { u0: u0 + 0.2, u1: u0 + 1.7, y0: up(20.9), y1: up(23.1) };
    const skin: FacadeEdge = { ...e, a: on(e, 0, 0.14), b: on(e, L, 0.14) };
    s.panel(grey.wall, skin, -0.05, L + 0.05, up(15.6), up(roof + 0.64), [{ u0, u1, y0: low, y1: high }, small], 0.13);
    s.onEdge(white.dark, e, small.u0, small.u1, small.y0, small.y1, 0.01, 0.04);
    s.onEdge(white.wall, e, u0 - 0.1, u0 + 2, up(20.6), up(20.85), 0.16, 1.1);
    const [ra, rb] = [on(e, u0 - 0.05, 1.2), on(e, u0 + 1.95, 1.2)]; s.rail([v(ra[0], 20.85, ra[1]), v(rb[0], 20.85, rb[1])], grey.metal, { rails: 3, collide: false, height: 0.95 });
    s.onEdge(greyMetal, e, u0, u0 + 1.2, up(17.5), up(19.7), 0.16, 0.05);
    s.onEdge(m.plain(0x6f7376, 0.9), e, u0, u1, low, high, -deep, 0.06);
    s.prism(white.wall, orientRing([on(e, u0, -deep), on(e, u1, -deep), on(e, u1), on(e, u0)]), low - 0.3, low);
    for (let i = 0; i < flights; i++) {
      const y = from + i * 3.35, a = on(e, u0 + 0.9, -1), b = on(e, u1 - 0.9, -1);
      s.stairs(white.wall, v(b[0], y, b[1]), v(a[0], y + 3.35, a[1]), 1.5, 0.2, 0.3);
      const [p, q] = [on(e, u1 - 0.9, -0.22), on(e, u0 + 0.9, -0.22)];
      s.rail([v(p[0], y, p[1]), v(q[0], y + 3.35, q[1])], white.metal, { rails: 4, collide: false, size: 0.06 });
      if (i + 1 < flights) s.prism(white.wall, orientRing([on(e, u0, -deep), on(e, u1, -deep), on(e, u1, -1.8), on(e, u0, -1.8)]), up(y + 3.15), up(y + 3.35));
    }
    for (const y of [27.1, 30.4, 33.8]) s.onEdge(grey.metal, e, -0.02, L + 0.02, up(y) - 0.02, up(y) + 0.02, 0.15, 0.02);
    const corners = o.map(([x, z]) => v(x, roof + 0.6, z)); s.rail([...corners, corners[0]], greyMetal, { rails: 2, height: 0.75, spacing: 2.4, collide: false });
  };
  stairWing([[-249, -276.6], [-223.8, -276.6], [-223.9, -265.5], [-249, -265.5]], -223.8, -271, 3, 26.4);
  stairWing([[-249.2, -296.3], [-224, -301.4], [-226.1, -312.2], [-250.2, -307.2]], -225, -306.8, 2, 29.4);
  // Pier and flat hood over the south stair.
  s.box(grey.wall, -226, -275.4, up(roof), up(41), 4.4, 2.2); s.box(grey.wall, -226.4, -271.4, up(40.5), up(41), 5.2, 10);
  // Round stair and lift drums rising over the roof.
  for (const [x, z, x1] of [[-261.4, -334, -249.4], [-260, -303.6, -250.2]] as const) {
    s.column(grey.wall, x, z, up(19), up(40.9), 7, true);
    block(s, grey, box4(x, z - 3.4, x1, z + 3.4), floors, x1 < -250 ? 38.6 : 39.4, (e, i) => faces(e) === 'e' ? (i ? 'r' : 'D') : '', { depth: 0.4 });
    s.box(greyMetal, x + 5, z, up(39.4), up(40.3), 3, 2.2);
  }
  s.box(grey.wall, -253.6, -355.8, up(19.6), up(24.6), 8, 11.6, 0, true);
  entrance(s, cast, ground, -271, -345);
  const e = edgeNear(ground, -271, -349), [tx, tz] = on(e, (-352.6 - e.a[1]) * e.dir[1], 0.08);
  s.text('Social Sciences Building', tx, up(22.6), tz, e.yaw, 0.5, '#3b3f40');
  // Curved seat walls and beds on the Ridge Walk side.
  const soil = s.ground('mulch', 0x5d4736), leaf = m.plain(0x4f6b35, 1), r = random(31), kerb = s.tone(0xc2beb2);
  for (const z of [-358, -321, -297]) {
    const ring = orientRing(Array.from({ length: 14 }, (_, i): PlanPoint => [-277 + Math.cos(i * Math.PI / 7) * 1.7, z + Math.sin(i * Math.PI / 7) * 2.6]));
    planter(s, kerb, soil, ring, 0.46);
    for (let i = 0; i < 8; i++) { const x = -277 + (r() - 0.5) * 1.8, zz = z + (r() - 0.5) * 3; shrub(s, leaf, x, groundAsl(x, zz) + 0.38, zz, 0.45, 0.5, i + z, 22); }
  }
  s.box(greyMetal, -266, -350, up(roof), up(roof + 1.1), 2.2, 3.4); s.box(greyMetal, -265, -318, up(roof), up(roof + 0.9), 2, 4); s.box(greyMetal, -264.6, -298, up(roof), up(roof + 0.8), 1.8, 1.8);
  return s.finish();
};
