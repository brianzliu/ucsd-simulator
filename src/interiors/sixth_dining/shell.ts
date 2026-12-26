/** Floors, walls, columns and the wave of slats overhead. */
import * as THREE from 'three';
import { seededRandom } from '../../game/people/wardrobe';
import { canvas, concrete, glass, lamp, metal, metric, plain, shade, veneer } from '../finishes';
import type { Furniture } from '../furniture';
import type { Room } from '../room';
import type { Cookware } from './cookware';
import { cane } from './graphics';
import { blockScreen, breezeBlock, pierced, waveSlats } from './joinery';
import { COURT, EAST, FAR_WEST, LOBBY, NORTH, NOTCH, SOUTH, WEST, onMap, PLACE, type Wall } from './site';

export interface Fit { room: Room; f: Furniture; cook: Cookware; m: Materials; say(title: string, text: string): void }
export const CLOTH = { teal: 0x3f7376, coral: 0xb96450, mustard: 0xb98e45, plum: 0x6f4a5c, sand: 0xc9b795 } as const;
export type Materials = ReturnType<typeof materials>;

/** Ground and polished concrete. The stones in it go from pebbles at the door to sand at the kitchens. */
const beach = (color: number, stone: number): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.32, { map: canvas(1024, 1024, (ink, w, h) => {
  const random = seededRandom(`beach${stone}`), kinds = [0x8b8377, 0xa79a87, 0x6f6e6c, 0xc4b69e, 0x9a7f69, 0xd8cfbe].map((c) => shade(c, 1));
  ink.fillStyle = shade(color, 1); ink.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) { ink.fillStyle = shade(color, 0.93 + random() * 0.12); ink.globalAlpha = 0.25; ink.beginPath(); ink.arc(random() * w, random() * h, 60 + random() * 130, 0, 7); ink.fill(); }
  ink.globalAlpha = 0.8;
  for (let i = 0; i < 26000 / (stone * stone); i++) {
    const r = stone * (0.4 + random() * 0.9), x = random() * w, y = random() * h;
    ink.fillStyle = kinds[Math.floor(random() * 6)]; ink.beginPath(); ink.ellipse(x, y, r, r * (0.55 + random() * 0.4), random() * 3, 0, 7); ink.fill();
  }
}, true) }), 2.6);

export function materials() {
  return {
    concrete: concrete(0xaaa59b, 0.2), plaster: plain(0xe6e0d4, 0.93), clay: plain(0xba8c72, 0.92), shadow: plain(0x7f5f50, 0.95), oak: veneer(0xb99c7c, 1.2), slat: plain(0xbfa27a, 0.7), dark: plain(0x2d2c2b, 0.95), steel: metal(),
    frame: metal(0x4c5153, 0.45), pebbles: beach(0xb5ada0, 9), gravel: beach(0xbcb3a4, 5), sand: beach(0xc6bba8, 2.4), brass: metal(0xb08d57, 0.4), lamp: lamp(0xffe3b4, 2.6), soft: lamp(0xffe6c0, 1.2), glass: glass(), weave: cane(),
  };
}

/** Lower edge of the wave: flat along the walls, rolling through the middle of the hall. */
export function wave(x: number, z: number): number {
  const west = z > -25.9 ? -14 : z > -28 ? -10.3 : -20.1, near = Math.min(-x, x - west, -7.9 - z, z + 41.6), t = Math.max(0, Math.min(1, near / 4.2)), e = t * t * (3 - 2 * t);
  return 5.42 - e * (0.6 + 0.56 * Math.sin(z * 0.62 + x * 0.24 + 0.9 * Math.sin(x * 0.42)));
}
const sunk = (w: Wall): Wall => ({ ...w, holes: w.holes.filter(({ y1 }) => y1 > 1.7).map((h) => ({ ...h, y0: Math.max(1.6, h.y0) })) });

export function shell({ room, f, m }: Fit): void {
  // Floors, each a step lower than the lobby or level with the hall.
  const floor = (material: THREE.Material, x0: number, x1: number, z0: number, z1: number, y = 0, deep = 0.3): void => room.box(material, x0, x1, y - deep, y, z0, z1, 'walk');
  floor(m.pebbles, -14.1, 0, -7.7, 0, LOBBY, LOBBY);
  floor(m.gravel, -14.1, 0, -25.9, -7.7); floor(m.sand, -10.4, 0, -27.5, -25.9); floor(m.sand, -20.3, 0, -41.7, -27.5);
  room.box(m.brass, -10.4, 0, 0, 0.006, -25.93, -25.89);

  // Two outlooks to the walk, two to the courtyard, one to the north. Each is just outside its glass.
  const from = (x: number, z: number): THREE.Material => room.outlook(onMap(x, z)[0], PLACE.y + 3, onMap(x, z)[1]);
  const walk = [from(1.2, -10), from(1.2, -31)], garden = from(-15.6, -13), court = from(-21.8, -26), north = from(-9, -43), south = from(-6, 1.4);
  const upper = [[99, m.plaster]] as const, clay = [[1.6, m.shadow], [99, m.plaster]] as const, ply = [[1.6, m.oak], [99, m.plaster]] as const;
  pierced(room, clay, sunk(EAST), 0, 6.1, (t) => walk[t < 21 ? 0 : 1], m.frame);
  pierced(room, upper, sunk(SOUTH), 0, 6.1, () => south, m.frame);
  pierced(room, clay, sunk(WEST), 0, 6.1, () => garden, m.frame);
  for (const one of NOTCH) pierced(room, [[99, m.concrete]], sunk(one), 0, 6.1, () => court, m.frame, 0.2);
  pierced(room, ply, sunk(COURT), 0, 6.1, () => court, m.frame);
  pierced(room, ply, sunk(FAR_WEST), 0, 6.1, () => court, m.frame);
  pierced(room, ply, sunk(NORTH), 0, 6.1, () => north, m.frame);

  // The lobby has the bare slab of the storey above, with its ducts. The hall has the wave under a dark soffit.
  room.box(m.concrete, -14.1, 0, 5.6, 5.9, -7.9, 0);
  room.box(m.dark, -14.1, 0, 6.05, 6.15, -28, -7.9); room.box(m.dark, -20.3, 0, 6.05, 6.15, -41.7, -27.5);
  room.box(m.concrete, -14.1, 0, 5.12, 6.1, -8.1, -7.7);
  for (const x of [-12.2, -7.1, -2]) room.box(m.concrete, x - 0.2, x + 0.2, 5.25, 5.6, -7.7, 0);
  room.bar(m.steel, [-14, 5.15, -1.1], [-0.3, 5.15, -1.1], 0.42, false, false); room.bar(m.steel, [-14, 5.28, -5.9], [-0.3, 5.28, -5.9], 0.2, false, false);
  for (let x = -13; x < 0; x += 1.7) { room.box(m.frame, x - 0.015, x + 0.015, 5.15, 5.6, -1.12, -1.08); room.box(m.dark, x + 0.4, x + 0.8, 4.92, 4.97, -1.2, -1); }
  for (const z of [-3, -4.9]) { room.box(m.frame, -13.4, -0.6, 5.08, 5.12, z - 0.02, z + 0.02); for (let x = -12.6; x < -1; x += 1.9) { room.round(m.frame, x, 4.9, z, 0.1, 0.18, false, false); room.round(m.lamp, x, 4.888, z, 0.075, 0.012, false, false); } }

  const runs = [];
  for (let z = -8.25; z > -41.4; z -= 0.27) runs.push({ z, x0: z > -25.9 ? -13.8 : z > -28.6 ? -10.15 : -19.85, x1: -0.3 });
  waveSlats(room, m.slat, runs, wave);
  // Strips of light lie between the slats and follow the wave.
  for (let z = -10.005; z > -40; z -= 2.43) for (let x = z > -26 ? -12.3 : z > -28.7 ? -8.8 : -18.2; x < -1.6; x += 3.3) {
    const a = wave(x, z) + 0.09, b = wave(x + 1.7, z) + 0.09;
    room.bar(m.soft, [x, a, z], [x + 1.7, b, z], 0.05, true, false);
  }

  for (const z of [-12.6, -17.6, -22.6, -28.2]) { room.round(m.concrete, -4.5, 0, z, 0.52, 5.9, true, false); room.round(m.brass, -4.5, 0, z, 0.56, 0.1, false, false); }

  // Clay blocks stand on their own above the seats and beside the stairs.
  const block = breezeBlock();
  blockScreen(room, block, m.clay, [-0.35, -10.7], [-0.35, -25.7], 0.05, 5, 0.3, false);
  blockScreen(room, block, m.clay, [-13.7, -25.5], [-13.7, -10.8], 1.0, 2, 0.3, false);
  blockScreen(room, block, m.clay, [-10.2, -31.4], [-10.2, -28.7], 0, 8);
  room.box(m.oak, -10.32, -10.08, 2.4, 2.47, -31.4, -28.65);

  // From the lobby: a stair on the way to the kitchens, wide steps to sit on, and a rail in front of the drop.
  room.stairs(m.concrete, -6.4, 0, -10.6, 0, 3, LOBBY);
  for (let i = 0; i < 10; i++) room.box(m.brass, -7.9, -4.9, 0.17 * (i + 1) - 0.004, 0.17 * (i + 1) + 0.002, -10.6 + i * 0.29, -10.56 + i * 0.29);
  for (let i = 0; i < 3; i++) { room.box(m.oak, -13.8, -8.05, 0, 0.425 * (i + 1), -10.55 + i * 0.95, -7.7, 'walk'); room.box(m.brass, -13.8, -8.05, 0.425 * (i + 1) - 0.03, 0.425 * (i + 1) - 0.01, -10.556 + i * 0.95, -10.54 + i * 0.95); }
  f.rail([-7.97, -10.6], [-7.97, -7.7], 0, LOBBY); f.rail([-4.82, -10.6], [-4.82, -7.7], 0, LOBBY);
  room.box(m.oak, -4.82, -0.26, 0, LOBBY, -7.78, -7.7, true);
}
