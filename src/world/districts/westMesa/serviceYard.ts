import { sampleElevation } from '../../terrain';
import { raise, Skin, slab, type Doorway, type Mass, type Style } from './mass';

/** Environmental Management, the campus shops, Fleet Services and the greenhouses, from the 2014 lidar and the aerial. */
const PALE = 0xcdc6b8, SOLAR = 0x2b3038;
const shop: Style = { wall: PALE, trim: 0xdcd6ca, frame: 0x50585c, roof: 0xb7b0a2, roofing: 'paint', storey: 4.2, windows: [{ w: 2.2, h: 1.6, sill: 1.1, panes: 2 }], pitch: 4.8, parapet: 0.5 };
const blank: Style = { ...shop, windows: [] };

/** Rows of tilted panels along x, leaving a walkway each dozen metres. */
function solar(skin: Skin, x0: number, z0: number, x1: number, z1: number, y: number, pitch = 1.9) {
  for (let z = z0; z < z1; z += pitch) {
    if ((z - z0) % 14 > 11.8) continue;
    skin.face('paint', SOLAR, [x0, y + 0.18, z + 1.45], [x1, y + 0.18, z + 1.45], [x1, y + 0.5, z], [x0, y + 0.5, z]);
    skin.face('paint', 0x777a7a, [x1, y + 0.05, z], [x0, y + 0.05, z], [x0, y + 0.5, z], [x1, y + 0.5, z]);
  }
}
const rollup = (x: number, z: number, w = 4, h = 3.8): Doorway => ({ x, z, w, h, garage: true, color: 0xb9bdbb });

export function serviceYard(skin: Skin) {
  // Long offices on the west walk: glass fronts to the road, concrete stair drums at their ends.
  const bars: readonly (readonly [z0: number, z1: number, roof: number, ground: number, drums: number[], x: number])[] = [
    [-316, -254, -8.85, -13, [-257], 735], [-241.5, -178.5, -7.65, -12, [-238, -181], 735], [-167.5, -103.5, -6.48, -11.3, [-163], 736]];
  for (const [z0, z1, roof, ground, drums, x] of bars) {
    const front = [-0.28, 0, 0.3].map((k): Doorway => ({ x, z: (z0 + z1) / 2 + k * (z1 - z0), w: 1.9, h: 2.4, color: 0x55707c }));
    raise(skin, [slab(x, z0, x + 12.4, z1, roof)], shop, ground, front, z0);
    solar(skin, x + 1, z0 + 9, x + 11.4, z1 - 9, roof);
    for (const z of drums) { skin.drum('stucco', 0xd5cfc2, x + 6.4, z, roof - 0.5, roof + 1.5, 3.4); }
    // Yellow shade frames stand along the walk.
    for (let z = z0 + 5; z < z1 - 3; z += 9) {
      const y = sampleElevation(x - 1.8, z);
      for (const k of [0, 3]) skin.box('paint', 0xd8ab35, x - 2.4, z + k, y - 0.3, y + 2.7, 0.12, 0.12);
      skin.box('paint', 0xd8ab35, x - 1.3, z + 1.5, y + 2.7, y + 2.8, 2.6, 3.4);
    }
  }
  const all: Mass[] = [slab(749, -335, 802, -314, -7.9), slab(749, -344, 802, -335, -8.8), slab(736, -345, 747.5, -338, -8.8), slab(732, -349.5, 747.5, -334, -10.4), slab(750, -271, 766.5, -253, -8.3)];
  raise(skin, all, shop, -13.8, [rollup(757, -314), rollup(766, -314), rollup(784, -314), rollup(793, -314), { x: 736, z: -334, w: 2, h: 2.3, color: 0x55707c }], 11);
  solar(skin, 758, -331, 772, -317, -7.9); solar(skin, 787, -331, 800, -317, -7.9);
  skin.box('glass', 0, 779, -318, -7.9, -7.2, 13, 5);
  for (let i = 0; i < 6; i++) skin.box('paint', 0xd9dbd8, 754 + i * 8.4, -339.6, -8.8, -7.2, 4.6, 3);
  skin.box('paint', 0xe2e2dd, 758, -262, -8.3, -6.7, 5, 5);
  // Main shops: a tall shed with a lean-to of plant rooms to the west and roller doors on the yard.
  for (const [z0, z1, seed] of [[-247, -179, 21], [-166, -148, 22]] as const) {
    const tall = slab(758, z0, 783, z1, -4.5), lean = slab(751, z0, 758, z1, -7.85), pair = [tall, lean], doors: Doorway[] = [];
    for (let z = z0 + 5; z < z1 - 2; z += 8.2) doors.push(rollup(783, z));
    raise(skin, [tall], { ...shop, storey: 8, windows: [{ w: 3, h: 1.1, sill: 5.6, panes: 3 }] }, -12.3, doors, seed, pair);
    raise(skin, [lean], shop, -11.8, [], seed + 1, pair);
    solar(skin, 759.5, z0 + 2, 781.5, z1 - 2, -4.5);
    for (let z = z0 + 3; z < z1 - 3; z += 7) skin.box('paint', 0xcfd2cf, 754.6, z, -7.85, -6.7, 2.6, 3.2);
  }
  raise(skin, [slab(748.6, -140, 761.5, -103.6, -6.2)], shop, -11.2, [{ x: 761.5, z: -120, w: 2, h: 2.4, color: 0x55707c }], 31);
  for (const z of [-134, -126, -118]) skin.box('paint', 0xc5c9c8, 755, z, -6.2, -4.3, 6, 4.4);
  // South building: a long bar with its corners cut to follow the road.
  const south: Mass[] = [slab(742, -98, 802, -88, -6.03), slab(747, -88.4, 802, -80, -6.03), slab(753, -80.4, 796, -76, -6.03), slab(764, -76.4, 786, -73.2, -6.03), slab(801.6, -97, 810, -89, -6.45)];
  raise(skin, south, shop, -10.8, [rollup(770, -98), rollup(781, -98), rollup(792, -98), { x: 742, z: -93, w: 2, h: 2.4, color: 0x55707c }], 41);
  solar(skin, 782, -95, 800, -82, -6.03); solar(skin, 750, -87, 771, -77.5, -6.03);
  raise(skin, [slab(740.5, -96, 779, -90, -4.7, -6.2)], blank, -6.1, [], 42);
  // Fleet garage with two raised solar racks, and the mail store.
  raise(skin, [slab(787.5, -286.3, 813.2, -264.8, -5.2)], { ...shop, storey: 8.2, windows: [{ w: 3, h: 1.2, sill: 5.4, panes: 3 }] }, -13.35, [...[0, 1, 2, 3].map((i) => rollup(791 + i * 6.2, -264.8, 4.6, 4.6)), { x: 787.5, z: -282.1, w: 1.8, h: 2.4, color: 0x55707c }], 51);
  for (const z of [-282.4, -270.6]) { skin.box('paint', SOLAR, 800.3, z, -3.75, -3.6, 21.5, 5); for (const x of [791, 800, 810]) skin.box('paint', 0x8f9493, x, z, -5.2, -3.75, 0.2, 3.6); }
  raise(skin, [slab(786.5, -248, 818, -241.2, -9.23)], shop, -13, [], 52);
  // Switch station: a grey standing-seam roof with a low pitch over open steel.
  const station: Mass = { x: 729, z: -65.3, w: 32, d: 13.4, turn: 0.576, top: -3.4, rise: 1.5, roof: 'gable' };
  raise(skin, [station], { ...blank, wall: 0xa9adab, siding: 'boards', roof: 0x9aa1a5, roofing: 'seam', trim: 0x767d80, overhang: 1 }, sampleElevation(729, -65), [rollup(738, -51.7), rollup(732, -55.8)], 61);
  // Vehicle court behind a wall, and the white tented workshop beside it.
  const y = sampleElevation(751, -370);
  for (const [x, z, w, d] of [[751, -379.4, 24, 0.3], [739.2, -370, 0.3, 18.5], [762.8, -370, 0.3, 18.5], [743.5, -360.9, 8.6, 0.3]]) { skin.box('stucco', PALE, x, z, y - 1, y + 2.4, w, d); skin.collide(x, z, y - 1, y + 2.4, w, d); }
  raise(skin, [{ x: 784.5, z: -369, w: 28.6, d: 17.6, turn: 0, top: -9.6, rise: 1.7, roof: 'gable' }], { ...blank, wall: 0xe9e8e3, roof: 0xf2f1ec, roofing: 'paint', trim: 0xd7d6d1, overhang: 0.25 }, -14.55, [rollup(799, -369), rollup(778, -360.2), rollup(791, -360.2)], 62);
  for (const [x, z] of [[716, -504], [734, -504], [716, -482], [734, -482]] as const) greenhouse(skin, x, z);
  // Raceway tanks beside the greenhouses.
  for (const x of [698.3, 702.8]) { const g = sampleElevation(x, -504); skin.box('paint', 0xc7ccc8, x, -504, g - 0.2, g + 0.8, 2.6, 12.5); skin.box('paint', 0x4f7a5a, x, -504, g + 0.7, g + 0.82, 2.2, 12); skin.collide(x, -504, g, g + 0.8, 2.6, 12.5); }
}

/** Twin-gabled glasshouse with a shade screen drawn half way up. */
function greenhouse(skin: Skin, x: number, z: number) {
  const g = sampleElevation(x, z), w = 11, d = 17.6, eave = g + 3, frame = 0xdfe5e2;
  for (const k of [-1, 1]) {
    const cx = x + k * w / 4, half = w / 4;
    for (const e of [-1, 1]) {
      const a = [cx + e * half, eave], ridge = [cx, eave + 1.3], z0 = z - e * d / 2, z1 = z + e * d / 2;
      skin.face('paint', k < 0 ? 0x8fa39a : 0xb7c6c0, [a[0], a[1], z1], [a[0], a[1], z0], [ridge[0], ridge[1], z0], [ridge[0], ridge[1], z1]);
      skin.face('paint', 0xb7c6c0, [cx - e * half, eave, z + e * d / 2], [cx + e * half, eave, z + e * d / 2], [cx, eave + 1.3, z + e * d / 2]);
    }
  }
  skin.box('glass', 0, x, z, g - 0.4, eave, w - 0.1, d - 0.1);
  skin.box('stucco', 0xc9c4b8, x, z, g - 0.6, g + 0.7, w, d);
  for (let i = 0; i <= 8; i++) for (const e of [-1, 1]) skin.box('paint', frame, x + e * w / 2, z - d / 2 + d * i / 8, g, eave, 0.08, 0.08);
  for (let i = 0; i <= 5; i++) for (const e of [-1, 1]) skin.box('paint', frame, x - w / 2 + w * i / 5, z + e * d / 2, g, eave, 0.08, 0.08);
  skin.collide(x, z, g - 0.5, eave + 0.8, w, d);
}

export const YARD_IDS = ['osm_environmental_management_facility_31841960', 'osm_electric_shop_31842784', 'osm_csc_fleet_services_31810081', 'osm_transit_operations_trailer_31839670', 'osm_i_5_switch_station_913007447',
  'osm_bldg_818618823', 'osm_greenhouse_4_444171229', 'osm_bldg_444171236'];
