import * as THREE from 'three';
import { sampleElevation } from '../../terrain';
import type { FacadeContext, FacadeResult } from '../facadeKit';
import { type Face, MuirSite, type Range, type Ring, sidesOf } from './kit';

const palette = (site: MuirSite) => ({
  ...site.pal,
  white: site.materials.plain(0xc9c3b6, 0.9),
  smooth: site.materials.masonry(0xe0d6c4),
  teal: site.materials.plain(0x2f7d78, 0.5, 0.2),
  mesh: site.materials.plain(0x2a2f33, 0.5, 0.4),
});
type Palette = ReturnType<typeof palette>;

/** Storey floors counted down from the roof until they reach the ground beside this wall. */
function storeys(face: Face, u: number, roof: number, height: number) {
  const along = face.side === 'n' || face.side === 's';
  const out = face.side === 's' || face.side === 'e' ? 1 : -1;
  const ground = along ? sampleElevation(u, face.at + out) : sampleElevation(face.at + out, u);
  const floors: number[] = [];
  for (let y = roof - height; y > ground - 0.7; y -= height) floors.push(y);
  return { floors, ground };
}

/** Unbroken vertical window strip: a casement over a solid panel on each floor. */
function windowStrip(face: Face, p: Palette, u: number, width: number, roof: number, height: number, tall = false) {
  const { floors, ground } = storeys(face, u, roof, height);
  const span: Range = [u - width / 2, u + width / 2];
  const low = Math.max(ground, (floors.at(-1) ?? roof) - 0.1);
  face.box(p.dark, span, [low, roof - 0.25], [0, 0.03]);
  const lights = width > 1.9 ? 3 : width > 1.1 ? 2 : 1;
  for (const y of floors) {
    if (!tall) face.box(p.panel, [span[0] + 0.05, span[1] - 0.05], [Math.max(y + 0.05, ground), y + 0.8], [0.02, 0.06]);
    face.repeat([span[0] + 0.05, span[1] - 0.05], lights, (c, w) =>
      face.box(p.glass, [c - w / 2 + 0.04, c + w / 2 - 0.04], [Math.max(y + (tall ? 0.3 : 0.86), ground), y + height - 0.32], [0.02, 0.05]));
    face.box(p.frame, span, [y + height - 0.32, y + height - 0.24], [0.02, 0.08]);
  }
}

/** Column of small square openings, as on the stair and bathroom bays. */
function slots(face: Face, p: Palette, u: number, width: number, roof: number, height: number) {
  const { floors, ground } = storeys(face, u, roof, height);
  for (const y of floors) if (y + 1.1 > ground) {
    face.box(p.dark, [u - width / 2, u + width / 2], [y + 1.1, y + 2.2], [0, 0.02]);
    face.box(p.board, [u - width / 2 - 0.05, u + width / 2 + 0.05], [y + 0.95, y + 1.1], [0, 0.14]);
  }
}

/** Painted block infill between the concrete piers, jointed at each floor. */
function infill(face: Face, p: Palette, u: Range, roof: number, height: number) {
  const { floors, ground } = storeys(face, (u[0] + u[1]) / 2, roof, height);
  face.box(p.white, u, [ground - 0.4, roof - 0.3], [0, 0.03]);
  for (const y of floors) face.box(p.joint, u, [y - 0.03, y + 0.03], [0.03, 0.036]);
}

/** Row of clipped shrubs in a planter. */
function hedge(site: MuirSite, [x0, x1]: Range, [z0, z1]: Range, y: number) {
  const leaf = site.materials.plain(0x55703c, 0.95), alongX = x1 - x0 > z1 - z0, length = alongX ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round((length - 0.6) / 0.8));
  for (let i = 0; i < n; i++) {
    const t = 0.3 + (length - 0.6) * (i + 0.5) / n, r = 0.42 + 0.1 * Math.sin(i * 2.4 + x0);
    site.geometry(leaf, new THREE.IcosahedronGeometry(r, 1).scale(1, 0.85, 1).translate(alongX ? x0 + t : (x0 + x1) / 2, y + r * 0.4, alongX ? (z0 + z1) / 2 : z0 + t));
  }
}

interface BalconyOptions { rail: THREE.Material; solid: boolean; out: number }

/** Stacked balconies over dark glazing. */
function balconies(face: Face, p: Palette, u: Range, roof: number, height: number, { rail, solid, out }: BalconyOptions) {
  const { floors, ground } = storeys(face, (u[0] + u[1]) / 2, roof, height);
  face.box(p.dark, u, [ground, roof - 0.5], [0, 0.03]);
  for (const y of floors) {
    if (y + 0.3 > ground) {
      face.box(p.board, u, [y - 0.22, y], [0, out]);
      if (solid) face.box(rail, u, [y, y + 0.95], [out - 0.16, out]);
      else {
        for (const h of [0.1, 1.02]) face.box(rail, u, [y + h, y + h + 0.05], [out - 0.08, out - 0.03]);
        const count = Math.round((u[1] - u[0]) / 0.28);
        face.repeat(u, count, (c) => face.box(rail, [c - 0.015, c + 0.015], [y + 0.1, y + 1.05], [out - 0.07, out - 0.04]));
      }
    }
    face.repeat([u[0] + 0.15, u[1] - 0.15], 3, (c, w) => face.box(p.glass, [c - w / 2 + 0.05, c + w / 2 - 0.05], [Math.max(y + 0.1, ground), y + height - 0.45], [0.03, 0.06]));
  }
  for (const c of u) face.box(p.board, [c - 0.14, c + 0.14], [ground - 0.4, roof], [0, out]);
}

/** Top two floors that project from a corner bay, with one square window. */
function overhang(face: Face, p: Palette, u: Range, roof: number) {
  face.box(p.board, u, [roof - 5.7, roof], [0, 1.15]);
  const c = (u[0] + u[1]) / 2;
  face.box(p.dark, [c - 0.8, c + 0.8], [roof - 3.6, roof - 2.2], [1.15, 1.17]);
  face.box(p.glass, [c - 0.72, c + 0.72], [roof - 3.52, roof - 2.28], [1.15, 1.19]);
  face.box(p.joint, u, [roof - 1.25, roof - 1.19], [1.15, 1.162]);
}

function floorJoints(face: Face, p: Palette, u: Range, roof: number, height: number) {
  for (const y of storeys(face, (u[0] + u[1]) / 2, roof, height).floors) face.box(p.joint, u, [y - 0.03, y + 0.03], [0, 0.01]);
}

type Unit = readonly [x: number, z: number, w: number, d: number, h: number];
/** Main door: wall side, wall plane, centre along it and width. */
type Door = readonly [side: 'n' | 's' | 'e' | 'w', at: number, u: number, width: number];
interface Hall { door: Door; units: Unit[]; planters: readonly [x: Range, z: Range][]; ring: Ring; top: number; core: { x: Range; z: Range; top: number }[]; stacks: Side4; quads: string; name: string; centre: [number, number] }
type Side4 = { side: string; u: Range }[];

/**
 * Tioga and Tenaya share a plan: paired wings with cantilevered corner rooms on the courtyard ends,
 * window strips beside white block infill, and a stack of lounge balconies in the middle.
 */
function residenceHall({ door, units, planters, ring, top, core, stacks, quads, name, centre }: Hall) {
  return (context: FacadeContext): FacadeResult => {
    const site = MuirSite.forBuilding(context), p = palette(site), height = 2.77;
    const xs = ring.map(([x]) => x), zs = ring.map(([, z]) => z);
    const foot = site.foot([Math.min(...xs), Math.max(...xs)], [Math.min(...zs), Math.max(...zs)]);
    const deck = top - 1.1;
    site.roofscape(p.board, ring, deck, top, units);
    site.walls(p.board, ring, [foot, deck - 0.05], (face, u, length) => {
      floorJoints(face, p, u, top, height);
      const middle = (u[0] + u[1]) / 2;
      if (stacks.some((stack) => stack.side === face.side && middle > stack.u[0] && middle < stack.u[1])) {
        if (length > 3) balconies(face, p, [u[0] + (length > 8 ? 2.9 : 0.4), u[1] - 0.4], Math.max(...core.map((part) => part.top)) - 1.6, height, { rail: p.board, solid: true, out: 0.8 });
        else if (length > 1.8) slots(face, p, middle, 0.9, top, height);
        return;
      }
      if (length < 1.3) return;
      if (length < 2.4) { windowStrip(face, p, middle, length - 0.5, top, height); return; }
      if (length < 5.2) { windowStrip(face, p, middle, 1.5, top, height); return; }
      // `outer` is the end of the wall farther from the building's centre.
      const reference = face.side === 'n' || face.side === 's' ? centre[0] : centre[1];
      const dir = middle > reference ? -1 : 1, outer = dir === 1 ? u[0] : u[1];
      const place = (a: number, b: number): Range => dir === 1 ? [outer + a * length, outer + b * length] : [outer - b * length, outer - a * length];
      if (length > 8.5) {
        if (quads.includes(face.side)) overhang(face, p, place(0, 0.44), top);
        slots(face, p, outer + dir * 0.5 * length, 0.8, top - (quads.includes(face.side) ? 0 : 0), height);
        infill(face, p, place(0.56, 0.8), top, height);
        windowStrip(face, p, outer + dir * 0.89 * length, 1.5, top, height);
      } else {
        windowStrip(face, p, outer + dir * 0.24 * length, 1.4, top, height);
        infill(face, p, place(0.42, 0.68), top, height);
        slots(face, p, outer + dir * 0.82 * length, 0.8, top, height);
      }
    });
    for (const { x, z, top: height } of core) {
      const plan: Ring = [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]], thin = z[1] - z[0] < 3, floor = thin ? height - 0.05 : height - 1;
      site.box(p.board, x, [deck - 0.1, floor - 0.05], z);
      if (thin) continue;
      const [cx, cz, w, d] = [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2, x[1] - x[0], z[1] - z[0]];
      site.roofscape(p.board, plan, floor, height, d > 25 ? [] : [[cx - w * 0.28, cz - d * 0.2, 3, 2.2, 1.3], [cx + w * 0.22, cz - d * 0.18, 2.4, 2.6, 1.5], [cx, cz + d * 0.24, 4.4, 1.6, 1.2]]);
    }
    // Guard rail of steel posts standing just inside the parapet.
    for (const { side, at, u } of sidesOf(ring)) if (u[1] - u[0] > 5) {
      const edge = site.face(side, at), run: Range = [u[0] + 0.3, u[1] - 0.3];
      edge.repeat(run, Math.round((run[1] - run[0]) / 0.8), (c) => edge.box(p.mesh, [c - 0.025, c + 0.025], [top, top + 0.75], [-0.2, -0.15]));
      edge.box(p.mesh, run, [top + 0.4, top + 0.44], [-0.21, -0.16]);
    }
    const step = site.entrance(door[0], door[1], door[2], { width: door[3], canopy: 2.6 });
    site.face(door[0], door[1]).sign(name, door[2], step + 2.91, 0.2, 3.02);
    for (const [x, z] of planters) {
      const y = sampleElevation((x[0] + x[1]) / 2, (z[0] + z[1]) / 2);
      site.mass(p.board, x, [y - 0.6, y + 0.55], z);
      site.box(site.materials.plain(0x4c3b2b, 1), [x[0] + 0.16, x[1] - 0.16], [y + 0.5, y + 0.58], [z[0] + 0.16, z[1] - 0.16]);
      hedge(site, x, z, y + 0.58);
    }
    return site.finish();
  };
}

export const tiogaHall = residenceHall({
  door: ['e', -529.5, 235.65, 1.8],
  units: [[-549, 219, 1.6, 1.2, 1], [-545, 223, 1.2, 1.2, 0.9], [-547, 249, 1.6, 1.4, 1], [-524, 219, 1.6, 1.2, 1], [-526.4, 248, 1.4, 1.4, 0.9]],
  planters: [[[-527.4, -526.2], [228.2, 233.8]], [[-527.4, -526.2], [237.6, 240.4]]],
  name: 'TIOGA HALL', centre: [-535.7, 234], quads: 'ew', top: 38.9,
  ring: [[-531.4, 215.7], [-531.4, 213.5], [-540.9, 213.5], [-540.9, 215.8], [-543.6, 215.8], [-543.6, 214.4], [-551.9, 214.4], [-551.9, 226.4], [-541.8, 226.4], [-541.8, 227.7], [-543.2, 227.7], [-543.2, 240.7], [-541.8, 240.7], [-541.8, 242.1], [-549.7, 242.1], [-549.7, 254.6], [-541.5, 254.6], [-541.5, 252.5], [-540.1, 252.5], [-540.1, 254.7], [-530.6, 254.7], [-530.6, 252.5], [-527.9, 252.5], [-527.9, 253.9], [-520.1, 253.9], [-520.1, 241.9], [-529.6, 241.9], [-529.6, 240.5], [-527.8, 240.5], [-527.8, 236.8], [-529.5, 236.8], [-529.5, 234.5], [-527.9, 234.5], [-527.9, 227.5], [-529.9, 227.5], [-529.9, 226.2], [-521.8, 226.2], [-521.8, 213.8], [-530, 213.8], [-530, 215.7]],
  core: [{ x: [-540.9, -531.4], z: [213.6, 254.6], top: 43.4 }, { x: [-543.1, -527.95], z: [227.6, 240.6], top: 45.7 }],
  stacks: [{ side: 'n', u: [-541, -531] }, { side: 's', u: [-540.3, -530.5] }, { side: 'e', u: [227.4, 234.6] }, { side: 'w', u: [227.6, 240.8] }],
});

export const tenayaHall = residenceHall({
  door: ['s', 199.6, -503.6, 1.9],
  units: [[-519, 191.4, 2.6, 2, 1.1], [-513.5, 193.4, 1.6, 1.6, 1.2], [-512.6, 196, 2, 1.2, 0.9], [-491, 192, 2.6, 2, 1.1], [-485.4, 193.4, 1.6, 1.6, 1.2], [-488, 203, 1.4, 1.2, 0.9]],
  planters: [[[-501.8, -496.2], [201, 202.2]], [[-508, -505.6], [201.1, 202.2]]],
  name: 'TENAYA HALL', centre: [-502.2, 193], quads: 'ns', top: 33.9,
  ring: [[-482, 188.2], [-483.8, 188.2], [-483.8, 185.4], [-482.4, 185.4], [-482.4, 177.6], [-494.4, 177.6], [-494.4, 187.2], [-496.1, 187.2], [-496.1, 185.9], [-508.3, 185.9], [-508.3, 187.3], [-510, 187.3], [-510, 179.3], [-522.5, 179.3], [-522.5, 187.5], [-520.7, 187.5], [-520.7, 188.9], [-522.2, 188.9], [-522.2, 198.4], [-520.5, 198.4], [-520.5, 201.1], [-521.9, 201.1], [-521.9, 208.9], [-509.9, 208.9], [-509.9, 199.4], [-508.1, 199.4], [-508.1, 200.7], [-504.8, 200.7], [-504.8, 199.6], [-502.4, 199.6], [-502.4, 200.6], [-495.9, 200.6], [-495.9, 199.2], [-494.2, 199.2], [-494.2, 207.2], [-481.8, 207.2], [-481.8, 199.1], [-483.7, 199.1], [-483.7, 197.6], [-482, 197.6]],
  core: [{ x: [-508.2, -496], z: [193, 200.5], top: 37.8 }, { x: [-508.2, -496], z: [186, 187.2], top: 37.8 }],
  stacks: [{ side: 's', u: [-502.5, -495.8] }, { side: 'n', u: [-508.4, -496] }],
});

/** Tamarack: two pale concrete towers with wide dark window strips, joined by a bridge on every floor. */
export function tamarack(context: FacadeContext): FacadeResult {
  const site = MuirSite.forBuilding(context), p = palette(site), top = 38.1, height = 2.8;
  const west: Ring = [[-464.2, 308.8], [-464.2, 316.4], [-465.8, 316.4], [-465.8, 318.3], [-470.4, 318.3], [-470.4, 325.5], [-469.2, 325.5], [-469.2, 328.4], [-470.4, 328.4], [-470.4, 333.6], [-465.4, 333.6], [-465.4, 331.7], [-464, 331.7], [-464, 333.6], [-457.8, 333.6], [-457.8, 331.7], [-456.4, 331.7], [-456.4, 333.6], [-451.7, 333.6], [-451.7, 328.3], [-452.7, 328.3], [-452.7, 325.4], [-451.7, 325.4], [-451.7, 308.8]];
  const east: Ring = [[-427.5, 299.5], [-432.3, 299.5], [-432.3, 301.2], [-433.8, 301.2], [-433.8, 299.5], [-439.9, 299.5], [-439.9, 301.2], [-441.4, 301.2], [-441.4, 299.5], [-446.1, 299.5], [-446.1, 304.6], [-445.1, 304.6], [-445.1, 307.5], [-446.1, 307.5], [-446.1, 316.2], [-444.1, 316.2], [-444.1, 325.3], [-443.1, 325.3], [-443.1, 328.2], [-444.1, 328.2], [-444.1, 333.4], [-439.2, 333.4], [-439.2, 331.4], [-437.8, 331.4], [-437.8, 333.4], [-431.6, 333.4], [-431.6, 331.4], [-430.2, 331.4], [-430.2, 333.4], [-425.4, 333.4], [-425.4, 328.1], [-426.6, 328.1], [-426.6, 325.2], [-425.4, 325.2], [-425.4, 314.7], [-427.5, 314.7], [-427.5, 307.4], [-428.6, 307.4], [-428.6, 304.4], [-427.5, 304.4]];
  for (const ring of [west, east]) {
    site.roofscape(p.smooth, ring, top - 1.1, top, ring === east
      ? [[-436, 306.5, 2.4, 2, 1.2], [-438.4, 316, 3, 1.4, 1], [-432.6, 321.5, 1.6, 1.6, 1.5], [-437, 326, 2.2, 2, 1.1]]
      : [[-461.6, 320, 2.6, 2, 1.2], [-456, 322.4, 1.6, 1.6, 1.4], [-463, 326.6, 2, 2.4, 1.1]]);
    site.walls(p.smooth, ring, [10.6, top - 1.15], (face, u, length) => {
      const middle = (u[0] + u[1]) / 2;
      floorJoints(face, p, u, top, height);
      const screened = ring === west && (face.side === 'n' && face.at < 310);
      if (screened) return;
      if (length > 1.2 && length < 2) {
        // Recessed notch between bays: dark glazing behind one concrete beam a floor.
        face.box(p.dark, u, [11.7, top - 0.4], [0, 0.03]);
        for (const y of storeys(face, middle, top, height).floors) face.box(p.smooth, u, [y - 0.1, y + 0.85], [0.3, 1.1]);
      } else if (length > 2) {
        if (length > 8) for (const f of [0.27, 0.73]) windowStrip(face, p, u[0] + length * f, 2.3, top, height, true);
        else windowStrip(face, p, middle, length > 3.5 ? 2.3 : length - 0.7, top, height, true);
      }
    });
  }
  // Corner rooms on the top two floors step out past the bays below, glazed at the corner.
  for (const [side, at, u, glazed] of [['s', 333.6, [-456.4, -451.7], -452.6], ['s', 333.6, [-470.4, -465.4], -469.5], ['n', 299.5, [-446.1, -441.4], -445.2], ['s', 333.4, [-430.2, -425.4], -426.3], ['e', -425.4, [328.1, 333.4], 332.5]] as ['n' | 's' | 'e', number, Range, number][]) {
    const face = site.face(side, at);
    face.box(p.smooth, u, [top - 5.8, top], [0, 1]);
    for (const y of [top - 5.2, top - 2.7]) {
      face.box(p.dark, [glazed - 0.95, glazed + 0.95], [y, y + 2.1], [1, 1.02]);
      face.box(p.glass, [glazed - 0.88, glazed + 0.88], [y + 0.07, y + 2.03], [1, 1.04]);
    }
  }
  // Stair and lift tower: blank concrete shaft, then two bays behind black mesh.
  site.box(p.smooth, [-464.2, -451.7], [top - 1.2, 41.6], [308.8, 315]);
  site.roofscape(p.smooth, [[-464.2, 308.8], [-451.7, 308.8], [-451.7, 315], [-464.2, 315]], 41.6, 42.2, [[-456, 312.4, 2.4, 1.8, 1]]);
  const stairs = site.face('n', 308.8);
  stairs.box(p.smooth, [-455.2, -451.7], [10.6, 43], [0, 0.9]);
  site.block([-455.2, -451.7], [10.6, 43], [307.9, 308.8]);
  for (const [u0, u1] of [[-458.4, -455.6], [-464, -459]] as Range[]) {
    stairs.box(p.glass, [u0, u1], [14.4, 43], [0.3, 0.34]);
    for (let y = 14.4; y < 43; y += 1.4) stairs.box(p.mesh, [u0, u1], [y - 0.04, y + 0.04], [0.34, 0.42]);
    stairs.repeat([u0, u1], 3, (c, w) => stairs.box(p.mesh, [c - w / 2 - 0.03, c - w / 2 + 0.03], [14.4, 43], [0.34, 0.42]));
    if (u0 < -459) stairs.box(p.glass, [u0 + 0.3, u1 - 0.3], [11.7, 14.2], [0, 0.05]);
  }
  stairs.box(p.smooth, [-459, -458.4], [10.6, 42.4], [0, 0.5]);
  stairs.sign(['TAMARACK', 'APARTMENTS'], -453.45, 16.4, 0.34, 0.94);
  // Lobby door under a slab on two broad posts, and the terrace in front with its low walls, tables and lounge chairs.
  const lobby = site.entrance('n', 308.8, -457, { width: 2.2, canopy: 0 });
  site.box(p.smooth, [-460.4, -453.2], [lobby + 2.95, lobby + 3.2], [303.6, 309]);
  site.box(p.frame, [-460.55, -453.05], [lobby + 3.2, lobby + 3.27], [303.45, 309]);
  for (const x of [-459.9, -454.2]) site.mass(p.smooth, [x - 0.45, x + 0.45], [lobby - 0.6, lobby + 2.95], [304, 304.8]);
  for (const z of [305.4, 307.4]) site.box(site.materials.glass(0xefe6d2, 0xffd08a), [-457.3, -456.7], [lobby + 2.9, lobby + 2.95], [z - 0.3, z + 0.3]);
  site.box(site.materials.masonry(0xb7a493), [-461.2, -452.6], [lobby - 0.5, lobby + 0.05], [299.6, 308.8]);
  site.block([-461.2, -452.6], [lobby - 0.5, lobby + 0.05], [299.6, 308.8], true);
  const y0 = sampleElevation(-463, 302), wood = site.materials.plain(0xb07a45, 0.8), lime = site.materials.plain(0x6f9a35, 0.85);
  const low = (x: Range, z: Range) => {
    site.mass(p.smooth, x, [y0 - 0.6, y0 + 0.5], z);
    site.box(site.materials.plain(0x4c3b2b, 1), [x[0] + 0.15, x[1] - 0.15], [y0 + 0.45, y0 + 0.53], [z[0] + 0.15, z[1] - 0.15]);
    hedge(site, x, z, y0 + 0.5);
  };
  low([-466.5, -465.6], [300.4, 307.4]);
  low([-452.4, -448.4], [306.2, 307.4]);
  for (const [x, z] of [[-463.8, 301.6], [-463.4, 305.4]]) {
    site.box(wood, [x - 0.5, x + 0.5], [y0 + 0.7, y0 + 0.75], [z - 0.5, z + 0.5]);
    site.box(p.mesh, [x - 0.05, x + 0.05], [y0 - 0.1, y0 + 0.7], [z - 0.05, z + 0.05]);
    site.block([x - 0.5, x + 0.5], [y0 - 0.1, y0 + 0.75], [z - 0.5, z + 0.5]);
    for (const s of [-0.95, 0.95]) {
      site.box(lime, [x + s - 0.22, x + s + 0.22], [y0 + 0.4, y0 + 0.45], [z - 0.22, z + 0.22]);
      site.box(lime, [x + s * 1.2 - 0.03, x + s * 1.2 + 0.03], [y0 + 0.45, y0 + 0.85], [z - 0.22, z + 0.22]);
      site.box(p.mesh, [x + s - 0.03, x + s + 0.03], [y0 - 0.1, y0 + 0.4], [z - 0.03, z + 0.03]);
    }
  }
  for (const z of [303.6, 305]) {
    const at = [-451.6, -450.6] as Range;
    site.box(lime, at, [y0 + 0.2, y0 + 0.45], [z - 0.45, z + 0.45]);
    site.box(lime, [-451.7, -451.45], [y0 + 0.45, y0 + 0.85], [z - 0.45, z + 0.45]);
    site.block(at, [y0 - 0.1, y0 + 0.45], [z - 0.45, z + 0.45]);
  }
  for (let y = top - height; y > 13; y -= height) {
    site.box(p.smooth, [-451.8, -444], [y - 0.24, y], [316.2, 318.1]);
    for (const z of [316.25, 318.05]) {
      for (const h of [0.35, 0.7, 1.06]) site.box(p.mesh, [-451.7, -444.1], [y + h - 0.03, y + h + 0.02], [z - 0.025, z + 0.025]);
    }
  }
  return site.finish();
}

/** `door` is the side of the long wall with the house's own door. */
const HOUSES: { ring: Ring; top: number; door: 'n' | 's' | 'e' | 'w' }[] = [
  { door: 's', top: 26.5, ring: [[-486.9, 317.2], [-500.8, 317.2], [-500.8, 318.8], [-502.8, 318.8], [-502.8, 323.2], [-500.8, 323.2], [-500.8, 332.3], [-486.9, 332.3], [-486.9, 323], [-485, 323], [-485, 318.6], [-486.9, 318.6]] },
  { door: 'e', top: 23.6, ring: [[-534.5, 282.7], [-526, 282.7], [-526, 285.6], [-521.3, 285.6], [-521.3, 280.9], [-516.2, 280.9], [-516.2, 276.5], [-518.3, 276.5], [-518.3, 267.4], [-532.2, 267.4], [-532.2, 275.7], [-534.5, 275.7]] },
  { door: 'e', top: 26.5, ring: [[-534.2, 306.2], [-528.2, 306.2], [-528.2, 304.1], [-519.1, 304.1], [-519.1, 290.2], [-527.5, 290.2], [-527.5, 287.9], [-532.8, 287.9], [-532.8, 292.9], [-534.2, 292.9]] },
  { door: 's', top: 26.5, ring: [[-510.1, 317.5], [-525.4, 317.5], [-525.4, 323.5], [-523.3, 323.5], [-523.3, 330.1], [-510.1, 330.1], [-510.1, 323.3], [-508.1, 323.3], [-508.1, 318.9], [-510.1, 318.9]] },
  { door: 'w', top: 26.5, ring: [[-534.4, 281.1], [-536.1, 281.1], [-536.1, 279], [-540.5, 279], [-540.5, 281.1], [-549.7, 281.1], [-549.7, 294.9], [-540.4, 294.9], [-540.4, 297], [-536, 297], [-536, 294.9], [-534.4, 294.9]] },
  { door: 'w', top: 26.5, ring: [[-534.2, 304.2], [-535.9, 304.2], [-535.9, 302.2], [-540.2, 302.2], [-540.2, 304.3], [-546.9, 304.3], [-546.9, 317.5], [-540.2, 317.5], [-540.2, 319.5], [-535.8, 319.5], [-535.8, 317.6], [-534.2, 317.6]] },
  { door: 'n', top: 26.5, ring: [[-496.4, 302.1], [-510.4, 302.1], [-510.4, 311.3], [-512.2, 311.3], [-512.2, 317.2], [-498.8, 317.2], [-498.8, 315.6], [-494, 315.6], [-494, 310.2], [-496.4, 310.2]] },
  { door: 'n', top: 23.6, ring: [[-481.8, 317], [-481.8, 314.6], [-473.6, 314.6], [-473.6, 300.6], [-482.9, 300.6], [-482.9, 298.6], [-487.4, 298.6], [-487.4, 305.2], [-491.6, 305.2], [-491.6, 308.7], [-488.6, 308.7], [-488.6, 317]] },
];

/** Tuolumne: a hillside cluster of small concrete walk-ups with paired window strips and teal railings. */
export function tuolumne(context: FacadeContext): FacadeResult {
  const site = MuirSite.forBuilding(context), p = palette(site), height = 2.9;
  for (const { ring, top, door } of HOUSES) {
    const xs = ring.map(([x]) => x), zs = ring.map(([, z]) => z);
    const foot = site.foot([Math.min(...xs), Math.max(...xs)], [Math.min(...zs), Math.max(...zs)]);
    const [cx, cz] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
    site.roofscape(p.board, ring, top - 0.7, top, [[cx - 1.8, cz - 1, 2, 1.4, 0.9], [cx + 1.6, cz - 1.6, 1.4, 1.4, 1.2], [cx + 0.6, cz + 1.5, 2.6, 1, 0.8]]);
    let open = false;
    site.walls(p.board, ring, [foot, top - 0.75], (face, u, length) => {
      const middle = (u[0] + u[1]) / 2, roof = top - 0.9;
      floorJoints(face, p, u, roof, height);
      if (length > 3.9 && length < 5.4) balconies(face, p, [middle - 1.7, middle + 1.7], roof, height, { rail: p.mesh, solid: false, out: 0.9 });
      else if (length > 7.5) {
        for (const f of [0.13, 0.3]) windowStrip(face, p, u[0] + length * f, 1.25, roof, height);
        for (const f of [0.7, 0.87]) windowStrip(face, p, u[0] + length * f, 1.25, roof, height);
        if (face.side === door && !open) {
          open = true;
          site.entrance(face.side, face.at, middle, { width: 1.8, canopy: 1.4 });
        } else slots(face, p, middle, 0.7, roof, height);
      } else if (length > 2.6) windowStrip(face, p, middle, 1.25, roof, height);
    });
  }
  // Shared laundry tower and lounge in the middle of the cluster.
  site.stand(p.board, [-534.1, -529], 28.2, [311.8, 322.5]);
  site.box(site.materials.masonry(0xefebe2), [-533.8, -529.3], [28.2, 28.24], [312.1, 322.2]);
  site.stand(p.board, [-529, -522.4], 19.9, [309.8, 317.6]);
  site.box(site.materials.masonry(0xefebe2), [-528.8, -522.7], [19.9, 19.94], [310.1, 317.3]);
  const lounge = site.face('n', 309.8);
  lounge.repeat([-528.6, -522.8], 3, (u, w) => lounge.box(p.glass, [u - w / 2 + 0.1, u + w / 2 - 0.1], [13.9, 17.2], [0, 0.05]));
  site.face('s', 332.3).sign(['MUIR COLLEGE', 'APARTMENTS'], -493.85, 17, 0.3, 0.04);
  return site.finish();
}
