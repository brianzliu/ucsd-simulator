import type { FacadeContext, FacadeResult } from '../facadeKit';
import { levels, MuirSite, type Range } from './kit';

/** Broad steps on one side of a plinth, falling to the paving in front. */
function apron(site: MuirSite, side: 'n' | 's', x: Range, at: number, top: number, count: number) {
  const out = side === 's' ? 1 : -1;
  for (let i = 0; i < count; i++) {
    const reach = 0.5 * (i + 1), y = top - 0.14 * i;
    const z: Range = [Math.min(at, at + out * reach), Math.max(at, at + out * reach)];
    site.box(site.pal.board, x, [y - 1.1, y], z);
    site.block(x, [y - 1.1, y], z, true);
  }
}

/** Free-standing concrete tree boxes that line both entrance fronts. */
function planter(site: MuirSite, x: number, z: number, y: number, size = 2.1) {
  const half = size / 2;
  site.mass(site.pal.board, [x - half, x + half], [y - 0.4, y + 0.85], [z - half, z + half]);
  site.box(site.materials.plain(0x4c3b2b, 1), [x - half + 0.18, x + half - 0.18], [y + 0.85, y + 0.88], [z - half + 0.18, z + half - 0.18]);
}

export function mcGillHall(context: FacadeContext): FacadeResult {
  const site = MuirSite.forBuilding(context);
  const { board, boardDark, joint, glass, dark, roof, soffit } = site.pal;
  const x: Range = [-435.2, -391.8], floorY = 14.2, soffitY = 17.9, roofY = 34.3;
  const groups: Range[] = [[-435, -422.3], [-419.7, -407.1], [-404.5, -391.8]];
  const floors = levels(18.85, 33.2, 4);

  site.stand(boardDark, [x[0] - 0.5, x[1] + 0.5], floorY, [224.6, 249.7]);
  site.block([x[0] - 0.5, x[1] + 0.5], [12, floorY], [224.6, 249.7], true);
  // Ground floor is held back under the office floors.
  site.mass(board, [x[0], x[1]], [floorY, soffitY], [228.6, 245.6]);
  site.box(soffit, x, [soffitY - 0.06, soffitY], [224.5, 249.8]);
  site.box(board, x, [soffitY, roofY], [227.7, 246.4]);
  site.box(roof, x, [roofY, roofY + 0.05], [224.8, 249.5]);
  // Skylight grid, vents and hatches on the roof.
  const steel = site.materials.plain(0xa7a9a6, 0.6, 0.3);
  site.box(board, [-419, -410], [roofY, roofY + 0.45], [230.4, 236.9]);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) site.box(glass, [-418.7 + i * 1.09, -417.85 + i * 1.09], [roofY + 0.45, roofY + 0.6], [230.65 + j * 1.05, 231.5 + j * 1.05]);
  for (const [vx, vz, h] of [[-430, 232, 1.2], [-428.4, 240, 0.8], [-402, 233, 1.4], [-399, 241, 0.8], [-406.4, 243, 0.6]]) site.box(steel, [vx - 0.6, vx + 0.6], [roofY, roofY + h], [vz - 0.5, vz + 0.5]);
  site.block(x, [soffitY, roofY], [224.4, 249.9]);
  for (const [side, at, recessed] of [['s', 249.9, 246.4], ['n', 224.4, 227.7]] as const) {
    const face = site.face(side, at), back = site.face(side, recessed), ground = site.face(side, side === 's' ? 245.6 : 228.6);
    for (const u of groups) {
      const depth: Range = side === 's' ? [246.3, 249.6] : [224.7, 227.8];
      site.box(board, u, [soffitY, 35.4], depth);
      for (const edge of u) face.box(board, [edge - 0.16, edge + 0.16], [soffitY, 35.4], [-0.3, 0]);
      face.box(board, u, [soffitY, floors[0]], [-0.3, 0]);
      face.box(board, u, [floors[4], 35.4], [-0.3, 0]);
      for (let i = 0; i < 4; i++) face.precastStorey([u[0] + 0.16, u[1] - 0.16], [floors[i], floors[i + 1]], { sill: 0.17, head: 0.25 });
      for (const post of [u[0] + 0.35, u[1] - 0.35]) {
        const pz: Range = side === 's' ? [249, 249.7] : [224.6, 225.3];
        site.mass(board, [post - 0.35, post + 0.35], [floorY, soffitY], pz);
      }
      ground.box(dark, [u[0] + 1.2, u[0] + 3.6], [floorY, 17], [0, 0.04]);
      for (const c of [u[0] + 1.35, u[0] + 2.45]) ground.box(glass, [c, c + 1], [floorY + 0.1, 16.9], [0, 0.08]);
      // Small square tiles of the recessed wall read as a grid of joints.
      for (let y = floorY + 0.62; y < soffitY - 0.1; y += 0.62) ground.box(joint, [u[0] + 3.7, u[1]], [y, y + 0.02], [0, 0.008]);
      for (let c = u[0] + 4.3; c < u[1]; c += 0.62) ground.box(joint, [c, c + 0.02], [floorY, soffitY], [0, 0.008]);
    }
    for (const u of [-421, -405.8]) for (let i = 0; i < 4; i++) {
      back.pane(glass, u, floors[i] + 2, 1.9, 1.9, 0.03);
      back.box(joint, [u - 1.3, u + 1.3], [floors[i] - 0.03, floors[i] + 0.03], [0, 0.012]);
    }
  }
  // Blank stair towers at both ends, with one small opening a storey.
  for (const [tx, side, at] of [[[-438.5, -434.6], 'w', -438.5], [[-392, -388.5], 'e', -388.5]] as const) {
    site.stand(board, tx, 39.2, [227.8, 246.9]);
    const face = site.face(side, at);
    for (const y of [floorY + 4, ...floors.slice(1)]) {
      face.box(joint, [227.8, 246.9], [y - 0.03, y + 0.03], [0, 0.012]);
      if (y > 20) {
        face.pane(glass, 237.3, y + 1.8, 1.15, 1.15, 0.02);
        face.box(joint, [236.6, 238], [y + 1.1, y + 1.16], [0, 0.05]);
      }
    }
    // Pour strips, a downpipe, and the stair's own door at the foot of each tower.
    for (const u of [232.5, 242.1]) face.box(joint, [u - 0.06, u + 0.06], [12, 39.1], [0, 0.012]);
    face.box(steel, [246, 246.14], [13.4, 39], [0, 0.14]);
    face.box(joint, [227.75, 246.95], [38.55, 38.62], [0, 0.03]);
    site.entrance(side, at, 237.3, { width: 1.1, canopy: 1 });
  }
  // South steps and tree boxes facing the Middle Quad.
  apron(site, 's', [-435, -391.8], 249.7, floorY, 3);
  for (const u of [-421, -405.8]) planter(site, u, 252.6, 13.8, 2.6);
  // Second-storey bridge to Mandler Hall.
  site.box(board, [-422.6, -420], [22.9, 26.4], [217.6, 227.9]);
  site.block([-422.6, -420], [22.9, 26.4], [217.6, 227.9]);
  for (const side of ['e', 'w'] as const) {
    const face = site.face(side, side === 'e' ? -420 : -422.6);
    face.repeat([218.6, 224], 5, (u) => face.pane(glass, u, 24.7, 0.6, 1.7, 0.03));
  }
  site.face('s', 249.9).sign('McGill Hall', -395.2, 18.38, 0.42, 0.03);
  return site.finish();
}

export function mandlerHall(context: FacadeContext): FacadeResult {
  const site = MuirSite.forBuilding(context);
  const { board, boardDark, joint, glass, dark, roof, soffit } = site.pal;
  const x: Range = [-435.3, -407.5], z: Range = [193, 218], floorY = 14.2, soffitY = 16.9, roofY = 26.4;
  const floors = levels(17.9, 25.3, 2);
  const inner: Range[] = [[x[0] + 2.6, x[1] - 2.6], [z[0] + 2.6, z[1] - 2.6]];

  site.stand(boardDark, x, floorY, z);
  site.block(x, [12, floorY], z, true);
  site.mass(board, inner[0], [floorY, soffitY], inner[1]);
  site.box(soffit, x, [soffitY - 0.06, soffitY], z);
  site.box(board, [x[0] + 0.3, x[1] - 0.3], [soffitY, roofY - 0.1], [z[0] + 0.3, z[1] - 0.3]);
  site.box(roof, [x[0] + 0.3, x[1] - 0.3], [roofY - 0.1, roofY], [z[0] + 0.3, z[1] - 0.3]);
  for (const pz of [[195.8, 199.8], [204.4, 211.4]] as Range[]) {
    site.mass(board, [-427.2, -423.8], [roofY, 28.85], pz);
    site.box(roof, [-427, -424], [28.85, 28.88], [pz[0] + 0.2, pz[1] - 0.2]);
  }
  for (const [vx, vz] of [[-431, 199], [-416, 202], [-413, 212], [-430.4, 213]]) site.box(site.materials.plain(0xa7a9a6, 0.6, 0.3), [vx - 0.5, vx + 0.5], [roofY, roofY + 0.8], [vz - 0.5, vz + 0.5]);
  site.block(x, [soffitY, roofY], z);
  for (const [side, at, u, inside] of [['n', z[0], x, inner[1][0]], ['s', z[1], x, inner[1][1]], ['w', x[0], z, inner[0][0]], ['e', x[1], z, inner[0][1]]] as const) {
    const face = site.face(side, at), ground = site.face(side, inside);
    face.box(board, u, [soffitY, floors[0]], [-0.3, 0.02]);
    face.box(board, u, [floors[2], roofY], [-0.3, 0.02]);
    const bay = (u[1] - u[0]) / 3;
    for (let i = 0; i <= 3; i++) {
      const c = Math.min(Math.max(u[0] + bay * i, u[0] + 0.3), u[1] - 0.3);
      face.box(board, [c - 0.3, c + 0.3], [floorY, roofY], [-0.6, 0.03]);
    }
    for (let i = 0; i < 3; i++) {
      const span: Range = [u[0] + bay * i + 0.3 + (i === 0 ? 0.3 : 0), u[0] + bay * (i + 1) - 0.3 - (i === 2 ? 0.3 : 0)];
      for (let floor = 0; floor < 2; floor++) face.precastStorey(span, [floors[floor], floors[floor + 1]], { sill: 0.15, head: 0.26, fin: 0.16 });
      ground.box(joint, [span[0] - 0.33, span[0] - 0.29], [floorY, soffitY], [0, 0.012]);
    }
  }
  for (const px of [x[0] + 0.3, x[0] + 9.27, x[0] + 18.53, x[1] - 0.3]) for (const pz of [z[0] + 0.3, z[1] - 0.3]) {
    site.block([px - 0.3, px + 0.3], [floorY, soffitY], [pz - 0.3, pz + 0.3]);
  }
  for (const [side, at] of [['n', inner[1][0]], ['w', inner[0][0]]] as const) {
    const face = site.face(side, at), u = side === 'n' ? -421.4 : 205;
    face.box(dark, [u - 1.2, u + 1.2], [floorY, 16.7], [0, 0.05]);
    for (const c of [u - 1.05, u + 0.05]) face.box(glass, [c, c + 1], [floorY + 0.1, 16.6], [0, 0.09]);
    for (const c of [u - 0.16, u + 0.12]) face.box(site.pal.frame, [c, c + 0.04], [floorY + 0.9, floorY + 1.4], [0.09, 0.16]);
  }
  apron(site, 'n', [x[0], x[1]], z[0], floorY, 3);
  for (const u of [-431.5, -427.5, -415.5, -411]) planter(site, u, 189.9, 13.9);
  site.face('n', z[0]).sign('Mandler Hall', -421.4, 17.4, 0.42, 0.05);
  return site.finish();
}
