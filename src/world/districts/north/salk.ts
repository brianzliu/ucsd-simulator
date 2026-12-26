import type * as THREE from 'three';
import { edgesOf, orientRing, type DistrictMaterials, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { groundAsl, Site, type Vec3 } from '../sio/kit';
import { block, box4, edgeNear, faces, on, pane, planter, shrub, up, type Ring, type WallLook } from './kit';

/** Plaza level, and the four levels of the study towers above it (metres above the Geisel datum). */
const PLAZA = 0.68, STUDY = [PLAZA, 3.6, 6.85, 10.1, 13.35] as const;

function salkLook(s: Site) {
  const { m } = s, concrete = s.pattern('panels', 0xbcb1a0);
  const look: WallLook = {
    wall: concrete, frame: m.plain(0x6d7174, 0.45, 0.5), glass: pane(s, 0x5c7178, 0xffd9a0), dark: m.plain(0x24282a, 0.8), metal: m.plain(0x7d8184, 0.45, 0.5), roof: s.tone(0xb4afa5), parapet: 0.35,
    cells: {
      L: { width: 7, gap: 0.6, sill: 0.02, head: 0.1, cols: 6, rows: 1, flex: true }, o: { width: 2.4, gap: 1.1, sill: 0.5, head: 0.7, cols: 2, rows: 2 },
      v: { width: 0.35, gap: 5.4, sill: 0.6, head: 0.6 }, G: { width: 5, gap: 0.4, sill: 0.05, head: 0.9, cols: 4, rows: 3, flex: true },
    },
  };
  return { concrete, look, teak: s.pattern('boardsV', 0xa8743f), travertine: s.pattern('paving', 0xd6ccb8) };
}
type Look = ReturnType<typeof salkLook>;

/** Teak box front with a sliding window beside its shutters. */
function teakFront(s: Site, l: Look, e: FacadeEdge, u0: number, u1: number, y0: number, y1: number, left: boolean) {
  s.onEdge(l.teak, e, u0, u1, up(y0), up(y1), -0.34, 0.1);
  const w = Math.min(1.35, (u1 - u0) * 0.42), a = left ? u0 + 0.18 : u1 - 0.18 - w;
  s.onEdge(l.look.dark, e, a, a + w, up(y0 + 0.75), up(y1 - 0.18), -0.25, 0.03); s.onEdge(l.look.glass, e, a + 0.07, a + w - 0.07, up(y0 + 0.82), up(y1 - 0.25), -0.23, 0.03);
  for (let u = u0 + 0.9; u < u1 - 0.3; u += 0.95) s.onEdge(l.teak, e, u - 0.025, u + 0.025, up(y0), up(y1), -0.25, 0.035);
}

/**
 * One study tower. Blank concrete fins point at the plaza; teak study fronts look out to the west and the
 * court on the first and third floors, with open porches between them.
 */
function studyTower(s: Site, l: Look, ring: Ring) {
  const o = orientRing(ring), { concrete, look } = l;
  for (const y of STUDY.slice(1)) s.prism(concrete, o, up(y - 0.32), up(y));
  s.prism(concrete, o, up(-6), up(PLAZA));
  s.collideRing(o, up(PLAZA + 3), up(STUDY[4] + 0.3));
  for (const e of edgesOf(o)) {
    const open = (faces(e) === 'w' || Math.abs(e.normal[1]) > 0.98) && e.length > 2 && !(Math.abs(e.normal[1]) > 0.98 && Math.min(Math.abs(e.a[1] + 679), Math.abs(e.a[1] + 637.3)) < 1.2);
    if (!open) {
      s.onEdge(concrete, e, -0.02, e.length + 0.02, up(-6), up(STUDY[4] + 0.42), -0.3, 0.3);
      s.collide((e.a[0] + e.b[0]) / 2 - e.normal[0] * 0.15, (e.a[1] + e.b[1]) / 2 - e.normal[1] * 0.15, up(-1), up(4), e.length, 0.3, e.yaw);
      continue;
    }
    for (const u of [0, e.length - 0.3]) s.onEdge(concrete, e, u, u + 0.3, up(-6), up(STUDY[4] + 0.42), -0.5, 0.5);
    s.onEdge(concrete, e, 0, e.length, up(STUDY[4] - 0.32), up(STUDY[4] + 0.42), -0.3, 0.3);
    for (const y of STUDY.slice(1, 4)) s.onEdge(concrete, e, 0, e.length, up(y - 0.36), up(y), -0.3, 0.3);
    for (const k of [1, 3]) {
      const bays = Math.max(1, Math.round(e.length / 4.4)), w = (e.length - 0.6) / bays;
      for (let i = 0; i < bays; i++) { teakFront(s, l, e, 0.3 + w * i, 0.3 + w * (i + 1), STUDY[k], STUDY[k + 1] - 0.36, i % 2 === 0); if (i) s.onEdge(concrete, e, 0.15 + w * i, 0.45 + w * i, up(STUDY[k]), up(STUDY[k + 1]), -0.3, 0.3); }
    }
    s.rail([on(e, 0.3, -0.12), on(e, e.length - 0.3, -0.12)].map(([x, z]) => [x, up(STUDY[2]), z] as Vec3), look.metal, { height: 1, rails: 4, size: 0.04, collide: false });
  }
  // Dark core behind the porches and the ground-floor passage.
  const xs = o.map((p) => p[0]), zs = o.map((p) => p[1]), x0 = Math.min(...xs) + 1.9, x1 = Math.max(...xs) - 1.6, z0 = Math.min(...zs) + 2.6, z1 = Math.max(...zs) - 2.6;
  if (x1 > x0 && z1 > z0) for (const [a, b] of [[0, 1], [2, 3]]) s.box(look.dark, (x0 + x1) / 2, (z0 + z1) / 2, up(STUDY[a]), up(STUDY[b] - 0.32), x1 - x0, z1 - z0, 0, a === 0);
}

interface Lab {
  /** Plaza side of the laboratory and the direction from it to the plaza. */
  front: number; back: number; toPlaza: 1 | -1;
  towers: readonly Ring[];
  links: readonly (readonly [x0: number, x1: number])[];
  stairs: readonly (readonly [x0: number, x1: number])[];
}

const laboratory = (lab: Lab): FacadeBuilder => (context) => {
  const s = Site.facade(context), l = salkLook(s), { concrete, look } = l, z0 = Math.min(lab.front, lab.back), z1 = Math.max(lab.front, lab.back), dir = lab.toPlaza;
  // Laboratory floors (glass) alternate with the deep service floors (concrete).
  const levels = [-5.7, -2.5, PLAZA, 3.65, 6.6, 9.75], roof = 12.95;
  block(s, look, box4(-836, z0, -755.3, z1), levels, roof, (e, i) => faces(e) === 'n' || faces(e) === 's' ? (i % 2 ? 'v' : 'L') : '', { foot: -6.4, depth: 0.7 });
  // Service floors overhang the glass as walkways.
  for (const [z, d] of [[lab.front, dir], [lab.back, -dir]] as const) for (const y of [PLAZA, 6.6]) {
    s.box(concrete, -795.6, z + d * 0.75, up(y - 0.3), up(y), 80.6, 1.5, 0, true, true); s.box(concrete, -795.6, z + d * 1.42, up(y - 0.3), up(y + 1.02), 80.6, 0.16, 0, true);
  }
  // West offices: teak bays towards the ocean. East block: plain ends to the citrus grove.
  const west = box4(-850.8, z0, -836, z1), wall = edgeNear(west, -850.8, (z0 + z1) / 2);
  block(s, look, west, [-3.1, PLAZA, 3.6, 6.85, 10.1], 13.8, (e, i) => faces(e) === 'w' ? '' : i ? 'v' : '', { depth: 0.5 });
  for (const [i, y] of [-2.8, PLAZA, 3.6, 6.85, 10.1].entries()) {
    const next = [PLAZA, 3.6, 6.85, 10.1, 13.4][i], n = 7, w = wall.length / n;
    s.onEdge(concrete, wall, 0, wall.length, up(next - 0.4), up(next + 0.02), 0, 0.42);
    for (let k = 0; k < n; k++) {
      s.onEdge(concrete, wall, k * w - 0.14, k * w + 0.14, up(y - 0.3), up(next), 0, 0.42);
      if (k === 3) { s.onEdge(look.dark, wall, k * w + 0.14, (k + 1) * w - 0.14, up(y), up(next - 0.4), 0, 0.03); continue; }
      s.onEdge(l.teak, wall, k * w + 0.14, (k + 1) * w - 0.14, up(y), up(next - 0.4), 0, 0.1);
      s.onEdge(look.glass, wall, k * w + 0.5, k * w + w * 0.62, up(y + 0.7), up(next - 0.6), 0.09, 0.05);
    }
  }
  block(s, look, box4(-755.3, z0, -740.3, z1), [PLAZA, 3.6, 6.85, 10.1], 13.8, (e, i) => faces(e) === 'e' ? (i % 2 ? '' : 'v') : 'v', { depth: 0.5 });
  s.box(concrete, -752.6, (z0 + z1) / 2, up(13.8), up(16), 3, 6);
  // Ducts and photovoltaics along the roof.
  const solar = s.m.plain(0x2a3543, 0.35, 0.3);
  for (let i = 0; i < 17; i++) for (const k of [-6, 0, 6]) s.box(solar, -832 + i * 4.5, (z0 + z1) / 2 + k, up(roof + 0.3), up(roof + 0.42), 3.7, 4.6);
  // Stair towers on the outer side, with sunken light courts between.
  const outer = lab.back - dir * 4.9;
  for (const [x0, x1] of lab.stairs) {
    const ring = box4(x0, Math.min(outer, lab.back), x1, Math.max(outer, lab.back));
    s.prism(concrete, ring, up(-6.4), up(12.85)); s.collideRing(ring, up(-6), up(12.8));
    s.box(look.dark, x0 - 0.02, lab.back - dir * 0.7, up(1.4), up(12), 0.08, 0.35); s.box(look.dark, x1 + 0.02, lab.back - dir * 0.7, up(1.4), up(12), 0.08, 0.35);
  }
  for (let i = 0; i + 1 < lab.stairs.length; i++) { const a = lab.stairs[i][1], b = lab.stairs[i + 1][0]; s.box(concrete, (a + b) / 2, outer, up(-6), up(1.45), b - a, 0.3, 0, true); }
  // Study towers and the stair links that tie them to the laboratory.
  for (const ring of lab.towers) studyTower(s, l, ring);
  const towerBack = lab.front + dir * 5.6;
  for (const [x0, x1] of lab.links) {
    const cx = (x0 + x1) / 2, cz = (lab.front + towerBack) / 2, d = Math.abs(towerBack - lab.front);
    for (const x of [x0 + 0.15, x1 - 0.15]) for (const [y0, y1] of [[-6, 1.5], [3.3, 4.7], [6.5, 7.9], [9.8, 13.1]]) s.box(concrete, x, cz, up(y0), up(y1), 0.3, d, 0, true);
    for (const y of [PLAZA, 3.6, 6.85, 10.1, 13.1]) s.box(concrete, cx, cz, up(y - 0.3), up(y), x1 - x0, d, 0, y === PLAZA, y === PLAZA);
    s.beam(concrete, [cx, up(PLAZA), lab.front + dir * 0.6], [cx, up(3.5), towerBack - dir * 0.4], 1.4, 0.3); s.beam(concrete, [cx, up(3.6), towerBack - dir * 0.4], [cx, up(6.7), lab.front + dir * 0.6], 1.4, 0.3); s.beam(concrete, [cx, up(6.85), lab.front + dir * 0.6], [cx, up(10), towerBack - dir * 0.4], 1.4, 0.3);
  }
  return s.finish();
};

const studies = (points: Ring, shifts: readonly number[]): Ring[] => shifts.map((d) => points.map(([x, z]): PlanPoint => [x + d, z]));
const LINKS = [[-833.9, -830.8], [-815.6, -812.4], [-797.7, -794.3], [-779.2, -775.8], [-762.1, -759]] as const;
const STAIRS = [[-835.7, -829.3], [-817.6, -810.9], [-799.4, -792.6], [-780.9, -774.1], [-763, -755.8]] as const;
const NORTH_STUDY: Ring = [[-838.6, -679], [-838.6, -670.6], [-836.5, -672.8], [-832.2, -672.8], [-832.2, -670.4], [-829.7, -672.7], [-826.4, -672.7], [-826.4, -679]];
const SOUTH_STUDY: Ring = [[-838.6, -637.3], [-838.6, -646.1], [-836.5, -643.7], [-832.2, -643.6], [-832.2, -646], [-829.8, -643.7], [-826.5, -643.5], [-826.5, -637.3]];
const SHIFTS = [0, 18.4, 36.5, 55];

export const salkNorth = laboratory({ front: -684.5, back: -710.5, toPlaza: 1, links: LINKS, stairs: STAIRS, towers: [...studies(NORTH_STUDY, SHIFTS), [[-765.2, -678], [-765.2, -669.4], [-763.2, -671.6], [-758.9, -671.7], [-758.9, -678]]] });
export const salkSouth = laboratory({ front: -631.2, back: -606.2, toPlaza: -1, links: LINKS, stairs: STAIRS, towers: [...studies(SOUTH_STUDY, SHIFTS), [[-765, -637], [-765, -645.4], [-762.8, -643], [-759, -642.9], [-759, -637]]] });

/** 1995 east buildings: two storeys over a basement, concrete frame with recessed glass on the long sides. */
const eastBuilding = (ring: Ring): FacadeBuilder => (context) => {
  const s = Site.facade(context), { look, concrete } = salkLook(s), o = orientRing(ring);
  block(s, look, ring, [-1, 4.1], 9.2, (e, i) => faces(e) === 'e' || faces(e) === 'w' ? (i ? 'LLL' : 'LL') : e.length > 12 ? (i ? 'v' : 'G') : '', { depth: 1.1 });
  for (const e of edgesOf(o)) if (e.length > 30) for (const y of [4.1, 9.15]) s.onEdge(concrete, e, 0, e.length, up(y - 0.5), up(y + (y < 5 ? 0.9 : 0.35)), 0, 0.5);
  s.box(look.metal, -681, (ring[0][1] + ring[4][1]) / 2, up(9.2), up(10.1), 9, 14);
  return s.finish();
};
export const salkEastNorth = eastBuilding([[-673.2, -717.2], [-673.2, -713.8], [-666.2, -713.8], [-666.2, -670.2], [-696, -670.4], [-695.8, -714], [-688.8, -714], [-688.8, -717.3]]);
export const salkEastSouth = eastBuilding([[-672.9, -596.1], [-672.9, -599.3], [-665.6, -599.3], [-665.5, -646.1], [-696, -646.1], [-696, -599.4], [-688.6, -599.4], [-688.6, -596.1]]);

/** Travertine court with its line of water, the citrus grove, the west fountain and the brick court between the east buildings. */
export function salkPlaza(m: DistrictMaterials) {
  const s = Site.ground('salk_plaza', m), { concrete, travertine } = salkLook(s), cz = -657.8;
  const water = m.plain(0x2f7089, 0.08, 0.25), joint = m.plain(0x8f8676, 0.95);
  const slab = (ring: Ring, y0: number, y1: number, material: THREE.Material) => { const o = orientRing(ring); s.prism(material, o, up(y0), up(y1)); s.deck(o, up(y0), up(y1), 1.2); };
  slab([[-838.4, -679], [-757, -679], [-757, cz - 0.17], [-838.4, cz - 0.17]], -6, PLAZA, travertine);
  slab([[-838.4, cz + 0.17], [-757, cz + 0.17], [-757, -637.3], [-838.4, -637.3]], -6, PLAZA, travertine);
  s.box(water, -797.7, cz, up(-1), up(PLAZA - 0.07), 81.4, 0.36); s.collide(-797.7, cz, up(-1), up(PLAZA - 0.05), 81.4, 0.4, 0, true);
  for (const z of [cz - 1.3, cz + 1.3]) s.box(joint, -797.7, z, up(PLAZA), up(PLAZA + 0.012), 81, 0.05);
  // Head of the channel, and the basins where it falls at the west end.
  s.box(concrete, -758.6, cz, up(-1), up(PLAZA + 0.42), 1.5, 2.4, 0, true); s.box(water, -758.6, cz, up(PLAZA + 0.42), up(PLAZA + 0.45), 1.1, 2);
  for (const z of [-668.5, -647.2]) for (let i = 0; i < 4; i++) { s.box(travertine, -823 + i * 18.4, z, up(PLAZA + 0.34), up(PLAZA + 0.52), 7, 1, 0, true, true); s.box(concrete, -823 + i * 18.4, z, up(PLAZA), up(PLAZA + 0.34), 6, 0.6); }
  // Lower terrace, reached by stairs either side of the fountain wall.
  const low = -3.1, terrace: Ring = [[-852, -683.8], [-838.4, -683.8], [-838.4, -632], [-852, -632]];
  s.prism(travertine, orientRing(terrace), up(-6.4), up(low)); s.deck(orientRing(terrace), up(-6), up(low), 1.2);
  s.box(concrete, -838.7, cz, up(-6), up(1.5), 0.8, 9, 0, true); s.box(concrete, -838.9, -674.6, up(-6), up(1.5), 0.6, 16.6, 0, true); s.box(concrete, -838.9, -641, up(-6), up(1.5), 0.6, 16.6, 0, true);
  for (const z of [-664.4, -651.2]) { s.stairs(travertine, [-845.2, up(low), z], [-838.4, up(PLAZA), z], 3.6, 0.165); for (const d of [-1.95, 1.95]) s.box(concrete, -842, z + d, up(-6), up(-1.2), 7, 0.3, 0, true); }
  s.box(concrete, -842.2, cz, up(-6), up(-2.5), 5, 5.6, 0, true); s.box(water, -842.2, cz, up(-2.5), up(-2.42), 4.3, 4.9);
  s.box(concrete, -839.7, cz, up(-6), up(-0.5), 1.8, 3.2, 0, true); s.box(water, -840.62, cz, up(-2.45), up(-0.5), 0.05, 1.7); s.box(water, -839.7, cz, up(-0.5), up(-0.46), 1.5, 1.7);
  const steel = m.plain(0x9aa0a2, 0.4, 0.5), canvas = m.plain(0xe9e7df, 0.85);
  for (const [x, z] of [[-848, -676], [-847.4, -669.4], [-848, -646.6], [-847.4, -640], [-848.4, -634.6]] as const) {
    const y = up(low), rim = Array.from({ length: 8 }, (_, i): Vec3 => [x + Math.cos(i * Math.PI / 4) * 1.7, y + 2.35, z + Math.sin(i * Math.PI / 4) * 1.7]);
    s.column(steel, x, z, y, y + 0.72, 0.1, true); s.column(steel, x, z, y + 0.72, y + 0.76, 1.1); s.column(steel, x, z, y + 0.76, y + 2.8, 0.05); s.faces(canvas, rim.map((a, i) => [a, [x, y + 3, z] as Vec3, rim[(i + 1) % 8]]));
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6; s.box(steel, x + Math.cos(a), z + Math.sin(a), y + 0.4, y + 0.46, 0.42, 0.42, -a); s.box(steel, x + Math.cos(a) * 1.2, z + Math.sin(a) * 1.2, y + 0.46, y + 0.85, 0.05, 0.42, -a); s.column(steel, x + Math.cos(a), z + Math.sin(a), y, y + 0.4, 0.06); }
  }
  // Citrus in gravel, in the lidar's rows.
  const leaf = m.plain(0x3f6430, 1), trunk = m.plain(0x6b5a48, 0.95);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 13; j++) {
    const x = -755 + i * 3.1, z = -677 + j * 3.2;
    if (Math.abs(z - cz) < 2) continue;
    const g = groundAsl(x, z); s.column(trunk, x, z, g - 0.2, g + 1.1, 0.12, true); shrub(s, leaf, x, g + 0.75, z, 1.15, 1.85, i * 31 + j * 7, 40);
  }
  // Brick court.
  const brick = s.pattern('paving', 0x9d5746);
  s.drape(brick, box4(-703, -669.6, -664, -646.8), 0.06, 2); for (const z of [-664, -652]) s.box(travertine, -684, z, up(-1.4), up(-0.55), 15, 1, 0, true);
  for (const x of [-700, -667]) planter(s, concrete, s.ground('mulch', 0x6d543d), box4(x - 1.4, -661, x + 1.4, -655), 0.5);
  s.text('Salk Institute for Biological Studies', -697.06, up(6.9), -693, -Math.PI / 2, 0.6, '#4c4a45');
  const { colliders = [] } = s.finish();
  return { group: s.batch.finish(), colliders };
}
