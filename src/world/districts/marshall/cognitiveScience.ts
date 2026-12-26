import { offsetRing, Site } from '../sio/kit';
import type { FacadeContext, FacadeResult, PlanPoint } from '../facadeKit';
import type { AuthoredTree } from '../../foliage';
import { COGNITIVE_SCIENCE as ORIGIN, FACING, gridPoint, type Side } from './grid';
import { asl, laceStucco, Plan, type Hole, type Span } from './plan';

/*
 * Two buildings under one name. The west wing is laboratories inside open galleries, reached from detached
 * stair and lift towers. The east block is two floors of offices round a square court. Classrooms sit below it
 * where the ground falls 5 m to the east, and their roof is the gravel terrace in front of the offices.
 */
const FIRST = 14.5, SECOND = 18.5, ROOF = 22.5, PARAPET = 22.85, LOW = 10.4;
const COURT: [Span, Span] = [[-1, 15.8], [1.9, 17.6]];

/** The court is full of tall trees in the aerial. Their species is not known. */
export const COGNITIVE_SCIENCE_TREES: AuthoredTree[] = ([[3.4, 6.6, 9.6], [9.8, 5.4, 9], [11.6, 11.2, 10], [6.2, 12.6, 8.4]] as const)
  .map(([u, v, heightM]) => { const [x, z] = gridPoint(ORIGIN, u, v); return { x, z, species: 'california_sycamore', heightM }; });

export function cognitiveScience(context: FacadeContext): FacadeResult {
  const p = new Plan(Site.facade(context), ORIGIN), { site } = p, { m } = site;
  const mat = {
    stucco: laceStucco(m, 0xd8c8ab), joint: m.plain(0xa3967a, 0.95), coping: m.plain(0xddd9cc, 0.5, 0.2),
    gravel: site.tone(0xa39b8b, 0.97), brownRoof: site.tone(0x93826c, 0.97),
    seam: m.plain(0xb7b6aa, 0.5, 0.35), rust: site.tone(0xb08a63, 0.8), duct: m.plain(0xb9bfc2, 0.45, 0.5),
    frame: m.plain(0x2b2a27, 0.5, 0.4), dark: m.plain(0x1d1f20, 0.8), door: m.plain(0x6a6458, 0.6, 0.15),
    pipe: m.plain(0x9a9f9f, 0.6, 0.1), concrete: site.tone(0xb9b3a5), block: m.glass(0xa9b8a4, 0xa88a58), mortar: m.plain(0xe3e2d6, 0.7),
    soffit: m.plain(0xb6ad97, 0.95), lamp: m.plain(0x3a3835, 0.6, 0.3),
  };
  const holes: Hole[] = [];
  const ribbons = (side: Side, at: number, along: Span, awnings: boolean, floors: readonly number[] = [FIRST, SECOND]) => {
    for (const floor of floors) {
      holes.push({ side, at, along, y: [floor + 0.85, floor + 2.15], cols: Math.round((along[1] - along[0]) / 1.2), frame: mat.frame });
      if (awnings) p.awning(mat.seam, side, at, [along[0] - 0.4, along[1] + 0.4], floor + 2.55);
    }
  };

  // --- Offices round the court ------------------------------------------------------------------------------
  ribbons('sw', -10.7, [-4.6, 20.6], true);
  ribbons('se', 26.9, [-2.4, 24.2], true);
  ribbons('ne', 24.8, [-7.4, 26.2], false);
  ribbons('nw', -8.1, [17, 24.1], false, [SECOND]);
  ribbons('ne', COURT[0][0], [3, 16.6], true);
  ribbons('sw', COURT[0][1], [3, 16.6], true);
  ribbons('nw', COURT[1][1], [0.2, 14.6], false);
  // Conference rooms look into the court through one large window a floor.
  for (const floor of [FIRST, SECOND]) holes.push({ side: 'se', at: COURT[1][0], along: [7.4, 14.2], y: [floor + 0.5, floor + 2.6], cols: 6, rows: 2, frame: mat.frame });
  holes.push({ side: 'nw', at: COURT[1][1], along: [12.9, 14.7], y: [FIRST, FIRST + 2.2], cols: 2, frame: mat.frame, door: true });
  const bars: [Span, Span][] = [
    [[-10.7, 24.8], [-5.6, COURT[1][0]]], [[16.2, 24.8], [-8.1, -5.6]], [[-10.7, COURT[0][0]], [COURT[1][0], 21.5]],
    [[-3.3, 24.8], [COURT[1][1], 26.9]], [[COURT[0][1], 24.8], [COURT[1][0], COURT[1][1]]],
  ];
  for (const [u, v] of bars) p.walls(p.rect(u, v), [u[1] > 20 ? 11.6 : 13.4, ROOF - 0.2], mat.stucco, holes);
  const offices = p.ring([[-10.7, -5.6], [16.2, -5.6], [16.2, -8.1], [24.8, -8.1], [24.8, 26.9], [-3.3, 26.9], [-3.3, 21.5], [-10.7, 21.5]]);
  const court = p.rect(...COURT);
  p.prism(mat.gravel, offsetRing(offices, -0.15), [ROOF - 0.2, ROOF], [offsetRing(court, 0.15)]);
  p.band(mat.stucco, offices, [ROOF - 0.2, PARAPET], -0.3, 0.3);
  p.band(mat.coping, offices, [PARAPET, PARAPET + 0.06], -0.33, 0.37);
  const [cu, cv] = COURT;
  for (const [u, v] of [[[cu[0] - 0.3, cu[1] + 0.3], [cv[0] - 0.3, cv[0]]], [[cu[0] - 0.3, cu[1] + 0.3], [cv[1], cv[1] + 0.3]], [[cu[0] - 0.3, cu[0]], cv], [[cu[1], cu[1] + 0.3], cv]] as [Span, Span][]) {
    p.box(mat.stucco, u, v, [ROOF - 0.2, PARAPET]);
    p.box(mat.coping, u, v, [PARAPET, PARAPET + 0.06]);
  }
  p.joints(mat.joint, offices, [SECOND - 1.15, SECOND - 0.05, SECOND + 3.1]);

  // --- Entrance: pier, glass-block recess and the sign wall, which turns to face due south ---------------------
  const signTop = 24.2, entryTop = 23.75;
  const signWall = p.ring([[-10.5, 24.9], [-5.4, 30.1], [-3.3, 28.05], [-3.3, 21.5], [-8.4, 21.5], [-8.4, 24.9]]);
  p.walls(signWall, [12.4, signTop - 0.3], mat.stucco, [
    { side: 'sw', at: -8.4, along: [23.45, 24.8], y: [FIRST, FIRST + 2.5], cols: 1, frame: mat.frame, door: true },
  ]);
  p.roof(signWall, signTop - 0.4, signTop, mat.gravel, mat.stucco, mat.coping);
  p.joints(mat.joint, signWall, [15.3, 17, 19.4, 21.1, 22.75]);
  const pier = p.rect([-11.95, -8.4], [21.5, 22.65]);
  p.walls(pier, [13.4, entryTop], mat.stucco, [], { core: false });
  p.prism(mat.coping, pier, [entryTop, entryTop + 0.06]);
  p.joints(mat.joint, pier, [15.3, 17, 19.4, 21.1, 22.75]);
  p.louvre(mat.lamp, mat.dark, 'se', 22.65, [-11.7, -10.95], [17.35, 18.15]);
  p.louvre(mat.lamp, mat.dark, 'se', 22.65, [-11.7, -10.95], [18.55, 19.7]);
  // Beam over the door, with the lit stair landing set back above it.
  p.box(mat.stucco, [-10.45, -8.4], [22.65, 24.95], [17.4, 18.7], true);
  p.box(mat.coping, [-10.5, -9.4], [22.65, 24.95], [18.7, 18.75]);
  p.box(mat.soffit, [-10.4, -8.4], [22.65, 24.95], [17.36, 17.4]);
  p.box(mat.stucco, [-9.5, -8.4], [22.65, 25], [21.25, entryTop], true);
  p.box(mat.coping, [-9.55, -8.4], [22.65, 25], [entryTop, entryTop + 0.06]);
  p.box(mat.stucco, [-9.44, -8.4], [22.65, 25], [18.7, 21.25]);
  p.glassBlock(mat.block, mat.mortar, 'sw', -9.5, [22.7, 24.9], [18.78, 21.22]);
  p.glassBlock(mat.block, mat.mortar, 'sw', -8.46, [22.7, 23.4], [FIRST + 0.05, 17.36]);
  p.onWall(mat.frame, 'sw', -8.4, [23.43, 23.5], [FIRST, 17.36], [0, 0.1]);
  p.onWall(mat.block, 'sw', -8.4, [23.5, 24.85], [FIRST + 2.5, 17.36], [0, 0.03]);
  p.onWall(mat.pipe, 'sw', -8.1, [23.75, 24.5], [FIRST + 0.98, FIRST + 1.06], [0.02, 0.09]);
  p.onWall(mat.lamp, 'sw', -11.95, [21.9, 22.2], [16.6, 16.85], [0, 0.22]);
  p.box(mat.concrete, [-11.2, -8.4], [22.65, 25.2], [FIRST - 0.5, FIRST + 0.02], true, true);
  {
    // The sign wall runs from [-10.5, 24.9] to [-5.4, 30.1]. The letters sit near its left edge, below the third joint.
    const [ax, az] = p.at(-10.5, 24.9), [bx, bz] = p.at(-5.4, 30.1), length = Math.hypot(bx - ax, bz - az);
    const dx = (bx - ax) / length, dz = (bz - az) / length, yaw = Math.atan2(-dz, dx);
    const on = (along: number, out: number): PlanPoint => [ax + dx * along - dz * out, az + dz * along + dx * out];
    const font = '600 100px Helvetica, Arial, sans-serif';
    const [x1, z1] = on(1.62, 0.03), [x2, z2] = on(1.47, 0.03);
    site.text('Cognitive', x1, asl(20.42), z1, yaw, 0.56, '#8b8778', font);
    site.text('Science', x2, asl(19.88), z2, yaw, 0.56, '#8b8778', font);
    const [lx, lz] = on(3.95, 0.12);
    site.box(mat.lamp, lx, lz, asl(16.95), asl(17.2), 0.3, 0.24, yaw);
    site.box(m.plain(0xb3372f, 0.5), lx, lz, asl(16.62), asl(16.84), 0.2, 0.12, yaw);
  }

  // --- Plant on the office roof ---------------------------------------------------------------------------------
  const ducts: [Span, Span][] = [[[-6, 21], [24.4, 26.2]], [[8, 9.4], [18.2, 24.4]], [[8, 20], [18, 19.2]], [[16.4, 17.7], [-1.6, 18]],
    [[13.2, 21.6], [-1.8, 0.6]], [[23, 24.5], [5.4, 19.2]]];
  for (const [u, v] of ducts) p.box(mat.seam, u, v, [ROOF, 24.15]);
  const [ea, eb] = [p.point(23.7, 23.35, 18.8), p.point(20.2, 23.35, 25)];
  site.beam(mat.seam, ea, eb, 1.5, 1.6);
  p.box(mat.rust, [19.8, 22.4], [2.8, 8.4], [ROOF, 24.1]);
  p.box(mat.rust, [11.2, 17.6], [20.9, 23.9], [ROOF, 24.05]);
  p.box(mat.seam, [20, 22], [8.6, 11.2], [ROOF, 23.7]);
  for (const [u, v] of [[-5.6, 13], [2.4, 22], [22.6, 1.4], [-7, 4.6], [12, -3.4]]) p.box(mat.duct, [u - 0.3, u + 0.3], [v - 0.3, v + 0.3], [ROOF, ROOF + 0.55]);

  // --- Laboratory wing ------------------------------------------------------------------------------------------
  const wingU: Span = [-38.4, 16.2], wingV: Span = [-29.7, -5.7], roomU: Span = [-36.7, 14.6], roomV: Span = [-27.55, -7.8];
  const lab: Hole[] = [];
  const bays = 8, bay = (roomU[1] - roomU[0]) / bays;
  for (const floor of [FIRST, SECOND]) for (const side of ['nw', 'se'] as const) for (let i = 0; i < bays; i++) {
    const at = side === 'nw' ? roomV[0] : roomV[1], u = roomU[0] + bay * i;
    // The bank covers the west end of the first floor, and the link covers the east end of the south-east wall.
    if (floor === FIRST && (i === 0 || (i === 1 && side === 'nw'))) continue;
    if (side === 'se' && u > -12) continue;
    lab.push({ side, at, along: [u + 0.5, u + 1.5], y: [floor + 0.05, floor + 2.2], fill: mat.door, door: true });
    lab.push({ side, at, along: [u + 1.9, u + bay - 0.4], y: [floor + 1, floor + 2.6], cols: 3, frame: mat.frame });
  }
  for (const floor of [FIRST, SECOND]) lab.push({ side: 'ne', at: roomU[1], along: [-20.2, -17.6], y: [floor + 0.05, floor + 2.6], cols: 2, rows: 1, frame: mat.frame, door: true });
  lab.push({ side: 'sw', at: roomU[0], along: [-20.2, -17.6], y: [SECOND + 0.05, SECOND + 2.6], cols: 2, frame: mat.frame, door: true });
  p.walls(p.rect(roomU, roomV), [11.4, 21.6], mat.stucco, lab);
  const wing = p.rect(wingU, wingV);
  p.prism(mat.brownRoof, offsetRing(wing, -0.12), [21.4, ROOF]);
  p.band(mat.stucco, wing, [21.35, PARAPET], -0.25, 0.25);
  p.band(mat.coping, wing, [PARAPET, PARAPET + 0.06], -0.28, 0.32);
  p.prism(mat.soffit, p.rect([wingU[0] + 0.2, wingU[1] - 0.2], [wingV[0] + 0.2, wingV[1] - 0.2]), [21.33, 21.4]);
  p.block(wingU, wingV, [21.4, ROOF], true);
  // Galleries: a deck round the rooms with a solid stucco guard, open to the bank at the west end.
  const decks: [Span, Span][] = [[wingU, [wingV[0], roomV[0]]], [wingU, [roomV[1], wingV[1]]], [[wingU[0], roomU[0]], roomV], [[roomU[1], wingU[1]], roomV]];
  for (const [u, v] of decks) p.box(mat.soffit, [Math.max(u[0], wingU[0] + 0.03), Math.min(u[1], wingU[1] - 0.03)], [Math.max(v[0], wingV[0] + 0.03), Math.min(v[1], wingV[1] - 0.03)], [SECOND - 0.35, SECOND], true, true);
  const guard: Span = [SECOND - 0.62, SECOND + 1.08];
  p.box(mat.stucco, wingU, [wingV[0], wingV[0] + 0.2], guard, true);
  p.box(mat.stucco, [wingU[0], -10.7], [wingV[1] - 0.2, wingV[1]], guard, true);
  p.box(mat.stucco, [wingU[1] - 0.2, wingU[1]], wingV, guard, true);
  p.box(mat.stucco, [wingU[0], wingU[0] + 0.2], [wingV[0], -20.4], guard, true);
  p.box(mat.stucco, [wingU[0], wingU[0] + 0.2], [-17.4, wingV[1]], guard, true);
  // The west end stands in the bank up to the second floor.
  p.box(mat.stucco, [wingU[0], wingU[0] + 0.2], wingV, [13.4, SECOND - 0.6], true);
  p.box(mat.concrete, [wingU[0] - 2.4, wingU[0]], [-20.4, -17.4], [SECOND - 1.2, SECOND], true, true);
  for (const [i, top] of [SECOND - 0.19, SECOND - 0.38, SECOND - 0.57].entries()) {
    p.box(mat.concrete, [wingU[0] - 2.4 - 0.36 * (i + 1), wingU[0] - 2.4 - 0.36 * i], [-20.4, -17.4], [SECOND - 1.6, top], true, true);
  }
  p.box(mat.concrete, [-28, 5.7], [wingV[0], roomV[0]], [FIRST - 0.6, FIRST + 0.06], true, true);
  p.box(mat.concrete, [-28, -10.7], [roomV[1], wingV[1]], [FIRST - 0.6, FIRST + 0.06], true, true);
  p.box(mat.concrete, [roomU[1] - 9, wingU[1]], wingV, [11.2, FIRST + 0.06], true, true);
  for (let i = 0; i <= bays; i++) for (const v of [roomV[0] - 0.12, roomV[1] + 0.12]) {
    const at = p.at(roomU[0] + bay * i, v);
    p.column(mat.stucco, at, [12, 21.4], 0.42);
  }
  for (let i = 0; i < 10; i++) for (const v of [roomV[0], roomV[1]]) for (const floor of [FIRST, SECOND]) {
    const c = roomU[0] + 3 + i * 5.1;
    p.onWall(mat.lamp, v < -20 ? 'nw' : 'se', v, [c - 0.12, c + 0.12], [floor + 2.72, floor + 2.9], [0, 0.16]);
  }
  // Screened trench of laboratory exhausts along the ridge of the roof.
  const screenU: Span = [-34.2, 11.7], screenV: Span = [-21.1, -14.4];
  for (const v of [screenV[0], screenV[1] - 0.18]) p.box(mat.stucco, screenU, [v, v + 0.18], [ROOF, 24.2], true);
  for (const u of [screenU[0], screenU[1] - 0.18]) p.box(mat.stucco, [u, u + 0.18], screenV, [ROOF, 24.2], true);
  const pipe = (a: readonly [number, number], b: readonly [number, number], y: number, size: number) =>
    site.beam(mat.duct, p.point(a[0], y, a[1]), p.point(b[0], y, b[1]), size, size, 'cylinder');
  pipe([-33, -18.4], [-13, -18.4], 23.5, 0.5); pipe([-8, -18.7], [9.8, -18.7], 23.6, 0.55);
  pipe([-13, -18.4], [-10.6, -20.2], 23.5, 0.5); pipe([-10.6, -20.2], [9.6, -20.2], 23.3, 0.32);
  for (const u of [-32.8, -29.4, -23.6, -18.2, -15.1, -7.2, -1.1, 2.3, 5.1, 6.7]) {
    pipe([u, -20], [u, -15.6], 23.2, 0.34);
    const at = p.at(u, -15.9);
    p.column(mat.duct, at, [ROOF, 24.6], 0.42);
  }
  p.box(mat.rust, [-5.6, -2.2], [-17, -15.2], [ROOF, 23.8]);
  for (const [u, v, w] of [[-31.6, -16.8, 1.6], [-23.4, -17, 1.8], [-19.8, -16.2, 1.2], [2.2, -17.4, 1.1], [9.6, -17.3, 1.4], [-10, -17.8, 1.4]]) {
    p.box(mat.duct, [u - w / 2, u + w / 2], [v - 0.6, v + 0.6], [ROOF, 23.6]);
  }

  // Stair and lift towers beside the north corner, down to the service level.
  for (const [u, v] of [[[5.7, 11.2], [-31.7, -28.6]], [[13.6, 17], [-31.8, -28.9]]] as [Span, Span][]) {
    const tower = p.rect(u, v);
    p.walls(tower, [10.6, 24.6], mat.stucco, [], { core: false });
    p.roof(tower, 24.65, 25.1, mat.gravel, mat.stucco, mat.coping);
    p.joints(mat.joint, tower, [FIRST - 0.1, SECOND - 0.1, ROOF]);
  }
  p.box(mat.stucco, [11.2, 13.6], [-30.4, -30.15], [SECOND - 0.6, SECOND + 1.08], true);
  p.box(mat.soffit, [11.2, 13.6], [-30.4, wingV[0]], [SECOND - 0.35, SECOND], true, true);
  p.onWall(mat.door, 'nw', -31.7, [7.8, 8.9], [11.9, 14.1], [0, 0.05]);

  // --- Classrooms under the terrace ------------------------------------------------------------------------------
  const deck = 14.62, rim = 14.9, wellU: Span = [35, 38.6], wellV: Span = [22.3, 31.8];
  const lower: Hole[] = [];
  // Three classrooms open south-east: a pair of doors and high glass in each.
  for (const u of [9.4, 17.6, 26]) {
    lower.push({ side: 'se', at: 31.8, along: [u, u + 1.9], y: [LOW + 0.05, LOW + 2.25], cols: 2, frame: mat.frame, door: true });
    lower.push({ side: 'se', at: 31.8, along: [u + 2.5, u + 6.4], y: [LOW + 0.95, LOW + 2.55], cols: 4, frame: mat.frame });
  }
  for (const v of [4.4, 9.5, 17]) lower.push({ side: 'ne', at: 38.6, along: [v, v + 1.9], y: [9.6, 11.8], cols: 2, frame: v === 9.5 ? mat.frame : mat.door, fill: v === 9.5 ? undefined : mat.door, door: true });
  const classrooms = p.ring([[24.8, 1], [38.6, 1], [38.6, wellV[0]], [wellU[0], wellV[0]], [wellU[0], 31.8], [8, 31.8], [8, 26.9], [24.8, 26.9]]);
  p.walls(classrooms, [8.4, deck - 0.2], mat.stucco, lower);
  p.prism(mat.gravel, offsetRing(classrooms, -0.12), [deck - 0.25, deck]);
  p.band(mat.stucco, classrooms, [deck - 0.25, rim], -0.25, 0.25);
  p.band(mat.coping, classrooms, [rim, rim + 0.05], -0.28, 0.32);
  p.block([24.8, 38.6], [1, wellV[0]], [deck - 1, deck], true);
  p.block([8, wellU[0]], [26.9, 31.8], [deck - 1, deck], true);
  // Open light well at the east corner.
  p.box(mat.stucco, [wellU[0], wellU[1]], [31.55, 31.8], [9, rim], true);
  p.box(mat.stucco, [38.35, 38.6], wellV, [8.4, rim], true);
  p.box(mat.coping, [wellU[0], wellU[1] + 0.05], [31.52, 31.85], [rim, rim + 0.05]);
  p.box(mat.coping, [38.32, 38.65], wellV, [rim, rim + 0.05]);
  p.box(mat.concrete, [wellU[0], 38.35], [wellV[0], 31.55], [9, LOW + 0.05], true, true);

  // Pipe trellis round the corner, and a small hipped roof over each approach.
  const hipped = (u: Span, v: Span, eave: number, rise: number, floor: number) => {
    const [x, z] = p.at((u[0] + u[1]) / 2, (v[0] + v[1]) / 2), w = u[1] - u[0], d = v[1] - v[0], long = w >= d;
    site.pitched(mat.seam, x, z, Math.max(w, d), Math.min(w, d), long ? FACING.se : FACING.ne, asl(eave), rise, true, mat.pipe, undefined, 0.1);
    for (const a of [u[0] + 0.2, u[1] - 0.2]) for (const b of [v[0] + 0.2, v[1] - 0.2]) {
      const at = p.at(a, b);
      p.column(mat.pipe, at, [floor - 0.5, eave], 0.14, true);
    }
  };
  hipped([19.2, 24.8], [32, 35.6], 13.95, 0.62, LOW);
  hipped([38.8, 42.3], [7, 13.9], 12.9, 0.7, 9.4);
  const trellis = (u: Span, v: Span, y: number, floor: number) => {
    const alongU = u[1] - u[0] > v[1] - v[0], long = alongU ? u : v, across = alongU ? v : u;
    for (const c of [across[0] + 0.1, across[1] - 0.1]) p.box(mat.pipe, alongU ? u : [c - 0.05, c + 0.05], alongU ? [c - 0.05, c + 0.05] : v, [y - 0.16, y]);
    const bars = Math.round((long[1] - long[0]) / 0.42);
    for (let i = 0; i <= bars; i++) {
      const c = long[0] + (long[1] - long[0]) * i / bars, s: Span = [c - 0.025, c + 0.025];
      p.box(mat.pipe, alongU ? s : u, alongU ? v : s, [y, y + 0.06]);
    }
    const posts = Math.max(1, Math.round((long[1] - long[0]) / 3.4));
    for (let i = 0; i <= posts; i++) {
      const c = long[0] + 0.15 + (long[1] - long[0] - 0.3) * i / posts, out = across[1] - 0.1, at = alongU ? p.at(c, out) : p.at(out, c);
      p.column(mat.pipe, at, [floor - 0.5, y], 0.1, true);
    }
  };
  trellis([25, 41.6], [32, 34.8], 13.35, LOW);
  trellis([9, 19], [32, 34.2], 13.35, LOW);
  trellis([38.8, 41.8], [14.2, 31.8], 12.3, 9.4);

  // Leaf litter under the trees. The land cover read the shade on both sides of the offices as paving.
  const litter = site.ground('mulch', 0x6b4a34);
  site.drape(litter, p.ring([[-3.2, 27], [7.9, 27], [7.9, 35.4], [3, 35.4], [-3.2, 31.2]]), 0.12, 1.2);
  site.drape(litter, p.ring([[16.4, -26], [30, -26], [37.5, -14], [37.5, 0.9], [24.9, 0.9], [24.9, -8.2], [16.4, -8.2]]), 0.12, 1.5);

  // --- The court ---------------------------------------------------------------------------------------------------
  const turf = site.ground('lawn', 0x5c7c39), wood = m.plain(0x8d6f4d, 0.8);
  site.drape(mat.concrete, p.rect([-1, 15.8], [1.9, 17.6]), 0.09);
  site.drape(turf, p.rect([1.6, 13.2], [4.4, 14.9]), 0.15);
  for (const [u, v] of [[3.4, 6.6], [9.8, 5.4], [11.6, 11.2], [6.2, 12.6]]) site.drape(litter, p.rect([u - 0.75, u + 0.75], [v - 0.75, v + 0.75]), 0.18);
  for (const [u, v, turn] of [[7.4, 3.4, 0], [7.4, 15.9, 0], [0.4, 9.6, 1], [14.5, 9.6, 1]]) {
    const long: Span = [-1.3, 1.3], deep: Span = [-0.25, 0.25], g = 14.58;
    const at = (a: Span, b: Span): [Span, Span] => turn ? [[u + b[0], u + b[1]], [v + a[0], v + a[1]]] : [[u + a[0], u + a[1]], [v + b[0], v + b[1]]];
    p.box(wood, ...at(long, deep), [g + 0.38, g + 0.46], true, true);
    for (const end of [-1, 0.85]) p.box(mat.concrete, ...at([end, end + 0.15], [-0.2, 0.2]), [g - 0.3, g + 0.38]);
  }
  return site.finish();
}
