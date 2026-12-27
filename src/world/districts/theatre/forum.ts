import type { FacadeContext, FacadeResult, PlanPoint } from '../facadeKit';
import { Build, type Ring, type Vec3 } from '../health/kit';
import { block, canopy, freeWall, tones } from './kit';
import { downlights, handrail, joints, ramp } from './parts';

const DRUM: Ring = [
  [-324.8, 979.5], [-304.5, 1000], [-310, 1005.5], [-309.7, 1015.5], [-322, 1015.8], [-326.6, 1014.4], [-330.4, 1011.8], [-333.8, 1008.4], [-336.4, 1004.4],
  [-337.8, 1000], [-337.8, 996], [-336.6, 992.4], [-334, 989.4],
];
const LOBBIES: Ring = [[-338.6, 1004], [-334.6, 1012.6], [-329, 1018], [-320, 1021], [-309.8, 1021.2], [-309.7, 1015.5], [-322, 1015.8], [-330.4, 1011.8], [-336.4, 1004.4]];
const MIRROR: Ring = [[-369.5, 992], [-359.5, 1003], [-309.8, 1049.5]];
/** The balcony that breaks through the mirror, and the way through to the patio, as distances along the main run. */
const BALCONY = [2.9, 6.3] as const, GATE = [42, 46.6] as const;
const PATIO = 15.95, LANDING = 17.35, GALLERY = 18.9;

/** Point `s` metres along the mirrored wall and `o` metres behind it. */
const behind = (s: number, o: number): PlanPoint => [MIRROR[1][0] + s * 0.7302 + o * 0.6832, MIRROR[1][1] + s * 0.6832 - o * 0.7302];
const lift = ([x, z]: PlanPoint, y: number): Vec3 => [x, y, z];

/**
 * Mandell Weiss Forum. Antoine Predock's mirrored wall stands free in the gums. Behind it a dark roof covers a ramp
 * that turns back on itself at a balcony, and ends on a gallery at the upper doors of the plaster drum.
 */
export function forum(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, t = tones(b);
  b.body(t.forum, DRUM, 25.3, { roof: p.roof });
  for (const e of b.edges(DRUM)) {
    b.clad(t.forum, e, 24.6, 25.95, 0, e.length, 0.18, -0.18);
    joints(b, t.forumJoint, e, 15.4, 25.9, e.length > 10 ? 4.9 : 0, [20.6], 0);
  }
  b.box(p.unit, -326, 985.6, 25.3, 26.5, 1.5, 1.2);
  for (const [x, z] of [[-331, 988.6], [-317, 1001.6], [-329.6, 995]] as const) b.box(p.unit, x, z, 25.3, 25.8, 1, 0.8, 0.78);
  b.bar(p.rail, [-323.4, 25.45, 987.4], [-319.8, 25.45, 999.4], 0.12);
  for (let i = 0; i < 6; i++) b.solar(-321.2 + (i > 3 ? 2.6 : i > 1 ? 1 : 0), 1000.6 + i * 2.35, 25.4, i < 2 ? 21 : i < 4 ? 19 : 15, 2.25);
  b.body(t.forum, LOBBIES, 23.6, { roof: p.roof });
  for (const e of b.edges(LOBBIES)) { b.clad(t.forum, e, 23.2, 24, 0, e.length, 0.18, -0.18); joints(b, t.forumJoint, e, 15.4, 23.9, e.length > 8 ? 5.1 : 0, [20.6], 0); }
  for (const [x, z] of [[-331.4, 1012.4], [-325.6, 1016.8], [-318.6, 1018.4]] as const) b.cylinder(p.white, x, z, 23.6, 24.1, 0.5, 0.35, 10);

  mirrorWall(b);
  ramps(b);
  gallery(b);
  restaurant(b);
  return b.done();
}

function mirrorWall(b: Build) {
  const p = b.p, t = tones(b), { mirror } = t;
  freeWall(b, mirror, MIRROR.slice(0, 2), 20.2, 0.16);
  freeWall(b, mirror, MIRROR.slice(1), 20.3, 0.16, [[BALCONY[0], BALCONY[1], 20.3], [GATE[0], GATE[1], 18.9]]);
  const wing = b.run(MIRROR[0], MIRROR[1]), wall = b.run(MIRROR[1], MIRROR[2]);
  const open = (u: number) => (u > BALCONY[0] && u < BALCONY[1]) || (u > GATE[0] && u < GATE[1]);
  // Butt joints between the sheets, one level joint, and a steel shoe in the bark.
  for (const e of [wing, wall]) for (let u = 0, i = 0; u <= e.length; u += 1.55, i++) {
    if (e === wall && open(u)) continue;
    const g = b.ground(...b.at(e, u));
    for (const out of [0.08, -0.095]) b.on(p.rail, e, Math.max(0, u - 0.012), u + 0.012, g, 20.25, out, 0.015);
    if (i % 2 === 0) b.on(t.steelBlack, e, u - 0.05, u + 0.05, g - 0.3, 20.1, -0.22, 0.12);
  }
  for (const [e, u0, u1] of [[wing, 0, wing.length], [wall, 0, BALCONY[0]], [wall, BALCONY[1], GATE[0]], [wall, GATE[1], wall.length]] as const) {
    b.on(p.rail, e, u0, u1, 18.1, 18.125, 0.08, 0.015);
    for (let u = u0; u < u1; u += 6) { const v = Math.min(u1, u + 6), g = b.ground(...b.at(e, (u + v) / 2)); b.on(t.steelBlack, e, u, v, g - 0.3, g + 0.07, -0.1, 0.22); }
  }
  for (const u of [...BALCONY, ...GATE]) b.on(p.steel, wall, u - 0.05, u + 0.05, 15, 20.3, -0.1, 0.22);
  b.sign('MANDELL WEISS FORUM', wall, (GATE[0] + GATE[1]) / 2, 19.5, 0.36, '#2b2927', 0.12, '600 90px Arial, sans-serif');
  // Steel box of the balcony. Its floor continues the landing of the ramp.
  const [u0, u1] = BALCONY, base = LANDING - 0.45, top = LANDING + 1.15, deep = 2.5;
  b.on(t.balcony, wall, u0, u1, base, top, deep, 0.06);
  for (const u of [u0, u1 - 0.06]) b.on(t.balcony, wall, u, u + 0.06, base, top, -0.4, deep + 0.4);
  b.on(t.steelBlack, wall, u0 + 0.06, u1 - 0.06, base, LANDING, -0.4, deep + 0.4);
  const block1 = (a: number, c: number, out: number, deepness: number, y1: number, walk = false) => { const [x, z] = b.at(wall, (a + c) / 2, out + deepness / 2); b.collide(x, z, base, y1, c - a, deepness, wall.yaw, walk); };
  block1(u0, u1, -0.4, deep + 0.4, LANDING, true);
  block1(u0, u1, deep - 0.06, 0.16, top); block1(u0 - 0.05, u0 + 0.1, 0, deep, top); block1(u1 - 0.1, u1 + 0.05, 0, deep, top);
}

/** The covered ramp behind the mirror: up to the landing at the balcony, then back up to the gallery. */
function ramps(b: Build) {
  const p = b.p, t = tones(b), roof: Ring = [[-354, 998], [-358, 1003.5], [-333.5, 1026.5], [-329.4, 1021.4]];
  b.prism(p.roofWhite, t.steelBlack, roof, 21.35, 21.95);
  b.prism(t.bronzeFrame, t.bronzeFrame, roof, 21.28, 21.35);
  for (let s = 3; s < 34.6; s += 5.2) {
    b.bar(t.steelBlack, lift(behind(s, 0.75), 21.12), lift(behind(s, 6.9), 21.12), 0.22, 0.34);
    for (const o of [3.12, 6.7]) { const [x, z] = behind(s, o), g = b.ground(x, z); b.mass(t.steelBlack, x, z, g - 0.4, 21.2, 0.18, 0.18, -0.75); }
  }
  downlights(b, t.downlight, [5.6, 10.8, 16, 21.2, 26.4, 31.6].flatMap((s) => [behind(s, 1.8), behind(s, 4.8)]), 21.27, 0.2);
  const start = behind(33, 1.75), turn = behind(6.6, 1.75), back = behind(6.6, 4.6), end = behind(32.2, 4.6), g = b.ground(...start as [number, number]) + 0.02;
  ramp(b, p.concretePale, lift(start, g), lift(turn, LANDING), 2.2);
  ramp(b, p.concretePale, lift(back, LANDING), lift(end, GALLERY), 2.4);
  const [lx, lz] = behind(3.9, 3.1);
  b.box(p.concretePale, lx, lz, LANDING - 0.28, LANDING, 5.5, 5.6, -0.752);
  b.collide(lx, lz, LANDING - 0.5, LANDING, 5.5, 5.6, -0.752, true);
  // Supports under the upper run, rails on every open side.
  for (const s of [10, 15, 20, 25, 30]) { const [x, z] = behind(s, 4.6), y = LANDING + (GALLERY - LANDING) * (s - 6.6) / 25.6; b.mass(t.forum, x, z, 14.8, y - 0.24, 0.35, 2.1, -0.752); }
  handrail(b, t.steelBlack, lift(behind(32.6, 2.9), g), lift(behind(6.7, 2.9), LANDING));
  handrail(b, t.steelBlack, lift(behind(6.7, 3.35), LANDING), lift(behind(32.2, 3.35), GALLERY));
  handrail(b, t.steelBlack, lift(behind(1.2, 5.85), LANDING), lift(behind(6.6, 5.85), LANDING));
  handrail(b, t.steelBlack, lift(behind(6.6, 5.85), LANDING), lift(behind(31.4, 5.85), GALLERY));
  handrail(b, t.steelBlack, lift(behind(1.2, 0.5), LANDING), lift(behind(1.2, 5.85), LANDING));
}

/** Upper gallery along the drum, carried over a shaded recess with the restrooms and box office. */
function gallery(b: Build) {
  const p = b.p, t = tones(b);
  const edge: Ring = [behind(34.6, 3.3), [-330.2, 1022.4], [-326.4, 1022.7], [-322.6, 1023], [-322.6, 1025.2], [-310, 1025.2]];
  const deck: Ring = [behind(32, 3.3), ...edge, [-310, 1021.2], [-320, 1021], [-329, 1018], [-331.6, 1019.4], behind(32, 5.9)];
  b.prism(p.concretePale, t.forum, deck, GALLERY - 0.55, GALLERY);
  for (const [x, z, w, d, yaw] of [[...behind(33.6, 4.6), 3.4, 3, -0.752], [-328.4, 1020.6, 7, 3.2, -0.12], [-323.6, 1021.4, 5, 3, -0.12], [-316.2, 1023.1, 12.6, 4.1, 0]] as const) b.collide(x, z, GALLERY - 0.85, GALLERY, w, d, yaw, true);
  for (let k = 0; k + 1 < edge.length; k++) {
    const e = b.run(edge[k], edge[k + 1]), low = k === 4 ? PATIO - 0.6 : GALLERY - 0.85, top = k > 2 ? 20.25 : 20;
    if (k === 4) for (const [a, c, foot] of [[0, 0.8, low], [0.8, 3.3, PATIO + 2.35], [3.3, e.length, low]] as const) {
      b.on(t.forum, e, a, c, foot, top, -0.3, 0.3);
      const [x, z] = b.at(e, (a + c) / 2, -0.15);
      b.collide(x, z, foot, top, c - a, 0.3, e.yaw);
    } else { b.on(t.forum, e, -0.15, e.length + 0.15, low, top, -0.3, 0.3); const [x, z] = b.at(e, e.length / 2, -0.15); b.collide(x, z, low, top, e.length, 0.3, e.yaw); }
    joints(b, t.forumJoint, e, low, top, 4.2, [], 0);
  }
  // Return wall of the solid bay, and columns in the open recess.
  const side = b.run([-322.6, 1025.2], [-322.6, 1021.4]);
  b.on(t.forum, side, 0, side.length, PATIO - 0.6, 20.25, -0.3, 0.3); b.block(side, PATIO - 0.6, GALLERY);
  for (const [x, z] of [[-331.2, 1023], [-326.4, 1022.5]] as const) b.mass(t.forum, x, z, PATIO - 0.6, GALLERY - 0.55, 0.4, 0.4);
  // Restrooms and box office: a passage with doors at its back.
  const front = b.run([-322.6, 1025.2], [-310, 1025.2]), back = b.face(LOBBIES, -324.5, 1019.5), solid = b.face(LOBBIES, -315, 1021.1);
  b.box(p.dark, -320.5, 1023.9, PATIO - 0.4, PATIO + 2.4, 2.9, 0.1); b.collide(-320.5, 1023.7, PATIO - 0.4, PATIO + 2.4, 2.9, 0.3);
  const door = b.run([-321.9, 1023.95], [-319.2, 1023.95]);
  b.doors(door, door.length / 2, PATIO + 0.05, 1.9, 2.2, 0.02);
  b.sign('Restrooms    Box Office', front, 2.05, PATIO + 2.62, 0.22, '#f3f1ec', 0.05, '600 80px Arial, sans-serif');
  b.sign('Theatre Entrance', b.run(edge[1], edge[2]), 1.9, GALLERY - 0.62, 0.22, '#f3f1ec', 0.05, '600 80px Arial, sans-serif');
  b.on(p.glassDark, back, 1, back.length - 1, PATIO, PATIO + 2.3, 0.02, 0.06);
  b.uprights(t.bronzeFrame, back, PATIO, PATIO + 2.3, 1.4, 0.07, 0.12, 0.02, 1, back.length - 1);
  // Upper doors into the house.
  for (const [e, u] of [[back, back.length / 2], [solid, solid.length / 2]] as const) { b.doors(e, u, GALLERY, 3.6, 2.4, 0.04); b.on(t.steelBlack, e, u - 2.2, u + 2.2, GALLERY + 2.75, GALLERY + 2.9, 0, 1.3); }
  downlights(b, t.downlight, [[-328.6, 1021.2], [-324.8, 1021.8]], GALLERY - 0.55, 0.22);
}

/** Restaurant and dressing-room block, with its patio roofs. */
function restaurant(b: Build) {
  const p = b.p, t = tones(b), ring: Ring = [[-309.4, 1007.5], [-297.2, 1007.5], [-297.2, 1041], [-309.4, 1041]];
  block(b, t.forum, ring, 20.7, { roof: p.gravel, coping: t.bronzeFrame });
  b.plant(p.unit, [[-308.6, 1009], [-298, 1009], [-298, 1019.6], [-308.6, 1019.6]], 20.2, 1.4);
  for (const [x, z, w, d] of [[-306.6, 1011.4, 2.4, 1.8], [-301, 1011.2, 2, 2], [-306.4, 1016.4, 1.8, 2.8], [-300.6, 1016.6, 2.2, 1.6], [-303.6, 1013.6, 1, 4]] as const) b.box(p.aluminium, x, z, 20.2, 21.7, w, d);
  const west = b.face(ring, -309.4, 1024), south = b.face(ring, -303, 1041), east = b.face(ring, -297.2, 1024);
  const wu = Math.abs(west.a[1] - 1033.5), eu = Math.abs(east.a[1] - 1027), ge = b.ground(-295, 1030);
  // Storefront under the patio roof, clerestory above it.
  for (const [e, u, half] of [[west, wu, 6.6], [south, south.length / 2, 5]] as const) {
    b.on(p.glass, e, u - half, u + half, PATIO + 0.1, 18.5, 0.24, 0.05);
    b.uprights(p.white, e, PATIO, 18.5, 1.3, 0.08, 0.14, 0.24, u - half, u + half);
    for (const y of [PATIO + 0.06, PATIO + 2.35, 18.45]) b.on(p.white, e, u - half, u + half, y, y + 0.09, 0.24, 0.14);
    b.on(p.glassDark, e, u - half, u + half, 19.3, 20.2, 0.24, 0.05);
    b.uprights(p.white, e, 19.3, 20.2, 1.3, 0.07, 0.1, 0.24, u - half, u + half);
  }
  b.doors(west, wu, PATIO, 2.1, 2.4, 0.32);
  b.doors(south, south.length / 2 + 2.4, PATIO, 1.9, 2.4, 0.32);
  b.on(p.glassDark, east, eu - 3, eu + 3, ge + 0.9, ge + 2.7, 0.24, 0.06);
  b.uprights(p.white, east, ge + 0.9, ge + 2.7, 1.2, 0.07, 0.1, 0.24, eu - 3, eu + 3);
  for (const u of [4, 9]) { b.doors(east, east.length - u, ge, 1.1, 2.2, 0.26); }
  // Patio roofs: a pale sheet on dark slatted steel.
  const roofs: ReadonlyArray<readonly [Ring, number, Ring]> = [
    [[[-318.6, 1032.6], [-309.2, 1025.8], [-309.2, 1041]], 18.95, [[-317, 1032.8], [-312.4, 1037.2], [-312.6, 1029.2]]],
    [[[-309.4, 1041], [-297.4, 1041], [-303, 1047.4]], 19.1, [[-303.1, 1046.2], [-306.6, 1043.2], [-299.8, 1043.2]]],
    [[[-296.9, 1023], [-293, 1023], [-293, 1031.2], [-296.9, 1031.2]], 18.95, [[-293.4, 1023.6], [-293.4, 1030.6]]],
  ];
  for (const [plan, top, posts] of roofs) {
    canopy(b, p.roofWhite, plan, top, 0.14, posts, t.bronzeFrame, t.bronzeFrame);
    for (const e of b.edges(plan)) b.on(t.bronzeFrame, e, 0, e.length, top - 0.42, top - 0.14, -0.12, 0.12);
    const zs = plan.map((q) => q[1]), [z0, z1] = [Math.min(...zs), Math.max(...zs)];
    for (let z = z0 + 0.7; z < z1 - 0.3; z += 0.85) {
      const cross = plan.flatMap((q, i): number[] => { const r = plan[(i + 1) % plan.length]; return (q[1] > z) !== (r[1] > z) ? [q[0] + (r[0] - q[0]) * (z - q[1]) / (r[1] - q[1])] : []; });
      if (cross.length > 1) b.box(t.bronzeFrame, (cross[0] + cross[1]) / 2, z, top - 0.36, top - 0.2, Math.abs(cross[1] - cross[0]), 0.08);
    }
  }
  downlights(b, t.downlight, [[-312, 1031], [-312, 1036], [-314.6, 1033.2], [-303, 1043.4]], 18.72, 0.2);
  const n = b.run([-309.4, 1041.3], [-297.4, 1041.3]);
  b.sign("JAMES' PLACE", n, 6, 18.05, 0.42, '#e9e2d0', 0.5, '600 90px Georgia, serif');
}

/** Shank Theatre: plain plaster support wing with the black box rising at its east end. */
export function shank(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, t = tones(b);
  const wing: Ring = [[-330, 970], [-278, 970], [-278, 990], [-296, 990], [-309.4, 978], [-313.6, 978], [-320.2, 983.8], [-325.2, 979], [-330, 984.2]];
  block(b, t.forum, wing, 20.7, { roof: p.roof, coping: t.forumJoint });
  const boxRing: Ring = [[-295.6, 972], [-280.4, 972], [-280.4, 989.8], [-295.6, 989.8]];
  b.prism(p.roof, t.forum, boxRing, 20, 23.3);
  for (const e of b.edges(boxRing)) { b.clad(t.forum, e, 20.2, 23.75, 0, e.length, 0.2, -0.2); }
  const annex: Ring = [[-291, 990], [-277.8, 990], [-277.4, 999.6], [-285, 999.6], [-291.5, 993]];
  block(b, t.forum, annex, 18.4, { rows: [[14.4, 16.4]], near: [[-277.6, 995]], bay: 2.4, pier: 0.8 });
  const north = b.face(wing, -304, 970), yard = b.face(wing, -302.6, 984), g = b.ground(-304, 969);
  // Joints in the long north wall, as on the drum.
  for (const e of b.edges(wing)) if (e.length > 6) joints(b, t.forumJoint, e, 15.3, 20.6, 5.1, [18.4]);
  for (const e of b.edges(boxRing)) joints(b, t.forumJoint, e, 20.8, 23.7, 5.1, [], 0);
  // Scuppers, downpipes and wall lamps.
  for (const u of [6, 19, 33, 46]) { b.on(p.rail, north, u - 0.15, u + 0.15, 19.7, 20, 0.24, 0.16); b.on(p.rail, north, u - 0.06, u + 0.06, g - 0.2, 19.75, 0.25, 0.12); }
  for (const u of [12, 40]) { b.on(p.dark, north, u - 0.2, u + 0.2, g + 2.9, g + 3.1, 0.24, 0.2); b.on(t.downlight, north, u - 0.15, u + 0.15, g + 2.87, g + 2.9, 0.26, 0.16); }
  for (const [x, z, w, d] of [[-304.2, 973.2, 2.2, 1], [-301.4, 978.4, 1.6, 1], [-316.6, 974.6, 1, 0.8], [-325, 973.4, 0.8, 0.8], [-298.6, 984, 1, 1], [-289, 975, 1.4, 1], [-285, 986, 1, 1]] as const) b.box(p.unit, x, z, x > -296 ? 23.3 : 20.1, x > -296 ? 23.9 : 20.9, w, d);
  b.doors(north, north.length * 0.55, g, 2.2, 2.5, 0.26);
  canopy(b, t.canopy, [[-311.2, 967.4], [-306, 967.4], [-306, 970], [-311.2, 970]], g + 3.1, 0.25);
  const low = b.ground(-304, 984.8);
  b.on(p.rib, yard, 4, 9, low, low + 4, 0.26, 0.08);
  b.doors(yard, 12.6, low, 2, 2.4, 0.26);
  b.sign('THEODORE & ADELE SHANK THEATRE', north, north.length * 0.55, g + 3.8, 0.42, '#ece8df', 0.3, '600 90px Arial, sans-serif');
  // Container dressing rooms parked in the yard.
  for (const [x, z, mat] of [[-314.5, 989.5, t.navy], [-309.6, 985.6, t.plasterPale], [-283, 991.6, t.navy]] as const) {
    const y = b.ground(x, z);
    b.mass(mat, x, z, y - 0.3, y + 2.7, x < -290 ? 9 : 6, 2.4, x < -290 ? -0.75 : 0);
    for (const s of [-0.3, 0.1]) b.box(p.rail, x + s * 4, z, y - 0.2, y + 2.74, 0.08, 2.46, x < -290 ? -0.75 : 0);
  }
  return b.done();
}
