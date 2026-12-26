/** What is on sale: folded and hung clothes, caps, mugs, and the dummies in the windows. */
import * as THREE from 'three';
import { plain, poster } from '../finishes';
import type { Furniture } from '../furniture';
import type { Room } from '../room';

export const NAVY = 0x22334d, GOLD = 0xb89a4e, GREY = 0x9a9c9c, CREAM = 0xd8d1c0, BLUE = 0x54748f, BLACK = 0x26282b;
export const RANGE = [NAVY, GOLD, GREY, CREAM, NAVY, BLUE, BLACK] as const;

/** Outline of a sweatshirt with its sleeves hanging, middle of the shoulders at (0, 0). */
const hanging = new THREE.Shape([[-0.09, 0.02], [0.09, 0.02], [0.23, -0.05], [0.3, -0.3], [0.31, -0.6], [0.23, -0.61], [0.2, -0.34], [0.2, -0.72], [-0.2, -0.72], [-0.2, -0.34], [-0.23, -0.61], [-0.31, -0.6], [-0.3, -0.3], [-0.23, -0.05]].map(([x, y]) => new THREE.Vector2(x, y)));

/** Side of one folded garment: flat, with soft front and back. */
const fold = new THREE.Shape().moveTo(-0.115, -0.021).lineTo(0.115, -0.021).absarc(0.115, 0, 0.021, -Math.PI / 2, Math.PI / 2, false).lineTo(-0.115, 0.021).absarc(-0.115, 0, 0.021, Math.PI / 2, Math.PI * 1.5, false);

export class Stock {
  private readonly print: THREE.Material; private readonly dark: THREE.Material; private readonly plate = new THREE.PlaneGeometry(0.27, 0.12);
  constructor(readonly room: Room, readonly f: Furniture) {
    const lettered = (ink: string): THREE.Material => { const m = poster(256, 114, (c, w) => { c.font = '800 42px "Helvetica Neue", Arial'; c.textAlign = 'center'; c.fillStyle = ink; c.fillText('UC', w / 2, 44); c.font = '700 40px "Helvetica Neue", Arial'; c.fillText('San Diego', w / 2, 92); }); m.transparent = true; m.alphaTest = 0.35; return m; };
    this.print = lettered('#d9c58e'); this.dark = lettered('#22334d');
  }
  private letters(color: number, x: number, y: number, z: number, yaw: number, scale = 1): void { this.room.thing(this.plate, color === GOLD || color === CREAM || color === GREY ? this.dark : this.print, x, y, z, yaw, scale, false); }

  /** Pile of folded sweatshirts, the neck towards `yaw`. */
  pile(x: number, y: number, z: number, yaw: number, color: number, count = 5): void {
    const shade = (by: number): number => new THREE.Color(color).multiplyScalar(by).getHex();
    this.f.make(`pile${color}_${count}`, (k) => {
      for (let i = 0; i < count; i++) k.add(new THREE.ExtrudeGeometry(fold, { depth: 0.31 + (i % 3) * 0.012, bevelEnabled: false, curveSegments: 3 }).rotateY(-Math.PI / 2).translate(0.155 + (i % 3 - 1) * 0.006, 0.022 + i * 0.044, (i % 2) * 0.008), shade(0.88 + (i % 2) * 0.18));
      k.add(new THREE.TorusGeometry(0.06, 0.013, 4, 10).scale(1, 0.7, 1).rotateX(Math.PI / 2).translate(0, count * 0.044 + 0.001, 0.065), shade(0.72)).box(0.1, 0.002, 0.07, 0, count * 0.044 + 0.001, 0.062, shade(0.5));
    }, x, y, z, yaw);
  }
  /** One sweatshirt shown from the front, on a wall or the end of a rail. */
  shown(x: number, y: number, z: number, yaw: number, color: number, scale = 1): void {
    this.f.make(`shown${color}_${scale}`, (k) => k.add(new THREE.ExtrudeGeometry(hanging, { depth: 0.07, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).scale(scale, scale, scale), color).add(new THREE.TorusGeometry(0.085 * scale, 0.022 * scale, 5, 10).scale(1, 0.55, 1).translate(0, 0.015 * scale, 0.05 * scale), new THREE.Color(color).multiplyScalar(0.8).getHex()), x, y, z, yaw);
    this.letters(color, x + Math.sin(yaw) * 0.1 * scale, y - 0.24 * scale, z + Math.cos(yaw) * 0.1 * scale, yaw, scale);
  }
  /** Straight rail of clothes on hangers, two sides of it to browse. */
  rail(x: number, z: number, yaw: number, w: number, colors: readonly number[], h = 1.45): void {
    this.f.make(`rail${w}_${h}_${colors.join()}`, (k) => {
      for (const s of [-1, 1]) k.box(0.035, h, 0.035, s * w / 2, h / 2, 0, BLACK).box(0.05, 0.03, 0.55, s * w / 2, 0.015, 0, BLACK);
      k.box(w, 0.03, 0.03, 0, h, 0, BLACK);
      const n = Math.floor((w - 0.16) / 0.075);
      for (let i = 0; i < n; i++) k.add(new THREE.ExtrudeGeometry(hanging, { depth: 0.034, bevelEnabled: false }).rotateY(Math.PI / 2 + ((i * 37) % 7 - 3) * 0.03).translate(-w / 2 + 0.1 + i * 0.075, h - 0.05, 0), colors[Math.floor(i / n * colors.length)]).box(0.006, 0.06, 0.006, -w / 2 + 0.115 + i * 0.075, h - 0.02, 0, 0xb8bbbd);
    }, x, 0, z, yaw);
    this.room.ground(x, 0, z, w, 0.6, yaw); this.room.solidAt(x, 0, z, yaw, w, h, 0.5, { tag: 'furniture' });
  }
  /** Oak table, two piles deep, some of them stacked higher in the middle. */
  table(x: number, z: number, yaw: number, w: number, colors: readonly number[], riser = true): void {
    const { f } = this, c = Math.cos(yaw), s = Math.sin(yaw), n = Math.floor(w / 0.4), at = (u: number, v: number): [number, number] => [x + u * c + v * s, z - u * s + v * c];
    f.table(x, z, yaw, w, 1.2, OAK, OAK, 0, 0.72);
    if (riser) f.make(`riser${w}`, (k) => k.box(w * 0.62, 0.28, 0.34, 0, 0.14, 0, 0x8c7352), x, 0.72, z, yaw);
    for (let i = 0; i < n; i++) for (const v of [-0.4, 0.4]) { const [px, pz] = at((i - (n - 1) / 2) * 0.4, v); this.pile(px, 0.72, pz, yaw + (v < 0 ? Math.PI : 0), colors[(i + (v > 0 ? 1 : 0)) % colors.length], 3 + (i * 5 + (v > 0 ? 2 : 0)) % 4); }
    if (riser) for (let i = 0; i < Math.floor(n * 0.6); i++) { const [px, pz] = at((i - (Math.floor(n * 0.6) - 1) / 2) * 0.42, 0); this.pile(px, 1, pz, yaw, colors[(i + 2) % colors.length], 4); }
  }
  cap(x: number, y: number, z: number, yaw: number, color: number): void {
    this.f.make(`cap${color}`, (k) => k.add(new THREE.SphereGeometry(0.095, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.05, 1.12), color).add(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 12, 1, false, -Math.PI / 2, Math.PI).scale(0.92, 1, 1.05).rotateX(0.16).translate(0, 0.004, 0.075), new THREE.Color(color).multiplyScalar(0.8).getHex()).add(new THREE.SphereGeometry(0.012, 6, 4).translate(0, 0.1, 0), color).box(0.06, 0.028, 0.006, 0, 0.05, 0.1, color === NAVY || color === BLACK ? GOLD : NAVY, -0.35), x, y, z, yaw);
  }
  mug(x: number, y: number, z: number, color: number): void { this.f.make(`mug${color}`, (k) => k.post(0.042, 0.04, 0.095, 0, 0, 0, color, 12).add(new THREE.TorusGeometry(0.03, 0.008, 5, 10).translate(0.05, 0.048, 0), color), x, y, z, (x * 9) % 3); }

  /** A plain white dummy with no face, in a sweatshirt and dark trousers. */
  dummy(x: number, y: number, z: number, yaw: number, top: number, legs = BLACK): void {
    const skin = 0xd9d6cf, lathe = (points: readonly (readonly [number, number])[], flat: number): THREE.BufferGeometry => new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), 18).scale(1, 1, flat);
    this.f.make(`dummy${top}_${legs}`, (k) => {
      k.post(0.2, 0.21, 0.02, 0, 0, 0, 0xb4b7b8, 24).add(lathe([[0.001, 1.79], [0.05, 1.785], [0.083, 1.73], [0.09, 1.66], [0.075, 1.59], [0.05, 1.55], [0.052, 1.46]], 1.12), skin);
      k.add(lathe([[0.065, 1.49], [0.14, 1.45], [0.2, 1.38], [0.205, 1.2], [0.185, 1.05], [0.19, 0.92], [0.175, 0.9]], 0.64), top).add(new THREE.TorusGeometry(0.075, 0.03, 6, 14).rotateX(1.35).translate(0, 1.48, -0.02), top);
      for (const s of [-1, 1]) {
        k.tube([[s * 0.09, 0.96, 0], [s * 0.1, 0.5, 0.015], [s * 0.1, 0.08, -0.01]], 0.074, legs, 6, 10).box(0.09, 0.07, 0.24, s * 0.1, 0.055, 0.045, CREAM);
        k.tube([[s * 0.185, 1.4, 0], [s * 0.27, 1.16, -0.02], [s * 0.25, 0.94, s > 0 ? 0.12 : 0.04]], 0.055, top, 7, 8).add(new THREE.SphereGeometry(0.045, 8, 6).scale(0.8, 1.3, 1).translate(s * 0.245, 0.88, s > 0 ? 0.15 : 0.05), skin);
      }
    }, x, y, z, yaw);
    this.letters(top, x + Math.sin(yaw) * 0.142, y + 1.28, z + Math.cos(yaw) * 0.142, yaw, 0.85); this.room.ground(x, y, z, 0.5, 0.5);
  }
}
export const OAK = 0xa88a62;
export const shopPaint = () => ({ white: plain(0xd9d2c4, 0.92), navy: plain(0x2b3d58, 0.8), blue: plain(0x3a6286, 0.5), gold: plain(0xb0914f, 0.55), dark: plain(0x25282c, 0.65), stone: plain(0xb7ae9b, 0.9), pale: plain(0xc6c1b4, 0.8) });
