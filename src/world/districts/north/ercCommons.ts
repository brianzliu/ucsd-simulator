import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { groundAsl, offsetRing, Site, type Vec3 } from '../sio/kit';
import { block, box4, edgeNear, entrance, faces, lensHall, on, pane, sampleLine, up, type Ring } from './kit';
import { ercLook, worldRing } from './ercLook';

const v = (x: number, y: number, z: number): Vec3 => [x, up(y), z];
const mix = (a: PlanPoint, b: PlanPoint, t: number): PlanPoint => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** The curved glass front of the dining hall, east end to west tip. */
const VENTANAS_FRONT: Ring = [[-496.6, -542.8], [-502.2, -545.2], [-507.7, -548.4], [-513.2, -552], [-518, -555.7], [-523.8, -560.9], [-528.6, -565.9]];
/** Top and bottom of the seating steps down to the green. */
const STEP_TOP: Ring = [[-498, -539.8], [-502, -541.2], [-510, -545], [-518, -549], [-526.8, -552.6]];
const STEP_FOOT: Ring = [[-498.5, -536.9], [-503, -537.8], [-510, -540.2], [-518, -542.6], [-526, -542.6]];

export const cafeVentanas: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = ercLook(s), floor = 7.4;
  const front = pane(s, 0x86a3a6, 0xffc987);
  const tall = { ...look, cells: { ...look.cells, T: { width: 2.5, gap: 1.5, sill: 1, head: 0.9, cols: 2, rows: 6 }, w: { width: 1.9, gap: 0.9, sill: 0.9, head: 1.2, cols: 2, rows: 2 } } };
  const back: Ring = [[-483.5, -567.3], [-529, -567.3]];
  lensHall(s, {
    front: VENTANAS_FRONT, back, floor, overhang: 2.9, columns: 9, mullions: 30,
    roof: (t, a) => 16.7 + 0.8 * t - 1.7 * (1 - (2 * a - 1) ** 2) * (1 - t * 0.9),
    timber: look.timber, metal: s.pattern('seam', 0xc9cdcb, 0.5, 0.3), column: s.m.plain(0xe6dfd0, 0.85), glass: front, frame: look.frame, edge: look.metal,
  });
  const lens: Ring = [...VENTANAS_FRONT, [-529, -567.3], [-483.5, -567.3]];
  // North wall: tall lights between plaster piers.
  block(s, { ...tall, parapet: 0 }, lens, [floor], 17.1, () => 'T', { skip: (e) => faces(e) !== 'n' || e.length < 20, bands: false, roof: false, solid: false, depth: 0.5 });
  s.collideRing(lens, up(2.5), up(16));
  s.prism(look.dark, offsetRing(orientRing(lens), -0.4), up(2.4), up(floor));
  s.faces(look.wall, [[v(-483.5, 11.6, -567.3), v(-496.6, 11.6, -542.8), v(-496.6, 16.7, -542.8), v(-490, 15.1, -555), v(-483.5, 16.7, -567.3)]]);
  // Plaster blades end the glass front.
  s.prism(look.wall, orientRing([[-530.6, -568.2], [-526.6, -568.2], [-526.2, -566.4], [-528.6, -563.6], [-530.6, -563.6]]), up(1.8), up(17.95));
  s.prism(look.wall, orientRing([[-496.8, -545.4], [-493.8, -544.2], [-495, -541], [-498, -542.2]]), up(4), up(17.3));
  s.box(look.wall, -495.9, -536.9, up(3.6), up(16.1), 3.4, 2.4, 0, true);

  // Servery, kitchen and the wedge-shaped upper dining room.
  block(s, tall, [[-483.4, -567.2], [-455.1, -566.9], [-455, -549.4], [-464, -550.4], [-483.4, -557.6], [-491.5, -543.6], [-495.4, -541.8]], [floor], 12, (e) => faces(e) === 'n' ? 'wnw' : faces(e) === 'e' && e.length > 12 ? 'l' : '');
  const upper: Ring = [[-483.2, -558], [-464, -550.8], [-464.2, -534.8], [-473, -537], [-482.5, -540.2], [-490.8, -543.6]];
  block(s, look, upper, [7.6, 12.1], 15.9, (e, i) => faces(e) === 's' ? (i ? 'GG' : 'n') : i ? 'wnw' : '');
  block(s, look, [[-471, -553.3], [-464, -550.8], [-464.2, -534.8], [-470.6, -536.3]], [], 17, () => '', { solid: false, foot: 15.6, bands: false });
  block(s, look, box4(-464.4, -550.2, -455, -534), [7, 12.1], 18.6, (e) => faces(e) === 'e' ? 'l.l' : '');
  for (const [x, z] of [[-461.5, -546], [-458, -541]] as const) s.box(look.metal, x, z, up(18.6), up(19.9), 2.4, 3.6);

  // Terrace, its curved end wall and the amphitheatre steps.
  const paving = s.pattern('paving', 0xcabfa9);
  const terrace: Ring = orientRing([...VENTANAS_FRONT, [-529.4, -566], [-529.2, -558], [-526.8, -552.6], ...[...STEP_TOP].reverse().slice(1), [-494.6, -538.6], [-489.4, -538], [-488.2, -542.6], [-494, -544.4]]);
  s.prism(paving, terrace, up(2.8), up(floor)); s.deck(terrace, up(3), up(floor));
  for (let i = 0; i < 7; i++) {
    const a = STEP_TOP.map((p, k) => mix(p, STEP_FOOT[k], i / 7)), b = STEP_TOP.map((p, k) => mix(p, STEP_FOOT[k], (i + 1) / 7));
    const ring = orientRing([...a, ...b.reverse()]), y = up(floor - 0.42 * (i + 1));
    s.prism(look.wall, ring, up(2.8), y); s.deck(ring, up(3), y);
  }
  const wall: Ring = [[-529.8, -564], [-529.8, -558], [-528.8, -551], [-527.2, -545], [-525.6, -541.6]];
  for (let i = 0; i + 1 < wall.length; i++) {
    const [a, b] = [wall[i], wall[i + 1]], top = up([8.3, 8.3, 8.3, 7.6, 6][i]);
    s.box(look.wall, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, up(1.8), top, Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.3, 0.4, Math.atan2(a[1] - b[1], b[0] - a[0]), true);
  }
  for (const [i, t] of [0.12, 0.27, 0.42, 0.56, 0.7, 0.84].entries()) {
    const f = sampleLine(VENTANAS_FRONT, t), o = sampleLine(STEP_TOP, t), [x, z] = mix(f, o, 0.62);
    table(s, x, z, floor, look.metal, i % 2 ? s.m.plain(0x7fa03c, 0.8) : s.m.plain(0x2b5fa8, 0.8));
  }
  const glassDoor = edgeNear(VENTANAS_FRONT, -504.95, -546.8);
  for (const u of [2.2, 4.2]) { s.onEdge(look.metal, glassDoor, u - 0.95, u + 0.95, up(floor), up(floor + 2.5), 0.05, 0.1); for (const k of [-0.44, 0.44]) s.onEdge(look.glass, glassDoor, u + k - 0.39, u + k + 0.39, up(floor + 0.1), up(floor + 2.4), 0.14, 0.04); }
  const e = edgeNear(lens, -506, -567);
  s.text('Café Ventanas', on(e, 8, 0.06)[0], up(6.3), on(e, 8, 0.06)[1], e.yaw, 0.6, '#5d5f6b');
  s.text('Café Ventanas', -495.9, up(9.6), -535.65, 0, 0.42, '#5d5f6b');

  // Way down from the bridge to the terrace.
  s.stairs(paving, v(-488.8, floor, -540.6), v(-479.4, 12.1, -536.7), 3, 0.165);
  for (const t of [-1.45, 1.45]) s.rail([v(-488.8 - t * 0.38, floor, -540.6 + t * 0.92), v(-479.4 - t * 0.38, 12.1, -536.7 + t * 0.92)], look.metal, { rails: 2 });
  return s.finish();
};

/** Round café table with stools and an optional market umbrella. Level is above the datum. */
export function table(s: Site, x: number, z: number, level: number, metal: Parameters<Site['box']>[0], canvas?: Parameters<Site['box']>[0]) {
  const y = up(level);
  s.column(metal, x, z, y + 0.7, y + 0.75, 1.15); s.column(metal, x, z, y, y + 0.7, 0.09, true);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.5; s.column(metal, x + Math.cos(a) * 0.95, z + Math.sin(a) * 0.95, y + 0.4, y + 0.46, 0.4); s.column(metal, x + Math.cos(a) * 0.95, z + Math.sin(a) * 0.95, y, y + 0.4, 0.06); }
  if (!canvas) return;
  const r = 1.45, rim = Array.from({ length: 8 }, (_, i): Vec3 => [x + Math.cos(i * Math.PI / 4) * r, y + 2.3, z + Math.sin(i * Math.PI / 4) * r]);
  s.faces(canvas, rim.map((a, i) => [a, [x, y + 2.85, z] as Vec3, rim[(i + 1) % 8]]));
  s.column(metal, x, z, y + 0.7, y + 2.8, 0.05);
}

/** Provost's building: a bowed bar over the plaza, with a lower planted wing to the north. */
export const ercAdministration: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = ercLook(s);
  const ring: Ring = [[-437.8, -534.1], [-431.2, -534.9], [-424.9, -536], [-418.2, -537.4], [-411.8, -539.3], [-404, -542.4], [-396.9, -546.1], [-391, -549.7], [-385.7, -553.5], [-388, -557.2], [-394.1, -565.8], [-399, -562.5], [-404.2, -559.3], [-409.6, -556.6], [-414.6, -554.4], [-419.9, -552.7], [-425.2, -551.2], [-430.7, -550], [-437.9, -549.1]];
  const cells = { ...look.cells, w: { width: 1.5, gap: 1, cols: 2, rows: 2, sill: 0.55, head: 0.95 }, D: { ...look.cells.D, width: 2.4 } };
  block(s, { ...look, cells }, ring, [8.7, 12.1, 15.6], 19.2, (e, i) => {
    if (faces(e) === 'w') return i ? 'ww' : '';
    if (faces(e) === 'e') return e.length > 6 && i ? 'n' : '';
    return e.normal[1] < 0 ? 'ww' : i === 0 ? '' : i === 1 ? (Math.abs(e.a[0] + 411.8) < 0.3 ? 'GD' : 'GG') : 'ww';
  }, { depth: 0.4 });
  for (const [x, z, w, d] of [[-412, -549, 8, 3], [-400, -553, 3, 3], [-430, -543, 2, 2]] as const) s.box(look.metal, x, z, up(19.2), up(20.1), w, d, 0.4);
  entrance(s, look, ring, -415, -538.4);
  const e = edgeNear(ring, -421.5, -536.7);
  s.text('Eleanor Roosevelt College\nAdministration', on(e, e.length / 2, 0.08)[0], up(15.25), on(e, e.length / 2, 0.08)[1], e.yaw, 0.3, '#5d5f6b');
  return s.finish();
};

/** Low office wing below the Provost's terrace. */
export const ercAdministrationWing: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = ercLook(s);
  block(s, look, worldRing(context), [8.3], 12, (e) => e.length < 5 ? '' : e.normal[1] < 0 ? 'G' : faces(e) === 'w' ? 'W' : '', { depth: 0.4 });
  return s.finish();
};

/** Middle Earth Lounge: a glazed half drum under a deck that carries the college's cross axis to the green. */
export const middleEarth: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = ercLook(s), deck = 8.1, paving = s.pattern('paving', 0xcabfa9);
  const arc: PlanPoint[] = Array.from({ length: 13 }, (_, i) => { const a = -1 + 2 * i / 12; return [-503.4 - 8.3 * Math.cos(a * Math.PI / 2) ** 0.8, -457.6 + 12.9 * a]; });
  const slab = orientRing([...arc, [-503.4, -451.2], [-481.4, -451.2], [-481.4, -464.2], [-503.4, -464.2]]);
  s.prism(look.wall, slab, up(deck - 0.85), up(deck - 0.02)); s.prism(paving, offsetRing(slab, -0.12), up(deck - 0.1), up(deck));
  s.band(look.bands!.material, slab, up(deck - 0.62), up(deck - 0.42), 0, 0.03);
  s.deck(slab, up(deck - 0.8), up(deck));
  // Glazing well behind the round columns.
  const inner = offsetRing(slab, -2.3);
  block(s, { ...look, parapet: 0 }, inner, [4.7], deck - 0.6, (e) => e.normal[0] < -0.2 || e.length > 6 ? (e.length < 4 ? 'W' : 'GDG') : 'w', { depth: 0.3, bands: false, roof: false });
  entrance(s, look, inner, -509.4, -457.6);
  const line = offsetRing(slab, -0.75), columns = edgesOf(line).filter((e) => e.normal[0] < -0.15);
  for (const e of columns) s.column(s.m.plain(0xe6dfd0, 0.85), e.a[0], e.a[1], groundAsl(...e.a) - 0.4, up(deck - 0.8), 0.72, true);
  for (const z of [-464.2, -451.2]) for (const x of [-497, -491, -485]) s.box(look.wall, x, z + (z < -457 ? 0.35 : -0.35), up(3.6), up(deck - 0.8), 0.6, 0.6, 0, true);
  // Flights either side of the drum.
  for (const side of [-1, 1]) {
    const foot = v(-500.4, 4.62, -457.7 + side * 13), top = v(-500.4, deck, -457.7 + side * 6.4);
    s.stairs(paving, foot, top, 3.4, 0.165);
    for (const x of [-502.2, -498.6]) s.box(look.wall, x, -457.7 + side * 9.8, up(3.8), up(5.4), 0.3, 6.6, 0, true);
    for (const x of [-502.1, -498.7]) s.rail([[x, foot[1], foot[2]], [x, top[1], top[2]]], look.metal, { rails: 2 });
  }
  s.rail(arc.map(([x, z]) => v(x + 0.35, deck, z)), look.metal, { infill: 'pickets' });
  // Link over the bamboo court to the Scholars Drive walk.
  s.prism(paving, box4(-481.4, -463.6, -468, -451.8), up(7.1), up(7.66)); s.deck(box4(-481.4, -463.6, -468, -451.8), up(6.9), up(7.66));
  s.box(paving, -480.9, -457.7, up(7.2), up(7.88), 1, 11.8, 0, true, true);
  for (const z of [-463.5, -451.9]) s.rail([v(-481, 7.66, z), v(-468.2, 7.66, z)], look.metal, { infill: 'pickets' });
  for (const [x, z] of [[-508, -458], [-506.5, -463.4], [-506.5, -452], [-502.6, -461], [-502.6, -454.4]] as const) table(s, x, z, deck, look.metal, s.m.plain(0x3f78b5, 0.8));
  s.text('Middle Earth', -511.72, up(deck - 0.25), -457.6, -Math.PI / 2, 0.34, '#5d5f6b');
  return s.finish();
};

const GREAT_FRONT: Ring = [[-424.2, -302.6], [-421.5, -305.9], [-417, -310.3], [-410.9, -314.1], [-402.9, -317.4], [-395.4, -319.6], [-387.8, -321.4]];

export const greatHall: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = ercLook(s), floor = 16, glass = pane(s, 0x7f9ba1, 0xffc987);
  lensHall(s, {
    front: GREAT_FRONT, back: [[-423.2, -302.3], [-383.2, -302.3]], floor, overhang: 1.7, columns: 8, mullions: 24,
    roof: (t, a) => 25.2 + 0.35 * a - 1.75 * t * (1 - (2 * a - 1) ** 2),
    timber: look.timber, metal: s.pattern('seam', 0xc9cdcb, 0.5, 0.3), column: s.m.plain(0xe6dfd0, 0.85), glass, frame: look.metal, edge: look.metal,
  });
  // Plaster base with square piers and open passages under the hall.
  const outer = offsetRing(orientRing([...GREAT_FRONT, [-383.2, -302.3], [-423.2, -302.3]]), 1.5);
  const base = { ...look, parapet: 0.12, cells: { ...look.cells, p: { width: 1.9, gap: 1.6, sill: 0, head: 0.9, cols: 2, rows: 1, kind: 'door' as const }, l: { width: 2, gap: 1.6, sill: 0.1, head: 0.9, kind: 'louvre' as const } } };
  block(s, base, outer, [12.1], floor, (e) => e.normal[1] < -0.2 ? (e.length > 7 ? 'pl' : 'p') : '', { depth: 0.9 });
  entrance(s, look, outer, -395.4, -321.4);
  s.deck(outer, up(floor - 0.5), up(floor));
  // End walls and the blades that frame the front.
  const side = edgeNear([[-387.8, -321.4], [-383, -302.3], [-383.2, -302.2], [-387.9, -321.3]], -385.4, -312);
  s.panel(look.wall, side, 0, side.length, up(floor), up(25), [], 0.4);
  for (const t of [0.3, 0.62]) { s.onEdge(look.frame, side, side.length * t - 1.4, side.length * t + 1.4, up(17.2), up(23.4), 0, 0.03); for (let i = 0; i < 5; i++) s.onEdge(glass, side, side.length * t - 1.32, side.length * t + 1.32, up(17.28 + i * 1.23), up(18.43 + i * 1.23), 0.03, 0.02); }
  s.box(look.wall, -403.2, -302.2, up(floor), up(25.25), 40, 0.4);
  const west = orientRing([[-424.6, -301.4], [-422.6, -301.4], [-422.6, -304.4], [-425.6, -308.4], [-426.4, -307.8]]);
  s.prism(look.wall, west, up(11), up(27)); s.collideRing(west, up(11), up(20));
  s.prism(look.wall, orientRing([[-388.6, -323.4], [-386, -323.4], [-384.8, -318], [-387.2, -318]]), up(11.4), up(26.6));
  for (const ring of [west]) for (const [a, b] of [[25.9, 26.2], [25.3, 25.45], [20.6, 20.9]]) s.band(look.bands!.material, ring, up(a), up(b), 0, 0.03);
  // Service range along Pangea Drive.
  block(s, look, [[-414.4, -302.4], [-382.7, -302.4], [-381.6, -296.9], [-414.2, -296.5]], [12.6, 16.2], 19.9, (e, i) => i && e.length > 10 ? 'w.w' : '');
  block(s, look, [[-422.6, -302.2], [-414.4, -302.2], [-414.4, -296.6], [-417, -296.4]], [12.4], 15.9, () => '');
  for (const x of [-407, -404.8, -402.6]) s.column(look.metal, x, -299.4, up(19.9), up(21.6), 0.5);
  s.text('Great Hall', -422.02, up(17.7), -304.72, -2.28, 0.5, '#5d5f6b');
  s.text('Eleanor Roosevelt College', -398.6, up(14.8), -296.42, 0.004, 0.62, '#5d5f6b');
  return s.finish();
};

/** Laundry and study rooms behind an arcade, under a bougainvillea-hung terrace. */
export const laundryEast: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = ercLook(s), roof = 15.2, z0 = -476.9, z1 = -441.5;
  const slab = box4(-398.6, z0, -386.4, z1);
  s.prism(look.wall, slab, up(14.35), up(roof - 0.03)); s.prism(s.pattern('paving', 0xc4bbaa), offsetRing(slab, -0.1), up(15), up(roof));
  s.deck(slab, up(14.4), up(roof));
  block(s, { ...look, parapet: 0 }, box4(-396.6, z0 + 0.1, -386.5, z1 - 0.1), [12.1], 14.6, (e) => faces(e) === 'w' ? 'GDG' : '', { bands: false, roof: false });
  entrance(s, look, box4(-396.6, z0 + 0.1, -386.5, z1 - 0.1), -396.6, -457.8);
  s.onEdge(look.bands!.material, edgeNear(slab, -398.6, -459), 0, 35.4, up(14.75), up(14.98), 0, 0.03);
  for (let i = 0; i <= 12; i++) s.box(look.wall, -398.2, z0 + 0.4 + (z1 - z0 - 0.8) * i / 12, up(11.4), up(14.4), 0.75, 0.72, 0, true);
  s.box(look.wall, -398.4, (z0 + z1) / 2, up(roof - 0.1), up(roof + 0.95), 0.35, z1 - z0, 0, true);
  const leaf = s.m.plain(0x3e5a2b, 1), bloom = s.m.plain(0xb3263f, 0.95);
  for (const [material, count, seed] of [[leaf, 900, 3.1], [bloom, 1100, 5.3]] as const) {
    const sprays: Vec3[][] = [], k = (i: number, n: number) => { const r = Math.sin(i * n + seed) * 43758.5; return r - Math.floor(r); };
    for (let i = 0; i < count; i++) {
      const clump = Math.floor(k(i, 12.98) * 17), z = z0 + 1.4 + clump * 2 + (k(i, 3.17) + k(i, 8.3) - 1) * 1.5, y = up(16.3 - k(i, 9.1) ** 1.6 * (1 + (clump * 7) % 3 * 0.45)), x = -398.6 - 0.12 - k(i, 7.7) * 0.34, r = 0.1 + k(i, 5.7) * 0.13, a = k(i, 2.2) * 6;
      const p = (t: number): Vec3 => [x + Math.cos(a * 3 + t) * r * 0.6, y + Math.sin(a + t) * r, z + Math.cos(a + t) * r];
      sprays.push([p(0), p(2.1), p(4.2)], [p(0), p(4.2), p(2.1)]);
    }
    s.faces(material, sprays);
  }
  return s.finish();
};

export const laundrySouth: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = ercLook(s);
  block(s, look, worldRing(context), [4.45], 8, (e) => e.length < 5 ? '' : faces(e) === 'n' ? 'GG' : faces(e) === 'e' ? 'w' : 'n');
  entrance(s, look, worldRing(context), -512, -389.9, 'Laundry');
  return s.finish();
};
