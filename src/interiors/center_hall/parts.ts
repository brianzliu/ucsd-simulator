/** Materials and joinery shared by the rooms of Center Hall. */
import * as THREE from 'three';
import { boards, carpet, ceilingTiles, glass, lamp, metal, plain, poster, terrazzo, tiles, veneer } from '../finishes';
import { Furniture } from '../furniture';
import type { Room } from '../room';
import type { Frame } from './frame';

export const MAROON = 0x5e2a2f, SAGE = 0x6d8f82, SAND = 0xe4d9c6;
/** The lecture hall steps down by this much, and the lower corridor with it. */
export const LOW = -2.88;

export class Kit {
  readonly f: Furniture;
  readonly sand = plain(SAND, 0.92); readonly white = plain(0xf0ede5, 0.92); readonly dark = plain(0x24272b, 0.9); readonly maroon = plain(MAROON, 0.5); readonly sage = plain(SAGE, 0.6);
  readonly steel = metal(); readonly lamp = lamp(0xfff0d6, 2.4); readonly clear = glass(0xc4dbe4, 0.12);
  readonly floor = terrazzo(0xc2b7a7, 1.33); readonly skirting = plain(0x57483f, 0.7); readonly oak = veneer(0xa67c4e, 1.22); readonly carpet = carpet(0x3c4549, 0x7a4d4a);
  readonly stage = boards(0x9c6f42, 0.12); readonly grid = ceilingTiles(); readonly block = tiles(0xb0a08c, 0.4, 0x94866f, true, 0.92); readonly soffit = plain(0x8a4f35, 0.8);
  readonly exit = poster(256, 96, (ink, w, h) => { ink.fillStyle = '#0c2a1b'; ink.fillRect(0, 0, w, h); ink.fillStyle = '#7dffb4'; ink.font = '700 70px "Helvetica Neue", Arial'; ink.textAlign = 'center'; ink.textBaseline = 'middle'; ink.fillText('EXIT', w / 2, h / 2 + 4); }, 1.1);
  private readonly names = new Map<string, THREE.Material>();
  constructor(readonly room: Room) { this.f = new Furniture(room); }

  /** Room name on a small plate beside a door. */
  plate(frame: Frame, text: string, sub: string, u: number, v: number, yaw: number, y = 1.55): void {
    let m = this.names.get(text);
    if (!m) this.names.set(text, m = poster(256, 256, (ink, w, h) => {
      ink.fillStyle = '#4f2429'; ink.fillRect(0, 0, w, h); ink.fillStyle = '#f2ece0'; ink.textAlign = 'center';
      ink.font = '700 104px "Helvetica Neue", Arial'; ink.fillText(text, w / 2, 126, 236); ink.font = '34px "Helvetica Neue", Arial'; ink.fillText(sub, w / 2, 196, 236);
    }));
    frame.board(m, u, y, v, yaw, 0.26, 0.26);
  }
  /** Double door in a frame, shut, with a slit of glass in each leaf. It stands proud of a wall whose face is at `v`, on its `side`. */
  doors(frame: Frame, u: number, v: number, side: 1 | -1, w = 1.8, y = 0, leaves = 2): void {
    const b = (m: THREE.Material, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number): void => frame.box(m, u0, u1, y + y0, y + y1, Math.min(v + side * d0, v + side * d1), Math.max(v + side * d0, v + side * d1));
    b(this.maroon, u - w / 2 - 0.09, u - w / 2, 0, 2.3, 0, 0.09); b(this.maroon, u + w / 2, u + w / 2 + 0.09, 0, 2.3, 0, 0.09); b(this.maroon, u - w / 2 - 0.09, u + w / 2 + 0.09, 2.2, 2.3, 0, 0.09);
    for (let i = 0; i < leaves; i++) {
      const l = w / leaves, a = u - w / 2 + i * l, hinge = leaves === 2 && i ? a + 0.12 : a + l - 0.12;
      b(this.oak, a + 0.01, a + l - 0.01, 0.01, 2.19, 0, 0.045); b(this.dark, hinge - 0.09, hinge + 0.09, 1.0, 1.85, 0.045, 0.05); b(this.steel, a + 0.02, a + l - 0.02, 0.01, 0.24, 0.045, 0.05);
      b(this.steel, a + 0.12, a + l - 0.12, 0.95, 1.0, 0.09, 0.12);
    }
  }
  /** The open leaves of a doorway through a wall that ends at `v`, folded back against it. */
  openDoors(frame: Frame, u: number, v0: number, v1: number, w: number, side: 1 | -1, y = 0): void {
    for (const k of [-1, 1]) frame.box(this.maroon, u + k * (w / 2 - 0.03) - 0.04, u + k * (w / 2 - 0.03) + 0.04, y, y + 2.3, v0 - 0.03, v1 + 0.03);
    frame.box(this.maroon, u - w / 2, u + w / 2, y + 2.25, y + 2.33, v0 - 0.03, v1 + 0.03);
    const v = side > 0 ? v1 : v0;
    for (const k of [-1, 1]) { const a = u + k * (w / 2 + 0.05), b = a + k * (w / 2 - 0.02); frame.box(this.oak, Math.min(a, b), Math.max(a, b), y + 0.01, y + 2.2, Math.min(v + side * 0.03, v + side * 0.08), Math.max(v + side * 0.03, v + side * 0.08)); }
  }
  /** Red extinguisher on its hook. */
  extinguisher(frame: Frame, u: number, v: number, y = 0): void { const [x, z] = frame.at(u, v); this.f.make('extinguisher', (k) => k.post(0.075, 0.08, 0.42, 0, 0, 0, 0xa82c28, 12).post(0.03, 0.07, 0.07, 0, 0.42, 0, 0xa82c28, 12).box(0.05, 0.05, 0.12, 0, 0.51, 0.03, 0x1c1d20), x, y + 0.75, z, frame.yaw); }
  /** Backpack on the floor. */
  bag(x: number, z: number, yaw: number, y = 0, color = 0x33445c): void { this.f.make(`bag${color}`, (k) => k.box(0.32, 0.4, 0.17, 0, 0.21, 0, color, -0.12).box(0.24, 0.2, 0.07, 0, 0.15, 0.12, color, -0.12).box(0.06, 0.03, 0.03, 0, 0.42, -0.02, 0x17181b), x, y, z, yaw); }
  /** Slatted oak bench without a back. */
  bench(x: number, z: number, yaw: number, w = 2.2, y = 0): void {
    this.f.make(`bench${w}`, (k) => { for (let i = 0; i < 5; i++) k.box(w, 0.045, 0.075, 0, 0.43, (i - 2) * 0.09, 0xa67c4e); for (const s of [-1, 1]) k.box(0.06, 0.41, 0.4, s * (w / 2 - 0.25), 0.205, 0, MAROON); }, x, y, z, yaw);
    this.room.ground(x, y, z, w, 0.45, yaw); this.room.solidAt(x, y, z, yaw, w, 0.45, 0.44, { tag: 'furniture', walkableTop: true });
  }
}
