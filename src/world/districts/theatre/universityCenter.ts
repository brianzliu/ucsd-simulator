import { orientRing, type FacadeBuilder } from '../facadeKit';
import { clumps, doors, leaf, planter, point, repeat, sconce, unit, UP, wallAt } from '../central/shell';
import { coolGlass } from '../pepperCanyon/shared';
import { groundAsl, offsetRing, Site, turned, type Vec3 } from '../sio/kit';

const YAW = 0.16;

function kit(s: Site) {
  const { m } = s;
  return {
    siding: s.pattern('boardsV', 0x94704f), timber: m.plain(0x4d382b, 0.8), post: m.plain(0xa8836c, 0.8), shingle: s.pattern('shingle', 0x77604f, 0.95), light: s.pattern('shingle', 0x937763, 0.95),
    glass: coolGlass(m, 0x34454e, 0x8c8470), frame: m.plain(0x2e2723, 0.6, 0.2), white: m.plain(0xe4e1d8, 0.8), deck: s.tone(0xd9d5ca), galv: m.plain(0xaeb2b1, 0.5, 0.4), paving: s.tone(0xbab3a5), lamp: m.plain(0xc6cacb, 0.35, 0.6),
  };
}
type Kit = ReturnType<typeof kit>;

/** Raised ventilator on a ridge: a small gabled box in the lighter shingle. */
const vent = (s: Site, k: Kit, x: number, z: number, w: number, d: number, y: number) => {
  s.box(k.timber, x, z, y - 1.1, y + 0.45, w - 0.2, d - 0.2, YAW);
  s.pitched(k.light, x, z, d + 0.1, w + 0.1, YAW + Math.PI / 2, y + 0.45, 0.35, false, k.timber, k.timber, 0.1);
};

/** Four posts carrying a crossed timber frame, as on every outer corner. */
function cornerFrame(s: Site, k: Kit, x: number, z: number, top: number, size = 1.9) {
  const c = Math.cos(YAW), q = Math.sin(YAW), at = (u: number, v: number, y: number): Vec3 => [x + u * c + v * q, y, z - u * q + v * c], h = size / 2, low = groundAsl(x, z);
  const corners = [[-h, -h], [h, -h], [h, h], [-h, h]] as const;
  corners.forEach(([u, v], i) => {
    const [px, , pz] = at(u, v, 0), [nu, nv] = corners[(i + 1) % 4];
    s.box(k.post, px, pz, groundAsl(px, pz) - 0.5, top, 0.17, 0.17, YAW, true);
    s.beam(k.post, at(u, v, top - 0.1), at(nu, nv, top - 0.1), 0.13, 0.22);
    s.beam(k.post, at(u, v, low + 1.05), at(nu, nv, low + 1.05), 0.08, 0.14);
  });
  for (const side of [-1, 1]) s.beam(k.post, at(-h, -h * side, top), at(h, h * side, top), 0.13, 0.18);
}

/** 409 University Center: three shingled bars round a plant deck, a south hall with skylights, and timber corner frames. */
export const university409: FacadeBuilder = (context) => {
  const s = Site.facade(context), k = kit(s), eave = UP - 0.6, S = Math.PI / 2 + YAW;
  const main = orientRing([[249.4, 219], [267, 216.1], [267.6, 219.6], [273.8, 218.6], [273.2, 215.1], [287, 212.8], [290.4, 234.6], [255.2, 240.4], [252.6, 238.6]]);
  const south = orientRing([[258.6, 241.6], [284.6, 237.4], [286.6, 250.4], [260.6, 254.6]]);
  for (const ring of [main, south]) {
    s.walls(ring, eave, k.siding, (e) => {
      if (e.length < 6) return [];
      const [gx, , gz] = point(e, e.length / 2, 0, 0.6), g = groundAsl(gx, gz);
      return repeat(0.8, e.length - 0.8, 3.1, 1.9, [g + 0.95, g + 2.6], { cols: 2, rows: 1, frame: k.frame });
    }, { glass: k.glass, depth: 0.22 });
    s.band(k.timber, ring, eave - 0.45, eave, 0, 0.1);
    s.band(k.timber, ring, eave - 0.12, eave + 0.1, 0.1, 0.55);
  }
  // Roofs: two long bars, the cross roof with its gabled entry bay, and the south hall.
  s.prism(k.deck, orientRing([[260.5, 217], [276, 214.6], [279.4, 236], [264, 238.6]]), eave - 0.1, eave + 0.1);
  s.pitched(k.shingle, 254.9, 227.6, 26, 13.4, S, eave, 3, false, k.timber, k.siding);
  s.pitched(k.shingle, 281.9, 223.6, 26, 13.4, S, eave, 3, false, k.timber, k.siding);
  s.pitched(k.shingle, 268.4, 226, 20, 11, YAW, eave + 0.05, 2.7, false, k.timber);
  s.walls(turned(264, 218, 6.2, 5.6, YAW), eave + 1.4, k.siding, () => [], { y0: eave - 0.4, solid: false });
  s.pitched(k.shingle, 264.2, 219.4, 9, 7, S, eave + 1.2, 1.2, false, k.timber, k.siding);
  s.pitched(k.shingle, 272.4, 246, 27.4, 14.4, YAW, eave, 3.1, false, k.timber, k.siding);
  for (const [x, z, w, d] of [[254.3, 218, 3, 3], [254.9, 223.6, 3, 5.4], [256.3, 232.5, 3, 5.4], [257.4, 238, 3, 2.8], [279.8, 214.6, 2.8, 2.8], [280.6, 220, 2.8, 5], [281.7, 228.6, 3, 5.4], [282.8, 234.6, 3, 2.8],
    [263.9, 227, 3, 2.8], [268.8, 226.2, 2.8, 2.8], [262.9, 248, 1.8, 2.8], [271.6, 246.6, 5.2, 2.8], [280.1, 245.2, 2.6, 2.8]] as const) vent(s, k, x, z, w, d, eave + 2.7);
  // Six skylights in the north slope of the south hall.
  const blue = s.m.plain(0x6f93b5, 0.15, 0.3), c = Math.cos(YAW), q = Math.sin(YAW);
  for (const u of [-7.2, -5, -2.5, -0.3, 2.2, 4.4]) {
    const at = (du: number, v: number): Vec3 => { const a = u + du, y = eave + 3.1 * (1 + v / 7.2) + 0.12; return [272.4 + a * c + v * q, y, 246 - a * q + v * c]; };
    s.slab(blue, [at(-0.95, -2), at(0.95, -2), at(0.95, -3.5), at(-0.95, -3.5)], 0.14, k.white);
  }
  // Plant on the deck between the bars.
  s.box(k.galv, 271, 233.4, eave, eave + 1, 9.6, 4, YAW); s.pitched(k.white, 271, 233.4, 10, 4.4, YAW, eave + 1, 0.3, false, k.white);
  unit(s, k.white, k.galv, 266.4, 238.6, eave + 0.1, 2.6, 1.6, 1.1, YAW); unit(s, k.white, k.galv, 271.6, 237.8, eave + 0.1, 2, 1.8, 1.2, YAW);
  for (const [x, z] of [[247.6, 217.6], [260, 213.4], [272.5, 211.4], [286.4, 210.9], [251.4, 242.4], [257.2, 243.9], [290.8, 235.8], [259.2, 256.2], [287.3, 252.4]] as const) cornerFrame(s, k, x, z, eave - 0.1);
  // Porch in the recess, under a pale flat roof.
  const front = wallAt(main, 270.7, 219.1), g = groundAsl(270.4, 217.6) + 0.02;
  doors(s, k.frame, k.glass, front, front.length / 2, g, 2.2, 2.35);
  s.box(k.deck, 270.4, 216.9, eave - 0.45, eave - 0.2, 6.1, 3.9, YAW);
  s.drape(k.paving, turned(270.2, 215.4, 6, 7, YAW), 0.05);
  const [tx, , tz] = point(wallAt(main, 264, 216.6), 14.4, eave - 0.85, 0.06);
  s.text('409 University Center', tx, eave - 0.85, tz, wallAt(main, 264, 216.6).yaw, 0.42, '#eadfc9', '600 100px Georgia, serif');
  // Service doors and lean-to stores on the lane, side doors to the south hall.
  const east = wallAt(main, 288.8, 224), hall = wallAt(south, 285.6, 244), rear = wallAt(south, 272, 252.6);
  for (const [x, z, d] of [[288.6, 217.4, 3.6], [290.2, 229.2, 3.4]] as const) { const y = groundAsl(x + 1, z); s.box(k.siding, x, z, y - 0.4, y + 2.2, 1.7, d, YAW, true); s.box(k.light, x + 0.05, z, y + 2.2, y + 2.34, 2.1, d + 0.4, YAW); }
  for (const [e, u] of [[east, east.length / 2], [hall, hall.length / 2], [rear, 6], [rear, rear.length - 6]] as const) {
    const [x, , z] = point(e, u, 0, 0.8);
    s.onEdge(k.siding, e, u - 1.1, u + 1.1, groundAsl(x, z) - 0.2, eave - 0.45, 0, 0.03);
    leaf(s, k.timber, k.post, e, u, groundAsl(x, z), 1.05, 2.15, 0.03); sconce(s, k.lamp, e, u + 0.95, groundAsl(x, z) + 1.9);
  }
  // Deep pale eave over the south walk.
  s.onEdge(k.deck, rear, 0, rear.length - 9, eave - 0.3, eave - 0.1, 0, 2.6);
  for (let u = 0.3; u < rear.length - 9; u += 4) { const [x, , z] = point(rear, u, 0, 2.4); s.box(k.post, x, z, groundAsl(x, z) - 0.4, eave - 0.3, 0.16, 0.16, YAW, true); }
  return s.finish();
};

/** 965 University Center: a flat white pavilion with a shingled pyramid under a glass lantern, a smaller one, and trellised eaves. */
export const university965: FacadeBuilder = (context) => {
  const s = Site.facade(context), k = kit(s), { m } = s, top = UP - 3.1, turn = 0.13;
  const ring = orientRing([[263, 429], [280.6, 426], [279.5, 417.4], [295.2, 415], [298, 433.2], [291.6, 436.6], [284.6, 437.6], [284, 434.8], [264.6, 437.6]]);
  const stucco = s.tone(0xe2dfd6), green = [m.plain(0x4f6d2d, 1), m.plain(0x6f9139, 1)] as const, soil = m.plain(0x4c3d30, 1);
  const south = wallAt(ring, 291, 436.8), porch = wallAt(ring, 274, 436.2), north = wallAt(ring, 272, 427.4);
  s.walls(ring, top - 0.25, stucco, (e) => {
    if (e.length < 4) return [];
    const [x, , z] = point(e, e.length / 2, 0, 0.6), g = groundAsl(x, z), wide = { cols: 2, frame: k.frame };
    if (e === south) return [];
    return repeat(0.9, e.length - 0.9, 3, 1.9, [g + 0.85, g + 2.3], wide);
  }, { glass: k.glass });
  const roof = offsetRing(ring, 0.8);
  s.prism(k.white, roof, top - 0.32, top);
  s.prism(k.deck, offsetRing(roof, -0.3), top, top + 0.03);
  s.band(k.timber, roof, top - 0.34, top - 0.1, 0, 0.05);
  // Pyramids; the larger one ends in a square glass lantern.
  const pyramid = (x: number, z: number, w: number, y: number, rise: number, cap: number) => {
    const c = Math.cos(turn), q = Math.sin(turn), at = (r: number, i: number, h: number): Vec3 => { const u = [-r, r, r, -r][i % 4], v = [r, r, -r, -r][i % 4]; return [x + u * c + v * q, h, z - u * q + v * c]; };
    s.box(stucco, x, z, y - 0.1, y + 0.35, w - 0.5, w - 0.5, turn);
    for (let i = 0; i < 4; i++) s.slab(k.shingle, cap ? [at(w / 2, i, y + 0.35), at(w / 2, i + 1, y + 0.35), at(cap, i + 1, y + rise), at(cap, i, y + rise)] : [at(w / 2, i, y + 0.35), at(w / 2, i + 1, y + 0.35), [x, y + rise, z]], 0.16, k.timber);
    if (!cap) return;
    s.box(k.glass, x, z, y + rise - 0.2, y + rise + 0.75, cap * 2 - 0.1, cap * 2 - 0.1, turn);
    for (let i = 0; i < 4; i++) {
      s.beam(k.frame, at(cap, i, y + rise - 0.1), at(cap, i, y + rise + 0.75), 0.1); s.beam(k.frame, at(cap, i, y + rise + 0.75), at(cap, i + 1, y + rise + 0.75), 0.1);
      s.slab(k.glass, [at(cap, i, y + rise + 0.75), at(cap, i + 1, y + rise + 0.75), [x, y + rise + 1.5, z]], 0.05, k.frame); s.beam(k.frame, at(cap, i, y + rise + 0.78), [x, y + rise + 1.53, z], 0.08);
    }
  };
  pyramid(287.4, 429.9, 10, top, 2.9, 1.35);
  pyramid(269.6, 432.8, 5.2, top, 1.9, 0);
  s.box(k.galv, 276.1, 435.6, top, top + 0.5, 2.4, 3.6, turn);
  // Trellises along the north and south walls of the west wing.
  for (const [e, reach] of [[north, 1.7], [porch, 1.8]] as const) {
    const n = Math.round(e.length / 1.1);
    for (let i = 0; i <= n; i++) s.onEdge(k.timber, e, e.length * i / n - 0.05, e.length * i / n + 0.05, top - 0.3, top - 0.12, 0.8, reach);
    for (const out of [1.3, 1.9, 2.4]) s.onEdge(k.timber, e, 0, e.length, top - 0.42, top - 0.3, out, 0.08);
    for (let u = 0.2; u <= e.length; u += (e.length - 0.4) / 4) { const [x, , z] = point(e, u, 0, 2.35); s.box(k.timber, x, z, groundAsl(x, z) - 0.4, top - 0.4, 0.13, 0.13, turn, true); }
  }
  // Glazed entrance at the south, a brick walk and hedges.
  const [gx, , gz] = point(south, south.length / 2, 0, 1), g = groundAsl(gx, gz);
  s.onEdge(k.frame, south, south.length / 2 - 2.1, south.length / 2 + 2.1, g - 0.3, g + 2.6, 0, 0.05);
  for (const side of [-1.62, 1.62]) s.onEdge(k.glass, south, south.length / 2 + side - 0.4, south.length / 2 + side + 0.4, g + 0.2, g + 2.5, 0.05, 0.04);
  doors(s, k.frame, k.glass, south, south.length / 2, g + 0.02, 2, 2.4, 0.05);
  s.path(s.pattern('block', 0xa9775c), [[gx, gz - 0.7], [gx + 0.45, gz + 2.7]], 2.4, 0.06);
  const [tx, , tz] = point(south, south.length - 0.75, 0, 0.06);
  s.text('965', tx, g + 2.1, tz, south.yaw, 0.45, '#46494b');
  planter(s, k.paving, soil, green, 286.4, 439.6, 3.4, 1.2, turn);
  clumps(s, green, 14, 1.3, (u, v) => { const x = 275 + u, z = 441.4 - u * 0.13 + v; return [x, groundAsl(x, z), z]; }, 0.75);
  const rear = wallAt(ring, 287, 416.2), [rx, , rz] = point(rear, 2.4, 0, 0.8);
  s.onEdge(stucco, rear, 1.5, 3.3, groundAsl(rx, rz) - 0.2, top - 0.3, 0, 0.03);
  leaf(s, k.timber, k.white, rear, 2.4, groundAsl(rx, rz), 1.05, 2.1, 0.03);
  return s.finish();
};
