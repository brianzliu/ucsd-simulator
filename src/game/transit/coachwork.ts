/**
 * Bodies for trains and buses you can ride in. A shell has an outer and an inner skin with real openings cut through both,
 * so windows show the seats from outside and the campus from inside. Local +Z is forward, +Y up, and the kerb side is -X.
 */
import { markRedrawn } from '../../engine/canvasRelease';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getVehicleMaterialLibrary } from '../../engine/vehicleMaterials';

export type Point = readonly [x: number, y: number, z: number];

/** Brightness of the cabin lamps, set with the time of day. */
export const cabinLight = { value: 0.2 };

export interface Finishes { paint: THREE.Material; cabin: THREE.Material; glass: THREE.Material; lamp: THREE.Material; door: THREE.Material }
let made: Finishes | null = null;
export function finishes(): Finishes {
  if (made) return made;
  const { envMap } = getVehicleMaterialLibrary().vehicleTextures;
  const cabin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.05 });
  cabin.onBeforeCompile = (shader) => {
    shader.uniforms.uCabin = cabinLight;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCabin;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uCabin;');
  };
  cabin.customProgramCacheKey = () => 'transit-cabin';
  return made = {
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.12, envMap, envMapIntensity: 0.55 }),
    cabin,
    glass: new THREE.MeshStandardMaterial({ color: 0x24343a, roughness: 0.06, metalness: 0.3, envMap, envMapIntensity: 0.9, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }),
    lamp: new THREE.MeshBasicMaterial({ vertexColors: true }),
    door: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.15, transparent: true, side: THREE.DoubleSide }),
  };
}

const tint = new THREE.Color();
const AB = new THREE.Vector3(), AC = new THREE.Vector3();

/** Collects faces and shapes of one finish. */
export class Mold {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  /** Applied to everything added while it is set. */
  frame: THREE.Matrix4 | null = null;
  constructor(private readonly alpha = false) {}

  /** A flat patch given round its edge, turned to face `out`. Corners may carry their own normals. */
  face(corners: readonly Point[], out: Point, hex: number, opacity = 1, normals?: readonly Point[]): void {
    const v = corners.map((c) => new THREE.Vector3(...c));
    const n = AB.subVectors(v[1], v[0]).cross(AC.subVectors(v[v.length - 1], v[0])).normalize().clone();
    if (n.lengthSq() < 0.5) n.crossVectors(AB.subVectors(v[2], v[1]), AC.subVectors(v[3] ?? v[0], v[1])).normalize();
    const flip = n.x * out[0] + n.y * out[1] + n.z * out[2] < 0;
    if (flip) n.negate();
    tint.setHex(hex);
    for (let i = 1; i + 1 < v.length; i++) for (const k of flip ? [0, i + 1, i] : [0, i, i + 1]) {
      this.positions.push(v[k].x, v[k].y, v[k].z);
      this.normals.push(...(normals ? normals[k] : [n.x, n.y, n.z]));
      this.colours.push(tint.r, tint.g, tint.b);
      if (this.alpha) this.colours.push(opacity);
    }
  }

  add(geometry: THREE.BufferGeometry, hex: number): void {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (this.frame) g.applyMatrix4(this.frame);
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    tint.setHex(hex);
    for (let i = 0; i < p.count; i++) {
      this.positions.push(p.getX(i), p.getY(i), p.getZ(i));
      this.normals.push(n.getX(i), n.getY(i), n.getZ(i));
      this.colours.push(tint.r, tint.g, tint.b);
      if (this.alpha) this.colours.push(1);
    }
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, hex: number, pitch = 0): void {
    this.add(new THREE.BoxGeometry(w, h, d).rotateX(pitch).translate(x, y, z), hex);
  }
  soft(w: number, h: number, d: number, x: number, y: number, z: number, hex: number, pitch = 0, radius = 0.03): void {
    this.add(new RoundedBoxGeometry(w, h, d, 1, radius).rotateX(pitch).translate(x, y, z), hex);
  }
  tube(points: readonly Point[], radius: number, hex: number, sides = 6, steps = (points.length - 1) * 4): void {
    const path = points.map((p) => new THREE.Vector3(...p));
    const curve = points.length === 2 ? new THREE.LineCurve3(path[0], path[1]) : new THREE.CatmullRomCurve3(path, false, 'catmullrom', 0.2);
    this.add(new THREE.TubeGeometry(curve, points.length === 2 ? 1 : steps, radius, sides, false), hex);
  }
  build(): THREE.BufferGeometry | null {
    if (!this.positions.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, this.alpha ? 4 : 3));
    g.computeBoundingSphere();
    return g;
  }
}

/** Upright outline of one side, from the skirt up over the roof to the middle: [height, half width]. */
export type Outline = ReadonlyArray<readonly [y: number, half: number]>;

/** A hole in one side (or both, without `side`). Heights must be heights of the outline. */
export interface Opening { from: number; to: number; low: number; high: number; kind: 'window' | 'door' | 'well'; side?: 1 | -1 }

export interface Door { side: 1 | -1; from: number; to: number }

const WALL = 0.07;

export class Coach {
  readonly paint = new Mold();
  readonly cabin = new Mold();
  readonly glass = new Mold();
  readonly lamp = new Mold();
  /** Door leaves by side (kerb first) and by the way they slide (back, then forward). */
  readonly leaves = [[new Mold(true), new Mold(true)], [new Mold(true), new Mold(true)]] as const;
  readonly doors: Door[] = [];
  readonly decals: Array<{ text: string; ink: string; font: string; w: number; h: number; at: Point; turn: number; spacing?: number }> = [];

  /**
   * Side walls and roof between two cross-sections.
   * `colour` picks the paint by height, place and side; `lining` the inside. Above `ceiling` there is no lining.
   */
  shell(outline: Outline, z0: number, z1: number, openings: readonly Opening[], colour: (y: number, z: number, side: number) => number,
    lining: (y: number) => number, ceiling: number, floor: number): void {
    for (const side of [-1, 1] as const) {
      const holes = openings.filter((o) => !o.side || o.side === side);
      const marks = [...new Set([z0, z1, ...holes.flatMap(({ from, to }) => [from, to])])].sort((a, b) => a - b);
      for (let k = 1; k < outline.length; k++) {
        const [ya, ua] = outline[k - 1], [yb, ub] = outline[k], nx = yb - ya, ny = ua - ub, nl = Math.hypot(nx, ny) || 1;
        for (let m = 1; m < marks.length; m++) {
          const a = marks[m - 1], b = marks[m], z = (a + b) / 2, y = (ya + yb) / 2;
          const hole = holes.find((o) => z > o.from && z < o.to && y > o.low && y < o.high);
          if (hole) continue;
          const out: Point = [side * nx / nl, ny / nl, 0];
          this.paint.face([[side * ua, ya, a], [side * ua, ya, b], [side * ub, yb, b], [side * ub, yb, a]], out, colour(y, z, side));
          if (y > floor && y < ceiling) this.cabin.face([[side * (ua - WALL), ya, a], [side * (ua - WALL), ya, b], [side * (ub - WALL), yb, b], [side * (ub - WALL), yb, a]], [-side, 0, 0], lining(y));
        }
      }
      for (const o of holes) this.trim(outline, o, side);
    }
  }

  private halfAt(outline: Outline, y: number): number {
    for (let k = 1; k < outline.length; k++) {
      const [ya, ua] = outline[k - 1], [yb, ub] = outline[k];
      if (y <= yb + 1e-6 && yb > ya) return ua + (ub - ua) * Math.max(0, (y - ya) / (yb - ya));
    }
    return outline[outline.length - 1][1];
  }

  /** Reveals, glazing and door leaves. */
  private trim(outline: Outline, { from, to, low, high, kind }: Opening, side: 1 | -1): void {
    const lo = this.halfAt(outline, low), hi = this.halfAt(outline, high), black = 0x101214;
    const ring = (inset: number): Point[] => [[side * (lo - inset), low, from], [side * (lo - inset), low, to], [side * (hi - inset), high, to], [side * (hi - inset), high, from]];
    if (kind === 'well') {
      // A dark wheel house, closed on the inside.
      const depth = 0.5, a = ring(0), b = ring(depth);
      for (let i = 1; i < 4; i++) { const j = (i + 1) % 4; this.paint.face([a[i], a[j], b[j], b[i]], i === 2 ? [0, -1, 0] : [0, 0, i === 1 ? -1 : 1], 0x0c0d0e); }
      this.paint.face(b, [side, 0, 0], 0x0c0d0e);
      return;
    }
    const outer = ring(0), inner = ring(WALL), towards: Point[] = [[0, 1, 0], [0, 0, -1], [0, -1, 0], [0, 0, 1]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if (kind === 'door' && i === 0) continue; this.paint.face([outer[i], outer[j], inner[j], inner[i]], towards[i], black); }
    if (kind === 'window') {
      const pane = ring(0.02);
      this.glass.face(pane, [side, 0, 0], 0xffffff);
      // Dark ceramic edge printed on the glass.
      const e = 0.05, f = from + e, t = to - e, lowIn = low + e, highIn = high - e, u = (y: number) => side * (this.halfAt(outline, y) - 0.012);
      const frame = (z0: number, z1: number, y0: number, y1: number) => {
        for (const way of [side, -side]) this.paint.face([[u(y0), y0, z0], [u(y0), y0, z1], [u(y1), y1, z1], [u(y1), y1, z0]], [way, 0, 0], black);
      };
      frame(from, f, low, high); frame(t, to, low, high); frame(f, t, low, lowIn); frame(f, t, highIn, high);
      return;
    }
    this.doors.push({ side, from, to });
    const middle = (from + to) / 2, leaves = this.leaves[side < 0 ? 0 : 1];
    for (const [leaf, a, b] of [[leaves[0], from, middle - 0.004], [leaves[1], middle + 0.004, to]] as const) {
      const u = (y: number) => side * (this.halfAt(outline, y) - 0.015), rim = 0.075, sill = low + 0.32, head = high - 0.12;
      const patch = (z0: number, z1: number, y0: number, y1: number, hex: number, opacity: number) =>
        leaf.face([[u(y0), y0, z0], [u(y0), y0, z1], [u(y1), y1, z1], [u(y1), y1, z0]], [side, 0, 0], hex, opacity);
      patch(a, b, low, sill, this.doorColour, 1);
      patch(a, b, head, high, this.doorColour, 1);
      patch(a, a + rim, sill, head, this.doorColour, 1);
      patch(b - rim, b, sill, head, this.doorColour, 1);
      patch(a + rim, b - rim, sill, head, 0x1c2a30, 0.42);
      const grip = leaf === leaves[0] ? b - 0.13 : a + 0.13;
      leaf.add(new THREE.BoxGeometry(0.03, 0.75, 0.03).translate(side * (this.halfAt(outline, 1.4) - 0.07), low + 1.0, grip), 0xe3b51f);
    }
  }
  doorColour = 0xc3141d;

  /**
   * Rounded end. `rows` gives, from the bottom up, the height, the half width and how far the middle stands out;
   * `power` squares off the plan. `glass` marks the screen.
   */
  nose(rows: ReadonlyArray<readonly [y: number, half: number, out: number]>, z: number, way: 1 | -1, power: number,
    colour: (y: number, s: number) => number, glass: (y: number, s: number) => boolean, lining = 0x2a2c30): void {
    const cuts = 28, s = Array.from({ length: cuts + 1 }, (_, i) => Math.sin((i / cuts - 0.5) * Math.PI));
    const at = ([y, half, out]: readonly [number, number, number], t: number, shrink = 0): Point =>
      [t * (half - shrink), y, z + way * Math.max(0, out - shrink) * (1 - Math.abs(t) ** power) ** 0.5];
    const slope = (row: number, i: number): Point => {
      const a = at(rows[row], s[Math.max(0, i - 1)]), b = at(rows[row], s[Math.min(cuts, i + 1)]);
      const c = at(rows[Math.max(0, row - 1)], s[i]), d = at(rows[Math.min(rows.length - 1, row + 1)], s[i]);
      const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - c[0], d[1] - c[1], d[2] - c[2]));
      if (n.x * s[i] + n.z * way < 0) n.negate();
      n.normalize();
      return [n.x, n.y, n.z];
    };
    for (let r = 1; r < rows.length; r++) for (let i = 1; i <= cuts; i++) {
      const y = (rows[r - 1][0] + rows[r][0]) / 2, t = (s[i - 1] + s[i]) / 2;
      const quad = [at(rows[r - 1], s[i - 1]), at(rows[r - 1], s[i]), at(rows[r], s[i]), at(rows[r], s[i - 1])];
      const out: Point = [t, 0.2, way];
      if (glass(y, t)) { this.glass.face(quad, out, 0xffffff); continue; }
      this.paint.face(quad, out, colour(y, t), 1, [slope(r - 1, i - 1), slope(r - 1, i), slope(r, i), slope(r, i - 1)]);
      if (y > 0.5) this.cabin.face([at(rows[r - 1], s[i - 1], 0.05), at(rows[r - 1], s[i], 0.05), at(rows[r], s[i], 0.05), at(rows[r], s[i - 1], 0.05)], [-t, 0, -way], lining);
    }
  }

  /** A moulded seat with a steel hoop, facing `yaw`. */
  seat(x: number, y: number, z: number, yaw: number, cloth: number, shell: number): void {
    const { cabin } = this;
    cabin.frame = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
    cabin.soft(0.43, 0.075, 0.42, 0, 0.43, 0.03, cloth);
    cabin.soft(0.42, 0.58, 0.07, 0, 0.74, -0.2, cloth, -0.13);
    cabin.box(0.43, 0.56, 0.02, 0, 0.72, -0.248, shell, -0.13);
    cabin.box(0.36, 0.05, 0.36, 0, 0.375, 0.02, shell);
    cabin.box(0.1, 0.36, 0.12, 0, 0.18, 0, 0x55585c);
    cabin.tube([[-0.19, 0.93, -0.255], [-0.17, 1.06, -0.275], [0.17, 1.06, -0.275], [0.19, 0.93, -0.255]], 0.014, 0xb9bdc0, 5, 8);
    cabin.frame = null;
  }
}

/** A finished body part, ready to be placed many times. */
export interface Pressing {
  parts: Array<{ geometry: THREE.BufferGeometry; finish: keyof Finishes; near: boolean }>;
  leaves: Array<{ geometry: THREE.BufferGeometry; side: 1 | -1; way: 1 | -1 }>;
  decals?: { geometry: THREE.BufferGeometry; material: THREE.Material };
  doors: readonly Door[];
}

export function press(coach: Coach): Pressing {
  const parts: Pressing['parts'] = [];
  for (const [finish, mold, near] of [['paint', coach.paint, false], ['cabin', coach.cabin, true], ['glass', coach.glass, false], ['lamp', coach.lamp, false]] as const) {
    const geometry = mold.build();
    if (geometry) parts.push({ geometry, finish, near });
  }
  const leaves: Pressing['leaves'] = [];
  coach.leaves.forEach((pair, s) => pair.forEach((mold, w) => {
    const geometry = mold.build();
    if (geometry) leaves.push({ geometry, side: s ? 1 : -1, way: w ? 1 : -1 });
  }));
  return { parts, leaves, doors: coach.doors, decals: letter(coach.decals) };
}

/** All the lettering of a body on one sheet. */
function letter(decals: Coach['decals']): Pressing['decals'] {
  if (!decals.length || typeof document === 'undefined') return undefined;
  const SIZE = 1024, PER_METER = 150, canvas = document.createElement('canvas'), placed: Array<{ x: number; y: number; w: number; h: number }> = [];
  let x = 0, y = 0, row = 0;
  const kinds = new Map<string, number>();
  for (const d of decals) {
    const key = `${d.text}|${d.w}|${d.ink}`, known = kinds.get(key);
    if (known !== undefined) { placed.push(placed[known]); continue; }
    const k = Math.min(PER_METER, SIZE / d.w), w = Math.ceil(d.w * k), h = Math.ceil(d.h * k);
    if (x + w > SIZE) { x = 0; y += row + 4; row = 0; }
    kinds.set(key, placed.length);
    placed.push({ x, y, w, h });
    x += w + 4;
    row = Math.max(row, h);
  }
  const height = 2 ** Math.ceil(Math.log2(y + row));
  canvas.width = SIZE;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  decals.forEach((d, i) => {
    const p = placed[i];
    ctx.save();
    ctx.beginPath();
    ctx.rect(p.x, p.y, p.w, p.h);
    ctx.clip();
    ctx.clearRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = d.ink;
    ctx.font = d.font.replace('SIZE', `${p.h * 0.82}px`);
    if (d.spacing) ctx.letterSpacing = `${d.spacing * p.h}px`;
    ctx.fillText(d.text, p.x + p.w / 2, p.y + p.h * 0.54, p.w * 0.98);
    ctx.restore();
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const sheets = decals.map((d, i) => {
    const p = placed[i], g = new THREE.PlaneGeometry(d.w, d.h), uv = g.getAttribute('uv');
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (p.x + uv.getX(k) * p.w) / SIZE, 1 - (p.y + (1 - uv.getY(k)) * p.h) / height);
    return g.rotateY(d.turn).translate(...d.at);
  });
  return {
    geometry: mergeGeometries(sheets)!,
    material: new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
}

/** Amber dot-matrix sign that can be rewritten. */
export class LedSign {
  readonly material: THREE.MeshBasicMaterial;
  private readonly canvas: HTMLCanvasElement | null;
  private readonly texture: THREE.CanvasTexture | null = null;
  private shown = '';
  constructor(text: string, private readonly ink = '#ffab2e', private readonly aspect = 6) {
    this.canvas = typeof document === 'undefined' ? null : document.createElement('canvas');
    if (this.canvas) {
      this.canvas.width = 512;
      this.canvas.height = Math.round(512 / aspect);
      this.texture = new THREE.CanvasTexture(this.canvas);
      markRedrawn(this.texture);
      this.texture.colorSpace = THREE.SRGBColorSpace;
      this.texture.anisotropy = 4;
    }
    this.material = new THREE.MeshBasicMaterial(this.texture ? { map: this.texture } : { color: 0x15100a });
    this.write(text);
  }
  write(text: string): void {
    if (text === this.shown || !this.canvas || !this.texture) return;
    this.shown = text;
    const ctx = this.canvas.getContext('2d')!, { width, height } = this.canvas;
    ctx.fillStyle = '#0b0906';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = this.ink;
    ctx.font = `700 ${height * 0.68}px "Arial Narrow", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height * 0.54, width * 0.94);
    // The gaps between the lamps.
    ctx.fillStyle = 'rgba(11, 9, 6, 0.42)';
    for (let x = 0; x < width; x += 4) ctx.fillRect(x, 0, 1, height);
    for (let y = 0; y < height; y += 4) ctx.fillRect(0, y, width, 1);
    this.texture.needsUpdate = true;
  }
  panel(w: number, at: Point, turn: number): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w / this.aspect), this.material);
    mesh.position.set(...at);
    mesh.rotation.y = turn;
    return mesh;
  }
  dispose(): void { this.texture?.dispose(); this.material.dispose(); }
}
