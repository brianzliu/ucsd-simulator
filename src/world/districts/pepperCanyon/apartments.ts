import { orientRing, type FacadeBuilder, type PlanPoint } from '../facadeKit';
import { along, doors, openStair, picnic, point, unit as roofUnit, wallAt, type Mat } from '../central/shell';
import { groundAsl, offsetRing, Site, turned, windows, type Opening, type Vec3 } from '../sio/kit';
import { blocks, doorAt, frameOf, frontsOf, PLANS, taken, YAW, type Cluster, type Local, type Unit } from './apartmentPlans';
import { courtHall, roadsideCommons } from './commons';
import { coolGlass } from './shared';

const STOREY = 2.75;

const baseOf = (unit: Unit, yaw: number) => {
  const at = frameOf(unit, yaw), [, , w, d] = unit;
  return Math.max(...[[0, 0], [-w / 2, 0], [w / 2, 0], [0, d / 2], [0, -d / 2]].map(([u, v]) => { const p = at(u, v); return groundAsl(p[0], p[2]); })) + 0.1;
};
/** Pepper Canyon and Matthews apartments: cream stucco under shingle gables, with timber stairs, balconies and patios. */
const cluster = ({ units: traced, storeys, shingle, flat = [], yaw = YAW, house }: Cluster): FacadeBuilder => (context) => {
  const s = Site.facade(context), { m } = s;
  const stucco = s.tone(0xe3d6bd), roof = s.pattern('shingle', shingle), trim = m.plain(0x5a4334, 0.8), timber = m.plain(0x7b5a43, 0.85), glass = coolGlass(m, 0x34454e, 0x8c8470), frame = m.plain(0x2f2c29, 0.6);
  const pale = m.plain(0xdedcd4, 0.9), tread = s.tone(0xaaa398), lamp = m.plain(0xe6dcc2, 0.5), doorTones = [m.plain(0x4e6b63, 0.7), m.plain(0x7a4a38, 0.7), m.plain(0x51606e, 0.7)];
  const units = traced ?? blocks(context.rings[0].map(([x, z]) => [x + context.origin.x, z + context.origin.z] as const), yaw);
  const fronts = frontsOf(units, yaw);
  for (const [index, unit] of units.entries()) {
    const [x, z, w, d] = unit, at = frameOf(unit, yaw), base = baseOf(unit, yaw), eave = base + storeys * STOREY, wall = d / 2 - 0.7, half = (w - 1) / 2;
    const { side, end } = fronts[index], floors = Array.from({ length: storeys }, (_, i) => base + i * STOREY), entry = doorAt(w, end);
    const ring = turned(x, z, w - 1, d - 1.4, yaw), stairs = !house && storeys > 1;
    const box = (mat: Mat, u: number, v: number, y0: number, y1: number, du: number, dv: number, solid = false) => s.box(mat, ...flatten(at(u, v)), y0, y1, du, dv, yaw, solid);
    s.walls(ring, eave, stucco, (e) => {
      const n = at(0, 1), outV = e.normal[0] * (n[0] - x) + e.normal[1] * (n[2] - z), list: Opening[] = [];
      const hole = (p: Vec3, width: number, y0: number, y1: number, extra: Partial<Opening> = {}) => { const u = along(e, p[0], p[2]); if (u - width / 2 > 0.3 && u + width / 2 < e.length - 0.3) list.push({ u0: u - width / 2, u1: u + width / 2, y0, y1, frame, cols: 2, ...extra }); };
      for (const [i, y] of floors.entries()) {
        if (Math.abs(outV) < 0.5) { for (const v of [-0.22, 0.24]) hole(at(0, v * d), i % 2 ? 1.1 : 1.35, y + 1, y + 2.15); continue; }
        if (outV * side > 0) { // front: a wide window over the door, small ones beside the stair
          hole(at(0.3 * -end, 0), 0.8, y + 1.3, y + 2.15, { cols: 1 });
          if (i || house) hole(at(entry - (house && !i ? -2.4 * end : 0), 0), 1.6, y + 0.95, y + 2.2);
          if (house) hole(at(end * w * 0.27, 0), 1.7, y + 0.95, y + 2.2);
        } else for (const u of [-w * 0.25, w * 0.25]) hole(at(u, 0), house && i ? 1.7 : 2, house && i ? y + 0.95 : y + 0.04, y + 2.2, { door: !i });
      }
      return list;
    }, { glass, depth: 0.18 });
    s.pitched(roof, x, z, w, d, yaw, eave + 0.1, d * 0.17, false, trim, stucco);
    // Beam ends under the gables, columns and brown floor bands along the fronts.
    for (const q of [-1, 1]) for (const v of [-0.46, -0.24, 0, 0.24, 0.46]) box(trim, q * (w / 2 + 0.12), v * d, eave - 0.05 + d * 0.17 * (1 - Math.abs(v) * 2), eave + 0.13 + d * 0.17 * (1 - Math.abs(v) * 2), 0.9, 0.12);
    for (const q of [-1, 1]) {
      if (!house) for (const u of [-half + 0.25, 0, half - 0.25]) { const [px, , pz] = at(u, q * (wall + 0.2)); box(stucco, u, q * (wall + 0.2), groundAsl(px, pz) - 0.6, eave - 0.02, 0.5, 0.42, true); }
      for (const y of floors.slice(1)) box(house ? stucco : trim, 0, q * (wall + 0.05), y - 0.3, y - 0.02, w - 1, 0.12);
    }
    // Front door with a hood and a wall light.
    const face = side * wall, ground = Math.max(base - 0.1, groundAsl(...flatten(at(entry, side * (wall + 0.8)))));
    box(trim, entry, face + side * 0.03, base - 0.02, base + 2.16, 1.12, 0.08); box(doorTones[index % 3], entry, face + side * 0.08, base, base + 2.08, 0.96, 0.05);
    box(pale, entry, face + side * 0.75, Math.min(ground, groundAsl(...flatten(at(entry, side * (wall + 1.4))))) - 0.5, base, 1.9, 1.5);
    s.collide(...flatten(at(entry, face + side * 0.75)), base - 1.2, base, 1.9, 1.5, yaw, true);
    s.slab(roof, [at(entry - 1, face, base + 2.75), at(entry + 1, face, base + 2.75), at(entry + 1, face + side * 1.4, base + 2.45), at(entry - 1, face + side * 1.4, base + 2.45)], 0.1, trim);
    box(lamp, entry + 0.78, face + side * 0.08, base + 1.75, base + 2, 0.13, 0.13);
    if (house) {
      // Stucco fins rise past the eaves at the front corners; patios behind have a low wall.
      for (const q of [-1, 1]) { box(stucco, q * (half - 0.25), face + side * 0.4, base - 0.6, eave + 0.95, 0.5, 1.1, true); box(trim, q * (half - 0.25), face + side * 0.4, eave + 0.95, eave + 1.03, 0.6, 1.2); }
    } else {
      // Balconies in front of the sliding doors.
      for (const y of floors.slice(1)) for (const u of [-w * 0.25, w * 0.25]) {
        const v = -side * (wall + 0.75);
        box(trim, u, v, y - 0.18, y, w * 0.5 - 1.1, 1.5);
        for (const k of [0, 1, 2]) box(timber, u, -side * (wall + 1.47), y + 0.12 + k * 0.33, y + 0.38 + k * 0.33, w * 0.5 - 1.1, 0.05);
        for (const q of [-1, 1]) box(timber, u + q * (w * 0.25 - 0.58), v, y + 0.1, y + 1.05, 0.06, 1.45);
      }
    }
    for (const u of [-w * 0.25, w * 0.25]) {
      const v = -side * (wall + 1.1), [px, , pz] = at(u, v), g = groundAsl(px, pz);
      if (taken(units, unit, yaw, at(u, -side * (wall + 2.4))) || base - g > 0.7) continue;
      box(pale, u, v, g - 0.4, base - 0.03, 3.6, 2.2);
      s.collide(px, pz, g - 0.4, base - 0.03, 3.6, 2.2, yaw, true);
      if (house) box(stucco, u, -side * (wall + 2.15), g - 0.3, base + 0.95, 3.6, 0.15, true);
    }
    if (stairs) flight(s, { at, side, end, w, wall, floors, yaw }, { tread, timber, trim, door: doorTones[(index + 1) % 3] });
  }
  for (const [x, z, w, d] of flat) {
    const base = groundAsl(x, z);
    s.box(stucco, x, z, base - 0.8, base + 2.7, w - 0.5, d - 0.5, yaw, true);
    s.box(pale, x, z, base + 2.7, base + 2.95, w, d, yaw);
    s.box(trim, x, z, base + 2.55, base + 2.72, w + 0.1, d + 0.1, yaw);
  }
  return s.finish();
};

interface Climb { at: Local; side: number; end: number; w: number; wall: number; floors: number[]; yaw: number }
/** Outside timber stair: two half flights a storey beside the front wall, with a landing and a door on every floor. */
function flight(s: Site, { at, side, end, w, wall, floors, yaw }: Climb, k: { tread: Mat; timber: Mat; trim: Mat; door: Mat }) {
  // Distance from the end of the block, and distance in front of the wall.
  const p = (u: number, out: number, y = 0): Vec3 => at(end * (w / 2 - 0.5 - u), side * (wall + out), y), NEAR = 0.1, TURN = 1.25, HEAD = 4.35, FAR = 5.7, inner = 0.72, outer = 1.78, edge = 2.32;
  const landing = (u0: number, u1: number, y: number) => {
    const [x, , z] = p((u0 + u1) / 2, 0.2 + edge / 2); s.box(k.trim, x, z, y - 0.16, y, u1 - u0, edge - 0.2, yaw); s.collide(x, z, y - 0.16, y, u1 - u0, edge + 0.1, yaw, true, 'sio_deck');
  };
  const rail = (...points: Vec3[]) => s.rail(points, k.timber, { rails: 2, size: 0.08, height: 1 });
  for (let i = 0; i + 1 < floors.length; i++) {
    const [gx, , gz] = p(HEAD, outer), low = i ? floors[i] : groundAsl(gx, gz) + 0.02, next = floors[i + 1], mid = Math.max(low + 0.3, (low + next) / 2);
    // Where the ground falls away the lowest flight starts further along, so it never gets steep.
    const start = i ? HEAD : Math.max(HEAD, TURN + (mid - low) / 0.7);
    openStair(s, k.tread, k.timber, p(start, outer, low), p(TURN, outer, mid), 1, 0.19);
    openStair(s, k.tread, k.timber, p(TURN, inner, mid), p(HEAD, inner, next), 1, 0.19);
    landing(NEAR, TURN, mid); landing(HEAD, FAR, next);
    rail(p(start, edge, low), p(TURN, edge, mid), p(NEAR, edge, mid), p(NEAR, 0.2, mid));
    rail(p(TURN, (inner + outer) / 2, mid), p(HEAD, (inner + outer) / 2, next));
    rail(p(HEAD, edge, next), p(FAR, edge, next), p(FAR, 0.2, next));
    if (i + 2 === floors.length) rail(p(HEAD, (inner + outer) / 2, next), p(HEAD, edge, next));
    const [dx, , dz] = p((HEAD + FAR) / 2, 0.05); s.box(k.trim, dx, dz, next, next + 2.16, 1.1, 0.12, yaw); const [ex, , ez] = p((HEAD + FAR) / 2, 0.12); s.box(k.door, ex, ez, next + 0.01, next + 2.08, 0.95, 0.05, yaw);
  }
  const top = floors[floors.length - 1];
  for (const u of [NEAR, FAR]) { const [x, , z] = p(u, edge + 0.12); s.box(k.timber, x, z, groundAsl(x, z) - 0.4, u === NEAR ? top - 0.3 : top + 1, 0.18, 0.18, yaw, true); }
}

/** Community building on the quad: one tall storey under a broad dark gable with skylights and glazed ends. */
const lodge: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, unit: Unit = [699.2, 370.8, 23.5, 20.5], [x, z, w, d] = unit, at = frameOf(unit, YAW), base = baseOf(unit, YAW), eave = base + 3.5, rise = 4.6;
  const stucco = s.tone(0xe0d2b8), roof = s.pattern('shingle', 0x51463f), trim = m.plain(0x5a4334, 0.8), glass = coolGlass(m, 0x34454e, 0x8c8470), frame = m.plain(0x2f2c29, 0.6), stone = s.tone(0xb9b2a4);
  const ring = turned(x, z, w - 3, d - 3, YAW);
  s.walls(ring, eave, stucco, (e) => {
    const quad = Math.abs(along(e, ...flatten(at(-w / 2, 0))) - e.length / 2) < 1 && e.normal[0] < -0.8;
    return quad ? [{ u0: 2, u1: e.length - 2, y0: base + 0.05, y1: base + 2.9, cols: 9, rows: 2, frame, door: true }] : windows(e, { rows: [[base + 0.8, base + 2.6]], pitch: 3.9, width: 2.6, cols: 3, frame, end: 1.2 });
  }, { glass });
  s.pitched(roof, x, z, w, d, YAW, eave, rise, false, trim);
  for (const q of [-1, 1]) {
    // Glazed gable set back behind the roof edge, with the beams running on.
    const u = q * (w / 2 - 1.5), h = rise * (1 - 1.5 / (d / 2));
    s.faces(glass, [[at(u, -d / 2 + 1.5, eave), at(u, d / 2 - 1.5, eave), at(u, 0, eave + h)]]);
    for (const v of [-6, -3, 0, 3, 6]) s.beam(frame, at(u + q * 0.05, v, eave), at(u + q * 0.05, v, eave + h * (1 - Math.abs(v) / (d / 2 - 1.5))), 0.12);
    for (const v of [-9.6, -6, -2.6, 0, 2.6, 6, 9.6]) { const y = eave + rise * (1 - Math.abs(v) / (d / 2)) - 0.3; s.beam(trim, at(u - q, v, y), at(q * (w / 2 + 1), v, y), 0.16, 0.3); }
    for (const v of [-5.2, 5.2]) { const [px, , pz] = at(q * (w / 2 - 0.3), v); s.box(trim, px, pz, groundAsl(px, pz) - 0.4, eave + rise * (1 - 5.2 / (d / 2)) - 0.3, 0.3, 0.3, YAW, true); }
  }
  // Two banks of skylights either side of the ridge.
  for (const side of [-1, 1]) for (const u of [-1.6, 0, 1.6]) for (const v of [2.2, 4]) {
    const y = (r: number) => eave + rise * (1 - r / (d / 2)) + 0.12, loop = [at(u - 0.7, side * v, y(v)), at(u + 0.7, side * v, y(v)), at(u + 0.7, side * (v + 1.5), y(v + 1.5)), at(u - 0.7, side * (v + 1.5), y(v + 1.5))];
    s.slab(glass, loop, 0.12, m.plain(0xd9d9d3, 0.5));
  }
  const west = wallAt(ring, ...flatten(at(-w / 2, 0)));
  doors(s, frame, glass, west, west.length / 2, base, 2.2, 2.4, 0.02);
  const [tx, , tz] = point(west, west.length / 2, 0, 0.12);
  s.text('The Lodge', tx, base + 3.2, tz, west.yaw, 0.5, '#4b392c', '600 100px Georgia, serif');
  // Lodge Quad: a sunk square in scored paving, with pale tables along the west edge.
  s.drape(s.tone(0xb9b2a4), turned(677, 361.4, 8.4, 8.4, YAW), 0.05); s.drape(stone, turned(677, 361.4, 7.6, 7.6, YAW), 0.06);
  const white = m.plain(0xeeece5, 0.6), steel = m.plain(0x8f9698, 0.45, 0.5), blue = m.plain(0x3a7fc0, 0.85);
  for (const [i, [px, pz]] of ([[664.6, 352.6], [667.8, 354.2], [663.2, 357.4], [666.6, 359], [661.6, 365], [665, 366.4]] as const).entries()) picnic(s, { top: white, leg: steel }, px, pz, { cloth: i === 3 ? blue : undefined, turn: i });
  return s.finish();
};

/** Foodworx: a small brown-roofed cafe with a stepped roof, blue awning and umbrellas. */
const foodworx: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, unit: Unit = [676, 261.2, 14.6, 13.4], [x, z, w, d] = unit, at = frameOf(unit, YAW), base = baseOf(unit, YAW), eave = base + 3;
  const ring = context.rings[0].map(([px, pz]): PlanPoint => [px + context.origin.x, pz + context.origin.z]);
  const siding = s.pattern('boardsV', 0x9b7a5a), roof = s.pattern('shingle', 0x7a5643), trim = m.plain(0x4c3a2e, 0.8), glass = coolGlass(m, 0x34454e, 0x8c8470), frame = m.plain(0x2f2c29, 0.6), blue = m.plain(0x2f74bd, 0.8), metal = m.plain(0xb9bdbb, 0.5, 0.4), pale = m.plain(0xe7e4da, 0.6);
  s.walls(ring, eave, siding, (e) => e.length < 2.4 ? [] : windows(e, { rows: [[base + 0.85, base + 2.35]], pitch: 2.6, width: 1.8, cols: 2, frame, end: 0.5 }), { glass });
  s.prism(roof, offsetRing(orientRing(ring), 0.75), eave, eave + 0.22);
  s.pitched(roof, x, z, w + 1.6, d + 0.6, YAW, eave + 0.2, 1.5, true, trim);
  s.pitched(roof, ...flatten(at(-1.4, -0.4)), 8.6, 7.2, YAW, eave + 1.05, 1.5, false, trim, siding);
  unit2(at(1.4, 1.2), eave + 1.7);
  const south = wallAt(ring, 672, 268.9), west = wallAt(ring, 672, 255.2), mid = south.length / 2, [gx, , gz] = point(south, mid, 0, 1), g = groundAsl(gx, gz);
  s.onEdge(siding, south, 0.1, south.length - 0.1, g - 0.3, eave, 0, 0.03); doors(s, frame, glass, south, mid, g + 0.02, 1.9, 2.3, 0.03);
  s.slab(blue, [point(south, 0, g + 3, 0), point(south, south.length, g + 3, 0), point(south, south.length, g + 2.55, 1.5), point(south, 0, g + 2.55, 1.5)], 0.06);
  const [tx, , tz] = point(south, mid, 0, 1.53); s.text('Foodworx', tx, g + 2.45, tz, south.yaw, 0.34, '#f3f1ea');
  const [wx, , wz] = point(west, west.length / 2, 0, 0.12); s.text('Foodworx', wx, eave - 0.35, wz, west.yaw, 0.42, '#f0e7d4');
  // Patio on the west side.
  s.drape(s.tone(0xc2bbac), [[656.6, 248.4], [664.6, 247.6], [668, 253.4], [666.2, 262], [660.4, 264.6], [656.4, 260]], 0.05);
  for (const [px, pz, open] of [[661.4, 252.4, 1], [662.4, 256.4, 1], [660, 260.4, 0], [677, 273.4, 1]] as const) picnic(s, { top: pale, leg: metal }, px, pz, { cloth: open ? blue : undefined });
  return s.finish();
  function unit2([ux, , uz]: Vec3, y: number) { roofUnit(s, pale, metal, ux, uz, y, 1.5, 1.2, 1, YAW); }
};

/** Pepper Canyon Market: a long single gable with a glazed shop front under a porch. */
const market: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, unit: Unit = [624.4, 222.4, 25.6, 11.5], [x, z, w, d] = unit, at = frameOf(unit, YAW), base = baseOf(unit, YAW), eave = base + 2.9;
  const stucco = s.tone(0xe3d6bd), roof = s.pattern('shingle', 0x7a5643), trim = m.plain(0x5a4334, 0.8), glass = coolGlass(m, 0x34454e, 0x8c8470), frame = m.plain(0x2f2c29, 0.6), green = m.plain(0x3f6b4f, 0.8), louvre = m.plain(0x8b8f8d, 0.6, 0.3), slab = s.tone(0xbcb5a7);
  const ring = turned(x, z, w - 1.4, d - 1.8, YAW), north = wallAt(ring, ...flatten(at(0, -d / 2))), south = wallAt(ring, ...flatten(at(0, d / 2)));
  const [nx, , nz] = at(5.9, -d / 2 + 0.6), g = groundAsl(nx, nz), u = along(north, nx, nz);
  s.walls(ring, eave, stucco, (e) => e.length < 14 ? [{ u0: e.length / 2 - 1.1, u1: e.length / 2 + 1.1, y0: base + 1, y1: base + 2.2, cols: 2, frame }]
    : e.normal[1] < 0 ? [u - 6, u - 3, u + 3].map((q): Opening => ({ u0: q - 1.25, u1: q + 1.25, y0: g + 0.5, y1: g + 2.5, cols: 2, frame, door: true })) : windows(e, { rows: [[base + 1.3, base + 2.2]], pitch: 4.2, width: 1.5, cols: 2, frame }), { glass });
  s.pitched(roof, x, z, w, d, YAW, eave + 0.1, 2, false, trim, stucco);
  for (const q of [-1, 1]) for (const v of [-0.44, -0.2, 0, 0.2, 0.44]) s.box(trim, ...flatten(at(q * (w / 2 + 0.1), v * d)), eave - 0.05 + 2 * (1 - Math.abs(v) * 2), eave + 0.14 + 2 * (1 - Math.abs(v) * 2), 0.9, 0.12, YAW);
  doors(s, frame, glass, north, u, g + 0.02, 2, 2.3, 0.03);
  s.slab(green, [point(north, u - 8, g + 3.05, 0), point(north, u + 5, g + 3.05, 0), point(north, u + 5, g + 2.6, 1.7), point(north, u - 8, g + 2.6, 1.7)], 0.07, trim);
  for (const q of [-7.8, -3.5, 2, 4.8]) { const [px, , pz] = point(north, u + q, 0, 1.6); s.box(trim, px, pz, groundAsl(px, pz) - 0.3, g + 2.58, 0.14, 0.14, YAW, true); }
  const [tx, , tz] = point(north, u - 1.5, 0, 1.74); s.text('Pepper Canyon Market', tx, g + 2.42, tz, north.yaw, 0.34, '#f3f1ea');
  s.drape(slab, [at(-3.4, -d / 2 - 1.6), at(12, -d / 2 - 1.6), at(12, -d / 2 + 0.9), at(-3.4, -d / 2 + 0.9)].map(flatten), 0.05);
  // Delivery doors at the back.
  for (const q of [4, 7]) { const [px, , pz] = point(south, q, 0, 0.8), y = groundAsl(px, pz); s.onEdge(trim, south, q - 0.7, q + 0.7, y - 0.1, y + 2.25, 0, 0.05); s.onEdge(louvre, south, q - 0.6, q + 0.6, y, y + 2.15, 0.04, 0.04); }
  return s.finish();
};

const flatten = ([x, , z]: Vec3): [number, number] => [x, z];

/** Long white portable beside the station loop. */
const trailer: FacadeBuilder = (context) => {
  const s = Site.facade(context), wall = s.pattern('seam', 0xd8d6cd), roof = context.materials.plain(0xe9e8e3, 0.9), frame = context.materials.plain(0x4b4f52, 0.6);
  const ring = turned(568.2, 280, 19, 8, -0.75), top = Math.max(...ring.map(([x, z]) => groundAsl(x, z))) + 3.4;
  s.walls(ring, top, wall, (e) => windows(e, { rows: [[top - 2.2, top - 1.1]], pitch: 3.6, width: 1.4, cols: 2, frame }), { glass: coolGlass(context.materials, 0x27333a) });
  s.flatRoof(ring, top, roof, roof, 0.15);
  return s.finish();
};

export const apartments: Record<string, FacadeBuilder> = {
  ...Object.fromEntries(Object.entries(PLANS).map(([id, plan]) => [id, cluster(plan)])),
  osm_lodge_585280407: lodge,
  osm_foodworx_31839265: foodworx,
  osm_pepper_canyon_market_31841315: market,
  osm_bldg_31841184: trailer,
  osm_bldg_1075921973: courtHall,
  osm_bldg_31807415: roadsideCommons,
};
