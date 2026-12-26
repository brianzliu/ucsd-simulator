import type * as THREE from 'three';
import { CentralSite, surface, type Vec3 } from '../districts/central/kit';
import { table } from '../districts/central/tables';
import { orientRing, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../districts/facadeKit';
import { createTritonFountain } from '../buildingPipeline/tritonFountain';
import { Soup } from './soup';

/**
 * Price Center East (Yazdani Studio of CannonDesign, 2008): three framed boxes on glass ground floors, folded
 * roofs between them and the seating steps down to Triton. World metres. Corners come from the campus survey,
 * floor levels from the lidar ground and the upper plaza, and everything else from the photographs and floor
 * plans in map-agents/areas/price_center/refs/SOURCES.md.
 */
const UPPER = 3.6; // upper plaza, level with the ballroom floor
const NAVY = 0x1d3f73;

/** Stone wall beside the seating steps: its foot runs from the ballroom corner to the arm's tip. */
const ARM_TOP: PlanPoint = [142.55, 170.79], ARM_TIP: PlanPoint = [130.45, 207.05];
const armX = (z: number) => ARM_TOP[0] + (ARM_TIP[0] - ARM_TOP[0]) * (z - ARM_TOP[1]) / (ARM_TIP[1] - ARM_TOP[1]);
const NORTH_WEST = (z: number) => 134.95 - 8.45 * (z - 105.96) / 64.83; // ballroom west wall

const TIERS = 8, TIER_RISE = 0.5, TIER_RUN = 1.55, STEPS_Z = 184.6;
const TIER_FOOT = UPPER - TIERS * TIER_RISE, TIER_END = STEPS_Z + TIERS * TIER_RUN;

export const priceCenterEast: FacadeBuilder = (context) => {
  const s = CentralSite.on(context), m = context.materials;
  const soup = new Soup({ x: context.origin.x, y: context.baseY, z: context.origin.z });
  const stucco = surface(0xe8e2d4), reveal = surface(0xd6ccb9), roof = surface(0xe9e5da), stone = surface(0xc9ac83);
  const step = surface(0xd3b58c), paving = surface(0xcfc8bb), turf = surface(0x5d8a3a, 'lawn');
  const { darkGlass, frame, steel, mechanical } = s.c;
  const glass = m.glass(0x6d92a3, 0xb8a98c);
  glass.envMapIntensity = 0.45;
  glass.metalness = 0.1;
  const spandrel = m.plain(0x8499a3, 0.45, 0.15), joint = m.plain(0xbdb5a4, 0.9), skylight = m.glass(0x6f9a97, 0x9c9480);

  const ring = (points: readonly PlanPoint[]) => s.edges(orientRing(points));
  /** Edge index that contains a plan point (used to leave framed ends open). */
  const edgeAt = (edges: readonly FacadeEdge[], x: number, z: number) => edges.reduce((best, e, i) => {
    const gap = (f: FacadeEdge) => {
      const t = Math.max(0, Math.min(f.length, (x - f.a[0]) * f.dir[0] + (z - f.a[1]) * f.dir[1]));
      return Math.hypot(x - f.a[0] - f.dir[0] * t, z - f.a[1] - f.dir[1] * t);
    };
    return gap(e) < gap(edges[best]) ? i : best;
  }, 0);
  const topsFor = (edges: readonly FacadeEdge[], height: (x: number, z: number) => number) => edges.map(({ a }) => height(a[0], a[1]));
  /** Narrow window laid in a stucco wall. */
  const slot = (e: FacadeEdge, u: number, y: number, w: number, h: number, pane: THREE.Material = darkGlass) => {
    s.on(frame, e, u - w / 2 - 0.05, u + w / 2 + 0.05, y - 0.05, y + h + 0.05, -0.01, 0.05);
    s.on(pane, e, u - w / 2, u + w / 2, y, y + h, 0.02, 0.045);
  };
  /** Panel joints of the cement plaster. */
  const joints = (e: FacadeEdge, y0: number, y1: number, rows: readonly number[], pitch = 5.2) => {
    for (const y of rows) if (y > y0 && y < y1) s.on(joint, e, 0, e.length, y - 0.02, y + 0.02, -0.01, 0.022);
    for (let u = pitch; u < e.length - 1; u += pitch) s.on(joint, e, u - 0.02, u + 0.02, y0, y1, -0.01, 0.022);
  };
  /** Storefront glass between floor and soffit. */
  const storefront = (e: FacadeEdge, y0: number, y1: number, rows = 2, bay = 1.7, pane: THREE.Material = glass) =>
    s.glazing(e, 0, e.length, y0, y1, { frame, glass: pane, bay, rows });
  /** Metal-framed window that stands out from the curtain wall. */
  const boxWindow = (e: FacadeEdge, u0: number, u1: number, y0: number, y1: number, out = 0.75) => {
    s.on(glass, e, u0 + 0.1, u1 - 0.1, y0 + 0.1, y1 - 0.1, out - 0.12, 0.05);
    for (const [a, b, c, d] of [[u0, u1, y0, y0 + 0.14], [u0, u1, y1 - 0.14, y1], [u0, u0 + 0.14, y0, y1], [u1 - 0.14, u1, y0, y1]]) s.on(frame, e, a, b, c, d, 0, out);
    for (let u = u0 + 1.15; u < u1 - 0.6; u += 1.15) s.on(frame, e, u - 0.03, u + 0.03, y0, y1, out - 0.1, 0.08);
  };

  // --- Ballroom box over the 24-hour lounge -------------------------------------------------------------
  const ballroomTop = (_x: number, z: number) => 10.2 + 3.5 * (z - 105.9) / 64.9;
  const ballroom = ring([[134.95, 105.96], [155.39, 105.83], [155.39, 170.79], [NORTH_WEST(170.79), 170.79]]);
  const north = edgeAt(ballroom, 145, 105.9);
  soup.mass(stucco, roof, ballroom, topsFor(ballroom, ballroomTop), 3.1, [north], reveal);
  const screen = soup.frame(s, reveal, ballroom[north], 3.1, 10.2, 10.2, { rim: 0.42, splay: 1.0, depth: 2.6 });
  s.glazing(screen.e, 0, screen.e.length, screen.y0, screen.y1, { frame, glass, bay: 1.22, rows: 1 });
  s.on(frame, screen.e, 0, screen.e.length, screen.y0 + 3.4, screen.y0 + 3.46, 0.05, 0.05);
  const west = ballroom[edgeAt(ballroom, NORTH_WEST(140), 140)];
  joints(west, 3.1, 10.2, [6.6, 10]);
  const lounge: FacadeEdge[] = [
    s.edge([153.4, 108.6], [136.3, 108.6]), s.edge([136.3, 108.6], [NORTH_WEST(122.6) + 1.7, 122.6]), s.edge([153.4, 126.3], [153.4, 108.6])];
  for (const e of lounge) {
    s.on(stucco, e, 0, e.length, -2, -0.05, -0.1, 0.14);
    storefront(e, -0.05, 3.1, 1, 1.75);
  }
  s.door(lounge[0], 14.6, -0.04, frame, 2.2, 0.08);
  for (const x of [138.4, 144.6, 150.8]) s.column(reveal, x, 107.9, 0.3, -1, 3.1);
  s.sign('lounge', lounge[1], 4.6, 2.2, 0.75, '#f4f2ea', 0.2);
  for (const x of [137.6, 141.2, 144.8, 148.6, 152.4]) table(s, x, s.ground(x, 104.4) + 0.02, 104.4 + (x % 2) * 0.4, {});

  // --- Bar that runs from the Loft to the north drive, and the east wing behind it ------------------------
  const barTop = (_x: number, z: number) => z < 158 ? 14.8 + 4.35 * (158 - z) / 36.1 : 14.8 + 2.9 * (z - 158) / 41.7;
  const barWest = (z: number) => 149.79 + 26.18 * (199.74 - z) / 77.74, barEast = (z: number) => 161.34 + 26.32 * (199.68 - z) / 77.78;
  const barHalf = (z0: number, z1: number) => ring([[barWest(z0), z0], [barEast(z0), z0], [barEast(z1), z1], [barWest(z1), z1]]);
  const barNorth = barHalf(121.95, 158), barSouth = barHalf(158, 199.7);
  const faceN = edgeAt(barNorth, 182, 121.95), faceS = edgeAt(barSouth, 155.5, 199.7);
  const between = (edges: readonly FacadeEdge[]) => edgeAt(edges, (barWest(158) + barEast(158)) / 2, 158);
  soup.mass(stucco, roof, barNorth, topsFor(barNorth, barTop), 5.8, [faceN, between(barNorth)], reveal);
  soup.mass(stucco, roof, barSouth, topsFor(barSouth, barTop), 6.4, [faceS, between(barSouth)], reveal);

  // North end: fin, L-shaped shelf and one projecting window over pale blue spandrels.
  const drive = soup.frame(s, stucco, barNorth[faceN], 5.8, barTop(0, 121.95), barTop(0, 121.95), { rim: 0.35, splay: 0.75, depth: 1.8 });
  s.glazing(drive.e, 0, drive.e.length, drive.y0, drive.y1, { frame, glass, bay: 1.12, rows: 6 });
  s.on(spandrel, drive.e, 0, drive.e.length, 13.4, 14.9, 0.06, 0.03);
  s.on(spandrel, drive.e, 0, drive.e.length, 9.8, 10.9, 0.06, 0.03);
  s.on(steel, drive.e, 3, 3.16, 10.9, drive.y1, 0, 0.95);
  s.on(steel, drive.e, 3, drive.e.length + 0.5, 10.9, 11.05, 0, 0.95);
  boxWindow(drive.e, 0.05, 6.6, 7.1, 9.8);
  // South end: Loft and alumni offices, two projecting windows.
  const loft = soup.frame(s, stucco, barSouth[faceS], 6.4, barTop(0, 199.7), barTop(0, 199.7), { rim: 0.35, splay: 0.7, depth: 1.9 });
  s.glazing(loft.e, 0, loft.e.length, loft.y0, loft.y1, { frame, glass, bay: 1.18, rows: 4 });
  for (const [y0, y1] of [[14.9, loft.y1], [10.2, 11.7]] as const) s.on(spandrel, loft.e, 0, loft.e.length, y0, y1, 0.06, 0.03);
  boxWindow(loft.e, 0.7, 4.6, 12.2, 16);
  boxWindow(loft.e, 4.7, loft.e.length - 0.3, 7.7, 10);

  // Glass under both ends.
  const corner = s.edge([barEast(123), 123.2], [barWest(123) + 0.4, 123.2]);
  s.on(stucco, corner, 0, corner.length, -3.4, -1.2, -0.1, 0.15);
  storefront(corner, -1.2, 5.8, 3, 1.5);
  storefront(s.edge([barWest(123) + 0.4, 123.2], [174.2, 126.3]), -1.3, 5.8, 3, 1.5);
  for (const x of [177, 185.6]) s.column(reveal, x, 122.5, 0.34, -2.6, 5.8);
  const undercroft = [s.edge([155.4, 180.3], [155.4, 198.4]), s.edge([155.4, 198.4], [161.9, 198.4])];
  for (const e of undercroft) {
    s.on(stucco, e, 0, e.length, -3, -1.95, -0.1, 0.15);
    storefront(e, -1.95, 6.4, 3, 1.45);
  }
  s.on(frame, undercroft[1], 0, undercroft[1].length, 1.85, 3.1, 0.12, 0.08);
  s.sign('THE LOFT', undercroft[1], 3.1, 2.48, 0.62, '#e8e2cf', 0.22);
  s.column(reveal, 156.1, 197.6, 0.34, -3, 6.4);
  // West wall of the bar: strip windows above the seating steps, and three slots over the drive.
  const loftWest = barSouth[edgeAt(barSouth, barWest(185), 185)];
  joints(loftWest, 6.4, 14.8, [10.4]);
  for (const [z, y, w, h] of [[190.5, 12.4, 3.2, 1.1], [185.6, 12.9, 2.6, 1.1], [181.4, 12.9, 2, 1], [194.2, 9.3, 3.4, 0.9], [187.6, 8.8, 2.8, 0.9], [182.6, 8.5, 1.7, 0.9], [178.4, 9.6, 1.4, 0.5], [175.2, 8.2, 1.2, 0.4]]) {
    slot(loftWest, (z - loftWest.a[1]) / loftWest.dir[1], y, w, h, glass);
  }
  const driveWest = barNorth[edgeAt(barNorth, barWest(135), 135)];
  joints(driveWest, 10, 16, [12.4, 15.6]);
  for (const [z, y, w] of [[127.6, 14, 2.3], [129.8, 14.9, 3], [132.6, 13, 2.8]]) slot(driveWest, (z - driveWest.a[1]) / driveWest.dir[1], y, w, 0.3, glass);

  // Loft wing beside the south court.
  const wing = ring([[161.34, 199.68], [162.11, 198.08], [169.16, 198.09], [178.32, 170.59], [barEast(170.59), 170.59]]);
  soup.mass(stucco, roof, wing, wing.map(({ a }) => a[1] < 180 ? 14.4 : 13.7), 2, [], reveal);
  const wingFront = wing[edgeAt(wing, 166, 198.1)], wingEast = wing[edgeAt(wing, 174, 184)];
  joints(wingFront, 2, 13.7, [6.2, 10]);
  joints(wingEast, 2, 13.7, [6.2, 10]);
  slot(wingFront, 3.2, 9.1, 3, 0.95, glass);
  slot(wingFront, 1.9, 2.9, 2.1, 0.3);
  for (let i = 0; i < 6; i++) slot(wingEast, 4.6 + i * 4.35, 10.3, 3.1, 0.85, glass);
  for (const [u, y, w] of [[7, 7.3, 3.4], [14.4, 7.3, 2.8], [20.4, 7, 3.2], [11, 4.4, 2.2], [17.6, 4.2, 2.8], [24.4, 4.4, 2]]) slot(wingEast, u, y, w, 0.3);
  slot(wingEast, 2.3, 5.4, 2.1, 2.5, glass);
  const loftBase = [s.edge([161.9, 197.4], [168.4, 197.4]), s.edge([168.4, 197.4], [177.4, 170.6])];
  for (const e of loftBase) {
    s.on(stucco, e, 0, e.length, -3.2, -2, -0.1, 0.14);
    storefront(e, -2, 2, 1, 1.9, darkGlass);
  }
  s.door(loftBase[1], 22.5, -1, frame, 2.2, 0.08);

  // East wing: a framed south end and a long wall of small windows over the service road.
  const eastTop = (_x: number, z: number) => 15.8 + 3.3 * (181.1 - z) / 59.2;
  const east = ring([[barEast(124), 124], [187.66, 121.9], [197.33, 181.05], [184.98, 181.2], [183.22, 170.65], [179, 150]]);
  const court = edgeAt(east, 191, 181.1), road = edgeAt(east, 192.5, 151);
  soup.mass(stucco, roof, east, topsFor(east, eastTop), 2.9, [court, road], reveal);
  soup.face(stucco, [[187.66, -7, 121.9], [197.33, -7, 181.05], [197.33, 15.8, 181.05], [187.66, barTop(0, 121.9), 121.9]], [1, 0, 0]);
  const patio = soup.frame(s, stucco, east[court], 2.9, 15.8, 15.8, { rim: 0.35, splay: 0.7, depth: 1.7 });
  s.glazing(patio.e, 0, patio.e.length, patio.y0, patio.y1, { frame, glass, bay: 1.3, rows: 6 });
  // Etched glass panels, white on dark, in staggered bands.
  const etched = m.plain(0xb9c6c6, 0.4, 0.1);
  for (let i = 0; i < 40; i++) {
    const k = (i * 7919) % 97, u = (i % 10) * patio.e.length / 10, y = patio.y0 + 0.9 + Math.floor(i / 10) * 2.75;
    if (k % 5) s.on(etched, patio.e, u + 0.1, u + 0.98, y, y + 0.7 + k % 4 * 0.22, 0.06, 0.03);
  }
  boxWindow(patio.e, 3.4, 8.4, 12, 12.9, 0.6);
  boxWindow(patio.e, 1.6, 6.4, 8.2, 9.1, 0.6);
  const eastWall = east[road];
  joints(eastWall, -4, 15.8, [2.6, 7, 11.4], 7.4);
  for (let i = 0; i < 13; i++) {
    const u = 3.2 + i * 4.3;
    slot(eastWall, u, 5, 1.7, 0.95, glass);
    slot(eastWall, u + 1.4, 8.7, 1.5, 0.95, glass);
    slot(eastWall, u + 0.4, 12.4, 1.9, 0.95, glass);
    slot(eastWall, u + 2.3, 7.4, 2.4, 0.24);
    slot(eastWall, u + 1.1, 11.2, 2.4, 0.24);
  }
  for (const u of [16, 27, 38]) slot(eastWall, u, 0.4, 2.2, 1.1);
  slot(eastWall, 2.6, 12.6, 1.5, 2.6, glass);
  const patioBase = [s.edge([183.6, 172.4], [185.6, 179]), s.edge([185.6, 179], [196, 179])];
  for (const e of patioBase) storefront(e, -1.05, 2.9, 1, 1.8, darkGlass);
  s.on(stucco, patioBase[1], 0, patioBase[1].length, -2.2, -1.05, -0.1, 0.14);
  for (const x of [187, 191.2, 195.4]) s.column(reveal, x, 180.3, 0.3, -2, 2.9);
  // Glass link at the head of the south court.
  const link = s.edge([176.9, 170.6], [184.2, 170.6]);
  storefront(link, -1.05, 11.4, 4, 1.45);
  s.door(link, 3.6, -1.02, frame, 2.4, 0.08);
  soup.cap(roof, [[barEast(150), 150], [184, 150], [184.4, 170.7], [barEast(170.7), 170.7]], [12, 12, 11.6, 11.6]);
  s.on(stucco, link, 0, link.length, 11.2, 11.7, 0, 0.25);

  // --- Atrium: glass wall to the drive under a folded roof -------------------------------------------------
  const atriumTop = (_x: number, z: number) => 10.3 + 2.7 * (z - 126.3) / 44.5;
  const atrium: PlanPoint[] = [[155.39, 126.3], [174.5, 126.3], [barWest(170.79), 170.79], [155.39, 170.79]];
  soup.cap(roof, atrium, atrium.map(([x, z]) => atriumTop(x, z)));
  const front = s.edge([174.3, 126.3], [155.4, 126.3]);
  s.on(stucco, front, 0, front.length, -2.2, -1.05, -0.1, 0.14);
  s.glazing(front, 0, front.length, -1.05, 10.1, { frame, glass, bay: 1.55, rows: 5 });
  s.on(stucco, front, -0.1, front.length, 10, 10.45, -0.1, 0.45);
  // Bridge with its perforated parapet, the outdoor stair and the doors below.
  s.box(paving, [162, 174.3, 123.7, 126.3], UPPER - 0.55, UPPER);
  s.solid([162, 174.3, 123.7, 126.3], UPPER - 0.55, UPPER, true);
  const mesh = m.plain(0xb7bbbb, 0.5, 0.35);
  s.box(mesh, [164.6, 174.3, 123.6, 123.68], UPPER - 0.7, UPPER + 1.1);
  s.solid([164.6, 174.3, 123.55, 123.7], UPPER, UPPER + 1.1);
  s.column(reveal, 164.6, 124.6, 0.34, -2, UPPER - 0.55);
  const drop: Vec3 = [157.3, s.ground(157.3, 114.6) + 0.02, 114.6], head: Vec3 = [162.3, UPPER, 123.7];
  s.steps(paving, head, drop, 2.4);
  s.solid([162, 164.8, 122.6, 124], UPPER - 0.4, UPPER, true);
  s.box(paving, [161.2, 164.6, 122.9, 124], UPPER - 0.4, UPPER - 0.01);
  for (const side of [-1, 1]) {
    const off = side * 1.28, nx = 0.876 * off, nz = -0.482 * off; // across the flight
    const rail = [[drop[0] + nx, drop[1], drop[2] + nz], [head[0] + nx, head[1], head[2] + nz]] as const;
    s.beam(mesh, [rail[0][0], rail[0][1] + 0.45, rail[0][2]], [rail[1][0], rail[1][1] + 0.45, rail[1][2]], 0.05, 0.9);
    s.beam(steel, [rail[0][0], rail[0][1] + 1, rail[0][2]], [rail[1][0], rail[1][1] + 1, rail[1][2]], 0.07, 0.07);
  }
  s.on(frame, front, 4.4, 10.2, -1.05, 2.1, 0.1, 0.5);
  for (const u of [6, 8.6]) s.door(front, u, -1.02, steel, 2.1, 0.6);
  s.door(front, 3.2, UPPER, frame, 1.7, 0.1);
  // The roof folds down over the stair to the foot of the ballroom box.
  const fold: Vec3[] = [[155.45, 3.7, 105.83], [164.04, 10.45, 126.4], [155.45, 10.75, 126.4]];
  s.plate(roof, fold, 0.75);
  for (let x = 156.8; x < 174; x += 1.5) {
    const z1 = Math.min(170.4, 199.74 - (x - 149.79) / 26.18 * 77.74);
    s.beam(joint, [x, atriumTop(x, 126.5) + 0.02, 126.5], [x, atriumTop(x, z1) + 0.02, z1], 0.05, 0.07);
  }
  for (let x = 136.5; x < 155; x += 1.5) s.beam(joint, [x, 10.24, 106.4], [x, ballroomTop(x, x > 145.6 ? 170.4 : 154) + 0.02, x > 145.6 ? 170.4 : 154], 0.05, 0.07);
  // Skylights and the roof well over the kitchens (positions from the aerial).
  for (const [x0, x1, z0, z1, h] of [[156, 163.6, 129.4, 135.8, atriumTop], [156, 161, 144, 150.6, atriumTop], [141.5, 153, 121.6, 124.2, ballroomTop]] as const) {
    s.plate(joint, [[x0 - 0.3, h(0, z0) + 0.18, z0 - 0.3], [x1 + 0.3, h(0, z0) + 0.18, z0 - 0.3], [x1 + 0.3, h(0, z1) + 0.18, z1 + 0.3], [x0 - 0.3, h(0, z1) + 0.18, z1 + 0.3]], 0.25);
    s.plate(skylight, [[x0, h(0, z0) + 0.26, z0], [x1, h(0, z0) + 0.26, z0], [x1, h(0, z1) + 0.26, z1], [x0, h(0, z1) + 0.26, z1]], 0.06);
    for (let x = x0 + 1.25; x < x1; x += 1.25) s.beam(roof, [x, h(0, z0) + 0.29, z0], [x, h(0, z1) + 0.29, z1], 0.07, 0.06);
  }
  s.box(s.c.dark, [130.2, 145, 155.2, 167.4], 13.2, 13.62);
  for (const r of [[129.8, 145.4, 154.8, 155.2], [129.8, 145.4, 167.4, 167.8], [129.8, 130.2, 154.8, 167.8], [145, 145.4, 154.8, 167.8]] as const) s.box(stucco, r, 12.4, 14.4);
  for (const x of [132.6, 136.4, 140.2]) s.unit([x, x + 2.6, 158.6, 163.6], 13.6, 1.1);
  for (const z of [140, 147, 154]) s.turned(mechanical, barWest(z) + 5.9, z, 3, 4.4, barTop(0, z) - 0.2, barTop(0, z) + 1.2, 0.32);

  // --- Upper plazas ------------------------------------------------------------------------------------------
  const southWall = ballroom[edgeAt(ballroom, 148, 170.79)];
  joints(southWall, UPPER, 13.6, [7.4, 11], 4.4);
  // Mosaic of small windows by the ballroom doors.
  for (const [x, y, w, h] of [[146.6, 6.9, 1.1, 0.8], [148.2, 8.2, 1, 0.24], [150.1, 7.3, 2.1, 0.95], [149.5, 6.2, 0.9, 0.7], [151.7, 6.6, 1.1, 0.7], [153.1, 7.7, 1.9, 0.22], [152.6, 7, 1, 0.2], [153.9, 6, 0.9, 0.5], [151.2, 8.7, 0.9, 0.24], [154.2, 7.3, 0.9, 0.2]]) slot(southWall, x - southWall.a[0], y, w, h, glass);
  for (const u of [149, 151.6, 154]) s.door(southWall, u - southWall.a[0], UPPER + 0.02, frame, 2, 0.02);
  storefront(s.edge([155.4, 170.8], [barWest(170.8) + 0.2, 170.8]), UPPER, 12.95, 4, 1.4);
  soup.cap(paving, orientRing([ARM_TOP, [barWest(170.79), 170.79], [155.4, 180.4], [155.4, STEPS_Z], [armX(STEPS_Z), STEPS_Z]]), [UPPER, UPPER, UPPER, UPPER, UPPER]);
  s.solid([armX(172), 155.4, 170.8, STEPS_Z], UPPER - 1, UPPER, true);
  s.solid([155.4, 159, 170.8, 178], UPPER - 1, UPPER, true);
  for (const [x, z] of [[147, 178.6], [150.6, 177.2], [146.4, 174.4], [153, 181]]) table(s, x, UPPER, z, { color: NAVY, dark: true });
  s.box(stone, [141.4, 144.2, 181.2, 183.4], UPPER, UPPER + 0.5);
  s.solid([141.4, 144.2, 181.2, 183.4], UPPER, UPPER + 0.5);

  // Stone arm over a strip of glass.
  const terraceRoof = 9.1;
  const arm = ring([ARM_TOP, ARM_TIP, [128.69, 178.97], [119.61, 179.05], [119.4, 170.79]]);
  soup.mass(stone, roof, arm, arm.map(() => terraceRoof), -2.6);
  const steps = s.edge(ARM_TIP, ARM_TOP);
  s.on(stone, steps, 0, steps.length - 0.4, 5.9, terraceRoof, 0, 0.7);
  s.on(darkGlass, steps, 12, steps.length - 1, UPPER - 1.6, 5.9, 0.01, 0.06);
  for (let u = 12; u < steps.length - 1; u += 2.6) s.on(frame, steps, u - 0.04, u + 0.04, UPPER - 1.6, 5.9, 0.05, 0.06);
  for (const y of [6.7, 7.5, 8.3]) s.on(m.plain(0xb0956f, 0.95), steps, 0, steps.length - 0.4, y - 0.015, y + 0.015, 0.69, 0.02);

  // Building behind the north-west terrace, and the terrace stairs.
  const back = ring([[118.7, 149], [NORTH_WEST(149), 149], [NORTH_WEST(170.79), 170.79], [119.4, 170.79]]);
  soup.mass(stucco, roof, back, back.map(() => terraceRoof), 0);
  const entry = s.edge([NORTH_WEST(149), 149], [118.7, 149]);
  s.glazing(entry, 1.2, entry.length - 1.2, UPPER, 7.6, { frame, glass, bay: 1.5, rows: 2 });
  s.door(entry, entry.length / 2, UPPER + 0.02, steel, 2.2, 0.12);
  soup.mass(paving, paving, ring([[118.7, 129], [NORTH_WEST(129), 129], [NORTH_WEST(149), 149], [118.7, 149]]), [UPPER, UPPER, UPPER, UPPER], -1.6);
  s.solid([118.7, NORTH_WEST(147), 129, 149], UPPER - 5, UPPER, true);
  s.solid([NORTH_WEST(147), NORTH_WEST(133), 129, 134], UPPER - 5, UPPER, true);
  const foot = s.ground(123.4, 121.6);
  s.steps(paving, [123.4, UPPER, 129], [123.4, foot, 121.4], 7.4);
  for (const x of [119.7, 123.4, 127.1]) s.rail(steel, [[x, foot, 121.4], [x, UPPER, 129]], 0.95, 0);
  s.box(stucco, [118.7, 119.5, 121.4, 129.2], -1, UPPER + 1);
  soup.mass(stucco, stucco, ring([[127.3, 121.6], [132.7, 121.6], [NORTH_WEST(129.2), 129.2], [127.3, 129.2]]), [UPPER + 1, UPPER + 1, UPPER + 1, UPPER + 1], -1.6);
  s.solid([118.6, 119.5, 121.4, 129.2], -1, UPPER + 1);
  s.solid([127.3, 132.6, 121.6, 129.2], -1.6, UPPER + 1);
  for (const [x, z] of [[122.4, 134], [126.6, 138.4], [122, 142.6]]) table(s, x, UPPER, z, { color: NAVY, dark: true });

  // --- Seating steps ----------------------------------------------------------------------------------------
  const seatEast = 151.9;
  for (let i = 0; i < TIERS; i++) {
    const [z0, z1, y] = [STEPS_Z + i * TIER_RUN, STEPS_Z + (i + 1) * TIER_RUN, UPPER - (i + 1) * TIER_RISE];
    const x0 = armX((z0 + z1) / 2) + 3.4;
    soup.mass(step, step, ring([[armX(z0) + 3.4, z0], [seatEast, z0], [seatEast, z1], [armX(z1) + 3.4, z1]]), [y, y, y, y], y - 1.2);
    s.solid([x0, seatEast, z0, z1], y - 1.2, y, true);
    for (let x = x0 + 1.4 + (i % 2) * 1.2; x < seatEast; x += 2.8) s.box(s.c.aluminium, [x, x + 0.5, z1, z1 + 0.012], y - 0.3, y - 0.18);
    for (let k = 0; k < 3; k++) {
      const top = y + TIER_RISE * (2 - k) / 3, a = z0 + TIER_RUN * k / 3, b = a + TIER_RUN / 3 + 0.02, x = armX(a);
      s.box(step, [x, x + 3.42, a, b], top - 1, top);
      s.box(step, [seatEast - 0.02, 155.4, a, b], top - 1, top);
    }
  }
  // Thick enough that the foot does not count as standing under the ramp's middle.
  s.ramp([armX(TIER_END) + 1.7, TIER_FOOT, TIER_END], [armX(STEPS_Z) + 1.7, UPPER, STEPS_Z], 3.4, 2.5);
  s.ramp([153.65, TIER_FOOT, TIER_END], [153.65, UPPER, STEPS_Z], 3.5, 2.5);
  for (const [x0, x1] of [[armX(TIER_END), armX(STEPS_Z)], [seatEast - 0.6, seatEast - 0.6]]) for (const dx of [0.5, 3.1]) {
    s.rail(steel, [[x0 + dx, TIER_FOOT, TIER_END], [x1 + dx, UPPER, STEPS_Z]], 0.95, 0);
  }
  // Skewed curb steps with the strip of turf behind them.
  const curb = (shift: number): readonly [PlanPoint, PlanPoint] => [[armX(203.4 + shift), 203.4 + shift], [155.4, 199.3 + shift]];
  for (const [i, shift] of [0, 0.75, 1.5, 2.25, 3].entries()) {
    const [a, b] = curb(shift), y = TIER_FOOT - 0.36 * i;
    soup.mass(step, i ? step : paving, ring([[armX(TIER_END), TIER_END], [155.4, TIER_END], b, a]), [y, y, y, y], -3);
    const e = s.edge(a, b);
    s.solidTurned((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 1.55, e.length, 3.2, -3, y, e.yaw, true);
  }
  s.solid([armX(200), 155.4, TIER_END, 199.6], -3, TIER_FOOT, true);
  soup.cap(turf, orientRing([[139.5, TIER_END + 0.7], [152, TIER_END + 0.5], [139, TIER_END + 3.4]]), [TIER_FOOT + 0.03, TIER_FOOT + 0.03, TIER_FOOT + 0.03]);

  // --- South court: broad steps, umbrellas and the stone retaining wall --------------------------------------
  const courtY = -0.98;
  for (let i = 0; i < 4; i++) {
    const y = courtY - i * 0.17, z = 189.4 + i * 0.42;
    s.box(paving, [170.9, 188.5, 186.5, z + 0.42], y - 1, y);
    s.solid([170.9, 188.5, 186.5, z + 0.42], y - 1, y, true);
  }
  for (const [x, z] of [[182.4, 175.6], [183.4, 181.4], [185.8, 184.8], [190.6, 184.4], [195.4, 184.6], [178.8, 185]]) table(s, x, s.ground(x, z) + 0.02, z, { color: NAVY, dark: true });
  const wall: PlanPoint[] = [[188.5, 191.8], [204.4, 188.4], [199, 157.5]];
  for (const e of [s.edge(wall[0], wall[1]), s.edge(wall[1], wall[2])]) {
    s.on(stone, e, 0, e.length, -4.4, -0.55, -0.5, 0.5);
    s.solidTurned((e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2, e.length, 0.6, -4.4, 0.4, e.yaw);
    const y = -0.55;
    s.rail(steel, [[e.a[0] - e.normal[0] * 0.25, y, e.a[1] - e.normal[1] * 0.25], [e.b[0] - e.normal[0] * 0.25, y, e.b[1] - e.normal[1] * 0.25]], 0.95, 3);
  }

  // --- Collision ----------------------------------------------------------------------------------------------
  // Upper boxes stop the camera and give flyers a roof; the glass below keeps walkers out.
  s.ramp([145.2, 10.2, 105.9], [145.2, 13.7, 170.79], 20.4, 7.1);
  for (const e of [...lounge, corner, ...undercroft, ...loftBase, ...patioBase, link, front]) {
    s.solidTurned((e.a[0] + e.b[0]) / 2 - e.normal[0] * 0.25, (e.a[1] + e.b[1]) / 2 - e.normal[1] * 0.25, e.length, 0.6, -6, 10, e.yaw);
  }
  s.solid([155.4, 174, 126.6, 170.6], UPPER + 1, 11.2, true);
  s.solid([NORTH_WEST(170), 159.6, 150, 170.79], -2, 13.4, true);
  s.solid([118.7, NORTH_WEST(149), 149, 170.79], -2, terraceRoof, true);
  s.solidRing(arm.map(({ a }) => a), -3, terraceRoof);
  s.solidTurned((NORTH_WEST(122) + NORTH_WEST(150)) / 2 + 0.5, 136, 1, 28, -2, 10, west.yaw + Math.PI / 2);
  const slope = Math.atan2(26.2, 77.8);
  for (const [z0, z1, y] of [[122, 140, 5.8], [140, 170, -2], [170, 199.7, 6.4]]) {
    const z = (z0 + z1) / 2;
    s.solidTurned((barWest(z) + barEast(z)) / 2, z, 11, (z1 - z0) / Math.cos(slope), y, Math.min(barTop(0, z0), barTop(0, z1)) + 0.4, -slope, true);
  }
  s.solidRing(wing.map(({ a }) => a), 2, 13.7);
  s.solidTurned(188.5, 152, 9, 57.5, 2.9, 15.8, eastWall.yaw - Math.PI / 2, true);
  s.solidTurned(192.3, 151.5, 0.8, 59.8, -7, 15.8, eastWall.yaw - Math.PI / 2);

  for (const part of soup.meshes()) context.batch.add(part);
  const triton = createTritonFountain();
  triton.position.set(143.6 - context.origin.x, s.ground(143.6, 208.2) - 0.1 - context.baseY, 208.2 - context.origin.z);
  context.batch.add(triton);
  s.solid([141.9, 145.3, 206.5, 209.9], -3, s.ground(143.6, 208.2) + 0.1, true);
  s.solid([142.9, 144.3, 207.5, 208.9], -3, 1.5);
  return { colliders: s.finish() };
};
