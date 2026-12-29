/** Shelving for thousands of books: a few boxes and a painted sheet for each range, instead of a box for every volume. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../game/people/wardrobe';
import { canvas, plain } from '../finishes';
import type { Furniture } from '../furniture';
import type { Room } from '../room';
import type { Signs } from './signs';

const ROW = 0.345, BAY = 0.9, ROWS = 6, WIDE = 5.4;
const CLOTH = ['#6f2c2a', '#26405c', '#3c5640', '#7f6338', '#46394f', '#a89a7d', '#2a2c31', '#8a4b38', '#566b79', '#c4b99f', '#5c2c40', '#345a4d', '#8f8a80', '#b5a06a', '#1f2b3a'];

/** 5.4 m of shelves, six high, seen from the front. */
function spines(): THREE.CanvasTexture {
  return canvas(2048, 1024, (ink, w, h) => {
    const random = seededRandom('geisel stacks'), m = w / WIDE, tall = h / ROWS;
    ink.fillStyle = '#17130f'; ink.fillRect(0, 0, w, h);
    for (let r = 0; r < ROWS; r++) for (let b = 0; b < WIDE / BAY; b++) {
      const foot = (r + 1) * tall - 0.03 * m, end = (b + 1) * BAY * m - 5;
      let x = b * BAY * m + 5;
      const stop = random() < 0.25 ? x + (end - x) * (0.45 + random() * 0.4) : end;
      while (x < stop - 4) {
        // Sets of volumes share a binding.
        const cloth = CLOTH[Math.floor(random() * CLOTH.length)], set = random() < 0.35 ? 4 + Math.floor(random() * 8) : 1, thick = (0.016 + random() * 0.032) * m, high = (0.2 + random() * 0.09) * m, label = random() < 0.7;
        for (let i = 0; i < set && x + thick < stop; i++) {
          const up = high * (set > 1 ? 1 : 0.94 + random() * 0.06);
          ink.fillStyle = cloth; ink.fillRect(x, foot - up, thick - 1, up);
          ink.fillStyle = 'rgba(255,255,255,0.13)'; ink.fillRect(x + 1, foot - up, Math.max(1, thick * 0.22), up);
          ink.fillStyle = 'rgba(0,0,0,0.28)'; ink.fillRect(x + thick * 0.72, foot - up, thick * 0.28, up);
          ink.fillStyle = random() < 0.5 ? '#c9b27a' : '#d9d4c6';
          if (label) { ink.fillRect(x + thick * 0.2, foot - up * 0.86, thick * 0.55, up * 0.025); ink.fillRect(x + thick * 0.36, foot - up * 0.78, thick * 0.2, up * 0.34); }
          ink.fillStyle = '#e7e4da'; ink.fillRect(x + thick * 0.12, foot - 0.045 * m, thick * 0.7, 0.024 * m);
          x += thick;
        }
        if (random() < 0.05) x += 0.05 * m;
      }
      // The shelf above keeps the light out.
      const dark = ink.createLinearGradient(0, r * tall, 0, r * tall + tall * 0.5);
      dark.addColorStop(0, 'rgba(8,6,4,0.75)'); dark.addColorStop(1, 'rgba(8,6,4,0)');
      ink.fillStyle = dark; ink.fillRect(b * BAY * m, r * tall, BAY * m, tall * 0.5);
    }
  }, true);
}

export class Stacks {
  private readonly books = plain(0xffffff, 0.85, { map: spines() });
  private readonly faces: THREE.BufferGeometry[] = [];
  constructor(private readonly room: Room, private readonly furniture: Furniture, private readonly signs: Signs) {}

  /** A range open on both sides, or with `one` against a wall. It runs along its x. `label` is lettered on a card at both ends. */
  range(x: number, z: number, yaw: number, bays: number, y: number, label?: string, rows = ROWS, one = false, frame = 0xa9a294): void {
    const w = bays * BAY, h = rows * ROW + 0.12, deep = one ? 0.32 : 0.56, turn = Math.abs(Math.round(x * 5 + z * 3)) % 5;
    this.furniture.make(`range${bays}_${rows}_${one}_${frame}`, (k) => {
      for (let b = 0; b <= bays; b++) { const end = b % bays === 0; k.box(end ? 0.045 : 0.025, h, end ? deep + 0.02 : deep, -w / 2 + b * BAY, h / 2, 0, frame); }
      for (let r = 0; r <= rows; r++) k.box(w, 0.022, deep, 0, 0.1 + r * ROW, 0, frame);
      k.box(w, 0.1, deep - 0.06, 0, 0.05, 0, 0x2b2d30);
      if (one) k.box(w, h, 0.02, 0, h / 2, -deep / 2 + 0.01, frame);
    }, x, y, z, yaw);
    for (const side of one ? [1] : [1, -1]) {
      const plane = new THREE.PlaneGeometry(w, rows * ROW).translate(0, 0.1 + rows * ROW / 2, deep / 2 - 0.05), uv = plane.getAttribute('uv');
      // Neighbours start at another bay and another shelf of the picture, so they differ.
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / WIDE + (turn + (side > 0 ? 0 : 3)) * BAY / WIDE, (uv.getY(i) * rows + turn) / ROWS);
      this.faces.push(plane.rotateY(yaw + (side > 0 ? 0 : Math.PI)).translate(x, y, z));
    }
    this.room.ground(x, y, z, w, deep, yaw);
    this.room.solidAt(x, y, z, yaw, w, h, deep, { tag: 'furniture' });
    if (!label) return;
    for (const end of [-1, 1]) this.signs.text(label, x + Math.cos(yaw) * end * (w / 2 + 0.032), y + Math.min(h - 0.2, 1.62), z - Math.sin(yaw) * end * (w / 2 + 0.032), yaw + end * Math.PI / 2, 0.105, { ink: '#1f2a33', back: '#f1ede2', weight: 700 }, 0.36);
  }
  /** Call last. */
  finish(): void { const mesh = new THREE.Mesh(mergeGeometries(this.faces)!, this.books); mesh.receiveShadow = true; this.room.group.add(mesh); }
}
