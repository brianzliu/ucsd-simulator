import type { FacadeContext, FacadeResult } from '../facadeKit';
import { levels, MuirSite, type Face, type Range } from './kit';

/** Depth of the piers and waffle shelves in front of the glass. */
const REACH = 0.95;
const BASE = 14.05;

interface BayOptions { wrap?: [start: boolean, end: boolean]; piers?: boolean }

/** Bays of the waffle wall: three rounded panes per bay, framed by full-height piers and toothed shelves. */
function waffleWall(face: Face, u: Range, bays: number, floors: readonly number[], { wrap = [true, true], piers = true }: BayOptions = {}) {
  const { board, precast, panel, glass } = face.site.pal;
  const top = floors[floors.length - 1];
  face.box(precast, u, [floors[0], top], [-0.2, 0]);
  const width = (u[1] - u[0]) / bays;
  if (piers) for (let i = 1; i < bays; i++) {
    const at = u[0] + width * i;
    face.box(board, [at - 0.24, at + 0.24], [floors[0], top], [0, REACH]);
  }
  for (let floor = 0; floor < floors.length - 1; floor++) {
    const y0 = floors[floor], height = floors[floor + 1] - y0;
    if (floor > 0) face.waffleEdge([u[0] - (wrap[0] ? REACH - 0.15 : 0), u[1] + (wrap[1] ? REACH - 0.15 : 0)], y0, REACH + 0.05);
    face.repeat(u, bays, (center) => {
      const pitch = Math.min(0.92, (width - 0.7) / 3);
      for (let k = -1; k <= 1; k++) {
        const at = center + k * pitch;
        face.pane(panel, at, y0 + 0.5, pitch - 0.2, 0.66, 0.02);
        face.pane(glass, at, y0 + 0.92 + (height - 1.5) / 2, pitch - 0.26, height - 1.62, 0.03);
      }
      for (const k of [-1.5, -0.5, 0.5, 1.5]) face.box(precast, [center + k * pitch - 0.06, center + k * pitch + 0.06], [y0, y0 + height - 0.3], [0, 0.16]);
    });
  }
}

/** Broad coffered eaves around a flat roof. */
function cornice(site: MuirSite, x: Range, z: Range, top: number, reach: number, sides: string) {
  const out = (side: string) => sides.includes(side) ? reach : 0;
  const ex: Range = [x[0] - out('w'), x[1] + out('e')], ez: Range = [z[0] - out('n'), z[1] + out('s')];
  site.box(site.pal.precast, ex, [top - 0.12, top], ez);
  site.box(site.pal.soffit, [x[0], x[1]], [top - 0.5, top - 0.12], [z[0], z[1]]);
  site.box(site.pal.roof, [x[0], x[1]], [top, top + 0.04], [z[0], z[1]]);
  const pitch = 0.82;
  for (const [side, at, span] of [['n', z[0], ex], ['s', z[1], ex], ['w', x[0], ez], ['e', x[1], ez]] as const) {
    if (!sides.includes(side)) continue;
    const face = site.face(side, at);
    face.repeat(span, Math.round((span[1] - span[0]) / pitch), (u) => face.box(site.pal.precast, [u - 0.1, u + 0.1], [top - 0.62, top - 0.12], [0, reach + 0.06]));
    face.box(site.pal.precast, span, [top - 0.42, top - 0.12], [reach * 0.45, reach * 0.45 + 0.16]);
  }
}

export function appliedPhysicsMath(context: FacadeContext): FacadeResult {
  const site = MuirSite.forBuilding(context);
  const { board, boardDark, precast, joint, glass, frame, dark, roof } = site.pal;
  const roofY = 42.3, floors = levels(BASE, roofY, 7);
  const x: Range = [-366.5, -288.25], z: Range = [226.45, 247.35];

  // Seven-storey bar. The east half is all waffle bays, the west half is held between concrete towers.
  // The base stops either side of the entrance recess, which stays level with the court.
  site.stand(boardDark, [x[0], -323.4], BASE, z);
  site.stand(boardDark, [-315.2, x[1]], BASE, z);
  site.box(precast, [-313.5, x[1]], [BASE, roofY - 0.1], z);
  site.block([-315.2, x[1]], [BASE, roofY], z);
  site.box(boardDark, [x[0], -323.4], [BASE, roofY], [z[0] + 0.2, z[1] - 0.2]);
  site.block([x[0], -323.4], [BASE, roofY], z);
  waffleWall(site.face('s', z[1]), [-313.5, x[1]], 6, floors, { wrap: [false, true] });
  waffleWall(site.face('n', z[0]), [-307.7, x[1]], 5, floors, { wrap: [false, true] });
  waffleWall(site.face('e', x[1]), z, 6, floors);
  cornice(site, [-313.5, x[1] + 0.9], [z[0] - 0.9, z[1] + 0.9], roofY + 0.05, 1.75, 'nse');
  // Three-step plinth around the glazed end.
  for (let i = 0; i < 3; i++) {
    const out = 1.2 + 0.42 * (2 - i), top = BASE - 0.02 - 0.15 * (2 - i);
    site.box(board, [-313, x[1] + out], [12.6, top], [z[0] - out, z[1] + out]);
    site.block([-313, x[1] + out], [12.6, top], [z[0] - out, z[1] + out], true);
  }

  const tower = (tx: Range, tz: Range, top: number) => {
    site.stand(board, tx, top, tz);
    for (const face of [site.face('s', tz[1]), site.face('n', tz[0])]) {
      for (const y of [14.6, ...levels(20.1, 44.6, 4)]) if (y < top) face.box(joint, tx, [y - 0.04, y + 0.04], [0, 0.012]);
    }
  };
  const south: Range[] = [[-361.8, -358.8], [-354.8, -351.3], [-347.3, -344.1], [-340.2, -336.8], [-332.6, -329.5]];
  const north: Range[] = [[-362.1, -358.9], [-354.8, -351.6], [-347.6, -344.2], [-340.3, -337], [-333.2, -329.7]];
  for (const [side, at, list] of [['s', z[1] - 0.2, south], ['n', z[0] + 0.2, north]] as const) {
    const face = site.face(side, at);
    for (const span of list) tower(span, side === 's' ? [245, 249.9] : [224.1, 229], 46.2 + (span[0] % 1 === 0 ? 0 : 0.4));
    for (let i = 0; i < list.length - 1; i++) {
      const gap: Range = [list[i][1], list[i + 1][0]];
      for (let floor = 0; floor < 7; floor++) {
        face.box(precast, gap, [floors[floor], floors[floor] + 1], [0, 0.5]);
        face.repeat([gap[0] + 0.2, gap[1] - 0.2], 4, (u, width) => face.pane(glass, u, floors[floor] + 2.35, width - 0.22, 2.3, 0.06));
      }
    }
    waffleWall(face, [x[0], list[0][0]], 1, floors, { wrap: [true, false] });
    waffleWall(face, [list[4][1], side === 's' ? -323.4 : -326.9], 1, floors, { wrap: [false, false] });
  }
  waffleWall(site.face('w', x[0]), [z[0], 230.4], 1, floors, { wrap: [true, false] });
  waffleWall(site.face('w', x[0]), [244.2, z[1]], 1, floors, { wrap: [false, true] });
  tower([-368, -363.6], [230.6, 244], 47);
  site.box(roof, [x[0], -313.5], [roofY, roofY + 0.05], z);
  site.box(board, [-327.5, -310.5], [roofY, 47], [229, 236.5]);

  // Deep south entrance beside the glazed block.
  const recess: Range = [-323.4, -315.2];
  site.stand(boardDark, [recess[0], recess[1]], roofY, [z[0], 242]);
  site.stand(board, [-315.2, -313.3], roofY, [240, 248.4]);
  site.box(board, recess, [18, roofY], [242, z[1] - 0.6]);
  const entry = site.face('s', 242);
  entry.box(dark, recess, [13.4, 17.9], [0, 0.04]);
  entry.box(glass, [-322.4, -316.2], [13.9, 16.6], [0, 0.1]);
  for (const u of [-322.4, -320.85, -319.3, -317.75, -316.2]) entry.box(frame, [u - 0.06, u + 0.06], [13.6, 16.7], [0, 0.16]);
  entry.box(frame, [-322.4, -316.2], [16.55, 16.7], [0, 0.16]);
  const over = site.face('s', z[1] - 0.6);
  for (let floor = 1; floor < 7; floor++) over.repeat([recess[0] + 0.4, recess[1] - 0.4], 7, (u, width) => over.pane(glass, u, floors[floor] + 2.3, width - 0.35, 2.4, 0.03));

  // Five-storey north wing with its own eaves and stair towers.
  const wing: Range = [-331.1, -308.6], wz: Range = [183.6, 218], wingTop = 34.4, wingFloors = levels(BASE, wingTop, 5);
  site.stand(precast, wing, wingTop - 0.1, wz);
  waffleWall(site.face('w', wing[0]), wz, 9, wingFloors);
  waffleWall(site.face('e', wing[1]), wz, 9, wingFloors);
  waffleWall(site.face('n', wz[0]), [wing[0], -327.2], 1, wingFloors, { wrap: [true, false] });
  waffleWall(site.face('n', wz[0]), [-312.6, wing[1]], 1, wingFloors, { wrap: [false, true] });
  waffleWall(site.face('s', wz[1]), [wing[0], -327], 1, wingFloors, { wrap: [true, false] });
  cornice(site, [wing[0] - 0.9, wing[1] + 0.9], [wz[0] - 0.9, wz[1] + 0.9], wingTop + 0.05, 1.3, 'nsew');
  for (const tx of [[-327, -322], [-316, -312.8]] as Range[]) tower(tx, [175.3, 185], 38.2);
  site.stand(boardDark, [-322, -316], wingTop, [178.4, 184]);
  const gap = site.face('n', 178.4);
  for (let floor = 0; floor < 5; floor++) gap.repeat([-321.6, -316.4], 6, (u, width) => gap.pane(glass, u, wingFloors[floor] + 2.3, width - 0.3, 2.3, 0.05));
  tower([-326.9, -309], [214.5, 219.2], 38.2);
  site.box(board, [-321.5, -315], [wingTop, 37.6], [187, 212]);
  site.stand(board, [-323.3, -315.4], wingTop, [218.5, 229.7]);
  const link = site.face('w', -323.3);
  for (let floor = 0; floor < 5; floor++) link.repeat([219.6, 223.8], 4, (u, width) => link.pane(glass, u, wingFloors[floor] + 2.3, width - 0.3, 2.3, 0.05));

  // Raised walk south to the Biology Building, over the entrance court.
  const walk: Range = [-321.5, -316], posts: [number, number][] = [];
  for (let pz = 250.4; pz < 264; pz += 3.3) posts.push([walk[0] + 0.45, pz], [walk[1] - 0.45, pz]);
  site.arcade(walk, 18.4, [242, 264.2], posts, true);
  for (const at of walk) site.picketRail('z', [z[1], 264], at, 18.4);
  entry.box(glass, [walk[0] + 1, walk[1] - 1], [18.5, 21], [0, 0.06]);
  site.face('s', 249.9).sign('AP&M', -331.05, 17.2, 0.55, 0.04);
  return site.finish();
}
