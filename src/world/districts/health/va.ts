import type { FacadeBuilder, FacadeEdge } from '../facadeKit';
import { box, Build, offsetRing, type Ring } from './kit';

/** Cruciform bed tower, measured from the LiDAR roof. */
const TOWER: Ring = [[477, 555], [525, 555], [525, 600], [568, 600], [568, 648], [525, 648], [525, 690], [477, 690], [477, 648], [431, 648], [431, 600], [477, 600]];
const FLOORS = [2.1, 6.6, 11.1, 15.6, 20.1, 24.6];
const ROOF = 29.2;

/** VA Medical Center: concrete balcony bands on a cross plan, braced by eight concrete stair towers. */
export const vaMedicalCenter: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const blocks = [[433, 477, 556, 600, 2.1], [525, 567.4, 555.4, 600, 3.2], [434, 477, 648, 690, 2.1], [525, 567.8, 648, 689, 2.1]] as const;
  for (const [x0, x1, z0, z1, top] of blocks) {
    const ring = box(x0, x1, z0, z1), foot = b.body(p.glassDark, ring, top, { roof: p.roofWhite });
    for (const e of b.edges(ring)) {
      b.openings(p.plaster, e, foot, top + 0.7, { rows: [[-3, -0.6]], bay: 6, pier: 1, end: 2, frame: p.charcoal, lites: 4 });
      b.clad(p.plaster, e, 0.4, 1.7, 0, e.length, 0.9);
    }
  }
  const core = offsetRing(TOWER, -2.1), foot = b.foot(TOWER);
  b.prism(p.roofWhite, p.glassDark, core, foot, ROOF);
  b.blockRing(TOWER, foot, ROOF);
  for (const y of [...FLOORS.slice(1), ROOF]) b.prism(p.roofWhite, p.concretePale, TOWER, y - 0.45, y);
  for (const e of b.edges(TOWER)) {
    b.clad(p.plaster, e, foot, 3.5, 0, e.length, 0.1, -0.25);
    for (const y of FLOORS.slice(1)) {
      b.on(p.plaster, e, -0.05, e.length + 0.05, y - 0.7, y + 1.05, -0.2, 0.32);
      b.on(p.concreteDark, e, 0, e.length, y - 0.78, y - 0.7, -0.25, 0.3);
    }
    b.on(p.plaster, e, -0.05, e.length + 0.05, ROOF - 1.6, ROOF + 0.9, -0.2, 0.36);
    b.uprights(p.concretePale, e, 3, ROOF - 1, 7.2, 0.5, 0.6, -2.1);
    b.uprights(p.charcoal, e, 3, ROOF - 1, 1.8, 0.07, 0.1, -2.08);
  }
  b.body(p.concretePale, box(490, 512, 610, 636), 36.7);
  for (const [x, z, yaw] of [[453, 612, 0], [453, 636, 0], [546, 612, 0], [546, 636, 0], [488, 576, 0], [514, 576, 0], [488, 668, 0], [514, 668, 0]] as const) b.solar(x, z, ROOF, 17, 17, yaw);
  b.plant(p.unit, box(446, 462, 620, 630), ROOF, 2.6);
  b.plant(p.unit, box(540, 556, 620, 630), ROOF, 2.6);

  // Stair towers and white diamond bracing at the end of each arm.
  const ends = [b.face(TOWER, 501, 555), b.face(TOWER, 568, 624), b.face(TOWER, 501, 690), b.face(TOWER, 431, 624)];
  for (const e of ends) bracedEnd(b, e);

  const name = b.face(TOWER, 454, 648);
  const u = name.dir[0] > 0 ? 9 : name.length - 9;
  b.sign('VA Medical Center', name, u, ROOF - 0.35, 2, '#24408a', 0.2, '700 92px Arial, sans-serif');
  const lobby = b.face(TOWER, 501, 690), g = b.ground(501, 692);
  b.on(p.glassDark, lobby, 15, lobby.length - 15, g - 0.3, g + 4, -0.1, 0.1);
  b.doors(lobby, lobby.length / 2, g, 5.4, 2.7, 0.02);
  return b.done();
};

function bracedEnd(b: Build, e: FacadeEdge) {
  const p = b.p, mid = e.length / 2, reach = 13.6;
  for (const s of [-1, 1]) {
    const [x, z] = b.at(e, mid + s * reach, 4.4), low = b.ground(x, z) - 1.5;
    b.mass(p.panel, x, z, low, 33.3, 5, 9, e.yaw);
    for (const [u, dir] of [[mid + s * (reach + 6.4), s]] as const) {
      // Narrow outer trusses tie the towers back to the balcony slabs.
      const [ax, az] = b.at(e, u, 1.3);
      b.box(p.white, ax, az, FLOORS[0], ROOF, 0.5, 0.5, e.yaw);
      FLOORS.forEach((y, i) => {
        const [tx, tz] = b.at(e, u - dir * 3.9, 1.3), top = FLOORS[i + 1] ?? ROOF;
        b.bar(p.white, [ax, y, az], [tx, y, tz], 0.3);
        b.bar(p.white, i % 2 ? [ax, y, az] : [tx, y, tz], i % 2 ? [tx, top, tz] : [ax, top, az], 0.3);
      });
    }
  }
  const half = reach - 2.5, step = half;
  for (let i = 0; i < FLOORS.length; i++) {
    const y0 = FLOORS[i], y1 = FLOORS[i + 1] ?? ROOF;
    for (let k = -1; k < 1; k++) {
      const flip = (i + k + 2) % 2, u0 = mid + k * step, u1 = u0 + step;
      const [a, c] = [b.at(e, flip ? u0 : u1, 1.9), b.at(e, flip ? u1 : u0, 1.9)];
      b.bar(p.white, [a[0], y0, a[1]], [c[0], y1, c[1]], 0.55);
    }
    const [n, m] = [b.at(e, mid - half, 1.9), b.at(e, mid + half, 1.9)];
    b.bar(p.white, [n[0], y1, n[1]], [m[0], y1, m[1]], 0.3);
  }
}

/** Drive-through canopy at the south entrance. */
export const vaCanopy: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  b.prism(p.roofWhite, p.concretePale, box(490.5, 512.2, 701.9, 722.5), 1, 2.6);
  for (const x of [493, 509.8]) for (const z of [705, 719.6]) { const g = b.ground(x, z); b.mass(p.concrete, x, z, g - 0.8, 1, 1.1, 1.1); }
  b.box(p.concretePale, 501.4, 696, 0.6, 1.1, 10, 12);
  b.label('VA Medical Center', 501.3, 1.8, 722.56, 0, 0.9, '#24408a', '700 92px Arial, sans-serif');
  return b.done();
};

/** Original spinal cord injury building: bands of pink terracotta under a brown roof. */
export const spinalNorth: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const ring: Ring = [[584.5, 555.8], [599.5, 555.7], [599.6, 560.3], [606.9, 560.3], [607, 563.7], [614.1, 563.6], [614.3, 582.2], [621.3, 582.1], [621.3, 578], [646.5, 577.9], [646.5, 581.9], [659.6, 581.8], [659.8, 608.6], [585, 609]];
  const low: Ring = [[567.4, 614.4], [576.3, 614.4], [576.3, 609], [607, 609], [607.1, 614.5], [595.7, 614.5], [595.8, 625.6], [567.4, 625.8]];
  for (const [r, top] of [[ring, 6], [low, 1.2]] as const) {
    const foot = b.body(p.glassDark, r, top, { roof: p.roofBrown });
    for (const e of b.edges(r)) b.openings(p.pink, e, foot, top + 0.6, { rows: [[-4, -2], [1.4, 3.4]].filter(([, h]) => h < top - 0.5) as Array<[number, number]>, bay: 5, pier: 1.2, end: 1.6, frame: p.charcoal, lites: 3 });
  }
  return b.done();
};

/** Spinal cord injury centre: white two-storey wings folded around garden courts, with planted roofs. */
export const spinalSouth: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const wings: Array<[Ring, number]> = [
    [[[582, 641.7], [622, 637], [626, 664], [604.4, 665.8], [578.5, 661.3]], 4.6],
    [[[622, 637], [660.8, 632.4], [664.6, 651.3], [632, 661], [626, 662]], 3.8],
    [[[604.4, 663], [632, 661], [638.4, 682.4], [603, 684.6]], 4.6],
    [[[575.4, 686.6], [603, 684.6], [643.9, 682.9], [640.5, 707.1], [576.7, 709.8]], 4.6],
  ];
  for (const [i, [ring, top]] of wings.entries()) {
    const foot = b.body(p.glass, ring, top, { roof: p.roofWhite });
    for (const e of b.edges(ring)) {
      b.openings(p.plaster, e, foot, top + 0.6, { rows: [[-5, -2.6], [-0.2, 2.4]], bay: 4.2, pier: 0.9, end: 2, frame: p.frame, lites: 3 });
      b.on(p.white, e, -0.3, e.length + 0.3, top + 0.6, top + 0.85, -0.2, 1.1);
    }
    if (i === 1) b.box(p.lawn, 643, 646, top, top + 0.15, 26, 14, 0.12);
    if (i === 0) b.solar(599, 651, top, 24, 14, 0.12);
    if (i === 3) b.solar(604, 696, top, 26, 14, 0.04);
  }
  const door = b.face(wings[3][0], 608, 708.5), g = b.ground(608, 710.5);
  b.doors(door, door.length / 2, g, 4, 2.6, 0.34);
  b.on(p.steel, door, door.length / 2 - 6, door.length / 2 + 6, g + 3.4, g + 3.8, 0.3, 5);
  for (const s of [-5, 5]) { const [x, z] = b.at(door, door.length / 2 + s, 5); b.mass(p.steel, x, z, b.ground(x, z) - 0.5, g + 3.4, 0.35, 0.35); }
  return b.done();
};
