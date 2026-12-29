import type * as THREE from 'three';
import { edgesOf, orientRing, type FacadeBuilder, type PlanPoint } from '../facadeKit';
import { groundAsl, offsetRing, Site, type Vec3 } from '../sio/kit';
import { box4, edgeNear, entrance, faces, pane, on, random, sampleLine, up, type Ring } from './kit';

/** Open decks: slabs with upstands, columns at the edge, and a dark inside. Levels are drive surfaces, lowest first. */
function openDecks(s: Site, ring: Ring, levels: readonly number[], m: { concrete: THREE.Material; dark: THREE.Material; floor: THREE.Material }, bay: number, upstand = 0.95) {
  const o = orientRing(ring), top = levels[levels.length - 1], foot = levels[0] - 1.5;
  s.prism(m.dark, offsetRing(o, -8), up(foot), up(top - 0.5));
  for (const y of levels.slice(0, -1)) s.prism(m.concrete, offsetRing(o, -0.3), up(y - 0.32), up(y));
  for (const e of edgesOf(o)) {
    for (const y of levels) s.onEdge(m.concrete, e, 0, e.length, up(y - 0.55), up(y + (y === top ? 0.12 : upstand)), -0.3, 0.3);
    const n = Math.max(1, Math.round(e.length / bay));
    for (let i = 0; i <= n; i++) { const u = 0.35 + (e.length - 0.7) * i / n; s.onEdge(m.concrete, e, u - 0.32, u + 0.32, up(foot), up(top), -0.75, 0.62); }
  }
  s.collideRing(o, up(foot), up(top - 0.3));
}

/** Parked cars reduced to body, cabin and wheels. `spots` are [x, z, yaw]; yaw 0 points along x. */
function cars(s: Site, spots: readonly (readonly [number, number, number])[], level: (x: number, z: number) => number, seed: number) {
  const r = random(seed), paints = [0xd9dcdc, 0x2b2e31, 0x8b9094, 0xb9bcc0, 0x7a2022, 0x2c456b].map((c) => s.m.plain(c, 0.35, 0.08)), dark = s.m.plain(0x1d2226, 0.25, 0.2), lamp = s.m.plain(0xe4e6e2, 0.3), tail = s.m.plain(0x9b1f1f, 0.4);
  for (const [x, z, yaw] of spots) {
    if (r() < 0.28) continue;
    const paint = paints[Math.floor(r() * paints.length)], y = up(level(x, z)), c = Math.cos(yaw), k = Math.sin(yaw), suv = r() > 0.55;
    s.box(paint, x, z, y + 0.3, y + (suv ? 0.98 : 0.86), 4.5, 1.8, yaw, true);
    // Tapered cabin with a painted roof, and lamps at both ends.
    const belt = y + (suv ? 0.98 : 0.86), crown = y + (suv ? 1.62 : 1.42), at = (u: number, w: number, h: number): Vec3 => [x + u * c + w * k, h, z - u * k + w * c];
    const [u0, u1, v0, v1] = suv ? [-2.1, 0.95, -1.75, 0.3] : [-1.6, 0.95, -0.95, 0.25], foot = [at(u0, -0.84, belt), at(u1, -0.84, belt), at(u1, 0.84, belt), at(u0, 0.84, belt)], head = [at(v0, -0.66, crown), at(v1, -0.66, crown), at(v1, 0.66, crown), at(v0, 0.66, crown)];
    s.faces(dark, foot.map((p, i) => [p, foot[(i + 1) % 4], head[(i + 1) % 4], head[i]]));
    s.faces(paint, [head]); for (let i = 0; i < 4; i++) s.beam(paint, foot[i], head[i], 0.08);
    for (const w of [-0.68, 0.68]) { const f = at(2.24, w, 0), b = at(-2.24, w, 0); s.box(lamp, f[0], f[2], y + 0.58, y + 0.74, 0.06, 0.36, yaw); s.box(tail, b[0], b[2], y + 0.62, y + 0.8, 0.06, 0.3, yaw); }
    for (const a of [-1.4, 1.4]) s.box(dark, x + a * c, z - a * k, y, y + 0.62, 0.62, 1.84, yaw);
  }
}

const stalls = (x0: number, x1: number, z: number, yaw = Math.PI / 2): [number, number, number][] => Array.from({ length: Math.floor((x1 - x0) / 2.75) }, (_, i) => [x0 + 1.4 + i * 2.75, z, yaw]);

/** Hopkins Parking Structure (2007), with its tilted solar trees added in 2010. */
export const hopkinsParking: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, concrete = s.tone(0xbdb6a7), steel = m.plain(0x4d6468, 0.5, 0.4), mesh = m.plain(0x5b605f, 0.8, 0.1), floor = s.tone(0xa5a29b), white = m.plain(0xe6e4dc, 0.8);
  const ring: Ring = [[-211.8, -321.4], [-108.2, -322.3], [-107.8, -266.8], [-211.3, -264.2]], top = 19.7;
  openDecks(s, ring, [3.6, 6.85, 10.05, 13.25, 16.5, top], { concrete, dark: m.plain(0x202325, 0.9), floor }, 8.4);
  // Top deck: the lane along the north edge falls to the next level.
  const ramp = box4(-196, -314.6, -130, -307.4), o = orientRing(ring);
  s.prism(floor, o, up(top - 0.35), up(top - 0.02), [orientRing(ramp)]);
  const lane: Vec3[] = [[-196, up(19.7), -314.6], [-196, up(19.7), -307.4], [-130, up(16.6), -307.4], [-130, up(16.6), -314.6]];
  s.slab(floor, lane, 0.3); s.ramp([-130, up(16.6), -311], [-196, up(19.7), -311], 7.2);
  for (const part of [box4(-211.4, -321.2, -108.4, -314.6), box4(-211.4, -307.4, -108.2, -264.8), box4(-211.4, -314.6, -196, -307.4), box4(-130, -314.6, -108.2, -307.4)]) s.deck(part, up(top - 0.5), up(top), 2.4);
  for (const z of [-314.6, -307.4]) s.rail([[-190, up(top), z], [-130, up(top), z]], steel, { height: 1, rails: 3 });
  s.rail([[-130, up(top), -314.6], [-130, up(top), -307.4]], steel, { height: 1, rails: 3 });
  // Steel railing and mesh screens in bays of three, as on the Voigt Drive side.
  const rim: PlanPoint[] = [[-211.6, -316.4], [-211.6, -321.2], [-108.4, -322.1], [-108, -272], [-112.4, -266.9]];
  s.rail(rim.map(([x, z]) => [x, up(top), z] as Vec3), steel, { height: 1.1, rails: 4 });
  s.rail([[-122.6, up(top), -266.6], [-211.1, up(top), -264.4], [-211.5, up(top), -310.6]] as Vec3[], steel, { height: 1.1, rails: 4 });
  for (const e of edgesOf(o)) {
    if (faces(e) === 'w') continue;
    const n = Math.round(e.length / 8.4);
    for (let i = 0; i < n; i++) for (const [k, y] of [3.6, 6.85, 10.05, 13.25, 16.5].entries()) {
      if ((i % 6 >= 3 ? k > 2 && i % 6 !== 3 : k < 1)) continue;
      const u0 = e.length * i / n + 0.3, u1 = e.length * (i + 1) / n - 0.1, [gx, gz] = on(e, (u0 + u1) / 2, 0.6);
      if (up(y + 0.4) < groundAsl(gx, gz) + 0.6) continue;
      s.onEdge(mesh, e, u0, u1, up(y + 0.32), up(y + 2.55), 0.08, 0.05);
      for (const t of [0, 0.5, 1]) s.onEdge(steel, e, u0 + (u1 - u0) * t - 0.05, u0 + (u1 - u0) * t + 0.05, up(y + 0.25), up(y + 2.65), 0.05, 0.12);
      for (const h of [0.25, 2.6]) s.onEdge(steel, e, u0, u1, up(y + h), up(y + h + 0.09), 0.05, 0.12);
    }
  }
  // Photovoltaic trees: positions, spans and tilt read from the lidar.
  const cell = m.plain(0x2a3644, 0.35, 0.35), post = m.plain(0x565e61, 0.5, 0.4);
  const trees: [number, number, number, number, number][] = [[-196, -129, -307.8, -297.2, 25.5], [-184.4, -161.8, -290, -278.8, 25.6], [-140, -117, -290, -278.8, 25.5], [-206.4, -128.4, -272.4, -264.6, 25.6], [-201.4, -167.6, -321.8, -315, 24.3], [-162.6, -151, -321.8, -315.6, 23.8], [-145.6, -134.4, -321, -315.6, 22.6], [-128.6, -117.4, -321.8, -315.4, 24.8], [-211.6, -204.4, -307.4, -297.2, 25.4], [-211.6, -204, -289, -278.8, 25.4], [-114.6, -107.6, -321.6, -312, 25.3], [-114.6, -107.6, -307, -297, 25.4], [-114.6, -107.6, -289, -278.4, 25.4]];
  for (const [x0, x1, z0, z1, high] of trees) {
    const low = high - (z1 - z0) * 0.17, n = Math.max(1, Math.round((x1 - x0) / 11.4)), at = (x: number, t: number, lift = 0): Vec3 => [x, up(high + (low - high) * t + lift), z0 + (z1 - z0) * t];
    for (let i = 0; i < n; i++) {
      const a = x0 + (x1 - x0) * i / n + 0.15, b = x0 + (x1 - x0) * (i + 1) / n - 0.15, c = (a + b) / 2;
      s.slab(cell, [at(a, 0), at(a, 1), at(b, 1), at(b, 0)], 0.09, post);
      for (const t of [0.12, 0.37, 0.63, 0.88]) s.beam(post, at(a, t, -0.2), at(b, t, -0.2), 0.08, 0.16);
      for (const x of [a + (b - a) * 0.22, a + (b - a) * 0.78]) { s.beam(post, at(x, 0.02, -0.4), at(x, 0.98, -0.4), 0.12, 0.26); s.beam(post, [c, up(top + 2), (z0 + z1) / 2], at(x, 0.15, -0.5), 0.12); s.beam(post, [c, up(top + 2), (z0 + z1) / 2], at(x, 0.85, -0.5), 0.12); }
      s.column(concrete, c, (z0 + z1) / 2, up(top), up(top + 0.8), 0.7, true); s.column(post, c, (z0 + z1) / 2, up(top), up((high + low) / 2 - 0.5), 0.32);
    }
  }
  // Stair and lift tower at Hopkins Drive and Voigt Drive.
  s.box(concrete, -117.6, -264.2, up(2.5), up(26), 4.4, 5.2, 0, true); s.box(m.plain(0x23282b, 0.4, 0.2), -117.6, -261.56, up(5), up(24.8), 0.9, 0.06);
  s.prism(concrete, box4(-129.4, -270.6, -114, -260.6), up(24.5), up(24.85));
  for (const y of [6.85, 10.05, 13.25, 16.5, top]) {
    s.prism(concrete, box4(-128, -266.8, -119.8, -261.6), up(y - 0.25), up(y)); s.rail([[-127.9, up(y), -266], [-127.9, up(y), -261.7], [-119.9, up(y), -261.7]], steel, { rails: 4, collide: false });
    s.beam(concrete, [-126.4, up(y - 3.1), -262.6], [-123.6, up(y - 1.6), -262.6], 1.5, 0.25); s.beam(concrete, [-123.6, up(y - 1.6), -264.2], [-126.4, up(y - 0.2), -264.2], 1.5, 0.25);
  }
  for (const x of [-127.8, -120.2]) s.box(concrete, x, -262, up(2.5), up(24.5), 0.5, 0.5, 0, true);
  s.box(concrete, -208.2, -319.6, up(12), up(26.3), 4.6, 3.6, 0, true); s.prism(concrete, box4(-211.6, -322, -204.4, -316), up(23.1), up(23.35)); s.box(m.plain(0x4c5557, 0.5, 0.3), -205.86, -319.6, up(top), up(top + 2.2), 0.08, 1.2);
  entrance(s, { wall: concrete, frame: steel, glass: pane(s, 0x55686f), dark: post, metal: steel, roof: concrete, cells: {} }, ring, -211.7, -318.8);
  // Rust-brown truss footbridge from the Social Sciences court.
  const rust = m.plain(0x8a4a2c, 0.75, 0.2), a: PlanPoint = [-236.4, -319.2], b: PlanPoint = [-211.4, -313.6], len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
  const ya = Math.max(groundAsl(...a) + 0.06, up(18.6)), yb = up(top), P = (t: number, side: number, h: number): Vec3 => [a[0] + (b[0] - a[0]) * t + nx * side, ya + (yb - ya) * t + h, a[1] + (b[1] - a[1]) * t + nz * side];
  s.beam(m.plain(0x9c8f7c, 0.9), P(0, 0, -0.08), P(1, 0, -0.08), 2.4, 0.16); s.ramp(P(0, 0, 0), P(1, 0, 0), 2.4);
  for (const side of [-1.25, 1.25]) {
    for (const h of [-0.12, 0.7, 1.35]) s.beam(rust, P(0, side, h), P(1, side, h), 0.12, 0.14);
    for (let i = 0; i <= 14; i++) { s.beam(rust, P(i / 14, side, -0.1), P(i / 14, side, 1.35), 0.09); if (i < 14) s.beam(rust, P(i / 14, side, i % 2 ? 1.35 : -0.1), P((i + 1) / 14, side, i % 2 ? -0.1 : 1.35), 0.07); }
    s.collide(...((p, q) => [(p[0] + q[0]) / 2, (p[2] + q[2]) / 2, ya, yb + 1.3, len, 0.12, Math.atan2(-(q[2] - p[2]), q[0] - p[0])] as const)(P(0, side, 0), P(1, side, 0)));
  }
  for (const x of [-200, -180, -160, -140, -120]) for (const z of [-294, -276]) s.box(white, x, z, up(top), up(top + 0.02), 14, 0.12);
  cars(s, [...stalls(-184, -162, -284.6), ...stalls(-138, -118, -284.6), ...stalls(-194, -132, -299.6), ...stalls(-204, -130, -268.4)], () => top, 71);
  const e = edgeNear(o, -160, -265.4), [tx, tz] = on(e, e.length * 0.5, 0.14);
  s.text('Hopkins Parking Structure', tx, up(17.05), tz, e.yaw, 0.6, '#f0eee6');
  return s.finish();
};

/** Pangea Parking Structure: a sunk lower deck, an upper deck beside Scholars Drive and the vine trellis along it. */
export const pangeaParking: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, concrete = s.tone(0xc6bda9), dark = m.plain(0x232527, 0.9), floor = s.tone(0xa9a69e), band = m.plain(0x8f90a0, 0.85), steel = m.plain(0x565c5e, 0.5, 0.4), white = m.plain(0xe6e4dc, 0.8);
  const low: Ring = [[-555, -372.1], [-517.4, -372.3], [-517.2, -311.1], [-554.7, -310.9]], high: Ring = [[-517.4, -355.6], [-463.5, -355.6], [-463.1, -316.9], [-478.9, -316.7], [-478.7, -311.3], [-517.2, -311.1]];
  openDecks(s, low, [-1.6, 1.5, 4.5, 7.5], { concrete, dark, floor }, 7.8); openDecks(s, high, [-1.6, 1.5, 4.6, 7.8, 11], { concrete, dark, floor }, 7.8);
  s.prism(floor, offsetRing(orientRing(low), -0.25), up(7.2), up(7.5)); s.deck(orientRing(low), up(7), up(7.5), 3);
  s.prism(floor, offsetRing(orientRing(high), -0.25), up(10.7), up(11)); s.deck(orientRing(high), up(10.5), up(11), 3);
  // The north aisle climbs from the lower to the upper deck.
  const aisle: Vec3[] = [[-517.4, up(7.5), -372.3], [-517.4, up(7.5), -355.6], [-476, up(11), -355.6], [-476, up(11), -372.8]];
  s.slab(floor, aisle, 0.4); s.ramp([-517.4, up(7.5), -364.1], [-476, up(11), -364.1], 16.4);
  s.prism(floor, box4(-476, -372.9, -463.6, -355.6), up(10.7), up(11)); s.deck(box4(-476, -372.9, -463.6, -355.6), up(10.5), up(11), 3);
  const north = edgesOf(orientRing([[-463.6, -372.9], [-463.5, -355], [-517.4, -355], [-517.4, -372.3]])).filter((e) => faces(e) !== 's' && faces(e) !== 'w');
  for (const e of north) { s.onEdge(concrete, e, 0, e.length, up(-2), up(faces(e) === 'e' ? 11 : 7.3), -0.3, 0.3); s.collide((e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2, up(-2), up(faces(e) === 'e' ? 10.6 : 7.3), e.length, 0.3, e.yaw); }
  s.faces(concrete, [[[-517.4, up(7), -372.4], [-476, up(7), -372.85], [-476, up(12), -372.85], [-517.4, up(8.5), -372.4]], [[-476, up(7), -372.85], [-463.6, up(7), -372.95], [-463.6, up(12), -372.95], [-476, up(12), -372.85]]]);
  s.collide(-490.5, -372.7, up(7), up(12.4), 54, 0.3);
  // Parapets with the college's lavender band.
  const wall = (pts: readonly PlanPoint[], y: number) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(a[1] - b[1], b[0] - a[0]), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2; s.box(concrete, cx, cz, up(y - 0.4), up(y + 1.05), L, 0.3, yaw, true); s.box(band, cx, cz, up(y + 0.62), up(y + 0.8), L + 0.04, 0.36, yaw); } };
  wall([[-517.4, -372.3], [-554.9, -372], [-554.6, -311], [-517.2, -311.2]], 7.5); wall([[-517.2, -311.2], [-478.8, -311.4], [-479, -316.8], [-463.2, -317], [-463.6, -355.4]], 11); wall([[-463.6, -362], [-463.6, -372.6]], 11); wall([[-517.3, -354.6], [-517.2, -311.2]], 11); wall([[-516, -355.4], [-482, -355.4]], 11);
  // The drive in from Scholars Drive passes under the trellis onto the upper deck.
  const kerb = -456.2, gate = up(11), out = groundAsl(kerb, -358.95) + 0.02;
  s.slab(floor, [[kerb, out, -361.55], [-463.7, gate, -361.55], [-463.7, gate, -356.35], [kerb, out, -356.35]], 2.2, concrete); s.ramp([kerb, out, -358.95], [-463.7, gate, -358.95], 5.2);
  // Trellis walk along the drive between two stair pavilions.
  for (const [x, z] of [[-458.4, -367.4], [-458.4, -321.4]] as const) {
    s.prism(concrete, box4(x - 4.4, z - 2.4, x + 4.4, z + 2.4), up(14.7), up(15.1));
    for (const dx of [-3.8, 3.8]) for (const dz of [-1.9, 1.9]) s.box(concrete, x + dx, z + dz, groundAsl(x + dx, z + dz) - 0.5, up(14.7), 0.5, 0.5, 0, true);
    s.box(concrete, x - 1.6, z, groundAsl(x, z) - 0.5, up(14.7), 3, 3.4, 0, true);
  }
  for (const x of [-461.4, -457.4]) s.box(steel, x, -344.4, up(14.1), up(14.32), 0.16, 41);
  for (let z = -364.6; z < -324; z += 1.05) s.box(steel, -459.4, z, up(14.32), up(14.44), 5, 0.1);
  for (let z = -362; z < -325; z += 6.1) for (const x of [-461.4, -457.4]) s.box(concrete, x, z, groundAsl(x, z) - 0.4, up(14.1), 0.4, 0.4, 0, true);
  const leaf: Vec3[][] = [], r = random(37);
  for (let i = 0; i < 1500; i++) { const x = -462 + r() * 5.2, z = sampleLine([[0, -364], [0, -325]], r())[1], y = up(14.45 + r() * 0.35), a = r() * 6, q = 0.16 + r() * 0.16; leaf.push([[x + Math.cos(a) * q, y, z + Math.sin(a) * q], [x + Math.cos(a + 2) * q, y + 0.12, z + Math.sin(a + 2) * q], [x + Math.cos(a + 4) * q, y - 0.08, z + Math.sin(a + 4) * q]]); }
  s.faces(m.plain(0x48682f, 1), leaf);
  entrance(s, { wall: concrete, frame: steel, glass: pane(s, 0x55686f), dark, metal: steel, roof: concrete, cells: {} }, box4(-461.5, -369.1, -458.5, -365.7), -458.5, -367.4);
  // Lamp rows, stall lines and cars.
  for (const [x, z, y] of [[-530, -334.8, 7.5], [-500, -334.8, 11], [-484, -334.8, 11], [-538, -354.4, 7.5]] as const) { s.column(steel, x, z, up(y), up(y + 5.4), 0.16, true); s.box(steel, x, z, up(y + 5.3), up(y + 5.45), 1.5, 0.4); }
  const level = (x: number, z: number) => z < -355.6 ? 7.5 + 3.5 * Math.min(1, Math.max(0, (x + 517.4) / 41.4)) : x < -517.4 ? 7.5 : 11;
  for (const z of [-338, -331.8]) { s.box(white, -536, z + 3, up(7.5), up(7.52), 26, 0.1); s.box(white, -491, z + 3, up(11), up(11.02), 30, 0.1); }
  cars(s, [...stalls(-552, -520, -369.2), ...stalls(-514, -468, -369.6), ...stalls(-540, -520, -358.6), ...stalls(-506, -476, -334), ...stalls(-514, -484, -352.4), ...stalls(-514, -482, -314.6), ...Array.from({ length: 13 }, (_, i): [number, number, number] => [-551.6, -350 + i * 2.75, 0])], level, 913);
  s.text('Pangea Parking Structure', -462.98, up(9.7), -340, Math.PI / 2, 0.55, '#5d5f6b');
  return s.finish();
};
