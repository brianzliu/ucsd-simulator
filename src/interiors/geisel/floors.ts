/** What stands on the five floors of the tower. Stacks run from the core towards the glass, with places to read along the windows. */
import type { Library } from './props';
import { EIGHT, FIVE, FOUR, on, SEVEN, SIDES, SIX, UPPER_CORE, type Floor } from './shell';
import type { Signs } from './signs';
import type { Stacks } from './stacks';

const at = (side: number, out: number, along: number): [number, number] => on(side, out, along) as [number, number];
const CORNERS = [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const;

export function furnish(f: Library, stacks: Stacks, signs: Signs): void {
  four(f, stacks);
  // Reading tables to the south and west on floor 5, to the north and east on floor 7.
  middle(f, stacks, FIVE, [0, 3], ['N', 'P', 'PN', 'PR'], 0x4f6b70, 0x8a5a34); middle(f, stacks, SEVEN, [1, 2], ['Q', 'R', 'S', 'T'], 0x6d5a72, 0x5d6f64);
  six(f, stacks, signs); eight(f, stacks, signs);
}

function four(f: Library, stacks: Stacks): void {
  const { y } = FOUR, calls = ['DS 7', 'PL 2', 'DS 8', 'PL 7'];
  for (let side = 0; side < 4; side++) {
    // Shorter by the lifts.
    for (let i = 0; i < 7; i++) stacks.range(...at(side, side === 3 ? 12.9 : 12.4, (i - 3) * 2.2), SIDES[side] + Math.PI / 2, side === 3 ? 3 : 4, y, `${calls[side]}${i * 11 + 10}`);
    const soft = side === 1 || side === 2;
    for (let i = 0; i < 8; i++) {
      const along = (i - 3.5) * 2.744;
      if (soft && (i === 1 || i === 6 || i === 3)) { f.lounge(...at(side, 15.9, along), SIDES[side] + 0.12, 0x9a5a40, y); continue; }
      if (soft && i === 4) { f.roundTable(...at(side, 16.1, along - 1.2), 0.5, 0xa98455, y, 0.45); f.lounge(...at(side, 15.9, along), SIDES[side] - 0.12, 0x9a5a40, y); continue; }
      f.carrel(...at(side, 16.8, along), SIDES[side], y); f.deskChair(...at(side, 16.15, along), SIDES[side] + ((i * 3 + side) % 5 - 2) * 0.08, 0x4c4238, y);
    }
  }
  for (const [i, [sx, sz]] of CORNERS.entries()) { group(f, sx * 12, sz * 12, i, y); f.plant(sx * 14.2, sz * 14.2, 1.8, y); }
  f.bins(6.8, UPPER_CORE + 0.3, 0, y); f.cart(...at(1, 9.4, 0.5), 1.5, y);
}

function middle(f: Library, stacks: Stacks, { y }: Floor, tables: readonly number[], letters: readonly string[], cloth: number, leather: number): void {
  for (let side = 0; side < 4; side++) {
    const yaw = SIDES[side], open = tables.includes(side);
    for (let i = 0; i < 10; i++) {
      const along = (i - 4.5) * 2.36, call = `${letters[side]} ${i * 37 + side * 9 + 12}`;
      stacks.range(...at(side, 14.7, along), yaw + Math.PI / 2, 5, y, call);
      if (!open) stacks.range(...at(side, 20.2, along), yaw + Math.PI / 2, 3, y, call);
    }
    if (open) {
      for (const along of [-7.4, 0, 7.4]) table(f, at(side, 19.4, along), yaw, y, 5.2);
      for (let i = 0; i < 6; i++) {
        const along = [-8.9, -5.7, -1.7, 1.7, 5.7, 8.9][i];
        f.lounge(...at(side, 22.6, along), yaw + (i % 2 ? -0.12 : 0.12), i % 4 < 2 ? cloth : leather, y);
        if (i % 2) f.roundTable(...at(side, 22.9, along - 1.6), 0.5, 0xa98455, y, 0.45);
      }
      f.plant(...at(side, 23.2, -11.6), 1.9, y); f.plant(...at(side, 23.2, 11.6), 1.7, y);
    } else for (let i = 0; i < 8; i++) {
      const along = (i - 3.5) * 2.744;
      f.carrel(...at(side, 23.7, along), yaw, y); f.deskChair(...at(side, 23.05, along), yaw + ((i * 5 + side) % 7 - 3) * 0.07, 0x3d4a50, y);
    }
  }
  for (const [i, [sx, sz]] of CORNERS.entries()) {
    group(f, sx * 13.9, sz * 13.9, i, y); f.plant(sx * 17.1, sz * 17.1, 1.9, y);
    f.sofa(sx * 14, sz * 16.6, sz > 0 ? 0 : Math.PI, 2, i % 2 ? cloth : leather, y);
  }
  f.printer(-UPPER_CORE - 0.42, -7.2, -Math.PI / 2, y); f.bins(6.8, UPPER_CORE + 0.3, 0, y); f.cart(...at(tables[0], 11.2, -9.4), 0.2, y);
}

/** Round table for four. */
function group(f: Library, x: number, z: number, turn: number, y: number): void {
  f.roundTable(x, z, 1.2, 0xa98455, y);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.6 + turn; f.chair(x - Math.sin(a) * 0.95, z - Math.cos(a) * 0.95, a, 0x7a5638, y, 0x5a4330); }
}

function six(f: Library, stacks: Stacks, signs: Signs): void {
  const { y } = SIX;
  // Ranges run from the core towards the glass, so every aisle ends in a view.
  const shelves = [['BF 1', 'BF 721', 'BJ 1', 'BL 80', 'BQ 40', 'BX 9', 'CB 3', 'CC 72', 'D 16', 'D 810'], ['E 98', 'E 184', 'F 861', 'F 1219', 'G 70', 'GB 5', 'GC 11', 'GN 33', 'GR 1', 'GV 7'], ['H 61', 'HB 71', 'HC 79', 'HD 30', 'HF 54', 'HM 24', 'HN 59', 'HQ 10', 'HT 1', 'HV 6'], ['JA 7', 'JC 11', 'JF 20', 'JK 1', 'JX 19', 'K 23', 'KF 45', 'L 7', 'LB 10', 'LC 19']];
  for (let side = 0; side < 4; side++) for (let i = 0; i < 10; i++) {
    const along = (i - 4.5) * 2.36, yaw = SIDES[side] + Math.PI / 2;
    stacks.range(...at(side, 14.7, along), yaw, 5, y, shelves[side][i]);
    if (side === 1 || side === 2) stacks.range(...at(side, 21.4, along), yaw, 5, y, shelves[side][i]);
  }
  // East and north: study desks at the glass, a window bay each.
  for (const side of [1, 2]) for (let i = 0; i < 8; i++) {
    const along = (i - 3.5) * 2.744, turn = ((i * 5 + side) % 7 - 3) * 0.07;
    f.carrel(...at(side, 30.5, along), SIDES[side], y); f.deskChair(...at(side, 29.85, along), SIDES[side] + turn, 0x4c4238, y);
    if (i % 3 === 1) { const [x, z] = at(side, 30.45, along - 0.2); f.books(x, y + 0.745, z, i, 2 + i % 3); }
  }
  for (const side of [1, 2]) for (const along of [-7, 0, 7]) table(f, at(side, 26.8, along), SIDES[side], y, 4);
  // South and west: long tables, then armchairs at the glass.
  for (const side of [0, 3]) {
    for (const along of [-8.4, 0, 8.4]) for (const out of [20.4, 25.6]) table(f, at(side, out, along), SIDES[side], y, 5.2);
    for (let i = 0; i < 6; i++) {
      const along = [-10.6, -7.6, -4.2, -1.2, 2.2, 5.2][i] + 2.7, color = side === 3 ? 0x8a5a34 : 0x4f6b70;
      f.lounge(...at(side, 28.9, along), SIDES[side] + (i % 2 ? -0.12 : 0.12), color, y);
      if (i % 2) f.roundTable(...at(side, 29.2, along - 1.5), 0.5, 0xa98455, y, 0.45);
      if (i % 3 === 0) f.footstool(...at(side, 29.85, along), SIDES[side], color, y);
    }
    f.plant(...at(side, 29.6, -11), 1.8, y); f.plant(...at(side, 29.6, 11.2), 2.1, y);
  }
  // The four corners step back between the wings.
  for (const [i, [sx, sz]] of CORNERS.entries()) {
    f.sofa(sx * 14.4, sz * 19.5, sz > 0 ? 0 : Math.PI, 3, [0x5d6f64, 0x4f6b70, 0x6b5a48, 0x8a5a34][i], y); f.sofa(sx * 19.4, sz * 14.6, sx * Math.PI / 2, 2, [0x5d6f64, 0x4f6b70, 0x6b5a48, 0x8a5a34][i], y);
    group(f, sx * 16.4, sz * 16.4, i, y);
    f.carrel(sx * 14.6, sz * 23.8, sz > 0 ? 0 : Math.PI, y); f.deskChair(sx * 14.6, sz * 23.15, sz > 0 ? 0 : Math.PI, 0x4c4238, y); f.carrel(sx * 23.8, sz * 14.6, sx * Math.PI / 2, y); f.deskChair(sx * 23.15, sz * 14.6, sx * Math.PI / 2, 0x4c4238, y);
    f.plant(sx * 19.4, sz * 19.4, 1.9, y);
  }
  f.printer(-UPPER_CORE - 0.42, -7.2, -Math.PI / 2, y); f.bins(6.8, UPPER_CORE + 0.3, 0, y);
  f.cart(...at(1, 18, 5.9), 0.3, y); f.cart(...at(2, 18, -3.5), 1.4, y); f.cart(...at(0, 11.2, -9.4), 0.2, y);
  signs.text('West windows →', -UPPER_CORE - 0.012, y + 1.05, -4.6, -Math.PI / 2, 0.2, { ink: '#7c4a2a' });
}

function table(f: Library, [x, z]: [number, number], yaw: number, y: number, w: number): void {
  f.reading(x, z, yaw, w, y);
  const c = Math.cos(yaw), s = Math.sin(yaw), n = Math.round(w / 1.3);
  for (let i = 0; i < n; i++) for (const side of [-1, 1]) {
    const a = (i + 0.5) * w / n - w / 2, b = side * (0.9 + (i * 3 + side + 4) % 3 * 0.05);
    f.chair(x + a * c + b * s, z - a * s + b * c, yaw + (side > 0 ? Math.PI : 0), 0x7a5638, y, 0x5a4330);
    if ((i * 2 + side + Math.round(x + z)) % 3 === 0) { const d = side * 0.36; f.notes(x + (a + 0.1) * c + d * s, y + 0.75, z - (a + 0.1) * s + d * c, yaw + (side > 0 ? Math.PI : 0)); }
  }
}

function eight(f: Library, stacks: Stacks, signs: Signs): void {
  const { y } = EIGHT, calls = [['Z 4', 'Z 116', 'Z 232', 'Z 253'], ['Z 473', 'Z 551', 'Z 665', 'Z 674'], ['Z 695', 'Z 711', 'Z 718', 'Z 731'], ['Z 1003', 'Z 1037', 'Z 2010', 'Z 6621']];
  for (let side = 0; side < 4; side++) {
    const yaw = SIDES[side], put = (out: number, along: number): [number, number] => on(side, out, along) as [number, number];
    [-6.6, -4.2, 4.2, 6.6].forEach((along, i) => { stacks.range(...put(12.3, along), yaw + Math.PI / 2, 3, y, calls[side][i], 3, false, 0x9b8a6c); });
    for (let i = 0; i < 8; i++) {
      const along = (i - 3.5) * 2.744;
      // The middle of the west and south sides is for sitting back.
      if ((side === 3 || side === 0) && (i === 3 || i === 4)) { f.lounge(...put(15.6, along * 0.8), yaw + (i === 3 ? 0.14 : -0.14), 0x8a5a34, y); f.footstool(...put(16.5, along * 0.8), yaw, 0x8a5a34, y); continue; }
      f.carrel(...put(16.85, along), yaw, y); f.deskChair(...put(16.2, along), yaw + ((i * 3 + side) % 5 - 2) * 0.08, 0x3d4a50, y);
    }
    if (side === 3 || side === 0) f.roundTable(...put(15.9, 0), 0.5, 0xa98455, y, 0.45);
  }
  for (const [i, [sx, sz]] of CORNERS.entries()) {
    const out = Math.atan2(sx, sz);
    f.pod(sx * 13.6, sz * 11.2, sx * Math.PI / 2, y); f.pod(sx * 11.2, sz * 13.6, sz > 0 ? 0 : Math.PI, y);
    f.plant(sx * 14.4, sz * 14.4, 1.7 + i * 0.12, y); f.roundTable(sx * 9.9, sz * 9.9, 0.9, 0xa98455, y); for (const a of [out, out + Math.PI]) f.chair(sx * 9.9 - Math.sin(a) * 0.78, sz * 9.9 - Math.cos(a) * 0.78, a, 0x7a5638, y, 0x5a4330);
  }
  f.bins(6.8, UPPER_CORE + 0.3, 0, y);
  signs.text('Shh', UPPER_CORE + 0.012, y + 1.5, 5.8, Math.PI / 2, 0.7, { ink: '#20384a', weight: 800 });
}
