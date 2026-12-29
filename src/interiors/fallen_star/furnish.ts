/** Where everything in the cottage stands. Furniture leans with the floor, pictures with the walls, and the chandelier with neither. */
import * as THREE from 'three';
import type { Atlas, Print } from '../jacobs/atlas';
import type { Room } from '../room';
import type { Frame } from './frame';
import { HALF, THICK } from './house';
import { printAlbum } from './pictures';
import * as P from './pieces';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0, W = HALF.w - THICK, L = HALF.l - THICK;
interface Frames { house: Frame; floor: Frame; plumb: Frame }
interface Lights { shade: THREE.Material; bulb: THREE.Material; wool: THREE.Material; glass: THREE.Material }

export function furnishCottage(room: Room, { house, floor, plumb }: Frames, paper: Atlas, m: Lights, floorAt: (x: number, z: number) => number): { screen: THREE.Mesh } {
  const album = printAlbum(paper), o = new THREE.Object3D();
  /** Paper goes to the axes of the room; `on` says what it lies on. */
  const lay = (print: Print, on: Frame, x: number, y: number, z: number, turn: readonly [number, number, number], w: number, h: number): void => { o.position.set(x, y, z); o.rotation.set(...turn); o.scale.set(w, h, 1); o.updateMatrix(); paper.lay(print, new THREE.Matrix4().multiplyMatrices(on.group.matrix, o.matrix)); };
  const stand = (key: string, shape: (k: import('../../world/propKit').PartKit) => void, x: number, z: number, yaw: number, w: number, h: number, d: number): void => { floor.make(key, shape, x, 0, z, yaw); if (w) room.solidAt(x, floorAt(x, z) - 0.1, z, yaw, w, h + 0.1, d, { tag: 'furniture' }); };

  // ---- Around the fire ----
  lay(album.rug, floor, -0.35, 0.008, -0.15, [-Math.PI / 2, 0, 0], 3.3, 2.16);
  floor.box(m.wool, -2.02, 1.32, 0, 0.005, -1.25, 0.95);
  stand('hearth', P.hearth, W - 0.2, -1.2, WEST, 1.5, 1.4, 0.5);
  stand('sofa', P.sofa, -2.22, 0.1, EAST, 1.76, 0.8, 0.7); stand('coffee', P.coffeeTable, -1.05, -0.1, EAST, 1, 0.42, 0.5);
  stand('wingRose', P.wingChair(0x9a665b, 0xd2c6a8), 1.02, -2.55, -0.35, 0.66, 1, 0.6); stand('wingBlue', P.wingChair(0x5c7385, 0xb18a55), 0.62, 1.75, -2.5, 0.66, 1, 0.6);
  stand('sideTable', P.sideTable, 0.32, -2.95, 0, 0.44, 0.56, 0.44); stand('knitting', P.knitting, 1.68, -2.2, 0.5, 0, 0, 0); stand('tv', P.television, W - 0.27, 0.42, WEST, 1.1, 1, 0.46);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.34)); screen.position.set(W - 0.27 - 0.163, 0.85, 0.42 - 0.2); screen.rotation.y = WEST; floor.group.add(screen);

  // ---- Along the walls ----
  stand('caseTall', P.bookshelf(1, 2, 3), -2.16, L - 0.17, NORTH, 1, 2, 0.3); stand('clock', P.tallClock, 0.08, L - 0.16, NORTH, 0.44, 1.8, 0.28);
  stand('desk', P.desk, 1.35, L - 0.3, NORTH, 1, 0.9, 0.5); stand('side', P.sideChair, 1.35, L - 0.86, SOUTH, 0, 0, 0); stand('caseLow', P.bookshelf(1.05, 1, 6), W - 0.17, 1.85, WEST, 1.05, 1, 0.3);
  stand('caseNorth', P.bookshelf(1.15, 0.72, 8), 1.55, -L + 0.17, SOUTH, 1.15, 0.72, 0.3); stand('sideTable', P.sideTable, -2.35, -1.35, 0, 0.44, 0.56, 0.44); stand('sideTable', P.sideTable, -2.38, 1.5, 0, 0.44, 0.56, 0.44);
  stand('boots', P.boots, -2.35, -L + 0.25, SOUTH, 0, 0, 0); house.make('coats', P.coats, -2.12, 2.05, -L + 0.02, SOUTH);
  lay(album.mat, floor, -1.1, 0.012, -L + 0.52, [-Math.PI / 2, 0, 0], 0.9, 0.52);
  for (const [x, z, y] of [[1.15, -L + 0.17, 0.74], [2, -L + 0.17, 0.74], [W - 0.17, 1.6, 1.02], [W - 0.17, 2.15, 1.02]]) floor.make('geranium', P.geranium, x, y, z, x);
  for (const [x, z] of [[-2.35, -1.35], [-2.38, 1.5], [0.32, -2.95]]) { floor.make('lampFoot', P.lampFoot, x, 0.565, z); o.position.set(x, 1, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); floor.put(SHADE, m.shade, o.matrix); }
  floor.make('floorLamp', P.floorLamp, 1.75, 0, 2.3); o.position.set(1.75, 1.4, 2.3); o.scale.setScalar(1.25); o.updateMatrix(); floor.put(SHADE, m.shade, o.matrix);

  // ---- The one thing that hangs true ----
  const hook = house.toRoom(0, 4.5, -0.1);
  plumb.make('chandelier', P.chandelier, hook.x, hook.y, hook.z);
  for (let i = 0; i < P.ARMS; i++) { const a = i / P.ARMS * Math.PI * 2; o.position.set(hook.x + Math.sin(a) * P.REACH, hook.y - P.CHAIN + 0.245, hook.z + Math.cos(a) * P.REACH); o.rotation.set(0, 0, 0); o.scale.set(1, 1.9, 1); o.updateMatrix(); plumb.put(BULB, m.bulb, o.matrix); }

  // ---- Pictures ----
  const { portraits: p, scenes: s, cuts, drawings } = album;
  /** Hangs a framed print on a wall: `u` along it, `y` up it. */
  const hang = (side: 'north' | 'south' | 'west' | 'east', print: Print, u: number, y: number, h: number, wood = 0x5a3d28, tilt = 0): void => {
    const w = h * print.shape, yaw = { north: SOUTH, south: NORTH, west: EAST, east: WEST }[side], [x, z] = side === 'north' ? [u, -L] : side === 'south' ? [u, L] : side === 'west' ? [-W, u] : [W, u], nx = Math.sin(yaw), nz = Math.cos(yaw);
    const key = `frame${w.toFixed(2)}_${h}_${wood}`, e = 0.025;
    house.make(key + (tilt || ''), (k) => { for (const t of [-1, 1]) { k.box(w + e * 2, e, 0.03, 0, t * (h / 2 + e / 2), 0.015, wood).box(e, h, 0.03, t * (w / 2 + e / 2), 0, 0.015, wood); } }, x, y, z, yaw);
    lay(print, house, x + nx * 0.012, y, z + nz * 0.012, [0, yaw, 0], w, h);
  };
  const DARK = 0x3c2a1e, GILT = 0x9c7c42, PALE = 0xd8cdb6;
  hang('west', s[1], 0, 2.35, 0.62, GILT); hang('west', p[7], -0.78, 2.5, 0.34, DARK); hang('west', p[8], -0.76, 2.04, 0.32); hang('west', p[2], 0.72, 2.45, 0.42, DARK); hang('west', cuts[0], 0.68, 1.95, 0.27, DARK); hang('west', p[4], 1, 2.08, 0.3, GILT);
  hang('east', s[0], -1.2, 2.62, 0.62, GILT); hang('east', p[0], -2.3, 2.45, 0.4, DARK); hang('east', p[6], -2.34, 1.98, 0.3, GILT); hang('east', p[9], -2.86, 2.25, 0.36); hang('east', s[2], 0.35, 2.55, 0.4, DARK); hang('east', p[3], 0.82, 2.6, 0.3, GILT); hang('east', cuts[1], -0.18, 2.5, 0.27, DARK);
  hang('north', p[1], 0.05, 2.45, 0.4, DARK); hang('north', p[5], 0.42, 2.5, 0.32, GILT); hang('north', drawings[1], 0.06, 1.88, 0.34, PALE); hang('north', cuts[0], 0.44, 1.98, 0.27, DARK); hang('north', s[3], 2.25, 2.3, 0.34);
  hang('south', drawings[0], 0.33, 2.72, 0.32, PALE); hang('south', drawings[2], -0.24, 2.7, 0.32, PALE); hang('south', p[7], 2.2, 2.3, 0.32, GILT); hang('south', s[3], -2.1, 2.88, 0.32, DARK);
  paper.finish(room.group);
  // Baby pictures on the mantel, propped up.
  for (const [i, u] of [[3, -0.42], [5, -0.24], [9, 0.28]]) { const z = -1.2 - u; floor.box(m.wool, W - 0.3, W - 0.28, 1.335, 1.525, z - 0.075, z + 0.075, true); lay(p[i], floor, W - 0.302, 1.43, z, [0, WEST, 0], 0.13, 0.17); }

  room.seat(1.02, floorAt(1.02, -2.55), -2.55, -0.35, [0.45, -1.75], 0.4, 'Sit in the armchair'); room.seat(-2.2, floorAt(-2.2, -0.35), -0.35, EAST, [-1.55, -1.25], 0.4, 'Sit on the sofa');
  room.spot('Look out over campus', -1.1, floorAt(-1.1, 2.75), 2.75, ({ go }) => go(-1.1, floorAt(-1.1, 2.7), 2.7, SOUTH));
  return { screen };
}
const SHADE = new THREE.CylinderGeometry(0.09, 0.16, 0.2, 18, 1, true), BULB = new THREE.SphereGeometry(0.014, 8, 6);
