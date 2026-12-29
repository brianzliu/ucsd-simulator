/** Floors, the glass all round, and the ceilings: coffers over the hall, and spokes round a lantern over the bay. */
import * as THREE from 'three';
import { boards, carpet, ceilingTiles, glass, lamp, metal, plain, tiles, veneer } from '../finishes';
import type { Room } from '../room';
import type { Cookware } from '../sixth_dining/cookware';
import type { Fittings } from '../sixth_dining/fittings';
import { pierced } from '../sixth_dining/joinery';
import { grain } from '../sixth_dining/graphics';
import { cork } from './graphics';
import { DINING as UP, onMap, PLACE, RING, SIDES, STUDY } from './site';

export interface Fit { room: Room; f: Fittings; cook: Cookware; m: Materials; say(title: string, text: string): void }
export type Materials = ReturnType<typeof materials>;
/** Middle of the round bay. */
export const HUB = [-30.2, 12.7] as const;
/** The open stairwell, the height of the dining room's ceiling and that of the roof. */
export const WELL = { x0: -17.6, x1: -7.45, z1: 9.4 } as const, TOP = 11.42, SKY = 12.3;
export const SAGE = 0x71826f, NAVY = 0x3d4e5e, OCHRE = 0xa98654;

export function materials() {
  return {
    cream: plain(0xe5dfd1, 0.95), white: plain(0xeeeae0, 0.95, { emissive: 0xeee6d6, emissiveIntensity: 0.2 }), walnut: veneer(0x86664b, 1.5), fin: grain(0x9a7b5c), oak: boards(0xa58a6b, 0.12), cork: cork(), stone: plain(0xd9d5c9, 0.35),
    carpet: carpet(0x5a6d6c, 0x8d9a86, 0.5), brass: metal(0xa88b5c, 0.38), dark: metal(0x3b4142, 0.5), sage: plain(SAGE, 0.94), navy: plain(NAVY, 0.94), green: tiles(0x5f7d72, 0.09, 0xbfc4b4, true, 0.25),
    pale: tiles(0xdcdccf, 0.1, 0xb9bbae, true, 0.3), quarry: tiles(0x8f6f5a, 0.2, 0x6f5a4c), glow: lamp(0xffe2b8, 1.5), lamp: lamp(0xffe6c2, 2.6), panel: ceilingTiles(), glass: glass(), steel: metal(),
  };
}

export function shell({ room, m }: Fit): void {
  // The sea to the west, the garden and the road on the other sides.
  const look = (x: number, y: number, z: number): THREE.Material => room.outlook(onMap(x, z)[0], PLACE.y + y, onMap(x, z)[1]);
  const EYE = UP + 1.7, sea = look(-43.6, EYE, 12.7), corner = look(-34, EYE, 27.8), south = look(-14, EYE, 39), road = look(1.8, EYE, 20), north = look(-13, 3.2, -1.6);
  SIDES.forEach((side, i) => {
    const view = i < 7 ? sea : i < 11 ? corner : i < 13 ? south : i < 14 ? road : north;
    pierced(room, i === 14 ? [[1, m.walnut], [99, m.cream]] : [[99, m.cream]], side, i === 14 ? 0 : 7, SKY, () => view, m.dark, 0.28, true);
  });

  // Dining floor. The sheets follow the walls; plain boxes below carry the player.
  const { x0, x1, z1 } = WELL;
  room.sheet(m.cork, [[x0, 0], ...RING.slice(0, 13), [x0, 37.02]], UP); room.sheet(m.cork, [[x0, z1], [x0, 37.02], RING[13], RING[14], [x1, 0], [x1, z1]], UP);
  room.solid(-42, x0, UP - 0.3, UP, 0, 37.1, { walkableTop: true }); room.solid(x0, x1, UP - 0.3, UP, z1, 37.1, { walkableTop: true }); room.solid(x1, 0, UP - 0.3, UP, 0, 37.1, { walkableTop: true });
  room.sheet(m.white, RING, TOP, true);
  // The walls and a sheet well above the ceiling stop the sun, so it comes in low through the western glass.
  room.sheet(m.white, RING, SKY, true).castShadow = true;

  // Entrance hall, open to the ceiling of the dining room.
  room.box(m.quarry, -19.8, -5, -0.3, 0, 0, 9.6, 'walk');
  const wall = (ax: number, bx: number, az: number, bz: number, y0: number, y1: number, solid = true): void => { if (y0 < 1 && y1 > 1) { room.box(m.walnut, ax, bx, y0, 1, az, bz, false); room.box(m.cream, ax, bx, 1, y1, az, bz, false); } else room.box(m.cream, ax, bx, y0, y1, az, bz, false); if (solid) room.solid(ax, bx, y0, y1, az, bz); };
  wall(x0 - 0.2, x0, 0, 5, 0, UP - 0.02); wall(x0 - 0.2, x0, 5, 9.2, 0, STUDY); wall(x0 - 0.2, x0, 5, 9.2, 5.95, UP - 0.02); wall(x0 - 0.2, x0, 9.2, 9.6, 0, UP - 0.02);
  wall(x0, -5, z1, z1 + 0.2, 0, UP - 0.02); wall(-5.2, -5, 0, z1, 0, UP - 0.3); room.box(m.white, x1, -5, UP - 0.35, UP - 0.02, 0, z1);
  for (const [ax, bx, az, bz] of [[x0 - 0.2, x0, 0, z1], [x0, x1, z1, z1 + 0.2], [x1 - 0.05, x1, 0, 7.1]] as const) room.box(m.walnut, ax, bx + 0.02, UP - 0.34, UP + 0.02, az, bz);

  // The study, half way up, behind the narrow north windows.
  room.box(m.carpet, -37, x0 - 0.2, STUDY - 0.3, STUDY, 0, z1, 'walk'); room.box(m.walnut, x0 - 0.2, x0, STUDY - 0.3, STUDY + 0.003, 5, 9.2, 'walk');
  room.sheet(m.panel, [[-37, 0], [-37, z1], [x0 - 0.2, z1], [x0 - 0.2, 0]], 6.95, true).castShadow = true;
  for (const [ax, bx, az, bz] of [[-37, x0, z1, z1 + 0.2], [-37.1, -36.9, 0, z1]] as const) { room.box(m.walnut, ax, bx, STUDY, STUDY + 1, az, bz, false, true); room.box(m.cream, ax, bx, STUDY + 1, 7.3, az, bz, false, true); room.solid(ax, bx, STUDY, 7, az, bz); }

  coffers(room, m); lantern(room, m);
}

/** Plaster beams with a warm line of light along each recess, where people outside look up at it. */
function coffers(room: Room, m: Materials): void {
  const low = TOP - 0.42, inBay = (x: number, z: number): boolean => Math.hypot(x - HUB[0], z - HUB[1]) < 9.6;
  const xs = [-24.8, -20.1, -15.4, -10.7, -6, -0.2], zs = [9.6, 14.2, 18.8, 23.4, 28, 32.6, 36.9];
  const beam = (ax: number, bx: number, az: number, bz: number): void => { if (!inBay((ax + bx) / 2, (az + bz) / 2)) room.box(m.white, ax, bx, low, TOP + 0.02, az, bz); };
  for (let i = 0; i < xs.length; i++) for (let k = 0; k + 1 < zs.length; k++) beam(xs[i] - 0.28, xs[i] + 0.28, zs[k], zs[k + 1]);
  for (const z of zs) for (let i = 0; i + 1 < xs.length; i++) beam(xs[i], xs[i + 1], z - 0.28, z + 0.28);
  for (let i = 0; i + 1 < xs.length; i++) for (let k = 0; k + 1 < zs.length; k++) {
    const ax = xs[i] + 0.36, bx = xs[i + 1] - 0.36, az = zs[k] + 0.36, bz = zs[k + 1] - 0.36, y = low + 0.12;
    if (inBay((ax + bx) / 2, (az + bz) / 2) || (ax > -14 && zs[k] > 10 && zs[k] < 20)) continue;
    room.box(m.glow, ax, bx, y, y + 0.03, az, az + 0.05); room.box(m.glow, ax, bx, y, y + 0.03, bz - 0.05, bz); room.box(m.glow, ax, ax + 0.05, y, y + 0.03, az, bz); room.box(m.glow, bx - 0.05, bx, y, y + 0.03, az, bz);
    globe(room, m, (ax + bx) / 2, 0.3, (az + bz) / 2);
  }
  // The corners by the windows have a plain ceiling, a hand lower.
  room.box(m.white, -30.8, -25.1, low + 0.12, TOP, 23.7, 30.8); room.box(m.white, -36.9, -30.8, low + 0.12, TOP, 21.9, 24.7);
}
const ball = new THREE.SphereGeometry(0.5, 18, 12);
/** An opal globe on a brass rod, its middle `drop` below the beams. */
export function globe(room: Room, m: Materials, x: number, drop: number, z: number, across = 0.36): void {
  const y = TOP - 0.42 - drop;
  room.thing(ball, m.glow, x, y, z, 0, across, false); room.round(m.brass, x, y + across * 0.44, z, 0.1, 0.07, false, false); room.box(m.brass, x - 0.008, x + 0.008, y + across / 2, TOP, z - 0.008, z + 0.008);
}

function lantern(room: Room, m: Materials): void {
  const [x, z] = HUB, ring = (material: THREE.Material, r0: number, r1: number, y: number): void => { const mesh = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72).rotateX(Math.PI / 2), material); mesh.position.set(x, y, z); room.group.add(mesh); };
  const drum = (material: THREE.Material, r: number, y0: number, y1: number): void => { const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, y1 - y0, 72, 1, true), material); mesh.position.set(x, (y0 + y1) / 2, z); room.group.add(mesh); };
  const white = m.white.clone(); white.side = THREE.DoubleSide;
  // A lit drum in the middle, spokes of walnut, and a ring of light behind their ends.
  ring(m.glow, 0, 1.75, TOP - 0.04); drum(white, 1.8, TOP - 0.75, TOP); drum(m.brass, 1.83, TOP - 0.78, TOP - 0.72); ring(white, 1.75, 1.95, TOP - 0.75);
  const n = 44;
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = 4.9; room.block(m.fin, x + Math.cos(a) * r, TOP - 0.62, z + Math.sin(a) * r, -a, 5.9, 0.44, 0.07, false, false); }
  ring(white, 7.75, 8.6, TOP - 0.46); drum(white, 7.75, TOP - 0.46, TOP); drum(white, 8.6, TOP - 0.46, TOP); ring(m.glow, 8.62, 8.74, TOP - 0.02); ring(m.glow, 7.55, 7.7, TOP - 0.02);
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; globe(room, m, x + Math.cos(a) * 1.35, 0.85 + (i % 3) * 0.28, z + Math.sin(a) * 1.35, 0.26); }
}
