import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeSurfaceProcedural } from '../../../engine/proceduralSurface';
import type { ColliderBox } from '../../../types/world';
import { sampleElevation } from '../../terrain';
import type { DistrictMaterials, FacadeBatch, FacadeContext, FacadeResult } from '../facadeKit';

/*
 * John Muir College is laid out on a square grid, so everything here is authored directly in world
 * metres: x east, z south, y above the Geisel datum. Plan positions come from the campus survey
 * footprints and roof levels from the 2014 USGS LiDAR points (see map-agents/areas/muir/refs/SOURCES.md).
 */

export type Range = readonly [from: number, to: number];
export type Side = 'n' | 's' | 'e' | 'w';

const FORMWORK_GLSL = /* glsl */ `
  if (abs(vPsNormal.y) < 0.5) {
    vec2 q = psProject(vPsWorld, abs(vPsNormal));
    float b = q.x / MUIR_BOARD; float width = fwidth(b); float f = fract(b);
    float seen = 1.0 - smoothstep(0.35, 1.1, width);
    float line = 1.0 - smoothstep(0.02, 0.08 + width, min(f, 1.0 - f));
    float tone = psHash(vec2(floor(b), floor(q.y / 2.44)));
    diffuseColor.rgb *= 1.0 + seen * (MUIR_TONE * (tone - 0.5) - MUIR_LINE * line);
    float streak = psFbm(vec2(q.x * 0.9, q.y * 0.07));
    diffuseColor.rgb *= 1.0 - MUIR_STAIN * smoothstep(0.52, 0.8, streak);
  }`;

const boarded = new WeakMap<DistrictMaterials, Map<string, THREE.MeshStandardMaterial>>();

interface BoardOptions { board?: number; tone?: number; line?: number; stain?: number }

/** Concrete or siding that keeps the vertical marks of its boards, shaded in world space. */
export function boardMarked(
  materials: DistrictMaterials, color: number, { board = 0.16, tone = 0.1, line = 0.16, stain = 0.16 }: BoardOptions = {},
) {
  let cache = boarded.get(materials);
  if (!cache) boarded.set(materials, cache = new Map());
  const key = [color, board, tone, line, stain].join('_');
  let material = cache.get(key);
  if (!material) {
    const made = makeSurfaceProcedural(new THREE.MeshStandardMaterial({ color, roughness: 0.92 }), 'hard');
    const surface = made.onBeforeCompile;
    const surfaceKey = made.customProgramCacheKey();
    made.onBeforeCompile = (shader, renderer) => {
      surface.call(made, shader, renderer);
      const glsl = FORMWORK_GLSL.replace('MUIR_BOARD', board.toFixed(3)).replace('MUIR_TONE', tone.toFixed(3))
        .replace('MUIR_LINE', line.toFixed(3)).replace('MUIR_STAIN', stain.toFixed(3));
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', `${glsl}\n#include <roughnessmap_fragment>`);
    };
    made.customProgramCacheKey = () => `${surfaceKey}|muir-boards-${key}`;
    cache.set(key, material = made);
  }
  return material;
}

/** Muir's glazing is dark bronze and sits deep in the wall, so it reflects less than a curtain wall. */
function darkGlass(materials: DistrictMaterials) {
  const glass = materials.glass(0x2a3a45, 0x9c9480);
  glass.envMapIntensity = 0.24; // the shared sky map reads brown on shaded walls
  glass.metalness = 0.1;
  return glass;
}

/** The colours shared across the college. */
export const muirPalette = (m: DistrictMaterials) => ({
  board: boardMarked(m, 0xbdb09c),
  boardDark: boardMarked(m, 0x968b7c),
  precast: m.plain(0xc9c1b0, 0.88),
  panel: m.plain(0xb3a894, 0.9),
  joint: m.plain(0x6e685e, 0.95),
  roof: m.plain(0x93806c, 0.95),
  glass: darkGlass(m),
  dark: m.plain(0x25272a, 0.6, 0.3),
  frame: m.plain(0x3b3d3d, 0.5, 0.5),
  soffit: m.plain(0x8d857a, 0.95),
});
export type MuirPalette = ReturnType<typeof muirPalette>;

const SIDE = {
  n: { axis: 'x', out: -1, yaw: Math.PI }, s: { axis: 'x', out: 1, yaw: 0 },
  e: { axis: 'z', out: 1, yaw: Math.PI / 2 }, w: { axis: 'z', out: -1, yaw: -Math.PI / 2 },
} as const;

interface Target { origin: { x: number; z: number }; baseY: number; batch: FacadeBatch; materials: DistrictMaterials }

/** Collects axis-aligned parts, merged prisms, rounded panes, signs and colliders in world metres. */
export class MuirSite {
  readonly pal: MuirPalette;
  readonly colliders: ColliderBox[] = [];
  private readonly solids = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private readonly panes = new Map<string, { material: THREE.Material; w: number; h: number; at: THREE.Matrix4[] }>();

  constructor(private readonly target: Target, private readonly id: string) {
    this.pal = muirPalette(target.materials);
  }

  static forBuilding(context: FacadeContext) { return new MuirSite(context, context.spec.id); }

  get materials() { return this.target.materials; }

  /** Axis-aligned box from world ranges. */
  box(material: THREE.Material, [x0, x1]: Range, [y0, y1]: Range, [z0, z1]: Range) {
    const { origin, baseY, batch } = this.target;
    batch.box(material, (x0 + x1) / 2 - origin.x, (y0 + y1) / 2 - baseY, (z0 + z1) / 2 - origin.z,
      Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0));
  }

  /** Box centred on a point and turned by yaw. */
  turned(material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, yaw: number) {
    const { origin, baseY, batch } = this.target;
    batch.box(material, x - origin.x, y - baseY, z - origin.z, w, h, d, yaw);
  }

  /** Vertical prism over a world plan ring. Prisms of one material end up in one mesh. */
  prism(material: THREE.Material, ring: readonly (readonly [number, number])[], [y0, y1]: Range) {
    const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x - this.target.origin.x, this.target.origin.z - z)));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 });
    geometry.rotateX(-Math.PI / 2).translate(0, y0 - this.target.baseY, 0);
    this.solid(material, geometry);
  }

  /** Profile in (u, y) extruded along a wall normal, for folded or tapered shapes. */
  profile(material: THREE.Material, side: Side, at: number, points: readonly (readonly [u: number, y: number])[], out0: number, out1: number) {
    const { axis, yaw } = SIDE[side];
    const sign = side === 's' || side === 'w' ? 1 : -1;
    const shape = new THREE.Shape(points.map(([u, y]) => new THREE.Vector2(u * sign, y - this.target.baseY)));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: out1 - out0, bevelEnabled: false });
    geometry.translate(0, 0, out0).rotateY(yaw);
    const { origin } = this.target;
    geometry.translate(axis === 'x' ? -origin.x : at - origin.x, 0, axis === 'x' ? at - origin.z : -origin.z);
    this.solid(material, geometry);
  }

  private solid(material: THREE.Material, geometry: THREE.BufferGeometry) {
    const list = this.solids.get(material) ?? [];
    if (!list.length) this.solids.set(material, list);
    list.push(geometry.index ? geometry.toNonIndexed() : geometry);
  }

  /** Box whose top is smaller than its base by `inset` on every side. */
  taper(material: THREE.Material, [x0, x1]: Range, [y0, y1]: Range, [z0, z1]: Range, inset: number) {
    const w = x1 - x0, d = z1 - z0;
    const geometry = new THREE.BoxGeometry(w, y1 - y0, d);
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) if (position.getY(i) > 0) {
      position.setXYZ(i, position.getX(i) * (1 - 2 * inset / w), position.getY(i), position.getZ(i) * (1 - 2 * inset / d));
    }
    geometry.computeVertexNormals();
    this.geometry(material, geometry.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  }

  /** Foot for a wall over this area: 0.7 m under its lowest ground. */
  foot([x0, x1]: Range, [z0, z1]: Range) {
    let low = Infinity;
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) {
      low = Math.min(low, sampleElevation(x0 + (x1 - x0) * i / 12, z0 + (z1 - z0) * j / 12));
    }
    return low - 0.7;
  }

  /** A solid block standing on the ground. */
  stand(material: THREE.Material, x: Range, top: number, z: Range) {
    this.mass(material, x, [this.foot(x, z), top], z);
  }

  /** Adds a geometry already placed in world metres. */
  geometry(material: THREE.Material, geometry: THREE.BufferGeometry) {
    const { origin, baseY } = this.target;
    this.solid(material, geometry.translate(-origin.x, -baseY, -origin.z));
  }

  /** A wall plane. `u` is world x (north and south walls) or world z (east and west walls). */
  face(side: Side, at: number) { return new Face(this, side, at); }

  addPane(material: THREE.Material, x: number, y: number, z: number, yaw: number, w: number, h: number) {
    // Panes of nearly the same size share one instanced mesh and are scaled to fit.
    const near = { w: Math.max(0.2, Math.round(w * 4) / 4), h: Math.max(0.5, Math.round(h * 2) / 2) };
    const key = `${material.uuid}_${near.w}_${near.h}`;
    const group = this.panes.get(key) ?? { material, ...near, at: [] };
    if (!group.at.length) this.panes.set(key, group);
    const { origin, baseY } = this.target;
    group.at.push(new THREE.Matrix4().makeRotationY(yaw)
      .scale(new THREE.Vector3(w / near.w, h / near.h, 1)).setPosition(x - origin.x, y - baseY, z - origin.z));
  }

  add(object: THREE.Object3D, x: number, y: number, z: number) {
    const { origin, baseY, batch } = this.target;
    object.position.set(x - origin.x, y - baseY, z - origin.z);
    batch.add(object);
  }

  /** Obstruction, or a deck the player can stand on when `walkable`. */
  block([x0, x1]: Range, [y0, y1]: Range, [z0, z1]: Range, walkable = false) {
    this.colliders.push({
      id: `${this.id}_muir_${this.colliders.length}`, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, cz: (z0 + z1) / 2,
      halfW: Math.abs(x1 - x0) / 2, halfH: (y1 - y0) / 2, halfD: Math.abs(z1 - z0) / 2, rotY: 0, walkableTop: walkable, tag: this.id,
    });
  }

  /** A box that also stops the player. */
  mass(material: THREE.Material, x: Range, y: Range, z: Range) {
    this.box(material, x, y, z);
    this.block(x, y, z);
  }

  /** Straight run of steps climbing from `from` to `to` along one axis, with a matching ramp collider. */
  steps(material: THREE.Material, axis: 'x' | 'z', across: Range, from: readonly [u: number, y: number], to: readonly [u: number, y: number], bury = 0.6) {
    const count = Math.max(1, Math.round((to[1] - from[1]) / 0.165));
    const run = (to[0] - from[0]) / count;
    for (let i = 0; i < count; i++) {
      const u: Range = [from[0] + run * i, to[0]];
      const y: Range = [from[1] - bury, from[1] + (to[1] - from[1]) * (i + 1) / count];
      const span: Range = [Math.min(...u), Math.max(...u)];
      if (axis === 'x') this.box(material, span, y, across); else this.box(material, across, y, span);
      if (axis === 'x') this.block(span, y, across, true); else this.block(across, y, span, true);
    }
  }

  /**
   * Prism on a square-cornered plan with a wall callback for every side. The callback gets the wall
   * plane, its span and its length, so buildings can lay out openings by the size of each wall.
   */
  walls(material: THREE.Material, ring: Ring, [y0, y1]: Range, draw?: (face: Face, u: Range, length: number) => void) {
    this.prism(material, ring, [y0, y1]);
    for (const { side, at, u } of sidesOf(ring)) {
      const inner: Range = side === 's' || side === 'e' ? [at - 0.4, at] : [at, at + 0.4];
      if (side === 'n' || side === 's') this.block(u, [y0, y1], inner); else this.block(inner, [y0, y1], u);
      draw?.(this.face(side, at), u, u[1] - u[0]);
    }
  }

  /** Covered walk: a waffle slab whose ribs show as teeth along both edges, on square posts. */
  arcade(x: Range, top: number, z: Range, posts: readonly (readonly [x: number, z: number])[], deck = false) {
    const { board, soffit } = this.pal;
    this.box(board, x, [top - 0.12, top], z);
    this.box(soffit, x, [top - 0.42, top - 0.12], [z[0] + 0.7, z[1] - 0.7]);
    const alongX = x[1] - x[0] > z[1] - z[0];
    const long = alongX ? x : z, across = alongX ? z : x;
    const ribs = Math.round((long[1] - long[0]) / 0.92);
    for (let i = 0; i <= ribs; i++) {
      const u = THREE.MathUtils.clamp(long[0] + (long[1] - long[0]) * i / ribs, long[0] + 0.1, long[1] - 0.1);
      const rib: Range = [u - 0.1, u + 0.1], reach: Range = [across[0] - 0.08, across[1] + 0.08], y: Range = [top - 0.56, top - 0.12];
      if (alongX) this.box(board, rib, y, reach); else this.box(board, reach, y, rib);
    }
    // Ribs the other way close the coffers.
    const bays = Math.max(1, Math.round((across[1] - across[0]) / 0.92));
    for (let i = 0; i <= bays; i++) {
      const u = THREE.MathUtils.clamp(across[0] + (across[1] - across[0]) * i / bays, across[0] + 0.3, across[1] - 0.3);
      const rib: Range = [u - 0.09, u + 0.09], y: Range = [top - 0.55, top - 0.12];
      if (alongX) this.box(board, long, y, rib); else this.box(board, rib, y, long);
    }
    for (const [px, pz] of posts) {
      this.mass(board, [px - 0.2, px + 0.2], [sampleElevation(px, pz) - 0.6, top - 0.5], [pz - 0.2, pz + 0.2]);
    }
    this.block(x, [top - 0.5, top], z, deck);
  }

  /** The college's dark timber guard rail: broad pickets hung on the outside of a deck. */
  picketRail(axis: 'x' | 'z', u: Range, at: number, deck: number) {
    const lay = (from: Range, y: Range, half: number) => {
      const off: Range = [at - half, at + half];
      if (axis === 'x') this.box(this.pal.dark, from, y, off); else this.box(this.pal.dark, off, y, from);
    };
    lay(u, [deck + 0.98, deck + 1.1], 0.09);
    const count = Math.round((u[1] - u[0]) / 0.46);
    for (let i = 0; i <= count; i++) {
      const c = u[0] + (u[1] - u[0]) * i / count;
      lay([c - 0.08, c + 0.08], [deck - 0.42, deck + 0.98], 0.04);
    }
    if (axis === 'x') this.block(u, [deck, deck + 1.1], [at - 0.06, at + 0.06]); else this.block([at - 0.06, at + 0.06], [deck, deck + 1.1], u);
  }

  /**
   * Flat roof below its parapet: a pale membrane, an upstand along every wall with a metal cap, and plant standing on it.
   * `units` are [x, z, width, depth, height].
   */
  roofscape(wall: THREE.Material, ring: Ring, deck: number, crown: number, units: readonly (readonly [number, number, number, number, number])[] = []) {
    const { materials } = this, felt = materials.masonry(0xefebe2), metal = materials.plain(0xa7a9a6, 0.6, 0.3), cap = materials.plain(0x8b867c, 0.7, 0.2);
    this.prism(felt, ring, [deck - 0.04, deck]);
    for (const { side, at, u } of sidesOf(ring)) {
      const face = this.face(side, at);
      face.box(wall, u, [deck - 0.1, crown], [-0.28, 0]);
      face.box(cap, [u[0] - 0.03, u[1] + 0.03], [crown, crown + 0.05], [-0.31, 0.03]);
    }
    for (const [i, [x, z, w, d, h]] of units.entries()) {
      this.box(metal, [x - w / 2, x + w / 2], [deck, deck + 0.18], [z - d / 2, z + d / 2]);
      this.box(i % 2 ? metal : felt, [x - w / 2 + 0.1, x + w / 2 - 0.1], [deck + 0.18, deck + h], [z - d / 2 + 0.1, z + d / 2 - 0.1]);
      this.box(this.pal.frame, [x - w / 2 + 0.25, x + w / 2 - 0.25], [deck + h * 0.35, deck + h * 0.8], [z - d / 2 + 0.07, z + d / 2 - 0.07]);
      this.box(metal, [x + w / 2, x + w / 2 + 1.1], [deck + 0.25, deck + 0.42], [z - 0.09, z + 0.09]);
    }
  }

  /** Double glass doors with a transom under a concrete canopy, lit from the soffit. Returns the floor height. */
  entrance(side: Side, at: number, u: number, { width = 2, canopy = 2.2, height = 2.75 }: { width?: number; canopy?: number; height?: number } = {}) {
    const { axis, out } = SIDE[side], face = this.face(side, at), { board, frame, glass, soffit } = this.pal, reach = canopy + 0.4;
    const ground = axis === 'x' ? sampleElevation(u, at + out) : sampleElevation(at + out, u), half = width / 2;
    face.box(frame, [u - half - 0.12, u + half + 0.12], [ground - 0.3, ground + 2.72], [0, 0.06]);
    for (const s of [-1, 1]) face.box(glass, [Math.min(u + s * 0.05, u + s * (half - 0.04)), Math.max(u + s * 0.05, u + s * (half - 0.04))], [ground + 0.12, ground + 2.1], [0, 0.09]);
    face.box(glass, [u - half + 0.04, u + half - 0.04], [ground + 2.2, ground + 2.64], [0, 0.09]);
    for (const s of [-0.14, 0.1]) face.box(this.materials.plain(0xb4b7b8, 0.4, 0.5), [u + s, u + s + 0.04], [ground + 0.85, ground + 1.35], [0.09, 0.16]);
    if (canopy) {
      face.box(board, [u - half - 0.7, u + half + 0.7], [ground + height, ground + height + 0.32], [0, reach]);
      face.box(soffit, [u - half - 0.5, u + half + 0.5], [ground + height - 0.03, ground + height], [0.1, reach - 0.2]);
      face.box(this.materials.glass(0xefe6d2, 0xffd08a), [u - 0.35, u + 0.35], [ground + height - 0.07, ground + height - 0.02], [reach / 2 - 0.35, reach / 2 + 0.35]);
    }
    return ground;
  }

  finish(): FacadeResult {
    const { batch } = this.target;
    for (const [material, geometries] of this.solids) {
      const merged = mergeGeometries(geometries);
      if (!merged) throw new Error(`Could not merge Muir geometry for ${this.id}`);
      batch.add(new THREE.Mesh(merged, material));
      geometries.forEach((geometry) => geometry.dispose());
    }
    for (const { material, w, h, at } of this.panes.values()) {
      const mesh = new THREE.InstancedMesh(roundedPane(w, h), material, at.length);
      at.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      batch.add(mesh);
    }
    return { colliders: this.colliders };
  }
}

/** Square-cornered plan in world metres. */
export type Ring = readonly (readonly [x: number, z: number])[];

const ringArea = (ring: Ring) => ring.reduce((sum, [x, z], i) => {
  const [nx, nz] = ring[(i + 1) % ring.length];
  return sum + x * nz - nx * z;
}, 0);

/** Outdoor side, wall plane and span of each edge of a square-cornered plan. */
export function sidesOf(ring: Ring): { side: Side; at: number; u: Range }[] {
  const turn = Math.sign(ringArea(ring));
  return ring.map(([x, z], i) => {
    const [nx, nz] = ring[(i + 1) % ring.length];
    if (Math.abs(nx - x) > Math.abs(nz - z)) return { side: (nx - x) * turn > 0 ? 'n' : 's', at: z, u: [Math.min(x, nx), Math.max(x, nx)] };
    return { side: (nz - z) * turn > 0 ? 'e' : 'w', at: x, u: [Math.min(z, nz), Math.max(z, nz)] };
  });
}

/** Moves every wall of a square-cornered plan indoors. */
export function insetRing(ring: Ring, distance: number): [number, number][] {
  const planes = sidesOf(ring).map(({ side, at }) => ({ alongX: side === 'n' || side === 's', at: at + (side === 'n' || side === 'w' ? distance : -distance) }));
  return planes.map((edge, i) => {
    const before = planes[(i + planes.length - 1) % planes.length];
    return edge.alongX ? [before.at, edge.at] : [edge.at, before.at];
  });
}

/** Muir's academic buildings share one window: a tall pane with rounded corners. */
function roundedPane(w: number, h: number) {
  const r = Math.min(w, h) * 0.24, x = w / 2, y = h / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y)
    .lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  return new THREE.ShapeGeometry(shape, 3);
}

export class Face {
  constructor(readonly site: MuirSite, readonly side: Side, readonly at: number) {}

  /** Box spanning u0..u1 and y0..y1, from `o0` to `o1` metres outside the wall plane. */
  box(material: THREE.Material, u: Range, y: Range, [o0, o1]: Range) {
    const { axis, out } = SIDE[this.side];
    const depth: Range = [Math.min(this.at + out * o0, this.at + out * o1), Math.max(this.at + out * o0, this.at + out * o1)];
    if (axis === 'x') this.site.box(material, u, y, depth); else this.site.box(material, depth, y, u);
  }

  /** Rounded pane centred on (u, y), lying `out` metres outside the wall plane. */
  pane(material: THREE.Material, u: number, y: number, w: number, h: number, outward: number) {
    const { axis, out, yaw } = SIDE[this.side];
    const n = this.at + out * outward;
    if (axis === 'x') this.site.addPane(material, u, y, n, yaw, w, h); else this.site.addPane(material, n, y, u, yaw, w, h);
  }

  /** Flat metal letters. */
  sign(text: string | string[], u: number, y: number, letter: number, outward: number, color = '#2e2c29', align: CanvasTextAlign = 'center') {
    if (typeof document === 'undefined') return;
    const lines = Array.isArray(text) ? text : [text];
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const font = '600 64px "Helvetica Neue", Arial, sans-serif';
    ctx.font = font;
    canvas.width = Math.ceil(Math.max(...lines.map((line) => ctx.measureText(line).width)) + 16);
    canvas.height = lines.length * 76 + 8;
    ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
    const x = align === 'left' ? 8 : align === 'right' ? canvas.width - 8 : canvas.width / 2;
    lines.forEach((line, i) => ctx.fillText(line, x, 42 + i * 76));
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const scale = letter / 46;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(canvas.width * scale, canvas.height * scale),
      new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.35, roughness: 0.6 }));
    const { axis, out, yaw } = SIDE[this.side];
    mesh.rotation.y = yaw;
    const n = this.at + out * outward;
    if (axis === 'x') this.site.add(mesh, u, y, n); else this.site.add(mesh, n, y, u);
  }

  /** Even split of a span into `count` cells: calls back with each cell's centre and width. */
  repeat([u0, u1]: Range, count: number, draw: (u: number, width: number, index: number) => void) {
    const width = (u1 - u0) / count;
    for (let i = 0; i < count; i++) draw(u0 + width * (i + 0.5), width, i);
  }

  /**
   * One storey of the precast wall used on McGill, Mandler and Humanities: narrow rounded panes on the
   * college's two-foot module, a projecting fin between each, and recessed blank panels above and below.
   */
  precastStorey(u: Range, [y0, y1]: Range, { module = 0.64, sill = 0.24, head = 0.26, fin = 0.26, wide = [] as number[] } = {}) {
    const { precast, panel, joint, glass } = this.site.pal;
    const height = y1 - y0;
    this.box(panel, u, [y0 + 0.1, y1 - 0.1], [-0.3, 0]);
    this.box(joint, u, [y0, y0 + 0.1], [-0.3, -0.06]);
    this.box(precast, u, [y0 + 0.1, y0 + 0.2], [0, fin * 0.7]);
    this.box(precast, u, [y1 - 0.2, y1 - 0.06], [0, fin * 0.7]);
    const count = Math.max(1, Math.round((u[1] - u[0]) / module));
    const paneY: Range = [y0 + height * sill, y1 - height * head];
    const step = (u[1] - u[0]) / count;
    for (let i = 0; i <= count; i++) {
      if (!wide.includes(i)) {
        const at = THREE.MathUtils.clamp(u[0] + step * i, u[0] + 0.07, u[1] - 0.07);
        this.box(precast, [at - 0.07, at + 0.07], [y0 + 0.06, y1 - 0.06], [0, fin]);
      }
      if (i === count || wide.includes(i)) continue;
      const span = wide.includes(i + 1) ? 2 : 1;
      this.pane(glass, u[0] + step * (i + span / 2), (paneY[0] + paneY[1]) / 2, step * span - 0.2, paneY[1] - paneY[0], 0.02);
    }
  }

  /** Projecting waffle slab edge: a thin slab with the coffer ribs showing as teeth. */
  waffleEdge(u: Range, y: number, depth: number, { pitch = 0.62, rib = 0.34, inner = 0 } = {}) {
    const { precast, soffit } = this.site.pal;
    this.box(precast, u, [y - 0.1, y], [inner, depth]);
    this.box(soffit, u, [y - rib, y - 0.1], [inner, depth - 0.3]);
    this.repeat(u, Math.max(1, Math.round((u[1] - u[0]) / pitch)), (at) =>
      this.box(precast, [at - 0.09, at + 0.09], [y - rib - 0.04, y - 0.1], [depth - 0.34, depth + 0.05]));
  }

  /** Board-formed wall with a pour joint at each level. */
  boardWall(u: Range, y: Range, levels: readonly number[], out: Range = [-0.3, 0], material = this.site.pal.board) {
    this.box(material, u, y, out);
    for (const level of levels) if (level > y[0] && level < y[1]) this.box(this.site.pal.joint, u, [level - 0.035, level + 0.035], [out[1], out[1] + 0.012]);
  }
}

export const levels = (from: number, to: number, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => from + (to - from) * i / count);
