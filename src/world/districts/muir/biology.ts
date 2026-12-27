import type { FacadeContext, FacadeResult } from '../facadeKit';
import { levels, MuirSite, type Range } from './kit';

/**
 * Muir Biology: board-marked concrete panels alternate with gridded glazing between eight tapering
 * piers on each long side. Stacked balconies open the middle bay and both narrow ends.
 */
export function muirBiology(context: FacadeContext): FacadeResult {
  const site = MuirSite.forBuilding(context);
  const { board, boardDark, precast, joint, glass, dark, roof, frame } = site.pal;
  const x: Range = [-328, -309.3], roofY = 34.3, floors = levels(13.4, roofY, 5);
  const edges = [270.3, 279.3, 288.8, 297.4, 307, 315.8, 325.3, 334];

  site.stand(boardDark, [x[0] + 1.6, x[1] - 1.6], roofY, [270.6, 333.7]);
  site.box(roof, [x[0], x[1]], [roofY, roofY + 0.08], [270.4, 333.9]);
  for (const [side, at] of [['e', x[1]], ['w', x[0]]] as const) {
    const face = site.face(side, at);
    const depth: Range = side === 'e' ? [at - 1.7, at] : [at, at + 1.7];
    const foot = site.foot([at - 1, at + 1], [270, 334]);
    edges.forEach((u) => {
      // Piers thin out as they rise and flare where they meet the ground.
      const out = side === 'e' ? 1 : -1;
      face.box(board, [u - 0.42, u + 0.42], [foot, 35.4], [-1, 0.55]);
      site.profile(board, 's', u - 0.42, [[at, foot], [at + out * 1.6, foot], [at + out * 1.25, 14.2], [at + out * 0.85, 16.5], [at + out * 0.55, 21], [at, 21]], 0, 0.84);
      site.block([Math.min(at, at + out * 1.2), Math.max(at, at + out * 1.2)], [foot, 18], [u - 0.42, u + 0.42]);
    });
    for (let i = 0; i < 7; i++) {
      const u: Range = [edges[i] + 0.42, edges[i + 1] - 0.42];
      site.block(depth, [foot, i === 3 ? 13.5 : 35], [edges[i], edges[i + 1]]);
      if (i === 1 || i === 5) {
        // Glazing grid: two rows of narrow panes a storey, between continuous fins.
        face.box(dark, u, [foot, 34.9], [-1.2, -0.55]);
        const rows = 10, height = (34.6 - 13.7) / rows, columns = 9;
        for (let row = 0; row < rows; row++) {
          const y = 13.7 + row * height;
          face.box(precast, u, [y - 0.12, y + 0.12], [-0.56, -0.3]);
          face.repeat(u, columns, (c, width) => face.pane(glass, c, y + height / 2, width - 0.24, height - 0.42, -0.5));
        }
        face.repeat(u, columns, (c, width) => face.box(precast, [c - width / 2 - 0.07, c - width / 2 + 0.07], [foot, 34.9], [-0.56, -0.12]));
      } else if (i === 3) {
        // Open landings between the piers, one a storey.
        face.box(dark, u, [foot, 34.4], [-1.62, -1.5]);
        for (const y of floors) {
          face.box(board, u, [y - 0.35, y], [-1.6, 0.1]);
          if (y < roofY) face.box(board, u, [y, y + 1.05], [-0.1, 0.12]);
        }
        for (const y of floors.slice(0, 5)) face.box(glass, [u[0] + 1, u[1] - 1], [y + 0.1, y + 2.7], [-1.5, -1.45]);
      } else {
        face.box(board, u, [foot, 34.8], [-1.7, 0]);
        for (const y of floors.slice(1)) {
          face.box(board, u, [y - 0.36, y - 0.02], [0, 0.32]);
          face.box(joint, u, [y - 0.02, y + 0.02], [0, 0.01]);
        }
      }
    }
  }

  site.entrance('w', x[0], 312, { width: 2, canopy: 1.6 });
  site.entrance('w', x[0] + 1.62, 302.2, { width: 2.4, canopy: 0 });
  // East lift tower beside the open landings.
  site.stand(board, [-309.4, -304.6], 38, [300.3, 303.9]);
  // Narrow ends: two blank walls and a stack of balconies.
  for (const [side, z, cx] of [['n', [264, 271], [-324.5, -313.6]], ['s', [333.4, 341], [-324, -313]]] as const) {
    const at = side === 'n' ? z[0] : z[1], face = site.face(side, at), middle = (cx[0] + cx[1]) / 2;
    const foot = site.foot(cx, z);
    for (const run of [[cx[0], middle - 1.7], [middle + 1.7, cx[1]]] as Range[]) {
      site.mass(board, run, [foot, 34.6], z);
      for (const y of floors.slice(1)) face.box(joint, run, [y - 0.03, y + 0.03], [0, 0.012]);
    }
    const hall: Range = [middle - 1.7, middle + 1.7];
    site.stand(dark, hall, 34.3, side === 'n' ? [at + 1.8, z[1]] : [z[0], at - 1.8]);
    for (const y of [18.4, ...floors.slice(2, 5), roofY]) {
      site.box(board, hall, [y - 0.35, y], side === 'n' ? [at, at + 1.8] : [at - 1.8, at]);
      if (y < roofY && !(side === 'n' && y === 18.4)) face.box(board, hall, [y, y + 1.05], [-0.18, 0]);
    }
    face.box(glass, [hall[0] + 0.3, hall[1] - 0.3], [14, 17.2], [-1.78, -1.74]);
    face.box(frame, [middle - 0.05, middle + 0.05], [13.4, 17.2], [-1.78, -1.7]);
    if (side === 'n') site.block(hall, [18, 18.4], [at, at + 1.8], true);
  }
  // Plant spine: a low deck with three taller blocks, fans between them, and the lift lobby joining it to the east tower.
  site.mass(boardDark, [-321, -316], [roofY, 36.8], [289, 330]);
  for (const z of [[282, 290], [301.6, 308.4], [321.8, 329.4]] as Range[]) site.mass(board, [-321.4, -315.4], [roofY, 37.5], z);
  site.mass(board, [-315.4, -309.4], [roofY, 37.7], [299.6, 303.9]);
  const steel = site.materials.plain(0xa7a9a6, 0.6, 0.3);
  for (const z of [293, 297, 312, 316]) {
    site.box(steel, [-319.8, -317.4], [36.8, 37.3], [z - 1.2, z + 1.2]);
    site.box(dark, [-319.5, -317.7], [37.3, 37.34], [z - 0.9, z + 0.9]);
  }
  for (const [vx, vz, h] of [[-325, 276, 0.9], [-324.6, 292, 1.3], [-325.4, 311, 0.8], [-324.8, 326, 1.2], [-312.6, 288, 1], [-312, 313, 1.4], [-312.8, 326, 0.9]]) site.box(steel, [vx - 0.7, vx + 0.7], [roofY, roofY + h], [vz - 0.6, vz + 0.6]);
  site.face('e', x[1]).sign('Biology Building', 330.5, 15.6, 0.42, 0.04);
  return site.finish();
}
