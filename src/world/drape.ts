import * as THREE from 'three';

/** Paving, lawns and beds cut to a plan outline and laid over the ground in cells small enough to follow it. */

export type XZ = readonly [number, number];
type Piece = XZ[];
/** Keeps the side where nx * x + nz * z + k <= 0. */
interface HalfPlane { nx: number; nz: number; k: number }

const EPS = 1e-6;
const side = (p: HalfPlane, [x, z]: XZ) => p.nx * x + p.nz * z + p.k;

export function clipConvex(piece: Piece, plane: HalfPlane, flip = 1): Piece {
  const out: Piece = [];
  piece.forEach((p, i) => {
    const q = piece[(i + 1) % piece.length], sp = side(plane, p) * flip, sq = side(plane, q) * flip;
    if (sp <= EPS) out.push(p);
    if ((sp < -EPS && sq > EPS) || (sp > EPS && sq < -EPS)) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out;
}

export const signedArea = (ring: readonly XZ[]): number => ring.reduce((sum, [x, z], i) => {
  const [nx, nz] = ring[(i + 1) % ring.length];
  return sum + (x * nz - nx * z) / 2;
}, 0);

/** The line through a and b, positive on its left when travelling from a to b (x east, z south). */
export const lineThrough = (a: XZ, b: XZ): HalfPlane => {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / length, nz = -(b[0] - a[0]) / length;
  return { nx, nz, k: -(nx * a[0] + nz * a[1]) };
};

/** A convex outline as half planes, grown outwards by `margin`. */
export function convexHole(ring: readonly XZ[], margin = 0): { planes: HalfPlane[]; box: readonly [number, number, number, number] } {
  const turned = signedArea(ring) > 0 ? ring : [...ring].reverse();
  const planes = turned.map((a, i) => { const p = lineThrough(a, turned[(i + 1) % turned.length]); return { ...p, k: p.k - margin }; });
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  return { planes, box: [Math.min(...xs) - margin, Math.min(...zs) - margin, Math.max(...xs) + margin, Math.max(...zs) + margin] };
}
export type ConvexHole = ReturnType<typeof convexHole>;

function subtract(piece: Piece, hole: ConvexHole): Piece[] {
  const out: Piece[] = [];
  let rest = piece;
  for (const plane of hole.planes) {
    const outside = clipConvex(rest, plane, -1);
    if (outside.length > 2 && Math.abs(signedArea(outside)) > 1e-4) out.push(outside);
    rest = clipConvex(rest, plane);
    if (rest.length < 3) return out;
  }
  return out;
}

export interface DrapeOptions {
  cell: number;
  /** Height of the surface at a point; `of` is the middle of the piece it belongs to. */
  height(x: number, z: number, of: XZ): number;
  /** Lines the surface breaks along, given the box of a piece. */
  breaks?(box: readonly [number, number, number, number]): ReadonlyArray<readonly [XZ, XZ]>;
  holes?: readonly ConvexHole[];
  /** Leave out a piece, given its middle. */
  skip?(x: number, z: number): boolean;
  color(x: number, z: number, out: THREE.Color): void;
}

const boxOf = (piece: Piece): [number, number, number, number] => {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of piece) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  return [x0, z0, x1, z1];
};
const meets = (a: readonly number[], b: readonly number[]) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

export class Drape {
  private readonly position: number[] = [];
  private readonly tint: number[] = [];
  /** Piece edges that no neighbour has met at the same heights yet. */
  private readonly open = new Map<string, readonly number[]>();

  /** `openings` are holes of any shape in the outline. */
  add(ring: readonly XZ[], options: DrapeOptions, openings: ReadonlyArray<readonly XZ[]> = []): void {
    const plan = (points: readonly XZ[]) => points.map(([x, z]) => new THREE.Vector2(x, z)), corners = [ring, ...openings].flat();
    for (const face of THREE.ShapeUtils.triangulateShape(plan(ring), openings.map(plan))) {
      const triangle: Piece = face.map((i) => corners[i]);
      const [x0, , x1] = boxOf(triangle), { cell } = options;
      for (let i = Math.floor(x0 / cell); i * cell < x1; i++) {
        const strip = clipConvex(clipConvex(triangle, { nx: -1, nz: 0, k: i * cell }), { nx: 1, nz: 0, k: -(i + 1) * cell });
        if (strip.length < 3) continue;
        const [, z0, , z1] = boxOf(strip);
        for (let j = Math.floor(z0 / cell); j * cell < z1; j++) {
          const piece = clipConvex(clipConvex(strip, { nx: 0, nz: -1, k: j * cell }), { nx: 0, nz: 1, k: -(j + 1) * cell });
          if (piece.length > 2) this.lay(piece, options);
        }
      }
    }
  }

  private lay(whole: Piece, { holes = [], breaks, skip, height, color }: DrapeOptions): void {
    let pieces = [whole];
    for (const hole of holes) if (meets(boxOf(whole), hole.box)) pieces = pieces.flatMap((p) => subtract(p, hole));
    for (const [a, b] of breaks?.(boxOf(whole)) ?? []) {
      const line = lineThrough(a, b), dx = b[0] - a[0], dz = b[1] - a[1], length2 = dx * dx + dz * dz;
      pieces = pieces.flatMap((p) => {
        const sides = p.map((q) => side(line, q));
        if (Math.min(...sides) > -0.01 || Math.max(...sides) < 0.01) return [p];
        const along = p.map(([x, z]) => ((x - a[0]) * dx + (z - a[1]) * dz) / length2);
        if (Math.max(...along) < 0 || Math.min(...along) > 1) return [p];
        return [clipConvex(p, line), clipConvex(p, line, -1)].filter((q) => q.length > 2);
      });
    }
    const shade = new THREE.Color();
    color(whole[0][0], whole[0][1], shade);
    for (const piece of pieces) {
      if (Math.abs(signedArea(piece)) < 1e-4) continue;
      const of: XZ = [piece.reduce((s, p) => s + p[0], 0) / piece.length, piece.reduce((s, p) => s + p[1], 0) / piece.length];
      if (skip?.(of[0], of[1])) continue;
      const up = signedArea(piece) < 0 ? piece : [...piece].reverse();
      const points = up.map(([x, z]) => [x, height(x, z, of), z] as const);
      points.forEach((p, i) => {
        const q = points[(i + 1) % points.length], id = (v: readonly number[]) => v.map((n) => Math.round(n * 200)).join();
        if (!this.open.delete(`${id(q)}|${id(p)}`)) this.open.set(`${id(p)}|${id(q)}`, [...p, ...q, shade.r, shade.g, shade.b]);
      });
      for (let i = 1; i + 1 < points.length; i++) {
        for (const p of [points[0], points[i], points[i + 1]]) {
          this.position.push(...p);
          color(p[0], p[2], shade);
          this.tint.push(shade.r, shade.g, shade.b);
        }
      }
    }
  }

  /** Closes the cracks where neighbours meet at different heights, and the outer edge, with short faces going down. */
  skirt(depth: number): this {
    for (const [px, py, pz, qx, qy, qz, ...rgb] of this.open.values()) {
      if (Math.hypot(qx - px, qz - pz) < 0.02) continue;
      this.position.push(px, py, pz, px, py - depth, pz, qx, qy, qz, qx, qy, qz, px, py - depth, pz, qx, qy - depth, qz);
      for (let i = 0; i < 6; i++) this.tint.push(...rgb);
    }
    this.open.clear();
    return this;
  }

  geometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.tint, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
}
