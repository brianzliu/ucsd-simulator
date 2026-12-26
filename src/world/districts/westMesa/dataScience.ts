import type { FacadeBuilder } from '../facadeKit';
import { block, box4, edgeNear, entrance, faces, on, pane, up, type Ring, type WallLook } from '../north/kit';
import { Site } from '../sio/kit';

/** Walls of the mapped footprint without the two one-storey ledges beside the court. */
const RING: Ring = [[356.6, 31.4], [351, 31.4], [351, 36], [349.8, 36], [349.8, 56.4], [346.8, 56.5], [346.8, 74.2], [348.2, 74.2], [348.3, 96.5], [351.1, 96.5], [351.2, 102.5], [354.7, 102.5], [354.6, 98.2], [356.1, 98.2], [356.2, 100.6], [361.2, 100.6],
  [361.2, 96.4], [362.3, 96.4], [362.2, 65.4], [383.3, 65.4], [383.3, 64.2], [387.4, 64.2], [387.4, 59.1], [386, 59.1], [386, 54.1], [380, 54.1], [380, 51.5], [366.2, 51.5], [366.1, 35.8], [361.7, 35.8], [361.7, 32.4], [356.7, 32.4]];

/** Halıcıoğlu Data Science Institute: four cream stucco storeys with ribbon windows and a pinkish coping. */
export const dataScience: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, wall = s.tone(0xe2d8c3), coping = m.plain(0xcfb3a0, 0.85);
  const look: WallLook = {
    wall, frame: m.plain(0x6b6a64, 0.5, 0.3), glass: pane(s, 0x52656e), dark: m.plain(0x33383a, 0.8), metal: m.plain(0x74787a, 0.45, 0.5), roof: s.tone(0xb3aea2), parapet: 0.5,
    cells: { R: { width: 5.6, gap: 0.5, sill: 1, head: 1.05, cols: 4, flex: true }, w: { width: 1.5, gap: 2, sill: 1, head: 1.05 }, P: { width: 1.9, gap: 0.35, sill: 1, head: 1.05, cols: 2 } },
    bands: { material: s.tone(0xd3c7af), lines: [[-0.12, 0.12]], top: [[-0.02, 0.1]] },
  };
  const floors = [-4.8, -0.95, 2.9, 6.75], roof = 10.56;
  block(s, look, RING, floors, roof, (e) => e.length < 2.2 ? '' : e.length < 4 ? 'w' : e.length < 7 ? 'P' : faces(e) === 's' || faces(e) === 'e' ? 'R' : 'w', { depth: 0.4 });
  s.band(coping, RING, up(roof + 0.5), up(roof + 0.62), -0.34, 0.4);
  // Lift and stair tower.
  block(s, look, box4(346, 55, 361, 63), [10.56], 14.34, () => '', { foot: 9.8, depth: 0.3, solid: false });
  // Glazed ledges beside the west walk and the south court.
  for (const [x0, x1] of [[344.8, 347], [362, 366.1]] as const) block(s, { ...look, parapet: 0.25 }, box4(x0, 64.3, x1, 74.2), [-4.8], -0.94, (e) => e.length > 5 ? 'R' : '', { depth: 0.3, bands: false });
  // Dark slot between the paired windows of the south end.
  const slot = edgeNear(RING, 355.4, 98.2);
  s.onEdge(look.dark, slot, 0.1, slot.length - 0.1, up(-4.6), up(roof - 0.4), 0, 0.05);
  const plant = m.plain(0xc7c9c6, 0.6, 0.2);
  for (const [x, z, w, d, h] of [[360, 44, 3, 3, 1.2], [372, 57, 2.6, 2, 1], [355, 82, 2, 2.4, 0.9]] as const) s.box(plant, x, z, up(roof), up(roof + h), w, d);
  entrance(s, look, [[344.8, 64.3], [344.8, 74.2], [347, 74.2], [347, 64.3]], 344.8, 69.1);
  const west = edgeNear([[344.8, 64.3], [344.8, 74.2], [347, 74.2], [347, 64.3]], 344.8, 69.1), [tx, tz] = on(west, west.length / 2, 0.06);
  s.text('Halıcıoğlu Data Science Institute', tx, up(-1.25), tz, west.yaw, 0.36, '#5a564e');
  return s.finish();
};
