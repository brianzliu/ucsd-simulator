/** Many small pictures on one canvas, hung as one mesh: signs, posters, screens and framed prints cost a single draw together. */
import * as THREE from 'three';
import { canvas, plain } from '../finishes';

export type Draw = (ink: CanvasRenderingContext2D, w: number, h: number) => void;
export interface Print { u0: number; v0: number; u1: number; v1: number; /** Width over height. */ shape: number }
export const FONT = '"Helvetica Neue", Arial, sans-serif';

export class Atlas {
  private readonly at: number[] = []; private readonly uv: number[] = []; private readonly out: number[] = [];
  private x = 2; private y = 2; private row = 0;
  private readonly texture: THREE.CanvasTexture; private readonly ink: CanvasRenderingContext2D;
  private readonly m = new THREE.Matrix4(); private readonly p = new THREE.Vector3(); private readonly q = new THREE.Quaternion(); private readonly k = new THREE.Vector3(); private readonly n = new THREE.Vector3(); private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(private readonly size = 2048, private readonly high = size) {
    this.texture = canvas(size, high, () => {});
    this.ink = (this.texture.image as HTMLCanvasElement).getContext('2d')!;
  }
  /** Paints a picture into the next free place, w by h pixels. */
  print(w: number, h: number, draw: Draw): Print {
    const { ink, size, high } = this;
    if (this.x + w + 2 > size) { this.x = 2; this.y += this.row + 4; this.row = 0; }
    if (this.y + h + 2 > high) throw new Error('The atlas is full.');
    ink.save(); ink.translate(this.x, this.y); ink.beginPath(); ink.rect(0, 0, w, h); ink.clip(); draw(ink, w, h); ink.restore();
    const print = { u0: this.x / size, u1: (this.x + w) / size, v0: 1 - (this.y + h) / high, v1: 1 - this.y / high, shape: w / h };
    this.x += w + 4; this.row = Math.max(this.row, h);
    return print;
  }
  /** One line of plain lettering on a coloured board. */
  words(text: string, ink = '#f3f1ea', back = '#26292e', px = 64, weight = 600): Print {
    const font = `${weight} ${px * 0.6}px ${FONT}`;
    this.ink.font = font;
    return this.print(Math.ceil(this.ink.measureText(text).width + px * 0.6), px, (c, w, h) => { c.fillStyle = back; c.fillRect(0, 0, w, h); c.font = font; c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h * 0.54); });
  }
  /** Hangs a picture h metres high, its middle at (x, y, z), facing along `yaw`. The width follows unless given. */
  hang(print: Print, x: number, y: number, z: number, yaw: number, h: number, w = h * print.shape, pitch = 0): void {
    this.lay(print, this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(pitch, yaw, 0)), this.k.set(w, h, 1)));
  }
  /** Hangs a picture on a square of one metre moved by `m`. */
  lay({ u0, u1, v0, v1 }: Print, m: THREE.Matrix4): void {
    const { p, n } = this;
    n.set(0, 0, 1).transformDirection(m);
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      p.set(a - 0.5, b - 0.5, 0).applyMatrix4(m);
      this.at.push(p.x, p.y, p.z); this.out.push(n.x, n.y, n.z); this.uv.push(a ? u1 : u0, b ? v1 : v0);
    }
  }
  /** Call once all is hung. `glow` above 0 makes screens of them. */
  finish(to: THREE.Object3D, glow = 0): void {
    const shape = new THREE.BufferGeometry(), { texture: map } = this;
    shape.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3)); shape.setAttribute('normal', new THREE.Float32BufferAttribute(this.out, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    map.needsUpdate = true;
    const mesh = new THREE.Mesh(shape, glow ? plain(0x000000, 0.4, { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow }) : plain(0xffffff, 0.75, { map }));
    mesh.receiveShadow = !glow;
    to.add(mesh);
  }
}
