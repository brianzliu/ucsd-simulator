/** Seminar room 116 beside the hall, the garden room, and Room 155, where tutors help. */
import * as THREE from 'three';
import type { Sitter } from '../../world/campusLife/pastimes';
import { seededRandom } from '../../game/people/wardrobe';
import type { Room } from '../room';
import { CEILING, COAL, GOLD, NAVY, OAK, TEAL, type Kit } from './kit';
import { BACK, EDGE, N, W, WAY } from './lobby';
import { plate, type Boards } from './screens';
import { GLASS, THICK, WALL, X, Z } from './site';

const written = (room: Room, kit: Kit, m: THREE.Material, x: number, y: number, z: number, yaw: number, w: number): void => {
  const s = Math.sin(yaw), c = Math.cos(yaw); kit.hang(m, x, y, z, yaw, w, w / 3); room.block(kit.steel, x + s * 0.04, y - w / 6 - 0.05, z + c * 0.04, yaw, w * 0.96, 0.02, 0.1, false, false);
};

export function seminar(room: Room, kit: Kit, boards: Boards): void {
  const { f } = kit, high = CEILING, people: Sitter[] = [], random = seededRandom('116');
  room.box(kit.white, W, EDGE - 0.1, 0, high, BACK - 0.12, BACK, true);
  written(room, kit, boards.bayes, 3.9, 1.65, BACK - 0.15, Math.PI, 5.2); room.box(kit.teal, W, EDGE - 0.1, 2.62, high, BACK - 0.13, BACK - 0.12);
  // Tables in rows, turned to the board.
  for (let r = 0; r < 3; r++) for (const side of [0, 1]) {
    const x = 2.35 + side * 3.0, z = 3.0 + r * 1.95; f.table(x, z, 0, 2.4, 0.62, 0xe2dfd6, COAL);
    for (const k of [-0.6, 0.6]) {
      const yours = r === 2 && side === 0 && k > 0; f.chair(x + k, z - 0.62, 0, r % 2 ? TEAL : NAVY, 0);
      if (yours) { room.seat(x + k, 0, z - 0.6, 0, [3.85, z - 0.6], 0.45); f.books(x + k, 0.74, z, 0.2, 2); } else if (random() < 0.42) { people.push({ at: { u: x + k, v: z - 0.6 }, heading: 0, kind: 'studying', seat: 0.45, pose: random() < 0.6 ? 'laptop' : 'sit' }); f.laptop(x + k, 0.74, z + 0.02, 0, random() < 0.5 ? undefined : 0x3a3d42); }
    }
  }
  people.push({ at: { u: 6.1, v: BACK - 0.85 }, heading: Math.PI - 0.5, kind: 'studying', pose: 'talk' });
  for (const z of [2.6, 5.8, 9]) for (const x of [2.3, 5.9]) kit.ring(x, high, z, 1.1);
  room.people('116', people); kit.plant(W + 0.5, BACK - 0.7, 1.5, 0); f.bins(7.0, N + 0.32, 0);
}

export function gardenRoom(room: Room, kit: Kit, garden: THREE.Material): void {
  const { f } = kit, high = CEILING, [e, s] = WALL.porch, x0 = WAY[0] + 0.2, x1 = X(e) - THICK, z0 = Z(WALL.garden), z1 = Z(s) - THICK;
  room.box(kit.floor, WAY[0] - 0.1, X(e), -0.3, 0, z0, Z(s), 'walk'); room.box(kit.ceiling, WAY[0] - 0.1, X(e), high, high + 0.02, z0 - 0.3, Z(s));
  kit.outer('e', e, WALL.garden - THICK, s, 0, high, [{ ...GLASS.porchEast, outlook: garden, panes: 6 }]); kit.outer('s', s, WALL.south - THICK, e, 0, high, [{ ...GLASS.porchSouth, outlook: garden, panes: 2 }]);
  for (let i = 0; i < 9; i++) { const z = z0 + 0.7 + i * 1.05; room.box(kit.wood, x0, x1, high - 0.26, high, z - 0.04, z + 0.04); if (i % 2) room.box(kit.lamp, x0 + 0.9, x1 - 0.6, high - 0.05, high - 0.02, z + 0.46, z + 0.54); }
  // Glass to the tutors, with an open way through.
  kit.screen([WAY[0] + 0.1, z0], [WAY[0] + 0.1, z1 + 0.1], 0, high, [[1.6, 3.4]]); kit.hang(plate('155', 'Tutors'), WAY[0] + 0.17, 1.55, z0 + 1.2, Math.PI / 2, 0.24, 0.24, false);
  for (const [z, tone] of [[35.2, TEAL], [38.6, GOLD]] as const) { f.roundTable(x1 - 0.95, z, 0.95, OAK); f.chair(x1 - 0.95, z - 0.82, 0, tone); f.chair(x1 - 0.95, z + 0.82, Math.PI, tone); f.cup(x1 - 1.1, 0.74, z + 0.15); }
  f.sofa(x0 + 0.65, 40.3, Math.PI / 2, 2, NAVY);
  for (const [x, z, h] of [[x1 - 0.45, 33.0, 2.2], [x1 - 0.4, 37.0, 1.7], [x1 - 0.5, 40.9, 2.3], [x0 + 0.45, 38.8, 1.5], [x1 - 1.0, 32.75, 1.3]] as const) kit.plant(x, z, h);
  f.laptop(x1 - 0.95, 0.74, 35.0, 0);
  room.people('garden', [{ at: { u: x1 - 0.95, v: 34.4 }, heading: 0, kind: 'studying', seat: 0.45, pose: 'laptop' }, { at: { u: x1 - 0.95, v: 37.8 }, heading: 0, kind: 'studying', seat: 0.45, chat: true }, { at: { u: x1 - 0.95, v: 39.4 }, heading: Math.PI, kind: 'studying', seat: 0.45, chat: true }]);
  room.seat(x0 + 0.72, 0, 40.63, Math.PI / 2, [x0 + 1.6, 40.6], 0.42, 'Rest among the plants');
}

export function tutors(room: Room, kit: Kit, garden: THREE.Material, boards: Boards): void {
  const { f } = kit, high = CEILING, x0 = 1.4, x1 = WAY[0], z0 = 32.4, z1 = 46.6, near = WALL.porch[1], people: Sitter[] = [];
  room.box(kit.rug, x0 - 0.2, x1 - 0.1, -0.3, 0, z0 - 0.2, z1 + 0.2, 'walk'); room.box(kit.tiles, x0 - 0.2, X(WALL.south), high, high + 0.02, z0 - 0.2, z1 + 0.2);
  kit.outer('e', WALL.south, near - THICK, z1 + 0.2 + WALL.north, 0, high, [{ ...GLASS.tutors, a: Math.max(GLASS.tutors.a, near + 0.2), outlook: garden, panes: 3 }]);
  room.box(kit.white, x0 - 0.2, x0, 0, high, z0, z1, true); room.box(kit.white, x0 - 0.2, x1 + 0.1, 0, high, z0 - 0.5, z0, true); room.box(kit.teal, x0 - 0.2, x1 + 0.1, 0, high, z1, z1 + 0.2, true);
  written(room, kit, boards.tree, x0 + 0.03, 1.65, 36.6, Math.PI / 2, 5.4); written(room, kit, boards.bayes, x0 + 0.03, 1.65, 43, Math.PI / 2, 5.4);
  kit.hang(boards.pages, 5.6, 1.72, z1 - 0.04, Math.PI, 3.0, 1.76);
  // Six islands for four, with a tutor going round.
  for (const [i, z] of [35.4, 39.4, 43.4].entries()) for (const [j, x] of [3.7, 7.6].entries()) {
    f.table(x, z, 0, 1.6, 1.1, OAK, COAL);
    for (const s of [-1, 1]) for (const k of [-0.4, 0.4]) {
      const yours = i === 1 && j === 1 && s === 1 && k > 0, here = !yours && (i * 7 + j * 5 + (s > 0 ? 2 : 0) + (k > 0 ? 1 : 0)) % 6 < 2;
      f.chair(x + k, z + s * 0.82, s > 0 ? Math.PI : 0, (i + j) % 2 ? TEAL : 0x5d6b73);
      if (yours) room.seat(x + k, 0, z + s * 0.8, Math.PI, [x + k, z + 1.5], 0.45, 'Ask a tutor');
      if (here) { people.push({ at: { u: x + k, v: z + s * 0.8 }, heading: s > 0 ? Math.PI : 0, kind: 'studying', seat: 0.45, pose: k > 0 ? 'laptop' : 'sit', chat: k < 0 }); f.laptop(x + k, 0.74, z + s * 0.3, s > 0 ? Math.PI : 0, i % 2 ? 0x3a3d42 : undefined); }
    }
    kit.ring(x, high, z, 1.1);
  }
  people.push({ at: { u: 6.45, v: 40.2 }, heading: 1.9, kind: 'studying', pose: 'point', look: { top: 0x4f9a9a } }, { at: { u: 2.2, v: 37.4 }, heading: -Math.PI / 2, kind: 'studying', pose: 'think' });
  room.people('155', people); f.bins(3, z0 + 0.32, 0); kit.plant(x0 + 0.5, z1 - 0.6, 1.6, 0);
}
