/** Things found in a library. A chair or pod faces along its `yaw`, as in `furniture.ts`. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../game/people/wardrobe';
import { PartKit } from '../../world/propKit';
import { canvas, metric, plain, shade } from '../finishes';
import { DARK, Furniture, STEEL } from '../furniture';
import type { Room } from '../room';

export const OAK = 0xa98455;
const LIGHT = 0xffe9c0;

/** Concrete as the tower has it: cast against level boards 11 cm high, with a fine line between the courses. */
export const courses = (color: number): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.92, { map: canvas(1024, 1024, (ink, w, h) => {
  const random = seededRandom(`courses${color}`), n = 24, tall = h / n;
  ink.fillStyle = shade(color, 1); ink.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    ink.fillStyle = shade(color, 0.965 + random() * 0.07); ink.fillRect(0, i * tall, w, tall + 1);
    for (let g = 0; g < 12; g++) { ink.fillStyle = shade(color, 0.86 + random() * 0.24); ink.globalAlpha = 0.16; ink.fillRect(random() * w - 200, (i + random()) * tall, 300 + random() * 600, 2); }
    ink.globalAlpha = 0.5; ink.fillStyle = shade(color, 0.8); ink.fillRect(0, i * tall, w, 1.6); ink.globalAlpha = 1;
  }
  // Damp and rust run down over all of it.
  for (let i = 0; i < 60; i++) {
    const x = random() * w, wide = 20 + random() * 90, run = ink.createLinearGradient(x, 0, x + wide, 0);
    const tone = random() < 0.5 ? '60,50,38' : '255,252,244';
    run.addColorStop(0, `rgba(${tone},0)`); run.addColorStop(0.5, `rgba(${tone},0.03)`); run.addColorStop(1, `rgba(${tone},0)`);
    ink.fillStyle = run; ink.fillRect(x, 0, wide, h);
  }
  for (let i = 0; i < 260; i++) { ink.fillStyle = shade(color, 0.8); const size = 1 + random() * 2; ink.fillRect(random() * w, random() * h, size, size); }
}, true) }), 5.28, 2.64);

interface Shape { geometry: THREE.BufferGeometry; at: THREE.Matrix4[] }
const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);

export class Library extends Furniture {
  private readonly made = new Map<string, Shape>();
  /** Furniture upstairs casts no shadow, because the light would carry it down through the floors below. */
  constructor(room: Room, private readonly shadow = true) { super(room); }

  override make(key: string, build: (kit: PartKit) => void, x: number, y: number, z: number, yaw = 0): void {
    let shape = this.made.get(key);
    if (!shape) { const kit = new PartKit(); build(kit); this.made.set(key, shape = { geometry: kit.build(), at: [] }); }
    shape.at.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, yaw), ONE));
  }
  /** Call last. Whatever is rare or simple becomes one mesh; only the many copies of large shapes are drawn on their own. */
  finish(): void {
    const loose: THREE.BufferGeometry[] = [];
    for (const { geometry, at } of this.made.values()) {
      if (geometry.getAttribute('position').count * at.length > 24000) { for (const matrix of at) this.room.put(geometry, this.paint, matrix, this.shadow); continue; }
      for (const matrix of at) loose.push(geometry.clone().applyMatrix4(matrix));
      geometry.dispose();
    }
    const mesh = new THREE.Mesh(mergeGeometries(loose)!, this.paint);
    for (const one of loose) one.dispose();
    mesh.castShadow = this.shadow; mesh.receiveShadow = true;
    this.room.group.add(mesh);
    this.made.clear();
  }

  /** Study desk with a low screen on both sides, for one. Whoever sits here looks along `yaw`. */
  carrel(x: number, z: number, yaw: number, y = 0, w = 1.28): void {
    this.make(`carrel${w}`, (k) => {
      k.box(w, 0.035, 0.68, 0, 0.725, 0, OAK).box(w, 0.09, 0.02, 0, 0.665, 0.32, OAK);
      for (const s of [-1, 1]) k.box(0.03, 0.72, 0.6, s * (w / 2 - 0.03), 0.36, 0, DARK).box(0.025, 0.24, 0.6, s * (w / 2 - 0.012), 0.86, 0.03, 0x5d6d72);
      k.box(0.1, 0.02, 0.06, w * 0.33, 0.752, 0.27, DARK).box(0.03, 0.012, 0.03, w * 0.33, 0.764, 0.27, STEEL);
    }, x, y, z, yaw);
    this.solid(x, y, z, yaw, w, 0.75, 0.68);
  }
  /** Long oak table for reading with a lamp bar down the middle. It runs along its x. */
  reading(x: number, z: number, yaw: number, w: number, y = 0): void {
    this.make(`reading${w}`, (k) => {
      k.box(w, 0.045, 1.15, 0, 0.725, 0, OAK).box(w - 0.3, 0.08, 0.06, 0, 0.66, 0.44, 0x8d6d44).box(w - 0.3, 0.08, 0.06, 0, 0.66, -0.44, 0x8d6d44);
      for (const s of [-1, 1]) k.box(0.07, 0.7, 0.95, s * (w / 2 - 0.28), 0.35, 0, 0x8d6d44);
      for (let i = 0; i < Math.round(w / 1.3); i++) { const at = (i + 0.5) * w / Math.round(w / 1.3) - w / 2; k.post(0.09, 0.1, 0.02, at, 0.75, 0, 0x6d5a35, 14).post(0.012, 0.012, 0.32, at, 0.76, 0, 0x8d7748, 8).post(0.07, 0.15, 0.13, at, 1.04, 0, 0x2f5a48, 16).post(0.13, 0.13, 0.012, at, 1.036, 0, LIGHT, 14); }
    }, x, y, z, yaw);
    this.solid(x, y, z, yaw, w, 0.75, 1.15);
  }
  /** Low armchair on splayed legs, 0.4 m to the seat. */
  lounge(x: number, z: number, yaw: number, color = 0x8a5a34, y = 0): void {
    this.make(`lounge${color}`, (k) => {
      k.box(0.7, 0.14, 0.66, 0, 0.33, 0.02, color, -0.07).box(0.7, 0.62, 0.14, 0, 0.64, -0.33, color, -0.3).box(0.5, 0.16, 0.1, 0, 0.88, -0.37, color, -0.3);
      for (const s of [-1, 1]) { k.box(0.07, 0.05, 0.6, s * 0.39, 0.56, 0, OAK); for (const f of [-1, 1]) k.tube([[s * 0.39, 0.55, f * 0.24], [s * 0.42, 0, f * 0.31]], 0.018, OAK, 1, 5, true); }
    }, x, y, z, yaw);
    this.solid(x, y, z, yaw, 0.8, 0.7, 0.75);
  }
  footstool(x: number, z: number, yaw: number, color = 0x8a5a34, y = 0): void {
    this.make(`footstool${color}`, (k) => { k.box(0.56, 0.13, 0.42, 0, 0.32, 0, color); for (const s of [-1, 1]) for (const f of [-1, 1]) k.box(0.03, 0.27, 0.03, s * 0.23, 0.13, f * 0.16, OAK); }, x, y, z, yaw);
    this.room.ground(x, y, z, 0.56, 0.42, yaw);
  }
  /** Felt booth for one with high sides, a seat and a flap to write on. */
  pod(x: number, z: number, yaw: number, y = 0, color = 0x5c6f73): void {
    this.make(`pod${color}`, (k) => {
      k.box(1.0, 1.32, 0.09, 0, 0.72, -0.5, color).box(0.78, 0.2, 0.62, 0, 0.34, -0.14, 0xb0874a).box(0.78, 0.46, 0.12, 0, 0.68, -0.4, 0xb0874a, -0.1);
      for (const s of [-1, 1]) k.box(0.09, 1.32, 1.05, s * 0.48, 0.72, -0.02, color);
      k.box(0.46, 0.025, 0.36, 0.16, 0.72, 0.3, OAK).box(0.04, 0.03, 0.3, 0.4, 0.7, 0.3, DARK);
    }, x, y, z, yaw);
    this.room.ground(x, y, z, 1.05, 1.1, yaw);
    this.room.solidAt(x - Math.sin(yaw) * 0.32, y, z - Math.cos(yaw) * 0.32, yaw, 1.05, 1.35, 0.5, { tag: 'furniture' });
  }
  backpack(x: number, z: number, yaw: number, color = 0x2d3d57, y = 0): void {
    this.make(`backpack${color}`, (k) => { k.box(0.3, 0.42, 0.17, 0, 0.21, 0, color, -0.12).box(0.24, 0.2, 0.07, 0, 0.14, 0.11, color, -0.12).box(0.1, 0.03, 0.03, 0, 0.44, -0.02, DARK); for (const s of [-1, 1]) k.tube([[s * 0.08, 0.4, -0.1], [s * 0.1, 0.24, -0.2], [s * 0.08, 0.06, -0.09]], 0.014, DARK, 5, 4); }, x, y, z, yaw);
  }
  notes(x: number, y: number, z: number, yaw: number): void {
    this.make('notes', (k) => k.box(0.21, 0.012, 0.29, 0, 0.006, 0, 0xe9e5d8).box(0.21, 0.01, 0.29, -0.2, 0.005, 0.02, 0xf2efe6, 0).box(0.008, 0.008, 0.14, 0.04, 0.017, 0.02, 0x2c4f7c), x, y, z, yaw);
  }
  bottle(x: number, y: number, z: number, color = 0x3f7f8a): void { this.make(`bottle${color}`, (k) => k.post(0.034, 0.036, 0.19, 0, 0, 0, color, 10).post(0.02, 0.026, 0.05, 0, 0.19, 0, DARK, 8), x, y, z); }
  /** Printer and copier with a tray of paper. */
  printer(x: number, z: number, yaw: number, y = 0): void {
    this.make('printer', (k) => k.box(0.66, 0.86, 0.62, 0, 0.43, 0, 0xd5d5d0).box(0.7, 0.2, 0.64, 0, 0.98, 0, 0x4b5056).box(0.62, 0.02, 0.3, 0, 0.78, 0.36, 0xeceae4).box(0.24, 0.16, 0.03, 0.16, 1.17, 0.28, 0x3a6fa5, -0.6).box(0.6, 0.012, 0.01, 0, 0.55, 0.311, DARK).box(0.6, 0.012, 0.01, 0, 0.3, 0.311, DARK), x, y, z, yaw);
    this.solid(x, y, z, yaw, 0.7, 1.1, 0.66);
  }
  /** Standing computer for a quick look at the catalogue. */
  kiosk(x: number, z: number, yaw: number, y = 0): void {
    this.make('kiosk', (k) => k.box(0.7, 0.04, 0.5, 0, 1.04, 0, OAK).box(0.09, 1.0, 0.09, 0, 0.52, -0.05, DARK).box(0.5, 0.03, 0.44, 0, 0.015, 0, DARK).box(0.52, 0.33, 0.03, 0, 1.36, -0.12, DARK).box(0.49, 0.3, 0.004, 0, 1.36, -0.103, 0x4f7ea6).box(0.05, 0.16, 0.04, 0, 1.12, -0.13, DARK).box(0.38, 0.018, 0.12, 0, 1.07, 0.1, 0x33363b), x, y, z, yaw);
    this.solid(x, y, z, yaw, 0.7, 1.1, 0.5);
  }
  /** Trolley with books waiting to go back on the shelves. */
  cart(x: number, z: number, yaw: number, y = 0): void {
    this.make('cart', (k) => {
      for (const s of [-1, 1]) k.box(0.03, 0.95, 0.42, s * 0.42, 0.6, 0, 0x7c8a86);
      for (const [h, tilt] of [[0.2, 0], [0.55, 0], [0.9, 0]]) { k.box(0.82, 0.025, 0.42, 0, h, 0, 0x7c8a86, tilt); [0x6f2c2a, 0x26405c, 0xa89a7d, 0x3c5640, 0x8a4b38, 0x46394f].forEach((c, i) => k.box(0.1, 0.24 - (i % 3) * 0.02, 0.2, -0.33 + i * 0.125, h + 0.13 - (i % 3) * 0.01, 0.06, c)); }
      for (const s of [-1, 1]) for (const f of [-1, 1]) k.post(0.05, 0.05, 0.03, s * 0.36, 0.05, f * 0.16, DARK, 10);
    }, x, y, z, yaw);
    this.solid(x, y, z, yaw, 0.9, 1.1, 0.45);
  }
  /** Lift doors in their frame, on a wall that faces `yaw`. */
  liftDoors(x: number, z: number, yaw: number, y = 0): void {
    this.make('lift', (k) => {
      k.box(1.5, 2.45, 0.1, 0, 1.225, 0.02, 0x2c2f33).box(1.2, 2.2, 0.06, 0, 1.1, 0.06, 0xa9afb3).box(0.012, 2.2, 0.065, 0, 1.1, 0.062, DARK).box(1.2, 0.04, 0.12, 0, 0.02, 0.08, 0x777c80);
      k.box(0.13, 0.34, 0.03, 0.95, 1.12, 0.02, STEEL).post(0.03, 0.03, 0.01, 0.95, 1.1, 0.04, LIGHT, 12).box(0.3, 0.1, 0.02, 0, 2.32, 0.08, 0xe8a64a);
    }, x, y, z, yaw);
  }
  /** Plain door with a steel frame and a narrow pane. */
  door(x: number, z: number, yaw: number, y = 0, color = 0x3a4147): void {
    this.make(`door${color}`, (k) => k.box(1.12, 2.24, 0.08, 0, 1.12, 0, 0x24272a).box(0.96, 2.1, 0.06, 0, 1.06, 0.03, color).box(0.12, 0.9, 0.01, 0.24, 1.45, 0.062, 0x8fa9b5).box(0.14, 0.03, 0.05, 0.36, 1.02, 0.08, STEEL).box(0.8, 0.22, 0.005, 0, 0.16, 0.062, STEEL), x, y, z, yaw);
  }
  /** Drinking fountain with a tap for bottles. */
  water(x: number, z: number, yaw: number, y = 0): void {
    this.make('water', (k) => k.box(0.46, 1.5, 0.12, 0, 0.95, 0.06, STEEL).box(0.44, 0.24, 0.34, 0, 0.86, 0.2, 0x8f969b).box(0.26, 0.4, 0.02, 0, 1.38, 0.125, 0x2a2d31).box(0.1, 0.04, 0.004, 0, 1.5, 0.137, 0x6fc6d8), x, y, z, yaw);
    this.solid(x, y, z, yaw, 0.46, 1.5, 0.5);
  }
  whiteboard(x: number, z: number, yaw: number, y = 0): void {
    this.make('whiteboard', (k) => { k.box(1.7, 1.15, 0.03, 0, 1.35, 0, 0xf0f1ee).box(1.76, 0.04, 0.05, 0, 0.77, 0.02, STEEL).box(1.76, 0.04, 0.05, 0, 1.94, 0, STEEL); for (const s of [-1, 1]) k.box(0.04, 1.9, 0.04, s * 0.87, 0.97, 0, STEEL).box(0.05, 0.04, 0.6, s * 0.87, 0.04, 0, STEEL); [[-0.4, 1.6, 0.5], [-0.3, 1.45, 0.7], [0.35, 1.5, 0.35], [-0.35, 1.2, 0.55], [0.4, 1.15, 0.4]].forEach(([a, b, l], i) => k.box(l, 0.014, 0.004, a, b, 0.017, i % 2 ? 0x2f5fa0 : 0xa23b32)); }, x, y, z, yaw);
    this.solid(x, y, z, yaw, 1.76, 1.95, 0.3);
  }
  /** Soft ring to sit on, open where `gap` faces, round a planted middle. */
  ring(x: number, z: number, radius: number, color: number, y = 0): void {
    this.make(`ring${radius}_${color}`, (k) => {
      const arc = (inner: number, outer: number, y0: number, h: number, c: number): void => {
        const shape = new THREE.Shape(); shape.absarc(0, 0, outer, 0.45, Math.PI * 2 - 0.45, false); shape.absarc(0, 0, inner, Math.PI * 2 - 0.45, 0.45, true);
        k.add(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 40 }).rotateX(-Math.PI / 2).translate(0, y0, 0), c);
      };
      arc(radius - 0.62, radius, 0.08, 0.34, color); arc(radius - 0.12, radius + 0.06, 0.1, 0.68, 0x8d6d44); arc(radius - 0.56, radius - 0.06, 0, 0.09, DARK);
    }, x, y, z);
    for (let i = 0; i < 14; i++) { const a = 0.6 + i / 13 * (Math.PI * 2 - 1.2), r = radius - 0.28; this.room.solidAt(x + Math.cos(a) * r, y, z - Math.sin(a) * r, a, 0.62, 0.44, 0.85, { tag: 'furniture', walkableTop: true }); }
  }
  private solid(x: number, y: number, z: number, yaw: number, w: number, h: number, d: number): void {
    this.room.ground(x, y, z, w, d, yaw);
    this.room.solidAt(x, y, z, yaw, w, h, d, { tag: 'furniture' });
  }
}
