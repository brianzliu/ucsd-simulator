import { edgesOf, orientRing, type FacadeBuilder, type PlanPoint } from '../facadeKit';
import { Site, type Vec3 } from '../sio/kit';
import { block, box4, edgeNear, entrance, faces, on, pane, up, type Ring, type WallLook } from './kit';

const v = (x: number, y: number, z: number): Vec3 => [x, up(y), z];

/** Rady School of Management (Ellerbe Becket, 2007 and 2012): brown panels and ribbon glass over a limestone base. */
function radyLook(s: Site) {
  const { m } = s, frame = m.plain(0xaeb4b4, 0.45, 0.4), glass = pane(s, 0x4f918f, 0xffd48e), dark = m.plain(0x2c2f31, 0.7), metal = m.plain(0xb4b8b8, 0.45, 0.45), roof = s.tone(0xc9c7bf);
  const cells: WallLook['cells'] = {
    R: { width: 5.6, gap: 0.22, sill: 1.05, head: 0.55, cols: 4, flex: true }, r: { width: 2.6, gap: 0.22, sill: 1.05, head: 0.55, cols: 2, flex: true },
    C: { width: 5.8, gap: 0.1, sill: 0.05, head: 0.05, cols: 4, rows: 2, flex: true }, w: { width: 1.5, gap: 2, sill: 0.95, head: 1.5 },
    G: { width: 4.6, gap: 0.4, sill: 0.05, head: 1.1, cols: 3, rows: 2 }, D: { width: 2.2, gap: 0.5, sill: 0.02, head: 1.5, cols: 2, rows: 2, kind: 'door' },
  };
  const stone = s.pattern('panels', 0xcbc0ab), brown = s.pattern('panels', 0x7f6c62, 0.55, 0.15);
  const base: WallLook = { wall: stone, frame, glass, dark, metal, roof, cells, parapet: 0.3 };
  return { stone, brown, base, upper: { ...base, wall: brown }, wood: s.pattern('boardsH', 0x7c4228), white: m.plain(0xdcdcd6, 0.6), paving: s.tone(0xc6bca8), column: m.plain(0xb9bab6, 0.4, 0.35) };
}
type Look = ReturnType<typeof radyLook>;
const FLOORS = [18.9, 23.2, 27.5, 31.9] as const;

/** Open stair hung on a facade: landings at both ends of a run of paired flights. */
function openStair(s: Site, look: Look, x0: number, x1: number, zNear: number, levels: readonly number[], south = 1) {
  for (let i = 0; i < levels.length; i++) {
    const y = up(levels[i]);
    s.box(look.white, x0 - 0.9, zNear + south * 1.5, y - 0.22, y, 1.9, 3, 0, true, true);
    s.rail([[x0 - 1.8, y, zNear + south * 2.95], [x0, y, zNear + south * 2.95]], look.base.metal, { rails: 4 });
    // The lowest landing is open at its end, where the flight from the court arrives.
    if (i) s.rail([[x0 - 1.8, y, zNear + south * 0.1], [x0 - 1.8, y, zNear + south * 2.95]], look.base.metal, { rails: 4 });
    if (i === levels.length - 1) continue;
    const mid = (levels[i] + levels[i + 1]) / 2;
    s.box(look.white, x1 + 0.8, zNear + south * 1.5, up(mid) - 0.22, up(mid), 1.6, 3, 0, true, true);
    s.rail([[x1 + 1.55, up(mid), zNear + south * 0.1], [x1 + 1.55, up(mid), zNear + south * 2.95]], look.base.metal, { rails: 4 });
    for (const [a, b, z] of [[v(x0, levels[i], zNear + south * 2.2), v(x1, mid, zNear + south * 2.2), 2.9], [v(x1, mid, zNear + south * 0.75), v(x0, levels[i + 1], zNear + south * 0.75), 1.5]] as [Vec3, Vec3, number][]) {
      s.stairs(look.white, a, b, 1.35, 0.17, 0.16);
      s.rail([[a[0], a[1], zNear + south * z], [b[0], b[1], zNear + south * z]], look.base.metal, { rails: 3 });
    }
  }
  for (const x of [x0 - 1.6, x1 + 1.3]) s.column(look.column, x, zNear + south * 2.7, up(levels[0] - 7), up(levels[levels.length - 1]), 0.3, true);
}

/** Decks linking two wings, open at the sides, railed on both edges. */
function decks(s: Site, look: Look, ring: Ring, sides: readonly [PlanPoint, PlanPoint][], levels: readonly number[], posts: Ring, ground: number) {
  const o = orientRing(ring);
  for (const y of levels) {
    s.prism(look.white, o, up(y - 0.35), up(y)); s.deck(o, up(y - 0.35), up(y));
    for (const [a, b] of sides) s.rail([[a[0], up(y), a[1]], [b[0], up(y), b[1]]], look.base.metal, { rails: 4 });
  }
  for (const [x, z] of posts) s.column(look.column, x, z, up(ground - 0.6), up(levels[levels.length - 1]), 0.45, true);
}

export const wellsFargoHall: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = radyLook(s), { stone, brown, base, upper } = look, roof = 36.2;
  // West block: limestone base, four brown and glass storeys.
  const west: Ring = [[-411, -653.1], [-376, -655.5], [-376, -633.9], [-411, -633.8]];
  block(s, base, west, [14.1], FLOORS[0], (e) => faces(e) === 's' ? 'GwDw' : faces(e) === 'n' ? 'w' : '', { depth: 0.5, roof: false });
  block(s, upper, west, FLOORS, roof, (e) => faces(e) === 'e' ? 'r' : faces(e) === 'w' ? '' : 'R', { depth: 0.4, foot: 18.6, solid: false });
  for (const [x, z, w, d, h] of [[-378.6, -634.6, 6.4, 3.2, 37.6], [-379.5, -654.8, 7, 2.6, 36.9], [-393, -654.6, 3.4, 1.4, 36.9]] as const) s.box(stone, x, z, up(12), up(h), w, d, 0, true);

  // Prow: a leaning glass sail on tall columns.
  const soffit = 14.5, levels = [soffit, 18.9, 23.2, 27.5, 31.9, 36.9];
  const lowA: PlanPoint = [-434.2, -650.9], lowB: PlanPoint = [-423, -640.4], topA: PlanPoint = [-438.6, -651.5], topB: PlanPoint = [-425.2, -637.8];
  const at = (t: number, y: number): PlanPoint => {
    const k = (y - soffit) / (levels[5] - soffit), a = [lowA[0] + (topA[0] - lowA[0]) * k, lowA[1] + (topA[1] - lowA[1]) * k], b = [lowB[0] + (topB[0] - lowB[0]) * k, lowB[1] + (topB[1] - lowB[1]) * k];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  const p3 = (t: number, y: number): Vec3 => { const [x, z] = at(t, y); return [x, up(y), z]; };
  for (let i = 0; i + 1 < levels.length; i++) {
    const [y0, y1] = [levels[i], levels[i + 1]], sill = y0 + 1.25;
    s.faces(base.glass, [[p3(0, y0), p3(1, y0), p3(1, y1), p3(0, y1)]]);
    for (const y of [y0, sill, y1 - 0.02]) s.beam(base.frame, p3(0, y), p3(1, y), 0.16, 0.09);
    for (let k = 0; k <= 11; k++) s.beam(base.frame, p3(k / 11, y0), p3(k / 11, y1), 0.07, 0.12);
    // Blade fin that runs past the point of the prow.
    const [ax, az] = at(-0.09, y0 + 0.05), [bx, bz] = at(1, y0 + 0.05), l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l;
    if (i) s.faces(look.white, [[[ax, up(y0), az], [bx, up(y0), bz], [bx + nx * 0.6, up(y0), bz + nz * 0.6], [ax + nx * 0.9, up(y0), az + nz * 0.9]], [[ax + nx * 0.9, up(y0), az + nz * 0.9], [bx + nx * 0.6, up(y0), bz + nz * 0.6], [bx + nx * 0.6, up(y0 - 0.14), bz + nz * 0.6], [ax + nx * 0.9, up(y0 - 0.14), az + nz * 0.9]]]);
  }
  const north = { a: [-411, -653] as PlanPoint };
  for (let i = 0; i + 1 < levels.length; i++) {
    const [y0, y1] = [levels[i], levels[i + 1]], a0 = p3(0, y0), a1 = p3(0, y1), far = (y: number): Vec3 => [north.a[0], up(y), north.a[1]];
    s.faces(brown, [[a0, far(y0), far(y1), a1]]);
    const strip = (t: number, y: number): Vec3 => { const k = (y - y0) / (y1 - y0), x = a0[0] + (a1[0] - a0[0]) * k, z = a0[2] + (a1[2] - a0[2]) * k; return [x + (north.a[0] - x) * t, up(y), z + (north.a[1] - z) * t - 0.05]; };
    s.faces(base.glass, [[strip(0.03, y0 + 1.1), strip(0.97, y0 + 1.1), strip(0.97, y1 - 0.6), strip(0.03, y1 - 0.6)]]);
    for (let k = 0; k <= 14; k++) s.beam(base.frame, strip(0.03 + 0.94 * k / 14, y0 + 1.1), strip(0.03 + 0.94 * k / 14, y1 - 0.6), 0.06, 0.06);
  }
  const cap: Ring = [topA, topB, [-411, -636.4], [-411, -653]];
  s.prism(base.roof, orientRing(cap), up(36), up(roof)); s.band(look.white, cap, up(36.55), up(36.95), -0.12, 0.2);
  const under: Ring = [lowA, lowB, [-411, -637], [-411, -652.8]];
  s.prism(look.wood, orientRing(under), up(soffit - 0.18), up(soffit));
  for (const [x, z] of [[-431.4, -649.8], [-426.6, -645], [-421.4, -640.6], [-415.4, -637.4], [-420, -651.4]] as const) s.column(look.column, x, z, up(6.5), up(soffit), 0.95, true);
  block(s, { ...base, wall: s.pattern('block', 0xc9bfac), parapet: 0 }, [[-422, -650], [-411, -651], [-411, -638.4], [-416.4, -640]], [10.2], soffit, (e) => faces(e) === 'n' ? '' : 'w', { roof: false });
  // Brown bay with the school's name, below the top band of glass.
  const bay: Ring = [[-423.6, -640], [-420.4, -636.4], [-417.4, -635.5], [-411.6, -635.5], [-411, -640], [-421.4, -643]];
  block(s, upper, bay, [soffit, ...FLOORS.slice(0, 3)], 32.3, (e) => e.length > 4 ? 'R' : 'r', { depth: 0.35, foot: soffit - 0.3, skip: (e) => faces(e) === 'e' || faces(e) === 'n' });
  block(s, { ...base, parapet: 0 }, [[-425, -638.2], [-411, -637], [-411, -641], [-424, -641]], [32.6], 36.2, (e) => faces(e) === 's' ? 'C' : '', { foot: 32.3, depth: 0.2, roof: false, solid: false, skip: (e) => faces(e) !== 's' });
  s.text('Rady School\nof Management', -414.5, up(31.45), -635.42, 0, 0.62, '#f1ede2');
  openStair(s, look, -408.6, -402.4, -633.7, [14.1, ...FLOORS.slice(0, 3), 31.9]);
  s.stairs(look.paving, v(-416.4, 10.7, -632.2), v(-410.4, 14.1, -632.2), 2.7, 0.165);

  // East block, set back above the fourth floor on the car park side.
  const eastLow: Ring = [[-371.6, -655.5], [-335.4, -655.7], [-335.4, -637], [-366.9, -636.9], [-370, -645.4]];
  block(s, base, eastLow, [14.1], FLOORS[0], (e) => faces(e) === 'n' ? 'w' : '', { depth: 0.5, roof: false });
  block(s, upper, eastLow, FLOORS.slice(0, 3), 31.9, (e) => e.length > 12 ? 'R' : 'r', { depth: 0.4, foot: 18.6, solid: false });
  block(s, upper, [[-370.6, -650.6], [-335.4, -650.6], [-335.4, -637], [-366.9, -636.9], [-370, -645.4]], [31.9], roof, (e) => e.length > 12 ? 'R' : 'r', { depth: 0.4, foot: 31.6, solid: false });
  s.prism(look.white, box4(-368, -638, -334, -635.4), up(36.5), up(36.8));
  const front = edgeNear(eastLow, -350, -637);
  s.onEdge(look.wood, front, front.length * 0.42, front.length * 0.96, up(14), up(17), 0, 0.12);
  s.onEdge(base.glass, front, front.length * 0.42, front.length * 0.96, up(17.05), up(18.5), 0, 0.08);
  for (const t of [0.52, 0.72, 0.88]) { const u = front.length * t; s.onEdge(base.frame, front, u - 1.05, u + 1.05, up(14), up(16.5), 0.1, 0.06); for (const k of [-0.48, 0.48]) s.onEdge(base.glass, front, u + k - 0.42, u + k + 0.42, up(14.15), up(16.4), 0.13, 0.05); }
  entrance(s, base, eastLow, -346, -637);
  const [tx, tz] = on(front, front.length * 0.24, 0.05);
  s.text('Wells Fargo Hall', tx, up(17.2), tz, front.yaw, 0.62, '#4a4038');
  s.box(look.white, -347.5, -635.6, up(19.8), up(20.05), 25, 2.8);
  for (const x of [-358, -350, -342]) s.column(look.column, x, -634.6, up(13.4), up(19.8), 0.35, true);

  // Glazed link to Otterson Hall.
  block(s, { ...base, parapet: 0.6 }, box4(-335.5, -655, -327, -643), [14.1, ...FLOORS.slice(0, 3), 31.9], 35, (e) => faces(e) === 'n' || faces(e) === 's' ? 'C' : '', { depth: 0.25 });
  for (const [x, z, w, d, h] of [[-404, -644, 12, 6, 39], [-388, -645, 10, 5.4, 38.4]] as const) s.box(base.metal, x, z, up(roof), up(h), w, d);
  const solar = s.m.plain(0x26313d, 0.35, 0.3);
  for (let i = 0; i < 4; i++) for (const [x, w] of [[-352, 25], [-390, 21]] as const) if (x === -352 || i < 2) s.box(solar, x, (x === -352 ? -647.6 : -638) + i * 1.9, up(36.45), up(36.6), w, 1.5);
  // Way through between the blocks, with decks across to Otterson.
  decks(s, look, [[-370, -636.4], [-363.2, -636.6], [-358.6, -631.4], [-356.3, -622.8], [-362.3, -623]], [[[-370, -636.4], [-362.3, -623]], [[-363, -636.4], [-356.4, -623.2]]], FLOORS.slice(0, 3), [[-366.6, -631], [-359.2, -629]], 14.1);
  return s.finish();
};

export const ottersonHall: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = radyLook(s), { stone, base, upper } = look, roof = 31.9, floors = [14.1, ...FLOORS.slice(0, 3)];
  const north: Ring = [[-331.1, -643], [-331.2, -655], [-326.7, -655], [-326.7, -657.6], [-315.6, -657.6], [-315.6, -647.4], [-298.2, -647.3], [-298.2, -617.9], [-308.5, -617.9], [-308.6, -624.6], [-316.5, -624.6], [-316.4, -617.7], [-324.6, -617.8], [-324.3, -643]];
  block(s, base, north, [14.1], FLOORS[0], (e) => e.length < 4 ? '' : faces(e) === 'w' ? 'GDw' : 'w', { depth: 0.5, roof: false });
  block(s, upper, north, FLOORS.slice(0, 3), roof, (e) => e.length > 6 ? 'R' : e.length > 3.4 ? 'r' : '', { depth: 0.4, foot: 18.6, solid: false });
  s.box(stone, -323.6, -620.2, up(13), up(33.4), 3, 5.2, 0, true); s.box(stone, -300, -646, up(13), up(33.2), 4.4, 3.4, 0, true);
  s.box(stone, -306.8, -657.4, up(17), up(23.4), 17, 0.4, 0, true); s.box(stone, -298.4, -652.4, up(17), up(23.4), 0.4, 10, 0, true);
  s.box(base.metal, -309.8, -638.6, up(roof), up(35.2), 3.4, 10); s.box(base.metal, -318, -644, up(roof), up(33.7), 12, 4.4);

  // Diagonal wing pointing at the canyon path.
  const wing: Ring = [[-373.5, -619.8], [-362.2, -622.8], [-356.3, -622.8], [-351.9, -620.8], [-338.3, -613.4], [-322, -604.4], [-306.9, -595.9], [-302.8, -596.9], [-299.9, -588.3], [-301.3, -588], [-296.6, -572.6], [-332.9, -588.9], [-359.1, -602.8], [-373.5, -610.7]];
  block(s, base, wing, [floors[0]], FLOORS[0], (e) => e.length > 6 ? 'Gww' : '', { depth: 0.5, roof: false });
  block(s, upper, wing, FLOORS.slice(0, 3), roof, (e) => e.length > 6 ? 'R' : e.length > 3.4 ? 'r' : '', { depth: 0.4, foot: 18.6, solid: false });
  // Limestone towers break up the long side.
  for (const e of edgesOf(orientRing(wing))) if (e.length > 25) for (const t of [0.3, 0.78]) { const [x, z] = on(e, e.length * t, 0.1); s.box(stone, x, z, up(13), up(33.3), 3.6, 1.8, e.yaw, true); }
  // Balconies fill the sharp west corner; one thin roof covers them.
  const tip: Ring = [[-384.6, -616.9], [-373.3, -619.9], [-373.3, -610.6]];
  for (const y of FLOORS.slice(0, 3)) {
    s.prism(look.white, orientRing(tip), up(y - 0.35), up(y)); s.deck(orientRing(tip), up(y - 0.35), up(y));
    s.rail([v(-373.4, y, -619.6), v(-384, y, -616.9), v(-373.4, y, -610.9)], base.metal, { rails: 4 });
  }
  s.column(look.column, -380.6, -616.6, up(12.6), up(32.6), 0.6, true); s.column(look.column, -375, -613, up(12.6), up(18.6), 0.5, true);
  s.prism(look.white, orientRing([[-387.6, -617.1], [-361.4, -624.2], [-355.8, -624.2], [-350.4, -613], [-359, -602], [-374.4, -609.8]]), up(32.7), up(33));
  for (const [x, z, w, d, yaw, h] of [[-340.6, -607.6, 13, 6.4, -0.51, 35.4], [-352, -607, 12, 1.6, -0.51, 34.4], [-331, -598.6, 9, 2.6, -0.51, 34.4]] as const) s.box(base.metal, x, z, up(roof), up(h), w, d, yaw);
  const solar = s.m.plain(0x26313d, 0.35, 0.3);
  for (let i = 0; i < 6; i++) s.box(solar, -312.4 + i * 1.5, -590.6 + i * 1.9 - 3, up(32.15), up(32.3), 9.5, 1.3, 1.06);
  // Decks between the two halves of Otterson Hall.
  decks(s, look, box4(-322.2, -618, -316.2, -603), [[[-322.1, -618], [-322.1, -604.6]], [[-316.3, -618], [-316.3, -601.6]]], [23.2, 27.5], [[-321.6, -611], [-316.8, -611]], 17.4);
  entrance(s, base, north, -324.4, -629.5);
  s.text('Otterson Hall', -324.52, up(17.9), -633.5, -Math.PI / 2, 0.55, '#4a4038');
  return s.finish();
};
