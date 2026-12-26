import { sampleElevation } from '../../terrain';
import { raise, Skin, slab, type Mass, type Style } from './mass';

/**
 * Estancia La Jolla: cream stucco ranges round two gardens. Red barrel tile runs up from the eaves to a rim, and
 * the flat roof with its plant sits in a well behind it. Levels come from the 2014 lidar.
 */
const cream: Style = {
  wall: 0xecdcbc, trim: 0x6a4a33, frame: 0x4f3a2b, roof: 0xa65f47, roofing: 'tile', storey: 2.75, overhang: 0.7, first: -4.5,
  windows: [{ w: 1.7, h: 2, sill: 0.1, panes: 2 }, { w: 1.2, h: 1.35, sill: 0.85, panes: 2 }], pitch: 3.5,
};
const range = (x0: number, z0: number, x1: number, z1: number, rim: number, well: number, inset = 4.2): Mass => ({ ...slab(x0, z0, x1, z1, rim - inset * 0.42), roof: 'skirt', rise: inset * 0.42, inset, well });

export function estancia(skin: Skin) {
  const rooms: Mass[] = [
    range(-680, -487, -632, -463.5, 5.8, 4.6), range(-690.5, -471, -668, -446, 5.8, 4.6), { ...slab(-678, -449, -668.5, -435, 4.9), d: 9.5, w: 14, turn: Math.PI / 2, rise: 1.6, roof: 'gable' },
    range(-647, -469, -628, -440, 5.8, 4.6), range(-714, -449, -689, -393, 5.8, 4.6), range(-658.5, -440.5, -635, -393.5, 5.8, 4.7),
  ];
  raise(skin, rooms, cream, -4.5, [], 7);
  const public_: Mass[] = [range(-703.7, -393, -640, -359, 6.1, 5.5, 5), range(-664, -372, -625, -309, 6.6, 6, 5), { ...slab(-688, -362, -672, -355.5, 4.4), rise: 1, roof: 'gable' }];
  raise(skin, public_, { ...cream, first: 1.2, storey: 3.3, pitch: 4.6, windows: [{ w: 2.2, h: 2.4, sill: 0.1, panes: 2 }] }, 1.2, [{ x: -680, z: -355.5, w: 2.6, h: 2.5, color: 0x5a3b28 }], 8);
  // Lobby barn: old brick under a dark tile gable, with a deep porch to the drive.
  const brick: Style = { ...cream, wall: 0xa9674d, siding: 'stucco', roof: 0x7d5747, first: undefined, storey: 3.4, windows: [{ w: 1.8, h: 2.1, sill: 0.3, panes: 2 }] };
  const barn: Mass = { x: -700.5, z: -333, w: 44, d: 10.6, turn: Math.PI / 2, top: 4.5, rise: 2.4, roof: 'gable' };
  raise(skin, [barn], brick, 1.35, [{ x: -695.2, z: -333, w: 2.6, h: 2.6, color: 0x4c3323 }], 9);
  const y = sampleElevation(-693, -333);
  skin.face('tile', 0x7d5747, [-692.2, 3.75, -319], [-692.2, 3.75, -347], [-695.4, 4.6, -347], [-695.4, 4.6, -319]);
  skin.box('paint', 0x5a3f2c, -692.4, -333, 3.4, 3.68, 0.24, 28);
  for (let i = 0; i <= 7; i++) skin.box('paint', 0x5a3f2c, -692.4, -346.8 + i * 3.94, y - 0.4, 3.4, 0.26, 0.26);
  // Conference wing, spa and garden pavilions.
  raise(skin, [range(-745, -309, -703, -272, 5.9, 5.3, 5)], { ...cream, first: 0.8, storey: 3.6 }, 0.8, [], 10);
  raise(skin, [range(-710.3, -531, -690, -501, 2.75, 2.2, 3.6)], { ...cream, first: -1.3, storey: 2.6 }, -1.3, [{ x: -700, z: -501, w: 2, h: 2.2, color: 0x5a3b28 }], 11);
  raise(skin, [slab(-737.6, -355.5, -718.2, -341.7, 3.7)], { ...cream, roof: 0xe6e3da, first: 0.8, storey: 2.9, trim: 0xe9dcc0 }, 0.8, [], 12);
  raise(skin, [{ x: -739.3, z: -333.7, w: 13, d: 6.9, turn: Math.PI / 2, top: 3.4, rise: 1.3, roof: 'hip' }], { ...cream, first: 0.8, storey: 2.7 }, 0.8, [], 13);
  // Cupola chimneys over the public rooms.
  for (const [x, z, top] of [[-683.5, -364, 8.2], [-679, -364, 8.2], [-700.5, -345, 8.3]]) { skin.box('stucco', 0xecdcbc, x, z, top - 4, top, 1.3, 0.9); skin.box('tile', 0xa65f47, x, z, top + 0.35, top + 0.5, 1.7, 1.3); for (const k of [-0.5, 0.5]) skin.box('stucco', 0xecdcbc, x + k, z, top, top + 0.35, 0.25, 0.8); }
  // Pool court: canvas cabanas round the water.
  for (const [x, z] of [[-712.5, -489], [-712.5, -481], [-712.5, -473.5], [-704, -492.5], [-696, -492.5], [-704, -470], [-696, -470]] as const) {
    const g = sampleElevation(x, z);
    skin.box('paint', 0xe4d3b0, x, z, g + 2.4, g + 2.52, 4, 4);
    for (const i of [-1, 1]) for (const j of [-1, 1]) skin.box('paint', 0x6a4a33, x + i * 1.85, z + j * 1.85, g - 0.3, g + 2.4, 0.12, 0.12);
    skin.box('paint', 0xf0ebdf, x, z, g + 0.05, g + 0.45, 1.8, 2);
  }
  // Tiled fountain at the head of the long lawn.
  const g = sampleElevation(-674, -431);
  skin.drum('stucco', 0xd9c9a8, -674, -431, g - 0.3, g + 0.55, 1.9); skin.drum('paint', 0x3f8090, -674, -431, g, g + 0.58, 1.6); skin.drum('stucco', 0xd9c9a8, -674, -431, g, g + 1.5, 0.3, 10); skin.drum('stucco', 0xd9c9a8, -674, -431, g + 1.4, g + 1.6, 0.85);
  skin.collide(-674, -431, g - 0.3, g + 0.6, 3.4, 3.4);
}

export const ESTANCIA_IDS = ['osm_estancia_la_jolla_hotel_spa_111780341', 'osm_bldg_111780343', 'osm_bldg_111780347', 'osm_bldg_111780337', 'osm_bldg_111780339', 'osm_bldg_111780340'];
