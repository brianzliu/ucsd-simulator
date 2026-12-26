/**
 * Beach outfits from scripts/build_beachwear.py: bare feet with trunks, a rash guard, a swimsuit or the person's own shirt.
 * The body is one topology for everybody. It is cut along the edge of the fabric here, at each level of detail, so skin and
 * fabric always share their border. The result is an ordinary template with the head and hands of the clothed one, drawn in
 * one call like everybody else. Only `Look.swim` asks for one.
 */
import * as THREE from 'three';
import { fetchCampus } from '../../engine/download';
import type { PersonTemplate } from './assets';

/** `trunks` leaves the chest bare and is for men: a woman who is given it wears a rash guard. `shirt` keeps the template's own top. */
export type SwimKind = 'trunks' | 'rash' | 'suit' | 'shirt';
export interface Swim {
  kind: SwimKind;
  /** Hem of the trunks from the hip (0) to the knee (1), 0.42 to 0.76. Null leaves a swimsuit without any. */
  hem?: number | null;
  /** Colour of the sleeves of a rash guard. */
  sleeve?: number;
}

type Slice = [offset: number, count: number];
interface Header {
  step: number;
  hem: number;
  body: { count: number; at: Slice; uv: Slice; joint: Slice; weight: Slice; tuck: Slice; inset: Slice; levels: Slice[] };
  trunks: { count: number; at: Slice; uv: Slice; joint: Slice; weight: Slice; levels: Slice[] };
  lines: Record<string, Slice>;
  mean: Record<'m' | 'f', Slice>;
  normal: Record<'m' | 'f', Slice>;
  people: Record<string, { delta: Slice; lift: number }>;
}

const FABRIC = 0.003;
const LEG = 0.2;
/** A plain cell on the sheet of small parts, and its average linear colour. */
const PLAIN = [0.875, 0.625];
export const FABRIC_MEAN = 0.604;

const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Corners of the outfit in the making, as growing columns. */
class Corners {
  readonly p: number[] = [];
  readonly n: number[] = [];
  readonly uv: number[] = [];
  readonly joint: number[] = [];
  readonly weight: number[] = [];
  readonly line: number[] = [];
  readonly sleeve: number[] = [];
  private readonly made = new Map<number, number>();

  get count(): number { return this.line.length; }

  /** The corner where `line` or `sleeve` crosses zero between two others. */
  between(a: number, b: number, along: number[]): number {
    if (a > b) [a, b] = [b, a];
    const key = a * 65536 + b, known = this.made.get(key);
    if (known !== undefined) return known;
    const t = along[a] / (along[a] - along[b]), id = this.count;
    const mix = (column: number[], size: number): void => { for (let k = 0; k < size; k++) column.push(column[a * size + k] * (1 - t) + column[b * size + k] * t); };
    mix(this.p, 3); mix(this.n, 3); mix(this.uv, 2);
    const share = new Map<number, number>();
    for (const [i, s] of [[a, 1 - t], [b, t]]) for (let k = 0; k < 4; k++) share.set(this.joint[i * 4 + k], (share.get(this.joint[i * 4 + k]) ?? 0) + this.weight[i * 4 + k] * s);
    const top = [...share].sort((x, y) => y[1] - x[1]).slice(0, 4), total = top.reduce((sum, [, w]) => sum + w, 0);
    for (let k = 0; k < 4; k++) { this.joint.push(top[k]?.[0] ?? 0); this.weight.push(((top[k]?.[1] ?? 0) / total) * 255); }
    mix(this.line, 1); mix(this.sleeve, 1);
    this.made.set(key, id);
    return id;
  }

  /** Splits triangles where `along` changes sign. `edge` hears of every new edge, in the direction it has on the inside. */
  split(tris: ArrayLike<number>, along: number[], edge?: (a: number, b: number) => void): { inside: number[]; outside: number[] } {
    const inside: number[] = [], outside: number[] = [];
    for (let i = 0; i < tris.length; i += 3) {
      const t = [tris[i], tris[i + 1], tris[i + 2]], s = t.map((c) => along[c] > 0), sum = Number(s[0]) + Number(s[1]) + Number(s[2]);
      if (sum === 0 || sum === 3) { (sum ? inside : outside).push(...t); continue; }
      const k = s.indexOf(sum === 1), a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3];
      const ab = this.between(a, b, along), ac = this.between(a, c, along);
      (s[k] ? inside : outside).push(a, ab, ac);
      (s[k] ? outside : inside).push(ab, b, c, ab, c, ac);
      if (s[k]) edge?.(ab, ac); else edge?.(ac, ab);
    }
    return { inside, outside };
  }
}

function surfaceNormals(p: Float32Array, at: Uint16Array, tris: Uint16Array): Float32Array {
  const n = new Float32Array(p.length);
  for (let i = 0; i < tris.length; i += 3) {
    const [a, b, c] = [at[tris[i]] * 3, at[tris[i + 1]] * 3, at[tris[i + 2]] * 3];
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const k of [a, b, c]) { n[k] += x; n[k + 1] += y; n[k + 2] += z; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}

export class Beachwear {
  private readonly head: Header;
  private readonly start: number;
  private readonly bodyAt: Uint16Array;
  private readonly bodyLevels: Uint16Array[];
  private readonly trunksAt: Uint16Array;
  private readonly trunksLevels: Uint16Array[];
  private readonly made = new Map<string, PersonTemplate>();

  constructor(private readonly bin: ArrayBuffer, private readonly layers: readonly string[], private readonly parts: readonly string[], private readonly bones: Record<string, number>) {
    const size = new DataView(bin).getUint32(0, true);
    this.head = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, size))) as Header;
    this.start = 4 + size;
    const { body, trunks } = this.head;
    this.bodyAt = Uint16Array.from(this.columns(body.at, 1)[0]);
    this.trunksAt = Uint16Array.from(this.columns(trunks.at, 1)[0]);
    this.bodyLevels = body.levels.map((slice) => this.triangles(slice));
    this.trunksLevels = trunks.levels.map((slice) => this.triangles(slice));
  }

  private bytes([offset, count]: Slice): Uint8Array { return new Uint8Array(this.bin, this.start + offset, count); }
  private signed([offset, count]: Slice): Int8Array { return new Int8Array(this.bin, this.start + offset, count); }

  /** Undoes `steps` of the builder. */
  private columns(slice: Slice, count: number): Int32Array[] {
    const raw = this.bytes(slice), total = raw.length / 2, rows = total / count;
    return Array.from({ length: count }, (_, c) => {
      const out = new Int32Array(rows);
      let sum = 0;
      for (let i = 0; i < rows; i++) { const k = c * rows + i; out[i] = sum += ((raw[k] | (raw[total + k] << 8)) << 16) >> 16; }
      return out;
    });
  }

  private triangles(slice: Slice): Uint16Array {
    const [a, b, c] = this.columns(slice, 3), out = new Uint16Array(a.length * 3);
    for (let i = 0; i < a.length; i++) { out[i * 3] = a[i]; out[i * 3 + 1] = a[i] + b[i]; out[i * 3 + 2] = a[i] + b[i] + c[i]; }
    return out;
  }

  /** Vertex positions of the body and then the trunks, in metres above bare soles. */
  private points(sex: 'm' | 'f', id?: string): Float32Array {
    const mean = this.columns(this.head.mean[sex], 3), own = id ? this.columns(this.head.people[id].delta, 3) : null;
    const out = new Float32Array(mean[0].length * 3);
    for (let i = 0; i < out.length; i++) { const k = i % 3, r = (i - k) / 3; out[i] = (mean[k][r] + (own ? own[k][r] : 0)) * this.head.step; }
    return out;
  }

  has(template: PersonTemplate): boolean { return template.id in this.head.people; }

  dress(from: PersonTemplate, swim: Swim): PersonTemplate {
    const kind = swim.kind === 'trunks' && !from.masculine ? 'rash' : swim.kind === 'suit' && from.masculine ? 'rash' : swim.kind;
    const hem = kind === 'suit' && !swim.hem ? null : Math.min(this.head.hem, Math.max(0.42, swim.hem ?? 0.6));
    const id = `${from.id}~${kind}${hem ?? ''}`;
    let template = this.made.get(id);
    if (!template) this.made.set(id, (template = this.build(from, kind, hem, id)));
    return template;
  }

  private build(from: PersonTemplate, kind: SwimKind, hem: number | null, id: string): PersonTemplate {
    const { head, bones } = this, sex = from.masculine ? 'm' : 'f', { lift } = head.people[from.id], bodyCount = head.body.count;
    const part = (name: string): number => this.parts.indexOf(name);
    const joints = from.joints.map(([x, y, z]) => [x, y - lift, z] as [number, number, number]);
    const hipY = joints[bones.thighL][1], legDrop = hipY - joints[bones.calfL][1];
    const old = from.geometries[0], oldP = old.getAttribute('position').array as Float32Array, oldPart = old.getAttribute('aPart').array as Uint8Array;
    const oldLayer = old.getAttribute('aLayer').array as Uint8Array, oldUv = old.getAttribute('uv').array as Uint16Array;
    const face = this.layers.indexOf(from.layers.skin!);
    let skinLayer = face;
    for (let i = 0; i < oldPart.length && skinLayer === face; i++) if (oldPart[i] === part('skin')) skinLayer = oldLayer[i];

    // The body, with its fine shape turned to follow this person's.
    const all = this.points(sex, from.id), p = all.subarray(0, bodyCount * 3), level0 = this.bodyLevels[0];
    const average = surfaceNormals(this.points(sex).subarray(0, bodyCount * 3), this.bodyAt, level0), n = surfaceNormals(p, this.bodyAt, level0);
    const fine = this.signed(head.normal[sex]), tuck = this.bytes(head.body.tuck), inset = this.bytes(head.body.inset);
    for (let i = 0; i < bodyCount; i++) {
      const k = i * 3, ax = average[k], ay = average[k + 1], az = average[k + 2], bx = n[k], by = n[k + 1], bz = n[k + 2];
      const x = fine[i] / 127, y = fine[bodyCount + i] / 127, z = fine[bodyCount * 2 + i] / 127;
      const vx = ay * bz - az * by, vy = az * bx - ax * bz, vz = ax * by - ay * bx, dot = ax * bx + ay * by + az * bz, s = (vx * x + vy * y + vz * z) / (1 + Math.max(dot, -0.9));
      n[k] = x * dot + vy * z - vz * y + vx * s;
      n[k + 1] = y * dot + vz * x - vx * z + vy * s;
      n[k + 2] = z * dot + vx * y - vy * x + vz * s;
    }
    const legOf = (y: number): number => (hipY - y) / legDrop;
    for (let i = 0; i < bodyCount; i++) {
      const under = hem === null ? 0 : (tuck[i] / 255) * smooth(0.02, 0.14, hem - legOf(p[i * 3 + 1])) * (kind === 'shirt' ? 0.022 : 0.008);
      const depth = under + (inset[i] / 255) * 0.0022;
      for (let k = 0; k < 3; k++) p[i * 3 + k] -= n[i * 3 + k] * depth;
    }

    const c = new Corners();
    const put = (count: number, at: Uint16Array, points: Float32Array, normal: Float32Array, set: { uv: Slice; joint: Slice; weight: Slice }, lines: [Int8Array, Int8Array] | null): void => {
      const [u, v] = this.columns(set.uv, 2), joint = this.bytes(set.joint), weight = this.bytes(set.weight);
      for (let i = 0; i < at.length; i++) {
        const q = at[i];
        for (let k = 0; k < 3; k++) { c.p.push(points[q * 3 + k]); c.n.push(normal[q * 3 + k]); }
        c.uv.push(u[i] / 4095, v[i] / 4095);
        for (let k = 0; k < 4; k++) { c.joint.push(joint[k * count + q]); c.weight.push(weight[k * count + q]); }
        // A corner right on the line would leave empty triangles.
        c.line.push(lines ? lines[0][q] || 0.5 : 0);
        c.sleeve.push(lines ? lines[1][q] || 0.5 : 0);
      }
    };
    const lines = kind === 'rash' || kind === 'suit' ? [this.signed(head.lines[`${kind}_${sex}`]), this.signed(head.lines[`sleeve_${sex}`])] as [Int8Array, Int8Array] : null;
    put(bodyCount, this.bodyAt, p, n, head.body, lines);
    const trunksFrom = c.count, trunks = all.subarray(bodyCount * 3);
    if (hem !== null) this.fitTrunks(trunks, p, from, kind, hem, lift, joints, put);

    // Final vertices: `source` points into the corners, or below zero into the clothed template.
    const source: number[] = [], partOf: number[] = [], layerOf: number[] = [], raised: number[] = [], seen = new Map<number, number>();
    const vertex = (from: number, inPart: number, layer: number, up: number): number => {
      const key = (from + 65536) * 64 + inPart * 2 + (up ? 1 : 0);
      let i = seen.get(key);
      if (i === undefined) { seen.set(key, (i = source.length)); source.push(from); partOf.push(inPart); layerOf.push(layer); raised.push(up); }
      return i;
    };
    const SKIN = part('skin'), TOP = part('top'), SLEEVE = part('inner'), BOTTOM = part('bottom'), small = this.layers.indexOf('small');
    const dropped = new Set(['bottom', 'shoes', 'pack', 'straps', ...(kind === 'shirt' ? [] : ['top'])].map(part));
    const headY = from.joints[bones.head][1], hips = from.joints[bones.hips][1];
    /** Whether a vertex of the clothed template stays: everything but clothes and the skin that the new body replaces. */
    const stays = (i: number): boolean => {
      if (dropped.has(oldPart[i])) return false;
      if (oldPart[i] !== SKIN || oldLayer[i] === face) return true;
      const u = (oldUv[i * 2] / 65535) * 3 - 1, v = (oldUv[i * 2 + 1] / 65535) * 3 - 1;
      return oldP[i * 3 + 1] > headY || u > 0.76 || (u > 0.635 && v < 0.77) || (kind === 'shirt' && oldP[i * 3 + 1] > hips);
    };
    const covered = (i: number): boolean => hem !== null && tuck[this.bodyAt[i]] > 252 && legOf(c.p[i * 3 + 1]) < LEG;
    const lower = (i: number): boolean => tuck[this.bodyAt[i]] > 0 || c.p[i * 3 + 1] < hipY;
    const oldIndex = old.getIndex()!.array as Uint16Array, counts: number[] = [], index: number[] = [];
    let at = 0;
    from.levels.forEach((count, level) => {
      const before = index.length;
      for (let i = at; i < at + count; i += 3) {
        const [a, b, d] = [oldIndex[i], oldIndex[i + 1], oldIndex[i + 2]];
        if (stays(a) && stays(b) && stays(d)) for (const k of [a, b, d]) index.push(vertex(-1 - k, oldPart[k], oldLayer[k], 0));
      }
      at += count;
      const body: number[] = [], list = this.bodyLevels[level];
      for (let i = 0; i < list.length; i += 3) {
        const t = [list[i], list[i + 1], list[i + 2]];
        if (!t.every(covered) && (kind !== 'shirt' || t.every(lower))) body.push(...t);
      }
      if (!lines) for (const k of body) index.push(vertex(k, SKIN, skinLayer, 0));
      else {
        const { inside, outside } = c.split(body, c.line, (a, b) => {
          // A strip closes the edge of the fabric down to the skin.
          const over = c.sleeve[a] + c.sleeve[b] < 0 && kind === 'rash' ? SLEEVE : TOP;
          const [al, bl, ah, bh] = [vertex(a, over, small, 0), vertex(b, over, small, 0), vertex(a, over, small, 1), vertex(b, over, small, 1)];
          index.push(bh, ah, al, bh, al, bl);
        });
        for (const k of outside) index.push(vertex(k, SKIN, skinLayer, 0));
        if (kind === 'rash') {
          const pieces = c.split(inside, c.sleeve);
          for (const k of pieces.inside) index.push(vertex(k, TOP, small, 1));
          for (const k of pieces.outside) index.push(vertex(k, SLEEVE, small, 1));
        } else for (const k of inside) index.push(vertex(k, TOP, small, 1));
      }
      if (hem !== null) for (const k of this.trunksLevels[level]) index.push(vertex(trunksFrom + k, BOTTOM, this.layers.indexOf('shorts'), 0));
      counts.push(index.length - before);
    });
    return this.assemble({ from, id, lift, joints, counts, index, source, partOf, layerOf, raised, c, feet: p, small, trunks: hem !== null, kind });
  }

  /** Shortens the trunks to `hem` and tucks the waist in under a shirt. */
  private fitTrunks(trunks: Float32Array, body: Float32Array, from: PersonTemplate, kind: SwimKind, hem: number, lift: number, joints: [number, number, number][],
    put: (count: number, at: Uint16Array, points: Float32Array, normal: Float32Array, set: Header['trunks'], lines: null) => void): void {
    const { bones, head } = this, hipY = joints[bones.thighL][1], drop = hipY - joints[bones.calfL][1], shrink = (hem - LEG) / (head.hem - LEG);
    for (let i = 0; i < trunks.length; i += 3) {
      const t = (hipY - trunks[i + 1]) / drop, side = trunks[i] > 0 ? 'L' : 'R';
      if (t <= LEG) continue;
      const by = (LEG + (t - LEG) * shrink) - t, a = joints[bones['thigh' + side]], b = joints[bones['calf' + side]];
      for (let k = 0; k < 3; k++) trunks[i + k] += (b[k] - a[k]) * by;
    }
    // The seam between the legs stays close to the body, or it would hang down as a point from someone sitting.
    let fork = hipY;
    for (let i = 0; i < body.length; i += 3) if (Math.abs(body[i]) < 0.012 && body[i + 1] > hipY - drop * 0.5) fork = Math.min(fork, body[i + 1]);
    for (let i = 0; i < trunks.length; i += 3) trunks[i + 1] = Math.max(trunks[i + 1], fork + 0.012 - Math.max(0, Math.abs(trunks[i]) - 0.01) * 5);
    const n = surfaceNormals(trunks, this.trunksAt, this.trunksLevels[0]);
    if (kind === 'shirt') {
      const p = from.geometries[0].getAttribute('position').array, part = from.geometries[0].getAttribute('aPart').array, top = this.parts.indexOf('top');
      let low = 10;
      for (let i = 0; i < part.length; i++) if (part[i] === top && Math.abs(p[i * 3]) < 0.09) low = Math.min(low, p[i * 3 + 1] - lift);
      for (let i = 0; i < trunks.length; i++) trunks[i] -= n[i] * 0.017 * smooth(low - 0.01, low + 0.02, trunks[i - (i % 3) + 1]);
    }
    put(head.trunks.count, this.trunksAt, trunks, n, head.trunks, null);
  }

  private assemble(o: { from: PersonTemplate; id: string; lift: number; joints: [number, number, number][]; counts: number[]; index: number[]; source: number[];
    partOf: number[]; layerOf: number[]; raised: number[]; c: Corners; feet: Float32Array; small: number; trunks: boolean; kind: SwimKind }): PersonTemplate {
    const { from, id, lift, joints, c, feet } = o, count = o.source.length, old = from.geometries[0];
    const position = new Float32Array(count * 3), normal = new Int8Array(count * 3), uv = new Uint16Array(count * 2), joint = new Uint8Array(count * 4), weight = new Uint8Array(count * 4);
    const [op, on, ou, oj, ow] = ['position', 'normal', 'uv', 'skinIndex', 'skinWeight'].map((name) => old.getAttribute(name).array);
    o.source.forEach((s, i) => {
      if (s < 0) {
        const k = -1 - s;
        for (let a = 0; a < 3; a++) { position[i * 3 + a] = op[k * 3 + a] - (a === 1 ? lift : 0); normal[i * 3 + a] = on[k * 3 + a]; }
        for (let a = 0; a < 2; a++) uv[i * 2 + a] = ou[k * 2 + a];
        for (let a = 0; a < 4; a++) { joint[i * 4 + a] = oj[k * 4 + a]; weight[i * 4 + a] = ow[k * 4 + a]; }
        return;
      }
      const length = Math.hypot(c.n[s * 3], c.n[s * 3 + 1], c.n[s * 3 + 2]) || 1;
      for (let a = 0; a < 3; a++) { const d = c.n[s * 3 + a] / length; position[i * 3 + a] = c.p[s * 3 + a] + d * o.raised[i] * FABRIC; normal[i * 3 + a] = Math.round(d * 127); }
      for (let a = 0; a < 2; a++) uv[i * 2 + a] = Math.round(((o.layerOf[i] === o.small ? PLAIN[a] : c.uv[s * 2 + a]) + 1) / 3 * 65535);
      let rest = 255;
      for (let a = 3; a >= 0; a--) { joint[i * 4 + a] = c.joint[s * 4 + a]; rest -= weight[i * 4 + a] = a ? Math.round(c.weight[s * 4 + a]) : rest; }
    });
    const attributes = {
      position: new THREE.BufferAttribute(position, 3), normal: new THREE.BufferAttribute(normal, 3, true), uv: new THREE.BufferAttribute(uv, 2, true),
      skinIndex: new THREE.BufferAttribute(joint, 4), skinWeight: new THREE.BufferAttribute(weight, 4, true),
      aLayer: new THREE.BufferAttribute(Uint8Array.from(o.layerOf), 1), aPart: new THREE.BufferAttribute(Uint8Array.from(o.partOf), 1),
    };
    const index = new THREE.BufferAttribute(Uint16Array.from(o.index), 1), height = from.height - lift, sphere = new THREE.Sphere(new THREE.Vector3(0, height / 2, 0), height * 0.75);
    let start = 0;
    const geometries = o.counts.map((size) => {
      const geometry = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute);
      geometry.setIndex(index);
      geometry.setDrawRange(start, size);
      geometry.boundingSphere = sphere;
      start += size;
      return geometry;
    });
    const sole = (side: 'L' | 'R', sign: number): PersonTemplate['soles']['L'] => {
      let x = 0, low = 0, heel = 1, toe = -1;
      for (let i = 0; i < feet.length; i += 3) if (feet[i] * sign > 0 && feet[i + 1] < 0.03) { x += feet[i]; low++; heel = Math.min(heel, feet[i + 2]); toe = Math.max(toe, feet[i + 2]); }
      return { x: x / low, heel, toe, ball: joints[this.bones['toes' + side]][2] };
    };
    return {
      ...from, id, height, joints, geometries, levels: o.counts, vertices: count, soles: { L: sole('L', 1), R: sole('R', -1) },
      knuckles: Object.fromEntries(Object.entries(from.knuckles).map(([k, [x, y, z]]) => [k, [x, y - lift, z]])) as PersonTemplate['knuckles'],
      layers: { skin: from.layers.skin, hair: from.layers.hair, ...(o.kind === 'shirt' ? { top: from.layers.top } : {}), ...(o.trunks ? { bottom: 'shorts' } : {}) },
    };
  }
}

export async function loadBeachwear(url: string, layers: readonly string[], parts: readonly string[], bones: Record<string, number>): Promise<Beachwear> {
  return new Beachwear(await fetchCampus(url), layers, parts, bones);
}
