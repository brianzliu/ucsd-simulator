import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeSurfaceProcedural } from '../../../engine/proceduralSurface';
import type { ColliderBox } from '../../../types/world';
import { edgesOf, type DistrictMaterials, type FacadeContext, type FacadeEdge, type PlanPoint } from '../facadeKit';

/** The housing was built on ten-foot floors: the surveyed heights are whole multiples of this. */
export const FLOOR = 3.048;
/** Depth of the outer skin. Glazing sits inside it, in front of the solid core. */
export const SKIN = 0.34;

export interface Rect { u0: number; u1: number; y0: number; y1: number }

const surfaces = new WeakMap<DistrictMaterials, Map<string, THREE.MeshStandardMaterial>>();

/** Stucco, or metal siding when `rib` gives the height of one corrugation in metres. */
function skin(materials: DistrictMaterials, color: number, rib = 0) {
  let cache = surfaces.get(materials);
  if (!cache) surfaces.set(materials, cache = new Map());
  const key = `${color}_${rib}`;
  let material = cache.get(key);
  if (!material) {
    const made = makeSurfaceProcedural(new THREE.MeshStandardMaterial({ color, roughness: rib ? 0.62 : 0.92 }), 'hard');
    if (rib) {
      const surface = made.onBeforeCompile, surfaceKey = made.customProgramCacheKey();
      made.onBeforeCompile = (shader, renderer) => {
        surface.call(made, shader, renderer);
        shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
          if (abs(vPsNormal.y) < 0.5) {
            float rib = vPsWorld.y / ${rib.toFixed(3)}, foot = fwidth(rib);
            diffuseColor.rgb *= 1.0 - 0.34 * (1.0 - smoothstep(0.25, 0.7, foot)) * smoothstep(0.55, 0.95, abs(fract(rib) * 2.0 - 1.0));
          }
          #include <roughnessmap_fragment>`);
      };
      made.customProgramCacheKey = () => `${surfaceKey}|seventh-rib-${rib}`;
    }
    cache.set(key, material = made);
  }
  return material;
}

/** Shopfront glass in deep shade: the shared glazing mirrors the pale ground of its environment map too strongly here. */
function shopGlass(m: DistrictMaterials) {
  const glass = m.glass(0x22343e, 0x9c8a6a);
  glass.metalness = 0.15;
  glass.envMapIntensity = 0.55;
  return glass;
}

export const seventhPalette = (m: DistrictMaterials) => ({
  cream: skin(m, 0xe3d5ba),
  white: skin(m, 0xe6e3d8),
  concrete: skin(m, 0xaaa69b),
  red: skin(m, 0xab3420),
  siding: skin(m, 0x81868a, 0.14),
  baseSiding: skin(m, 0x74797c, 0.22),
  charcoal: skin(m, 0x65686a),
  roof: m.plain(0xdedbd2, 0.95),
  joint: m.plain(0xb0a389, 0.95),
  plum: m.plain(0x82584d, 0.82),
  door: m.plain(0x5c3d35, 0.6),
  frame: m.plain(0x9a9d98, 0.5, 0.4),
  darkFrame: m.plain(0x4d5354, 0.5, 0.4),
  hood: m.plain(0x5c6264, 0.6, 0.2),
  steel: m.plain(0xa3a8a8, 0.5, 0.45),
  corten: m.plain(0x5b2e1f, 0.75, 0.15),
  letter: m.plain(0xc9c9c3, 0.7),
  bright: m.plain(0xf1efe8, 0.8),
  aqua: m.plain(0xb9dedc, 0.6),
  solar: m.plain(0x22344b, 0.35, 0.3),
  glass: m.glass(0x5d8a9c),
  blind: m.glass(0xaebbb4),
  dark: shopGlass(m),
});
export type SeventhPalette = ReturnType<typeof seventhPalette>;

export const hash = (a: number, b: number) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };

/** Moves every wall inwards by its own distance and rejoins the corners. */
export function inset(ring: readonly PlanPoint[], distance: number | readonly number[]): PlanPoint[] {
  const edges = edgesOf(ring), d = (i: number) => typeof distance === 'number' ? distance : distance[i];
  return ring.map((point, i) => {
    const j = (i + ring.length - 1) % ring.length, p = edges[j], q = edges[i];
    const cross = p.dir[0] * q.dir[1] - p.dir[1] * q.dir[0];
    const start: PlanPoint = [point[0] - q.normal[0] * d(i), point[1] - q.normal[1] * d(i)];
    if (Math.abs(cross) < 0.05) return start;
    const back: PlanPoint = [point[0] - p.normal[0] * d(j), point[1] - p.normal[1] * d(j)];
    const t = ((start[0] - back[0]) * q.dir[1] - (start[1] - back[1]) * q.dir[0]) / cross;
    return [back[0] + p.dir[0] * t, back[1] + p.dir[1] * t];
  });
}

/** Drops corners that move the outline by less than `area` square metres. */
export function simplify(ring: readonly PlanPoint[], area = 0.45): PlanPoint[] {
  const out = [...ring];
  for (;;) {
    let worst = area, at = -1;
    out.forEach(([x, z], i) => {
      const a = out[(i + out.length - 1) % out.length], b = out[(i + 1) % out.length];
      const size = Math.abs((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / 2;
      if (size < worst) { worst = size; at = i; }
    });
    if (at < 0 || out.length < 5) return out;
    out.splice(at, 1);
  }
}

/** Part of a ring where `inside` is positive, for a linear function of the plan. */
export function clip(ring: readonly PlanPoint[], inside: (p: PlanPoint) => number): PlanPoint[] {
  return ring.flatMap((a, i) => {
    const b = ring[(i + 1) % ring.length], da = inside(a), db = inside(b);
    const cut: PlanPoint[] = da * db < 0 ? [[a[0] + (b[0] - a[0]) * da / (da - db), a[1] + (b[1] - a[1]) * da / (da - db)]] : [];
    return da >= 0 ? [a, ...cut] : cut;
  });
}

/** Cuts a rectangular bay `depth` deep into edge `index`, from u0 to u1. */
export function notch(ring: readonly PlanPoint[], index: number, u0: number, u1: number, depth: number): PlanPoint[] {
  const e = edgesOf(ring)[index];
  const at = (u: number, d: number): PlanPoint => [e.a[0] + e.dir[0] * u - e.normal[0] * d, e.a[1] + e.dir[1] * u - e.normal[1] * d];
  return [...ring.slice(0, index + 1), at(u0, 0), at(u0, depth), at(u1, depth), at(u1, 0), ...ring.slice(index + 1)];
}

const HOOD = (() => {
  // Flared metal hood: a deep visor whose cheeks taper to the sill. Unit width, height and depth.
  const t = 0.05, shapes: THREE.BufferGeometry[] = [];
  const visor = new THREE.BoxGeometry(1.12, t, 1); visor.translate(0, 0.5 + t / 2, 0.5); shapes.push(visor.toNonIndexed());
  for (const side of [-1, 1]) {
    const cheek = new THREE.Shape([new THREE.Vector2(0, -0.5), new THREE.Vector2(0.18, -0.5), new THREE.Vector2(1, 0.5), new THREE.Vector2(0, 0.5)]);
    const g = new THREE.ExtrudeGeometry(cheek, { depth: 0.03, bevelEnabled: false });
    g.rotateY(-Math.PI / 2); g.translate(side * 0.53 + 0.015, 0, 0); shapes.push(g);
  }
  const sill = new THREE.BoxGeometry(1.08, 0.04, 0.18); sill.translate(0, -0.52, 0.09); shapes.push(sill.toNonIndexed());
  for (const g of shapes) g.deleteAttribute('uv');
  return mergeGeometries(shapes)!;
})();

/** The parts every Seventh building is drawn from. Collects its own tilted boxes; call `finish` last. */
export class Parts {
  readonly p: SeventhPalette;
  readonly colliders: ColliderBox[] = [];
  private readonly tilted = new Map<THREE.Material, THREE.Matrix4[]>();
  private readonly hoods: THREE.Matrix4[] = [];
  private readonly letters = new Map<THREE.Material, THREE.BufferGeometry[]>();

  constructor(readonly c: FacadeContext) { this.p = seventhPalette(c.materials); }

  plan(points: readonly (readonly [number, number])[]): PlanPoint[] {
    return points.map(([x, z]) => [x - this.c.origin.x, z - this.c.origin.z]);
  }

  ground(e: FacadeEdge, u: number, out = 0.6) {
    return this.c.groundAt(e.a[0] + e.dir[0] * u + e.normal[0] * out, e.a[1] + e.dir[1] * u + e.normal[1] * out);
  }

  at(e: FacadeEdge, u: number, y: number, out: number) {
    return new THREE.Vector3(e.a[0] + e.dir[0] * u + e.normal[0] * out, y, e.a[1] + e.dir[1] * u + e.normal[1] * out);
  }

  box(material: THREE.Material, e: FacadeEdge, u0: number, u1: number, y0: number, y1: number, out: number, depth: number) {
    this.c.batch.onEdge(material, e, u0, u1, y0, y1, out, depth);
  }

  /** Wall skin with rectangular openings, split into as few boxes as the openings allow. */
  wall(material: THREE.Material, e: FacadeEdge, y0: number, y1: number, holes: readonly Rect[] = [], u0 = 0, u1 = e.length, out = -SKIN, depth = SKIN) {
    const levels = [...new Set([y0, y1, ...holes.flatMap((h) => [h.y0, h.y1])])].filter((y) => y >= y0 && y <= y1).sort((a, b) => a - b);
    let open = { key: '', y: y0, spans: [] as [number, number][] };
    const close = (y: number) => open.spans.forEach(([a, b]) => this.box(material, e, a, b, open.y, y, out, depth));
    for (let i = 0; i + 1 < levels.length; i++) {
      const mid = (levels[i] + levels[i + 1]) / 2, spans: [number, number][] = [];
      let from = u0;
      for (const h of holes.filter((h) => h.y0 < mid && h.y1 > mid).sort((a, b) => a.u0 - b.u0)) {
        if (h.u0 > from + 0.01) spans.push([from, Math.min(h.u0, u1)]);
        from = Math.max(from, h.u1);
      }
      if (from < u1 - 0.01) spans.push([from, u1]);
      const key = spans.join('|');
      if (open.key !== key) { close(levels[i]); open = { key, y: levels[i], spans }; }
    }
    close(y1);
  }

  /** A frame plate with `lites` panes in front of it. Some rooms have their blinds down. */
  window(e: FacadeEdge, r: Rect, lites: number, out = -0.24, frame: THREE.Material = this.p.frame) {
    this.box(frame, e, r.u0, r.u1, r.y0, r.y1, out - 0.06, 0.06);
    const w = (r.u1 - r.u0) / lites, shade = hash(e.a[0] + r.u0, r.y0 + e.a[1]);
    for (let i = 0; i < lites; i++) {
      const closed = shade < 0.3 || (shade < 0.55 && i % 2 === 0);
      this.box(closed ? this.p.blind : this.p.glass, e, r.u0 + i * w + 0.04, r.u0 + (i + 1) * w - 0.04, r.y0 + 0.06, r.y1 - 0.06, out, 0.02);
    }
  }

  /** Storefront: tall panes with a transom. */
  storefront(e: FacadeEdge, r: Rect, pane = 1.55, out = -0.2, transom = 0.8) {
    this.box(this.p.darkFrame, e, r.u0, r.u1, r.y0, r.y1, out - 0.08, 0.08);
    const n = Math.max(1, Math.round((r.u1 - r.u0) / pane)), w = (r.u1 - r.u0) / n;
    for (let i = 0; i < n; i++) {
      const [a, b] = [r.u0 + i * w + 0.04, r.u0 + (i + 1) * w - 0.04];
      this.box(this.p.dark, e, a, b, r.y0 + 0.1, r.y1 - transom, out, 0.02);
      this.box(this.p.glass, e, a, b, r.y1 - transom + 0.08, r.y1 - 0.08, out, 0.02);
    }
  }

  /** Double glazed door in a metal frame, under a steel canopy unless `canopy` is false. */
  entrance(e: FacadeEdge, u: number, y: number, out: number, canopy = true) {
    this.box(this.p.darkFrame, e, u - 1.05, u + 1.05, y, y + 2.5, out, 0.1);
    for (const s of [-1, 1]) {
      this.box(this.p.dark, e, u + s * 0.49 - 0.43, u + s * 0.49 + 0.43, y + 0.12, y + 2.12, out + 0.1, 0.02);
      this.box(this.p.steel, e, u + s * 0.12 - 0.02, u + s * 0.12 + 0.02, y + 0.8, y + 1.3, out + 0.12, 0.06);
    }
    this.box(this.p.dark, e, u - 0.95, u + 0.95, y + 2.2, y + 2.42, out + 0.1, 0.02);
    if (canopy) this.box(this.p.steel, e, u - 1.5, u + 1.5, y + 2.72, y + 2.84, out, 1.5);
  }

  /** Steel guardrail with vertical bars. */
  rail(e: FacadeEdge, u0: number, u1: number, y: number, out: number, gap = 0.24) {
    this.box(this.p.steel, e, u0, u1, y + 1.02, y + 1.08, out - 0.03, 0.06);
    this.box(this.p.steel, e, u0, u1, y + 0.1, y + 0.14, out - 0.02, 0.04);
    const n = Math.max(1, Math.round((u1 - u0) / gap));
    for (let i = 0; i <= n; i++) {
      const u = u0 + (u1 - u0) * i / n, post = i % 8 === 0 ? 0.03 : 0.011;
      this.box(this.p.steel, e, u - post, u + post, y, y + 1.05, out - post, post * 2);
    }
  }

  private tilt(material: THREE.Material, matrix: THREE.Matrix4) {
    const list = this.tilted.get(material) ?? [];
    if (!list.length) this.tilted.set(material, list);
    list.push(matrix);
  }

  /** Straight member between two points. `up` turns its second axis. */
  beam(material: THREE.Material, from: THREE.Vector3, to: THREE.Vector3, w: number, h = w, up = new THREE.Vector3(0, 1, 0)) {
    const x = to.clone().sub(from), length = x.length();
    if (length < 0.01) return;
    x.normalize();
    const z = x.clone().cross(Math.abs(x.dot(up)) > 0.98 ? new THREE.Vector3(1, 0, 0) : up).normalize(), y = z.clone().cross(x);
    const m = new THREE.Matrix4().makeBasis(x.multiplyScalar(length), y.multiplyScalar(h), z.multiplyScalar(w));
    this.tilt(material, m.setPosition(from.clone().add(to).multiplyScalar(0.5)));
  }

  /** Sloping plate along a wall, from (out0, y0) at the wall to (out1, y1). */
  slope(material: THREE.Material, e: FacadeEdge, u0: number, u1: number, out0: number, y0: number, out1: number, y1: number, thickness: number) {
    const u = (u0 + u1) / 2;
    this.beam(material, this.at(e, u, y0, out0), this.at(e, u, y1, out1), u1 - u0, thickness);
  }

  hood(e: FacadeEdge, r: Rect, depth = 0.7) {
    const at = this.at(e, (r.u0 + r.u1) / 2, (r.y0 + r.y1) / 2, 0);
    this.hoods.push(new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), e.yaw),
      new THREE.Vector3(r.u1 - r.u0, r.y1 - r.y0, depth)));
  }

  /** One flight of open steel stairs as treads, strings and handrails. */
  flight(e: FacadeEdge, u0: number, u1: number, y0: number, y1: number, out: number, width: number, material: THREE.Material = this.p.concrete) {
    const n = Math.max(2, Math.round((y1 - y0) / 0.18)), step = (u1 - u0) / n;
    for (let i = 0; i < n; i++) {
      const a = u0 + i * step, b = a + step, y = y0 + (y1 - y0) * (i + 1) / n;
      this.box(material, e, Math.min(a, b), Math.max(a, b), y - 0.06, y, out, width);
    }
    for (const side of [out, out + width]) {
      this.beam(this.p.steel, this.at(e, u0, y0, side), this.at(e, u1, y1, side), 0.05, 0.25);
      this.beam(this.p.steel, this.at(e, u0, y0 + 1, side), this.at(e, u1, y1 + 1, side), 0.05);
    }
  }

  addLetters(material: THREE.Material, geometry: THREE.BufferGeometry) {
    const list = this.letters.get(material) ?? [];
    if (!list.length) this.letters.set(material, list);
    list.push(geometry);
  }

  /** Wall boxes half a metre thick, just inside a ring, between two heights above the building origin. */
  solidWalls(ring: readonly PlanPoint[], y0: number, y1: number) {
    for (const e of edgesOf(ring)) this.solid(e, 0, e.length, y0, y1, -0.5, 0.5);
  }

  /** Solid box on a wall, in the same terms as `box`. */
  solid(e: FacadeEdge, u0: number, u1: number, y0: number, y1: number, out: number, depth: number, walkableTop = false) {
    const at = this.at(e, (u0 + u1) / 2, (y0 + y1) / 2, out + depth / 2);
    this.colliders.push({
      id: `${this.c.spec.id}_seventh_${this.colliders.length}`, cx: this.c.origin.x + at.x, cy: this.c.baseY + at.y, cz: this.c.origin.z + at.z,
      halfW: (u1 - u0) / 2, halfH: (y1 - y0) / 2, halfD: depth / 2, rotY: e.yaw, walkableTop, tag: this.c.spec.id,
    });
  }

  /** Walkable roof from strips across the longest wall of the ring. */
  solidRoof(ring: readonly PlanPoint[], y: number) {
    const axis = edgesOf(ring).reduce((best, e) => e.length > best.length ? e : best);
    const local = ring.map(([x, z]): PlanPoint => {
      const dx = x - axis.a[0], dz = z - axis.a[1];
      return [dx * axis.dir[0] + dz * axis.dir[1], dx * axis.normal[0] + dz * axis.normal[1]];
    });
    const us = local.map(([u]) => u), from = Math.min(...us), n = Math.ceil((Math.max(...us) - from) / 4), w = (Math.max(...us) - from) / n;
    for (let i = 0; i < n; i++) {
      const u = from + (i + 0.5) * w;
      const cuts = local.flatMap(([a, p], k) => {
        const [b, q] = local[(k + 1) % local.length];
        return (a > u) !== (b > u) ? [p + (q - p) * (u - a) / (b - a)] : [];
      }).sort((a, b) => a - b);
      for (let k = 0; k + 1 < cuts.length; k += 2) this.solid(axis, u - w / 2, u + w / 2, y - 0.4, y, cuts[k], cuts[k + 1] - cuts[k], true);
    }
  }

  /** The surveyed door: its wall among `edges` and its position along it. */
  door(edges: readonly FacadeEdge[]) {
    const { localOffset: [x, , z], facingYawRad: yaw } = this.c.spec.doorPortals[0];
    const point: PlanPoint = [x - Math.sin(yaw) * 1.05, z - Math.cos(yaw) * 1.05];
    return edges.map((e) => {
      const dx = point[0] - e.a[0], dz = point[1] - e.a[1], u = dx * e.dir[0] + dz * e.dir[1];
      const past = Math.max(0, -u, u - e.length);
      return { edge: e, u, distance: Math.abs(dx * e.normal[0] + dz * e.normal[1]) + past * 2 };
    }).sort((a, b) => a.distance - b.distance)[0];
  }

  finish() {
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[]) => {
      const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      this.c.batch.add(mesh);
    };
    for (const [material, list] of this.tilted) add(new THREE.BoxGeometry(1, 1, 1), material, list);
    if (this.hoods.length) add(HOOD.clone(), this.p.hood, this.hoods);
    for (const [material, list] of this.letters) this.c.batch.add(new THREE.Mesh(mergeGeometries(list)!, material));
    return { colliders: this.colliders };
  }
}
