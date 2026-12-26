import type { FacadeContext, FacadeResult } from '../facadeKit';
import { levels, MuirSite, type Range, type Side } from './kit';

/** Upper walk level shared by the tower, its wings and the auditorium. The courts lie a storey below. */
const WALK = 14.15;
const ROOF = 18.45;

/** Eight-storey tower: solid base, open walk level, then six office floors behind continuous fins. */
function tower(site: MuirSite) {
  const { boardDark, board, joint, dark, glass, roof, soffit } = site.pal;
  const white = site.materials.plain(0xd9d6cc, 0.82), shade = site.materials.plain(0xbdb9ae, 0.86);
  const x: Range = [-387.2, -367.7], z: Range = [304, 335.4], beam: Range = [18.2, 19.35], floors = levels(19.35, 42.2, 6), top = 46.1;
  site.stand(board, x, WALK, z);
  site.block(x, [9, WALK], z, true);
  const core: Range[] = [[x[0] + 3.4, x[1] - 3.4], [z[0] + 3.4, z[1] - 3.4]];
  site.mass(boardDark, core[0], [WALK, beam[0]], core[1]);
  site.box(soffit, x, [beam[0] - 0.06, beam[0]], z);
  site.box(white, x, beam, z);
  site.box(shade, [x[0] + 0.3, x[1] - 0.3], [beam[1], 42.5], [z[0] + 0.3, z[1] - 0.3]);
  site.box(roof, [x[0] + 0.3, x[1] - 0.3], [42.5, 42.56], [z[0] + 0.3, z[1] - 0.3]);
  site.block(x, [beam[0], top], z);
  for (const [side, at, u, inside] of [['n', z[0], x, core[1][0]], ['s', z[1], x, core[1][1]], ['w', x[0], z, core[0][0]], ['e', x[1], z, core[0][1]]] as const) {
    const face = site.face(side as Side, at), lobby = site.face(side as Side, inside);
    face.box(shade, u, [42.2, top], [-0.45, -0.1]);
    face.box(white, u, [top - 0.25, top], [-0.5, 0.1]);
    for (const corner of [[u[0], u[0] + 0.8], [u[1] - 0.8, u[1]]] as Range[]) face.box(white, corner, [beam[1], top], [-0.4, 0.05]);
    const span: Range = [u[0] + 0.8, u[1] - 0.8], columns = Math.round((span[1] - span[0]) / 0.72), step = (span[1] - span[0]) / columns;
    // Two double-width panes break the rhythm on each floor.
    const wide = [Math.round(columns * 0.12), Math.round(columns * 0.88) - 1];
    for (let i = 0; i <= columns; i++) {
      const c = span[0] + step * i;
      if (!wide.includes(i - 1)) face.box(white, [c - 0.08, c + 0.08], [beam[1] + 0.05, top - 0.25], [-0.1, 0.36]);
      else for (const [a, b] of [...floors.slice(0, 6).map((y): Range => [y + 0.05, y + 0.95]), [42.4, top - 0.25] as Range]) face.box(white, [c - 0.08, c + 0.08], [a, b], [-0.1, 0.36]);
      if (i === columns || wide.includes(i - 1)) continue;
      const width = wide.includes(i) ? 2 : 1;
      for (const y of floors.slice(0, 6)) face.pane(glass, c + step * width / 2, y + 2.05, step * width - 0.2, 2.15, -0.27);
    }
    for (const y of floors.slice(0, 6)) {
      face.box(white, span, [y + 0.98 - 0.1, y + 0.98], [-0.3, -0.05]);
      face.box(joint, span, [y + 3.4, y + 3.46], [-0.3, -0.285]);
    }
    const bays = side === 'n' || side === 's' ? 3 : 5;
    for (let i = 0; i <= bays; i++) {
      const c = Math.min(Math.max(u[0] + (u[1] - u[0]) * i / bays, u[0] + 0.45), u[1] - 0.45);
      face.box(white, [c - 0.45, c + 0.45], [WALK, beam[0]], [-0.7, 0]);
    }
    face.repeat(u, bays * 2, (c, width) => face.box(joint, [c - width / 2 - 0.02, c - width / 2 + 0.02], [9, WALK], [0, 0.012]));
    lobby.repeat([u[0] + 3.4, u[1] - 3.4], bays * 3, (c, width) => lobby.box(dark, [c + width / 2 - 0.12, c + width / 2 + 0.12], [WALK, beam[0]], [0, 0.03]));
    if (side !== 'n') {
      face.box(board, u, [WALK, WALK + 0.95], [-0.2, 0]);
      if (side === 's') site.block(u, [WALK, WALK + 0.95], [at - 0.2, at]);
      else {
        // Leave the parapet open where the side bridges land.
        const wall: Range = side === 'w' ? [at, at + 0.2] : [at - 0.2, at];
        site.block(wall, [WALK, WALK + 0.95], [309.4, z[1]]);
      }
    }
  }
  const south = site.face('s', z[1]);
  south.sign(['Humanities and', 'Social Sciences'], -384.2, 18.78, 0.36, 0.03);
  site.face('n', z[0]).sign(['Humanities and', 'Social Sciences'], -370.7, 18.78, 0.36, 0.03);
  south.box(dark, [-376.2, -374], [9.7, 12.3], [0, 0.05]);
  for (const [px, py, pz] of [[[-381, -374.4], 46.5, [307, 313]], [[-381.5, -374], 45.7, [321, 332]], [[-376, -371], 46.8, [324, 334]]] as [Range, number, Range][]) {
    site.box(boardDark, px, [42.5, py], pz);
  }
}

/** Covered walks round the auditorium court, and the bridges that link the wings to the tower. */
function walks(site: MuirSite) {
  const { board, soffit } = site.pal;
  const west: Range = [-388.4, -384.2], east: Range = [-372.3, -368];
  const run = (x: Range, z: Range, at: number[], pz: number[]) => site.arcade(x, ROOF, z, at.flatMap((px) => pz.map((q): [number, number] => [px, q])));
  run([west[0], east[1]], [234, 237.8], [-387.9, -383.4, -378.2, -373, -368.5], [234.5, 237.3]);
  run(west, [237.8, 283], [-387.9], [242, 246.2, 250.4, 254.6, 258.8, 263, 267.2, 271.4, 275.6, 280.6]);
  run(east, [237.8, 283], [-368.5], [242, 246.2, 250.4, 254.6, 258.8, 263, 267.2, 271.4, 275.6, 280.6]);
  for (const px of [-384.6, -371.9]) for (const pz of [242, 246.2, 250.4, 278, 282]) site.mass(board, [px - 0.2, px + 0.2], [13.4, 18], [pz - 0.2, pz + 0.2]);
  run([-398.8, -356.7], [292.4, 296], [-396, -391, -385.6, -379.6, -374, -368.8, -364, -359.5], [295.6]);
  run(west, [283, 292.4], [-384.6], [286.5, 290]);
  run(east, [283, 292.4], [-371.9], [286.5, 290]);

  // Upper walk decks over the sunken court.
  const deck = (x: Range, z: Range) => {
    site.box(board, x, [WALK - 0.18, WALK], z);
    site.box(soffit, [x[0] + 0.3, x[1] - 0.3], [WALK - 0.5, WALK - 0.18], [z[0] + 0.3, z[1] - 0.3]);
    site.block(x, [WALK - 0.5, WALK], z, true);
  };
  deck([-398.6, -356.8], [289, 296]);
  deck(west, [281, 289]); deck(east, [281, 289]);
  deck([-388, -384.2], [296, 304.2]); deck([-371.6, -367.8], [296, 304.2]);
  deck([-399.4, -387], [306.6, 309.2]); deck([-367.9, -355.8], [306.6, 309.2]);
  for (const [axis, u, at] of [
    ['x', [-398.6, -388], 296], ['x', [-384.2, -371.6], 296], ['x', [-367.8, -356.8], 296], ['x', [-384.2, -372.3], 289],
    ['z', [283, 289], -384.2], ['z', [283, 289], -372.3],
    ['z', [296, 304], -388], ['z', [296, 304], -384.2], ['z', [296, 304], -371.6], ['z', [296, 304], -367.8],
    ['x', [-399.4, -387.2], 306.6], ['x', [-399.4, -387.2], 309.2], ['x', [-367.7, -355.8], 306.6], ['x', [-367.7, -355.8], 309.2],
  ] as ['x' | 'z', Range, number][]) site.picketRail(axis, u, at, WALK);

  // Concrete flight from the auditorium court down to the lower court.
  site.steps(board, 'z', [-381.8, -378.6], [288.2, 10], [280.8, WALK]);
  for (const px of [-381.95, -378.45]) for (let i = 0; i < 4; i++) {
    const z0 = 280.8 + i * 1.85, y = WALK - (WALK - 10) * i / 4;
    site.mass(board, [px - 0.14, px + 0.14], [9.2, y + 0.75], [z0, z0 + 1.85]);
  }
}

export function humanitiesSocialSciences(context: FacadeContext): FacadeResult {
  const site = MuirSite.forBuilding(context);
  tower(site);
  walks(site);
  return site.finish();
}

/** Two-storey classroom wings with the same fins, cut into the slope so the lower floor faces the courts. */
function wing(blocks: { x: Range; z: Range; windows: Partial<Record<Side, Range>> }[]) {
  return (context: FacadeContext): FacadeResult => {
    const site = MuirSite.forBuilding(context);
    const { board, roof } = site.pal;
    for (const { x, z, windows } of blocks) {
      site.stand(board, [x[0] + 0.3, x[1] - 0.3], ROOF - 0.15, [z[0] + 0.3, z[1] - 0.3]);
      site.box(roof, [x[0] + 0.3, x[1] - 0.3], [ROOF - 0.15, ROOF - 0.08], [z[0] + 0.3, z[1] - 0.3]);
      const foot = site.foot(x, z);
      for (const [side, at, u] of [['n', z[0], x], ['s', z[1], x], ['w', x[0], z], ['e', x[1], z]] as const) {
        const face = site.face(side, at), glazed = windows[side];
        face.box(board, u, [ROOF - 0.7, ROOF], [-0.35, 0.02]);
        face.box(board, u, [13.7, 14.45], [-0.35, 0.02]);
        if (!glazed) { face.box(board, u, [foot, ROOF], [-0.35, 0]); continue; }
        for (const run of [[u[0], glazed[0]], [glazed[1], u[1]]] as Range[]) if (run[1] - run[0] > 0.05) face.box(board, run, [foot, ROOF], [-0.35, 0.02]);
        face.precastStorey(glazed, [14.45, ROOF - 0.7], { sill: 0.14, head: 0.22, fin: 0.2 });
        face.precastStorey(glazed, [10.15, 13.7], { sill: 0.14, head: 0.22, fin: 0.2 });
        face.box(board, u, [foot, 10.15], [-0.35, 0.02]);
      }
    }
    return site.finish();
  };
}

export const humanitiesWestWing = wing([
  { x: [-411.7, -388.4], z: [283, 292.4], windows: { n: [-410.7, -389.4] } },
  { x: [-411.7, -398.6], z: [292.4, 323.4], windows: { w: [293.4, 322.4], e: [297, 322.4] } },
]);
export const humanitiesEastWing = wing([
  { x: [-368, -343.9], z: [283, 292.4], windows: { n: [-367, -344.9] } },
  { x: [-356.8, -343.6], z: [292.4, 322.8], windows: { w: [297, 321.8], e: [293.4, 321.8] } },
]);

/** Ledden Auditorium: windowless board-marked box between the covered walks. */
export function leddenAuditorium(context: FacadeContext): FacadeResult {
  const site = MuirSite.forBuilding(context);
  const { board, roof, joint, dark } = site.pal;
  const x: Range = [-384.2, -372.3], z: Range = [256, 274.2];
  site.stand(board, x, ROOF + 0.06, z);
  site.box(roof, [x[0] + 0.3, x[1] - 0.3], [ROOF + 0.06, ROOF + 0.12], [z[0] + 0.3, z[1] - 0.3]);
  for (const [side, at, u] of [['n', z[0], x], ['s', z[1], x], ['w', x[0], z], ['e', x[1], z]] as const) {
    const face = site.face(side, at);
    face.repeat(u, Math.round((u[1] - u[0]) / 3), (c, width) => face.box(joint, [c - width / 2 - 0.02, c - width / 2 + 0.02], [13.5, 18], [0, 0.012]));
  }
  for (const u of [-382, -374.5]) site.face('s', z[1]).box(dark, [u - 0.95, u + 0.95], [14.1, 16.4], [0, 0.05]);
  site.face('s', z[1]).sign('Ledden Auditorium', -378.2, 16.6, 0.36, 0.04);
  return site.finish();
}
