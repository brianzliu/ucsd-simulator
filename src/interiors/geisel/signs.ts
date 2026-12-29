/** All lettering of the library, painted on one sheet and drawn at once. */
import * as THREE from 'three';
import { canvas, plain } from '../finishes';
import type { Room } from '../room';

const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif', SIZE = 2048;
type Paint = (ink: CanvasRenderingContext2D, w: number, h: number) => void;
export interface Style { ink?: string; back?: string | null; weight?: number; align?: 'left' | 'center' }

interface Sheet { paint: Paint; w: number; h: number; /** Places it hangs: x, y, z, yaw, width, height. */ at: [number, number, number, number, number, number][] }

export class Signs {
  private readonly sheets = new Map<string, Sheet>();
  constructor(private readonly room: Room) {}

  /** A picture `w` by `h` metres whose middle is at (x, y, z), facing `yaw`. `scale` is in pixels per metre. The same `key` is painted once. */
  picture(key: string, x: number, y: number, z: number, yaw: number, w: number, h: number, scale: number, paint: Paint): void {
    let sheet = this.sheets.get(key);
    if (!sheet) this.sheets.set(key, sheet = { paint, w: Math.round(w * scale), h: Math.round(h * scale), at: [] });
    sheet.at.push([x, y, z, yaw, w, h]);
  }
  /** Lines of text on a board `h` metres high for each line. Without `back` the letters stand on the wall itself. */
  text(text: string, x: number, y: number, z: number, yaw: number, h: number, { ink = '#f4f1ea', back = null, weight = 600, align = 'center' }: Style = {}, wide?: number): void {
    const lines = text.split('|'), px = Math.min(96, Math.max(wide ? 28 : 40, Math.round(h * 220))), probe = document.createElement('canvas').getContext('2d')!;
    const font = `${weight} ${px * 0.66}px ${FONT}`;
    probe.font = font;
    const full = wide ? wide * px / h : Math.max(...lines.map((line) => probe.measureText(line).width)) + px * 0.7;
    this.picture(`${text}${ink}${back}${h}${wide}`, x, y, z, yaw, full * h / px, h * lines.length, px / h, (c, w, tall) => {
      if (back) { c.fillStyle = back; c.fillRect(0, 0, w, tall); }
      c.font = font; c.fillStyle = ink; c.textAlign = align; c.textBaseline = 'middle';
      lines.forEach((line, i) => c.fillText(line, align === 'left' ? px * 0.35 : w / 2, (i + 0.53) * px));
    });
  }
  /** Call last. */
  finish(): void {
    const at: number[] = [], out: number[] = [], uv: number[] = [];
    const map = canvas(SIZE, SIZE, (ink) => {
      let left = 2, top = 2, row = 0;
      // Tallest first, which wastes the least.
      for (const { paint, w, h, at: places } of [...this.sheets.values()].sort((a, b) => b.h - a.h)) {
        if (left + w + 2 > SIZE) { left = 2; top += row + 4; row = 0; }
        if (top + h > SIZE) throw new Error('The signs do not fit on their sheet.');
        ink.save(); ink.translate(left, top); ink.beginPath(); ink.rect(0, 0, w, h); ink.clip(); paint(ink, w, h); ink.restore();
        for (const [x, y, z, yaw, wide, high] of places) {
          const c = Math.cos(yaw), s = Math.sin(yaw);
          for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
            const across = (i - 0.5) * wide;
            at.push(x + across * c, y + (j - 0.5) * high, z - across * s); out.push(s, 0, c); uv.push((left + i * w) / SIZE, 1 - (top + (1 - j) * h) / SIZE);
          }
        }
        left += w + 4; row = Math.max(row, h);
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(out, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.room.group.add(new THREE.Mesh(geometry, plain(0xffffff, 0.7, { map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.18, transparent: true, alphaTest: 0.3, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })));
  }
}

/** The library cut open from west to east, with the heights and widths of the real floors. */
export function section(ink: CanvasRenderingContext2D, w: number, h: number): void {
  ink.fillStyle = '#20384a'; ink.fillRect(0, 0, w, h);
  const s = w / 98, X = (x: number): number => w * 0.5 + x * s, Y = (y: number): number => h * 0.8 - y * s;
  ink.strokeStyle = 'rgba(255,255,255,0.06)'; ink.lineWidth = 1;
  for (let i = 0; i < w; i += s * 2.744) { ink.beginPath(); ink.moveTo(i, 0); ink.lineTo(i, h); ink.stroke(); }
  for (let i = 0; i < h; i += s * 2.744) { ink.beginPath(); ink.moveTo(0, i); ink.lineTo(w, i); ink.stroke(); }
  ink.fillStyle = '#14242f'; ink.fillRect(0, Y(0), w, h);
  ink.strokeStyle = '#e8e2d2'; ink.fillStyle = '#e8e2d2'; ink.lineWidth = 2;
  for (const [y, half] of [[9, 18.44], [13.1, 25.33], [17.24, 32.4], [21.25, 32.4], [25.2, 25.33], [29.4, 18.44]]) ink.fillRect(X(-half), Y(y + 5.4), half * 2 * s, 0.5 * s);
  ink.fillRect(X(-34), Y(5.4), 77 * s, 0.8 * s); ink.fillRect(X(-44), Y(0), 96 * s, 0.35 * s); ink.fillRect(X(-44), Y(-4.6), 96 * s, 0.35 * s);
  for (const side of [-1, 1]) {
    ink.beginPath();
    [[15.6, 5.4], [18.5, 5.4], [18.6, 11.8], [33.2, 21.9], [33.2, 23.1], [31.6, 22.5], [16, 12.2]].forEach(([x, y], i) => { if (i) ink.lineTo(X(x * side), Y(y)); else ink.moveTo(X(x * side), Y(y)); });
    ink.closePath(); ink.fill();
    ink.strokeRect(X(side < 0 ? -8.14 : 7.6), Y(37.4), 0.5 * s, 37.4 * s);
  }
  ink.strokeRect(X(-8.14), Y(37.4), 16.28 * s, 2.6 * s);
  ink.fillStyle = '#e3b95c'; ink.font = `600 ${s * 1.7}px ${FONT}`; ink.textBaseline = 'middle'; ink.textAlign = 'center';
  for (const [n, y] of [['8', 32.2], ['7', 28.2], ['6', 24.2], ['5', 20], ['4', 16.1], ['Forum', 8.4], ['2', 2.3], ['1', -2.5]] as const) ink.fillText(n, X(0), Y(y));
  ink.textAlign = 'left'; ink.fillStyle = '#e8e2d2'; ink.font = `600 ${s * 3}px ${FONT}`; ink.fillText('Shaping a library', s * 3, s * 4.4);
  ink.font = `400 ${s * 1.45}px ${FONT}`;
  ['Section, west to east', 'Tower 1970, wings below ground 1993', 'Sixteen piers carry five floors'].forEach((line, i) => ink.fillText(line, s * 3, s * (7.6 + i * 2.1)));
}
