/** Materials of the building and the parts that repeat: outer walls with their windows, inner glass walls, doors and lights. */
import * as THREE from 'three';
import { board, Frame, type Hole } from '../center_hall/frame';
import { canvas, carpet, ceilingTiles, glass, lamp, metal, metric, plain, shade, veneer } from '../finishes';
import { Furniture } from '../furniture';
import type { Room } from '../room';
import { seededRandom } from '../../game/people/wardrobe';
import { piece, POSTERS, research } from './screens';
import { THICK, X, Y, Z, type Glass } from './site';

/** Underside of the ceilings on the first floor and on the second. */
export const CEILING = 3.05, TOP = 6.8;
export const NAVY = 0x23405e, TEAL = 0x5c9c9b, GOLD = 0xb98f3a, OAK = 0xb39670, CHALK = 0xe6e3da, COAL = 0x2b2f34;

/** Ground and sealed concrete, poured in one piece: no joints. */
const polished = (color: number): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.42, { map: canvas(1024, 1024, (ink, w, h) => {
  const random = seededRandom('polished');
  ink.fillStyle = shade(color, 1); ink.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const x = random() * w, y = random() * h, r = 30 + random() * 120, tone = random() < 0.5 ? '255,250,238' : '70,64,58';
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      if (x + ox + r < 0 || x + ox - r > w || y + oy + r < 0 || y + oy - r > h) continue;
      const spot = ink.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      spot.addColorStop(0, `rgba(${tone},.035)`); spot.addColorStop(1, `rgba(${tone},0)`); ink.fillStyle = spot; ink.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  for (let i = 0; i < 5000; i++) { ink.fillStyle = shade(color, 0.82 + random() * 0.32); ink.globalAlpha = 0.5; ink.fillRect(random() * w, random() * h, 1 + random() * 3, 1 + random() * 3); }
}, true) }), 3.1);

/** Rows of frosted dots that thin out upwards, on clear glass. */
const dotted = (): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.2, { transparent: true, depthWrite: false, side: THREE.DoubleSide, map: canvas(512, 512, (ink, w, h) => {
  ink.clearRect(0, 0, w, h); ink.fillStyle = 'rgba(255,255,255,.16)'; ink.fillRect(0, 0, w, h); ink.fillStyle = 'rgba(246,250,250,.82)';
  for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) { ink.beginPath(); ink.arc((c + 0.5) * 32, (r + 0.5) * 32, 4 + 9 * Math.abs(Math.sin((r + 0.5) / 16 * Math.PI)), 0, 7); ink.fill(); }
}, true) }), 0.8);

/** Without `outlook` a blind is let down in the window. */
export interface Opening extends Glass { outlook: THREE.Material | null; panes: number; rows?: readonly number[] }

export class Kit {
  readonly f: Furniture;
  readonly white = plain(0xeae7df, 0.92); readonly floor = polished(0xada79c); readonly tiles = ceilingTiles(0xe6e5e0); readonly carpet = carpet(0x3c4854, 0x5b8f92); readonly rug = carpet(0x77756f, 0x4f7f82); readonly wood = veneer(OAK, 1.2);
  readonly teal = plain(TEAL, 0.9); readonly ceiling = plain(0xf0eee8, 0.95, { emissive: 0xf0eee8, emissiveIntensity: 0.2 }); readonly soffit = plain(0x8fc4c1, 0.95, { emissive: 0x6fb0ae, emissiveIntensity: 0.18 }); readonly navy = plain(NAVY, 0.9); readonly gold = plain(GOLD, 0.8); readonly coal = plain(COAL, 0.8); readonly steel = metal(0x868d91, 0.45);
  readonly lamp = lamp(0xfff4e2, 2.2); readonly clear = glass(0xbfdcd8, 0.12); readonly dots = dotted(); readonly slab = plain(0xb9b6ae, 0.95);
  constructor(readonly room: Room) { this.f = new Furniture(room); }

  /** A length of outer wall on the campus line `line`, between two campus coordinates, with windows that look out. */
  outer(side: 'n' | 's' | 'e' | 'w', line: number, from: number, to: number, y0: number, y1: number, openings: readonly Opening[] = []): void {
    const { room } = this, across = side === 'n' || side === 's', turn = { n: 0, w: Math.PI / 2, s: Math.PI, e: -Math.PI / 2 }[side], flip = side === 'w' || side === 's';
    const frame = new Frame(room, across ? 0 : X(line), across ? Z(line) : 0, turn), u = (at: number): number => (across ? X(at) : Z(at)) * (flip ? -1 : 1);
    const span = (a: number, b: number): [number, number] => [Math.min(u(a), u(b)), Math.max(u(a), u(b))];
    const holes: Hole[] = openings.map((o) => { const [a, b] = span(o.a, o.b); return { a, b, y0: Y(o.y0), y1: Y(o.y1) }; }), [left, right] = span(from, to);
    frame.wall(this.white, left, right, y0, y1, 0, THICK, holes, false);
    const [x, z] = frame.at((left + right) / 2, 0.12); room.solidAt(x, y0, z, turn, right - left, y1 - y0, 0.34);
    holes.forEach(({ a, b, y0: sill, y1: head }, i) => {
      const { outlook, panes, rows = [] } = openings[i];
      if (outlook) frame.board(outlook, (a + b) / 2, (sill + head) / 2, 0.02, 0, b - a, head - sill);
      else { frame.box(this.white, a, b, sill, head, 0.01, 0.02); for (let y = sill + 0.02; y < head - 0.03; y += 0.075) frame.box(this.ceiling, a + 0.03, b - 0.03, y, y + 0.055, 0.15, 0.165); }
      for (let k = 0; k <= panes; k++) { const at = a + 0.03 + (b - a - 0.06) * k / panes; frame.box(this.coal, at - 0.03, at + 0.03, sill, head, 0.03, 0.11); }
      for (const y of [sill, head - 0.06, ...rows.map((row) => Y(row) - 0.03)]) frame.box(this.coal, a, b, y, y + 0.06, 0.03, 0.12);
      if (sill > 0.4 && sill - y0 < 1.4) frame.box(this.wood, a - 0.04, b + 0.04, sill - 0.04, sill, 0.05, THICK + 0.08);
    });
  }

  /** Glass wall inside the building from a to b, along x or z, with a band of dots at eye height and gaps to walk through. */
  screen(a: readonly [x: number, z: number], b: readonly [x: number, z: number], y: number, high: number, gaps: readonly (readonly [from: number, to: number])[] = []): void {
    const { room } = this, l = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), frame = new Frame(room, ...a, yaw);
    let at = 0;
    for (const [from, to] of [...gaps, [l, l] as const]) {
      if (from > at) {
        frame.box(this.clear, at, from, y, y + high, -0.01, 0.01); frame.box(this.dots, at, from, y + 0.9, y + 1.7, 0.012, 0.014);
        const n = Math.max(1, Math.round((from - at) / 1.5)); for (let i = 0; i <= n; i++) { const u = at + (from - at) * i / n; frame.box(this.coal, u - 0.025, u + 0.025, y, y + high, -0.04, 0.04); }
        for (const h of [0, high - 0.07]) frame.box(this.coal, at, from, y + h, y + h + 0.07, -0.04, 0.04);
        const [x, z] = frame.at((at + from) / 2, 0); room.solidAt(x, y, z, yaw, from - at, high, 0.1);
      }
      if (to > from) frame.box(this.coal, from, to, y + 2.35, y + 2.42, -0.04, 0.04);
      if (to > from) frame.box(this.clear, from, to, y + 2.42, y + high, -0.01, 0.01);
      at = to;
    }
  }

  /** Shut oak door with a strip of glass, on a wall that faces `yaw`. */
  shut(x: number, y: number, z: number, yaw: number): void {
    this.f.make('shut', (k) => k.box(1.06, 2.2, 0.06, 0, 1.1, 0, 0x5d6468).box(0.94, 2.12, 0.05, 0, 1.06, 0.02, 0xa98a62).box(0.12, 1.2, 0.01, 0.3, 1.3, 0.05, 0x23282c).box(0.02, 0.3, 0.05, 0.4, 1.0, 0.07, 0xb4b9bb), x, y, z, yaw);
  }
  /** Plant in a pale pot, in one of two sizes so that few shapes are needed. */
  plant(x: number, z: number, h: number, y = 0): void { this.f.plant(x, z, h > 1.6 ? 2 : 1.35, y, 0xd8d5cc); }
  /** Square ring of light under a ceiling. */
  ring(x: number, y: number, z: number, across = 0.9): void {
    const h = across / 2, t = 0.07;
    for (const s of [-1, 1]) { this.room.box(this.lamp, x - h, x + h, y - 0.05, y - 0.005, z + s * h - t / 2, z + s * h + t / 2); this.room.box(this.lamp, x + s * h - t / 2, x + s * h + t / 2, y - 0.05, y - 0.005, z - h, z + h); }
  }
  /** Row of downlights between two points. */
  spots(a: readonly [x: number, z: number], b: readonly [x: number, z: number], y: number, count: number): void {
    for (let i = 0; i < count; i++) { const t = count > 1 ? i / (count - 1) : 0; this.room.round(this.lamp, a[0] + (b[0] - a[0]) * t, y - 0.02, a[1] + (b[1] - a[1]) * t, 0.16, 0.02, false, false); }
  }
  /** Pale slats on a wall along z at `x`, standing out towards `out`. */
  slats(x: number, out: 1 | -1, z0: number, z1: number, y0: number, y1: number): void {
    const n = Math.round((z1 - z0) / 0.16);
    for (let i = 0; i < n; i++) { const z = z0 + (z1 - z0) * (i + 0.5) / n; this.room.box(this.wood, Math.min(x, x + out * 0.06), Math.max(x, x + out * 0.06), y0, y1, z - 0.045, z + 0.045); }
  }
  /** One of the four conference posters. */
  pinned(i: number, x: number, y: number, z: number, yaw: number, w: number, h: number): void {
    this.work ??= research(); this.parts[i] ??= piece(i, POSTERS);
    const s = Math.sin(yaw), c = Math.cos(yaw); this.room.block(this.coal, x - s * 0.012, y - h / 2 - 0.02, z - c * 0.012, yaw, w + 0.04, h + 0.04, 0.018, false, false);
    this.room.put(this.parts[i], this.work, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(w, h, 1)), false);
  }
  private work: THREE.Material | null = null; private readonly parts: THREE.PlaneGeometry[] = [];
  /** Something flat on a wall. */
  hang(m: THREE.Material, x: number, y: number, z: number, yaw: number, w: number, h: number, frame = true): void {
    if (frame) { const s = Math.sin(yaw), c = Math.cos(yaw); this.room.block(this.coal, x - s * 0.012, y - h / 2 - 0.03, z - c * 0.012, yaw, w + 0.06, h + 0.06, 0.02, false, false); }
    board(this.room, m, x, y, z, yaw, w, h);
  }
}
