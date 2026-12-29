/**
 * Furniture shared by all rooms. `new Furniture(room)` keeps one copy of each shape, however often it is placed.
 * A chair faces along its `yaw`: whoever sits in it looks that way.
 */
import * as THREE from 'three';
import { seededRandom } from '../game/people/wardrobe';
import { PartKit, createKitMaterial } from '../world/propKit';
import { plain, poster } from './finishes';
import type { Room, Solid } from './room';

export const SEAT = 0.45, STOOL = 0.76, SOFA = 0.42;
export const WOOD = 0xb88a57, DARK = 0x23262b, STEEL = 0xaab0b5, WHITE = 0xecebe6;
const SPINES = [0x7a2e2b, 0x24405f, 0x3f5b41, 0x8b6a35, 0x4a3a56, 0xb7a888, 0x2a2c31, 0x99503a, 0x5c7184, 0xd2c8b2, 0x6b2e44, 0x33604f];

export class Furniture {
  private readonly shapes = new Map<string, THREE.BufferGeometry>();
  /** Takes its colours from the shape. */
  readonly paint = createKitMaterial(0.62, 0.05);
  constructor(readonly room: Room) {}

  /** Makes a shape once and places it as often as wanted. `key` must name everything that changes the shape. */
  make(key: string, build: (kit: PartKit) => void, x: number, y: number, z: number, yaw = 0): void {
    let shape = this.shapes.get(key);
    if (!shape) { const kit = new PartKit(); build(kit); this.shapes.set(key, shape = kit.build()); }
    this.room.thing(shape, this.paint, x, y, z, yaw);
  }
  private block(x: number, y: number, z: number, yaw: number, w: number, h: number, d: number, solid: Solid = true): void {
    this.room.ground(x, y, z, w, d, yaw);
    if (solid) this.room.solidAt(x, y, z, yaw, w, h, d, { tag: 'furniture', walkableTop: solid === 'walk' });
  }

  /** Moulded shell on four thin legs. Not solid, so that the player can move between tables. */
  chair(x: number, z: number, yaw: number, color = 0x2f5f8a, y = 0, legs = STEEL): void {
    this.make(`chair${color}${legs}`, (k) => {
      k.box(0.46, 0.035, 0.44, 0, SEAT - 0.02, 0.01, color).box(0.44, 0.36, 0.03, 0, 0.68, -0.22, color, -0.16).box(0.3, 0.1, 0.03, 0, 0.47, -0.2, color, -0.1);
      for (const s of [-1, 1]) for (const f of [-1, 1]) k.tube([[s * 0.17, SEAT - 0.03, f * 0.15], [s * 0.22, 0, f * 0.21]], 0.011, legs, 1, 5, true);
    }, x, y, z, yaw);
    this.room.ground(x, y, z, 0.42, 0.42, yaw);
  }
  /** Office chair on castors. */
  deskChair(x: number, z: number, yaw: number, color = DARK, y = 0): void {
    this.make(`deskChair${color}`, (k) => {
      k.box(0.5, 0.07, 0.48, 0, SEAT - 0.04, 0, color).box(0.46, 0.56, 0.05, 0, 0.82, -0.25, color, -0.1).post(0.025, 0.03, 0.3, 0, 0.1, 0, STEEL);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; k.tube([[0, 0.11, 0], [Math.sin(a) * 0.3, 0.06, Math.cos(a) * 0.3]], 0.018, DARK, 1, 4, true); }
      for (const s of [-1, 1]) k.box(0.05, 0.03, 0.26, s * 0.27, 0.66, 0, DARK).box(0.03, 0.24, 0.05, s * 0.27, 0.53, -0.05, DARK);
    }, x, y, z, yaw);
    this.room.ground(x, y, z, 0.5, 0.5, yaw);
  }
  stool(x: number, z: number, yaw = 0, color = WOOD, y = 0): void {
    this.make(`stool${color}`, (k) => {
      k.post(0.18, 0.17, 0.04, 0, STOOL - 0.04, 0, color, 16);
      for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * Math.PI * 2; k.tube([[Math.sin(a) * 0.12, STOOL - 0.04, Math.cos(a) * 0.12], [Math.sin(a) * 0.21, 0, Math.cos(a) * 0.21]], 0.012, DARK, 1, 5, true); }
      k.add(new THREE.TorusGeometry(0.18, 0.009, 5, 16).rotateX(Math.PI / 2).translate(0, 0.28, 0), DARK);
    }, x, y, z, yaw);
  }
  /** Table with a leg at each corner. Width runs along its x. */
  table(x: number, z: number, yaw = 0, w = 1.5, d = 0.75, top = WOOD, legs = DARK, y = 0, h = 0.74): void {
    this.make(`table${w}_${d}_${top}_${legs}_${h}`, (k) => {
      k.box(w, 0.035, d, 0, h - 0.018, 0, top);
      for (const s of [-1, 1]) { for (const f of [-1, 1]) k.box(0.045, h - 0.035, 0.045, s * (w / 2 - 0.07), (h - 0.035) / 2, f * (d / 2 - 0.07), legs); k.box(0.04, 0.05, d - 0.14, s * (w / 2 - 0.07), h - 0.06, 0, legs); }
    }, x, y, z, yaw);
    this.block(x, y, z, yaw, w, h, d);
  }
  /** Round table on one foot. A bar table has h around 1.05. */
  roundTable(x: number, z: number, across = 0.9, top = WHITE, y = 0, h = 0.74): void {
    this.make(`round${across}_${top}_${h}`, (k) => { k.post(across / 2, across / 2, 0.03, 0, h - 0.03, 0, top, 28).post(0.035, 0.035, h - 0.05, 0, 0.02, 0, DARK, 10).post(across * 0.24, across * 0.27, 0.025, 0, 0, 0, DARK, 20); }, x, y, z);
    this.block(x, y, z, 0, across * 0.75, h, across * 0.75);
  }
  /** Upholstered bench with a back and arms, `seats` people wide. One seat makes an armchair. */
  sofa(x: number, z: number, yaw: number, seats = 3, color = 0x4d6a7c, y = 0): void {
    const w = seats * 0.66 + 0.28;
    this.make(`sofa${seats}_${color}`, (k) => {
      k.box(w, 0.2, 0.82, 0, 0.2, 0, color).box(w, 0.48, 0.2, 0, 0.56, -0.33, color, -0.08);
      for (let i = 0; i < seats; i++) k.box(0.63, 0.13, 0.58, (i - (seats - 1) / 2) * 0.66, SOFA - 0.055, 0.1, color);
      for (const s of [-1, 1]) { k.box(0.14, 0.38, 0.8, s * (w / 2 - 0.07), 0.41, 0, color); for (const f of [-1, 1]) k.box(0.05, 0.1, 0.05, s * (w / 2 - 0.1), 0.05, f * 0.33, DARK); }
    }, x, y, z, yaw);
    this.block(x, y, z, yaw, w, 0.8, 0.82);
  }
  /** Shelves full of books, open at the front (+z of its yaw) or on both sides. `w` is rounded to bays of 0.9 m. */
  bookcase(x: number, z: number, yaw: number, w = 2.7, h = 2.1, both = false, y = 0, frame = 0xbdb8ab, full = 0.86): void {
    const bays = Math.max(1, Math.round(w / 0.9)), depth = both ? 0.56 : 0.3, rows = Math.floor((h - 0.12) / 0.34);
    // Four fillings, so that neighbours differ.
    const filling = Math.abs(Math.round(x * 7 + z * 13)) % 4;
    this.make(`case${bays}_${h}_${both}_${frame}_${filling}_${full}`, (k) => {
      const random = seededRandom(`books${filling}`), wide = bays * 0.9;
      for (let b = 0; b <= bays; b++) k.box(0.03, h, depth, -wide / 2 + b * 0.9, h / 2, 0, frame);
      for (let r = 0; r <= rows; r++) k.box(wide, 0.025, depth, 0, 0.1 + r * 0.34, 0, frame);
      if (!both) k.box(wide, h - 0.1, 0.015, 0, h / 2, -depth / 2 + 0.01, frame);
      for (const side of both ? [-1, 1] : [1]) for (let r = 0; r < rows; r++) for (let b = 0; b < bays; b++) {
        let at = -wide / 2 + b * 0.9 + 0.03;
        const end = at + 0.84 * (random() < 0.12 ? 0.4 : full + random() * (1 - full));
        while (at < end) {
          // A few volumes that look alike stand together, drawn as one block.
          const run = Math.min(end - at, 0.05 + random() * 0.13), tall = 0.2 + random() * 0.09, deep = 0.17 + random() * 0.05;
          k.box(run - 0.004, tall, deep, at + run / 2, 0.113 + r * 0.34 + tall / 2, side * (depth / 2 - deep / 2 - 0.02), SPINES[Math.floor(random() * SPINES.length)]);
          at += run;
        }
      }
    }, x, y, z, yaw);
    this.block(x, y, z, yaw, bays * 0.9, h, depth);
  }
  /** Counter with a worktop. Whoever serves stands on its -z side. */
  counter(x: number, z: number, yaw: number, w = 3, front = 0x39424c, top = 0xe4e1da, y = 0, h = 1.05, d = 0.7): void {
    this.make(`counter${w}_${front}_${top}_${h}_${d}`, (k) => { k.box(w, h - 0.14, d - 0.08, 0, (h - 0.14) / 2 + 0.1, 0, front).box(w - 0.06, 0.1, d - 0.18, 0, 0.05, 0, DARK).box(w + 0.05, 0.045, d, 0, h - 0.022, 0, top); }, x, y, z, yaw);
    this.block(x, y, z, yaw, w, h, d);
  }
  laptop(x: number, y: number, z: number, yaw: number, body = 0xb9bcc0): void {
    this.make(`laptop${body}`, (k) => { k.box(0.32, 0.014, 0.22, 0, 0.007, 0, body).box(0.32, 0.21, 0.01, 0, 0.11, 0.135, body, 0.28).box(0.3, 0.185, 0.004, 0, 0.112, 0.127, 0x5f86a8, 0.28).box(0.27, 0.003, 0.1, 0, 0.0155, 0.03, DARK); }, x, y, z, yaw);
  }
  /** Screen, keyboard and mouse. The user sits on the -z side and looks along +z. */
  computer(x: number, y: number, z: number, yaw: number): void {
    this.make('computer', (k) => k.box(0.56, 0.34, 0.03, 0, 0.32, 0.1, DARK).box(0.53, 0.31, 0.004, 0, 0.325, 0.083, 0x4f7ea6).box(0.05, 0.16, 0.04, 0, 0.09, 0.12, DARK).box(0.24, 0.015, 0.17, 0, 0.008, 0.11, DARK).box(0.42, 0.018, 0.13, 0, 0.009, -0.16, 0x33363b).box(0.06, 0.025, 0.1, 0.3, 0.012, -0.16, 0x33363b), x, y, z, yaw);
  }
  books(x: number, y: number, z: number, yaw = 0, count = 3): void {
    this.make(`stack${count}`, (k) => { for (let i = 0; i < count; i++) k.box(0.19 + (i * 7 % 3) * 0.015, 0.032, 0.25, (i * 5 % 3 - 1) * 0.01, 0.016 + i * 0.033, 0, SPINES[(i * 5 + count) % SPINES.length]); }, x, y, z, yaw);
  }
  cup(x: number, y: number, z: number, color = 0xe9e4da): void { this.make(`cup${color}`, (k) => k.post(0.042, 0.03, 0.11, 0, 0, 0, color, 12).post(0.044, 0.044, 0.012, 0, 0.11, 0, 0x3a2d26, 12), x, y, z); }
  tray(x: number, y: number, z: number, yaw = 0, food = 0xb86a34): void { this.make(`tray${food}`, (k) => k.box(0.4, 0.016, 0.3, 0, 0.008, 0, 0x54412f).post(0.11, 0.08, 0.025, -0.05, 0.016, 0, 0xf2efe8, 18).post(0.07, 0.085, 0.03, -0.05, 0.034, 0, food, 10).post(0.035, 0.028, 0.11, 0.14, 0.016, -0.06, 0xd9473a, 10), x, y, z, yaw); }
  /** Leafy plant in a pot. */
  plant(x: number, z: number, h = 1.5, y = 0, pot = 0x55585c): void {
    const kind = Math.abs(Math.round(x * 3 + z * 5)) % 3;
    this.make(`plant${h}_${pot}_${kind}`, (k) => {
      const random = seededRandom(`plant${kind}`), base = h * 0.26, greens = [0x3f6b3a, 0x4d7d45, 0x35592f, 0x5b8a4a];
      k.post(h * 0.15, h * 0.11, base, 0, 0, 0, pot, 16).post(h * 0.135, h * 0.135, 0.01, 0, base - 0.02, 0, 0x3a2c20, 12);
      for (let i = 0; i < 26; i++) {
        const a = random() * Math.PI * 2, up = base + (0.15 + random() * 0.55) * (h - base), out = h * (0.12 + random() * 0.2), l = h * (0.16 + random() * 0.12);
        if (i < 9) k.tube([[0, base, 0], [Math.sin(a) * out * 0.4, up * 0.8, Math.cos(a) * out * 0.4], [Math.sin(a) * out, up, Math.cos(a) * out]], 0.006, 0x4b5a32, 4, 4);
        const leaf = new THREE.SphereGeometry(0.5, 6, 4).scale(l * 0.42, 0.012, l).translate(0, 0, l * 0.45).rotateX(-0.5 + random() * 1.1).rotateY(a).translate(Math.sin(a) * out * 0.7, up, Math.cos(a) * out * 0.7);
        k.add(leaf, greens[i % 4]);
      }
    }, x, y, z);
    this.block(x, y, z, 0, h * 0.28, h * 0.4, h * 0.28);
  }
  /** Bins for landfill, recycling and compost, facing `yaw`. */
  bins(x: number, z: number, yaw: number, y = 0): void {
    this.make('bins', (k) => { [0x3c4147, 0x2f62a0, 0x3f7a48].forEach((c, i) => k.box(0.48, 1.05, 0.5, (i - 1) * 0.5, 0.525, 0, c).box(0.3, 0.16, 0.02, (i - 1) * 0.5, 0.82, 0.246, 0x101214)); k.box(1.52, 0.04, 0.54, 0, 1.07, 0, 0xd8d5cc); }, x, y, z, yaw);
    this.block(x, y, z, yaw, 1.5, 1.09, 0.52);
  }
  /** Handrail with glass or upright bars, from a to b at floor level `y` and `y1`. */
  rail(a: readonly [x: number, z: number], b: readonly [x: number, z: number], y = 0, y1 = y, bars: THREE.Material | null = null, metal: THREE.Material = this.steel): void {
    const { room } = this, l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 1.4)), at = (t: number, h: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, y + (y1 - y) * t + h, a[1] + (b[1] - a[1]) * t];
    room.bar(metal, at(0, 1.06), at(1, 1.06), 0.05);
    for (let i = 0; i <= n; i++) room.bar(metal, at(i / n, 0), at(i / n, 1.06), 0.04);
    if (bars && Math.abs(y1 - y) < 0.01) room.wall(bars, a, b, y + 0.08, y + 0.98, 0.014, false);
    else for (let i = 1; i < l / 0.12; i++) room.bar(metal, at(i * 0.12 / l, 0.08), at(i * 0.12 / l, 1.04), 0.014, true, false);
    for (let i = 0; i < n; i++) { const p = at(i / n, 0), q = at((i + 1) / n, 0); room.solidAt((p[0] + q[0]) / 2, Math.min(p[1], q[1]), (p[2] + q[2]) / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), l / n, 1.06 + Math.abs(q[1] - p[1]), 0.08, { tag: 'rail' }); }
  }
  private readonly steel = plain(0xc6cacd, 0.32, { metalness: 0.5 });

  /** Lettering on a wall, facing `yaw`. `h` is the height of the board; the width follows from the text. */
  sign(text: string, x: number, y: number, z: number, yaw: number, h = 0.4, ink = '#ffffff', back: string | null = null, glow = 0, weight = 700): void {
    const px = 160, probe = document.createElement('canvas').getContext('2d')!, font = `${weight} ${px * 0.62}px "Helvetica Neue", Arial, sans-serif`;
    probe.font = font;
    const w = Math.ceil(probe.measureText(text).width + px * 0.5), material = poster(w, px, (c) => {
      if (back) { c.fillStyle = back; c.fillRect(0, 0, w, px); }
      c.font = font; c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, px * 0.53);
    }, glow);
    if (!back) { material.transparent = true; material.alphaTest = 0.4; if (material.emissiveMap) material.alphaMap = null; if (glow) material.map = material.emissiveMap; }
    this.room.board(material, x, y, z, yaw, h * w / px, h);
  }
}
