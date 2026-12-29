/** Paints and shapes shared by the parts of the food court. The room uses campus coordinates, so walls compare with src/world/priceCenter/terraces.ts. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../game/people/wardrobe';
import { Field } from '../../world/campusLife/athlete';
import { PartKit } from '../../world/propKit';
import { Company, Outing, type Sitter } from '../../world/campusLife/pastimes';
import { boards, canvas, concrete, glass, lamp, metal, metric, plain, shade, tiles, veneer } from '../finishes';
import { DARK, Furniture, STOOL } from '../furniture';
import { Room, type Solid } from '../room';
import { LIFT } from '../site';

export type P = readonly [x: number, z: number];
/** Underside of the bare slab, of the white ceiling over the tables, and of the gold one. */
export const SLAB = 3.95, LOW = 2.95, GOLD_Y = 3.05;
/** Height of the long tables for standing and tall chairs. */
export const HIGH = 1.04;
const MIDDLE: P = [101, 142];

/** Acoustic panels with a scatter of pale dots, like a night sky. */
const stars = (): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.95, { map: canvas(1024, 1024, (ink, w, h) => {
  const random = seededRandom('stars');
  ink.fillStyle = '#5b5e63'; ink.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { ink.fillStyle = shade(0xd8d8d4, 0.7 + random() * 0.3); ink.beginPath(); ink.ellipse(random() * w, random() * h, 2 + random() * 5, 1.5 + random() * 2, random() * 3, 0, 7); ink.fill(); }
}, true) }), 2.4);
/** Polished terrazzo of small chips, with a thin joint every `joint` metres. */
const terrazzo = (color: number, joint: number, chips: readonly number[]): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.24, { map: canvas(1024, 1024, (ink, w, h) => {
  const random = seededRandom(`chips${color}`);
  ink.fillStyle = shade(color, 1); ink.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) { ink.fillStyle = shade(chips[i % chips.length], 0.86 + random() * 0.24); ink.globalAlpha = 0.45 + random() * 0.4; const s = 1 + random() * 3; ink.fillRect(random() * w, random() * h, s, s * (0.6 + random() * 0.6)); }
  ink.globalAlpha = 1; ink.strokeStyle = shade(color, 0.66); ink.lineWidth = 3; ink.strokeRect(0, 0, w, h);
}, true) }), joint);
/** Stained planks laid flat, on the columns and over the windows. */
const planks = (color: number): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.7, { map: canvas(512, 512, (ink, w, h) => {
  const random = seededRandom('planks'), n = 4, s = h / n;
  for (let i = 0; i < n; i++) {
    ink.fillStyle = shade(color, 0.94 + random() * 0.12); ink.fillRect(0, i * s, w, s);
    for (let k = 0; k < 260; k++) { ink.fillStyle = shade(color, 0.82 + random() * 0.34); ink.globalAlpha = 0.28; ink.fillRect(random() * w, i * s + random() * s, 20 + random() * 90, 1 + random() * 3); }
    ink.globalAlpha = 1; ink.fillStyle = shade(color, 0.45); ink.fillRect(0, i * s, w, 4);
  }
}, true) }), 1.4, 0.72);

/**
 * Window bars, seen from inside only. The building draws its own bars outside, so the name `outlook` has these left out, together
 * with the panes, when somebody looks in from the campus.
 */
const bars = (color: number): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  name: 'outlook', uniforms: { uColor: { value: new THREE.Color(color) } },
  vertexShader: /* glsl */ `varying float vLit; void main() {
    vec4 at = vec4(position, 1.0); vec3 out1 = normal;
    #ifdef USE_INSTANCING
      at = instanceMatrix * at; out1 = mat3(instanceMatrix) * normal;
    #endif
    vLit = 0.72 + 0.28 * normalize(out1).y; gl_Position = projectionMatrix * modelViewMatrix * at; }`,
  fragmentShader: /* glsl */ `uniform vec3 uColor; varying float vLit; void main() { gl_FragColor = vec4(uColor * vLit, 1.0);
    #include <colorspace_fragment>
  }`,
});

export const paints = () => ({
  white: plain(0xebe9e3, 0.92), ceiling: plain(0xe9e7e1, 0.95, { emissive: 0xe9e7e1, emissiveIntensity: 0.22 }), gold: plain(0xc9a14a, 0.8, { emissive: 0xc49c44, emissiveIntensity: 0.24 }), stars: stars(),
  grey: terrazzo(0x7a7f85, 3, [0x5a5f66, 0xa3a6a8, 0x6d747b, 0x3f444a]), pale: terrazzo(0xd6d3ca, 3, [0xc4bfb3, 0xe6e4dd, 0xb3ada0]), dark: terrazzo(0x55585d, 3, [0x3f4247, 0x85888c, 0x696c71]), amber: terrazzo(0xc29a49, 3.4, [0xa57c33, 0xd6b56c, 0x8f6c30, 0xe0c890]), oak: boards(0x7f634b),
  brown: planks(0x7b5a44), slat: plain(0xa08a6c, 0.75), felt: plain(0x1d1b1a, 0.95), slab: concrete(0x827e76, 0.6),
  black: plain(DARK, 0.6), ink: plain(0x121316, 0.8), steel: metal(0xb8bcbe), frame: plain(0xe2e2de, 0.5), duct: metal(0xa7abad, 0.5), red: plain(0x9b2d26, 0.6),
  glass: glass(0xd4e4ea, 0.07), fern: tiles(0x44695a, 0.08, 0x355346, true, 0.3), walnut: veneer(0x5d3f2b, 0.9), dusk: plain(0x4a5a52, 0.95), leather: plain(0x7a4a2e, 0.7),
  palebars: bars(0xcfd0cc), bars: bars(0x1c1e21),
  lamp: lamp(0xfff2dc, 3.2), line: lamp(0xfff6e6, 2.4), warm: lamp(0xffc27a, 3),
});
export type Paints = ReturnType<typeof paints>;

/** A stretch of wall or counter from `a` to `b`, left to right for whoever looks at its face. `u` runs along it and `d` out towards them. */
export class Run {
  readonly length: number; readonly yaw: number;
  private readonly dx: number; private readonly dz: number;
  constructor(readonly hall: Hall, readonly a: P, readonly b: P) {
    this.length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    this.dx = (b[0] - a[0]) / this.length; this.dz = (b[1] - a[1]) / this.length;
    this.yaw = Math.atan2(-this.dz, this.dx);
  }
  at(u: number, d = 0): [x: number, z: number] { return [this.a[0] + this.dx * u - this.dz * d, this.a[1] + this.dz * u + this.dx * d]; }
  box(material: THREE.Material, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, solid: Solid = false, shadow = false): void {
    const [x, z] = this.at((u0 + u1) / 2, (d0 + d1) / 2);
    this.hall.room.block(material, x, y0, z, this.yaw, u1 - u0, y1 - y0, d1 - d0, solid, shadow);
  }
  board(material: THREE.Material, u: number, y: number, d: number, w: number, h: number, turn = 0): THREE.Mesh { const [x, z] = this.at(u, d); return this.hall.room.board(material, x, y, z, this.yaw + turn, w, h); }
  sign(text: string, u: number, y: number, d: number, h: number, ink: string, back: string | null = null, glow = 0, weight = 700): void { const [x, z] = this.at(u, d); this.hall.f.sign(text, x, y, z, this.yaw, h, ink, back, glow, weight); }
  solid(u0: number, u1: number, y0: number, y1: number, d0: number, d1: number): void { const [x, z] = this.at((u0 + u1) / 2, (d0 + d1) / 2); this.hall.room.solidAt(x, y0, z, this.yaw, u1 - u0, y1 - y0, d1 - d0); }
  /** Upright battens on dark felt. */
  battens(u0: number, u1: number, y0: number, y1: number, d = 0): void {
    const { m } = this.hall;
    this.box(m.felt, u0, u1, y0, y1, d, d + 0.02);
    for (let u = u0 + 0.03; u < u1 - 0.02; u += 0.075) this.box(m.slat, u - 0.02, u + 0.02, y0, y1, d + 0.02, d + 0.055);
  }
  /** Panes and bars like those outside. `d` is the plane of the glass. */
  window(view: THREE.Material, u0: number, u1: number, y0: number, y1: number, d: number, bays: number, rows: number, frame: THREE.Material): void {
    this.box(view, u0, u1, y0, y1, d - 0.005, d + 0.005);
    for (let i = 0; i <= bays; i++) { const u = u0 + (u1 - u0) * i / bays; this.box(frame, u - 0.035, u + 0.035, y0, y1, d, d + 0.07); }
    for (let k = 0; k <= rows; k++) { const y = y0 + (y1 - y0) * k / rows; this.box(frame, u0, u1, y - 0.03, y + 0.03, d, d + 0.06); }
  }
}

/** Furniture that joins every shape placed only once or twice into one mesh, since a kitchen is full of single things. */
class Fittings extends Furniture {
  private readonly placed = new Map<string, { build: (kit: PartKit) => void; at: [x: number, y: number, z: number, yaw: number][] }>();
  override make(key: string, build: (kit: PartKit) => void, x: number, y: number, z: number, yaw = 0): void {
    let one = this.placed.get(key);
    if (!one) this.placed.set(key, one = { build, at: [] });
    one.at.push([x, y, z, yaw]);
  }
  finish(): void {
    const single: THREE.BufferGeometry[] = [];
    for (const [key, { build, at }] of this.placed) {
      if (at.length > 3) { for (const spot of at) super.make(key, build, ...spot); continue; }
      for (const [x, y, z, yaw] of at) { const kit = new PartKit(); build(kit); single.push(kit.build().rotateY(yaw).translate(x, y, z)); }
    }
    this.room.thing(mergeGeometries(single, false)!, this.paint, 0, 0, 0);
    for (const one of single) one.dispose();
  }
}

/** Joins everything of one flat colour into a single mesh with coloured corners. Otherwise each paint would be a draw of its own. */
export class PaintedRoom extends Room {
  private readonly painted = [new Paint(), new Paint()] as const;
  override put(geometry: THREE.BufferGeometry, material: THREE.Material, matrix: THREE.Matrix4, shadow = true): void {
    if (material instanceof THREE.MeshStandardMaterial && !material.map && !material.transparent && !material.vertexColors && !material.metalness && !material.emissive.getHex()) this.painted[shadow ? 1 : 0].add(geometry, material.color, matrix);
    else super.put(geometry, material, matrix, shadow);
  }
  override open(...options: Parameters<Room['open']>): ReturnType<Room['open']> {
    this.painted.forEach((paint, i) => { const mesh = paint.mesh(); mesh.castShadow = i > 0; this.group.add(mesh); });
    return super.open(...options);
  }
}
class Paint {
  private readonly at: number[] = []; private readonly normal: number[] = []; private readonly color: number[] = []; private readonly index: number[] = [];
  private readonly v = new THREE.Vector3(); private readonly turn = new THREE.Matrix3();
  add(geometry: THREE.BufferGeometry, { r, g, b }: THREE.Color, matrix: THREE.Matrix4): void {
    const { v, turn } = this, { position, normal } = geometry.attributes, start = this.at.length / 3;
    turn.getNormalMatrix(matrix);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix); this.at.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize(); this.normal.push(v.x, v.y, v.z);
      this.color.push(r, g, b);
    }
    if (geometry.index) for (const i of geometry.index.array) this.index.push(start + i); else for (let i = 0; i < position.count; i++) this.index.push(start + i);
  }
  mesh(): THREE.Mesh {
    const geometry = new THREE.BufferGeometry();
    for (const [name, values] of [['position', this.at], ['normal', this.normal], ['color', this.color]] as const) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
    geometry.setIndex(this.index);
    const mesh = new THREE.Mesh(geometry, plain(0xffffff, 0.68, { vertexColors: true }));
    mesh.receiveShadow = true;
    return mesh;
  }
}

export class Hall {
  readonly m = paints();
  readonly f: Fittings;
  readonly sitters: Sitter[] = [];
  private readonly field: Field;
  constructor(readonly room: Room) {
    this.f = new Fittings(room);
    // People gather round the middle of the hall, not the far-off origin of the campus.
    this.field = new Field(MIDDLE[0], MIDDLE[1], 0, () => LIFT);
  }
  run(a: P, b: P): Run { return new Run(this, a, b); }

  // ---- People ----
  person(x: number, z: number, heading: number, more: Partial<Sitter> = {}): void { this.sitters.push({ kind: 'queuing', ...more, at: { u: x - MIDDLE[0], v: z - MIDDLE[1] }, heading }); }
  gather(): void { this.room.scene(new Company('price_center', this.field, this.sitters, 40)); }
  walk(name: string, line: readonly P[], count: number): void {
    const scene = this.room.scene(new Outing(`price_center_${name}`, this.field, line.map(([x, z]) => ({ u: x - MIDDLE[0], v: z - MIDDLE[1] })), { kind: 'stroll', count, pace: 1.1 }));
    scene.group.userData.unbaked = true;
  }

  // ---- Furniture that the shared set lacks ----
  /** Tall chair with a curved back rail, drawn up to a table of height `HIGH`. */
  tall(x: number, z: number, yaw: number, seat = 0x2b2d30): void {
    this.f.make(`tall${seat}`, (k) => {
      k.box(0.42, 0.035, 0.4, 0, STOOL - 0.018, 0, seat);
      k.tube([[-0.21, STOOL + 0.24, 0.02], [-0.19, STOOL + 0.28, -0.16], [0, STOOL + 0.29, -0.23], [0.19, STOOL + 0.28, -0.16], [0.21, STOOL + 0.24, 0.02]], 0.026, seat, 10, 6);
      for (const s of [-1, 1]) { k.tube([[s * 0.17, STOOL + 0.27, -0.17], [s * 0.22, 0, -0.23]], 0.012, DARK, 1, 5, true).tube([[s * 0.16, STOOL - 0.02, 0.15], [s * 0.2, 0, 0.21]], 0.012, DARK, 1, 5, true); k.tube([[s * 0.2, 0.26, -0.21], [s * 0.19, 0.26, 0.19]], 0.01, DARK, 1, 5, true); }
      k.tube([[-0.19, 0.26, 0.19], [0.19, 0.26, 0.19]], 0.012, DARK, 1, 5, true);
    }, x, 0, z, yaw);
    this.room.ground(x, 0, z, 0.42, 0.42, yaw);
  }
  /** Long table to stand at. Its length runs along its x. */
  high(x: number, z: number, yaw: number, w: number, d = 0.86): void {
    this.f.make(`high${w}_${d}`, (k) => {
      k.box(w, 0.035, d, 0, HIGH - 0.018, 0, 0xc6b294).box(w - 0.02, 0.012, d - 0.02, 0, HIGH - 0.041, 0, DARK).box(w - 0.5, 0.05, 0.05, 0, 0.32, 0, DARK);
      for (const s of [-1, 1]) k.box(0.08, HIGH - 0.06, 0.08, s * (w / 2 - 0.42), HIGH / 2 - 0.02, 0, DARK).box(0.07, 0.035, d - 0.1, s * (w / 2 - 0.42), 0.02, 0, DARK).box(0.3, 0.03, 0.4, s * (w / 2 - 0.42), HIGH - 0.06, 0, DARK);
    }, x, 0, z, yaw);
    this.room.ground(x, 0, z, w * 0.9, d, yaw);
    this.room.solidAt(x, 0, z, yaw, w, HIGH, d - 0.1, { tag: 'furniture' });
  }
  /** Square white table on one foot. */
  square(x: number, z: number, yaw = 0, across = 0.92): void {
    this.f.make(`square${across}`, (k) => {
      k.box(across, 0.028, across, 0, 0.726, 0, 0xe2e1dc).post(0.035, 0.035, 0.7, 0, 0.02, 0, DARK, 10);
      for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * Math.PI * 2; k.tube([[0, 0.07, 0], [Math.sin(a) * 0.36, 0.02, Math.cos(a) * 0.36]], 0.022, DARK, 1, 5, true); }
    }, x, 0, z, yaw);
    this.room.ground(x, 0, z, across * 0.8, across * 0.8, yaw);
    this.room.solidAt(x, 0, z, yaw, across * 0.9, 0.74, across * 0.9, { tag: 'furniture' });
  }
  /** Square table with a chair on each side given: 0 is +z, then +x, -z, -x. */
  set(x: number, z: number, yaw: number, chairs: readonly (number | null)[]): void {
    this.square(x, z, yaw);
    chairs.forEach((color, i) => { if (color === null) return; const a = yaw + i * Math.PI / 2; this.f.chair(x + Math.sin(a) * 0.72, z + Math.cos(a) * 0.72, a + Math.PI, color, 0, 0x34373b); });
  }
  backpack(x: number, z: number, yaw: number, color: number, y = 0): void {
    this.f.make(`pack${color}`, (k) => k.box(0.3, 0.4, 0.15, 0, 0.2, 0, color, -0.12).box(0.24, 0.2, 0.06, 0, 0.14, 0.1, color, -0.12).box(0.1, 0.03, 0.02, 0, 0.42, -0.04, DARK), x, y, z, yaw);
  }
  /** Posts joined by black tape. */
  tape(points: readonly P[]): void {
    const { room, m } = this;
    points.forEach(([x, z], i) => {
      room.round(m.ink, x, 0, z, 0.34, 0.03); room.round(m.ink, x, 0, z, 0.06, 0.96, true); room.round(m.ink, x, 0.9, z, 0.085, 0.09);
      const next = points[i + 1];
      if (!next) return;
      const line = this.run(points[i], next);
      line.box(m.ink, 0.04, line.length - 0.04, 0.88, 0.935, -0.004, 0.004); line.solid(0.1, line.length - 0.1, 0.4, 0.95, -0.03, 0.03);
    });
  }
  /** Two rings of light on wires, tilted against each other. */
  rings(x: number, y: number, z: number, top: number, across = 1.25, turn = 0): void {
    const { room, m } = this;
    for (const [size, off, tilt] of [[1, 0, 0.09], [0.56, 0.17, -0.12]] as const) {
      const at = new THREE.Vector3(x + Math.sin(turn) * off * across, y - (size < 1 ? 0.05 : 0), z + Math.cos(turn) * off * across), spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, turn, 0, 'YXZ')), scale = new THREE.Vector3(size * across, across, size * across);
      room.put(HOOP, m.ink, MATRIX.compose(at, spin, scale), false);
      room.put(GLOW, m.lamp, MATRIX.compose(at, spin, scale), false);
    }
    for (let i = 0; i < 3; i++) { const a = turn + i / 3 * Math.PI * 2; room.bar(m.ink, [x + Math.sin(a) * across * 0.49, y, z + Math.cos(a) * across * 0.49], [x, top, z], 0.008, true, false); }
    room.round(m.ink, x, top - 0.04, z, 0.2, 0.04, false, false);
  }
}
const band = (inner: number, outer: number, low: number, high: number): THREE.BufferGeometry => new THREE.LatheGeometry([[inner, low], [outer, low], [outer, high], [inner, high], [inner, low]].map(([r, y]) => new THREE.Vector2(r, y)), 40);
/** Rings one metre across: the dark rim, and the light set into its lower inner side. */
const HOOP = band(0.485, 0.51, -0.012, 0.03), GLOW = band(0.46, 0.486, -0.018, 0.02), MATRIX = new THREE.Matrix4();
