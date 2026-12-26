import type { FacadeBuilder, FacadeEdge } from '../facadeKit';
import { groundAsl, Site, type Vec3 } from '../sio/kit';
import { block, box4, edgeNear, entrance, faces, on, pane, up, type Ring, type WallLook } from './kit';

const v = (x: number, y: number, z: number): Vec3 => [x, up(y), z];

function look(s: Site, wall: WallLook['wall'], glass = 0x6f8a92): WallLook {
  const { m } = s;
  return {
    wall, frame: m.plain(0x8b9194, 0.5, 0.35), glass: pane(s, glass, 0xfff0c4), dark: m.plain(0x26292b, 0.7), metal: m.plain(0xa7acad, 0.45, 0.4), roof: s.tone(0xc6c5bf), parapet: 0.6,
    cells: {
      R: { width: 6, gap: 0.12, sill: 1.05, head: 1.35, cols: 5, flex: true }, r: { width: 2.6, gap: 0.5, sill: 1.05, head: 1.35, cols: 2 },
      w: { width: 1.4, gap: 1.5, sill: 1, head: 1.1, cols: 1, rows: 2 }, q: { width: 2.2, gap: 1.6, sill: 0.8, head: 0.9, cols: 2, rows: 2 },
      G: { width: 4.6, gap: 0.4, sill: 0.05, head: 0.7, cols: 3, rows: 2 }, C: { width: 4.4, gap: 0.08, sill: 0.02, head: 0.02, cols: 3, rows: 3, flex: true },
      D: { width: 2.2, gap: 0.6, sill: 0.02, head: 1.2, cols: 2, rows: 2, kind: 'door' }, l: { width: 3.4, gap: 1.2, sill: 0.3, head: 0.8, kind: 'louvre' },
    },
  };
}

/** Deep concrete picture frame with floor lines, dark glass and upright fins. */
function framedEnd(s: Site, l: WallLook, e: FacadeEdge, y0: number, y1: number, floors: readonly number[]) {
  const t = 0.75, reach = 1.5, a = up(y0), b = up(y1), L = e.length;
  s.onEdge(l.wall, e, 0, L, a, a + t, 0, reach); s.onEdge(l.wall, e, 0, L, b - t, b, 0, reach);
  s.onEdge(l.wall, e, 0, t, a, b, 0, reach); s.onEdge(l.wall, e, L - t, L, a, b, 0, reach);
  s.onEdge(l.glass, e, t, L - t, a + t, b - t, 0, 0.08);
  for (const y of floors) s.onEdge(l.dark, e, t, L - t, up(y) - 0.3, up(y) + 0.3, 0.08, 0.08);
  const n = Math.round((L - 2 * t) / 0.62), fin = s.m.plain(0x565d61, 0.6, 0.2);
  for (let i = 0; i <= n; i++) { const u = t + (L - 2 * t) * i / n; s.onEdge(fin, e, u - 0.05, u + 0.05, a + t, b - t, 0.5, i % 4 ? 0.3 : 0.5); }
  for (const k of [0.33, 0.67]) s.onEdge(l.dark, e, t, L - t, a + t + (b - a - 2 * t) * k - 0.05, a + t + (b - a - 2 * t) * k + 0.05, 0.42, 0.1);
}

/** San Diego Supercomputer Center: the 1985 machine hall, the 1995 office bar and the 2008 east expansion (EHDD). */
export const supercomputerCenter: FacadeBuilder = (context) => {
  const s = Site.facade(context), concrete = look(s, s.pattern('boardForm', 0xbab4a6)), precast = look(s, s.pattern('panels', 0xc2b8a4)), stucco = look(s, s.tone(0xbcb6a6), 0x55686f);
  const { m } = s, roof = 28.7, floors = [8.3, 12.5, 16.6, 20.7, 24.7];

  // South wing: four strip-windowed storeys, the upper two storeys flying out over the road.
  const base = box4(-187, -362.4, -133.5, -345.8), tube = box4(-187, -362.5, -121.2, -345.7);
  block(s, concrete, base, floors.slice(0, 2), 16.6, (e, i) => faces(e) === 'e' ? 'q' : i ? 'RRR' : 'q.', { depth: 0.4, roof: false });
  block(s, concrete, tube, [16.6, 20.7, 24.7], roof, (e) => faces(e) === 's' || faces(e) === 'n' ? 'RRR' : '', { depth: 0.4, foot: 16.1, solid: false });
  framedEnd(s, concrete, edgeNear(tube, -121.2, -354), 16.1, 29.5, [20.7, 24.7]);
  for (const x of [-122.6, -129.4]) for (const z of [-361.2, -347]) s.column(s.tone(0xb0aa9d), x, z, groundAsl(x, z) - 0.5, up(16.2), 0.95, true);
  // North wing: ground floor of darker block, framed glass above.
  const wing: Ring = [[-178, -368.9], [-181.4, -383.8], [-145.7, -391.7], [-142.3, -376.8]];
  block(s, look(s, s.pattern('block', 0x8d8172)), wing, [8.3], 12.5, (e) => faces(e) === 'e' ? 'qDq' : e.length > 20 ? 'q.' : '', { depth: 0.4, roof: false });
  block(s, concrete, wing, floors.slice(1), roof, (e) => faces(e) === 's' || faces(e) === 'n' ? 'RRR' : faces(e) === 'w' ? 'w' : '', { depth: 0.4, foot: 12.2, solid: false });
  framedEnd(s, concrete, edgeNear(wing, -144, -384), 12.2, 29.6, floors.slice(2));
  // Glazed link and entrance steps between them.
  const link: Ring = [[-187, -367.4], [-178, -368.9], [-164.9, -370.6], [-163.1, -362.4], [-187, -362.4]];
  block(s, concrete, link, floors, roof, (e) => faces(e) === 'e' ? 'CC' : e.length > 5 ? 'r' : '', { depth: 0.25, skip: (e) => faces(e) === 's' });
  block(s, concrete, box4(-164.6, -370.2, -161.2, -362.4), [12.5, 16.6], 20.9, (e) => faces(e) === 'e' ? 'C' : '', { depth: 0.25, foot: 12.2 });
  const paving = s.pattern('paving', 0xbab2a3);
  s.stairs(paving, v(-150.4, 8.05, -369.4), v(-155.6, 9.9, -369.4), 7, 0.16); s.prism(paving, box4(-163, -373.4, -155.6, -362.6), up(8), up(9.9)); s.deck(box4(-163, -373.4, -155.6, -362.6), up(8), up(9.9));
  entrance(s, concrete, link, -164, -366.5, '', 9.9);
  const sign = edgeNear(base, -160, -362.4);
  s.text('San Diego Supercomputer Center', ...((p) => [p[0], up(15.6), p[1]] as const)(on(sign, sign.length * 0.12 + 5, 0.06)), sign.yaw, 0.6, '#33383a');

  // Roof plant and photovoltaics from the aerial.
  const plant = m.plain(0xc9ccca, 0.5, 0.35), solar = m.plain(0x243040, 0.3, 0.35);
  for (const [x, z, w, d, yaw, h] of [[-163.4, -355, 21, 5.4, 0, 31.6], [-153, -355, 5.4, 6, 0, 32.4], [-163, -379.8, 19, 5.8, 0.217, 31.4], [-155.6, -381.8, 5.4, 6.2, 0.217, 32.4]] as const) s.box(plant, x, z, up(roof), up(h), w, d, yaw);
  const array = (x0: number, x1: number, z0: number, z1: number, y: number) => { for (let z = z0; z < z1; z += 1.7) s.box(solar, (x0 + x1) / 2, z + 0.7, up(y + 0.15), up(y + 0.28), x1 - x0, 1.45); };
  array(-179.4, -171, -360.6, -350, roof); array(-137.4, -124.8, -359.6, -350, roof); array(-190, -177.4, -344.6, -337, 21.5);

  // Machine hall with its white roof, and the brown-topped tower beside it.
  block(s, precast, [[-249.6, -361.2], [-193, -361.2], [-187, -361.2], [-187, -345.6], [-177.1, -345.6], [-177.1, -333.8], [-249.3, -333.2]], [12.3, 16.6], 21.6, (e, i) => faces(e) === 's' && e.length > 40 ? (i ? 'w.w.' : 'l..q') : faces(e) === 'e' ? 'l' : '', { depth: 0.4 });
  block(s, precast, [[-217.3, -390], [-217.4, -401.5], [-193.6, -401.6], [-193.4, -361.2], [-206.2, -361.2], [-206.4, -390]], [12.6, 17.2, 21.4, 25.5, 29.6], 33.8, (e) => e.length > 8 ? 'w' : '', { depth: 0.45 });
  block(s, precast, [[-217.3, -390], [-206.4, -390], [-206.2, -361.2], [-212, -361.2], [-212, -370.3], [-217.2, -370.3]], [17], 21.3, (e) => faces(e) === 'w' ? 'G' : '', { depth: 0.4 });
  for (const [x, z, r] of [[-199.4, -381.6, 3.6], [-207, -397.6, 2.6], [-201.4, -368.4, 3.2]] as const) { s.column(m.plain(0x3c4246, 0.6, 0.2), x, z, up(33.8), up(34.8), 0.6); s.column(m.plain(0x55606a, 0.5, 0.3), x, z, up(34.8), up(35.15), r * 1.5); }

  // Office bar by Gwathmey Siegel: ribbon windows and an open end stair.
  const bar: Ring = [[-268.3, -392.4], [-266.3, -383.6], [-223.9, -392.3], [-226, -401.8]];
  block(s, stucco, bar, [21.3, 25.4, 29.5, 33.5], 37.6, (e, i) => e.length > 20 ? (i ? 'RRR' : 'w') : '', { depth: 0.4 });
  block(s, stucco, [[-245.8, -387.6], [-245.7, -383], [-238.9, -383.2], [-239, -389]], [21.3], 33.5, () => '', { depth: 0.4 });
  block(s, stucco, [[-225, -397.5], [-223.9, -392.4], [-217.4, -392.4], [-217.4, -397.3]], [21, 25.4, 29.5, 33.5], 37, (e) => faces(e) === 's' ? 'r' : '', { depth: 0.4 });
  const west = edgeNear(bar, -267.3, -388);
  for (const y of [22.6, 26.6, 30.6, 34.4]) { s.onEdge(stucco.dark, west, 3, 6, up(y), up(y + 2.1), 0, 0.05); s.onEdge(stucco.metal, west, 2.8, 6.2, up(y + 0.95), up(y + 1), 0.12, 0.05); }
  return s.finish();
};

/** Social Sciences Building (Gwathmey Siegel, 1995): a long bar on Ridge Walk with two stair-ended wings to the east. */
export const socialSciences: FacadeBuilder = (context) => {
  const s = Site.facade(context), grey = look(s, s.tone(0xaca797), 0x4d5d63), white = look(s, s.tone(0xd9d6cb), 0x4d5d63), floors = [20.3, 23.7, 27.1, 30.4, 33.8], roof = 37.1, { m } = s;
  const ribbon = (e: FacadeEdge, i: number) => e.length > 14 ? (i ? 'RRR' : 'w.') : e.length > 6 && i ? 'r' : '';
  grey.cells = { ...grey.cells, R: { width: 6, gap: 0.12, sill: 0.95, head: 0.95, cols: 5, flex: true } }; white.cells = grey.cells;
  const deck = s.tone(0x8c9384); grey.roof = deck; white.roof = deck;
  // Bar, open along its east side as access balconies over an arcade.
  block(s, white, [[-272, -367.6], [-261, -367.6], [-261, -337], [-258.8, -330.5], [-258.8, -290], [-270.2, -290], [-272, -330.6]], floors, roof, (e, i) => faces(e) === 'e' && e.length > 30 ? (i ? 'w.w' : 'G.G') : ribbon(e, i), { depth: 0.5 });
  block(s, grey, [[-268.6, -290], [-248.9, -290], [-248.9, -286.4], [-257.3, -286.4], [-257.3, -276.5], [-249, -276.5], [-249, -269.6], [-255.7, -269.4], [-255.7, -265.6], [-266.4, -265.6], [-268.3, -269.7]], floors, 40.9, (e, i) => faces(e) === 'w' ? (i ? 'RR' : 'w') : ribbon(e, i), { depth: 0.5 });
  for (const y of floors.slice(1)) {
    const ring = box4(-259, -329, -256.4, -303);
    s.prism(white.wall, ring, up(y - 0.3), up(y)); s.deck(ring, up(y - 0.3), up(y)); s.box(white.wall, -256.5, -316, up(y - 0.3), up(y + 1.05), 0.2, 26, 0, true);
  }
  for (const z of [-327, -320.6, -314.2, -307.8]) s.column(m.plain(0xa4a9aa, 0.4, 0.4), -256.9, z, up(19.4), up(roof), 0.7, true);
  // Wings with a recessed stair in each east end.
  const stairWing = (ring: Ring, mx: number, mz: number) => {
    block(s, white, ring, [17.7, ...floors.slice(1)], roof, ribbon, { depth: 0.5 });
    const e = edgeNear(ring, mx, mz), L = e.length;
    s.onEdge(grey.wall, e, 0, L, up(16), up(roof + 0.6), 0, 0.12);
    const u0 = L * 0.3, u1 = L * 0.8;
    s.onEdge(white.dark, e, u0, u1, up(26.8), up(36.4), 0.12, 0.04);
    for (let i = 0; i < 3; i++) {
      const y = 27.1 + i * 3.35, a = on(e, u0 + 0.2, 0.3), b = on(e, u1 - 0.2, 0.3), up2 = i % 2 ? [b, a] : [a, b];
      s.beam(white.wall, [up2[0][0], up(y), up2[0][1]], [up2[1][0], up(y + 2.6), up2[1][1]], 0.3, 0.35);
      for (const k of [0.6, 1.05]) s.beam(grey.metal, [up2[0][0], up(y + k), up2[0][1]], [up2[1][0], up(y + 2.6 + k), up2[1][1]], 0.05);
      s.onEdge(white.wall, e, u0, u1, up(y - 0.25), up(y), 0.12, 0.3);
    }
    s.onEdge(white.dark, e, u0 + 0.4, u0 + 1.5, up(20.9), up(23.1), 0.12, 0.05); s.onEdge(white.wall, e, u0, u0 + 2, up(20.6), up(20.85), 0.12, 1.1); s.onEdge(grey.metal, e, u0, u0 + 2, up(21.8), up(21.86), 1.1, 0.06);
    s.onEdge(grey.metal, e, u0, u0 + 1.2, up(17.5), up(19.7), 0.12, 0.05);
  };
  stairWing([[-249, -276.6], [-223.8, -276.6], [-223.9, -265.5], [-249, -265.5]], -223.8, -271);
  stairWing([[-249.2, -296.3], [-224, -301.4], [-226.1, -312.2], [-250.2, -307.2]], -225, -306.8);
  s.box(grey.wall, -225.6, -274.6, up(roof), up(40.9), 3.6, 4, 0);
  // Round stair and lift drums rising over the roof.
  for (const [x, z, x1] of [[-261.4, -334, -249.4], [-260, -303.6, -250.2]] as const) {
    s.column(grey.wall, x, z, up(19), up(40.9), 7, true);
    block(s, grey, box4(x, z - 3.4, x1, z + 3.4), floors, x1 < -250 ? 38.6 : 39.4, (e, i) => faces(e) === 'e' ? (i ? 'r' : 'D') : '', { depth: 0.4 });
  }
  s.box(grey.wall, -253.6, -355.8, up(19.6), up(24.6), 8, 11.6, 0, true);
  entrance(s, grey, [[-272, -367.6], [-261, -367.6], [-261, -330.6], [-272, -330.6]], -272, -345);
  const e = edgeNear(box4(-272.1, -367, -262, -330.6), -272.1, -350), [tx, tz] = on(e, 7, 0.08);
  s.text('Social Sciences Building', tx, up(23.1), tz, e.yaw, 0.55, '#3b3f40');
  return s.finish();
};
