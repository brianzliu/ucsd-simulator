/** Shapes that several parts of the building need. The room uses campus coordinates, so walls can be compared with src/world/priceCenter/east.ts. */
import * as THREE from 'three';
import { boards, canvas, concrete, glass, lamp, metal, metric, plain, shade, tiles } from '../finishes';
import { Furniture } from '../furniture';
import type { At, Room } from '../room';
import { seededRandom } from '../../game/people/wardrobe';

export type P = readonly [x: number, z: number];
/** Floors: food court, 24-hour lounge, den under The Loft, and the two levels above. */
export const F1 = -1.05, LOUNGE = -0.05, DEN = -1.95, F2 = 3.6, F3 = 7.9;
export const CEILING1 = 2.95, CEILING2 = 7.3;
/** West side of the long bar that crosses the atrium, and the roof over it. */
export const bar = (z: number): number => 149.79 + 26.18 * (199.74 - z) / 77.74;
export const roof = (z: number): number => 10.15 + 2.8 * (z - 126.3) / 44.5;
/** Edge of the east gallery on level 2. */
export const edge = (z: number): number => 169.3 - (z - 126.3) * 6.3 / 24.7;

/** Polished concrete: clouds, hairline cracks and saw cuts every 3 m. */
export const polished = (color: number): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.42, { map: canvas(1024, 1024, (ink, w, h) => {
  const random = seededRandom(`polished${color}`);
  ink.fillStyle = shade(color, 1); ink.fillRect(0, 0, w, h);
  for (let i = 0; i < 240; i++) {
    const x = random() * w, y = random() * h, r = 40 + random() * 150;
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
      const cloud = ink.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r), tone = shade(color, random() < 0.5 ? 0.8 : 1.14).replace('rgb', 'rgba');
      cloud.addColorStop(0, tone.replace(')', ',0.08)')); cloud.addColorStop(1, tone.replace(')', ',0)'));
      ink.fillStyle = cloud; ink.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
  ink.strokeStyle = shade(color, 0.62); ink.lineWidth = 3; ink.strokeRect(0, 0, w, h);
  ink.globalAlpha = 0.3; ink.lineWidth = 1;
  for (let i = 0; i < 5; i++) { let x = random() * w, y = random() * h; ink.beginPath(); ink.moveTo(x, y); for (let k = 0; k < 14; k++) ink.lineTo(x += random() * 40 - 10, y += random() * 40 - 16); ink.stroke(); }
}, true) }), 3);

/** Sheet metal with rows of round holes. */
const perforated = (color: number): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.5, { side: THREE.DoubleSide, alphaTest: 0.4, map: canvas(256, 256, (ink) => {
  ink.fillStyle = shade(color, 1); ink.fillRect(0, 0, 256, 256);
  ink.globalCompositeOperation = 'destination-out';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { ink.beginPath(); ink.arc(x * 32 + (y % 2 ? 24 : 8), y * 32 + 16, 8, 0, 7); ink.fill(); }
}, true) }), 0.4);

export const paints = () => ({
  white: plain(0xdcd4c5, 0.92), sheer: plain(0xdcd4c5, 0.92, { side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.05 }), ceiling: plain(0xe0d9cc, 0.95, { emissive: 0xfffaf0, emissiveIntensity: 0.2 }), trim: plain(0xb9b6ad, 0.8), dark: plain(0x24272b, 0.6), black: plain(0x1a1c1f, 0.95), frame: plain(0x2a2d31, 0.5, { metalness: 0.3 }),
  blue: plain(0x35566f, 0.6), green: plain(0x83915f, 0.8), red: plain(0x8c4b3e, 0.8), teal: plain(0x6a8f8a, 0.5), ochre: plain(0xa88955, 0.85),
  floor: polished(0x96948d), pale: polished(0xa39f95), den: polished(0x7f7d78), oak: boards(0x8c7860), batten: plain(0x8a7357, 0.7), stage: boards(0x3a322d), tile: tiles(0xd8d6cd, 0.2, 0xa9a69c, true),
  mesh: perforated(0xc3c6c4), steel: metal(0xb9bdbf), slat: plain(0xa9adae, 0.5, { emissive: 0xffffff, emissiveIntensity: 0.05 }), glass: glass(), smoke: glass(0x8fb0c0, 0.22), cast: concrete(0xa9a59b),
  lamp: lamp(0xfff0d6, 2.4), cool: lamp(0xf2f6ff, 1.7), warm: lamp(0xffbd73, 2.6), sky: lamp(0xc9e2ff, 1.05), slot: lamp(0xfff4e2, 1.6),
});
export type Paints = ReturnType<typeof paints>;

export class Build {
  readonly m = paints();
  readonly f: Furniture;
  constructor(readonly room: Room) { this.f = new Furniture(room); }

  /** Flat faces with any corners, given four at a time, as one mesh. Both sides show. */
  faces(material: THREE.MeshStandardMaterial, quads: readonly (readonly [At, At, At, At])[]): THREE.Mesh {
    const at: number[] = [];
    for (const [a, b, c, d] of quads) at.push(...a, ...b, ...c, ...a, ...c, ...d);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(at.length / 3 * 2), 2));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    this.room.group.add(mesh);
    return mesh;
  }

  /** A curtain wall with the same bars as the one drawn outside. */
  glazing(view: THREE.Material, a: P, b: P, y0: number, y1: number, bay: number, rows: number, solid = true): void {
    const { room, m } = this, l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / bay));
    room.wall(view, a, b, y0, y1, 0.01, false);
    if (solid) room.solidAt((a[0] + b[0]) / 2, y0, (a[1] + b[1]) / 2, Math.atan2(a[1] - b[1], b[0] - a[0]), l, y1 - y0, 0.2);
    const at = (t: number, y: number): At => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t];
    for (let i = 0; i <= n; i++) room.bar(m.frame, at(i / n, y0), at(i / n, y1), 0.07, true, false);
    for (let k = 0; k <= rows; k++) { const y = y0 + (y1 - y0) * k / rows; room.bar(m.frame, at(0, y), at(1, y), 0.06, true, false); }
  }

  /** Guard of perforated metal, level or up a stair. */
  guard(a: P, b: P, y: number, y1 = y): void {
    const { room, m } = this, l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 1.5)), yaw = Math.atan2(a[1] - b[1], b[0] - a[0]);
    const at = (t: number, h: number): At => [a[0] + (b[0] - a[0]) * t, y + (y1 - y) * t + h, a[1] + (b[1] - a[1]) * t];
    this.panels.push([at(0, -0.12), at(1, -0.12), at(1, 0.98), at(0, 0.98)]);
    room.bar(m.steel, at(0, 1.06), at(1, 1.06), 0.055, false, false); room.bar(m.steel, at(0, 0.98), at(1, 0.98), 0.03, true, false); room.bar(m.steel, at(0, -0.12), at(1, -0.12), 0.04, true, false);
    for (let i = 0; i <= n; i++) room.bar(m.steel, at(i / n, -0.12), at(i / n, 1.06), 0.04, true, false);
    for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n, 0), rise = Math.abs(y1 - y) / n; room.solidAt(p[0], p[1] - rise / 2, p[2], yaw, l / n, 1.06 + rise, 0.08, { tag: 'rail' }); }
  }
  private readonly panels: [At, At, At, At][] = [];
  /** Call after the last guard. */
  finish(): void { this.faces(this.m.mesh, this.panels); }

  /** White column from floor to ceiling. */
  column(x: number, z: number, y0: number, y1: number, across = 0.7): void {
    const { room, m } = this;
    room.round(m.white, x, y0, z, across, y1 - y0, true, false); room.round(m.trim, x, y0, z, across + 0.05, 0.12, false, false); room.ground(x, y0, z, across * 1.3, across * 1.3);
  }
  /** Strips of metal with dark gaps and lines of light, as over the food court. Runs along z. */
  slats(x0: number, x1: number, z0: number, z1: number, y: number, keep: (x: number, z: number) => boolean = () => true, strip: THREE.Material = this.m.slat): void {
    const { room, m } = this, random = seededRandom(`slats${x0}${z0}`);
    for (let x = x0 + 0.15, i = 0; x < x1; x += 0.3, i++) {
      let z = z0 - random() * 3;
      while (z < z1) {
        const l = 3.4 + random() * 4.5, a = Math.max(z0, z), b = Math.min(z1, z + l), middle = (a + b) / 2;
        if (b - a > 0.4 && keep(x, a) && keep(x, b)) room.box(i % 9 === 4 && random() < 0.65 ? m.slot : strip, x - 0.095, x + 0.095, y, y + 0.03, a, b);
        else if (b - a > 1 && keep(x, middle)) { if (keep(x, a)) room.box(strip, x - 0.095, x + 0.095, y, y + 0.03, a, middle); else if (keep(x, b)) room.box(strip, x - 0.095, x + 0.095, y, y + 0.03, middle, b); }
        z += l + 0.06 + (random() < 0.12 ? 0.7 : 0);
      }
    }
  }
  /** A lamp on a cord. */
  pendant(material: THREE.Material, x: number, y: number, z: number, top: number, across = 0.42, h = 0.3): void {
    const { room, m } = this;
    room.round(m.dark, x, y + h, z, 0.02, top - y - h, false, false); room.round(material, x, y, z, across, h, false, false); room.round(m.dark, x, y + h, z, across * 0.4, 0.06, false, false);
  }
  /** Round table with chairs drawn up to it. Returns where people could sit. */
  cafe(x: number, z: number, y: number, chairs = 4, turn = 0, colors: readonly number[] = [0x3f6079, 0xcfcfc9, 0x3f6079, 0xa9b0b3]): { u: number; v: number; heading: number }[] {
    this.f.roundTable(x, z, 0.9, 0xd9d6cd, y);
    return Array.from({ length: chairs }, (_, i) => {
      const a = turn + i / chairs * Math.PI * 2, u = x + Math.sin(a) * 0.74, v = z + Math.cos(a) * 0.74;
      this.f.chair(u, v, a + Math.PI, colors[i % colors.length], y, 0x9da2a5);
      return { u, v, heading: a + Math.PI };
    });
  }
}
